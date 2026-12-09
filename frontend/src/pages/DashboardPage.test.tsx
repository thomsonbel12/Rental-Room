import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  ContractResponse,
  CurrentVehicleResponse,
  ExpenseResponse,
  InvoiceSummary,
  MaintenanceResponse,
  ReadingRow,
  ResidentResponse,
  RoomResponse,
} from '../api/types'
import { formatVnd } from '../lib/format'
import { OpenProfileContext } from '../navigation'
import DashboardPage from './DashboardPage'
import { jsonResponse, mockApi, pickMonth } from './testUtils'

const PERIODS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']

const rooms: RoomResponse[] = [
  { id: 1, code: 'P101', monthlyRent: 2_000_000, note: null, occupied: false, hasDebt: false },
  { id: 2, code: 'P102', monthlyRent: 2_500_000, note: null, occupied: false, hasDebt: false },
  { id: 3, code: 'P103', monthlyRent: 3_000_000, note: null, occupied: false, hasDebt: false },
]

function contract(id: number, roomId: number, overrides: Partial<ContractResponse> = {}): ContractResponse {
  return {
    id,
    roomId,
    roomCode: `P10${roomId}`,
    tenantId: id,
    tenantName: `NGƯỜI ${id}`,
    startDate: '2026-01-01',
    endDate: null,
    monthlyRent: 2_000_000,
    deposit: 0,
    startElectricity: 0,
    startWater: 0,
    status: 'ACTIVE',
    expectedEndDate: null,
    occupants: [],
    members: [],
    undoableChange: null,
    depositRefundedToId: null,
    depositRefundedToName: null,
    depositRefundedDate: null,
    earliestEndDate: null,
    ...overrides,
  }
}

function reading(roomId: number, electricity: number | null): ReadingRow {
  return {
    roomId,
    roomCode: `P10${roomId}`,
    tenantName: 'AN',
    previousElectricity: 0,
    previousWater: 0,
    electricity,
    water: electricity,
    locked: false,
    readingId: null,
    photoCount: 0,
  }
}

function invoice(id: number, roomId: number, total: number, status: 'PAID' | 'UNPAID', period = '2026-11'): InvoiceSummary {
  return { id, roomId, roomCode: `P10${roomId}`, tenantName: 'AN', period, total, status }
}

interface Data {
  rooms?: RoomResponse[]
  contracts?: ContractResponse[]
  readings?: Record<string, ReadingRow[]>
  invoices?: Record<string, InvoiceSummary[]>
  expenses?: Record<string, ExpenseResponse[]>
  residents?: ResidentResponse[]
  vehicles?: CurrentVehicleResponse[]
  maintenance?: MaintenanceResponse[]
}

function mockDashboard({
  rooms: r = [],
  contracts = [],
  readings = {},
  invoices = {},
  expenses = {},
  residents = [],
  vehicles = [],
  maintenance = [],
}: Data) {
  const routes: Parameters<typeof mockApi>[0] = {
    'GET /api/rooms': () => jsonResponse(r),
    'GET /api/contracts': () => jsonResponse(contracts),
    'GET /api/residents': () => jsonResponse(residents),
    'GET /api/vehicles/current': () => jsonResponse(vehicles),
    'GET /api/maintenance': () => jsonResponse(maintenance),
  }
  for (const p of ['2026-05', ...PERIODS]) {
    routes[`GET /api/readings?period=${p}`] = () => jsonResponse(readings[p] ?? [])
    routes[`GET /api/invoices?period=${p}`] = () => jsonResponse(invoices[p] ?? [])
    routes[`GET /api/expenses?period=${p}`] = () => jsonResponse(expenses[p] ?? [])
  }
  return mockApi(routes)
}

// P101: đã thu; P102: chưa thu; P103: trống (không có dòng chỉ số)
const sample: Data = {
  rooms,
  contracts: [contract(1, 1), contract(2, 2)],
  readings: { '2026-11': [reading(1, 100), reading(2, 100)] },
  invoices: { '2026-11': [invoice(1, 1, 3_000_000, 'PAID'), invoice(2, 2, 1_500_000, 'UNPAID')] },
  expenses: {
    '2026-11': [{ id: 1, date: '2026-11-10', category: 'REPAIR', description: 'Sửa ống nước', amount: 500_000 }],
  },
}

describe('DashboardPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('shows room and money figures for the month', async () => {
    mockDashboard(sample)
    render(<DashboardPage initialPeriod="2026-11" />)

    const stats = await screen.findByRole('region', { name: 'Số liệu tháng' })
    // formatVnd dùng NBSP trước ₫ mà getByText không khớp được, nên so textContent của các số lớn
    const values = Array.from(stats.querySelectorAll('.stat-value')).map((el) => el.textContent)
    expect(values).toEqual([
      '2/3',
      '0 người',
      '0 xe',
      formatVnd(4_500_000),
      formatVnd(3_000_000),
      formatVnd(1_500_000),
      formatVnd(2_500_000),
    ])
    const profit = within(stats).getByText('Lãi / lỗ').closest('.stat') as HTMLElement
    expect(profit.querySelector('.stat-note')?.textContent).toBe(
      `Tiền đã thu của hoá đơn tháng 11/2026 trừ chi trong tháng ${formatVnd(500_000)}`,
    )
    expect(within(stats).getByText('67% số tiền đã lập')).toBeInTheDocument()
  })

  it('shows people living here and vehicles, and opens their pages', async () => {
    const person = (tenantId: number, roomId: number): ResidentResponse => ({
      tenantId,
      fullName: `NGƯỜI ${tenantId}`,
      phone: '0900',
      roomId,
      roomCode: `P10${roomId}`,
      contractId: roomId,
      role: 'HOLDER',
      moveInDate: '2026-01-01',
      temporaryResidenceUntil: null,
      vehicleCount: 0,
    })
    const car = (id: number, type: CurrentVehicleResponse['type'], monthlyFee: number): CurrentVehicleResponse => ({
      id,
      type,
      plate: null,
      monthlyFee,
      note: null,
      tenantId: 1,
      ownerName: 'NGƯỜI 1',
      roomId: 1,
      roomCode: 'P101',
    })
    mockDashboard({
      ...sample,
      residents: [person(1, 1), person(2, 1), person(3, 2)],
      vehicles: [car(1, 'MOTORBIKE', 100_000), car(2, 'MOTORBIKE', 100_000), car(3, 'BICYCLE', 0), car(4, 'CAR', 1_000_000)],
    })
    const onNavigate = vi.fn()
    render(<DashboardPage initialPeriod="2026-11" onNavigate={onNavigate} />)

    const stats = await screen.findByRole('region', { name: 'Số liệu tháng' })
    const people = within(stats).getByText('Người đang ở').closest('.stat') as HTMLElement
    expect(people.querySelector('.stat-value')?.textContent).toBe('3 người')
    expect(within(people).getByText('trong 2 phòng')).toBeInTheDocument()
    const vehicles = within(stats).getByText('Xe trong trọ').closest('.stat') as HTMLElement
    expect(vehicles.querySelector('.stat-value')?.textContent).toBe('4 xe')
    const notes = Array.from(vehicles.querySelectorAll('.stat-note')).map((el) => el.textContent)
    expect(notes).toEqual(['2 xe máy · 1 xe đạp · 1 ô tô', `Phí gửi ${formatVnd(1_200_000)}/tháng`])

    await userEvent.click(within(stats).getByRole('button', { name: 'Xem danh sách người đang ở' }))
    expect(onNavigate).toHaveBeenLastCalledWith('residents')
    await userEvent.click(within(stats).getByRole('button', { name: 'Xem danh sách xe trong trọ' }))
    expect(onNavigate).toHaveBeenLastCalledWith('vehicles')
  })

  it('shows a load failure of residents / vehicles only inside those two cards', async () => {
    const fetchMock = mockDashboard(sample)
    const routes = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      url === '/api/residents' ? jsonResponse({ message: 'Không tải được người đang ở' }, 500) : routes(url, init),
    )
    render(<DashboardPage initialPeriod="2026-11" />)

    const stats = await screen.findByRole('region', { name: 'Số liệu tháng' })
    const people = within(stats).getByText('Người đang ở').closest('.stat') as HTMLElement
    expect(await within(people).findByText('Không tải được người đang ở')).toBeInTheDocument()
    const vehicles = within(stats).getByText('Xe trong trọ').closest('.stat') as HTMLElement
    expect(within(vehicles).getByText('Không tải được người đang ở')).toBeInTheDocument()
    // phần còn lại của trang vẫn hiện
    expect(within(stats).getByText('67% số tiền đã lập')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does not reload residents and vehicles when the month changes', async () => {
    const fetchMock = mockDashboard(sample)
    render(<DashboardPage initialPeriod="2026-11" />)
    await screen.findByRole('region', { name: 'Số liệu tháng' })

    await pickMonth(userEvent, screen.getByLabelText('Tháng'), '2026-10')
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => url === '/api/readings?period=2026-10')).toBe(true),
    )
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/residents')).toHaveLength(1)
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/vehicles/current')).toHaveLength(1)
  })

  it('lists rooms to do and opens a room with the month', async () => {
    mockDashboard({
      ...sample,
      readings: { '2026-11': [reading(1, 100), reading(2, 100), reading(3, null)] },
    })
    const onOpenRoom = vi.fn()
    render(<DashboardPage initialPeriod="2026-11" onOpenRoom={onOpenRoom} />)

    const todo = await screen.findByRole('region', { name: 'Việc cần làm' })
    await userEvent.click(await within(todo).findByRole('button', { name: 'P103' }))

    expect(onOpenRoom).toHaveBeenCalledWith(3, '2026-11')
  })

  it('shows the room board states as text', async () => {
    mockDashboard(sample)
    render(<DashboardPage initialPeriod="2026-11" />)

    const board = await screen.findByRole('region', { name: 'Sơ đồ phòng' })
    expect(await within(board).findByText('Đã thu')).toBeInTheDocument()
    expect(within(board).getByText('Chưa thu')).toBeInTheDocument()
    expect(within(board).getByText('Trống')).toBeInTheDocument()
  })

  it('shows the revenue table for six months', async () => {
    mockDashboard(sample)
    render(<DashboardPage initialPeriod="2026-11" />)

    const chart = await screen.findByRole('region', { name: 'Doanh thu 6 tháng' })
    await userEvent.click(within(chart).getByText('Xem bảng số liệu'))
    const rows = within(within(chart).getByRole('table')).getAllByRole('row')
    expect(rows.slice(1).map((row) => row.querySelector('td')?.textContent)).toEqual([
      '06/2026',
      '07/2026',
      '08/2026',
      '09/2026',
      '10/2026',
      '11/2026',
    ])
  })

  it('lists contracts ending within 30 days', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 8), toFake: ['Date'] })
    mockDashboard({ ...sample, contracts: [contract(1, 1, { expectedEndDate: '2026-12-20' }), contract(2, 2)] })
    render(<DashboardPage initialPeriod="2026-11" />)

    const expiring = await screen.findByRole('region', { name: 'Hợp đồng sắp hết hạn' })
    expect(await within(expiring).findByText('Còn 12 ngày')).toBeInTheDocument()
    expect(within(expiring).getByText('P101')).toBeInTheDocument()
  })

  it('shows zeros and no NaN when there is no data', async () => {
    mockDashboard({})
    render(<DashboardPage initialPeriod="2026-11" />)

    const stats = await screen.findByRole('region', { name: 'Số liệu tháng' })
    expect(await within(stats).findByText('0/0')).toBeInTheDocument()
    expect(within(stats).getByText('0% số tiền đã lập')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('NaN')
  })

  it('reloads when the month changes', async () => {
    const fetchMock = mockDashboard(sample)
    render(<DashboardPage initialPeriod="2026-11" />)
    await screen.findByRole('region', { name: 'Số liệu tháng' })

    await pickMonth(userEvent, screen.getByLabelText('Tháng'), '2026-10')

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => url === '/api/readings?period=2026-10')).toBe(true),
    )
  })
})

describe('DashboardPage month input', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('uses a Vietnamese month picker', async () => {
    mockDashboard(sample)
    const { container } = render(<DashboardPage initialPeriod="2026-11" />)
    await screen.findByRole('region', { name: 'Số liệu tháng' })

    expect(container.querySelector('input[type="date"], input[type="month"]')).toBeNull()
    expect(screen.getByLabelText('Tháng')).toHaveTextContent('Tháng 11/2026')
  })

  it('lists unfinished repairs in the to-do card and opens the maintenance page', async () => {
    const repair = (id: number, title: string, status: MaintenanceResponse['status'], roomCode: string | null) => ({
      id,
      roomId: roomCode ? id : null,
      roomCode,
      title,
      description: null,
      status,
      reportedDate: '2026-11-20',
      resolvedDate: status === 'DONE' ? '2026-11-25' : null,
      cost: null,
      expenseId: null,
    })
    mockDashboard({
      ...sample,
      maintenance: [
        repair(1, 'Vòi nước rỉ', 'OPEN', 'P101'),
        repair(2, 'Đèn cầu thang', 'IN_PROGRESS', null),
        repair(3, 'Máy lạnh', 'DONE', 'P102'),
      ],
    })
    const onNavigate = vi.fn()
    render(<DashboardPage initialPeriod="2026-11" onNavigate={onNavigate} />)

    const group = (await screen.findByRole('heading', { name: 'Sửa chữa chưa xong (2)' })).closest('.todo-group') as HTMLElement
    expect(within(group).getByText('P101: Vòi nước rỉ')).toBeInTheDocument()
    expect(within(group).getByText('Khu chung: Đèn cầu thang')).toBeInTheDocument()
    expect(within(group).queryByText(/Máy lạnh/)).not.toBeInTheDocument()
    // các việc là chữ thường; chỉ một nút mở trang Sửa chữa
    expect(within(group).getAllByRole('button')).toHaveLength(1)
    await userEvent.click(within(group).getByRole('button', { name: 'Xem tất cả sửa chữa' }))
    expect(onNavigate).toHaveBeenCalledWith('maintenance')
  })

  it('lists residents whose temporary residence needs renewing, with profile links and badges', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 8, 10, 0))
    const person = (tenantId: number, until: string | null, roomCode = 'P101'): ResidentResponse => ({
      tenantId,
      fullName: `NGƯỜI ${tenantId}`,
      phone: '0900',
      roomId: 1,
      roomCode,
      contractId: 1,
      role: 'HOLDER',
      moveInDate: '2026-01-01',
      temporaryResidenceUntil: until,
      vehicleCount: 0,
    })
    mockDashboard({
      ...sample,
      residents: [person(1, '2027-06-30'), person(2, null, 'P102'), person(3, '2026-12-01'), person(4, '2026-12-20')],
    })
    const openProfile = vi.fn()
    const onNavigate = vi.fn()
    render(
      <OpenProfileContext.Provider value={openProfile}>
        <DashboardPage initialPeriod="2026-11" onNavigate={onNavigate} />
      </OpenProfileContext.Provider>,
    )

    const heading = await screen.findByRole('heading', { name: 'Tạm trú cần gia hạn (3)' })
    const group = heading.closest('.todo-group') as HTMLElement
    const rows = within(group).getAllByRole('listitem').slice(0, 3)
    expect(rows.map((li) => li.textContent)).toEqual([
      'NGƯỜI 3 · P101 Hết hạn 01/12/2026',
      'NGƯỜI 4 · P101 Sắp hết, còn 12 ngày',
      'NGƯỜI 2 · P102 Chưa đăng ký',
    ])
    expect(within(group).queryByText('NGƯỜI 1')).not.toBeInTheDocument()

    await userEvent.click(within(group).getByRole('button', { name: 'NGƯỜI 3' }))
    expect(openProfile).toHaveBeenCalledWith(3)
    await userEvent.click(within(group).getByRole('button', { name: 'Xem người đang ở' }))
    expect(onNavigate).toHaveBeenCalledWith('residents')
  })

  it('shows at most 5 people needing residence action, then "và N người khác"; "Không có" when nobody', async () => {
    const person = (tenantId: number, until: string | null): ResidentResponse => ({
      tenantId,
      fullName: `NGƯỜI ${tenantId}`,
      phone: '0900',
      roomId: 1,
      roomCode: `P${100 + tenantId}`,
      contractId: tenantId,
      role: 'HOLDER',
      moveInDate: '2026-01-01',
      temporaryResidenceUntil: until,
      vehicleCount: 0,
    })
    mockDashboard({ ...sample, residents: [1, 2, 3, 4, 5, 6, 7].map((id) => person(id, null)) })
    const { unmount } = render(<DashboardPage initialPeriod="2026-11" />)

    const heading = await screen.findByRole('heading', { name: 'Tạm trú cần gia hạn (7)' })
    const group = heading.closest('.todo-group') as HTMLElement
    expect(within(group).getAllByText('Chưa đăng ký')).toHaveLength(5)
    expect(within(group).getByText('và 2 người khác')).toBeInTheDocument()
    unmount()

    mockDashboard({ ...sample, residents: [person(1, '2099-01-01')] })
    render(<DashboardPage initialPeriod="2026-11" />)
    const empty = (await screen.findByRole('heading', { name: 'Tạm trú cần gia hạn (0)' })).closest('.todo-group') as HTMLElement
    expect(within(empty).getByText('Không có')).toBeInTheDocument()
    expect(within(empty).queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows a residents load failure inside the residence to-do group too', async () => {
    const fetchMock = mockDashboard(sample)
    const routes = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      url === '/api/residents' ? jsonResponse({ message: 'Không tải được người đang ở' }, 500) : routes(url, init),
    )
    render(<DashboardPage initialPeriod="2026-11" />)

    const heading = await screen.findByRole('heading', { name: 'Tạm trú cần gia hạn (–)' })
    const group = heading.closest('.todo-group') as HTMLElement
    expect(await within(group).findByText('Không tải được người đang ở')).toHaveClass('text-danger')
  })

  it('shows a maintenance load failure only inside its to-do group', async () => {
    const fetchMock = mockDashboard(sample)
    const routes = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      url === '/api/maintenance' ? jsonResponse({ message: 'Không tải được phiếu sửa chữa' }, 500) : routes(url, init),
    )
    render(<DashboardPage initialPeriod="2026-11" />)

    // như ô Người đang ở: số thành "–", lời nhắn màu --danger, phần còn lại của trang vẫn hiện
    const heading = await screen.findByRole('heading', { name: 'Sửa chữa chưa xong (–)' })
    const group = heading.closest('.todo-group') as HTMLElement
    const message = await within(group).findByText('Không tải được phiếu sửa chữa')
    expect(message).toHaveClass('text-danger')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
