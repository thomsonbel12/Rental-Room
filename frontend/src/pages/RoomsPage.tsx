import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoom, deleteRoom, listRooms, updateRoom } from '../api/rooms'
import type { RoomResponse } from '../api/types'
import RoomLink from '../components/RoomLink'
import { formatVnd } from '../lib/format'
import type { OpenRoom } from '../navigation'

function RoomsPage({ onOpenRoom }: { onOpenRoom?: OpenRoom }) {
  const [rooms, setRooms] = useState<RoomResponse[] | null>(null)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [code, setCode] = useState('')
  const [monthlyRent, setMonthlyRent] = useState('')
  const [note, setNote] = useState('')

  async function reload() {
    setRooms(await listRooms())
  }

  useEffect(() => {
    listRooms()
      .then(setRooms)
      .catch((e: Error) => setError(e.message))
  }, [])

  function resetForm() {
    setEditingId(null)
    setCode('')
    setMonthlyRent('')
    setNote('')
  }

  function startEdit(room: RoomResponse) {
    setEditingId(room.id)
    setCode(room.code)
    setMonthlyRent(String(room.monthlyRent))
    setNote(room.note ?? '')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const request = {
      code: code.trim().toLocaleUpperCase('vi'),
      monthlyRent: Number(monthlyRent),
      note: note.trim() === '' ? null : note.trim(),
    }
    try {
      if (editingId === null) {
        await createRoom(request)
      } else {
        await updateRoom(editingId, request)
      }
      await reload()
      resetForm()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function handleDelete(room: RoomResponse) {
    if (!window.confirm(`Xoá phòng ${room.code}?`)) return
    try {
      await deleteRoom(room.id)
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Phòng</h1>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      <form className="card form-grid" onSubmit={handleSubmit}>
        <label className="field">
          Mã phòng
          <input className="uppercase" value={code} onChange={(e) => setCode(e.target.value)} required />
        </label>
        <label className="field">
          Tiền phòng
          <input
            type="number"
            min="0"
            step="1"
            value={monthlyRent}
            onChange={(e) => setMonthlyRent(e.target.value)}
            required
          />
        </label>
        <label className="field">
          Ghi chú
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            {editingId === null ? 'Thêm' : 'Lưu'}
          </button>
          {editingId !== null && (
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Huỷ
            </button>
          )}
        </div>
      </form>

      {rooms === null ? (
        !error && <p>Đang tải...</p>
      ) : rooms.length === 0 ? (
        <p className="empty-state">Chưa có phòng nào. Thêm phòng đầu tiên ở khung phía trên.</p>
      ) : (
        <div className="table-wrap">
          <table className="table-responsive">
            <thead>
              <tr>
                <th>Mã phòng</th>
                <th>Tiền phòng</th>
                <th>Ghi chú</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => (
                <tr key={room.id}>
                  <td data-label="Mã phòng">
                    <RoomLink code={room.code} onOpen={onOpenRoom && (() => onOpenRoom(room.id))} />
                  </td>
                  <td data-label="Tiền phòng" className="num">
                    {formatVnd(room.monthlyRent)}
                  </td>
                  <td data-label="Ghi chú">{room.note}</td>
                  <td data-label="" className="actions">
                    <button type="button" className="btn btn-secondary" onClick={() => startEdit(room)}>
                      Sửa
                    </button>
                    <button type="button" className="btn btn-danger" onClick={() => handleDelete(room)}>
                      Xoá
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default RoomsPage
