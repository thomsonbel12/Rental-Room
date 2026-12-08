import { useRef, useState, type MouseEvent } from 'react'

// Bấm nền mờ trong khoảng này sau khi mở thì bỏ qua (ms)
const BACKDROP_GUARD_MS = 300

// Bấm nền mờ của khung trượt (EditDrawer, ViewDrawer) để đóng: chỉ khi cả lúc nhấn lẫn lúc thả đều ở nền
// (kéo chọn chữ trong khung rồi thả ra ngoài không tính), và không ngay sau khi mở (lần bấm thứ hai của
// double-click vào dòng rơi đúng vào nền mờ). Trả về props gắn vào phần tử nền mờ.
export function useBackdropClose(onClose: () => void) {
  const [openedAt] = useState(() => Date.now())
  const pressOnBackdrop = useRef(false)
  return {
    onMouseDown(event: MouseEvent<HTMLElement>) {
      pressOnBackdrop.current = event.target === event.currentTarget && Date.now() - openedAt > BACKDROP_GUARD_MS
    },
    onClick(event: MouseEvent<HTMLElement>) {
      if (pressOnBackdrop.current && event.target === event.currentTarget) onClose()
      pressOnBackdrop.current = false
    },
  }
}
