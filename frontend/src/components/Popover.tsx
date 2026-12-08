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

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    function handleMouseDown(event: MouseEvent) {
      // Bấm vào phần tử cha (ô nhập + nút mở) không tính là bấm ra ngoài
      const parent = ref.current?.parentElement
      if (parent && !parent.contains(event.target as Node)) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleMouseDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleMouseDown)
      opener?.focus()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div ref={ref} role="dialog" aria-label={label} className="popover">
      {children}
    </div>
  )
}
