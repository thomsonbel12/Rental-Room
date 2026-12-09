import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { previousPeriod, formatPeriod, formatVnd as rawFormatVnd } from '../lib/format'
import InvoicesPage from './InvoicesPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody } from './testUtils'
import { downloadCsv } from '../lib/csv'

// Không tải file thật trong test: chỉ kiểm tên file + nội dung truyền cho downloadCsv
vi.mock('../lib/csv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/csv')>()),
  downloadCsv: vi.fn(),
}))

// Testing Library chuẩn hoá khoảng trắng (kể cả nbsp) trong text của DOM
const formatVnd = (n: number) => rawFormatVnd(n).replace(/\s/g, ' ')
const period = previousPeriod()
const listUrl = `/api/invoices?period=${period}`

function makeSummary(id: number, code: string, total: number, status = 'UNPAID') {
  return { id, roomCode: code, tenantName: `Khach ${code}`, period, total, status }
}

function makeDetail(id: number, code: string, overrides = {}) {
  return {
    id,
    roomCode: code,
    tenantName: `Khach ${code}`,
    period,
    electricityOld: 100,
    electricityNew: 130,
    waterOld: 20,
    waterNew: 25,
    lines: [
      { type: 'RENT', description: 'Tiền phòng', quantity: 1, unitPrice: 3000000, amount: 3000000 },
      { type: 'ELECTRICITY', description: 'Tiền điện', quantity: 30, unitPrice: 3500, amount: 105000 },
      { type: 'WATER', description: 'Tiền nước', quantity: 5, unitPrice: 15000, amount: 75000 },
    ],
    total: 3180000,
    status: 'UNPAID',
    paidAt: null,
    ...overrides,
  }
}

function rowOf(code: string) {
  return within(screen.getByText(code).closest('tr') as HTMLElement)
}

describe('InvoicesPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('generates invoices and shows created count and skipped rooms with reasons', async () => {
    let listCalls = 0
    const fetchMock = mockApi({
      [`GET ${listUrl}`]: () => {
        listCalls += 1
        return jsonResponse(listCalls === 1 ? [] : [makeSummary(1, 'P101', 3307500)])
      },
      'POST /api/invoices/generate': () =>
        jsonResponse({
          created: [makeSummary(1, 'P101', 3307500)],
          skipped: [{ roomCode: 'P102', reason: 'Không có hợp đồng trong tháng' }],
        }),
    })
    render(<InvoicesPage />)
    await screen.findByText('Chưa có hoá đơn tháng này')

    await userEvent.click(
      screen.getByRole('button', { name: `Lập hoá đơn tháng ${formatPeriod(period)}` }),
    )

    expect(await screen.findByText('Đã lập 1 hoá đơn')).toHaveClass('alert-success')
    expect(screen.getByText('P102: Không có hợp đồng trong tháng')).toHaveClass('alert-warning')
    expect(sentBody(fetchMock, 'POST', '/api/invoices/generate')).toEqual({ period })
    expect(await screen.findByText('P101')).toBeInTheDocument()
  })

  it('lists invoices with totals, status badges and a footer with collected sum', async () => {
    mockApi({
      [`GET ${listUrl}`]: () =>
        jsonResponse([makeSummary(1, 'P101', 3307500), makeSummary(2, 'P102', 2000000, 'PAID')]),
    })
    render(<InvoicesPage />)
    await screen.findByText('P101')

    expect(screen.getByRole('heading', { name: 'Hoá đơn' })).toBeInTheDocument()
    expect(rowOf('P101').getByText(formatVnd(3307500))).toHaveClass('num')
    expect(rowOf('P101').getByText('Chưa thu')).toHaveClass('badge-muted')
    expect(rowOf('P102').getByText('Đã thu')).toHaveClass('badge-success')
    expect(screen.getByText(`Tổng cộng: ${formatVnd(5307500)}`)).toBeInTheDocument()
    expect(screen.getByText(`Đã thu: ${formatVnd(2000000)}`)).toBeInTheDocument()
    const { labels, headers } = cellLabelsMatchHeaders(screen.getByRole('table'))
    expect(labels).toEqual(headers)
  })

  it('shows Thu tiền and Xoá only on unpaid invoices', async () => {
    mockApi({
      [`GET ${listUrl}`]: () =>
        jsonResponse([makeSummary(1, 'P101', 100), makeSummary(2, 'P102', 200, 'PAID')]),
    })
    render(<InvoicesPage />)
    await screen.findByText('P101')

    expect(rowOf('P101').getByRole('button', { name: 'Xoá' })).toBeInTheDocument()
    expect(rowOf('P101').getByRole('button', { name: 'Thu tiền' })).toBeInTheDocument()
    expect(rowOf('P102').getByRole('button', { name: 'Xem' })).toBeInTheDocument()
    expect(rowOf('P102').queryByRole('button', { name: 'Xoá' })).not.toBeInTheDocument()
    expect(rowOf('P102').queryByRole('button', { name: 'Thu tiền' })).not.toBeInTheDocument()
  })

  it('asks for confirmation before deleting and sends DELETE only when confirmed', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const fetchMock = mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeSummary(1, 'P101', 100)]),
      'DELETE /api/invoices/1': () => new Response(null, { status: 204 }),
    })
    render(<InvoicesPage />)
    await screen.findByText('P101')

    await userEvent.click(screen.getByRole('button', { name: 'Xoá' }))
    expect(confirmSpy).toHaveBeenCalledWith(`Xoá hoá đơn phòng P101 tháng ${formatPeriod(period)}?`)
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)

    confirmSpy.mockReturnValue(true)
    await userEvent.click(screen.getByRole('button', { name: 'Xoá' }))
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u, init]) => u === '/api/invoices/1' && init?.method === 'DELETE')).toBe(true),
    )
  })

  it('shows the API error when deleting fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeSummary(1, 'P101', 100)]),
      'DELETE /api/invoices/1': () =>
        jsonResponse({ message: 'Hoá đơn đã thanh toán, không thể xoá' }, 409),
    })
    render(<InvoicesPage />)
    await screen.findByText('P101')

    await userEvent.click(screen.getByRole('button', { name: 'Xoá' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Hoá đơn đã thanh toán, không thể xoá')
    expect(alert).toHaveClass('alert-error')
  })

  it('opens the detail with readings, lines and total; Thu tiền posts and refreshes; Print calls window.print', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    let paid = false
    const fetchMock = mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeSummary(1, 'P101', 3180000)]),
      'GET /api/invoices/1': () =>
        jsonResponse(
          paid
            ? makeDetail(1, 'P101', { status: 'PAID', paidAt: '2026-12-08T10:30:00' })
            : makeDetail(1, 'P101'),
        ),
      'POST /api/invoices/1/pay': () => {
        paid = true
        return jsonResponse(makeDetail(1, 'P101', { status: 'PAID', paidAt: '2026-12-08T10:30:00' }))
      },
    })
    render(<InvoicesPage />)
    await screen.findByText('P101')
    await userEvent.click(screen.getByRole('button', { name: 'Xem' }))

    expect(
      await screen.findByRole('heading', { name: `Hoá đơn tiền phòng tháng ${formatPeriod(period)}` }),
    ).toBeInTheDocument()
    expect(screen.getByText('Khach P101')).toBeInTheDocument()
    const readings = within(screen.getByRole('table', { name: 'Chỉ số' }))
    expect(readings.getByText('Điện')).toBeInTheDocument()
    expect(readings.getByText('130')).toBeInTheDocument()
    expect(readings.getByText('25')).toBeInTheDocument()
    const lines = within(screen.getByRole('table', { name: 'Chi tiết' }))
    expect(lines.getByText('Tiền điện')).toBeInTheDocument()
    expect(lines.getByText(formatVnd(105000))).toBeInTheDocument()
    expect(lines.getByText(formatVnd(3180000))).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'In' }))
    expect(print).toHaveBeenCalledTimes(1)

    await userEvent.click(screen.getByRole('button', { name: 'Thu tiền' }))
    expect(await screen.findByText('Đã thu')).toHaveClass('badge-success')
    expect(screen.queryByRole('button', { name: 'Thu tiền' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([u, init]) => u === '/api/invoices/1/pay' && init?.method === 'POST')).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
    expect(await screen.findByRole('heading', { name: 'Hoá đơn' })).toBeInTheDocument()
  })

  it('asks for confirmation before collecting payment in the list', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const fetchMock = mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeSummary(1, 'P101', 3180000)]),
      'POST /api/invoices/1/pay': () => jsonResponse(makeDetail(1, 'P101', { status: 'PAID' })),
    })
    render(<InvoicesPage />)
    await screen.findByText('P101')

    await userEvent.click(screen.getByRole('button', { name: 'Thu tiền' }))
    expect(confirmSpy).toHaveBeenCalledWith(
      `Xác nhận đã thu ${rawFormatVnd(3180000)} của phòng P101 tháng ${formatPeriod(period)}?`,
    )
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)

    confirmSpy.mockReturnValue(true)
    await userEvent.click(screen.getByRole('button', { name: 'Thu tiền' }))
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u, init]) => u === '/api/invoices/1/pay' && init?.method === 'POST')).toBe(true),
    )
  })

  it('asks for confirmation before collecting payment in the detail and shows the paid time as dd/MM/yyyy HH:mm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    let paid = false
    const fetchMock = mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeSummary(1, 'P101', 3180000)]),
      'GET /api/invoices/1': () =>
        jsonResponse(
          paid
            ? makeDetail(1, 'P101', { status: 'PAID', paidAt: '2026-12-08T10:30:00' })
            : makeDetail(1, 'P101'),
        ),
      'POST /api/invoices/1/pay': () => {
        paid = true
        return jsonResponse(makeDetail(1, 'P101', { status: 'PAID', paidAt: '2026-12-08T10:30:00' }))
      },
    })
    render(<InvoicesPage />)
    await screen.findByText('P101')
    await userEvent.click(screen.getByRole('button', { name: 'Xem' }))
    await screen.findByRole('button', { name: 'In' })

    await userEvent.click(screen.getByRole('button', { name: 'Thu tiền' }))
    expect(confirmSpy).toHaveBeenCalledWith(
      `Xác nhận đã thu ${rawFormatVnd(3180000)} của phòng P101 tháng ${formatPeriod(period)}?`,
    )
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)

    confirmSpy.mockReturnValue(true)
    await userEvent.click(screen.getByRole('button', { name: 'Thu tiền' }))
    expect(await screen.findByText('(lúc 08/12/2026 10:30)')).toBeInTheDocument()
  })
})

describe('InvoicesPage room links', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens the room detail for the chosen month when the room code is clicked', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([{ ...makeSummary(9, 'P101', 3180000), roomId: 1 }]) })
    const onOpenRoom = vi.fn()
    render(<InvoicesPage onOpenRoom={onOpenRoom} />)

    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))

    expect(onOpenRoom).toHaveBeenCalledWith(1, period)
  })
})

describe('InvoicesPage month input', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses a Vietnamese month picker', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeSummary(1, 'P101', 100)]) })
    const { container } = render(<InvoicesPage />)
    await screen.findByText('P101')

    expect(container.querySelector('input[type="date"], input[type="month"]')).toBeNull()
    expect(screen.getByLabelText('Tháng')).toHaveTextContent(/Tháng \d{2}\/\d{4}/)
  })
})

describe('InvoicesPage — Xuất CSV', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads every invoice detail and downloads hoa-don-<month>.csv with the split amounts', async () => {
    vi.mocked(downloadCsv).mockClear()
    const paid = makeDetail(2, 'P102', {
      status: 'PAID',
      paidAt: '2026-12-02T08:00:00',
      lines: [
        { type: 'RENT', description: 'Tiền phòng', quantity: 1, unitPrice: 3000000, amount: 3000000 },
        { type: 'FIXED_FEE', description: 'Rác', quantity: 1, unitPrice: 20000, amount: 20000 },
        { type: 'FIXED_FEE', description: 'Gửi xe máy 59X1-123.45', quantity: 1, unitPrice: 100000, amount: 100000 },
      ],
      total: 3120000,
    })
    mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeSummary(1, 'P101', 3180000), makeSummary(2, 'P102', 3120000, 'PAID')]),
      'GET /api/invoices/1': () => jsonResponse(makeDetail(1, 'P101')),
      'GET /api/invoices/2': () => jsonResponse(paid),
    })
    render(<InvoicesPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Xuất CSV' }))

    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1))
    expect(downloadCsv).toHaveBeenCalledWith(
      `hoa-don-${period}.csv`,
      '﻿' +
        [
          'Phòng,Người thuê,Tiền điện,Tiền nước,Tiền phòng,Phí khác,Phí gửi xe,Tổng,Trạng thái,Ngày thu',
          'P101,Khach P101,105000,75000,3000000,0,0,3180000,Chưa thu,',
          'P102,Khach P102,0,0,3000000,20000,100000,3120000,Đã thu,02/12/2026',
        ].join('\r\n'),
    )
  })

  it('shows the error and downloads nothing when a detail fails to load', async () => {
    vi.mocked(downloadCsv).mockClear()
    mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeSummary(1, 'P101', 3180000)]),
      'GET /api/invoices/1': () => jsonResponse({ message: 'Lỗi máy chủ' }, 500),
    })
    render(<InvoicesPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Xuất CSV' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Không xuất được file: Lỗi máy chủ')
    expect(downloadCsv).not.toHaveBeenCalled()
  })

  it('disables the button with a reason when the month has no invoice', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([]) })
    render(<InvoicesPage />)

    await screen.findByText('Chưa có hoá đơn tháng này')
    const button = screen.getByRole('button', { name: 'Xuất CSV' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('title', `Chưa có hoá đơn tháng ${formatPeriod(period)} để xuất`)
  })
})
