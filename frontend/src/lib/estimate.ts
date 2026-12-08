import type { BillingSettingsResponse, FeeItem } from '../api/types'

// Tạm tính hoá đơn tháng trên trang Chi tiết phòng, trước khi lập hoá đơn thật.
// Cùng công thức với backend (BillingCalculator): tiền điện = (mới − cũ) × đơn giá, nước tương tự,
// cộng tiền phòng theo hợp đồng, mọi phí chung, rồi phí riêng của phòng, rồi phí xe. Số chính thức luôn là số trên hoá đơn.
// Phí xe do backend tính (GET /api/rooms/{id}/vehicle-fees, cùng hàm dùng khi lập hoá đơn) — FE không tự tính lại.

export interface Estimate {
  electricity: number
  water: number
  fees: FeeItem[]
  rent: number
  total: number
}

export interface EstimateInput {
  previousElectricity: number
  previousWater: number
  electricity: number
  water: number
  settings: BillingSettingsResponse
  roomFees: FeeItem[]
  vehicleFees: FeeItem[]
  rent: number
}

// null khi chỉ số mới nhỏ hơn chỉ số cũ (chưa tính được)
export function estimateBill(input: EstimateInput): Estimate | null {
  const electricityUsed = input.electricity - input.previousElectricity
  const waterUsed = input.water - input.previousWater
  if (electricityUsed < 0 || waterUsed < 0) return null

  const electricity = electricityUsed * input.settings.electricityPrice
  const water = waterUsed * input.settings.waterPrice
  const fees = [...input.settings.fixedFees, ...input.roomFees, ...input.vehicleFees]
  const feeTotal = fees.reduce((sum, fee) => sum + fee.amount, 0)

  return {
    electricity,
    water,
    fees,
    rent: input.rent,
    total: input.rent + electricity + water + feeTotal,
  }
}
