import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatVnd as rawFormatVnd } from '../lib/format'
import RoomDetailPage from './RoomDetailPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, pickMonth, sentBody, typeDate } from './testUtils'

// Testing Library chuẩn hoá khoảng trắng (kể cả nbsp) trong text của DOM
const formatVnd = (n: number) => rawFormatVnd(n).replace(/\s/g, ' ')

const NOV = '2026-11'
const room = { id: 1, code: 'P101', monthlyRent: 2_000_000, note: null }
const otherRoom = { id: 2, code: 'P102', monthlyRent: 1_800_000, note: null }
const activeContract = {
  id: 3,
  roomId: 1,
  roomCode: 'P101',
  tenantId: 4,
  tenantName: 'Nguyễn Văn A',
  startDate: '2026-10-01',
  endDate: null,
  monthlyRent: 2_500_000,
  deposit: 2_000_000,
  startElectricity: 50,
  startWater: 5,
  status: 'ACTIVE',
  expectedEndDate: null,
  occupants: [],
  members: [],
  undoableChange: null,
  depositRefundedToId: null,
  depositRefundedToName: null,
  depositRefundedDate: null,
  earliestEndDate: null,
}
const catalog = [
  { id: 1, name: 'Máy lạnh' },
  { id: 2, name: 'Giường' },
]
const airCon = { amenityId: 1, name: 'Máy lạnh', quantity: 1, condition: 'GOOD', note: null }
const settings = { electricityPrice: 3500, waterPrice: 15000, fixedFees: [{ name: 'Rác', amount: 20000 }] }

function readingRow(overrides = {}) {
  return {
    roomId: 1,
    roomCode: 'P101',
    tenantName: 'Nguyễn Văn A',
    previousElectricity: 100,
    previousWater: 10,
    electricity: null,
    water: null,
    locked: false,
    readingId: null,
    photoCount: 0,
    ...overrides,
  }
}

function summary(id: number, period: string, status = 'UNPAID', total = 2_770_000) {
  return { id, roomId: 1, roomCode: 'P101', tenantName: 'Nguyễn Văn A', period, total, status }
}

// Mọi API trang phòng cần; từng test ghi đè route mình quan tâm
function mockRoomApi(routes: Record<string, (url: string, init: RequestInit) => Response | Promise<Response>> = {}) {
  return mockApi({
    'GET /api/rooms': () => jsonResponse([room, otherRoom]),
    'GET /api/contracts': () => jsonResponse([activeContract]),
    'GET /api/settings/billing': () => jsonResponse(settings),
    [`GET /api/readings?period=${NOV}`]: () =>
      jsonResponse([readingRow(), readingRow({ roomId: 2, roomCode: 'P102', previousElectricity: 7 })]),
    'GET /api/invoices/room/1': () => jsonResponse([]),
    'GET /api/rooms/1/fees': () => jsonResponse([]),
    'GET /api/amenities': () => jsonResponse(catalog),
    'GET /api/rooms/1/amenities': () => jsonResponse([airCon]),
    'GET /api/tenants': () => jsonResponse([]),
    'GET /api/contracts/living': () => jsonResponse([]),
    [`GET /api/rooms/1/vehicle-fees?period=${NOV}`]: () => jsonResponse([]),
    'GET /api/maintenance?roomId=1': () => jsonResponse([]),
    ...routes,
  })
}

function renderPage() {
  return render(<RoomDetailPage roomId={1} initialPeriod={NOV} onBack={vi.fn()} onOpenSettings={vi.fn()} />)
}

async function typeReadings(electricity: string, water: string) {
  await userEvent.type(await screen.findByLabelText('Chỉ số điện mới'), electricity)
  await userEvent.type(screen.getByLabelText('Chỉ số nước mới'), water)
}

describe('RoomDetailPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows the active tenant and contract info', async () => {
    mockRoomApi()
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Phòng P101' })).toBeInTheDocument()
    expect(screen.getByText('Đang thuê')).toBeInTheDocument()
    expect(screen.getAllByText('Nguyễn Văn A').length).toBeGreaterThan(0)
    expect(screen.getByText('01/10/2026')).toBeInTheDocument()
  })

  it('shows the members card for the active contract', async () => {
    const members = [
      { id: 20, tenantId: 4, fullName: 'Nguyễn Văn A', role: 'HOLDER', moveInDate: '2026-10-01', moveOutDate: null },
      { id: 21, tenantId: 8, fullName: 'TRẦN THỊ B', role: 'OCCUPANT', moveInDate: '2026-10-05', moveOutDate: null },
    ]
    mockRoomApi({
      'GET /api/contracts': () =>
        jsonResponse([{ ...activeContract, occupants: [{ id: 8, fullName: 'TRẦN THỊ B' }], members }]),
    })
    renderPage()

    const table = await screen.findByRole('table', { name: 'Người ở' })
    expect(within(table).getByText('TRẦN THỊ B')).toBeInTheDocument()
    expect(within(table).getByText('Ở cùng')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thêm người ở' })).toBeInTheDocument()
    // Dòng "Người ở cùng" cũ trong thông tin phòng đã thay bằng thẻ
    expect(screen.queryByText('Người ở cùng')).toBeNull()
  })

  it('shows a vacant room', async () => {
    mockRoomApi({
      'GET /api/contracts': () => jsonResponse([]),
      [`GET /api/readings?period=${NOV}`]: () => jsonResponse([]),
    })
    renderPage()

    expect(await screen.findByText('Trống')).toBeInTheDocument()
    expect(screen.getByText('Phòng đang trống. Tạo hợp đồng ở trang Hợp đồng.')).toBeInTheDocument()
  })

  it('flags a room that still owes money', async () => {
    mockRoomApi({ 'GET /api/rooms': () => jsonResponse([{ ...room, occupied: true, hasDebt: true }, otherRoom]) })
    renderPage()

    expect(await screen.findByText('Còn nợ')).toBeInTheDocument()
  })

  it('does not flag a room without debt', async () => {
    mockRoomApi({ 'GET /api/rooms': () => jsonResponse([{ ...room, occupied: true, hasDebt: false }, otherRoom]) })
    renderPage()

    await screen.findByRole('heading', { name: 'Phòng P101' })
    expect(screen.queryByText('Còn nợ')).not.toBeInTheDocument()
  })

  it('hides the monthly steps when the room has no contract that month', async () => {
    mockRoomApi({ [`GET /api/readings?period=${NOV}`]: () => jsonResponse([readingRow({ roomId: 2 })]) })
    renderPage()

    expect(
      await screen.findByText('Tháng này phòng không có hợp đồng, không cần nhập chỉ số'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lập hoá đơn' })).not.toBeInTheDocument()
  })

  it('saves readings for this room', async () => {
    const fetchMock = mockRoomApi({
      [`PUT /api/readings/1/${NOV}`]: () =>
        jsonResponse({ row: readingRow({ electricity: 150, water: 15 }), warnings: [] }),
    })
    renderPage()

    await typeReadings('150', '15')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu chỉ số' }))

    expect(await screen.findByText('Đã lưu chỉ số')).toBeInTheDocument()
    expect(sentBody(fetchMock, 'PUT', `/api/readings/1/${NOV}`)).toEqual({ electricity: 150, water: 15 })
  })

  it('rejects decimal readings without calling the API', async () => {
    const fetchMock = mockRoomApi()
    renderPage()

    await typeReadings('150.5', '15')

    expect(screen.getByText('Chỉ số phải là số nguyên không âm')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Lưu chỉ số' }))
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('shows the estimate from the typed readings', async () => {
    mockRoomApi()
    renderPage()

    await typeReadings('150', '15')

    const estimate = screen.getByRole('table', { name: 'Tạm tính' })
    expect(within(estimate).getByText(formatVnd(175000))).toBeInTheDocument()
    expect(within(estimate).getByText(formatVnd(75000))).toBeInTheDocument()
    expect(within(estimate).getByText('Rác')).toBeInTheDocument()
    // tiền phòng lấy theo hợp đồng (2.500.000), không theo giá phòng (2.000.000)
    expect(within(estimate).getByText(formatVnd(2_500_000))).toBeInTheDocument()
    expect(within(estimate).getByText(formatVnd(2_770_000))).toBeInTheDocument()
  })

  it('adds the room fees to the estimate', async () => {
    mockRoomApi({ 'GET /api/rooms/1/fees': () => jsonResponse([{ name: 'Máy lạnh', amount: 200_000 }]) })
    renderPage()

    await typeReadings('150', '15')

    const estimate = screen.getByRole('table', { name: 'Tạm tính' })
    expect(within(estimate).getByText('Máy lạnh')).toBeInTheDocument()
    expect(within(estimate).getByText(formatVnd(2_970_000))).toBeInTheDocument()
  })

  it('estimate includes vehicle fees', async () => {
    mockRoomApi({
      'GET /api/rooms/1/fees': () => jsonResponse([{ name: 'Máy lạnh', amount: 200_000 }]),
      [`GET /api/rooms/1/vehicle-fees?period=${NOV}`]: () =>
        jsonResponse([
          { name: 'Gửi xe máy 59X1-123.45', amount: 100_000 },
          { name: 'Gửi xe đạp', amount: 30_000 },
          { name: 'Gửi xe đạp', amount: 30_000 },
        ]),
    })
    renderPage()

    await typeReadings('150', '15')

    const estimate = screen.getByRole('table', { name: 'Tạm tính' })
    const feeNames = within(estimate)
      .getAllByRole('row')
      .map((row) => row.querySelector('td')?.textContent)
      .filter((name) => name === 'Rác' || name === 'Máy lạnh' || name?.startsWith('Gửi'))
    // phí chung → phí riêng phòng → phí xe (cùng thứ tự với hoá đơn); hai xe đạp là hai dòng
    expect(feeNames).toEqual(['Rác', 'Máy lạnh', 'Gửi xe máy 59X1-123.45', 'Gửi xe đạp', 'Gửi xe đạp'])
    // 2.970.000 + 100.000 + 30.000 × 2
    expect(within(estimate).getByText(formatVnd(3_130_000))).toBeInTheDocument()
  })

  it('loads the vehicle fees of the month being viewed', async () => {
    mockRoomApi({
      [`GET /api/rooms/1/vehicle-fees?period=${NOV}`]: () => jsonResponse([{ name: 'Gửi xe máy', amount: 100_000 }]),
      'GET /api/rooms/1/vehicle-fees?period=2026-10': () => jsonResponse([]),
      'GET /api/readings?period=2026-10': () => jsonResponse([readingRow()]),
    })
    renderPage()
    await screen.findByLabelText('Chỉ số điện mới')

    await pickMonth(userEvent, screen.getByLabelText('Tháng'), '2026-10')
    await screen.findByRole('heading', { name: 'Tháng 10/2026' })
    await typeReadings('150', '15')

    const estimate = screen.getByRole('table', { name: 'Tạm tính' })
    expect(within(estimate).queryByText('Gửi xe máy')).toBeNull()
    expect(within(estimate).getByText(formatVnd(2_770_000))).toBeInTheDocument()
  })

  it('refreshes the vehicle fees after the members change', async () => {
    const newcomer = {
      id: 7,
      fullName: 'PHẠM VĂN D',
      phone: '0907',
      idNumber: null,
      hometown: null,
      temporaryResidenceUntil: null,
      vehicleCount: 1,
    }
    let memberAdded = false
    const withNewcomer = {
      ...activeContract,
      members: [
        { id: 30, tenantId: 7, fullName: 'PHẠM VĂN D', role: 'OCCUPANT', moveInDate: '2026-11-01', moveOutDate: null },
      ],
    }
    mockRoomApi({
      'GET /api/tenants': () => jsonResponse([newcomer]),
      [`GET /api/rooms/1/vehicle-fees?period=${NOV}`]: () =>
        jsonResponse(memberAdded ? [{ name: 'Gửi xe máy 59X1-123.45', amount: 100_000 }] : []),
      'POST /api/contracts/3/members': () => {
        memberAdded = true
        return jsonResponse(withNewcomer)
      },
    })
    renderPage()
    await typeReadings('150', '15')
    expect(within(screen.getByRole('table', { name: 'Tạm tính' })).queryByText(/Gửi xe/)).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Thêm người ở' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm người ở' })
    await userEvent.click(within(dialog).getByLabelText(/PHẠM VĂN D/))
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày vào'), '2026-11-01')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    // người mới có xe: tạm tính phải cộng phí xe giống hoá đơn sẽ lập
    const estimate = screen.getByRole('table', { name: 'Tạm tính' })
    expect(await within(estimate).findByText('Gửi xe máy 59X1-123.45')).toBeInTheDocument()
    expect(within(estimate).getByText(formatVnd(2_870_000))).toBeInTheDocument()
  })

  it('ignores vehicle fees of a month that is no longer viewed', async () => {
    let finishNovFees: (r: Response) => void = () => {}
    mockRoomApi({
      [`GET /api/rooms/1/vehicle-fees?period=${NOV}`]: () =>
        new Promise<Response>((resolve) => (finishNovFees = resolve)),
      'GET /api/rooms/1/vehicle-fees?period=2026-10': () => jsonResponse([]),
      'GET /api/readings?period=2026-10': () => jsonResponse([readingRow()]),
    })
    renderPage()
    await screen.findByRole('heading', { name: 'Tháng 11/2026' })

    await pickMonth(userEvent, screen.getByLabelText('Tháng'), '2026-10')
    await typeReadings('150', '15')
    finishNovFees(jsonResponse([{ name: 'Gửi xe máy', amount: 100_000 }]))

    // phí xe tháng 11 về muộn không được lẫn vào tạm tính tháng 10
    await waitFor(() =>
      expect(within(screen.getByRole('table', { name: 'Tạm tính' })).getByText(formatVnd(2_770_000))).toBeInTheDocument(),
    )
    expect(screen.queryByText('Gửi xe máy')).toBeNull()
  })

  it('clears a vehicle-fee error when another month is opened', async () => {
    mockRoomApi({
      [`GET /api/rooms/1/vehicle-fees?period=${NOV}`]: () => jsonResponse({ message: 'Lỗi tải phí xe' }, 500),
      'GET /api/rooms/1/vehicle-fees?period=2026-10': () => jsonResponse([]),
      'GET /api/readings?period=2026-10': () => jsonResponse([readingRow()]),
    })
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Lỗi tải phí xe')

    await pickMonth(userEvent, screen.getByLabelText('Tháng'), '2026-10')

    expect(await screen.findByLabelText('Chỉ số điện mới')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('saves the room fees', async () => {
    const fetchMock = mockRoomApi({
      'PUT /api/rooms/1/fees': () => jsonResponse([{ name: 'Máy lạnh', amount: 200_000 }]),
    })
    renderPage()

    const card = await screen.findByRole('form', { name: 'Phí riêng của phòng' })
    expect(within(card).getByText('Chưa có phí riêng. Phí riêng được cộng thêm vào phí chung ở Cài đặt.')).toBeInTheDocument()
    await userEvent.click(within(card).getByRole('button', { name: 'Thêm phí' }))
    await userEvent.type(within(card).getByLabelText('Tên phí'), 'Máy lạnh')
    const amount = within(card).getByLabelText('Số tiền')
    await userEvent.clear(amount)
    await userEvent.type(amount, '200000')
    await userEvent.click(within(card).getByRole('button', { name: 'Lưu phí riêng' }))

    expect(await within(card).findByText('Đã lưu phí riêng')).toBeInTheDocument()
    expect(sentBody(fetchMock, 'PUT', '/api/rooms/1/fees')).toEqual({ fees: [{ name: 'Máy lạnh', amount: 200_000 }] })
  })

  it('saves the room furniture', async () => {
    const fetchMock = mockRoomApi({ 'PUT /api/rooms/1/amenities': () => jsonResponse([]) })
    renderPage()

    const card = await screen.findByRole('form', { name: 'Nội thất của phòng' })
    expect(within(card).getByLabelText('Nội thất')).toHaveValue('1')
    await userEvent.click(within(card).getByRole('button', { name: 'Thêm nội thất' }))
    // dòng mới tự chọn món chưa có trong phòng
    expect(within(card).getAllByLabelText('Nội thất')[1]).toHaveValue('2')
    const quantity = within(card).getAllByLabelText('Số lượng')[1]
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '2')
    await userEvent.selectOptions(within(card).getAllByLabelText('Tình trạng')[1], 'Hỏng')
    await userEvent.type(within(card).getAllByLabelText('Ghi chú')[1], 'Gãy chân')
    await userEvent.click(within(card).getByRole('button', { name: 'Lưu nội thất' }))

    expect(await within(card).findByText('Đã lưu nội thất')).toBeInTheDocument()
    expect(sentBody(fetchMock, 'PUT', '/api/rooms/1/amenities')).toEqual({
      items: [
        { amenityId: 1, quantity: 1, condition: 'GOOD', note: null },
        { amenityId: 2, quantity: 2, condition: 'BROKEN', note: 'Gãy chân' },
      ],
    })
  })

  it('blocks saving furniture with an invalid quantity', async () => {
    mockRoomApi()
    renderPage()

    const card = await screen.findByRole('form', { name: 'Nội thất của phòng' })
    const quantity = within(card).getByLabelText('Số lượng')
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '0')

    expect(within(card).getByText('Số lượng phải từ 1 đến 99')).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Lưu nội thất' })).toBeDisabled()
  })

  it('points to Settings when the furniture catalog is empty', async () => {
    mockRoomApi({
      'GET /api/amenities': () => jsonResponse([]),
      'GET /api/rooms/1/amenities': () => jsonResponse([]),
    })
    const onOpenSettings = vi.fn()
    render(<RoomDetailPage roomId={1} initialPeriod={NOV} onBack={vi.fn()} onOpenSettings={onOpenSettings} />)

    const card = await screen.findByRole('form', { name: 'Nội thất của phòng' })
    expect(within(card).getByRole('button', { name: 'Thêm nội thất' })).toBeDisabled()
    await userEvent.click(within(card).getByRole('button', { name: 'Thêm danh mục ở Cài đặt' }))
    expect(onOpenSettings).toHaveBeenCalled()
  })

  it('explains a reading lower than the previous one', async () => {
    mockRoomApi()
    renderPage()

    await typeReadings('90', '15')

    expect(screen.getByText('Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ')).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Tạm tính' })).not.toBeInTheDocument()
  })

  it('ignores a save that finishes after the month changed', async () => {
    let finishSave: (r: Response) => void = () => {}
    mockRoomApi({
      [`PUT /api/readings/1/${NOV}`]: () => new Promise<Response>((resolve) => (finishSave = resolve)),
      'GET /api/rooms/1/vehicle-fees?period=2026-10': () => jsonResponse([]),
      'GET /api/readings?period=2026-10': () =>
        jsonResponse([readingRow({ previousElectricity: 80, previousWater: 8 })]),
    })
    renderPage()

    await typeReadings('150', '15')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu chỉ số' }))
    await pickMonth(userEvent, screen.getByLabelText('Tháng'), '2026-10')
    expect(await screen.findByText('Chỉ số cũ: điện 80, nước 8')).toBeInTheDocument()

    finishSave(jsonResponse({ row: readingRow({ electricity: 150, water: 15 }), warnings: [] }))

    // kết quả lưu của tháng 11 không được đè lên màn hình tháng 10
    await waitFor(() => expect(screen.getByText('Chỉ số cũ: điện 80, nước 8')).toBeInTheDocument())
    expect(screen.queryByText('Chỉ số cũ: điện 100, nước 10')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Chỉ số điện mới')).toHaveValue(null)
  })

  it('locks inputs when the month already has an invoice', async () => {
    mockRoomApi({
      [`GET /api/readings?period=${NOV}`]: () =>
        jsonResponse([readingRow({ electricity: 150, water: 15, locked: true })]),
    })
    renderPage()

    expect(await screen.findByLabelText('Chỉ số điện mới')).toBeDisabled()
    expect(screen.getByLabelText('Chỉ số nước mới')).toBeDisabled()
    expect(screen.getByText('Đã có hoá đơn tháng này, không sửa được chỉ số')).toBeInTheDocument()
  })

  it('generates the invoice for this room only and shows why it was skipped', async () => {
    let historyCalls = 0
    const fetchMock = mockRoomApi({
      [`GET /api/readings?period=${NOV}`]: () => jsonResponse([readingRow({ electricity: 150, water: 15 })]),
      'GET /api/invoices/room/1': () => {
        historyCalls += 1
        return jsonResponse([])
      },
      'POST /api/invoices/generate': () =>
        jsonResponse({ created: [], skipped: [{ roomCode: 'P101', reason: 'Đã có hoá đơn' }] }),
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Lập hoá đơn' }))

    expect(await screen.findByText('Đã có hoá đơn')).toBeInTheDocument()
    expect(sentBody(fetchMock, 'POST', '/api/invoices/generate')).toEqual({ period: NOV, roomId: 1 })
    await waitFor(() => expect(historyCalls).toBe(2))
  })

  it('disables "Lập hoá đơn" while the typed readings differ from the saved ones', async () => {
    mockRoomApi({
      [`GET /api/readings?period=${NOV}`]: () => jsonResponse([readingRow({ electricity: 150, water: 15 })]),
    })
    renderPage()
    expect(await screen.findByRole('button', { name: 'Lập hoá đơn' })).toBeEnabled()

    // sửa số sau khi đã lưu: hoá đơn sẽ lập theo số ĐÃ LƯU (150), nên phải lưu lại trước
    const input = screen.getByLabelText('Chỉ số điện mới')
    await userEvent.clear(input)
    await userEvent.type(input, '155')

    expect(screen.getByRole('button', { name: 'Lập hoá đơn' })).toBeDisabled()
    expect(screen.getByText('Lưu chỉ số trước khi lập hoá đơn')).toBeInTheDocument()
  })

  it('disables "Lập hoá đơn" until the readings of the month are saved', async () => {
    mockRoomApi()
    renderPage()

    expect(await screen.findByRole('button', { name: 'Lập hoá đơn' })).toBeDisabled()
    expect(screen.getByText('Lưu chỉ số trước khi lập hoá đơn')).toBeInTheDocument()
  })

  it('pays after confirmation and updates the status everywhere', async () => {
    const fetchMock = mockRoomApi({
      [`GET /api/readings?period=${NOV}`]: () =>
        jsonResponse([readingRow({ electricity: 150, water: 15, locked: true })]),
      'GET /api/invoices/room/1': () => jsonResponse([summary(7, NOV)]),
      'POST /api/invoices/7/pay': () => jsonResponse({ ...summary(7, NOV), status: 'PAID' }),
    })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    renderPage()

    const payButton = await screen.findByRole('button', { name: 'Thu tiền' })
    await userEvent.click(payButton)
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/invoices/7/pay')).toBe(false)

    await userEvent.click(payButton)
    expect(confirm).toHaveBeenLastCalledWith(`Xác nhận đã thu ${rawFormatVnd(2_770_000)} của phòng P101 tháng 11/2026?`)
    await waitFor(() => expect(screen.getAllByText('Đã thu')).toHaveLength(2))
    expect(screen.queryByText('Chưa thu')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Thu tiền' })).not.toBeInTheDocument()
  })

  it('lists invoice history newest first with matching cell labels', async () => {
    mockRoomApi({
      'GET /api/invoices/room/1': () =>
        jsonResponse([summary(8, '2026-11', 'UNPAID'), summary(6, '2026-10', 'PAID', 2_600_000)]),
    })
    renderPage()

    const history = await screen.findByRole('table', { name: 'Lịch sử hoá đơn' })
    const rows = within(history).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(['11/2026', '10/2026'])
    const { labels, headers } = cellLabelsMatchHeaders(history)
    expect(labels).toEqual(headers)
  })

  it('shows an empty history message', async () => {
    mockRoomApi()
    renderPage()

    expect(await screen.findByText('Phòng chưa có hoá đơn nào')).toBeInTheDocument()
  })
})

describe('RoomDetailPage month input', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses a Vietnamese month picker', async () => {
    mockRoomApi()
    const { container } = renderPage()
    await screen.findByRole('heading', { name: 'Tháng 11/2026' })

    expect(container.querySelector('input[type="date"], input[type="month"]')).toBeNull()
    expect(screen.getByLabelText('Tháng')).toHaveTextContent(/Tháng \d{2}\/\d{4}/)
  })
describe('meter photos (Đợt 16)', () => {
    it('asks to save the reading before adding photos', async () => {
      mockRoomApi()
      renderPage()

      expect(await screen.findByText('Lưu chỉ số trước rồi thêm ảnh')).toBeInTheDocument()
    })

    it('shows both meter slots under the inputs of a saved reading', async () => {
      mockRoomApi({
        [`GET /api/readings?period=${NOV}`]: () =>
          jsonResponse([readingRow({ electricity: 150, water: 15, readingId: 41, photoCount: 1 })]),
        'GET /api/readings/41/documents': () =>
          jsonResponse([{ id: 1, kind: 'METER_WATER', originalName: 'n.jpg', contentType: 'image/jpeg', sizeBytes: 9, uploadedAt: '2026-12-09T10:00:00' }]),
      })
      renderPage()

      expect(await screen.findByRole('img', { name: 'Ảnh đồng hồ nước phòng P101' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Tải lên ảnh đồng hồ điện phòng P101' })).toBeInTheDocument()
      expect(screen.getByLabelText('Chọn tệp ảnh đồng hồ điện phòng P101')).toHaveAttribute('capture', 'environment')
    })

    it('shows the photos read-only once the month is invoiced', async () => {
      mockRoomApi({
        [`GET /api/readings?period=${NOV}`]: () =>
          jsonResponse([readingRow({ electricity: 150, water: 15, readingId: 41, photoCount: 1, locked: true })]),
        'GET /api/readings/41/documents': () =>
          jsonResponse([{ id: 1, kind: 'METER_WATER', originalName: 'n.jpg', contentType: 'image/jpeg', sizeBytes: 9, uploadedAt: '2026-12-09T10:00:00' }]),
      })
      renderPage()

      expect(await screen.findByRole('img', { name: 'Ảnh đồng hồ nước phòng P101' })).toBeInTheDocument()
      expect(screen.getByText('Đã lập hoá đơn — ảnh chỉ xem')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /ảnh đồng hồ/ })).not.toBeInTheDocument()
    })
  })
})
