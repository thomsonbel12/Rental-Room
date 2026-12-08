import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatVnd } from '../lib/format'
import ExpensesPage from './ExpensesPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody, typeDate } from './testUtils'

const NOV = '2026-11'
const repair = { id: 1, date: '2026-11-05', category: 'REPAIR', description: 'Sửa ống nước', amount: 300_000 }
const internet = { id: 2, date: '2026-11-20', category: 'INTERNET', description: 'Cước tháng 11', amount: 250_000 }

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

    const date = screen.getByPlaceholderText('dd/mm/yyyy')
    await typeDate(userEvent, date, '2026-12-05')
    await userEvent.tab()
    expect(screen.getByText('Ngày không được sau 30/11/2026')).toBeInTheDocument()
    await typeDate(userEvent, date, '2026-11-05')
    await userEvent.selectOptions(screen.getByLabelText('Loại chi'), 'Sửa chữa')
    await userEvent.type(screen.getByLabelText('Nội dung'), '  Sửa ống nước ')
    await userEvent.type(screen.getByLabelText('Số tiền'), '300000')
    await userEvent.click(screen.getByRole('button', { name: 'Ghi khoản chi' }))

    expect(await screen.findByRole('table', { name: 'Khoản chi tháng 11/2026' })).toBeInTheDocument()
    expect(sentBody(fetchMock, 'POST', '/api/expenses')).toEqual({
      date: '2026-11-05',
      category: 'REPAIR',
      description: 'Sửa ống nước',
      amount: 300_000,
    })
    expect(screen.getByLabelText('Nội dung')).toHaveValue('')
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
    const { container } = render(<ExpensesPage initialPeriod={NOV} />)
    await screen.findByText('Chưa ghi khoản chi nào trong tháng 11/2026.')

    expect(container.querySelector('input[type="date"], input[type="month"]')).toBeNull()
    expect(screen.getByLabelText('Tháng')).toHaveTextContent('Tháng 11/2026')
  })
})
