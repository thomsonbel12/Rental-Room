import { apiFetch } from './client'
import type { CurrentVehicleResponse, VehicleRequest, VehicleResponse } from './types'

export function listVehicles(tenantId: number) {
  return apiFetch<VehicleResponse[]>(`/api/tenants/${tenantId}/vehicles`)
}

// Xe của mọi người đang ở trong trọ (kể cả xe phí 0), kèm chủ xe và phòng
export function listCurrentVehicles() {
  return apiFetch<CurrentVehicleResponse[]>('/api/vehicles/current')
}

export function createVehicle(tenantId: number, req: VehicleRequest) {
  return apiFetch<VehicleResponse>(`/api/tenants/${tenantId}/vehicles`, {
    method: 'POST',
    body: JSON.stringify(req),
  })
}

export function updateVehicle(id: number, req: VehicleRequest) {
  return apiFetch<VehicleResponse>(`/api/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(req) })
}

export function deleteVehicle(id: number) {
  return apiFetch<void>(`/api/vehicles/${id}`, { method: 'DELETE' })
}
