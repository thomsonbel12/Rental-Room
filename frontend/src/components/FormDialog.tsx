import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Modal from './Modal'

// Form Thêm / Tạo mở trong hộp thoại (Phòng, Người thuê, Hợp đồng, Thu chi): mở bằng nút ở đầu trang.
// Hành vi như EditDrawer: onSubmit gọi API, tải lại danh sách rồi tự đóng hộp (trang làm). Nếu onSubmit ném lỗi,
// message (tiếng Việt từ API) hiện ngay trong hộp, được cuộn tới và nhận focus; hộp vẫn mở. Đang lưu thì không đóng được
// (Huỷ / Đóng khoá, Escape và nền mờ bỏ qua). Đã nhập gì (dirty) thì hỏi trước khi đóng để không mất chữ.
// Focus ô đầu tiên khi mở (màn hình cảm ứng: focus hộp), trả về nút đã mở khi đóng (Modal).
export default function FormDialog({
  title,
  submitLabel,
  onClose,
  onSubmit,
  dirty = false,
  wide = false,
  children,
}: {
  title: string
  submitLabel: string
  onClose: () => void
  onSubmit: () => Promise<void>
  // Form đã có chữ người dùng nhập (trang tự so với form trống)
  dirty?: boolean
  // Form nhiều ô (Tạo hợp đồng): hộp rộng, 3 cột
  wide?: boolean
  // Các ô `.field` (xếp bằng `.form-grid`)
  children: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Đếm số lần lỗi: lỗi giống hệt lần trước vẫn được cuộn tới và focus lại
  const [errorCount, setErrorCount] = useState(0)
  const alertRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (errorCount === 0) return
    const alert = alertRef.current
    // Điện thoại: lỗi ở đầu tấm trượt, nút gửi ở cuối — cuộn lên cho thấy, và focus để focus không rơi về <body>
    alert?.scrollIntoView?.({ block: 'nearest' })
    alert?.focus()
  }, [errorCount])

  function requestClose() {
    if (busy) return
    if (dirty && !window.confirm('Bỏ thông tin đang nhập?')) return
    onClose()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await onSubmit()
    } catch (e) {
      setError((e as Error).message)
      setErrorCount((count) => count + 1)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={requestClose} wide={wide} closeDisabled={busy}>
      <form className="form-dialog" onSubmit={(event) => void handleSubmit(event)}>
        {error && (
          <p ref={alertRef} role="alert" tabIndex={-1} className="alert-error mb-0">
            {error}
          </p>
        )}
        <div className="form-grid">{children}</div>
        <div className="form-actions form-dialog-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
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
