import { CalendarDays } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { DayPicker } from 'react-day-picker'
import { vi } from 'react-day-picker/locale'
import 'react-day-picker/style.css'
import { formatDate, parseVnDate, todayIso } from '../lib/format'
import Popover from './Popover'

// 'YYYY-MM-DD' -> Date theo giờ máy (new Date('2026-12-05') sẽ lệch múi giờ)
function isoToDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function dateToIso(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// Trả về lỗi tiếng Việt, hoặc '' nếu text hợp lệ (hoặc rỗng)
function validate(text: string, min?: string, max?: string): string {
  if (text.trim() === '') return ''
  const iso = parseVnDate(text)
  if (!iso) return 'Ngày không hợp lệ (dd/mm/yyyy)'
  if (min && iso < min) return `Ngày không được trước ${formatDate(min)}`
  if (max && iso > max) return `Ngày không được sau ${formatDate(max)}`
  return ''
}

// Ô nhập ngày dd/mm/yyyy kèm lịch tiếng Việt. value / onChange là 'YYYY-MM-DD' ('' nếu chưa có).
// Ô chữ đứng trước nút lịch để <label> bọc ngoài trỏ vào ô chữ.
export default function DateInput({
  value,
  onChange,
  min,
  max,
  required,
  disabled,
  id,
  'aria-label': ariaLabel,
}: {
  value: string
  onChange: (iso: string) => void
  min?: string
  max?: string
  required?: boolean
  disabled?: boolean
  id?: string
  'aria-label'?: string
}) {
  const [text, setText] = useState(value ? formatDate(value) : '')
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Chữ không rỗng mà sai / ngoài [min, max] thì chặn submit form (kể cả khi value cũ còn hợp lệ)
  const currentError = validate(text, min, max)
  useEffect(() => {
    inputRef.current?.setCustomValidity(currentError)
  }, [currentError])
  // Đồng bộ text khi value đổi từ bên ngoài (chọn lịch, đặt lại form...)
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    // value rỗng do chính ô này xoá khi nhập sai thì giữ nguyên chữ người dùng đang gõ
    if (value !== '' || validate(text, min, max) === '') {
      setText(value ? formatDate(value) : '')
      setError('')
    }
  }

  function handleTextChange(next: string) {
    setText(next)
    setError('')
    const iso = parseVnDate(next)
    if (iso && validate(next, min, max) === '') {
      onChange(iso)
    } else if (next.trim() === '') {
      onChange('')
    }
  }

  function handleBlur() {
    const message = validate(text, min, max)
    setError(message)
    if (message) onChange('')
  }

  function handlePick(date: Date | undefined) {
    if (!date) return
    onChange(dateToIso(date))
    setOpen(false)
  }

  const errorId = id ? `${id}-error` : undefined
  return (
    <span className="date-input">
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yyyy"
        value={text}
        required={required}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
      />
      <button
        type="button"
        className="date-input-button"
        aria-label="Chọn ngày"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <CalendarDays size={18} aria-hidden="true" />
      </button>
      {error && (
        <span id={errorId} role="alert" className="date-input-error">
          {error}
        </span>
      )}
      <Popover open={open} onClose={() => setOpen(false)} label="Chọn ngày">
        <DayPicker
          mode="single"
          locale={vi}
          weekStartsOn={1}
          selected={value ? isoToDate(value) : undefined}
          defaultMonth={isoToDate(value || todayIso())}
          disabled={[
            ...(min ? [{ before: isoToDate(min) }] : []),
            ...(max ? [{ after: isoToDate(max) }] : []),
          ]}
          onSelect={handlePick}
        />
      </Popover>
    </span>
  )
}
