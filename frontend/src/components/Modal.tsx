import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

// Phần tử Tab tới được (bỏ tabindex="-1")
const TABBABLE = 'button, input, select, textarea, [tabindex]'

function tabbables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return []
  return Array.from(root.querySelectorAll<HTMLElement>(TABBABLE)).filter(
    (el) => el.tabIndex >= 0 && !el.hasAttribute('disabled'),
  )
}

// Hộp nổi của DateInput / MonthInput (Popover) đang mở trong hộp thoại: phím Escape / Tab là của nó
function popoverOpen(): boolean {
  return document.querySelector('.popover') !== null
}

// Hộp thoại giữa màn hình, có nền mờ phía sau.
// Vẽ vào <body> (portal) để không bị khung `.card` cắt (backdrop-filter giữ chân phần tử position: fixed).
// Escape, nút Đóng hoặc bấm ra nền mờ: gọi onClose. Khi mở, focus vào ô đầu tiên của phần nội dung
// (vd ô tìm kiếm); Tab chỉ đi vòng trong hộp; khi đóng, focus trả về phần tử đã mở nó.
export default function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  // Hộp rộng hơn cho nội dung có bảng nhiều cột (mặc định: hẹp, vừa một form)
  wide?: boolean
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  // onClose thường là hàm mới mỗi lần render; giữ trong ref để effect chỉ chạy khi mở / đóng
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const first = tabbables(bodyRef.current)[0] ?? tabbables(dialogRef.current)[0]
    first?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (popoverOpen()) return
      if (event.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = tabbables(dialogRef.current)
      if (items.length === 0) return
      const active = document.activeElement
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      // Focus lọt ra ngoài hộp, hoặc đang ở đầu / cuối: vòng lại
      if (!dialogRef.current?.contains(active)) {
        event.preventDefault()
        firstItem.focus()
      } else if (event.shiftKey && active === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      opener?.focus()
    }
  }, [])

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
          <button type="button" className="btn btn-secondary modal-close" onClick={onClose} aria-label="Đóng">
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
