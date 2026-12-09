import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { formatPeriod, previousPeriod, shiftMonth } from '../lib/format'
import Popover from './Popover'

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

// Chọn tháng tiếng Việt. value / onChange là 'YYYY-MM'.
// Hai bên nút có nút "Tháng trước" / "Tháng sau" (lùi / tiến 1 tháng); min / max ('YYYY-MM', tuỳ chọn)
// chỉ giới hạn hai nút này.
// Trong DOM nút chính đứng đầu (CSS `order` đưa nút "Tháng trước" sang trái): trang bọc MonthInput trong
// <label>Tháng …</label>, mà label chỉ gắn với phần tử bấm được đầu tiên — nên bấm chữ "Tháng" vẫn mở bảng chọn,
// và test vẫn tìm nút chính bằng getByLabelText('Tháng').
export default function MonthInput({
  value,
  onChange,
  id,
  min,
  max,
  'aria-label': ariaLabel,
}: {
  value: string
  onChange: (period: string) => void
  id?: string
  min?: string
  max?: string
  'aria-label'?: string
}) {
  const [open, setOpen] = useState(false)
  const [shownYear, setShownYear] = useState(0)
  const [selectedYear, selectedMonth] = (value || previousPeriod()).split('-').map(Number)

  function handleOpen() {
    setShownYear(selectedYear) // mỗi lần mở bắt đầu từ năm đang chọn
    setOpen(true)
  }

  function handlePick(month: number) {
    onChange(`${shownYear}-${String(month).padStart(2, '0')}`)
    setOpen(false)
  }

  const previous = value ? shiftMonth(value, -1) : null
  const next = value ? shiftMonth(value, 1) : null
  // 'YYYY-MM' so sánh chuỗi được
  const previousBlocked = previous === null || (min !== undefined && previous < min)
  const nextBlocked = next === null || (max !== undefined && next > max)

  function handleStep(target: string | null) {
    if (target === null) return
    setOpen(false)
    onChange(target)
  }

  // Tên nút: 'Tháng trước: 10/2026'. Nút bị khoá thì title nói lý do.
  function stepLabel(kind: string, target: string | null) {
    return target === null ? kind : `${kind}: ${formatPeriod(target)}`
  }
  function stepTitle(kind: string, target: string | null, blocked: boolean, limit?: string) {
    if (!value) return `${kind}: hãy chọn tháng trước`
    if (blocked && limit) return `${kind}: không xem được — giới hạn là ${formatPeriod(limit)}`
    if (blocked) return `${kind}: không có`
    return stepLabel(kind, target)
  }

  return (
    <span className="date-input month-input">
      <button
        type="button"
        id={id}
        className="month-input-button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={handleOpen}
      >
        <CalendarDays size={18} aria-hidden="true" />
        {value ? `Tháng ${formatPeriod(value)}` : 'Chọn tháng'}
      </button>
      <button
        type="button"
        className="month-step month-step-previous"
        aria-label={stepLabel('Tháng trước', previous)}
        title={stepTitle('Tháng trước', previous, previousBlocked, min)}
        disabled={previousBlocked}
        onClick={() => handleStep(previous)}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="month-step month-step-next"
        aria-label={stepLabel('Tháng sau', next)}
        title={stepTitle('Tháng sau', next, nextBlocked, max)}
        disabled={nextBlocked}
        onClick={() => handleStep(next)}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} label="Chọn tháng">
        <div className="month-picker-header">
          <button type="button" className="date-input-button" aria-label="Năm trước" onClick={() => setShownYear(shownYear - 1)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <strong>{shownYear}</strong>
          <button type="button" className="date-input-button" aria-label="Năm sau" onClick={() => setShownYear(shownYear + 1)}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="month-picker-grid">
          {MONTHS.map((month) => (
            <button
              key={month}
              type="button"
              className="month-picker-month"
              aria-label={`Tháng ${month}/${shownYear}`}
              aria-pressed={value !== '' && month === selectedMonth && shownYear === selectedYear}
              onClick={() => handlePick(month)}
            >
              Th {month}
            </button>
          ))}
        </div>
      </Popover>
    </span>
  )
}
