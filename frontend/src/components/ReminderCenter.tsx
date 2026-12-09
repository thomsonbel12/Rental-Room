import { Bell, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { listContracts } from '../api/contracts'
import { listInvoices, listRoomInvoices } from '../api/invoices'
import { listMaintenance } from '../api/maintenance'
import { listReadings } from '../api/readings'
import { listResidents } from '../api/residents'
import { listRooms } from '../api/rooms'
import type { Period } from '../api/types'
import { todayIso } from '../lib/format'
import {
  billingPeriodOf,
  buildReminders,
  overdueWindow,
  reminderCount,
  roomsNeedingHistory,
  type ReminderGroup,
  type ReminderSources,
  type ReminderTarget,
  type Source,
} from '../lib/reminders'
import Popover from './Popover'

// Tải lại khi mở panel / quay lại cửa sổ nếu lần tải trước đã quá 60 giây
export const REMINDERS_STALE_MS = 60_000
// refreshKey đổi (đi trang khác, đóng hồ sơ...) thì tải lại sau khoảng lặng này (gộp các lần đổi liên tiếp)
export const REMINDERS_REFRESH_DEBOUNCE_MS = 400

function settle<T>(promise: Promise<T>): Promise<Source<T>> {
  return promise.then(
    (data) => ({ data }),
    (e: Error) => ({ error: e.message }),
  )
}

// Mỗi nguồn tải riêng (lỗi nguồn nào chỉ ảnh hưởng nhóm đó). Số lời gọi không phụ thuộc số phòng:
// - tháng cần chốt (tháng trước): chỉ số + hoá đơn (nhóm "Chưa nhập chỉ số");
// - hoá đơn quá hạn: danh sách hoá đơn của 6 tháng trước tháng cần chốt (`overdueWindow`), chỉ hỏi lịch sử riêng của phòng
//   còn nợ (`hasDebt`) mà nợ không nằm trong các tháng đã tải (`roomsNeedingHistory` — thường không có phòng nào).
function loadSources(today: string): Promise<ReminderSources> {
  const period: Period = billingPeriodOf(today)
  const billingInvoices = listInvoices(period)
  const readings = Promise.all([listReadings(period), billingInvoices]).then(([rows, invoices]) => ({
    period,
    readings: rows,
    invoices,
  }))
  const unpaidInvoices = Promise.all([
    listRooms(),
    billingInvoices,
    Promise.all(overdueWindow(today).map((p) => listInvoices(p))).then((lists) => lists.flat()),
  ]).then(async ([rooms, billing, windowInvoices]) => {
    const extra = roomsNeedingHistory(rooms, [...windowInvoices, ...billing])
    const histories = await Promise.all(extra.map((r) => listRoomInvoices(r.id)))
    return [...windowInvoices, ...histories.flat()]
  })
  return Promise.all([
    settle(unpaidInvoices),
    settle(listContracts('ACTIVE')),
    settle(listResidents()),
    settle(listMaintenance()),
    settle(readings),
  ]).then(([unpaid, contracts, residents, maintenance, readingSource]) => ({
    unpaidInvoices: unpaid,
    contracts,
    residents,
    maintenance,
    readings: readingSource,
  }))
}

// Đưa focus tới tiêu đề trang vừa mở (người dùng đọc màn hình biết đã sang trang mới); chưa có h1 thì vào <main>
function focusMainHeading() {
  const main = document.querySelector('main')
  const target = (main?.querySelector('h1') ?? main) as HTMLElement | null
  if (!target) return
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
  target.focus()
}

// Chuông nhắc việc ở thanh trên (cạnh ô tìm). Badge = tổng số việc. Dữ liệu tải khi app mở (để badge có số), tải lại khi
// `refreshKey` đổi (App đổi nó khi đi trang / mở phòng / đóng hồ sơ — sau đa số thao tác), và khi mở panel hoặc quay lại
// cửa sổ nếu đã cũ hơn 60 giây. Lỗi chỉ hiện trong panel, ở đúng nhóm bị lỗi.
export default function ReminderCenter({
  onOpenRoom,
  onOpenProfile,
  onOpenMaintenance,
  refreshKey = '',
}: {
  onOpenRoom: (roomId: number, period?: Period) => void
  onOpenProfile: (tenantId: number) => void
  onOpenMaintenance: (maintenanceId: number) => void
  refreshKey?: string
}) {
  const headingId = useId()
  const [open, setOpen] = useState(false)
  const [groups, setGroups] = useState<ReminderGroup[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const closeRef = useRef<HTMLButtonElement>(null)
  // Thời điểm tải xong gần nhất, lần tải đang chạy, số thứ tự lần tải mới nhất (kết quả lần cũ hơn bị bỏ)
  const loadedAt = useRef<number | null>(null)
  const loading = useRef(false)
  const latestRequest = useRef(0)

  // force: tải dù dữ liệu còn mới (refreshKey đổi) — lần tải cũ đang chạy bị bỏ kết quả
  async function load(force: boolean) {
    if (!force && loading.current) return
    if (!force && loadedAt.current !== null && Date.now() - loadedAt.current < REMINDERS_STALE_MS) return
    loading.current = true
    const request = ++latestRequest.current
    try {
      const today = todayIso()
      const sources = await loadSources(today)
      if (request !== latestRequest.current) return
      setGroups(buildReminders(sources, today))
      setLoadError('')
      loadedAt.current = Date.now()
    } catch (e) {
      if (request === latestRequest.current) setLoadError((e as Error).message)
    } finally {
      if (request === latestRequest.current) loading.current = false
    }
  }
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  // Tải lần đầu khi app mở: badge cần có số ngay
  useEffect(() => {
    void loadRef.current(false)
  }, [])

  // refreshKey đổi (không tính lần đầu): tải lại sau khoảng lặng
  const firstKey = useRef(refreshKey)
  useEffect(() => {
    if (refreshKey === firstKey.current) return
    firstKey.current = refreshKey
    const timer = setTimeout(() => void loadRef.current(true), REMINDERS_REFRESH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [refreshKey])

  // Quay lại cửa sổ (đổi tab, mở lại máy): tải nếu đã cũ
  useEffect(() => {
    const onFocus = () => void loadRef.current(false)
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  // Mở panel: đưa focus vào nút Đóng (sau khi Popover đặt xong vị trí và hiện hộp)
  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => closeRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [open])

  function toggle() {
    if (!open) void load(false)
    setOpen(!open)
  }

  function choose(target: ReminderTarget) {
    setOpen(false) // Popover trả focus về chuông; dưới đây chuyển tiếp tới trang vừa mở
    if (target.kind === 'room') onOpenRoom(target.roomId, target.period)
    else if (target.kind === 'profile') onOpenProfile(target.tenantId) // hồ sơ là khung trượt, tự nhận focus
    else onOpenMaintenance(target.maintenanceId)
    if (target.kind !== 'profile') setTimeout(focusMainHeading, 0)
  }

  const count = groups ? reminderCount(groups) : 0
  const buttonLabel = groups === null ? 'Nhắc việc' : count === 0 ? 'Nhắc việc (không có việc)' : `Nhắc việc (${count} việc)`
  // Nhóm rỗng không lỗi thì ẩn
  const shown = groups?.filter((g) => g.items.length > 0 || g.error !== null) ?? []

  return (
    <div className="reminder-center">
      <button
        type="button"
        className="reminder-bell"
        aria-label={buttonLabel}
        title={buttonLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
      >
        <Bell aria-hidden="true" className="size-5" />
        {count > 0 && (
          <span className="reminder-badge" aria-hidden="true">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} label="Nhắc việc" className="reminder-panel">
        <div className="reminder-head">
          <h2 id={headingId}>Nhắc việc</h2>
          {/* như IconButton, thêm ref để nhận focus khi mở */}
          <button
            ref={closeRef}
            type="button"
            className="btn-icon"
            aria-label="Đóng nhắc việc"
            title="Đóng nhắc việc"
            onClick={() => setOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {loadError && <p className="reminder-error reminder-message">Không tải được nhắc việc: {loadError}</p>}
        {groups === null ? (
          !loadError && <p className="reminder-message">Đang tải...</p>
        ) : shown.length === 0 ? (
          <p className="reminder-message">Không có việc nào cần nhắc.</p>
        ) : (
          shown.map((group) => {
            const labelId = `${headingId}-${group.id}`
            return (
              <section key={group.id} className="reminder-group" aria-labelledby={labelId}>
                <h3 id={labelId}>
                  {group.error === null ? `${group.label} (${group.items.length})` : group.label}
                </h3>
                {group.error !== null ? (
                  <p className="reminder-error">Không tải được: {group.error}</p>
                ) : (
                  <ul>
                    {group.items.map((item) => (
                      <li key={item.key}>
                        <button type="button" className="reminder-item" onClick={() => choose(item.target)}>
                          <span className="reminder-item-title">{item.title}</span>
                          <span className="reminder-item-detail">{item.detail}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })
        )}
      </Popover>
    </div>
  )
}
