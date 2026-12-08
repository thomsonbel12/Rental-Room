import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InvoiceDetail as InvoiceDetailData, PaymentSettingsResponse } from '../api/types'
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

const noPayment: PaymentSettingsResponse = { bankName: null, bankAccountNumber: null, bankAccountHolder: null }

function mockInvoice(invoice: InvoiceDetailData, payment: PaymentSettingsResponse = noPayment) {
  return mockApi({
    'GET /api/invoices/1': () => jsonResponse(invoice),
    'GET /api/settings/payment': () => jsonResponse(payment),
  })
}

// Sao chép / In chỉ bật khi đã tải xong thông tin chuyển khoản
async function enabledCopyButton() {
  const button = await screen.findByRole('button', { name: 'Sao chép tin nhắn' })
  await waitFor(() => expect(button).toBeEnabled())
  return button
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
    mockInvoice(detail)
    const writeText = vi.fn(async () => {})
    stubClipboard(writeText)
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    const button = await enabledCopyButton()
    // vùng status có sẵn (rỗng) trước khi bấm để trình đọc màn hình đọc được câu báo
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    fireEvent.click(button)

    expect(writeText).toHaveBeenCalledWith(invoiceMessage(detail))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã sao chép tin nhắn')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('shows the message in a read-only box when copying fails', async () => {
    mockInvoice(detail)
    stubClipboard(vi.fn(async () => Promise.reject(new Error('denied'))))
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    fireEvent.click(await enabledCopyButton())

    expect(await screen.findByText(/Không sao chép được/)).toBeInTheDocument()
    const box = screen.getByRole('textbox', { name: 'Tin nhắn hoá đơn' })
    expect(box).toHaveAttribute('readonly')
    expect(box).not.toHaveAttribute('aria-label')
    expect((box as HTMLTextAreaElement).value).toBe(invoiceMessage(detail))
    // focus vào ô (và chọn hết chữ) để người dùng chép ngay
    await waitFor(() => expect(box).toHaveFocus())
    expect((box as HTMLTextAreaElement).selectionEnd - (box as HTMLTextAreaElement).selectionStart).toBe(
      invoiceMessage(detail).length,
    )

    // bấm lại vẫn lỗi: câu báo là nút chữ mới để trình đọc màn hình đọc lại
    const firstNotice = screen.getByText(/Không sao chép được/)
    fireEvent.click(screen.getByRole('button', { name: 'Sao chép tin nhắn' }))
    await waitFor(() => expect(screen.getByText(/Không sao chép được/)).not.toBe(firstNotice))
  })

  it('restarts the 3-second notice on every successful copy', async () => {
    mockInvoice(detail)
    stubClipboard(vi.fn(async () => {}))
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)
    const button = await enabledCopyButton()

    vi.useFakeTimers()
    try {
      await act(async () => fireEvent.click(button))
      expect(screen.getByRole('status')).toHaveTextContent('Đã sao chép tin nhắn')
      await act(async () => vi.advanceTimersByTime(2000))
      await act(async () => fireEvent.click(button))
      await act(async () => vi.advanceTimersByTime(2000))
      // 4 giây sau lần bấm đầu nhưng mới 2 giây sau lần bấm thứ hai: vẫn hiện
      expect(screen.getByRole('status')).toHaveTextContent('Đã sao chép tin nhắn')
      await act(async () => vi.advanceTimersByTime(1100))
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
    } finally {
      vi.useRealTimers()
    }
  })

  it('falls back the same way when the browser has no clipboard API', async () => {
    mockInvoice(detail)
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    fireEvent.click(await enabledCopyButton())

    expect(await screen.findByRole('textbox', { name: 'Tin nhắn hoá đơn' })).toBeInTheDocument()
  })
})

// Giá trị giả rõ ràng, không phải tài khoản thật
const payment: PaymentSettingsResponse = {
  bankName: 'Ngân hàng Thử',
  bankAccountNumber: '0000 1111',
  bankAccountHolder: 'CHU TRO THU',
}

describe('InvoiceDetail — Thông tin chuyển khoản', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  })

  it('shows the transfer info and memo on an unpaid invoice and puts it in the copied message', async () => {
    mockInvoice(detail, payment)
    const writeText = vi.fn(async () => {})
    stubClipboard(writeText)
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    const block = await screen.findByRole('region', { name: 'Thông tin chuyển khoản' })
    expect(block).toHaveTextContent('Chuyển khoản: Ngân hàng Thử - 0000 1111 - CHU TRO THU')
    expect(block).toHaveTextContent('Nội dung: P101 T11 2026')
    expect(block).not.toHaveClass('no-print')

    fireEvent.click(screen.getByRole('button', { name: 'Sao chép tin nhắn' }))
    expect(writeText).toHaveBeenCalledWith(invoiceMessage(detail, payment))
    expect(invoiceMessage(detail, payment)).toContain('\nNội dung: P101 T11 2026')
  })

  it('hides the transfer info on a paid invoice', async () => {
    mockInvoice({ ...detail, status: 'PAID', paidAt: '2026-12-05T09:30:00' }, payment)
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    await screen.findByText('Đã thu')
    expect(screen.queryByRole('region', { name: 'Thông tin chuyển khoản' })).not.toBeInTheDocument()
  })

  it('hides the transfer info when a bank field is missing or the settings fail to load', async () => {
    mockInvoice(detail, { ...payment, bankAccountHolder: null })
    const { unmount } = render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)
    await screen.findByText('Chưa thu')
    expect(screen.queryByRole('region', { name: 'Thông tin chuyển khoản' })).not.toBeInTheDocument()
    unmount()

    mockApi({
      'GET /api/invoices/1': () => jsonResponse(detail),
      'GET /api/settings/payment': () => jsonResponse({ message: 'Lỗi máy chủ' }, 500),
    })
    const writeText = vi.fn(async () => {})
    stubClipboard(writeText)
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)
    await screen.findByText('Chưa thu')
    // lỗi tải thông tin chuyển khoản không chặn trang: chỉ một ghi chú nhỏ, vẫn sao chép được (không có dòng chuyển khoản)
    expect(await screen.findByText('Không tải được thông tin chuyển khoản')).toHaveClass('badge-muted')
    expect(screen.queryByRole('region', { name: 'Thông tin chuyển khoản' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    const copy = screen.getByRole('button', { name: 'Sao chép tin nhắn' })
    expect(copy).toBeEnabled()
    fireEvent.click(copy)
    expect(writeText).toHaveBeenCalledWith(invoiceMessage(detail))
  })

  it('keeps Copy and Print disabled until the transfer info request settles', async () => {
    let finish: (response: Response) => void = () => {}
    mockApi({
      'GET /api/invoices/1': () => jsonResponse(detail),
      'GET /api/settings/payment': () => new Promise<Response>((resolve) => (finish = resolve)),
    })
    render(<InvoiceDetail invoiceId={1} onBack={() => {}} />)

    await screen.findByText('Chưa thu')
    const copy = screen.getByRole('button', { name: 'Sao chép tin nhắn' })
    const print = screen.getByRole('button', { name: 'In' })
    expect(copy).toBeDisabled()
    expect(print).toBeDisabled()
    expect(copy).toHaveAttribute('title', 'Đang tải…')
    expect(print).toHaveAttribute('title', 'Đang tải…')

    await act(async () => finish(jsonResponse(payment)))

    await waitFor(() => expect(copy).toBeEnabled())
    expect(print).toBeEnabled()
    expect(copy).not.toHaveAttribute('title')
    expect(screen.queryByText('Không tải được thông tin chuyển khoản')).not.toBeInTheDocument()
  })
})
