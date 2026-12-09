import { useState, type FormEvent, type ReactNode } from 'react'
import Modal from './Modal'

// Form Thêm / Tạo mở trong hộp thoại (Phòng, Người thuê, Hợp đồng, Thu chi): mở bằng nút ở đầu trang.
// Hành vi như EditDrawer: onSubmit gọi API, tải lại danh sách rồi tự đóng hộp (trang làm). Nếu onSubmit ném lỗi,
// message (tiếng Việt từ API) hiện ngay trong hộp và hộp vẫn mở. Đang lưu thì không đóng được
// (Huỷ / Đóng khoá, Escape và nền mờ bỏ qua). Focus ô đầu tiên khi mở, trả về nút đã mở khi đóng (Modal).
export default function FormDialog({
  title,
  submitLabel,
  onClose,
  onSubmit,
  submitDisabled = false,
  wide = false,
  children,
}: {
  title: string
  submitLabel: string
  onClose: () => void
  onSubmit: () => Promise<void>
  submitDisabled?: boolean
  // Form nhiều ô (Tạo hợp đồng): hộp rộng, 3 cột
  wide?: boolean
  // Các ô `.field` (xếp bằng `.form-grid`)
  children: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function requestClose() {
    if (!busy) onClose()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || submitDisabled) return
    setBusy(true)
    setError('')
    try {
      await onSubmit()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={requestClose} wide={wide} closeDisabled={busy}>
      <form className="form-dialog" onSubmit={(event) => void handleSubmit(event)}>
        {error && (
          <p role="alert" className="alert-error mb-0">
            {error}
          </p>
        )}
        <div className="form-grid">{children}</div>
        <div className="form-actions form-dialog-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || submitDisabled}>
            {submitLabel}
          </button>
          <button type="button" className="btn btn-secondary" onClick={requestClose} disabled={busy}>
            Huỷ
          </button>
        </div>
      </form>
    </Modal>
  )
}
