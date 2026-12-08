import type { ReactNode } from 'react'

// Nút chỉ có icon trong bảng (Xoá, Trả cọc, Kết thúc...). Không có chữ nên luôn có:
// aria-label (trình đọc màn hình đọc, test tìm theo nó) và title (rê chuột thấy chữ).
// danger: màu nguy hiểm cho thao tác xoá. children: icon lucide (aria-hidden), có thể kèm số (vd số xe).
export default function IconButton({
  label,
  title = label,
  danger = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string
  title?: string
  danger?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={danger ? 'btn-icon btn-icon-danger' : 'btn-icon'}
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
