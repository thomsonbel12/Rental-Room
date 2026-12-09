import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useDialogFocus } from './useDialogFocus'

// Hộp thoại giữa màn hình, có nền mờ phía sau.
// Vẽ vào <body> (portal) để không bị khung `.card` cắt (backdrop-filter giữ chân phần tử position: fixed).
// Escape, nút Đóng hoặc bấm ra nền mờ: gọi onClose. Khi mở, focus vào ô đầu tiên của phần nội dung
// (vd ô tìm kiếm); Tab chỉ đi vòng trong hộp; khi đóng, focus trả về phần tử đã mở nó (useDialogFocus).
export default function Modal({
  title,
  onClose,
  children,
  wide = false,
  closeDisabled = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  // Hộp rộng hơn cho nội dung có bảng nhiều cột (mặc định: hẹp, vừa một form)
  wide?: boolean
  // Khoá nút Đóng (vd đang lưu ở FormDialog); Escape / nền mờ vẫn gọi onClose, FormDialog tự bỏ qua lúc đó
  closeDisabled?: boolean
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  useDialogFocus(dialogRef, bodyRef, onClose)

  return createPortal(
    <div
      className="modal-backdrop"
      // Chỉ bấm đúng vào nền mờ mới đóng. Bấm trong hộp — kể cả trong lịch của DateInput, được vẽ vào chính hộp
      // thoại (Popover) — có target khác nền nên không đóng.
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={wide ? 'modal modal-wide' : 'modal'}
      >
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn btn-secondary modal-close" onClick={onClose} aria-label="Đóng" disabled={closeDisabled}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div ref={bodyRef} className="modal-body">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
