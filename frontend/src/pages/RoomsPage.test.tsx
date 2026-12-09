import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, test, vi } from 'vitest'
import { formatVnd } from '../lib/format'
import RoomsPage from './RoomsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody } from './testUtils'

// Mở hộp thoại Thêm phòng bằng nút ở đầu trang
async function openCreate() {
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm phòng' }))
  return screen.getByRole('dialog', { name: 'Thêm phòng' })
}

describe('RoomsPage — In danh sách', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('builds a print table with status and the tenant of the active contract, then opens the print dialog', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    mockApi({
      'GET /api/rooms': () =>
        jsonResponse([
          { id: 2, code: 'P102', monthlyRent: 2000000, note: null, occupied: false, hasDebt: false },
          { id: 1, code: 'P101', monthlyRent: 2500000, note: null, occupied: true, hasDebt: true },
        ]),
      'GET /api/contracts?status=ACTIVE': () => jsonResponse([{ id: 9, roomId: 1, tenantName: 'Nguyễn Văn An' }]),
    })
    render(<RoomsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'In danh sách' }))

    await waitFor(() => expect(print).toHaveBeenCalledTimes(1))
    const printTable = screen.getByRole('heading', { name: 'Danh sách phòng' }).nextElementSibling as HTMLElement
    const rows = within(printTable)
      .getAllByRole('row')
      .slice(1)
      .map((row) => Array.from(row.querySelectorAll('td')).map((td) => td.textContent))
    expect(rows).toEqual([
      ['P101', 'Đang thuê, còn nợ', 'Nguyễn Văn An', formatVnd(2500000)],
      ['P102', 'Trống', '', formatVnd(2000000)],
    ])
    // bảng trên màn hình không in lần nữa
    expect(screen.getByRole('row', { name: 'Sửa phòng P101' }).closest('.no-print')).not.toBeNull()

    // in xong: bỏ bản in, bảng màn hình in được như cũ
    fireEvent(window, new Event('afterprint'))
    expect(screen.queryByRole('heading', { name: 'Danh sách phòng' })).toBeNull()
    expect(screen.getByRole('row', { name: 'Sửa phòng P101' }).closest('.no-print')).toBeNull()
  })

  it('loads the tenants again on every print', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    let tenant = 'An'
    mockApi({
      'GET /api/rooms': () => jsonResponse([{ id: 1, code: 'P101', monthlyRent: 1, note: null, occupied: true, hasDebt: false }]),
      'GET /api/contracts?status=ACTIVE': () => jsonResponse([{ id: 9, roomId: 1, tenantName: tenant }]),
    })
    render(<RoomsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'In danh sách' }))
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1))
    fireEvent(window, new Event('afterprint'))
    tenant = 'Bình'
    await userEvent.click(screen.getByRole('button', { name: 'In danh sách' }))

    await waitFor(() => expect(print).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('cell', { name: 'Bình' })).toBeInTheDocument()
  })

  it('is disabled when there is no room', async () => {
    mockApi({ 'GET /api/rooms': () => jsonResponse([]) })
    render(<RoomsPage />)

    await screen.findByText(/Chưa có phòng nào/)
    expect(screen.getByRole('button', { name: 'In danh sách' })).toBeDisabled()
  })
})

describe('RoomsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows rooms with the rent formatted in VND', async () => {
    mockApi({
      'GET /api/rooms': () =>
        jsonResponse([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]),
    })

    render(<RoomsPage />)

    expect(await screen.findByText('P101')).toBeInTheDocument()
    // formatVnd dùng NBSP trước ₫; getByText chuẩn hoá khoảng trắng nên so textContent trực tiếp
    const cellTexts = screen.getAllByRole('cell').map((cell) => cell.textContent)
    expect(cellTexts).toContain(formatVnd(2500000))
  })

  it('gives every cell a data-label equal to its column header', async () => {
    mockApi({
      'GET /api/rooms': () =>
        jsonResponse([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]),
    })
    render(<RoomsPage />)

    const { labels, headers } = cellLabelsMatchHeaders(await screen.findByRole('table'))
    expect(labels).toEqual(headers)
  })

  test('DataTable puts the column className on the header too', async () => {
    mockApi({
      'GET /api/rooms': () =>
        jsonResponse([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]),
    })
    render(<RoomsPage />)
    await screen.findByText('P101')
    expect(screen.getByRole('columnheader', { name: /Tiền phòng/ })).toHaveClass('num')
  })

  it('shows the API message when creating a duplicate room', async () => {
    mockApi({
      'GET /api/rooms': () => jsonResponse([]),
      'POST /api/rooms': () => jsonResponse({ message: 'Mã phòng P101 đã tồn tại' }, 409),
    })
    render(<RoomsPage />)
    const dialog = await openCreate()

    await userEvent.type(within(dialog).getByLabelText('Mã phòng'), 'P101')
    await userEvent.type(within(dialog).getByLabelText('Tiền phòng'), '2500000')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    // lỗi hiện trong hộp thoại, hộp vẫn mở với chữ đã gõ
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Mã phòng P101 đã tồn tại')
    expect(screen.getByRole('dialog', { name: 'Thêm phòng' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Mã phòng')).toHaveValue('P101')
  })

  it('opens the Thêm phòng popup from the header with the first field focused, and closes it with Huỷ', async () => {
    const fetchMock = mockApi({ 'GET /api/rooms': () => jsonResponse([p101]) })
    render(<RoomsPage />)
    await screen.findByText('P101')
    expect(screen.queryByLabelText('Mã phòng')).toBeNull()

    const dialog = await openCreate()
    expect(within(dialog).getByLabelText('Mã phòng')).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Thêm phòng' })).toHaveFocus()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('closes the popup and says the room was saved when reloading the list fails', async () => {
    let created = false
    mockApi({
      'GET /api/rooms': () => (created ? jsonResponse({ message: 'Lỗi máy chủ' }, 500) : jsonResponse([])),
      'POST /api/rooms': () => {
        created = true
        return jsonResponse(p101, 201)
      },
    })
    render(<RoomsPage />)
    const dialog = await openCreate()
    await userEvent.type(within(dialog).getByLabelText('Mã phòng'), 'P101')
    await userEvent.type(within(dialog).getByLabelText('Tiền phòng'), '2500000')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đã lưu, nhưng không tải lại được danh sách: Lỗi máy chủ',
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('starts with an empty form each time the popup opens', async () => {
    mockApi({ 'GET /api/rooms': () => jsonResponse([]) })
    render(<RoomsPage />)
    let dialog = await openCreate()
    await userEvent.type(within(dialog).getByLabelText('Mã phòng'), 'P9')
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await userEvent.keyboard('{Escape}')
    expect(confirm).toHaveBeenCalledWith('Bỏ thông tin đang nhập?')
    expect(screen.queryByRole('dialog')).toBeNull()

    dialog = await openCreate()
    expect(within(dialog).getByLabelText('Mã phòng')).toHaveValue('')
  })

  const p101 = { id: 1, code: 'P101', monthlyRent: 2500000, note: null }

  it('opens the edit drawer with the values filled when a row is clicked', async () => {
    mockApi({ 'GET /api/rooms': () => jsonResponse([p101]) })
    render(<RoomsPage />)
    const row = await screen.findByRole('row', { name: 'Sửa phòng P101' })

    await userEvent.click(within(row).getByText('Trống'))

    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })
    expect(within(drawer).getByLabelText('Mã phòng')).toHaveValue('P101')
    expect(within(drawer).getByLabelText('Tiền phòng')).toHaveValue('2.500.000')
    expect(within(drawer).getByLabelText('Ghi chú')).toHaveValue('')
    expect(within(drawer).getByLabelText('Mã phòng')).toHaveFocus()
  })

  it('opens the drawer with Enter on a focused row', async () => {
    mockApi({ 'GET /api/rooms': () => jsonResponse([p101]) })
    render(<RoomsPage />)
    const row = await screen.findByRole('row', { name: 'Sửa phòng P101' })

    row.focus()
    await userEvent.keyboard('{Enter}')

    expect(screen.getByRole('dialog', { name: 'Sửa phòng P101' })).toBeInTheDocument()
  })

  it('does not open the drawer when the room code or the delete icon is clicked', async () => {
    mockApi({ 'GET /api/rooms': () => jsonResponse([p101]) })
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const onOpenRoom = vi.fn()
    render(<RoomsPage onOpenRoom={onOpenRoom} />)

    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xoá phòng P101' }))

    expect(onOpenRoom).toHaveBeenCalledWith(1)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('saves the drawer with PUT, closes it and shows the new values in the table', async () => {
    let saved = false
    const fetchMock = mockApi({
      'GET /api/rooms': () =>
        jsonResponse([saved ? { id: 1, code: 'P101A', monthlyRent: 2800000, note: 'Có ban công' } : p101]),
      'PUT /api/rooms/1': () => {
        saved = true
        return jsonResponse({ id: 1, code: 'P101A', monthlyRent: 2800000, note: 'Có ban công' })
      },
    })
    render(<RoomsPage />)
    await userEvent.click(await screen.findByRole('row', { name: 'Sửa phòng P101' }))
    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })

    const code = within(drawer).getByLabelText('Mã phòng')
    await userEvent.clear(code)
    await userEvent.type(code, 'p101a')
    const rent = within(drawer).getByLabelText('Tiền phòng')
    await userEvent.clear(rent)
    await userEvent.type(rent, '2800000')
    await userEvent.type(within(drawer).getByLabelText('Ghi chú'), 'Có ban công')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sentBody(fetchMock, 'PUT', '/api/rooms/1')).toEqual({
      code: 'P101A',
      monthlyRent: 2800000,
      note: 'Có ban công',
    })
    const row = screen.getByRole('row', { name: 'Sửa phòng P101A' })
    expect(row).toHaveTextContent('Có ban công')
    // focus trả về dòng vừa sửa
    expect(row).toHaveFocus()
  })

  it('shows the API error inside the drawer and keeps it open', async () => {
    mockApi({
      'GET /api/rooms': () => jsonResponse([p101]),
      'PUT /api/rooms/1': () => jsonResponse({ message: 'Mã phòng P102 đã tồn tại' }, 409),
    })
    render(<RoomsPage />)
    await userEvent.click(await screen.findByRole('row', { name: 'Sửa phòng P101' }))
    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })

    await userEvent.click(within(drawer).getByRole('button', { name: 'Lưu' }))

    expect(await within(drawer).findByRole('alert')).toHaveTextContent('Mã phòng P102 đã tồn tại')
    expect(screen.getByRole('dialog', { name: 'Sửa phòng P101' })).toBeInTheDocument()
  })

  it('closes the drawer and shows the reload error on the page when the save worked but reloading failed', async () => {
    let saved = false
    mockApi({
      'GET /api/rooms': () => (saved ? jsonResponse({ message: 'Không tải được danh sách phòng' }, 500) : jsonResponse([p101])),
      'PUT /api/rooms/1': () => {
        saved = true
        return jsonResponse(p101)
      },
    })
    render(<RoomsPage />)
    await userEvent.click(await screen.findByRole('row', { name: 'Sửa phòng P101' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('alert')).toHaveTextContent('Không tải được danh sách phòng')
  })

  it('clears an earlier page error after a successful edit', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mockApi({
      'GET /api/rooms': () => jsonResponse([p101]),
      'DELETE /api/rooms/1': () => jsonResponse({ message: 'Phòng đang có hợp đồng, không thể xoá' }, 409),
      'PUT /api/rooms/1': () => jsonResponse(p101),
    })
    render(<RoomsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá phòng P101' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Phòng đang có hợp đồng')

    await userEvent.click(screen.getByRole('row', { name: 'Sửa phòng P101' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps the drawer open while saving: Escape does nothing until the PUT finishes', async () => {
    let finish: (r: Response) => void = () => {}
    mockApi({
      'GET /api/rooms': () => jsonResponse([p101]),
      'PUT /api/rooms/1': () => new Promise<Response>((resolve) => (finish = resolve)),
    })
    render(<RoomsPage />)
    await userEvent.click(await screen.findByRole('row', { name: 'Sửa phòng P101' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }))

    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Sửa phòng P101' })).toBeInTheDocument()

    finish(jsonResponse(p101))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('closes the drawer with Escape without saving and returns focus to the row', async () => {
    const fetchMock = mockApi({ 'GET /api/rooms': () => jsonResponse([p101]) })
    render(<RoomsPage />)
    const row = await screen.findByRole('row', { name: 'Sửa phòng P101' })
    row.focus()
    await userEvent.keyboard('{Enter}')
    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })
    await userEvent.type(within(drawer).getByLabelText('Ghi chú'), 'abc')

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(row).toHaveFocus()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('does not save with an empty rent', async () => {
    const fetchMock = mockApi({ 'GET /api/rooms': () => jsonResponse([p101]) })
    render(<RoomsPage />)
    await userEvent.click(await screen.findByRole('row', { name: 'Sửa phòng P101' }))
    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })

    await userEvent.clear(within(drawer).getByLabelText('Tiền phòng'))

    expect(within(drawer).getByRole('button', { name: 'Lưu' })).toBeDisabled()
    await userEvent.type(within(drawer).getByLabelText('Ghi chú'), '{Enter}')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('deletes a room with the trash icon after confirming', async () => {
    let deleted = false
    const fetchMock = mockApi({
      'GET /api/rooms': () => jsonResponse(deleted ? [] : [p101]),
      'DELETE /api/rooms/1': () => {
        deleted = true
        return new Response(null, { status: 204 })
      },
    })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<RoomsPage />)

    const button = await screen.findByRole('button', { name: 'Xoá phòng P101' })
    expect(button).toHaveAttribute('title', 'Xoá phòng P101')
    await userEvent.click(button)

    expect(confirm).toHaveBeenCalledWith('Xoá phòng P101? Các phiếu sửa chữa của phòng cũng bị xoá.')
    await screen.findByText('Chưa có phòng nào. Bấm “Thêm phòng” để thêm phòng đầu tiên.')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true)
  })

  it('sorts rooms by rent when the column header is clicked', async () => {
    mockApi({
      'GET /api/rooms': () =>
        jsonResponse([
          { id: 1, code: 'P101', monthlyRent: 3000000, note: null },
          { id: 2, code: 'P102', monthlyRent: 2000000, note: null },
          { id: 3, code: 'P103', monthlyRent: 2500000, note: null },
        ]),
    })
    render(<RoomsPage />)
    await screen.findByText('P101')
    const codes = () => screen.getAllByRole('row').slice(1).map((r) => r.querySelector('td')?.textContent)

    await userEvent.click(screen.getByRole('button', { name: 'Tiền phòng' }))
    expect(codes()).toEqual(['P102', 'P103', 'P101'])
    expect(screen.getByRole('columnheader', { name: 'Tiền phòng' })).toHaveAttribute('aria-sort', 'ascending')

    await userEvent.click(screen.getByRole('button', { name: 'Tiền phòng' }))
    expect(codes()).toEqual(['P101', 'P103', 'P102'])
  })

  it('shows whether each room is rented, vacant or still owes money', async () => {
    mockApi({
      'GET /api/rooms': () =>
        jsonResponse([
          { id: 1, code: 'P101', monthlyRent: 2500000, note: null, occupied: true, hasDebt: false },
          { id: 2, code: 'P102', monthlyRent: 2500000, note: null, occupied: false, hasDebt: true },
        ]),
    })
    render(<RoomsPage />)

    const rented = (await screen.findByText('P101')).closest('tr') as HTMLElement
    expect(within(rented).getByText('Đang thuê')).toBeInTheDocument()
    expect(within(rented).queryByText('Còn nợ')).toBeNull()
    const vacant = screen.getByText('P102').closest('tr') as HTMLElement
    expect(within(vacant).getByText('Trống')).toBeInTheDocument()
    expect(within(vacant).getByText('Còn nợ')).toBeInTheDocument()
  })

  it('shows an empty state when there are no rooms', async () => {
    mockApi({ 'GET /api/rooms': () => jsonResponse([]) })
    render(<RoomsPage />)

    expect(
      await screen.findByText('Chưa có phòng nào. Bấm “Thêm phòng” để thêm phòng đầu tiên.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('shows the room code in capitals while typing, sends it uppercased, closes the popup and reloads', async () => {
    let created = false
    const fetchMock = mockApi({
      'GET /api/rooms': () => jsonResponse(created ? [p101] : []),
      'POST /api/rooms': () => {
        created = true
        return jsonResponse(p101, 201)
      },
    })
    render(<RoomsPage />)
    const dialog = await openCreate()

    const codeInput = within(dialog).getByLabelText('Mã phòng')
    expect(codeInput).toHaveClass('uppercase')
    await userEvent.type(codeInput, 'p101')
    await userEvent.type(within(dialog).getByLabelText('Tiền phòng'), '2500000')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    expect(await screen.findByText('P101')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sentBody(fetchMock, 'POST', '/api/rooms')).toMatchObject({ code: 'P101', monthlyRent: 2500000 })
  })
})

describe('RoomsPage room links', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens the room detail when the room code is clicked', async () => {
    mockApi({ 'GET /api/rooms': () => jsonResponse([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]) })
    const onOpenRoom = vi.fn()
    render(<RoomsPage onOpenRoom={onOpenRoom} />)

    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))

    expect(onOpenRoom).toHaveBeenCalledWith(1)
  })
})
