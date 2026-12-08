import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MaintenanceResponse } from '../api/types'
import { formatVnd } from '../lib/format'
import MaintenancePage from './MaintenancePage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody, typeDate } from './testUtils'

const rooms = [
  { id: 1, code: 'P101', monthlyRent: 3_000_000, note: null, occupied: true, hasDebt: false },
  { id: 2, code: 'P102', monthlyRent: 3_000_000, note: null, occupied: false, hasDebt: false },
]

function request(id: number, overrides: Partial<MaintenanceResponse> = {}): MaintenanceResponse {
  return {
    id,
    roomId: 1,
    roomCode: 'P101',
    title: 'Vòi nước rỉ',
    description: null,
    status: 'OPEN',
    reportedDate: '2026-12-01',
    resolvedDate: null,
    cost: null,
    expenseId: null,
    ...overrides,
  }
}

const tap = request(1)
const light = request(2, { roomId: null, roomCode: null, title: 'Đèn cầu thang', status: 'IN_PROGRESS' })
const aircon = request(3, {
  roomId: 2,
  roomCode: 'P102',
  title: 'Máy lạnh',
  status: 'DONE',
  resolvedDate: '2026-11-28',
  reportedDate: '2026-11-20',
  cost: 300_000,
  expenseId: 9,
})

function mockPage(list: () => MaintenanceResponse[], routes: Parameters<typeof mockApi>[0] = {}) {
  return mockApi({
    'GET /api/maintenance': () => jsonResponse(list()),
    'GET /api/rooms': () => jsonResponse(rooms),
    ...routes,
  })
}

describe('MaintenancePage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists requests with place, status badge, cost and a link to the expense month', async () => {
    mockPage(() => [tap, light, aircon])
    const onOpenRoom = vi.fn()
    const onOpenExpenses = vi.fn()
    render(<MaintenancePage onOpenRoom={onOpenRoom} onOpenExpenses={onOpenExpenses} />)

    const table = await screen.findByRole('table', { name: 'Phiếu sửa chữa' })
    const { labels, headers } = cellLabelsMatchHeaders(table)
    expect(labels).toEqual(headers)
    expect(screen.getByText('2 việc chưa xong / 3 phiếu')).toBeInTheDocument()

    const lightRow = screen.getByRole('row', { name: 'Sửa phiếu Đèn cầu thang' })
    expect(within(lightRow).getByText('Khu chung')).toBeInTheDocument()
    expect(within(lightRow).getByText('Đang sửa')).toBeInTheDocument()

    const airconRow = screen.getByRole('row', { name: 'Sửa phiếu Máy lạnh' })
    expect(within(airconRow).getByText('Đã xong')).toBeInTheDocument()
    expect(within(airconRow).getByText(/Xong 28\/11\/2026/)).toBeInTheDocument()
    expect(airconRow.textContent).toContain(formatVnd(300_000))

    await userEvent.click(within(airconRow).getByRole('button', { name: 'Xem khoản chi' }))
    expect(onOpenExpenses).toHaveBeenCalledWith('2026-11')
    await userEvent.click(within(airconRow).getByRole('button', { name: 'P102' }))
    expect(onOpenRoom).toHaveBeenCalledWith(2)
    // bấm link trong dòng không mở khung sửa
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('filters by status and searches without accents', async () => {
    mockPage(() => [tap, light, aircon])
    render(<MaintenancePage />)
    await screen.findByRole('table', { name: 'Phiếu sửa chữa' })

    await userEvent.selectOptions(screen.getByLabelText('Trạng thái'), 'Đã xong')
    expect(screen.getAllByRole('row', { name: /^Sửa phiếu/ })).toHaveLength(1)
    await userEvent.selectOptions(screen.getByLabelText('Trạng thái'), 'Chưa xong')
    expect(screen.getAllByRole('row', { name: /^Sửa phiếu/ })).toHaveLength(2)

    await userEvent.type(screen.getByLabelText('Tìm việc, phòng'), 'den cau')
    expect(screen.getAllByRole('row', { name: /^Sửa phiếu/ })).toHaveLength(1)
    await userEvent.type(screen.getByLabelText('Tìm việc, phòng'), 'zzz')
    expect(screen.getByText(/Không có phiếu nào khớp/)).toBeInTheDocument()
  })

  it('shows a guiding empty state', async () => {
    mockPage(() => [])
    render(<MaintenancePage />)

    expect(await screen.findByText(/Chưa có phiếu sửa chữa nào/)).toBeInTheDocument()
  })

  it('reports a new repair for a room and reloads', async () => {
    let saved = false
    const fetchMock = mockPage(() => (saved ? [tap] : []), {
      'POST /api/maintenance': () => {
        saved = true
        return jsonResponse(tap, 201)
      },
    })
    render(<MaintenancePage />)
    await screen.findByText(/Chưa có phiếu sửa chữa nào/)

    await userEvent.click(screen.getByRole('button', { name: 'Báo hỏng' }))
    const drawer = screen.getByRole('dialog', { name: 'Báo hỏng' })
    await userEvent.selectOptions(within(drawer).getByLabelText('Phòng'), 'P101')
    await userEvent.type(within(drawer).getByLabelText('Việc cần sửa'), '  Vòi nước rỉ ')
    await typeDate(userEvent, within(drawer).getByLabelText('Ngày báo'), '2026-12-01')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sentBody(fetchMock, 'POST', '/api/maintenance')).toEqual({
      roomId: 1,
      title: 'Vòi nước rỉ',
      description: null,
      reportedDate: '2026-12-01',
      status: 'OPEN',
    })
    expect(await screen.findByRole('row', { name: 'Sửa phiếu Vòi nước rỉ' })).toBeInTheDocument()
  })

  it('edits a request by clicking its row; common area sends roomId null', async () => {
    const fetchMock = mockPage(() => [tap], {
      'PUT /api/maintenance/1': () => jsonResponse({ ...tap, status: 'IN_PROGRESS' }),
    })
    render(<MaintenancePage />)

    await userEvent.click(await screen.findByRole('row', { name: 'Sửa phiếu Vòi nước rỉ' }))
    const drawer = screen.getByRole('dialog', { name: 'Sửa phiếu sửa chữa' })
    await userEvent.selectOptions(within(drawer).getByLabelText('Phòng'), 'Khu chung')
    await userEvent.selectOptions(within(drawer).getByLabelText('Trạng thái'), 'Đang sửa')
    await userEvent.type(within(drawer).getByLabelText('Mô tả'), 'Bồn rửa')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sentBody(fetchMock, 'PUT', '/api/maintenance/1')).toEqual({
      roomId: null,
      title: 'Vòi nước rỉ',
      description: 'Bồn rửa',
      reportedDate: '2026-12-01',
      status: 'IN_PROGRESS',
    })
  })

  it('shows the API error inside the drawer and keeps it open', async () => {
    mockPage(() => [tap], {
      'PUT /api/maintenance/1': () => jsonResponse({ message: 'Ngày báo không được sau ngày sửa xong' }, 400),
    })
    render(<MaintenancePage />)

    await userEvent.click(await screen.findByRole('row', { name: 'Sửa phiếu Vòi nước rỉ' }))
    const drawer = screen.getByRole('dialog', { name: 'Sửa phiếu sửa chữa' })
    await userEvent.click(within(drawer).getByRole('button', { name: 'Lưu' }))

    expect(await within(drawer).findByRole('alert')).toHaveTextContent('Ngày báo không được sau ngày sửa xong')
  })

  it('does not offer a status for a finished request', async () => {
    mockPage(() => [aircon])
    render(<MaintenancePage />)

    await userEvent.click(await screen.findByRole('row', { name: 'Sửa phiếu Máy lạnh' }))
    const drawer = screen.getByRole('dialog', { name: 'Sửa phiếu sửa chữa' })
    expect(within(drawer).queryByLabelText('Trạng thái')).not.toBeInTheDocument()
  })

  it('completes a request with a cost from the dialog', async () => {
    let done = false
    const fetchMock = mockPage(() => [done ? { ...tap, status: 'DONE', resolvedDate: '2026-12-05', cost: 150_000, expenseId: 4 } : tap], {
      'POST /api/maintenance/1/complete': () => {
        done = true
        return jsonResponse({ ...tap, status: 'DONE' })
      },
    })
    render(<MaintenancePage />)

    const row = await screen.findByRole('row', { name: 'Sửa phiếu Vòi nước rỉ' })
    await userEvent.click(within(row).getByRole('button', { name: 'Hoàn thành Vòi nước rỉ' }))
    const dialog = screen.getByRole('dialog', { name: 'Hoàn thành — Vòi nước rỉ' })
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày sửa xong'), '2026-12-05')
    await userEvent.type(within(dialog).getByLabelText('Chi phí (không bắt buộc)'), '150000')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hoàn thành' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sentBody(fetchMock, 'POST', '/api/maintenance/1/complete')).toEqual({
      resolvedDate: '2026-12-05',
      cost: 150_000,
    })
    expect(await screen.findByText('Đã xong', { selector: '.badge' })).toBeInTheDocument()
  })

  it('completes without a cost by sending cost null', async () => {
    const fetchMock = mockPage(() => [tap], {
      'POST /api/maintenance/1/complete': () => jsonResponse({ ...tap, status: 'DONE' }),
    })
    render(<MaintenancePage />)

    const row = await screen.findByRole('row', { name: 'Sửa phiếu Vòi nước rỉ' })
    await userEvent.click(within(row).getByRole('button', { name: 'Hoàn thành Vòi nước rỉ' }))
    const dialog = screen.getByRole('dialog', { name: 'Hoàn thành — Vòi nước rỉ' })
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày sửa xong'), '2026-12-05')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hoàn thành' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sentBody(fetchMock, 'POST', '/api/maintenance/1/complete')).toEqual({ resolvedDate: '2026-12-05', cost: null })
  })

  it('reopens a finished request after warning that its expense is removed', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const fetchMock = mockPage(() => [aircon], {
      'POST /api/maintenance/3/reopen': () => jsonResponse({ ...aircon, status: 'IN_PROGRESS' }),
    })
    render(<MaintenancePage />)

    const row = await screen.findByRole('row', { name: 'Sửa phiếu Máy lạnh' })
    await userEvent.click(within(row).getByRole('button', { name: 'Mở lại Máy lạnh' }))

    expect(confirmSpy.mock.calls[0][0]).toContain('sẽ bị xoá')
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url, init]) => url === '/api/maintenance/3/reopen' && init?.method === 'POST')).toBe(true),
    )
  })

  it('deletes a request after confirmation and keeps the page when cancelled', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    let deleted = false
    const fetchMock = mockPage(() => (deleted ? [] : [aircon]), {
      'DELETE /api/maintenance/3': () => {
        deleted = true
        return new Response(null, { status: 204 })
      },
    })
    render(<MaintenancePage />)

    const row = await screen.findByRole('row', { name: 'Sửa phiếu Máy lạnh' })
    await userEvent.click(within(row).getByRole('button', { name: 'Xoá phiếu Máy lạnh' }))
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)

    await userEvent.click(within(row).getByRole('button', { name: 'Xoá phiếu Máy lạnh' }))
    expect(confirmSpy.mock.calls[1][0]).toContain('vẫn được giữ')
    expect(await screen.findByText(/Chưa có phiếu sửa chữa nào/)).toBeInTheDocument()
  })

  it('shows a load error', async () => {
    mockApi({
      'GET /api/maintenance': () => jsonResponse({ message: 'Lỗi máy chủ' }, 500),
      'GET /api/rooms': () => jsonResponse(rooms),
    })
    render(<MaintenancePage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Lỗi máy chủ')
  })
})
