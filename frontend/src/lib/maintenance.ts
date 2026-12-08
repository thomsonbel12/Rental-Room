import type { MaintenanceResponse, MaintenanceStatus } from '../api/types'
import { matchesAny } from './search'

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  OPEN: 'Mới báo',
  IN_PROGRESS: 'Đang sửa',
  DONE: 'Đã xong',
}

// Màu nhãn trạng thái (luôn kèm chữ, không chỉ dựa vào màu)
export const MAINTENANCE_STATUS_BADGES: Record<MaintenanceStatus, string> = {
  OPEN: 'badge-danger',
  IN_PROGRESS: 'badge-warning',
  DONE: 'badge-success',
}

// Trạng thái chọn được khi báo / sửa phiếu; "Đã xong" phải qua nút Hoàn thành
export const EDITABLE_STATUSES: MaintenanceStatus[] = ['OPEN', 'IN_PROGRESS']

export const COMMON_AREA = 'Khu chung'

export type StatusFilter = 'all' | 'unfinished' | 'done'

export function placeLabel(m: MaintenanceResponse): string {
  return m.roomCode ?? COMMON_AREA
}

export function isUnfinished(m: MaintenanceResponse): boolean {
  return m.status !== 'DONE'
}

// Lọc theo nhóm trạng thái rồi tìm (bỏ dấu) trong việc, mô tả và nơi hỏng
export function filterMaintenance(list: MaintenanceResponse[], status: StatusFilter, query: string) {
  return list.filter((m) => {
    if (status === 'unfinished' && !isUnfinished(m)) return false
    if (status === 'done' && isUnfinished(m)) return false
    return matchesAny([m.title, m.description, placeLabel(m)], query)
  })
}

// Chi phí còn được ghi là khoản chi: khoản chi bị xoá tay ở Thu chi (expenseId null) thì không còn tính là đã chi
export function hasRecordedExpense(m: MaintenanceResponse): boolean {
  return m.cost !== null && m.expenseId !== null
}

export function summarizeMaintenance(list: MaintenanceResponse[]) {
  return {
    total: list.length,
    unfinished: list.filter(isUnfinished).length,
    cost: list.filter(hasRecordedExpense).reduce((sum, m) => sum + (m.cost ?? 0), 0),
  }
}

// Ngày xong gợi ý: hôm nay, nhưng không trước ngày báo (backend từ chối)
export function defaultResolvedDate(reportedDate: string, today: string): string {
  return today < reportedDate ? reportedDate : today
}
