import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InvoiceDetail as InvoiceDetailData } from '../api/types'
import { invoiceMessage } from '../lib/invoiceMessage'
import InvoiceDetail from './InvoiceDetail'
import { jsonResponse, mockApi } from './testUtils'

const detail: InvoiceDetailData = {
  id: 1,
  roomCode: 'P101',
  tenantName: 'AN',
  period: '2026-11',
  electricityOld: 100,
  electricityNew: 130,
  waterOld: 20,
  waterNew: 25,
  lines: [
    { type: 'RENT', description: 'Tiền phòng', quantity: 1, unitPrice: 3_000_000, amount: 3_000_000 },
    { type: 'ELECTRICITY', description: 'Điện', quantity: 30, unitPrice: 3_500, amount: 105_000 },
  ],
  total: 3_105_000,
  status: 'UNPAID',
  paidAt: null,
}

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
}

describe('InvoiceDetail — Sao chép tin nhắn', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  })

  it('copies the plain-text message and announces it', async () => {
    mockApi({ 'GET /api/invoices/1': () => jsonResponse(detail) })
    const writeText = vi.fn(async () => {})
    stubClipboard(writeText)
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    const button = await screen.findByRole('button', { name: 'Sao chép tin nhắn' })
    // vùng status có sẵn (rỗng) trước khi bấm để trình đọc màn hình đọc được câu báo
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    fireEvent.click(button)

    expect(writeText).toHaveBeenCalledWith(invoiceMessage(detail))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã sao chép tin nhắn')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('shows the message in a read-only box when copying fails', async () => {
    mockApi({ 'GET /api/invoices/1': () => jsonResponse(detail) })
    stubClipboard(vi.fn(async () => Promise.reject(new Error('denied'))))
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Sao chép tin nhắn' }))

    expect(await screen.findByText(/Không sao chép được/)).toBeInTheDocument()
    const box = screen.getByRole('textbox', { name: 'Tin nhắn hoá đơn' })
    expect(box).toHaveAttribute('readonly')
    expect((box as HTMLTextAreaElement).value).toBe(invoiceMessage(detail))
  })

  it('falls back the same way when the browser has no clipboard API', async () => {
    mockApi({ 'GET /api/invoices/1': () => jsonResponse(detail) })
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Sao chép tin nhắn' }))

    expect(await screen.findByRole('textbox', { name: 'Tin nhắn hoá đơn' })).toBeInTheDocument()
  })
})
