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
  METER_ELECTRICITY: 'Ảnh đồng hồ điện',
  METER_WATER: 'Ảnh đồng hồ nước',
}

// Ảnh đồng hồ (Đợt 16): chỉ ảnh, không PDF — cùng luật với backend (OwnerType.READING)
export const METER_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const METER_PHOTO_ACCEPT = METER_PHOTO_TYPES.join(',')

const TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
}

type FileInfo = { name: string; type: string; size: number }

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

// MIME gửi lên server: file.type của trình duyệt, hoặc (khi trình duyệt để trống, hay gặp trên Windows / điện thoại)
// đoán theo đuôi tệp. null nếu không phải loại nhận được. Server vẫn kiểm lại bằng magic bytes.
export function documentFileType(file: FileInfo): string | null {
  const type = file.type || TYPE_BY_EXTENSION[extensionOf(file.name)] || ''
  return DOCUMENT_TYPES.includes(type) ? type : null
}

// Lỗi tiếng Việt nếu tệp không gửi được, null nếu ổn
export function checkDocumentFile(file: FileInfo): string | null {
  if (/^image\/hei[cf]$/.test(file.type) || ['heic', 'heif'].includes(extensionOf(file.name))) {
    return 'Ảnh HEIC chưa hỗ trợ — hãy chụp/xuất ra JPG'
  }
  if (!documentFileType(file)) return 'Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF'
  if (file.size === 0) return 'Tệp trống'
  if (file.size > MAX_DOCUMENT_BYTES) return 'Tệp quá lớn (tối đa 5 MB)'
  return null
}

// Như documentFileType nhưng chỉ nhận ảnh (JPG / PNG / WebP)
export function meterPhotoFileType(file: FileInfo): string | null {
  const type = documentFileType(file)
  return type && METER_PHOTO_TYPES.includes(type) ? type : null
}

// Lỗi tiếng Việt nếu ảnh đồng hồ không gửi được, null nếu ổn (câu giống server)
export function checkMeterPhotoFile(file: FileInfo): string | null {
  const problem = checkDocumentFile(file)
  if (problem && problem !== 'Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF') return problem
  if (!meterPhotoFileType(file)) return 'Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP'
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
