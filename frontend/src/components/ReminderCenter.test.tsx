import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { todayIso } from '../lib/format'
import { billingPeriodOf, overdueWindow } from '../lib/reminders'
import { jsonResponse, mockApi } from '../pages/testUtils'
import ReminderCenter, { REMINDERS_REFRESH_DEBOUNCE_MS, REMINDERS_STALE_MS } from './ReminderCenter'

const today = todayIso()
const billing = billingPeriodOf(today)
const windowMonths = overdueWindow(today)
const olderPeriod = windowMonths[windowMonths.length - 1] // tháng ngay trước tháng cần chốt → quá hạn

function invoice(over: Record<string, unknown>) {
  return { id: 5, roomId: 1, roomCode: 'P101', tenantName: 'An', period: olderPeriod, total: 2000000, status: 'UNPAID', ...over }
}

const room = (id: number, hasDebt: boolean) => ({ id, code: `P10${id}`, monthlyRent: 1, note: null, occupied: true, hasDebt })

function routes(overrides: Record<string, () => Response> = {}) {
  const months: Record<string, () => Response> = {}
  for (const p of windowMonths) months[`GET /api/invoices?period=${p}`] = () => jsonResponse(p === olderPeriod ? [invoice({})] : [])
  return {
    'GET /api/rooms': () => jsonResponse([room(1, true), room(2, false)]),
    ...months,
    'GET /api/contracts?status=ACTIVE': () => jsonResponse([]),
    'GET /api/residents': () =>
      jsonResponse([
        {
          tenantId: 4,
          fullName: 'Bình',
          phone: '090',
          roomId: 2,
          roomCode: 'P102',
          contractId: 2,
          role: 'HOLDER',
          moveInDate: '2026-01-01',
          temporaryResidenceUntil: null,
          vehicleCount: 0,
        },
      ]),
    'GET /api/maintenance': () => jsonResponse([]),
    [`GET /api/readings?period=${billing}`]: () => jsonResponse([]),
    // hoá đơn tháng cần chốt chưa thu: chưa quá hạn, không vào chuông
    [`GET /api/invoices?period=${billing}`]: () => jsonResponse([invoice({ id: 9, period: billing })]),
    ...overrides,
  }
}

function renderCenter(refreshKey = 'a') {
  const callbacks = { onOpenRoom: vi.fn(), onOpenProfile: vi.fn(), onOpenMaintenance: vi.fn() }
  const view = render(
    <>
      <ReminderCenter {...callbacks} refreshKey={refreshKey} />
      <main>
        <h1>Trang đang mở</h1>
      </main>
    </>,
  )
  const rerender = (key: string) =>
    view.rerender(
      <>
        <ReminderCenter {...callbacks} refreshKey={key} />
        <main>
          <h1>Trang đang mở</h1>
        </main>
      </>,
    )
  return { ...callbacks, rerender }
}

describe('ReminderCenter', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('counts on start with month lists only — no per-room history when the debt is in the loaded months', async () => {
    const fetchMock = mockApi(routes())
    renderCenter()

    const bell = await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' })
    expect(bell).toHaveTextContent('2')
    expect(bell).toHaveAttribute('aria-expanded', 'false')
    expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith('/api/invoices/room/'))).toBe(false)
  })

  it('asks the history of a room whose debt is older than the loaded months', async () => {
    const fetchMock = mockApi(
      routes({
        [`GET /api/invoices?period=${olderPeriod}`]: () => jsonResponse([]),
        [`GET /api/invoices?period=${billing}`]: () => jsonResponse([]),
        'GET /api/invoices/room/1': () => jsonResponse([invoice({ id: 3, period: '2020-01' })]),
      }),
    )
    renderCenter()

    await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' })
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain('/api/invoices/room/1')
    expect(fetchMock.mock.calls.map(([url]) => url)).not.toContain('/api/invoices/room/2')
  })

  it('lists the groups in a dialog, opens the room at the invoice month and moves focus to the page heading', async () => {
    mockApi(routes())
    const { onOpenRoom, onOpenProfile } = renderCenter()

    await userEvent.click(await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' }))
    const panel = screen.getByRole('dialog', { name: 'Nhắc việc' })
    expect(within(panel).getByRole('region', { name: 'Hoá đơn chưa thu quá hạn (1)' })).toBeInTheDocument()
    expect(within(panel).getByRole('region', { name: 'Tạm trú cần gia hạn (1)' })).toBeInTheDocument()
    expect(within(panel).queryByRole('region', { name: /Hợp đồng/ })).toBeNull()
    await waitFor(() => expect(within(panel).getByRole('button', { name: 'Đóng nhắc việc' })).toHaveFocus())

    await userEvent.click(within(panel).getByRole('button', { name: /^P101 · tháng/ }))
    expect(onOpenRoom).toHaveBeenCalledWith(1, olderPeriod)
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Trang đang mở' })).toHaveFocus())

    await userEvent.click(screen.getByRole('button', { name: 'Nhắc việc (2 việc)' }))
    await userEvent.click(screen.getByRole('button', { name: /^Bình · P102/ }))
    expect(onOpenProfile).toHaveBeenCalledWith(4)
  })

  it('closes with Escape and gives focus back to the bell', async () => {
    mockApi(routes())
    renderCenter()
    const bell = await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' })

    await userEvent.click(bell)
    expect(bell).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(bell).toHaveFocus()
  })

  it('shows a failed source as an error inside its group only', async () => {
    mockApi(routes({ 'GET /api/residents': () => jsonResponse({ message: 'Lỗi máy chủ' }, 500) }))
    renderCenter()

    await userEvent.click(await screen.findByRole('button', { name: 'Nhắc việc (1 việc)' }))
    const panel = screen.getByRole('dialog', { name: 'Nhắc việc' })
    expect(within(panel).getByRole('region', { name: 'Tạm trú cần gia hạn' })).toHaveTextContent('Không tải được: Lỗi máy chủ')
    expect(within(panel).getByRole('region', { name: 'Hoá đơn chưa thu quá hạn (1)' })).toBeInTheDocument()
  })

  it('says when there is nothing to do', async () => {
    mockApi(
      routes({
        'GET /api/rooms': () => jsonResponse([]),
        [`GET /api/invoices?period=${olderPeriod}`]: () => jsonResponse([]),
        'GET /api/residents': () => jsonResponse([]),
      }),
    )
    renderCenter()

    await userEvent.click(await screen.findByRole('button', { name: 'Nhắc việc (không có việc)' }))
    expect(screen.getByRole('dialog', { name: 'Nhắc việc' })).toHaveTextContent('Không có việc nào cần nhắc.')
  })

  it('reloads after the refresh key changes (e.g. after paying and leaving the page) and updates the badge', async () => {
    let paid = false
    mockApi(
      routes({
        [`GET /api/invoices?period=${olderPeriod}`]: () => jsonResponse(paid ? [invoice({ status: 'PAID' })] : [invoice({})]),
      }),
    )
    const { rerender } = renderCenter('invoices')
    await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' })

    paid = true
    rerender('dashboard')

    expect(await screen.findByRole('button', { name: 'Nhắc việc (1 việc)' }, { timeout: REMINDERS_REFRESH_DEBOUNCE_MS + 1000 })).toBeInTheDocument()
  })

  it('reloads when reopened or the window regains focus after 60 seconds, not before', async () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const fetchMock = mockApi(routes())
    renderCenter()
    const bell = await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' })
    const residentCalls = () => fetchMock.mock.calls.filter(([url]) => url === '/api/residents').length
    expect(residentCalls()).toBe(1)

    await userEvent.click(bell)
    await userEvent.click(bell)
    window.dispatchEvent(new Event('focus'))
    expect(residentCalls()).toBe(1)

    now += REMINDERS_STALE_MS + 1
    await userEvent.click(bell)
    await waitFor(() => expect(residentCalls()).toBe(2))

    now += REMINDERS_STALE_MS + 1
    window.dispatchEvent(new Event('focus'))
    await waitFor(() => expect(residentCalls()).toBe(3))
  })
})
