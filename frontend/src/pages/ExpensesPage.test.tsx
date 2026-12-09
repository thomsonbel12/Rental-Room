import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatVnd } from '../lib/format'
import ExpensesPage from './ExpensesPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody, typeDate } from './testUtils'
import { downloadCsv } from '../lib/csv'

// Không tải file thật trong test: chỉ kiểm tên file + nội dung truyền cho downloadCsv
vi.mock('../lib/csv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/csv')>()),
  downloadCsv: vi.fn(),
}))

const NOV = '2026-11'
const repair = { id: 1, date: '2026-11-05', category: 'REPAIR', description: 'Sửa ống nước', amount: 300_000 }
const internet = { id: 2, date: '2026-11-20', category: 'INTERNET', description: 'Cước tháng 11', amount: 250_000 }

// Mở hộp thoại Ghi khoản chi bằng nút ở đầu trang
async function openCreate() {
  await userEvent.click(await screen.findByRole('button', { name: 'Ghi khoản chi' }))
  return screen.getByRole('dialog', { name: 'Ghi khoản chi' })
}

describe('ExpensesPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('lists the month expenses with category labels and the total', async () => {
    mockApi({ [`GET /api/expenses?period=${NOV}`]: () => jsonResponse([repair, internet]) })
    render(<ExpensesPage initialPeriod={NOV} />)

    const table = await screen.findByRole('table', { name: 'Khoản chi tháng 11/2026' })
    expect(within(table).getByText('Sửa chữa')).toBeInTheDocument()
    expect(within(table).getByText('Internet')).toBeInTheDocument()
    expect(within(table).getByText('05/11/2026')).toBeInTheDocument()
    expect(screen.getByTestId('expense-total').textContent).toBe(formatVnd(550_000))
    const { labels, headers } = cellLabelsMatchHeaders(table)
    expect(labels).toEqual(headers)
  })

  it('shows an empty state for a month without expenses', async () => {
    mockApi({ [`GET /api/expenses?period=${NOV}`]: () => jsonResponse([]) })
    render(<ExpensesPage initialPeriod={NOV} />)

    expect(await screen.findByText('Chưa ghi khoản chi nào trong tháng 11/2026.')).toBeInTheDocument()
  })

  it('records an expense inside the month and reloads the list', async () => {
    let saved = false
    const fetchMock = mockApi({
      [`GET /api/expenses?period=${NOV}`]: () => jsonResponse(saved ? [repair] : []),
      'POST /api/expenses': () => {
        saved = true
        return jsonResponse(repair, 201)
      },
    })
    render(<ExpensesPage initialPeriod={NOV} />)
    await screen.findByText('Chưa ghi khoản chi nào trong tháng 11/2026.')
    expect(screen.queryByLabelText('Nội dung')).toBeNull()

    let dialog = await openCreate()
    const date = within(dialog).getByPlaceholderText('dd/mm/yyyy')
    expect(date).toHaveFocus()
    await typeDate(userEvent, date, '2026-12-05')
    await userEvent.tab()
    expect(within(dialog).getByText('Ngày không được sau 30/11/2026')).toBeInTheDocument()
    await typeDate(userEvent, date, '2026-11-05')
    await userEvent.selectOptions(within(dialog).getByLabelText('Loại chi'), 'Sửa chữa')
    await userEvent.type(within(dialog).getByLabelText('Nội dung'), '  Sửa ống nước ')
    await userEvent.type(within(dialog).getByLabelText('Số tiền'), '300000')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi khoản chi' }))

    expect(await screen.findByRole('table', { name: 'Khoản chi tháng 11/2026' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sentBody(fetchMock, 'POST', '/api/expenses')).toEqual({
      date: '2026-11-05',
      category: 'REPAIR',
      description: 'Sửa ống nước',
      amount: 300_000,
    })
    dialog = await openCreate()
    expect(within(dialog).getByLabelText('Nội dung')).toHaveValue('')
  })

  it('shows the API error inside the Ghi khoản chi popup and keeps it open', async () => {
    mockApi({
      [`GET /api/expenses?period=${NOV}`]: () => jsonResponse([]),
      'POST /api/expenses': () => jsonResponse({ message: 'Số tiền phải lớn hơn 0' }, 400),
    })
    render(<ExpensesPage initialPeriod={NOV} />)
    const dialog = await openCreate()
    await userEvent.type(within(dialog).getByLabelText('Nội dung'), 'Điện khu chung')
    await userEvent.type(within(dialog).getByLabelText('Số tiền'), '1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi khoản chi' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Số tiền phải lớn hơn 0')
    expect(screen.getByRole('dialog', { name: 'Ghi khoản chi' })).toBeInTheDocument()
  })

  it('deletes an expense after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    let deleted = false
    const fetchMock = mockApi({
      [`GET /api/expenses?period=${NOV}`]: () => jsonResponse(deleted ? [internet] : [repair, internet]),
      'DELETE /api/expenses/1': () => {
        deleted = true
        return new Response(null, { status: 204 })
      },
    })
    render(<ExpensesPage initialPeriod={NOV} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá Sửa ống nước' }))

    expect(confirmSpy).toHaveBeenCalledWith('Xoá khoản chi "Sửa ống nước"?')
    await waitFor(() => expect(screen.queryByText('Sửa ống nước')).not.toBeInTheDocument())
    expect(fetchMock.mock.calls.some(([url, init]) => url === '/api/expenses/1' && init?.method === 'DELETE')).toBe(
      true,
    )
  })
})

describe('ExpensesPage date inputs', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses Vietnamese date inputs', async () => {
    mockApi({ [`GET /api/expenses?period=${NOV}`]: () => jsonResponse([]) })
    render(<ExpensesPage initialPeriod={NOV} />)
    await screen.findByText('Chưa ghi khoản chi nào trong tháng 11/2026.')
    await openCreate()

    expect(document.querySelector('input[type="date"], input[type="month"]')).toBeNull()
    expect(screen.getByLabelText('Tháng')).toHaveTextContent('Tháng 11/2026')
  })
})

describe('ExpensesPage — Xuất CSV', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('downloads thu-chi-<month>.csv with the expenses and the paid / spent / profit block', async () => {
    vi.mocked(downloadCsv).mockClear()
    const invoice = { roomId: 1, roomCode: 'P101', tenantName: 'An', period: NOV }
    mockApi({
      [`GET /api/expenses?period=${NOV}`]: () => jsonResponse([repair, internet]),
      [`GET /api/invoices?period=${NOV}`]: () =>
        jsonResponse([
          { ...invoice, id: 1, total: 3_000_000, status: 'PAID' },
          { ...invoice, id: 2, total: 2_000_000, status: 'UNPAID' },
        ]),
    })
    render(<ExpensesPage initialPeriod={NOV} />)

    await screen.findByRole('table', { name: 'Khoản chi tháng 11/2026' })
    await userEvent.click(screen.getByRole('button', { name: 'Xuất CSV' }))

    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1))
    expect(downloadCsv).toHaveBeenCalledWith(
      'thu-chi-2026-11.csv',
      '﻿' +
        [
          'Ngày,Loại,Nội dung,Số tiền',
          '2026-11-05,Sửa chữa,Sửa ống nước,300000',
          '2026-11-20,Internet,Cước tháng 11,250000',
          ',,,',
          ',,Tiền đã thu (hoá đơn),3000000',
          ',,Tổng chi,550000',
          ',,Lãi / lỗ,2450000',
        ].join('\r\n'),
    )
  })

  it('still exports a month without expenses when money came in', async () => {
    vi.mocked(downloadCsv).mockClear()
    mockApi({
      [`GET /api/expenses?period=${NOV}`]: () => jsonResponse([]),
      [`GET /api/invoices?period=${NOV}`]: () =>
        jsonResponse([{ id: 1, roomId: 1, roomCode: 'P101', tenantName: 'An', period: NOV, total: 3_000_000, status: 'PAID' }]),
    })
    render(<ExpensesPage initialPeriod={NOV} />)

    await screen.findByText('Chưa ghi khoản chi nào trong tháng 11/2026.')
    await userEvent.click(screen.getByRole('button', { name: 'Xuất CSV' }))

    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1))
    expect(vi.mocked(downloadCsv).mock.calls[0][1]).toBe(
      '﻿' +
        ['Ngày,Loại,Nội dung,Số tiền', ',,,', ',,Tiền đã thu (hoá đơn),3000000', ',,Tổng chi,0', ',,Lãi / lỗ,3000000'].join('\r\n'),
    )
  })

  it('says there is nothing to export when the month has neither expenses nor paid invoices', async () => {
    vi.mocked(downloadCsv).mockClear()
    mockApi({
      [`GET /api/expenses?period=${NOV}`]: () => jsonResponse([]),
      [`GET /api/invoices?period=${NOV}`]: () => jsonResponse([]),
    })
    render(<ExpensesPage initialPeriod={NOV} />)

    await screen.findByText('Chưa ghi khoản chi nào trong tháng 11/2026.')
    await userEvent.click(screen.getByRole('button', { name: 'Xuất CSV' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Tháng 11/2026 chưa có khoản chi hay tiền đã thu để xuất.')
    expect(downloadCsv).not.toHaveBeenCalled()
  })
})
