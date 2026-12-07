import { apiFetch } from './client'
import type { TenantRequest, TenantResponse } from './types'

export function listTenants() {
  return apiFetch<TenantResponse[]>('/api/tenants')
}

export function createTenant(req: TenantRequest) {
  return apiFetch<TenantResponse>('/api/tenants', { method: 'POST', body: JSON.stringify(req) })
}

export function updateTenant(id: number, req: TenantRequest) {
  return apiFetch<TenantResponse>(`/api/tenants/${id}`, {
    method: 'PUT',
    body: JSON.stringify(req),
  })
}

export function deleteTenant(id: number) {
  return apiFetch<void>(`/api/tenants/${id}`, { method: 'DELETE' })
}
