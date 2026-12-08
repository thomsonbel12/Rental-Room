import { useState } from 'react'
import { createMaintenance, updateMaintenance } from '../api/maintenance'
import type { MaintenanceResponse, MaintenanceStatus } from '../api/types'
import { todayIso } from '../lib/format'
import { COMMON_AREA, EDITABLE_STATUSES, MAINTENANCE_STATUS_LABELS } from '../lib/maintenance'
import DateInput from './DateInput'
import EditDrawer from './EditDrawer'

// Khung báo hỏng (editing không có) hoặc sửa phiếu (bấm dòng). Gọi API ở đây; lưu xong gọi onSaved
// (trang tải lại danh sách rồi đóng khung). Lỗi API hiện trong khung (EditDrawer).
// Phiếu đã xong: không có ô Trạng thái (mở lại / hoàn thành bằng nút riêng).
export default function MaintenanceDrawer({
  rooms,
  editing,
  defaultRoomId = null,
  roomFixed = false,
  onClose,
  onSaved,
}: {
  rooms: { id: number; code: string }[]
  editing?: MaintenanceResponse
  // Báo hỏng từ trang phòng: điền sẵn phòng đó
  defaultRoomId?: number | null
  // Mở từ trang phòng: không đổi được phòng (không có "Khu chung")
  roomFixed?: boolean
  onClose: () => void
  onSaved: () => Promise<void> | void
}) {
  // '' = khu chung
  const [roomId, setRoomId] = useState(() => {
    const id = editing ? editing.roomId : defaultRoomId
    return id === null ? '' : String(id)
  })
  const [title, setTitle] = useState(editing?.title ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [reportedDate, setReportedDate] = useState(editing?.reportedDate ?? todayIso())
  const [status, setStatus] = useState<MaintenanceStatus>(editing?.status ?? 'OPEN')
  const done = editing?.status === 'DONE'
  // Phòng của phiếu luôn có trong danh sách chọn, kể cả khi danh sách phòng chưa tải được
  const roomOptions =
    editing?.roomId != null && editing.roomCode !== null && !rooms.some((r) => r.id === editing.roomId)
      ? [...rooms, { id: editing.roomId, code: editing.roomCode }]
      : rooms
  // Ngày báo không ở tương lai, và phiếu đã xong thì không sau ngày xong (backend cũng chặn)
  const today = todayIso()
  const maxReported = editing?.resolvedDate && editing.resolvedDate < today ? editing.resolvedDate : today

  async function save() {
    const request = {
      roomId: roomId === '' ? null : Number(roomId),
      title: title.trim(),
      description: description.trim() === '' ? null : description.trim(),
      reportedDate,
      status: done ? null : status,
    }
    if (editing) {
      await updateMaintenance(editing.id, request)
    } else {
      await createMaintenance(request)
    }
    await onSaved()
  }

  return (
    <EditDrawer
      title={editing ? 'Sửa phiếu sửa chữa' : 'Báo hỏng'}
      onClose={onClose}
      onSave={save}
      saveDisabled={title.trim() === '' || reportedDate === ''}
    >
      <label className="field">
        Phòng
        <select value={roomId} onChange={(e) => setRoomId(e.target.value)} disabled={roomFixed}>
          {!roomFixed && <option value="">{COMMON_AREA}</option>}
          {roomOptions.map((room) => (
            <option key={room.id} value={String(room.id)}>
              {room.code}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Việc cần sửa
        <input
          value={title}
          maxLength={120}
          placeholder="Vd: Vòi nước rỉ, bóng đèn cháy…"
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </label>
      <label className="field">
        Mô tả
        <textarea value={description} maxLength={500} rows={3} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label className="field">
        Ngày báo
        <DateInput value={reportedDate} onChange={setReportedDate} max={maxReported} required />
      </label>
      {!done && (
        <label className="field">
          Trạng thái
          <select value={status} onChange={(e) => setStatus(e.target.value as MaintenanceStatus)}>
            {EDITABLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {MAINTENANCE_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      )}
    </EditDrawer>
  )
}
