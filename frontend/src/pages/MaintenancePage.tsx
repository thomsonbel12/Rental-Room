import { useEffect, useState } from 'react'
import { CircleCheck, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { deleteMaintenance, listMaintenance, reopenMaintenance } from '../api/maintenance'
import { listRooms } from '../api/rooms'
import type { MaintenanceResponse, Period, RoomResponse } from '../api/types'
import CompleteMaintenanceDialog from '../components/CompleteMaintenanceDialog'
import IconButton from '../components/IconButton'
import MaintenanceDrawer from '../components/MaintenanceDrawer'
import RoomLink from '../components/RoomLink'
import { formatDate, formatVnd } from '../lib/format'
import {
  COMMON_AREA,
  filterMaintenance,
  hasRecordedExpense,
  isUnfinished,
  MAINTENANCE_STATUS_BADGES,
  MAINTENANCE_STATUS_LABELS,
  summarizeMaintenance,
  type StatusFilter,
} from '../lib/maintenance'
import { clickableRow } from '../lib/rowClick'
import type { OpenRoom } from '../navigation'

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'unfinished', label: 'Chưa xong' },
  { value: 'done', label: 'Đã xong' },
]

// Khung đang mở: báo hỏng mới, hoặc sửa một phiếu
type Draft = { mode: 'create' } | { mode: 'edit'; item: MaintenanceResponse }

// Sửa chữa: phiếu báo hỏng theo phòng hoặc khu chung. Hoàn thành có chi phí → backend tự ghi khoản chi "Sửa chữa"
// (xem ở trang Thu chi đúng tháng); mở lại thì khoản chi đó bị xoá, xoá phiếu thì khoản chi vẫn giữ.
function MaintenancePage({
  onOpenRoom,
  onOpenExpenses,
  initialOpenId,
}: {
  onOpenRoom?: OpenRoom
  // Mở trang Thu chi ở tháng của khoản chi
  onOpenExpenses?: (period: Period) => void
  // Phiếu chọn từ ô tìm kiếm chung: tải xong thì mở ngăn sửa của nó (không còn thì chỉ hiện danh sách)
  initialOpenId?: number
}) {
  const [items, setItems] = useState<MaintenanceResponse[] | null>(null)
  const [rooms, setRooms] = useState<RoomResponse[]>([])
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [completing, setCompleting] = useState<MaintenanceResponse | null>(null)

  // Tải riêng: danh sách phòng (chỉ để chọn trong khung sửa) lỗi thì vẫn hiện các phiếu
  useEffect(() => {
    listMaintenance()
      .then((list) => {
        setItems(list)
        // Chỉ mở nếu phiếu vẫn chưa xong (có thể vừa được hoàn thành ở tab khác) và người dùng chưa tự mở khung nào
        const chosen = list.find((m) => m.id === initialOpenId)
        if (chosen && isUnfinished(chosen)) setDraft((open) => open ?? { mode: 'edit', item: chosen })
      })
      .catch((e: Error) => setError(e.message))
    listRooms()
      .then(setRooms)
      .catch((e: Error) => setError(e.message))
    // Thực tế chỉ chạy lúc mở trang: App đổi key (dựng lại trang) mỗi khi initialOpenId đổi
  }, [initialOpenId])

  async function reload() {
    setItems(await listMaintenance())
  }

  // Đã lưu / hoàn thành được: tải lại bảng (lỗi tải lại hiện ở trang) rồi mới đóng khung
  async function reloadAfterSave() {
    try {
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  // Thao tác lỗi (vd 409: phiếu đã đổi ở tab khác) thì vẫn tải lại để bảng đúng với dữ liệu thật
  async function runAction(action: () => Promise<unknown>) {
    try {
      await action()
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
      await reloadQuietly()
    }
  }

  // Tải lại sau lỗi: giữ lời nhắn lỗi đang hiện, bỏ qua lỗi của chính lần tải lại
  async function reloadQuietly() {
    try {
      await reload()
    } catch {
      // lời nhắn của thao tác lỗi đã hiện
    }
  }

  function handleReopen(item: MaintenanceResponse) {
    const warning = item.expenseId !== null && item.cost !== null
      ? ` Khoản chi sửa chữa ${formatVnd(item.cost)} đã ghi sẽ bị xoá.`
      : ''
    if (!window.confirm(`Mở lại phiếu "${item.title}"?${warning}`)) return
    void runAction(() => reopenMaintenance(item.id))
  }

  function handleDelete(item: MaintenanceResponse) {
    const note = item.expenseId !== null ? ' Khoản chi đã ghi vẫn được giữ.' : ''
    if (!window.confirm(`Xoá phiếu "${item.title}"?${note}`)) return
    void runAction(() => deleteMaintenance(item.id))
  }

  const summary = items && summarizeMaintenance(items)
  const shown = items ? filterMaintenance(items, statusFilter, query) : []
  const editingId = draft?.mode === 'edit' ? draft.item.id : null

  return (
    <section>
      <div className="page-header">
        <h1>Sửa chữa</h1>
        <button type="button" className="btn btn-primary" onClick={() => setDraft({ mode: 'create' })}>
          <Plus size={18} aria-hidden="true" />
          Báo hỏng
        </button>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {items === null || summary === null ? (
        !error && <p>Đang tải...</p>
      ) : items.length === 0 ? (
        <p className="empty-state">Chưa có phiếu sửa chữa nào. Bấm “Báo hỏng” khi có đồ hỏng trong phòng hoặc khu chung.</p>
      ) : (
        <>
          <div className="card list-toolbar">
            <div>
              <p className="list-summary">
                {summary.unfinished} việc chưa xong / {summary.total} phiếu
              </p>
              <p className="list-summary-note">Đã chi sửa chữa {formatVnd(summary.cost)}</p>
            </div>
            <div className="flex w-full flex-wrap gap-3 sm:w-auto">
              <label className="field mb-0 w-full sm:w-44">
                Trạng thái
                <select className="w-full min-w-0" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}>
                  {STATUS_FILTERS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field mb-0 w-full sm:w-72">
                Tìm việc, phòng
                <input
                  type="search"
                  placeholder="Việc, mô tả hoặc phòng…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="empty-state">
              {query.trim() ? `Không có phiếu nào khớp “${query.trim()}”.` : 'Không có phiếu nào ở trạng thái này.'}
            </p>
          ) : (
            <div className="table-wrap">
              <table className="table-responsive" aria-label="Phiếu sửa chữa">
                <thead>
                  <tr>
                    <th>Phòng</th>
                    <th>Việc</th>
                    <th>Ngày báo</th>
                    <th>Trạng thái</th>
                    <th className="num">Chi phí</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((item) => (
                    <tr
                      key={item.id}
                      {...clickableRow<HTMLTableRowElement>(
                        () => setDraft({ mode: 'edit', item }),
                        `Sửa phiếu ${item.title}`,
                      )}
                    >
                      <td data-label="Phòng" className="nowrap">
                        {item.roomId !== null && item.roomCode !== null ? (
                          <RoomLink
                            code={item.roomCode}
                            onOpen={onOpenRoom && (() => onOpenRoom(item.roomId as number))}
                          />
                        ) : (
                          COMMON_AREA
                        )}
                      </td>
                      <td data-label="Việc">
                        {/* một khối: trên điện thoại ô là flex, việc và mô tả phải nằm cùng bên phải */}
                        <div>
                          {item.title}
                          {item.description && <p className="mb-0 text-sm text-ink-muted">{item.description}</p>}
                        </div>
                      </td>
                      <td data-label="Ngày báo" className="nowrap">
                        {formatDate(item.reportedDate)}
                      </td>
                      <td data-label="Trạng thái">
                        <div>
                          <span className={`badge ${MAINTENANCE_STATUS_BADGES[item.status]}`}>
                            {MAINTENANCE_STATUS_LABELS[item.status]}
                          </span>
                          {item.resolvedDate && (
                            <p className="mb-0 text-sm text-ink-muted nowrap">Xong {formatDate(item.resolvedDate)}</p>
                          )}
                        </div>
                      </td>
                      <td data-label="Chi phí" className="num">
                        <div>
                          {item.cost !== null &&
                            (hasRecordedExpense(item) ? (
                              formatVnd(item.cost)
                            ) : (
                              // Khoản chi đã bị xoá tay ở Thu chi: không còn tính là đã chi
                              <>
                                <span className="text-ink-muted line-through">{formatVnd(item.cost)}</span>
                                <p className="mb-0 text-sm text-ink-muted">khoản chi đã xoá</p>
                              </>
                            ))}
                          {hasRecordedExpense(item) && item.resolvedDate && onOpenExpenses && (
                            <p className="mb-0 text-sm">
                              <button
                                type="button"
                                className="link-button no-print"
                                onClick={() => onOpenExpenses(item.resolvedDate!.slice(0, 7))}
                              >
                                Xem khoản chi
                              </button>
                            </p>
                          )}
                        </div>
                      </td>
                      <td data-label="" className="actions">
                        {isUnfinished(item) ? (
                          <IconButton label={`Hoàn thành ${item.title}`} onClick={() => setCompleting(item)}>
                            <CircleCheck size={18} aria-hidden="true" />
                          </IconButton>
                        ) : (
                          <IconButton label={`Mở lại ${item.title}`} onClick={() => handleReopen(item)}>
                            <RotateCcw size={18} aria-hidden="true" />
                          </IconButton>
                        )}
                        <IconButton label={`Xoá phiếu ${item.title}`} danger onClick={() => handleDelete(item)}>
                          <Trash2 size={18} aria-hidden="true" />
                        </IconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {draft && (
        <MaintenanceDrawer
          key={editingId ?? 'new'}
          rooms={rooms}
          editing={draft.mode === 'edit' ? draft.item : undefined}
          onClose={() => setDraft(null)}
          onSaved={async () => {
            await reloadAfterSave()
            // chỉ đóng nếu khung vẫn đang mở đúng phiếu này
            setDraft((open) => (open === draft ? null : open))
          }}
        />
      )}

      {completing && (
        <CompleteMaintenanceDialog
          item={completing}
          onClose={() => setCompleting(null)}
          onFailed={() => void reloadQuietly()}
          onCompleted={async () => {
            await reloadAfterSave()
            setCompleting(null)
          }}
        />
      )}
    </section>
  )
}

export default MaintenancePage
