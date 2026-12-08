import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, test, vi } from 'vitest'
import { formatVnd } from '../lib/format'
import RoomsPage from './RoomsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody } from './testUtils'

describe('RoomsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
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
    await screen.findByRole('button', { name: 'Thêm' })

    await userEvent.type(screen.getByLabelText('Mã phòng'), 'P101')
    await userEvent.type(screen.getByLabelText('Tiền phòng'), '2500000')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Mã phòng P101 đã tồn tại')
  })

  it('edits a room inline and saves it with PUT', async () => {
    const fetchMock = mockApi({
      'GET /api/rooms': () => jsonResponse([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]),
      'PUT /api/rooms/1': () => jsonResponse({ id: 1, code: 'P101A', monthlyRent: 2800000, note: 'Có ban công' }),
    })
    render(<RoomsPage />)
    const row = (await screen.findByText('P101')).closest('tr') as HTMLElement

    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }))
    const code = within(row).getByRole('textbox', { name: 'Mã phòng' })
    await userEvent.clear(code)
    await userEvent.type(code, 'p101a')
    const rent = within(row).getByRole('textbox', { name: 'Tiền phòng' })
    await userEvent.clear(rent)
    await userEvent.type(rent, '2800000')
    await userEvent.type(within(row).getByRole('textbox', { name: 'Ghi chú' }), 'Có ban công')
    await userEvent.click(within(row).getByRole('button', { name: 'Lưu' }))

    await waitFor(() =>
      expect(sentBody(fetchMock, 'PUT', '/api/rooms/1')).toEqual({
        code: 'P101A',
        monthlyRent: 2800000,
        note: 'Có ban công',
      }),
    )
  })

  it('cancels inline editing with Huỷ or Escape without saving', async () => {
    const fetchMock = mockApi({
      'GET /api/rooms': () => jsonResponse([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]),
    })
    render(<RoomsPage />)
    const row = (await screen.findByText('P101')).closest('tr') as HTMLElement

    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }))
    await userEvent.type(within(row).getByRole('textbox', { name: 'Mã phòng' }), 'X')
    await userEvent.click(within(row).getByRole('button', { name: 'Huỷ' }))
    expect(within(row).queryByRole('textbox')).toBeNull()
    expect(within(row).getByText('P101')).toBeInTheDocument()

    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }))
    await userEvent.type(within(row).getByRole('textbox', { name: 'Ghi chú' }), 'abc{Escape}')
    expect(within(row).queryByRole('textbox')).toBeNull()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('does not save an inline edit with an empty rent', async () => {
    const fetchMock = mockApi({
      'GET /api/rooms': () => jsonResponse([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]),
    })
    render(<RoomsPage />)
    const row = (await screen.findByText('P101')).closest('tr') as HTMLElement

    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }))
    await userEvent.clear(within(row).getByRole('textbox', { name: 'Tiền phòng' }))

    expect(within(row).getByRole('button', { name: 'Lưu' })).toBeDisabled()
    await userEvent.type(within(row).getByRole('textbox', { name: 'Ghi chú' }), '{Enter}')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('Enter on the Huỷ button cancels instead of saving', async () => {
    const fetchMock = mockApi({
      'GET /api/rooms': () => jsonResponse([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]),
    })
    render(<RoomsPage />)
    const row = (await screen.findByText('P101')).closest('tr') as HTMLElement

    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }))
    await userEvent.type(within(row).getByRole('textbox', { name: 'Mã phòng' }), 'X')
    within(row).getByRole('button', { name: 'Huỷ' }).focus()
    await userEvent.keyboard('{Enter}')

    expect(within(row).queryByRole('textbox')).toBeNull()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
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
      await screen.findByText('Chưa có phòng nào. Thêm phòng đầu tiên ở khung phía trên.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('shows the room code in capitals while typing and sends it uppercased', async () => {
    const fetchMock = mockApi({
      'GET /api/rooms': () => jsonResponse([]),
      'POST /api/rooms': () =>
        jsonResponse({ id: 1, code: 'P101', floor: null, monthlyRent: 2500000, status: 'VACANT' }, 201),
    })
    render(<RoomsPage />)
    await screen.findByRole('button', { name: 'Thêm' })

    const codeInput = screen.getByLabelText('Mã phòng')
    expect(codeInput).toHaveClass('uppercase')
    await userEvent.type(codeInput, 'p101')
    await userEvent.type(screen.getByLabelText('Tiền phòng'), '2500000')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))

    await screen.findByRole('button', { name: 'Thêm' })
    expect(sentBody(fetchMock, 'POST', '/api/rooms')).toMatchObject({ code: 'P101' })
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
