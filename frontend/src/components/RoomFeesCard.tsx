import { useState } from 'react'
import { saveRoomFees } from '../api/rooms'
import type { FeeItem } from '../api/types'
import { isValidAmount, MAX_FEES, toFeeRequests, toFeeRows, type FeeRow } from '../lib/fees'
import FeeListEditor from './FeeListEditor'

interface RoomFeesCardProps {
  roomId: number
  fees: FeeItem[]
  onSaved: (fees: FeeItem[]) => void
}

// Phí chỉ thu ở phòng này (máy lạnh, chỗ để xe...). Hoá đơn cộng chúng sau phí chung ở Cài đặt.
function RoomFeesCard({ roomId, fees, onSaved }: RoomFeesCardProps) {
  const [rows, setRows] = useState<FeeRow[]>(() => toFeeRows(fees))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  function edit(next: FeeRow[]) {
    setRows(next)
    setSuccess(false)
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const saved = await saveRoomFees(roomId, toFeeRequests(rows))
      setRows(toFeeRows(saved))
      setSuccess(true)
      onSaved(saved)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const allValid = rows.every((f) => isValidAmount(f.amount))

  return (
    <form className="card" aria-label="Phí riêng của phòng" onSubmit={handleSubmit}>
      <h2>Phí riêng của phòng</h2>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {success && <p className="alert-success">Đã lưu phí riêng</p>}
      {rows.length === 0 ? (
        <p className="empty-state">Chưa có phí riêng. Phí riêng được cộng thêm vào phí chung ở Cài đặt.</p>
      ) : (
        <FeeListEditor fees={rows} onChange={edit} />
      )}
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={rows.length >= MAX_FEES}
          onClick={() => edit([...rows, { name: '', amount: '0' }])}
        >
          Thêm phí
        </button>
        <button type="submit" className="btn btn-primary" disabled={!allValid || saving}>
          Lưu phí riêng
        </button>
      </div>
    </form>
  )
}

export default RoomFeesCard
