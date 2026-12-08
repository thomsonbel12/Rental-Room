import { DoorOpen, Motorbike, Search, UserRound, Wrench, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { listMaintenance } from '../api/maintenance'
import { listRooms } from '../api/rooms'
import { listTenants } from '../api/tenants'
import type { CurrentVehicleResponse, MaintenanceResponse, RoomResponse, TenantResponse } from '../api/types'
import { listCurrentVehicles } from '../api/vehicles'
import { isUnfinished, MAINTENANCE_STATUS_LABELS, placeLabel } from '../lib/maintenance'
import { matchesAny } from '../lib/search'
import { VEHICLE_TYPE_LABELS } from '../lib/vehicles'

// Tìm kiếm chung ở thanh trên: gõ ≥ 2 ký tự → gợi ý theo nhóm Phòng / Người thuê / Xe / Sửa chữa (phiếu chưa xong).
// Mẫu ARIA combobox + listbox: ô nhập giữ focus, mũi tên ↑↓ chọn gợi ý (aria-activedescendant),
// Enter mở, Escape đóng danh sách (lần nữa thì xoá chữ). Phím "/" ở bất kỳ đâu (trừ khi đang gõ trong ô khác)
// đưa con trỏ vào ô tìm. Dữ liệu (phòng, người thuê, xe đang ở, phiếu sửa chữa) tải khi ô được focus lần đầu, và tải lại khi focus
// nếu lần tải trước đã quá STALE_MS (trong lúc tải lại vẫn gợi ý theo dữ liệu cũ).

const MIN_CHARS = 2
const MAX_PER_GROUP = 5
const STALE_MS = 30_000

interface SearchData {
  rooms: RoomResponse[]
  tenants: TenantResponse[]
  vehicles: CurrentVehicleResponse[]
  maintenance: MaintenanceResponse[]
}

// Mở gì khi chọn: phòng → Chi tiết phòng; người thuê / xe → Hồ sơ (của chủ xe); phiếu sửa chữa → trang Sửa chữa (mở phiếu đó)
type Target =
  | { kind: 'room'; roomId: number }
  | { kind: 'profile'; tenantId: number }
  | { kind: 'maintenance'; maintenanceId: number }

interface Suggestion {
  key: string
  title: string
  detail: string
  target: Target
}

interface Group {
  label: string
  icon: LucideIcon
  items: Suggestion[]
}

function buildGroups(data: SearchData, query: string): Group[] {
  const rooms = data.rooms
    .filter((r) => matchesAny([r.code], query))
    .map<Suggestion>((r) => ({
      key: `room-${r.id}`,
      title: r.code,
      detail: r.occupied ? 'Đang cho thuê' : 'Phòng trống',
      target: { kind: 'room', roomId: r.id },
    }))
  const tenants = data.tenants
    .filter((t) => matchesAny([t.fullName, t.phone], query))
    .map<Suggestion>((t) => ({
      key: `tenant-${t.id}`,
      title: t.fullName,
      detail: t.phone,
      target: { kind: 'profile', tenantId: t.id },
    }))
  const vehicles = data.vehicles
    .filter((v) => matchesAny([v.plate], query))
    .map<Suggestion>((v) => ({
      key: `vehicle-${v.id}`,
      title: v.plate ?? VEHICLE_TYPE_LABELS[v.type],
      detail: `${VEHICLE_TYPE_LABELS[v.type]} của ${v.ownerName}, phòng ${v.roomCode}`,
      target: { kind: 'profile', tenantId: v.tenantId },
    }))
  // Chỉ phiếu chưa xong: tìm để mở phiếu cần làm tiếp
  const repairs = data.maintenance
    .filter((m) => isUnfinished(m) && matchesAny([m.title, placeLabel(m)], query))
    .map<Suggestion>((m) => ({
      key: `maintenance-${m.id}`,
      title: m.title,
      detail: `${placeLabel(m)} · ${MAINTENANCE_STATUS_LABELS[m.status]}`,
      target: { kind: 'maintenance', maintenanceId: m.id },
    }))
  return [
    { label: 'Phòng', icon: DoorOpen, items: rooms.slice(0, MAX_PER_GROUP) },
    { label: 'Người thuê', icon: UserRound, items: tenants.slice(0, MAX_PER_GROUP) },
    { label: 'Xe', icon: Motorbike, items: vehicles.slice(0, MAX_PER_GROUP) },
    { label: 'Sửa chữa', icon: Wrench, items: repairs.slice(0, MAX_PER_GROUP) },
  ].filter((g) => g.items.length > 0)
}

// Đang gõ trong một ô nhập khác: "/" là chữ, không phải phím tắt
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

export default function GlobalSearch({
  onOpenRoom,
  onOpenProfile,
  onOpenMaintenance,
  shortcutEnabled = true,
}: {
  onOpenRoom: (roomId: number) => void
  onOpenProfile: (tenantId: number) => void
  // Mở trang Sửa chữa và ngăn sửa của phiếu này
  onOpenMaintenance: (maintenanceId: number) => void
  // false khi đang mở ngăn kéo menu (điện thoại): phím "/" không nhảy ra sau ngăn kéo
  shortcutEnabled?: boolean
}) {
  const baseId = useId()
  const listboxId = `${baseId}-list`
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [data, setData] = useState<SearchData | null>(null)
  const [error, setError] = useState('')
  // Thời điểm tải xong lần gần nhất (null: chưa có dữ liệu), lần tải đang chạy, số thứ tự lần tải mới nhất
  const loadedAt = useRef<number | null>(null)
  const loading = useRef(false)
  const latestRequest = useRef(0)
  const shortcutEnabledRef = useRef(shortcutEnabled)
  useEffect(() => {
    shortcutEnabledRef.current = shortcutEnabled
  })

  // Phím tắt "/": không khi đang gõ ở ô khác, không khi đang mở hộp thoại / khung trượt / ngăn kéo menu / lịch, chọn tháng
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return
      if (!shortcutEnabledRef.current || isTypingTarget(event.target)) return
      if (document.querySelector('[aria-modal="true"], .popover')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  // Tải khi chưa có dữ liệu (kể cả sau lần lỗi) hoặc dữ liệu đã cũ; không chạy chồng hai lần tải.
  // Kết quả của lần tải cũ hơn lần mới nhất thì bỏ qua.
  function loadIfStale() {
    if (loading.current) return
    if (loadedAt.current !== null && Date.now() - loadedAt.current < STALE_MS) return
    loading.current = true
    const request = ++latestRequest.current
    setError('')
    // Phiếu sửa chữa lỗi thì chỉ mất nhóm Sửa chữa, vẫn tìm được phòng / người thuê / xe
    const repairs = listMaintenance().catch((): MaintenanceResponse[] => [])
    Promise.all([listRooms(), listTenants(), listCurrentVehicles(), repairs])
      .then(([rooms, tenants, vehicles, maintenance]) => {
        if (request !== latestRequest.current) return
        setData({ rooms, tenants, vehicles, maintenance })
        loadedAt.current = Date.now()
      })
      .catch((e: Error) => {
        if (request === latestRequest.current) setError(e.message)
      })
      .finally(() => {
        if (request === latestRequest.current) loading.current = false
      })
  }

  const enough = query.trim().length >= MIN_CHARS
  const groups = data && enough ? buildGroups(data, query) : []
  const flat = groups.flatMap((g) => g.items)
  const showPopup = open && enough
  const hasOptions = showPopup && flat.length > 0
  // Câu báo không có kết quả: đọc qua vùng live luôn có trong DOM (vùng live vừa thêm vào thường không được đọc)
  const noResults = showPopup && data !== null && flat.length === 0 ? `Không tìm thấy kết quả cho “${query.trim()}”` : ''
  const optionId = (index: number) => `${baseId}-option-${index}`

  function reset() {
    setQuery('')
    setOpen(false)
    setActive(-1)
  }

  function choose(item: Suggestion) {
    reset()
    inputRef.current?.blur()
    if (item.target.kind === 'room') onOpenRoom(item.target.roomId)
    else if (item.target.kind === 'maintenance') onOpenMaintenance(item.target.maintenanceId)
    else onOpenProfile(item.target.tenantId)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (showPopup) {
        setOpen(false)
        setActive(-1)
      } else {
        reset()
      }
      return
    }
    if (!hasOptions) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => (i + 1) % flat.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => (i <= 0 ? flat.length - 1 : i - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      // Chưa chọn bằng mũi tên thì mở gợi ý đầu tiên
      choose(flat[active >= 0 ? active : 0])
    }
  }

  // Vị trí (trong danh sách phẳng flat) của gợi ý đầu tiên mỗi nhóm
  const groupStarts = groups.map((_, g) => groups.slice(0, g).reduce((n, x) => n + x.items.length, 0))

  return (
    <div className="global-search">
      <Search aria-hidden="true" className="global-search-icon" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label="Tìm phòng, người thuê, biển số"
        aria-expanded={hasOptions}
        aria-controls={hasOptions ? listboxId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={hasOptions && active >= 0 ? optionId(active) : undefined}
        placeholder="Tìm phòng, người thuê, biển số"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        value={query}
        onFocus={() => {
          loadIfStale()
          setOpen(true)
        }}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={handleKeyDown}
      />
      <kbd className="global-search-key" aria-hidden="true">
        /
      </kbd>
      <p role="status" className="sr-only">
        {noResults}
      </p>
      {showPopup && (
        // Bấm chuột trong danh sách không làm ô nhập mất focus (không thì danh sách đóng trước khi kịp chọn)
        <div className="search-popup" onMouseDown={(event) => event.preventDefault()}>
          {data === null && error ? (
            <p role="alert" className="search-message text-danger">
              {error}
            </p>
          ) : data === null ? (
            <p className="search-message">Đang tải...</p>
          ) : flat.length === 0 ? (
            // Trình đọc màn hình nghe câu này qua vùng live ở trên
            <p aria-hidden="true" className="search-message">
              {noResults}
            </p>
          ) : (
            <div role="listbox" id={listboxId} aria-label="Gợi ý tìm kiếm">
              {groups.map((group, g) => {
                const labelId = `${baseId}-group-${g}`
                const Icon = group.icon
                return (
                  <div key={group.label} role="group" aria-labelledby={labelId} className="search-group">
                    <div id={labelId} role="presentation" className="search-group-label">
                      {group.label}
                    </div>
                    {group.items.map((item, k) => {
                      const i = groupStarts[g] + k
                      return (
                        <div
                          key={item.key}
                          id={optionId(i)}
                          role="option"
                          aria-selected={i === active}
                          className="search-option"
                          onMouseMove={() => setActive(i)}
                          onClick={() => choose(item)}
                        >
                          <Icon aria-hidden="true" className="search-option-icon" />
                          <span className="search-option-text">
                            <span className="search-option-title">{item.title}</span>
                            <span className="search-option-detail">{item.detail}</span>
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
