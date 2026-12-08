import type { FeeItem, FixedFeeRequest } from '../api/types'

// Phí đang sửa trên form (phí chung ở Cài đặt, phí riêng ở Chi tiết phòng).
// Số tiền giữ dạng chuỗi chữ số để người dùng gõ tự do; chỉ đổi sang số khi gửi.
export interface FeeRow {
  name: string
  amount: string
}

export const MAX_FEES = 10

export const INVALID_AMOUNT_MESSAGE = 'Giá trị phải là số nguyên không âm'

// Số nguyên không âm (ô trống coi là không hợp lệ vì API cần một con số)
export function isValidAmount(value: string): boolean {
  if (value === '') return false
  const n = Number(value)
  return Number.isInteger(n) && n >= 0
}

export function toFeeRows(fees: FeeItem[]): FeeRow[] {
  return fees.map((f) => ({ name: f.name, amount: String(f.amount) }))
}

export function toFeeRequests(rows: FeeRow[]): FixedFeeRequest[] {
  return rows.map((f) => ({ name: f.name.trim(), amount: Number(f.amount) }))
}
