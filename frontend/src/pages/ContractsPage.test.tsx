import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ContractsPage from './ContractsPage'
import { formatDate, todayIso } from '../lib/format'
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
  earliestEndDate: '2026-01-01',
}

// Người cho hộp chọn người ở cùng: A đứng tên, B rảnh, X đang ở phòng khác
const pickerPeople = [
  { id: 8, fullName: 'NGUYỄN VĂN A', phone: '0901234567', idNumber: null },
  { id: 9, fullName: 'TRẦN THỊ B', phone: '0912345678', idNumber: null },
  { id: 10, fullName: 'PHẠM VĂN X', phone: '0923456789', idNumber: null },
]

// Các ô số bắt buộc của form tạo hợp đồng (tiền phòng tự điền khi chọn phòng)
async function fillRequiredNumbers() {
  for (const label of ['Tiền cọc', 'Chỉ số điện lúc nhận phòng', 'Chỉ số nước lúc nhận phòng']) {
    await userEvent.type(screen.getByLabelText(label), '0')
  }
}

// Mở hộp thoại Tạo hợp đồng bằng nút ở đầu trang, chờ danh sách phòng tải xong
async function openCreate() {
  await userEvent.click(await screen.findByRole('button', { name: 'Tạo hợp đồng' }))
  const dialog = screen.getByRole('dialog', { name: 'Tạo hợp đồng' })
  await within(dialog).findByRole('option', { name: 'P101' })
  return dialog
}

describe('ContractsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('opens the paper documents of a contract in a dialog', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
      'GET /api/contracts/5/documents': () =>
        jsonResponse([
          {
            id: 11,
            kind: 'CONTRACT_SCAN',
            originalName: 'hop-dong-P101.pdf',
            contentType: 'application/pdf',
            sizeBytes: 300_000,
            uploadedAt: '2026-12-01T08:00:00',
          },
        ]),
    })
    render(<ContractsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Giấy tờ hợp đồng P101' }))

    const dialog = screen.getByRole('dialog', { name: 'Hợp đồng giấy — phòng P101' })
    expect(await within(dialog).findByRole('link', { name: 'hop-dong-P101.pdf' })).toHaveAttribute(
      'href',
      '/api/documents/11/content',
    )
    expect(within(dialog).getByRole('button', { name: 'Tải lên hợp đồng giấy' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('numeric column headers are right-aligned like their cells', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    await screen.findByRole('table')
    for (const name of ['Tiền phòng', 'Tiền cọc']) {
      expect(screen.getByRole('columnheader', { name })).toHaveClass('num')
    }
  })

  it('picks co-occupants from a dialog that hides people living elsewhere', async () => {
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(pickerPeople),
      // X đang ở phòng P102 theo một hợp đồng khác
      'GET /api/contracts/living': () => jsonResponse([{ tenantId: 10, roomCode: 'P102' }]),
      'POST /api/contracts': () => jsonResponse(activeContract, 201),
    })
    render(<ContractsPage />)
    const form = await openCreate()
    await userEvent.selectOptions(within(form).getByLabelText('Phòng'), 'P101')
    await userEvent.selectOptions(within(form).getByLabelText('Người thuê'), 'NGUYỄN VĂN A')
    await fillRequiredNumbers()

    await userEvent.click(within(form).getByRole('button', { name: 'Chọn người ở cùng' }))
    const dialog = screen.getByRole('dialog', { name: 'Chọn người ở cùng' })
    expect(within(dialog).getAllByRole('checkbox').map((c) => c.closest('label')?.textContent)).toEqual([
      'TRẦN THỊ B — 0912345678',
    ])
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'TRẦN THỊ B — 0912345678' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xong' }))

    // hộp chọn đóng, form Tạo hợp đồng vẫn mở với người vừa chọn
    expect(screen.queryByRole('dialog', { name: 'Chọn người ở cùng' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Tạo hợp đồng' })).toBeInTheDocument()
    const chosen = within(form).getByRole('group', { name: 'Người ở cùng' })
    expect(within(chosen).getByText('TRẦN THỊ B')).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'Bỏ TRẦN THỊ B' })).toBeInTheDocument()

    await userEvent.click(within(form).getByRole('button', { name: 'Tạo hợp đồng' }))
    await waitFor(() => expect(sentBody(fetchMock, 'POST', '/api/contracts')).toMatchObject({ tenantId: 8, occupantIds: [9] }))
    // sau khi tạo: hộp đóng, danh sách "đang ở" được tải lại, mở lại thì form trống
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/contracts/living')).toHaveLength(2)
    const reopened = await openCreate()
    expect(within(reopened).getByLabelText('Phòng')).toHaveValue('')
    expect(within(reopened).queryByRole('button', { name: 'Bỏ TRẦN THỊ B' })).toBeNull()
  })

  it('living list does not depend on the status filter', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/contracts?status=ENDED': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(pickerPeople),
      'GET /api/contracts/living': () => jsonResponse([{ tenantId: 10, roomCode: 'P102' }]),
    })
    render(<ContractsPage />)
    await screen.findByText('Chưa có hợp đồng nào.')
    await userEvent.selectOptions(screen.getByLabelText('Trạng thái'), 'ENDED')
    await screen.findByText('Chưa có hợp đồng nào.')

    const form = await openCreate()
    await userEvent.click(within(form).getByRole('button', { name: 'Chọn người ở cùng' }))
    const dialog = screen.getByRole('dialog', { name: 'Chọn người ở cùng' })
    expect(within(dialog).queryByRole('checkbox', { name: /PHẠM VĂN X/ })).toBeNull()
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(2)
  })

  it('closing the dialog discards unsaved ticks and returns focus', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(pickerPeople),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    const form = await openCreate()
    const opener = within(form).getByRole('button', { name: 'Chọn người ở cùng' })

    await userEvent.click(opener)
    const picker = screen.getByRole('dialog', { name: 'Chọn người ở cùng' })
    await userEvent.click(within(picker).getByRole('checkbox', { name: 'TRẦN THỊ B — 0912345678' }))
    await userEvent.click(within(picker).getByRole('button', { name: 'Đóng' }))

    expect(screen.queryByRole('dialog', { name: 'Chọn người ở cùng' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Bỏ TRẦN THỊ B' })).toBeNull()
    expect(opener).toHaveFocus()

    // Escape trong hộp chọn chỉ đóng hộp chọn, form Tạo hợp đồng vẫn mở
    await userEvent.click(opener)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Chọn người ở cùng' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Tạo hợp đồng' })).toBeInTheDocument()
  })

  it('drops a co-occupant who becomes the named tenant', async () => {
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(pickerPeople),
      'GET /api/contracts/living': () => jsonResponse([]),
      'POST /api/contracts': () => jsonResponse(activeContract, 201),
    })
    render(<ContractsPage />)
    const form = await openCreate()
    await userEvent.selectOptions(within(form).getByLabelText('Phòng'), 'P101')
    await userEvent.click(within(form).getByRole('button', { name: 'Chọn người ở cùng' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'TRẦN THỊ B — 0912345678' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xong' }))
    await userEvent.selectOptions(within(form).getByLabelText('Người thuê'), 'TRẦN THỊ B')
    expect(screen.queryByRole('button', { name: 'Bỏ TRẦN THỊ B' })).toBeNull()
    await fillRequiredNumbers()
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo hợp đồng' }))

    await waitFor(() => expect(sentBody(fetchMock, 'POST', '/api/contracts')).toMatchObject({ tenantId: 9, occupantIds: [] }))
  })

  it('shows the API error inside the Tạo hợp đồng popup and keeps the typed values', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
      'POST /api/contracts': () => jsonResponse({ message: 'Phòng P101 đang có hợp đồng còn hiệu lực' }, 409),
    })
    render(<ContractsPage />)
    const form = await openCreate()
    expect(form.closest('.modal')).toHaveClass('modal-wide')
    await userEvent.selectOptions(within(form).getByLabelText('Phòng'), 'P101')
    await userEvent.selectOptions(within(form).getByLabelText('Người thuê'), 'An')
    await fillRequiredNumbers()
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo hợp đồng' }))

    expect(await within(form).findByRole('alert')).toHaveTextContent('Phòng P101 đang có hợp đồng còn hiệu lực')
    expect(within(form).getByLabelText('Phòng')).toHaveValue('1')
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await userEvent.click(within(form).getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('occupants column shows people living there now', async () => {
    mockApi({
      'GET /api/contracts': () =>
        jsonResponse([
          {
            ...activeContract,
            occupants: [{ id: 9, fullName: 'Chi' }],
            members: [
              { id: 1, tenantId: 7, fullName: 'An', role: 'HOLDER', moveInDate: '2026-01-01', moveOutDate: null },
              { id: 2, tenantId: 8, fullName: 'Bình', role: 'OCCUPANT', moveInDate: '2026-01-01', moveOutDate: '2026-03-01' },
              { id: 3, tenantId: 9, fullName: 'Chi', role: 'OCCUPANT', moveInDate: '2026-02-01', moveOutDate: null },
            ],
          },
        ]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)

    const table = await screen.findByRole('table')
    expect(within(table).getByText('Chi')).toBeInTheDocument()
    expect(within(table).queryByText(/Bình/)).toBeNull()
  })

  it('shows co-occupants in the table', async () => {
    mockApi({
      'GET /api/contracts': () =>
        jsonResponse([{ ...activeContract, occupants: [{ id: 8, fullName: 'Bình' }, { id: 9, fullName: 'Chi' }] }]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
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
      'GET /api/contracts/living': () => jsonResponse([]),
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
      'GET /api/contracts/living': () => jsonResponse([]),
      'POST /api/contracts': () => jsonResponse(activeContract, 201),
    })
    render(<ContractsPage />)
    let form = await openCreate()
    await userEvent.selectOptions(within(form).getByLabelText('Phòng'), 'P101')
    await userEvent.selectOptions(within(form).getByLabelText('Người thuê'), 'An')
    await fillRequiredNumbers()

    await userEvent.click(within(form).getByRole('button', { name: 'Tạo hợp đồng' }))
    await waitFor(() =>
      expect(sentBody(fetchMock, 'POST', '/api/contracts')).toMatchObject({ expectedEndDate: null }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    fetchMock.mockClear()
    form = await openCreate()
    await userEvent.selectOptions(within(form).getByLabelText('Phòng'), 'P101')
    await userEvent.selectOptions(within(form).getByLabelText('Người thuê'), 'An')
    await fillRequiredNumbers()
    await typeDate(userEvent, within(form).getAllByPlaceholderText('dd/mm/yyyy')[1], '2027-11-30')
    await userEvent.click(within(form).getByRole('button', { name: 'Tạo hợp đồng' }))
    await waitFor(() =>
      expect(sentBody(fetchMock, 'POST', '/api/contracts')).toMatchObject({ expectedEndDate: '2027-11-30' }),
    )
  })

  it('shows the expected end date under the status of an active contract', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([{ ...activeContract, expectedEndDate: '2027-11-30' }]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)

    const date = await screen.findByText('30/11/2027')
    expect(date.parentElement).toHaveTextContent('Dự kiến hết 30/11/2027')
    expect(date.closest('td')).toHaveAttribute('data-label', 'Trạng thái')
  })

  it('has start electricity/water inputs and prefills rent from the chosen room', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    const form = await openCreate()
    expect(within(form).getByLabelText('Phòng')).toHaveFocus()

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
      'GET /api/contracts/living': () => jsonResponse([]),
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
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)

    expect(await screen.findByText('Đang hiệu lực', { selector: 'span' })).toHaveClass(
      'badge',
      'badge-success',
    )
  })

  it('ends a contract from the Kết thúc dialog with the chosen date', async () => {
    const endedContract = { ...activeContract, endDate: '2026-12-05', status: 'ENDED' }
    let ended = false
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([ended ? endedContract : activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
      'POST /api/contracts/5/end': () => {
        ended = true
        return jsonResponse(endedContract)
      },
    })
    render(<ContractsPage />)
    const button = await screen.findByRole('button', { name: 'Kết thúc hợp đồng P101' })
    expect(button).toHaveAttribute('title', 'Kết thúc hợp đồng P101')

    await userEvent.click(button)
    const dialog = screen.getByRole('dialog', { name: 'Kết thúc hợp đồng — phòng P101' })
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày kết thúc'), '2026-12-05')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc hợp đồng' }))

    await waitFor(() =>
      expect(sentBody(fetchMock, 'POST', '/api/contracts/5/end')).toEqual({
        endDate: '2026-12-05',
      }),
    )
    expect(await screen.findByText('Đã kết thúc', { selector: '.badge-muted' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sends nothing when the Kết thúc dialog is closed', async () => {
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Kết thúc hợp đồng P101' }))

    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Đóng' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('shows the API error inside the Kết thúc dialog', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
      'POST /api/contracts/5/end': () => jsonResponse({ message: 'Ngày kết thúc phải sau ngày bắt đầu' }, 400),
    })
    render(<ContractsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Kết thúc hợp đồng P101' }))
    const dialog = screen.getByRole('dialog', { name: 'Kết thúc hợp đồng — phòng P101' })

    await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc hợp đồng' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Ngày kết thúc phải sau ngày bắt đầu')
  })

  it('does not allow an end date before the latest move-in / move-out of the members', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([{ ...activeContract, earliestEndDate: '2026-03-10' }]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Kết thúc hợp đồng P101' }))
    const dialog = screen.getByRole('dialog', { name: 'Kết thúc hợp đồng — phòng P101' })

    // sau ngày bắt đầu nhưng trước ngày người ở gần nhất vào → bị chặn
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày kết thúc'), '2026-03-09')
    await userEvent.tab()
    expect(within(dialog).getByText('Ngày không được trước 10/03/2026')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Kết thúc hợp đồng' })).toBeDisabled()

    // nhãn có thêm câu lỗi khi ô đang sai, nên tìm theo phần đầu
    await typeDate(userEvent, within(dialog).getByLabelText(/^Ngày kết thúc/), '2026-03-10')
    await userEvent.tab()
    expect(within(dialog).queryByText(/Ngày không được trước/)).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Kết thúc hợp đồng' })).toBeEnabled()
  })

  it('limits the end date to today and shows contract dates as dd/MM/yyyy', async () => {
    mockApi({
      'GET /api/contracts': () =>
        jsonResponse([activeContract, { ...activeContract, id: 6, status: 'ENDED', endDate: '2026-03-31' }]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Kết thúc hợp đồng P101' }))
    const dialog = screen.getByRole('dialog', { name: 'Kết thúc hợp đồng — phòng P101' })

    // ngày kết thúc trong tương lai bị chặn (max = hôm nay)
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày kết thúc'), '2999-01-01')
    await userEvent.tab()
    expect(within(dialog).getByText(/Ngày không được sau/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Kết thúc hợp đồng' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    expect(screen.getAllByText('01/01/2026')).toHaveLength(2)
    expect(screen.getByText('31/03/2026')).toBeInTheDocument()
  })
})

describe('ContractsPage deposit refund', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  // Hợp đồng đã kết thúc: An đứng tên rồi chuyển giao cho Bình; Chi dọn đi rồi quay lại (2 dòng)
  const endedContract = {
    ...activeContract,
    id: 6,
    status: 'ENDED',
    endDate: '2026-11-30',
    tenantId: 8,
    tenantName: 'Bình',
    members: [
      { id: 1, tenantId: 7, fullName: 'An', role: 'HOLDER', moveInDate: '2026-01-01', moveOutDate: '2026-06-01' },
      { id: 2, tenantId: 8, fullName: 'Bình', role: 'HOLDER', moveInDate: '2026-01-01', moveOutDate: '2026-11-30' },
      { id: 3, tenantId: 9, fullName: 'Chi', role: 'OCCUPANT', moveInDate: '2026-02-01', moveOutDate: '2026-03-01' },
      { id: 4, tenantId: 9, fullName: 'Chi', role: 'OCCUPANT', moveInDate: '2026-04-01', moveOutDate: '2026-11-30' },
    ],
  }
  const refundedContract = {
    ...endedContract,
    depositRefundedToId: 9,
    depositRefundedToName: 'Chi',
    depositRefundedDate: '2026-12-01',
  }

  it("marks an ended contract's deposit as refunded", async () => {
    let refunded = false
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([refunded ? refundedContract : endedContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
      'POST /api/contracts/6/deposit-refund': () => {
        refunded = true
        return jsonResponse(refundedContract)
      },
    })
    render(<ContractsPage />)
    expect(await screen.findByText('Chưa trả cọc', { selector: '.badge-muted' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Trả cọc hợp đồng P101' }))
    const dialog = screen.getByRole('dialog', { name: 'Trả cọc — phòng P101' })
    // mỗi người một lần, mặc định là người đứng tên cuối cùng
    expect(within(dialog).getAllByRole('radio').map((r) => r.closest('label')?.textContent)).toEqual([
      'An',
      'Bình',
      'Chi',
    ])
    expect(within(dialog).getByRole('radio', { name: 'Bình' })).toBeChecked()

    await userEvent.click(within(dialog).getByRole('radio', { name: 'Chi' }))
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày trả cọc'), '2026-12-01')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))

    await waitFor(() =>
      expect(sentBody(fetchMock, 'POST', '/api/contracts/6/deposit-refund')).toEqual({ tenantId: 9, date: '2026-12-01' }),
    )
    expect(await screen.findByText('Đã trả cọc', { selector: '.badge-success' })).toBeInTheDocument()
    expect(screen.getByText('Chi, 01/12/2026')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the dialog open and shows the error when marking fails', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([endedContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
      'POST /api/contracts/6/deposit-refund': () =>
        jsonResponse({ message: 'Người nhận cọc phải là người từng ở trong hợp đồng' }, 400),
    })
    render(<ContractsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Trả cọc hợp đồng P101' }))
    const dialog = screen.getByRole('dialog', { name: 'Trả cọc — phòng P101' })

    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Người nhận cọc phải là người từng ở trong hợp đồng',
    )
    expect(screen.getByRole('dialog', { name: 'Trả cọc — phòng P101' })).toBeInTheDocument()
  })

  it('shows a reload failure after marking as a page error', async () => {
    let refunded = false
    mockApi({
      'GET /api/contracts': () =>
        refunded ? jsonResponse({ message: 'Lỗi tải danh sách hợp đồng' }, 500) : jsonResponse([endedContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
      'POST /api/contracts/6/deposit-refund': () => {
        refunded = true
        return jsonResponse(refundedContract)
      },
    })
    render(<ContractsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Trả cọc hợp đồng P101' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Lỗi tải danh sách hợp đồng')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('limits the refund date to the contract start and today', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([endedContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Trả cọc hợp đồng P101' }))
    const dialog = screen.getByRole('dialog', { name: 'Trả cọc — phòng P101' })
    const dateInput = within(dialog).getByLabelText('Ngày trả cọc')

    await typeDate(userEvent, dateInput, '2025-12-31')
    await userEvent.tab()
    expect(within(dialog).getByText('Ngày không được trước 01/01/2026')).toBeInTheDocument()

    await typeDate(userEvent, dateInput, '2999-01-01')
    await userEvent.tab()
    expect(within(dialog).getByText(`Ngày không được sau ${formatDate(todayIso())}`)).toBeInTheDocument()
  })

  it('sends nothing when clearing the refund mark is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([refundedContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Bỏ đánh dấu trả cọc hợp đồng P101' }))

    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
    expect(screen.getByText('Đã trả cọc', { selector: '.badge-success' })).toBeInTheDocument()
  })

  it('active contract has no deposit action', async () => {
    mockApi({
      'GET /api/contracts': () => jsonResponse([activeContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    await screen.findByRole('table')

    expect(screen.getByRole('columnheader', { name: 'Cọc' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Trả cọc/ })).toBeNull()
    expect(screen.queryByText(/trả cọc/i)).toBeNull()
  })

  it('clears the refund mark after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    let cleared = false
    const fetchMock = mockApi({
      'GET /api/contracts': () => jsonResponse([cleared ? endedContract : refundedContract]),
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/contracts/living': () => jsonResponse([]),
      'DELETE /api/contracts/6/deposit-refund': () => {
        cleared = true
        return jsonResponse(endedContract)
      },
    })
    render(<ContractsPage />)
    expect(await screen.findByText('Đã trả cọc', { selector: '.badge-success' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Bỏ đánh dấu trả cọc hợp đồng P101' }))

    expect(confirmSpy).toHaveBeenCalledWith('Bỏ đánh dấu đã trả cọc của hợp đồng phòng P101?')
    expect(await screen.findByText('Chưa trả cọc', { selector: '.badge-muted' })).toBeInTheDocument()
    expect(
      fetchMock.mock.calls.some(([url, init]) => url === '/api/contracts/6/deposit-refund' && init?.method === 'DELETE'),
    ).toBe(true)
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
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    render(<ContractsPage />)
    await screen.findByRole('button', { name: 'Kết thúc hợp đồng P101' })
    const form = await openCreate()
    expect(document.querySelector('input[type="date"], input[type="month"]')).toBeNull()

    const startInput = within(form).getAllByPlaceholderText('dd/mm/yyyy')[0]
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
      'GET /api/contracts/living': () => jsonResponse([]),
    })
    const onOpenRoom = vi.fn()
    render(<ContractsPage onOpenRoom={onOpenRoom} />)

    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))

    expect(onOpenRoom).toHaveBeenCalledWith(1)
  })
})
