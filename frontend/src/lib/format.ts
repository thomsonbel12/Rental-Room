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

// Tháng hiện tại theo giờ máy, dạng 'YYYY-MM'
export function currentPeriod(): Period {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${now.getFullYear()}-${month}`
}
