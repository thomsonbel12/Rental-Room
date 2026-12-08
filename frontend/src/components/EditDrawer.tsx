import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useDialogFocus } from './useDialogFocus'

// Bấm nền mờ trong khoảng này sau khi mở thì bỏ qua (ms)
const BACKDROP_GUARD_MS = 300

// Khung sửa trượt từ phải (điện thoại: phủ toàn màn hình), mở khi bấm một dòng của bảng.
// Hành vi bàn phím như Modal (useDialogFocus): focus ô đầu, Tab đi vòng trong khung, Escape đóng,
// đóng xong focus trả về dòng đã mở. Lịch / chọn tháng (Popover) mở trong khung được vẽ vào chính khung.
//
// onSave: gửi API, tải lại bảng rồi đóng khung (trang tự làm). Nếu onSave ném lỗi, message của lỗi
// (tiếng Việt từ API) hiện ngay trong khung và khung vẫn mở để sửa tiếp.
export default function EditDrawer({
  title,
  onClose,
  onSave,
  saveDisabled = false,
  children,
}: {
  title: string
  onClose: () => void
  onSave: () => Promise<void>
  // vd ô tiền bắt buộc đang trống
  saveDisabled?: boolean
  // Các ô `.field` của form (giống form Thêm của trang)
  children: ReactNode
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Đang lưu thì không đóng được (Escape, Huỷ, Đóng, nền mờ): tránh "huỷ" mà PUT vẫn tới, hoặc lỗi hiện vào khung đã đóng
  function requestClose() {
    if (!busy) onClose()
  }
  useDialogFocus(dialogRef, bodyRef, requestClose)

  // Bấm nền mờ để đóng: chỉ khi cả lúc nhấn lẫn lúc thả đều ở nền (kéo chọn chữ trong khung rồi thả ra ngoài không tính),
  // và không ngay sau khi mở (lần bấm thứ hai của double-click vào dòng rơi đúng vào nền mờ)
  const [openedAt] = useState(() => Date.now())
  const pressOnBackdrop = useRef(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || saveDisabled) return
    setBusy(true)
    setError('')
    try {
      await onSave()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      className="drawer-backdrop"
      // Chỉ bấm đúng vào nền mờ mới đóng (bấm trong khung, kể cả lịch vẽ trong khung, thì không)
      onMouseDown={(event) => {
        pressOnBackdrop.current = event.target === event.currentTarget && Date.now() - openedAt > BACKDROP_GUARD_MS
      }}
      onClick={(event) => {
        if (pressOnBackdrop.current && event.target === event.currentTarget) requestClose()
        pressOnBackdrop.current = false
      }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="drawer">
        <div className="modal-header drawer-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn btn-secondary modal-close" onClick={requestClose} aria-label="Đóng" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <form className="drawer-form" onSubmit={(event) => void handleSubmit(event)}>
          <div ref={bodyRef} className="drawer-body">
            {error && (
              <p role="alert" className="alert-error">
                {error}
              </p>
            )}
            {children}
          </div>
          <div className="form-actions drawer-footer">
            <button type="submit" className="btn btn-primary" disabled={busy || saveDisabled}>
              Lưu
            </button>
            <button type="button" className="btn btn-secondary" onClick={requestClose} disabled={busy}>
              Huỷ
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
