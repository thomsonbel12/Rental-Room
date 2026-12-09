import { describe, expect, it } from 'vitest'
import {
  checkDocumentFile,
  checkMeterPhotoFile,
  documentFileType,
  formatFileSize,
  isImageDocument,
  MAX_DOCUMENT_BYTES,
  METER_PHOTO_ACCEPT,
  meterPhotoFileType,
} from './documents'

function file(name: string, type: string, size: number) {
  return { name, type, size }
}

describe('checkDocumentFile', () => {
  it('accepts JPG, PNG, WebP and PDF up to 5 MB', () => {
    expect(checkDocumentFile(file('a.jpg', 'image/jpeg', 1000))).toBeNull()
    expect(checkDocumentFile(file('a.png', 'image/png', 1000))).toBeNull()
    expect(checkDocumentFile(file('a.webp', 'image/webp', 1000))).toBeNull()
    expect(checkDocumentFile(file('a.pdf', 'application/pdf', MAX_DOCUMENT_BYTES))).toBeNull()
  })

  it('rejects other types with the same message as the server', () => {
    expect(checkDocumentFile(file('a.exe', 'application/x-msdownload', 10))).toBe('Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF')
    expect(checkDocumentFile(file('a.svg', 'image/svg+xml', 10))).toBe('Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF')
    expect(checkDocumentFile(file('a.txt', '', 10))).toBe('Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF')
  })

  it('explains that HEIC photos are not supported yet', () => {
    expect(checkDocumentFile(file('IMG_0001.HEIC', '', 10))).toBe('Ảnh HEIC chưa hỗ trợ — hãy chụp/xuất ra JPG')
    expect(checkDocumentFile(file('a.heif', 'image/heif', 10))).toBe('Ảnh HEIC chưa hỗ trợ — hãy chụp/xuất ra JPG')
  })

  it('falls back to the extension when the browser gives no type', () => {
    expect(checkDocumentFile(file('CCCD.JPEG', '', 10))).toBeNull()
    expect(documentFileType(file('CCCD.JPEG', '', 10))).toBe('image/jpeg')
    expect(documentFileType(file('scan.pdf', '', 10))).toBe('application/pdf')
    expect(documentFileType(file('a.webp', '', 10))).toBe('image/webp')
    expect(documentFileType(file('a.png', 'image/png', 10))).toBe('image/png')
    expect(documentFileType(file('noext', '', 10))).toBeNull()
  })

  it('rejects empty and oversize files', () => {
    expect(checkDocumentFile(file('a.png', 'image/png', 0))).toBe('Tệp trống')
    expect(checkDocumentFile(file('a.png', 'image/png', MAX_DOCUMENT_BYTES + 1))).toBe('Tệp quá lớn (tối đa 5 MB)')
  })
})

describe('formatFileSize', () => {
  it('shows bytes, KB and MB in Vietnamese format', () => {
    expect(formatFileSize(500)).toBe('500 B')
    expect(formatFileSize(2048)).toBe('2 KB')
    expect(formatFileSize(1_258_291)).toBe('1,2 MB')
  })
})

describe('isImageDocument', () => {
  it('is true only for image types', () => {
    expect(isImageDocument('image/png')).toBe(true)
    expect(isImageDocument('application/pdf')).toBe(false)
  })
})

describe('checkMeterPhotoFile', () => {
  it('accepts JPG, PNG and WebP photos up to 5 MB', () => {
    expect(checkMeterPhotoFile(file('dien.jpg', 'image/jpeg', 1000))).toBeNull()
    expect(checkMeterPhotoFile(file('dien.png', 'image/png', 1000))).toBeNull()
    expect(checkMeterPhotoFile(file('dien.webp', 'image/webp', MAX_DOCUMENT_BYTES))).toBeNull()
  })

  it('rejects PDF and other types with the same message as the server', () => {
    expect(checkMeterPhotoFile(file('dien.pdf', 'application/pdf', 1000))).toBe('Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP')
    expect(checkMeterPhotoFile(file('dien.gif', 'image/gif', 1000))).toBe('Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP')
  })

  it('rejects empty, oversize and HEIC photos', () => {
    expect(checkMeterPhotoFile(file('dien.jpg', 'image/jpeg', 0))).toBe('Tệp trống')
    expect(checkMeterPhotoFile(file('dien.jpg', 'image/jpeg', MAX_DOCUMENT_BYTES + 1))).toBe('Tệp quá lớn (tối đa 5 MB)')
    expect(checkMeterPhotoFile(file('IMG_1.HEIC', '', 1000))).toBe('Ảnh HEIC chưa hỗ trợ — hãy chụp/xuất ra JPG')
  })

  it('guesses the type from the extension when the browser gives none, but never PDF', () => {
    expect(meterPhotoFileType(file('dien.JPG', '', 10))).toBe('image/jpeg')
    expect(meterPhotoFileType(file('dien.pdf', '', 10))).toBeNull()
    expect(METER_PHOTO_ACCEPT).toBe('image/jpeg,image/png,image/webp')
  })
})