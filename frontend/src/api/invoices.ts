import { apiFetch } from './client'
import type {
  GenerateInvoicesRequest,
  GenerateInvoicesResponse,
  InvoiceDetail,
  InvoiceSummary,
  Period,
} from './types'

export function generateInvoices(period: Period) {
  const body: GenerateInvoicesRequest = { period }
  return apiFetch<GenerateInvoicesResponse>('/api/invoices/generate', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function listInvoices(period: Period) {
  return apiFetch<InvoiceSummary[]>(`/api/invoices?period=${period}`)
}

export function getInvoice(id: number) {
  return apiFetch<InvoiceDetail>(`/api/invoices/${id}`)
}

export function payInvoice(id: number) {
  return apiFetch<InvoiceDetail>(`/api/invoices/${id}/pay`, { method: 'POST' })
}

export function deleteInvoice(id: number) {
  return apiFetch<void>(`/api/invoices/${id}`, { method: 'DELETE' })
}
