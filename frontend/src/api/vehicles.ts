import { apiFetch } from './client'
import type { VehicleRequest, VehicleResponse } from './types'

export function listVehicles(tenantId: number) {
  return apiFetch<VehicleResponse[]>(`/api/tenants/${tenantId}/vehicles`)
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
