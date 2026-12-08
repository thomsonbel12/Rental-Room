import { useEffect, useRef, type ReactNode } from 'react'

// Hộp nổi ngay dưới phần tử cha có class `relative`.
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
  const ref = useRef<HTMLDivElement>(null)
  // onClose thường là hàm mới mỗi lần render; giữ trong ref để effect chỉ chạy lại khi open đổi
  // (nếu không, mỗi lần render sẽ trả focus về nút mở)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCloseRef.current()
    }
    function handleMouseDown(event: MouseEvent) {
      // Bấm vào phần tử cha (ô nhập + nút mở) không tính là bấm ra ngoài
      const parent = ref.current?.parentElement
      if (parent && !parent.contains(event.target as Node)) onCloseRef.current()
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleMouseDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleMouseDown)
      opener?.focus()
    }
  }, [open])

  if (!open) return null
  return (
    <div ref={ref} role="dialog" aria-label={label} className="popover">
      {children}
    </div>
  )
}
