import { useState } from 'react'
import { saveRoomAmenities } from '../api/amenities'
import type { AmenityCondition, AmenityResponse, RoomAmenityResponse } from '../api/types'
import { CONDITION_LABELS, CONDITIONS, isValidQuantity } from '../lib/amenities'

interface RoomAmenitiesCardProps {
  roomId: number
  catalog: AmenityResponse[]
  items: RoomAmenityResponse[]
  onOpenSettings: () => void
}

// Một dòng đang sửa; số lượng giữ dạng chuỗi để người dùng gõ tự do
interface Row {
  amenityId: number
  quantity: string
  condition: AmenityCondition
  note: string
}

function toRows(items: RoomAmenityResponse[]): Row[] {
  return items.map((i) => ({
    amenityId: i.amenityId,
    quantity: String(i.quantity),
    condition: i.condition,
    note: i.note ?? '',
  }))
}

// Nội thất của một phòng (máy lạnh, giường...). Không kèm tiền — muốn thu thêm thì dùng phí riêng.
function RoomAmenitiesCard({ roomId, catalog, items, onOpenSettings }: RoomAmenitiesCardProps) {
  const [rows, setRows] = useState<Row[]>(() => toRows(items))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  function edit(next: Row[]) {
    setRows(next)
    setSuccess(false)
    setError('')
  }

  function update(index: number, patch: Partial<Row>) {
    edit(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  // Dòng mới chọn sẵn món đầu tiên chưa có trong phòng
  const unused = catalog.find((a) => !rows.some((r) => r.amenityId === a.id))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const saved = await saveRoomAmenities(
        roomId,
        rows.map((r) => ({
          amenityId: r.amenityId,
          quantity: Number(r.quantity),
          condition: r.condition,
          note: r.note.trim() === '' ? null : r.note.trim(),
        })),
      )
      setRows(toRows(saved))
      setSuccess(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const allValid = rows.every((r) => isValidQuantity(r.quantity))

  return (
    <form className="card" aria-label="Nội thất của phòng" onSubmit={handleSubmit}>
      <h2>Nội thất</h2>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {success && <p className="alert-success">Đã lưu nội thất</p>}
      {catalog.length === 0 ? (
        <p className="empty-state">
          Chưa có danh mục nội thất.{' '}
          <button type="button" className="link-button" onClick={onOpenSettings}>
            Thêm danh mục ở Cài đặt
          </button>
        </p>
      ) : rows.length === 0 ? (
        <p className="empty-state">Phòng chưa ghi nội thất nào. Bấm "Thêm nội thất" để ghi máy lạnh, giường...</p>
      ) : (
        <div className="fee-list">
          {rows.map((row, index) => (
            <div className="form-grid fee-row" key={index}>
              <label className="field">
                Nội thất
                <select value={row.amenityId} onChange={(e) => update(index, { amenityId: Number(e.target.value) })}>
                  {catalog
                    // mỗi món chỉ chọn một lần: ẩn món đã có ở dòng khác
                    .filter((a) => a.id === row.amenityId || !rows.some((r) => r.amenityId === a.id))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="field">
                Số lượng
                <input
                  type="text"
                  inputMode="numeric"
                  value={row.quantity}
                  onChange={(e) => update(index, { quantity: e.target.value })}
                />
                {!isValidQuantity(row.quantity) && <span className="alert-error">Số lượng phải từ 1 đến 99</span>}
              </label>
              <label className="field">
                Tình trạng
                <select
                  value={row.condition}
                  onChange={(e) => update(index, { condition: e.target.value as AmenityCondition })}
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {CONDITION_LABELS[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Ghi chú
                <input
                  type="text"
                  value={row.note}
                  maxLength={200}
                  onChange={(e) => update(index, { note: e.target.value })}
                />
              </label>
              <div>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => edit(rows.filter((_, i) => i !== index))}
                >
                  Xoá
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!unused}
          onClick={() =>
            unused && edit([...rows, { amenityId: unused.id, quantity: '1', condition: 'GOOD', note: '' }])
          }
        >
          Thêm nội thất
        </button>
        <button type="submit" className="btn btn-primary" disabled={!allValid || saving}>
          Lưu nội thất
        </button>
      </div>
    </form>
  )
}

export default RoomAmenitiesCard
