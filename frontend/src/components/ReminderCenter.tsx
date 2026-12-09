import { Bell, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { listContracts } from '../api/contracts'
import { listInvoices, listRoomInvoices } from '../api/invoices'
import { listMaintenance } from '../api/maintenance'
import { listReadings } from '../api/readings'
import { listResidents } from '../api/residents'
import { listRooms } from '../api/rooms'
import type { Period } from '../api/types'
import { previousPeriod, todayIso } from '../lib/format'
import {
  buildReminders,
  reminderCount,
  type ReminderGroup,
  type ReminderSources,
  type ReminderTarget,
  type Source,
} from '../lib/reminders'
import Popover from './Popover'

// Tải lại khi mở panel nếu lần tải trước đã quá 60 giây
export const REMINDERS_STALE_MS = 60_000

function settle<T>(promise: Promise<T>): Promise<Source<T>> {
  return promise.then(
    (data) => ({ data }),
    (e: Error) => ({ error: e.message }),
  )
}

// Mỗi nguồn tải riêng (lỗi nguồn nào chỉ ảnh hưởng nhóm đó). Hoá đơn quá hạn: chỉ hỏi lịch sử hoá đơn của phòng còn nợ
// (RoomResponse.hasDebt) thay vì tải mọi tháng. Chỉ số: tháng cần chốt = tháng trước, như trang Chỉ số / Hoá đơn / Tổng quan.
function loadSources(): Promise<ReminderSources> {
  const period: Period = previousPeriod()
  const unpaidInvoices = listRooms()
    .then((rooms) => Promise.all(rooms.filter((r) => r.hasDebt).map((r) => listRoomInvoices(r.id))))
    .then((lists) => lists.flat())
  const readings = Promise.all([listReadings(period), listInvoices(period)]).then(([rows, invoices]) => ({
    period,
    readings: rows,
    invoices,
  }))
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

// Chuông nhắc việc ở thanh trên (cạnh ô tìm). Badge = tổng số việc. Dữ liệu tải một lần khi app mở (để badge có số)
// và tải lại khi mở panel nếu đã cũ hơn 60 giây; lỗi chỉ hiện trong panel, ở đúng nhóm bị lỗi.
export default function ReminderCenter({
  onOpenRoom,
  onOpenProfile,
  onOpenMaintenance,
}: {
  onOpenRoom: (roomId: number, period?: Period) => void
  onOpenProfile: (tenantId: number) => void
  onOpenMaintenance: (maintenanceId: number) => void
}) {
  const headingId = useId()
  const [open, setOpen] = useState(false)
  const [groups, setGroups] = useState<ReminderGroup[] | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  // Thời điểm tải xong gần nhất, lần tải đang chạy, số thứ tự lần tải mới nhất (kết quả lần cũ hơn bị bỏ)
  const loadedAt = useRef<number | null>(null)
  const loading = useRef(false)
  const latestRequest = useRef(0)

  function loadIfStale() {
    if (loading.current) return
    if (loadedAt.current !== null && Date.now() - loadedAt.current < REMINDERS_STALE_MS) return
    loading.current = true
    const request = ++latestRequest.current
    void loadSources().then((sources) => {
      if (request !== latestRequest.current) return
      setGroups(buildReminders(sources, todayIso()))
      loadedAt.current = Date.now()
      loading.current = false
    })
  }

  // Tải lần đầu khi app mở: badge cần có số ngay
  useEffect(() => {
    loadIfStale()
  }, [])

  // Mở panel: đưa focus vào nút Đóng (sau khi Popover đặt xong vị trí và hiện hộp)
  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => closeRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [open])

  function toggle() {
    if (!open) loadIfStale()
    setOpen(!open)
  }

  function choose(target: ReminderTarget) {
    setOpen(false)
    if (target.kind === 'room') onOpenRoom(target.roomId, target.period)
    else if (target.kind === 'profile') onOpenProfile(target.tenantId)
    else onOpenMaintenance(target.maintenanceId)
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
        {groups === null ? (
          <p className="reminder-message">Đang tải...</p>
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
