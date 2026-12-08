import { apiFetch } from './client'
import type {
  BillingSettingsRequest,
  BillingSettingsResponse,
  PaymentSettingsRequest,
  PaymentSettingsResponse,
} from './types'

export function getBillingSettings() {
  return apiFetch<BillingSettingsResponse>('/api/settings/billing')
}

export function updateBillingSettings(req: BillingSettingsRequest) {
  return apiFetch<BillingSettingsResponse>('/api/settings/billing', {
    method: 'PUT',
    body: JSON.stringify(req),
  })
}

export function getPaymentSettings() {
  return apiFetch<PaymentSettingsResponse>('/api/settings/payment')
}

export function updatePaymentSettings(req: PaymentSettingsRequest) {
  return apiFetch<PaymentSettingsResponse>('/api/settings/payment', {
    method: 'PUT',
    body: JSON.stringify(req),
  })
}
