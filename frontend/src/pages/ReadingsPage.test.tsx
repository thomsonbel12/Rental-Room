import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatPeriod, previousPeriod } from '../lib/format'
import ReadingsPage from './ReadingsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody } from './testUtils'

const period = previousPeriod()
const listUrl = `/api/readings?period=${period}`

function makeRow(roomId: number, code: string, overrides = {}) {
  return {
    roomId,
    roomCode: code,
    tenantName: `Khach ${code}`,
    previousElectricity: 100,
    previousWater: 20,
    electricity: null,
    water: null,
    locked: false,
    ...overrides,
  }
}

function rowOf(code: string) {
  return within(screen.getByText(code).closest('tr') as HTMLElement)
}

describe('ReadingsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows one row per room and recalculates usage while typing', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101'), makeRow(2, 'P102')]) })
    render(<ReadingsPage />)
    await screen.findByText('P101')

    expect(screen.getByRole('heading', { name: /Chỉ số điện nước tháng/ })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(3)
    expect(rowOf('P101').getAllByText('—')).toHaveLength(2)

    await userEvent.type(rowOf('P101').getByLabelText('Điện mới P101'), '130')
    await userEvent.type(rowOf('P101').getByLabelText('Nước mới P101'), '25')

    expect(rowOf('P101').getByText('30')).toBeInTheDocument()
    expect(rowOf('P101').getByText('5')).toBeInTheDocument()
    expect(rowOf('P102').getAllByText('—')).toHaveLength(2)
    const { labels, headers } = cellLabelsMatchHeaders(screen.getByRole('table'))
    expect(labels).toEqual(headers)
  })

  it('flags a new reading below the old one and disables that row save button', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101'), makeRow(2, 'P102')]) })
    render(<ReadingsPage />)
    await screen.findByText('P101')

    await userEvent.type(rowOf('P101').getByLabelText('Điện mới P101'), '90')
    await userEvent.type(rowOf('P101').getByLabelText('Nước mới P101'), '25')

    expect(rowOf('P101').getByText('Chỉ số mới nhỏ hơn chỉ số cũ')).toHaveClass('alert-error')
    expect(rowOf('P101').getByRole('button', { name: 'Lưu' })).toBeDisabled()
    expect(rowOf('P102').queryByText('Chỉ số mới nhỏ hơn chỉ số cũ')).not.toBeInTheDocument()
  })

  it('saves via PUT and shows warnings from the API', async () => {
    const saved = makeRow(1, 'P101', { electricity: 130, water: 25 })
    const fetchMock = mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101')]),
      [`PUT /api/readings/1/${period}`]: () =>
        jsonResponse({ row: saved, warnings: ['Điện tăng bất thường'] }),
    })
    render(<ReadingsPage />)
    await screen.findByText('P101')

    await userEvent.type(rowOf('P101').getByLabelText('Điện mới P101'), '130')
    await userEvent.type(rowOf('P101').getByLabelText('Nước mới P101'), '25')
    await userEvent.click(rowOf('P101').getByRole('button', { name: 'Lưu' }))

    const warning = await screen.findByText('Điện tăng bất thường')
    expect(warning).toHaveClass('alert-warning')
    expect(sentBody(fetchMock, 'PUT', `/api/readings/1/${period}`)).toEqual({
      electricity: 130,
      water: 25,
    })
  })

  it('shows "Đã lưu" when saving succeeds without warnings', async () => {
    mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101')]),
      [`PUT /api/readings/1/${period}`]: () =>
        jsonResponse({ row: makeRow(1, 'P101', { electricity: 130, water: 25 }), warnings: [] }),
    })
    render(<ReadingsPage />)
    await screen.findByText('P101')

    await userEvent.type(screen.getByLabelText('Điện mới P101'), '130')
    await userEvent.type(screen.getByLabelText('Nước mới P101'), '25')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Đã lưu')).toHaveClass('alert-success')
  })

  it('makes locked rows read-only with a note', async () => {
    mockApi({
      [`GET ${listUrl}`]: () =>
        jsonResponse([makeRow(1, 'P101', { electricity: 130, water: 25, locked: true })]),
    })
    render(<ReadingsPage />)
    await screen.findByText('P101')

    expect(screen.getByLabelText('Điện mới P101')).toHaveAttribute('readonly')
    expect(screen.getByLabelText('Điện mới P101')).toHaveValue(130)
    expect(screen.getByText('Đã lập hoá đơn')).toHaveClass('badge-muted')
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument()
  })

  it('shows an API error on that row only', async () => {
    mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101'), makeRow(2, 'P102')]),
      [`PUT /api/readings/1/${period}`]: () =>
        jsonResponse({ message: 'Phòng đã khoá chỉ số' }, 409),
    })
    render(<ReadingsPage />)
    await screen.findByText('P101')

    await userEvent.type(rowOf('P101').getByLabelText('Điện mới P101'), '130')
    await userEvent.type(rowOf('P101').getByLabelText('Nước mới P101'), '25')
    await userEvent.click(rowOf('P101').getByRole('button', { name: 'Lưu' }))

    const alert = await rowOf('P101').findByRole('alert')
    expect(alert).toHaveTextContent('Phòng đã khoá chỉ số')
    expect(alert).toHaveClass('alert-error')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    await waitFor(() => expect(rowOf('P101').getByRole('button', { name: 'Lưu' })).toBeEnabled())
  })

  it('rejects decimal readings: disables save, shows a message, sends no PUT', async () => {
    const fetchMock = mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101')]) })
    render(<ReadingsPage />)
    await screen.findByText('P101')

    await userEvent.type(screen.getByLabelText('Điện mới P101'), '1325.5')
    await userEvent.type(screen.getByLabelText('Nước mới P101'), '25')

    expect(screen.getByText('Chỉ số phải là số nguyên không âm')).toHaveClass('alert-error')
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('ignores a save result that arrives after the month changed', async () => {
    const otherPeriod = '2099-01'
    let resolveSave: (r: Response) => void = () => {}
    mockApi({
      [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101')]),
      [`GET /api/readings?period=${otherPeriod}`]: () =>
        jsonResponse([makeRow(1, 'P101', { previousElectricity: 300, electricity: 500, water: 50 })]),
      [`PUT /api/readings/1/${period}`]: () =>
        new Promise<Response>((resolve) => {
          resolveSave = resolve
        }),
    })
    render(<ReadingsPage />)
    await screen.findByText('P101')
    await userEvent.type(screen.getByLabelText('Điện mới P101'), '130')
    await userEvent.type(screen.getByLabelText('Nước mới P101'), '25')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))

    fireEvent.change(screen.getByLabelText('Tháng'), { target: { value: otherPeriod } })
    await waitFor(() => expect(screen.getByLabelText('Điện mới P101')).toHaveValue(500))

    resolveSave(
      jsonResponse({ row: makeRow(1, 'P101', { electricity: 130, water: 25 }), warnings: [] }),
    )
    await new Promise((r) => setTimeout(r, 50))

    expect(screen.getByLabelText('Điện mới P101')).toHaveValue(500)
    expect(screen.getByLabelText('Nước mới P101')).toHaveValue(50)
    // cột "Điện cũ" vẫn là của tháng mới (300), không bị ghi đè bằng 100 của tháng trước
    expect(rowOf('P101').getByText("300")).toBeInTheDocument()
    expect(screen.queryByText('Đã lưu')).not.toBeInTheDocument()
  })

  it('shows an empty-state card when no room has a contract', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([]) })
    render(<ReadingsPage />)

    expect(
      await screen.findByText('Không có phòng nào có hợp đồng trong tháng này'),
    ).toHaveClass('card')
  })

  it('explains why Lưu is disabled when only one new reading is filled', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101'), makeRow(2, 'P102')]) })
    render(<ReadingsPage />)
    await screen.findByText('P101')

    await userEvent.type(rowOf('P101').getByLabelText('Điện mới P101'), '130')

    expect(rowOf('P101').getByText('Nhập đủ chỉ số điện và nước')).toHaveClass('alert-error')
    expect(rowOf('P101').getByRole('button', { name: 'Lưu' })).toBeDisabled()
    // Hàng chưa nhập gì thì chưa nhắc
    expect(rowOf('P102').queryByText('Nhập đủ chỉ số điện và nước')).not.toBeInTheDocument()

    await userEvent.type(rowOf('P101').getByLabelText('Nước mới P101'), '25')
    expect(rowOf('P101').queryByText('Nhập đủ chỉ số điện và nước')).not.toBeInTheDocument()
  })

  it('does not fetch or change the heading for a half-typed month', async () => {
    const fetchMock = mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101')]) })
    render(<ReadingsPage />)
    await screen.findByText('P101')
    const callsBefore = fetchMock.mock.calls.length

    fireEvent.change(screen.getByLabelText('Tháng'), { target: { value: '2026-1' } })

    await new Promise((r) => setTimeout(r, 50))
    expect(fetchMock.mock.calls.length).toBe(callsBefore)
    expect(screen.getByRole('heading', { name: `Chỉ số điện nước tháng ${formatPeriod(period)}` })).toBeInTheDocument()
    expect(screen.getByText('P101')).toBeInTheDocument()
  })
})

describe('ReadingsPage room links', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens the room detail for the chosen month when the room code is clicked', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101')]) })
    const onOpenRoom = vi.fn()
    render(<ReadingsPage onOpenRoom={onOpenRoom} />)

    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))

    expect(onOpenRoom).toHaveBeenCalledWith(1, period)
  })
})
