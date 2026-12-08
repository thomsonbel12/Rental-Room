import { apiFetch } from './client'
import type {
  CompleteMaintenanceRequest,
  CreateMaintenanceRequest,
  MaintenanceResponse,
  MaintenanceStatus,
  UpdateMaintenanceRequest,
} from './types'

// Cả hai bộ lọc tuỳ chọn; backend sắp: chưa xong trước, rồi ngày báo mới nhất
export function listMaintenance(filter: { status?: MaintenanceStatus; roomId?: number } = {}) {
  const params = new URLSearchParams()
  if (filter.status) params.set('status', filter.status)
  if (filter.roomId !== undefined) params.set('roomId', String(filter.roomId))
  const query = params.toString()
  return apiFetch<MaintenanceResponse[]>(`/api/maintenance${query ? `?${query}` : ''}`)
}

export function createMaintenance(req: CreateMaintenanceRequest) {
  return apiFetch<MaintenanceResponse>('/api/maintenance', { method: 'POST', body: JSON.stringify(req) })
}

export function updateMaintenance(id: number, req: UpdateMaintenanceRequest) {
  return apiFetch<MaintenanceResponse>(`/api/maintenance/${id}`, { method: 'PUT', body: JSON.stringify(req) })
}

// Có chi phí thì backend tự ghi một khoản chi "Sửa chữa" vào ngày xong
export function completeMaintenance(id: number, req: CompleteMaintenanceRequest) {
  return apiFetch<MaintenanceResponse>(`/api/maintenance/${id}/complete`, {
    method: 'POST',
    body: JSON.stringify(req),
  })
}

// Về "Đang sửa"; khoản chi đã ghi lúc hoàn thành bị xoá
export function reopenMaintenance(id: number) {
  return apiFetch<MaintenanceResponse>(`/api/maintenance/${id}/reopen`, { method: 'POST' })
}

// Khoản chi đã ghi vẫn được giữ
export function deleteMaintenance(id: number) {
  return apiFetch<void>(`/api/maintenance/${id}`, { method: 'DELETE' })
}
