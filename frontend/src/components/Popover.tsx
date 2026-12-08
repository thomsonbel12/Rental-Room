import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

// Phần tử Tab tới được trong hộp (bỏ tabindex="-1", vd các ngày không được chọn của lịch)
const TABBABLE = 'button, input, select, textarea, [tabindex]'

function tabbables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return []
  return Array.from(root.querySelectorAll<HTMLElement>(TABBABLE)).filter(
    (el) => el.tabIndex >= 0 && !el.hasAttribute('disabled'),
  )
}

// Hộp thoại (Modal) có aria-modal="true": trình đọc màn hình bỏ qua mọi thứ nằm ngoài nó,
// nên lịch mở trong Modal phải được vẽ vào chính hộp thoại đó.
const MODAL_DIALOG = '[role="dialog"][aria-modal="true"]'

// Hộp nổi ngay dưới phần tử cha (ô nhập + nút mở).
// Hộp được vẽ bằng portal — vào Modal chứa neo nếu có, không thì vào <body> — với position: fixed,
// nên không bị cắt bởi khung cuộn (vd `.table-wrap` có overflow-x: auto, `.modal-body` có overflow-y: auto).
// Toạ độ tính lại khi cuộn / đổi cỡ cửa sổ.
// Đóng khi bấm Escape hoặc bấm ra ngoài; khi đóng, focus trả về phần tử đã mở nó.
export default function Popover({
  open,
  onClose,
  children,
  label,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
  label: string
}) {
  // Mốc ẩn nằm tại chỗ trong cây DOM; phần tử cha của nó là "neo" của hộp
  const markerRef = useRef<HTMLSpanElement | null>(null)
  // Nơi vẽ hộp: chỉ biết khi mốc đã nằm trong DOM. Callback ref ổn định (useCallback) nên chỉ chạy lúc gắn / gỡ.
  const [container, setContainer] = useState<Element | null>(null)
  const attachMarker = useCallback((marker: HTMLSpanElement | null) => {
    markerRef.current = marker
    setContainer(marker ? (marker.closest(MODAL_DIALOG) ?? document.body) : null)
  }, [])
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  // onClose thường là hàm mới mỗi lần render; giữ trong ref để effect chỉ chạy lại khi open đổi
  // (nếu không, mỗi lần render sẽ trả focus về nút mở)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // Đặt hộp dưới neo; nếu bên dưới không đủ chỗ mà bên trên đủ thì lật lên trên.
  // Không cho tràn mép phải màn hình.
  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const anchor = markerRef.current?.parentElement
      const box = ref.current
      if (!anchor || !box) return
      const gap = 4
      const a = anchor.getBoundingClientRect()
      const height = box.offsetHeight
      const width = box.offsetWidth
      let top = a.bottom + gap
      if (top + height > window.innerHeight && a.top - gap - height >= 0) top = a.top - gap - height
      const left = Math.max(gap, Math.min(a.left, window.innerWidth - width - gap))
      setPosition({ top, left })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true) // true: bắt cả cuộn của khung con (bảng)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, container]) // container: hộp chỉ được vẽ khi đã biết nơi vẽ

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCloseRef.current()
      if (event.key !== 'Tab') return
      // Hộp nằm cuối <body>, hoặc cuối hộp thoại (Modal) chứa nó, chứ không ngay sau nút mở,
      // nên thứ tự Tab tự nhiên sai; tự giữ thứ tự:
      // nút mở -> Tab -> ô đầu của hộp; ô đầu -> Shift+Tab và ô cuối -> Tab: đóng hộp, focus về nút mở
      const items = tabbables(ref.current)
      const active = document.activeElement
      if (!event.shiftKey && opener && active === opener && items.length > 0) {
        event.preventDefault()
        items[0].focus()
      } else if (items.length > 0 && active === (event.shiftKey ? items[0] : items[items.length - 1])) {
        event.preventDefault()
        onCloseRef.current() // cleanup của effect này trả focus về nút mở
      }
    }
    function handleMouseDown(event: MouseEvent) {
      // Bấm vào neo (ô nhập + nút mở) hoặc trong hộp không tính là bấm ra ngoài
      const target = event.target as Node
      const anchor = markerRef.current?.parentElement
      if (anchor?.contains(target) || ref.current?.contains(target)) return
      onCloseRef.current()
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleMouseDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleMouseDown)
      opener?.focus()
    }
  }, [open])

  return (
    <>
      <span ref={attachMarker} hidden />
      {open &&
        container &&
        createPortal(
          <div
            ref={ref}
            role="dialog"
            aria-label={label}
            className="popover"
            // Lần vẽ đầu chưa có toạ độ: ẩn đi để đo kích thước rồi mới hiện
            style={position ? { top: position.top, left: position.left } : { visibility: 'hidden' }}
          >
            {children}
          </div>,
          container,
        )}
    </>
  )
}
