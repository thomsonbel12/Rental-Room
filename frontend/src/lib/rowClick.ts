import type { KeyboardEvent, MouseEvent } from 'react'

// Phần tử bấm được riêng trong dòng (mã phòng mở Chi tiết phòng, nút icon, ô nhập...): bấm vào chúng không mở khung sửa.
// `[tabindex]` khớp cả chính dòng (tabIndex 0) — được tính riêng bên dưới.
const INTERACTIVE = 'button, a, input, select, textarea, label, [tabindex]'

/**
 * Props cho một dòng bấm được (tr của bảng, li của danh sách): bấm chuột hoặc Enter / Space khi dòng đang có focus
 * thì gọi `open` (vd mở khung sửa). Dòng nhận focus bằng Tab; `label` là tên đọc cho trình đọc màn hình (vd "Sửa phòng P101").
 */
export function clickableRow<E extends HTMLElement>(open: () => void, label: string, className = '') {
  return {
    tabIndex: 0,
    'aria-label': label,
    className: `row-clickable ${className}`.trim(),
    onClick(event: MouseEvent<E>) {
      // Lần bấm thứ hai của double-click: khung đã mở từ lần đầu (không thì lần hai rơi vào nền mờ và đóng khung)
      if (event.detail > 1) return
      const inner = (event.target as Element).closest(INTERACTIVE)
      if (inner && inner !== event.currentTarget) return
      // Đang bôi đen chữ trong dòng (vd để chép số điện thoại) thì không mở
      if (window.getSelection()?.toString()) return
      open()
    },
    onKeyDown(event: KeyboardEvent<E>) {
      // Chỉ khi focus ở chính dòng; Enter trong nút / ô nhập bên trong là việc của chúng
      if (event.target !== event.currentTarget) return
      if (event.repeat) return // giữ phím: chỉ mở một lần
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault() // Space không cuộn trang
        open()
      }
    },
  }
}
