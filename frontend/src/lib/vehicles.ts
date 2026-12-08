import type { CurrentVehicleResponse, VehicleType } from '../api/types'
import { matchesAny } from './search'

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  MOTORBIKE: 'Xe máy',
  BICYCLE: 'Xe đạp',
  CAR: 'Ô tô',
  OTHER: 'Khác',
}

// Thứ tự cố định trong form và trong câu tóm tắt
export const VEHICLE_TYPES: VehicleType[] = ['MOTORBIKE', 'BICYCLE', 'CAR', 'OTHER']

// Tổng số xe, đếm theo loại (byTypeParts: ['4 xe máy', '1 ô tô'] để hiện không bị ngắt giữa số và loại;
// byType: cùng nội dung nối bằng ' · '), tổng phí gửi mỗi tháng
export function summarizeVehicles(vehicles: { type: VehicleType; monthlyFee: number }[]) {
  const byTypeParts = VEHICLE_TYPES.map((type) => {
    const count = vehicles.filter((v) => v.type === type).length
    const label = type === 'OTHER' ? 'xe khác' : VEHICLE_TYPE_LABELS[type].toLowerCase()
    return count > 0 ? `${count} ${label}` : null
  }).filter((part) => part !== null)
  return {
    total: vehicles.length,
    byType: byTypeParts.join(' · '),
    byTypeParts,
    monthlyFee: vehicles.reduce((sum, v) => sum + v.monthlyFee, 0),
  }
}

// Tìm theo biển số / tên chủ xe / mã phòng, bỏ dấu và bỏ gạch, chấm của biển số
export function filterVehicles(vehicles: CurrentVehicleResponse[], query: string): CurrentVehicleResponse[] {
  return vehicles.filter((v) => matchesAny([v.plate, v.ownerName, v.roomCode], query))
}
