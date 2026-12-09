import { apiFetch } from './client'
import type { DocumentKind, DocumentResponse } from './types'

// 'readings': id là id dòng chỉ số (ReadingRow.readingId), ảnh đồng hồ (Đợt 16)
export type DocumentOwner = 'tenants' | 'contracts' | 'readings'

export function listDocuments(owner: DocumentOwner, ownerId: number) {
  return apiFetch<DocumentResponse[]>(`/api/${owner}/${ownerId}/documents`)
}

// multipart: `file` + `kind`. apiFetch không đặt Content-Type khi body là FormData (trình duyệt tự thêm boundary).
export function uploadDocument(owner: DocumentOwner, ownerId: number, kind: DocumentKind, file: File) {
  const body = new FormData()
  body.append('kind', kind)
  body.append('file', file)
  return apiFetch<DocumentResponse>(`/api/${owner}/${ownerId}/documents`, { method: 'POST', body })
}

export function deleteDocument(id: number) {
  return apiFetch<void>(`/api/documents/${id}`, { method: 'DELETE' })
}

// Địa chỉ nội dung tệp (ảnh thu nhỏ, mở tab mới). Chỉ phục vụ qua API, không có đường dẫn tĩnh.
export function documentContentUrl(id: number) {
  return `/api/documents/${id}/content`
}
