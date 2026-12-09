import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { previousPeriod, todayIso } from '../lib/format'
import { jsonResponse, mockApi } from '../pages/testUtils'
import ReminderCenter, { REMINDERS_STALE_MS } from './ReminderCenter'

const period = previousPeriod()
// Tháng trước của tháng cần chốt: chắc chắn trước tháng hiện tại → hoá đơn quá hạn
const [y, m] = period.split('-').map(Number)
const olderPeriod = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}`

function routes(overrides: Record<string, () => Response> = {}) {
  return {
    'GET /api/rooms': () =>
      jsonResponse([
        { id: 1, code: 'P101', monthlyRent: 1, note: null, occupied: true, hasDebt: true },
        { id: 2, code: 'P102', monthlyRent: 1, note: null, occupied: true, hasDebt: false },
      ]),
    'GET /api/invoices/room/1': () =>
      jsonResponse([
        { id: 5, roomId: 1, roomCode: 'P101', tenantName: 'An', period: olderPeriod, total: 2000000, status: 'UNPAID' },
        { id: 6, roomId: 1, roomCode: 'P101', tenantName: 'An', period: todayIso().slice(0, 7), total: 1, status: 'UNPAID' },
      ]),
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
    [`GET /api/readings?period=${period}`]: () => jsonResponse([]),
    [`GET /api/invoices?period=${period}`]: () => jsonResponse([]),
    ...overrides,
  }
}

function renderCenter() {
  const callbacks = { onOpenRoom: vi.fn(), onOpenProfile: vi.fn(), onOpenMaintenance: vi.fn() }
  render(<ReminderCenter {...callbacks} />)
  return callbacks
}

describe('ReminderCenter', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads once on start and shows the count on the bell', async () => {
    const fetchMock = mockApi(routes())
    renderCenter()

    const bell = await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' })
    expect(bell).toHaveTextContent('2')
    expect(bell).toHaveAttribute('aria-expanded', 'false')
    // chỉ hỏi lịch sử hoá đơn của phòng còn nợ
    expect(fetchMock.mock.calls.map(([url]) => url)).not.toContain('/api/invoices/room/2')
  })

  it('lists the groups in a dialog and opens the room at the invoice month', async () => {
    mockApi(routes())
    const { onOpenRoom, onOpenProfile } = renderCenter()

    await userEvent.click(await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' }))
    const panel = screen.getByRole('dialog', { name: 'Nhắc việc' })
    expect(within(panel).getByRole('region', { name: 'Hoá đơn chưa thu quá hạn (1)' })).toBeInTheDocument()
    expect(within(panel).getByRole('region', { name: 'Tạm trú cần gia hạn (1)' })).toBeInTheDocument()
    // nhóm rỗng không hiện
    expect(within(panel).queryByRole('region', { name: /Hợp đồng/ })).toBeNull()
    await waitFor(() => expect(within(panel).getByRole('button', { name: 'Đóng nhắc việc' })).toHaveFocus())

    await userEvent.click(within(panel).getByRole('button', { name: /^P101 · tháng/ }))
    expect(onOpenRoom).toHaveBeenCalledWith(1, olderPeriod)
    expect(screen.queryByRole('dialog')).toBeNull()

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
    mockApi(routes({ 'GET /api/rooms': () => jsonResponse([]), 'GET /api/residents': () => jsonResponse([]) }))
    renderCenter()

    await userEvent.click(await screen.findByRole('button', { name: 'Nhắc việc (không có việc)' }))
    expect(screen.getByRole('dialog', { name: 'Nhắc việc' })).toHaveTextContent('Không có việc nào cần nhắc.')
  })

  it('reloads when reopened after 60 seconds, not before', async () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const fetchMock = mockApi(routes())
    renderCenter()
    const bell = await screen.findByRole('button', { name: 'Nhắc việc (2 việc)' })
    const residentCalls = () => fetchMock.mock.calls.filter(([url]) => url === '/api/residents').length
    expect(residentCalls()).toBe(1)

    await userEvent.click(bell)
    await userEvent.click(bell)
    expect(residentCalls()).toBe(1)

    now += REMINDERS_STALE_MS + 1
    await userEvent.click(bell)
    await waitFor(() => expect(residentCalls()).toBe(2))
  })
})
