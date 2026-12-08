import type { AmenityCondition } from '../api/types'

export const CONDITION_LABELS: Record<AmenityCondition, string> = {
  GOOD: 'Tốt',
  BROKEN: 'Hỏng',
  REPAIRING: 'Đang sửa',
}

export const CONDITIONS = Object.keys(CONDITION_LABELS) as AmenityCondition[]

// Số lượng là số nguyên 1–99 (giống ràng buộc ở backend)
export function isValidQuantity(value: string): boolean {
  if (!/^\d+$/.test(value)) return false
  const n = Number(value)
  return n >= 1 && n <= 99
}
