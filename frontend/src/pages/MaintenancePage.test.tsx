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

  it('opens the edit drawer of the request chosen in the global search', async () => {
    mockPage(() => [tap, light, aircon])
    render(<MaintenancePage initialOpenId={2} />)

    const drawer = await screen.findByRole('dialog', { name: 'Sửa phiếu sửa chữa' })
    expect(within(drawer).getByDisplayValue('Đèn cầu thang')).toBeInTheDocument()
  })

  it('just shows the list when the chosen request no longer exists', async () => {
    mockPage(() => [tap])
    render(<MaintenancePage initialOpenId={99} />)

    await screen.findByRole('table', { name: 'Phiếu sửa chữa' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('does not auto-open a request that is already done', async () => {
    mockPage(() => [tap, aircon])
    render(<MaintenancePage initialOpenId={aircon.id} />)

    await screen.findByRole('table', { name: 'Phiếu sửa chữa' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps a form the user opened before the list arrived', async () => {
    let release: () => void = () => {}
    mockApi({
      'GET /api/maintenance': () =>
        new Promise((resolve) => {
          release = () => resolve(jsonResponse([tap, light]))
        }),
      'GET /api/rooms': () => jsonResponse(rooms),
    })
    render(<MaintenancePage initialOpenId={light.id} />)

    await userEvent.click(screen.getByRole('button', { name: 'Báo hỏng' }))
    const drawer = screen.getByRole('dialog')
    expect(within(drawer).queryByDisplayValue('Đèn cầu thang')).not.toBeInTheDocument()
    release()

    await screen.findByRole('table', { name: 'Phiếu sửa chữa' })
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(within(screen.getByRole('dialog')).queryByDisplayValue('Đèn cầu thang')).not.toBeInTheDocument()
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

  it('does not count a cost whose expense was deleted by hand and marks that row', async () => {
    const orphan = request(4, {
      title: 'Cửa sổ',
      status: 'DONE',
      resolvedDate: '2026-12-03',
      cost: 99_000,
      expenseId: null,
    })
    mockPage(() => [aircon, orphan])
    render(<MaintenancePage onOpenExpenses={vi.fn()} />)

    await screen.findByRole('table', { name: 'Phiếu sửa chữa' })
    expect(screen.getByText(/Đã chi sửa chữa/).textContent).toBe(`Đã chi sửa chữa ${formatVnd(300_000)}`)
    const row = screen.getByRole('row', { name: 'Sửa phiếu Cửa sổ' })
    expect(within(row).getByText('khoản chi đã xoá')).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Xem khoản chi' })).not.toBeInTheDocument()
  })

  it('reloads the list when completing fails (e.g. already completed elsewhere)', async () => {
    let completedElsewhere = false
    const fetchMock = mockPage(() => [completedElsewhere ? { ...tap, status: 'DONE', resolvedDate: '2026-12-05' } : tap], {
      'POST /api/maintenance/1/complete': () => {
        completedElsewhere = true
        return jsonResponse({ message: 'Phiếu này đã hoàn thành' }, 409)
      },
    })
    render(<MaintenancePage />)

    const row = await screen.findByRole('row', { name: 'Sửa phiếu Vòi nước rỉ' })
    await userEvent.click(within(row).getByRole('button', { name: 'Hoàn thành Vòi nước rỉ' }))
    const dialog = screen.getByRole('dialog', { name: 'Hoàn thành — Vòi nước rỉ' })
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày sửa xong'), '2026-12-05')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hoàn thành' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Phiếu này đã hoàn thành')
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => url === '/api/maintenance')).toHaveLength(2),
    )
    expect(await screen.findByText('Đã xong', { selector: '.badge' })).toBeInTheDocument()
  })

  it('reloads the list when reopening fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const fetchMock = mockPage(() => [aircon], {
      'POST /api/maintenance/3/reopen': () => jsonResponse({ message: 'Phiếu này chưa hoàn thành' }, 409),
    })
    render(<MaintenancePage />)

    const row = await screen.findByRole('row', { name: 'Sửa phiếu Máy lạnh' })
    await userEvent.click(within(row).getByRole('button', { name: 'Mở lại Máy lạnh' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Phiếu này chưa hoàn thành')
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => url === '/api/maintenance')).toHaveLength(2),
    )
  })

  it('still lists requests when rooms fail to load', async () => {
    mockApi({
      'GET /api/maintenance': () => jsonResponse([tap]),
      'GET /api/rooms': () => jsonResponse({ message: 'Không tải được phòng' }, 500),
    })
    render(<MaintenancePage />)

    expect(await screen.findByRole('row', { name: 'Sửa phiếu Vòi nước rỉ' })).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được phòng')
  })

  it('does not accept a reported date in the future', async () => {
    mockPage(() => [])
    render(<MaintenancePage />)
    await screen.findByText(/Chưa có phiếu sửa chữa nào/)

    await userEvent.click(screen.getByRole('button', { name: 'Báo hỏng' }))
    const drawer = screen.getByRole('dialog', { name: 'Báo hỏng' })
    const tomorrow = new Date(Date.now() + 86_400_000)
    const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`
    await typeDate(userEvent, within(drawer).getByLabelText('Ngày báo'), iso)
    await userEvent.tab()

    expect(within(drawer).getByText(/^Ngày không được sau/)).toBeInTheDocument()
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
