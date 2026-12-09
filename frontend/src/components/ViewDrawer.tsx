import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useBackdropClose } from './useBackdropClose'
import { useDialogFocus } from './useDialogFocus'

// Khung trượt từ phải chỉ để xem (vd Hồ sơ người thuê): cùng kiểu với EditDrawer (nền --surface, rộng 26rem,
// điện thoại phủ toàn màn hình, Escape / nền mờ / Đóng để đóng, focus trả về chỗ đã mở) nhưng không có form
// và nút Lưu — cuối khung chỉ có Đóng.
export default function ViewDrawer({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  useDialogFocus(dialogRef, bodyRef, onClose)
  const backdrop = useBackdropClose(onClose)

  return createPortal(
    <div className="drawer-backdrop" {...backdrop}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="drawer">
        <div className="modal-header drawer-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn btn-secondary modal-close" onClick={onClose} aria-label="Đóng">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div ref={bodyRef} className="drawer-body">
          {children}
        </div>
        <div className="form-actions drawer-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
