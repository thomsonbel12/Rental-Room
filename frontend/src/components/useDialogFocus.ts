import { useEffect, useRef, type RefObject } from 'react'

// Phần tử Tab tới được (bỏ tabindex="-1")
const TABBABLE = 'a[href], button, input, select, textarea, [tabindex]'

export function tabbables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return []
  return Array.from(root.querySelectorAll<HTMLElement>(TABBABLE)).filter(
    (el) => el.tabIndex >= 0 && !el.hasAttribute('disabled'),
  )
}

// Hộp nổi của DateInput / MonthInput (Popover) đang mở trong hộp thoại: phím Escape / Tab là của nó
function popoverOpen(): boolean {
  return document.querySelector('.popover') !== null
}

// Hộp thoại khác đang mở chồng lên hộp này (vd "Chọn người ở cùng" mở từ form Tạo hợp đồng):
// phím Escape / Tab là của hộp trên cùng — hộp mở sau nằm sau trong <body>
function coveredByAnotherDialog(dialog: HTMLElement | null): boolean {
  const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]')
  const top = dialogs[dialogs.length - 1]
  return dialog !== null && top !== undefined && top !== dialog
}

// Hành vi bàn phím chung của hộp thoại (Modal) và khung sửa (EditDrawer):
// khi mở, focus vào ô đầu tiên của phần nội dung (bodyRef), không có thì ô đầu của cả hộp;
// Escape gọi onClose; Tab chỉ đi vòng trong hộp; khi đóng (unmount), focus trả về phần tử đã mở nó.
export function useDialogFocus(
  dialogRef: RefObject<HTMLElement | null>,
  bodyRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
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
      if (popoverOpen() || coveredByAnotherDialog(dialogRef.current)) return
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
    // ref là object ổn định (useRef) nên effect chỉ chạy lúc mở / đóng
  }, [dialogRef, bodyRef])
}
