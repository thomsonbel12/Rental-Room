import type { ResidentResponse } from '../api/types'
import { formatDate } from './format'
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

// Cộng số tháng vào ngày 'YYYY-MM-DD'; ngày không có ở tháng đích thì lấy ngày cuối tháng (31/01 + 1 tháng = 28/02)
function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const total = y * 12 + (m - 1) + months
  const year = Math.floor(total / 12)
  const month = (total % 12) + 1
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const day = Math.min(d, lastDay)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// Đã ở được bao lâu tính tới hôm nay (cả hai 'YYYY-MM-DD'), chữ ngắn để hiện trong bảng:
// "Hôm nay vào", "N ngày" (< 14 ngày), "N tuần M ngày" (chưa đủ 2 tháng), "N tháng M ngày", từ 12 tháng "N năm M tháng".
// Tháng tính theo lịch (đủ tháng khi tới cùng ngày của tháng sau, ngày cuối tháng được kẹp lại).
// Ngày vào sau hôm nay (hợp đồng bắt đầu sau) -> "Sẽ vào dd/mm/yyyy".
export function stayDuration(moveInDate: string, today: string): string {
  const days = daysBetween(moveInDate, today)
  if (days < 0) return `Sẽ vào ${formatDate(moveInDate)}`
  if (days === 0) return 'Hôm nay vào'
  if (days < 14) return `${days} ngày`

  const [y1, m1] = moveInDate.split('-').map(Number)
  const [y2, m2] = today.split('-').map(Number)
  let months = (y2 - y1) * 12 + (m2 - m1)
  if (addMonths(moveInDate, months) > today) months -= 1

  const withRest = (main: string, rest: number, unit: string) => (rest > 0 ? `${main} ${rest} ${unit}` : main)
  if (months < 2) return withRest(`${Math.floor(days / 7)} tuần`, days % 7, 'ngày')
  if (months < 12) return withRest(`${months} tháng`, daysBetween(addMonths(moveInDate, months), today), 'ngày')
  return withRest(`${Math.floor(months / 12)} năm`, months % 12, 'tháng')
}

// Lần ở hiện tại của từng người thuê (tenantId -> dòng người đang ở). Một người lỡ có hai dòng thì lấy dòng vào sớm nhất.
export function currentStayByTenant(residents: ResidentResponse[]): Map<number, ResidentResponse> {
  const byTenant = new Map<number, ResidentResponse>()
  for (const resident of residents) {
    const known = byTenant.get(resident.tenantId)
    if (!known || resident.moveInDate < known.moveInDate) byTenant.set(resident.tenantId, resident)
  }
  return byTenant
}
