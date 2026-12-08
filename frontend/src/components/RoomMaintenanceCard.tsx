import { useEffect, useId, useState } from 'react'
import { Plus } from 'lucide-react'
import { listMaintenance } from '../api/maintenance'
import type { MaintenanceResponse } from '../api/types'
import { formatDate } from '../lib/format'
import { isUnfinished, MAINTENANCE_STATUS_BADGES, MAINTENANCE_STATUS_LABELS } from '../lib/maintenance'
import MaintenanceDrawer from './MaintenanceDrawer'

// Thẻ "Sửa chữa" ở trang Chi tiết phòng: việc chưa xong của phòng + Báo hỏng (điền sẵn phòng).
// Tự tải riêng (GET /api/maintenance?roomId=), lỗi chỉ hiện trong thẻ. Hoàn thành / mở lại làm ở trang Sửa chữa.
export default function RoomMaintenanceCard({
  roomId,
  roomCode,
  onOpenMaintenance,
}: {
  roomId: number
  roomCode: string
  onOpenMaintenance?: () => void
}) {
  const headingId = useId()
  const [items, setItems] = useState<MaintenanceResponse[] | null>(null)
  const [error, setError] = useState('')
  const [reporting, setReporting] = useState(false)

  useEffect(() => {
    let cancelled = false
    listMaintenance({ roomId })
      .then((list) => {
        if (!cancelled) setItems(list)
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [roomId])

  async function reloadAfterSave() {
    try {
      setItems(await listMaintenance({ roomId }))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
    setReporting(false)
  }

  const unfinished = items?.filter(isUnfinished) ?? []
  const doneCount = items ? items.length - unfinished.length : 0

  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="mb-0">
          Sửa chữa
        </h2>
        <button type="button" className="btn btn-secondary no-print" onClick={() => setReporting(true)}>
          <Plus size={18} aria-hidden="true" />
          Báo hỏng
        </button>
      </div>
      {error && (
        <p role="alert" className="alert-error mt-3 mb-0">
          {error}
        </p>
      )}
      {items === null ? (
        !error && <p className="mt-3 mb-0">Đang tải...</p>
      ) : (
        <>
          {unfinished.length === 0 ? (
            <p className="mt-3 mb-0 text-ink-muted">Không có việc sửa chữa nào chưa xong.</p>
          ) : (
            <ul className="mt-3 mb-0 flex flex-col gap-2">
              {unfinished.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={`badge ${MAINTENANCE_STATUS_BADGES[item.status]}`}>
                    {MAINTENANCE_STATUS_LABELS[item.status]}
                  </span>
                  <span className="font-medium">{item.title}</span>
                  <span className="text-sm text-ink-muted">báo {formatDate(item.reportedDate)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 mb-0 flex flex-wrap gap-x-3 text-sm">
            {doneCount > 0 && <span className="text-ink-muted">{doneCount} việc đã xong</span>}
            {onOpenMaintenance && (
              <button type="button" className="link-button no-print" onClick={onOpenMaintenance}>
                Xem trang Sửa chữa
              </button>
            )}
          </p>
        </>
      )}

      {reporting && (
        <MaintenanceDrawer
          rooms={[{ id: roomId, code: roomCode }]}
          defaultRoomId={roomId}
          roomFixed
          onClose={() => setReporting(false)}
          onSaved={reloadAfterSave}
        />
      )}
    </section>
  )
}
