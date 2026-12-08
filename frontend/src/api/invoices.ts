import { apiFetch } from './client'
import type {
  GenerateInvoicesRequest,
  GenerateInvoicesResponse,
  InvoiceDetail,
  InvoiceSummary,
  Period,
} from './types'

// Không truyền roomId: lập cho mọi phòng (trang Hoá đơn); có roomId: chỉ phòng đó (trang Chi tiết phòng)
export function generateInvoices(period: Period, roomId?: number) {
  const body: GenerateInvoicesRequest = roomId === undefined ? { period } : { period, roomId }
  return apiFetch<GenerateInvoicesResponse>('/api/invoices/generate', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function listInvoices(period: Period) {
  return apiFetch<InvoiceSummary[]>(`/api/invoices?period=${period}`)
}

// Lịch sử hoá đơn của một phòng, tháng mới nhất trước
export function listRoomInvoices(roomId: number) {
  return apiFetch<InvoiceSummary[]>(`/api/invoices/room/${roomId}`)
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
