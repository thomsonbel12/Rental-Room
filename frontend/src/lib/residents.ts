import type { ResidentResponse } from '../api/types'
import { matchesAny } from './search'

// Tạm trú sắp hết khi còn từ 0 tới số ngày này
export const RESIDENCE_EXPIRING_DAYS = 30

export type ResidenceStatus =
  | { kind: 'none' } // chưa đăng ký
  | { kind: 'expired'; daysLeft: number } // daysLeft < 0
  | { kind: 'expiring'; daysLeft: number } // 0..30 ngày
  | { kind: 'valid'; daysLeft: number }

// Số ngày từ ngày a tới ngày b (cả hai 'YYYY-MM-DD'); tính theo UTC để không lệch vì giờ mùa hè
export function daysBetween(a: string, b: string): number {
  const toUtc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000)
}

// Tình trạng tạm trú so với hôm nay (today: 'YYYY-MM-DD')
export function residenceStatus(until: string | null, today: string): ResidenceStatus {
  if (until === null) return { kind: 'none' }
  const daysLeft = daysBetween(today, until)
  if (daysLeft < 0) return { kind: 'expired', daysLeft }
  if (daysLeft <= RESIDENCE_EXPIRING_DAYS) return { kind: 'expiring', daysLeft }
  return { kind: 'valid', daysLeft }
}

// Người đang ở cần lo tạm trú (Việc cần làm ở Tổng quan): hết hạn, sắp hết (≤ 30 ngày) hoặc chưa đăng ký.
// Người có ngày đứng trước, ngày hết hạn sớm nhất trước (quá hạn lâu nhất đầu tiên);
// người chưa đăng ký đứng sau, theo mã phòng rồi tên.
export function residencesToRenew(residents: ResidentResponse[], today: string): ResidentResponse[] {
  const needsAction = residents.filter((r) => residenceStatus(r.temporaryResidenceUntil, today).kind !== 'valid')
  const dated = needsAction
    .filter((r) => r.temporaryResidenceUntil !== null)
    .sort((a, b) => (a.temporaryResidenceUntil as string).localeCompare(b.temporaryResidenceUntil as string))
  const unregistered = needsAction
    .filter((r) => r.temporaryResidenceUntil === null)
    .sort((a, b) => a.roomCode.localeCompare(b.roomCode) || a.fullName.localeCompare(b.fullName, 'vi'))
  return [...dated, ...unregistered]
}

// Tổng người đang ở và số phòng có người
export function summarizeResidents(residents: ResidentResponse[]): { people: number; rooms: number } {
  return { people: residents.length, rooms: new Set(residents.map((r) => r.roomId)).size }
}

// Lọc theo tên / số điện thoại / mã phòng, bỏ dấu
export function filterResidents(residents: ResidentResponse[], query: string): ResidentResponse[] {
  return residents.filter((r) => matchesAny([r.fullName, r.phone, r.roomCode], query))
}

export const ROLE_LABELS = { HOLDER: 'Đứng tên', OCCUPANT: 'Ở cùng' } as const
