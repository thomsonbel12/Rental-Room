import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ContractsPage from './ContractsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody, typeDate } from './testUtils'

const rooms = [{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]
const tenants = [{ id: 7, fullName: 'An', phone: '0900000000', idNumber: null }]
const activeContract = {
  id: 5,
  roomId: 1,
  roomCode: 'P101',
  tenantId: 7,
  tenantName: 'An',
  startDate: '2026-01-01',
  endDate: null,
  monthlyRent: 2500000,
  deposit: 5000000,
  startElectricity: 100,
  startWater: 20,
  status: 'ACTIVE',
  expectedEndDate: null,
  occupants: [],
  members: [],
  undoableChange: null,
  depositRefundedToId: null,
  depositRefundedToName: null,
  depositRefundedDate: null,
}

// Các ô số bắt buộc của form tạo hợp đồng (tiền phòng tự điền khi chọn phòng)
async function fillRequiredNumbers() {
  for (const label of ['Tiền cọc', 'Chỉ số điện lúc nhận phòng', 'Chỉ số nước lúc nhận phòng']) {
    await userEvent.type(screen.getByLabelText(label), '0')
  }
}

describe('ContractsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('numeric column headers are right-aligned like their cells', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)
    await screen.findByRole('table')
    for (const name of ['Tiền phòng', 'Tiền cọc']) {
      expect(screen.getByRole('columnheader', { name })).toHaveClass('num')
    }
  })

  it('sends the chosen co-occupants, offering only people not living elsewhere', async () => {
    const people = [
      ...tenants,
      { id: 8, fullName: 'Bình', phone: '0900000001', idNumber: null },
      { id: 9, fullName: 'Chi', phone: '0900000002', idNumber: null },
    ]
    const fetchMock = mockApi({
      // An đang đứng tên hợp đồng P101 còn hiệu lực
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse([...rooms, { id: 2, code: 'P102', monthlyRent: 2000000, note: null }]),
      'GET /api/tenants': () => jsonResponse(people),
      'POST /api/contracts': () => jsonResponse(activeContract, 201),
    })
    render(<ContractsPage />)
    await screen.findByRole('option', { name: 'P102' })
    await userEvent.selectOptions(screen.getByLabelText('Phòng'), 'P102')
    await userEvent.selectOptions(screen.getByLabelText('Người thuê'), 'Bình')
    await fillRequiredNumbers()

    const group = screen.getByRole('group', { name: 'Người ở cùng' })
    expect(within(group).getAllByRole('checkbox').map((c) => c.closest('label')?.textContent)).toEqual(['Chi'])
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Chi' }))
    await userEvent.click(screen.getByRole('button', { name: 'Tạo hợp đồng' }))

    await waitFor(() => expect(sentBody(fetchMock, 'POST', '/api/contracts')).toMatchObject({ tenantId: 8, occupantIds: [9] }))
    expect(within(group).getByRole('checkbox', { name: 'Chi' })).not.toBeChecked()
  })

  it('drops a co-occupant who becomes the named tenant', async () => {
    const people = [
      { id: 8, fullName: 'Bình', phone: '0900000001', idNumber: null },
      { id: 9, fullName: 'Chi', phone: '0900000002', idNumber: null },
    ]
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(people),
      'POST /api/contracts': () => jsonResponse(activeContract, 201),
    })
    render(<ContractsPage />)
    await screen.findByRole('option', { name: 'P101' })
    await userEvent.selectOptions(screen.getByLabelText('Phòng'), 'P101')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chi' }))
    await userEvent.selectOptions(screen.getByLabelText('Người thuê'), 'Chi')
    await fillRequiredNumbers()
    await userEvent.click(screen.getByRole('button', { name: 'Tạo hợp đồng' }))

    await waitFor(() => expect(sentBody(fetchMock, 'POST', '/api/contracts')).toMatchObject({ tenantId: 9, occupantIds: [] }))
  })

  it('shows co-occupants in the table', async () => {
    mockApi({
      'GET /api/contracts': () =>
        jsonResponse([{ ...activeContract, occupants: [{ id: 8, fullName: 'Bình' }, { id: 9, fullName: 'Chi' }] }]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)

    expect(await screen.findByRole('columnheader', { name: 'Người ở cùng' })).toBeInTheDocument()
    expect(screen.getByText('Bình, Chi')).toBeInTheDocument()
  })

  it('shows an empty state when there are no contracts', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)

    expect(await screen.findByText('Chưa có hợp đồng nào.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('sends the expected end date, or null when it is left empty', async () => {
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'POST /api/contracts': () => jsonResponse(activeContract, 201),
    })
    render(<ContractsPage />)
    await screen.findByRole('option', { name: 'P101' })
    await userEvent.selectOptions(screen.getByLabelText('Phòng'), 'P101')
    await userEvent.selectOptions(screen.getByLabelText('Người thuê'), 'An')
    await fillRequiredNumbers()

    await userEvent.click(screen.getByRole('button', { name: 'Tạo hợp đồng' }))
    await waitFor(() =>
      expect(sentBody(fetchMock, 'POST', '/api/contracts')).toMatchObject({ expectedEndDate: null }),
    )

    fetchMock.mockClear()
    await userEvent.selectOptions(screen.getByLabelText('Phòng'), 'P101')
    await userEvent.selectOptions(screen.getByLabelText('Người thuê'), 'An')
    await fillRequiredNumbers()
    await typeDate(userEvent, screen.getAllByPlaceholderText('dd/mm/yyyy')[1], '2027-11-30')
    await userEvent.click(screen.getByRole('button', { name: 'Tạo hợp đồng' }))
    await waitFor(() =>
      expect(sentBody(fetchMock, 'POST', '/api/contracts')).toMatchObject({ expectedEndDate: '2027-11-30' }),
    )
  })

  it('shows the expected end date column', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([{ ...activeContract, expectedEndDate: '2027-11-30' }]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)

    expect(await screen.findByRole('columnheader', { name: 'Hết hạn dự kiến' })).toBeInTheDocument()
    expect(screen.getByText('30/11/2027')).toBeInTheDocument()
  })

  it('has start electricity/water inputs and prefills rent from the chosen room', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)
    await screen.findByRole('option', { name: 'P101' })

    expect(screen.getByLabelText('Chỉ số điện lúc nhận phòng')).toBeInTheDocument()
    expect(screen.getByLabelText('Chỉ số nước lúc nhận phòng')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Phòng'), 'P101')

    expect(screen.getByLabelText('Tiền phòng')).toHaveValue('2.500.000')
  })

  it('gives every cell a data-label equal to its column header', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)

    const { labels, headers } = cellLabelsMatchHeaders(await screen.findByRole('table'))
    expect(labels).toEqual(headers)
  })

  it('shows a success badge for active contracts', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)

    expect(await screen.findByText('Đang hiệu lực', { selector: 'span' })).toHaveClass(
      'badge',
      'badge-success',
    )
  })

  it('calls the end endpoint with the chosen date', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const endedContract = { ...activeContract, endDate: '2026-12-05', status: 'ENDED' }
    let ended = false
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([ended ? endedContract : activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'POST /api/contracts/5/end': () => {
        ended = true
        return jsonResponse(endedContract)
      },
    })
    render(<ContractsPage />)
    const dateInput = await screen.findByLabelText('Ngày kết thúc hợp đồng P101')

    await typeDate(userEvent, dateInput, '2026-12-05')
    await userEvent.click(screen.getByRole('button', { name: 'Kết thúc' }))

    await waitFor(() =>
      expect(sentBody(fetchMock, 'POST', '/api/contracts/5/end')).toEqual({
        endDate: '2026-12-05',
      }),
    )
    expect(await screen.findByText('Đã kết thúc', { selector: '.badge-muted' })).toBeInTheDocument()
  })

  it('asks for confirmation before ending and sends nothing when cancelled', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)
    const dateInput = await screen.findByLabelText('Ngày kết thúc hợp đồng P101')
    await typeDate(userEvent, dateInput, '2026-12-05')

    await userEvent.click(screen.getByRole('button', { name: 'Kết thúc' }))

    expect(confirmSpy).toHaveBeenCalledWith('Kết thúc hợp đồng phòng P101 ngày 05/12/2026?')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('limits the end date to today and shows contract dates as dd/MM/yyyy', async () => {
    mockApi({
      'GET /api/contracts': () =>
        jsonResponse([activeContract, { ...activeContract, id: 6, status: 'ENDED', endDate: '2026-03-31' }]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    render(<ContractsPage />)
    const dateInput = await screen.findByLabelText('Ngày kết thúc hợp đồng P101')

    // ngày kết thúc trong tương lai bị chặn (max = hôm nay)
    await typeDate(userEvent, dateInput, '2999-01-01')
    await userEvent.tab()
    expect(screen.getByText(/Ngày không được sau/)).toBeInTheDocument()
    expect(screen.getAllByText('01/01/2026')).toHaveLength(2)
    expect(screen.getByText('31/03/2026')).toBeInTheDocument()
  })
})

describe('ContractsPage date inputs', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses Vietnamese date inputs', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    const { container } = render(<ContractsPage />)
    await screen.findByLabelText('Ngày kết thúc hợp đồng P101')
    expect(container.querySelector('input[type="date"], input[type="month"]')).toBeNull()

    const startInput = screen.getAllByPlaceholderText('dd/mm/yyyy')[0]
    await typeDate(userEvent, startInput, '2026-12-01')
    expect(startInput).toHaveValue('01/12/2026')
  })
})

describe('ContractsPage room links', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens the room detail when the room code is clicked', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
    })
    const onOpenRoom = vi.fn()
    render(<ContractsPage onOpenRoom={onOpenRoom} />)

    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))

    expect(onOpenRoom).toHaveBeenCalledWith(1)
  })
})
