import { useState, type FormEvent } from 'react'
import { completeMaintenance } from '../api/maintenance'
import type { MaintenanceResponse } from '../api/types'
import { formatDate, todayIso } from '../lib/format'
import { defaultResolvedDate, placeLabel } from '../lib/maintenance'
import DateInput from './DateInput'
import Modal from './Modal'
import MoneyInput from './MoneyInput'

// Hoàn thành phiếu: ngày xong + chi phí (tuỳ chọn). Có chi phí thì backend tự ghi một khoản chi "Sửa chữa"
// vào ngày xong. Hộp thoại là bước xác nhận; xong gọi onCompleted (trang tải lại và đóng hộp).
export default function CompleteMaintenanceDialog({
  item,
  onClose,
  onCompleted,
  onFailed,
}: {
  item: MaintenanceResponse
  onClose: () => void
  onCompleted: () => Promise<void> | void
  // Hoàn thành lỗi (vd 409: phiếu đã được hoàn thành ở tab khác): trang tải lại danh sách, hộp vẫn mở để thấy lỗi
  onFailed?: () => void
}) {
  const today = todayIso()
  const [resolvedDate, setResolvedDate] = useState(() => defaultResolvedDate(item.reportedDate, todayIso()))
  const [cost, setCost] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await completeMaintenance(item.id, { resolvedDate, cost: cost === '' ? null : Number(cost) })
      await onCompleted()
    } catch (e) {
      setError((e as Error).message)
      onFailed?.()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Hoàn thành — ${item.title}`} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={(event) => void handleSubmit(event)}>
        {error && (
          <p role="alert" className="alert-error mb-0">
            {error}
          </p>
        )}
        <p className="mb-0">
          {placeLabel(item)}, báo ngày {formatDate(item.reportedDate)}.
        </p>
        <label className="field">
          Ngày sửa xong
          <DateInput value={resolvedDate} onChange={setResolvedDate} min={item.reportedDate} max={today} required />
        </label>
        <label className="field">
          Chi phí (không bắt buộc)
          <MoneyInput value={cost} onChange={setCost} />
        </label>
        <p className="mb-0 text-sm text-ink-muted">Có chi phí thì sẽ tự ghi một khoản chi “Sửa chữa” vào ngày sửa xong.</p>
        <div className="form-actions modal-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || resolvedDate === ''}>
            Hoàn thành
          </button>
        </div>
      </form>
    </Modal>
  )
}
