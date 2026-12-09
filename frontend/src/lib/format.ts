import type { Period } from '../api/types'

const vndFormatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

export function formatVnd(n: number): string {
  return vndFormatter.format(n)
}

// '2026-12' -> '12/2026'
export function formatPeriod(p: Period): string {
  const [year, month] = p.split('-')
  return `${month}/${year}`
}

// Tháng trước theo giờ máy, dạng 'YYYY-MM' (tháng 1 -> tháng 12 năm trước).
// Chủ trọ thường chốt chỉ số và lập hoá đơn cho tháng vừa qua.
export function previousPeriod(): Period {
  const now = new Date()
  // Date tự lùi năm khi tháng = -1; ngày 1 để tránh tràn ngày (vd 31/3 -> "31/2")
  const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const month = String(previous.getMonth() + 1).padStart(2, '0')
  return `${previous.getFullYear()}-${month}`
}

// Trình duyệt không hỗ trợ type="month" cho ô nhập chữ thường, nên phải kiểm tra 'YYYY-MM'
export function isValidPeriod(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

// Lùi / tiến `delta` tháng: ('2026-12', 1) -> '2027-01', ('2027-01', -1) -> '2026-12'.
// Sai dạng 'YYYY-MM', delta không nguyên hoặc ra ngoài năm 4 chữ số -> null.
export function shiftMonth(period: string, delta: number): Period | null {
  if (!isValidPeriod(period) || !Number.isInteger(delta)) return null
  const [year, month] = period.split('-').map(Number)
  const index = year * 12 + (month - 1) + delta // số tháng tính từ tháng 1 năm 0
  const newYear = Math.floor(index / 12)
  const newMonth = index - newYear * 12 + 1
  if (newYear < 1000 || newYear > 9999) return null
  return `${newYear}-${String(newMonth).padStart(2, '0')}`
}

// '2026-12-01' -> '01/12/2026'
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}

// '2026-12-08T09:05:30' -> '08/12/2026 09:05'
export function formatDateTime(isoDateTime: string): string {
  const [date, time] = isoDateTime.split('T')
  return `${formatDate(date)} ${time.slice(0, 5)}`
}

// Ngày hôm nay theo giờ máy, dạng 'YYYY-MM-DD' (so sánh được với ngày từ API bằng chuỗi)
export function todayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

// '05/12/2026' hoặc '5/1/2026' -> '2026-12-05'. Sai định dạng hoặc ngày không tồn tại (31/02) -> null.
export function parseVnDate(text: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim())
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  // Date tự tràn ngày (31/02 -> 03/03), nên so lại để phát hiện ngày không tồn tại
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return `${match[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
