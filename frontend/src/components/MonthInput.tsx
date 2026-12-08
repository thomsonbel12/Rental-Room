import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { formatPeriod, previousPeriod } from '../lib/format'
import Popover from './Popover'

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

// Chọn tháng tiếng Việt. value / onChange là 'YYYY-MM'.
export default function MonthInput({
  value,
  onChange,
  id,
  'aria-label': ariaLabel,
}: {
  value: string
  onChange: (period: string) => void
  id?: string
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

  return (
    <span className="date-input">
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
