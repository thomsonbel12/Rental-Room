import { apiFetch } from './client'
import type { BillingSettingsRequest, BillingSettingsResponse } from './types'

export function getBillingSettings() {
  return apiFetch<BillingSettingsResponse>('/api/settings/billing')
}

export function updateBillingSettings(req: BillingSettingsRequest) {
  return apiFetch<BillingSettingsResponse>('/api/settings/billing', {
    method: 'PUT',
    body: JSON.stringify(req),
  })
}
