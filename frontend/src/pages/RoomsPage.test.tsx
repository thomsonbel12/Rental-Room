import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
