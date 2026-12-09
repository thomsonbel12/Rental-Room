import { describe, expect, it } from 'vitest'
import { checkDocumentFile, formatFileSize, isImageDocument, MAX_DOCUMENT_BYTES } from './documents'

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
    expect(checkDocumentFile(file('a.heic', '', 10))).toBe('Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF')
    expect(checkDocumentFile(file('a.svg', 'image/svg+xml', 10))).toBe('Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF')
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
