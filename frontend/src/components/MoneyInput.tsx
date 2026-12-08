// Ô nhập tiền: hiện dấu chấm mỗi 3 chữ số (2.500.000, giống cách hiển thị tiền vi-VN),
// còn giá trị trao đổi với trang là chuỗi chỉ gồm chữ số ('2500000') — trang vẫn dùng Number(value).
import { useLayoutEffect, useRef, type InputHTMLAttributes } from 'react'

const SEPARATOR = '.'

function formatDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, SEPARATOR)
}

/** Vị trí trong chuỗi đã định dạng ngay sau chữ số thứ `count`. */
function positionAfterDigits(formatted: string, count: number): number {
  if (count === 0) return 0
  let seen = 0
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i]) && ++seen === count) return i + 1
  }
  return formatted.length
}

type MoneyInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'> & {
  value: string
  onChange: (digits: string) => void
}

function MoneyInput({ value, onChange, ...rest }: MoneyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  // Vị trí con trỏ cần đặt lại sau khi React ghi giá trị đã định dạng (không thì con trỏ nhảy về cuối)
  const pendingCaret = useRef<number | null>(null)
  const formatted = formatDigits(value)

  useLayoutEffect(() => {
    const input = inputRef.current
    if (input && pendingCaret.current !== null && document.activeElement === input) {
      input.setSelectionRange(pendingCaret.current, pendingCaret.current)
    }
    pendingCaret.current = null
  })

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const raw = event.target.value
    const caret = event.target.selectionStart ?? raw.length
    const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, '').length
    // Bỏ số 0 ở đầu (giữ một số 0 nếu chỉ có 0)
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    pendingCaret.current = positionAfterDigits(formatDigits(digits), digitsBeforeCaret)
    onChange(digits)
  }

  return (
    <input {...rest} ref={inputRef} type="text" inputMode="numeric" value={formatted} onChange={handleChange} />
  )
}

export default MoneyInput
