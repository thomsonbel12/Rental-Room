import type { DocumentKind } from '../api/types'

// Cùng giới hạn với backend (DocumentService): 5 MB, chỉ JPG / PNG / WebP / PDF.
// Đây chỉ là kiểm trước cho nhanh — backend kiểm lại bằng magic bytes.
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024
export const DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
// Giá trị cho <input type="file" accept>
export const DOCUMENT_ACCEPT = DOCUMENT_TYPES.join(',')

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  ID_FRONT: 'CCCD mặt trước',
  ID_BACK: 'CCCD mặt sau',
  CONTRACT_SCAN: 'Hợp đồng giấy',
  OTHER: 'Giấy tờ khác',
}

// Lỗi tiếng Việt nếu tệp không gửi được, null nếu ổn
export function checkDocumentFile(file: { name: string; type: string; size: number }): string | null {
  if (!DOCUMENT_TYPES.includes(file.type)) return 'Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF'
  if (file.size === 0) return 'Tệp trống'
  if (file.size > MAX_DOCUMENT_BYTES) return 'Tệp quá lớn (tối đa 5 MB)'
  return null
}

const decimal = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${decimal.format(Math.round(bytes / 1024))} KB`
  return `${decimal.format(bytes / (1024 * 1024))} MB`
}

export function isImageDocument(contentType: string): boolean {
  return contentType.startsWith('image/')
}
