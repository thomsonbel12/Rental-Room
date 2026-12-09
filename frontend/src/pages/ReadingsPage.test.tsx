import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { previousPeriod } from '../lib/format'
import ReadingsPage from './ReadingsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody, pickMonth } from './testUtils'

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
    readingId: null,
    photoCount: 0,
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
    // Tháng khác ở năm sau: chỉ một lần bấm "Năm sau" (năm xa như 2099 làm test chậm, quá 5 giây)
    const otherPeriod = `${Number(period.slice(0, 4)) + 1}-01`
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

    await pickMonth(userEvent, screen.getByLabelText('Tháng'), otherPeriod)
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

describe('ReadingsPage month input', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses a Vietnamese month picker', async () => {
    mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeRow(1, 'P101')]) })
    const { container } = render(<ReadingsPage />)
    await screen.findByText('P101')

    expect(container.querySelector('input[type="date"], input[type="month"]')).toBeNull()
    expect(screen.getByLabelText('Tháng')).toHaveTextContent(/Tháng \d{2}\/\d{4}/)
  })

  describe('meter photos (Đợt 16)', () => {
    it('shows a camera button with the photo count that opens a dialog with both meters', async () => {
      mockApi({
        [`GET ${listUrl}`]: () =>
          jsonResponse([makeRow(6, 'P06', { electricity: 130, water: 25, readingId: 41, photoCount: 2 })]),
        'GET /api/readings/41/documents': () =>
          jsonResponse([
            { id: 1, kind: 'METER_ELECTRICITY', originalName: 'd.jpg', contentType: 'image/jpeg', sizeBytes: 9, uploadedAt: '2026-12-09T10:00:00' },
            { id: 2, kind: 'METER_WATER', originalName: 'n.jpg', contentType: 'image/jpeg', sizeBytes: 9, uploadedAt: '2026-12-09T10:00:00' },
          ]),
      })
      render(<ReadingsPage />)

      const button = await screen.findByRole('button', { name: 'Ảnh đồng hồ phòng P06 (2 ảnh)' })
      expect(button).toHaveTextContent('2')
      await userEvent.click(button)

      const dialog = screen.getByRole('dialog', { name: /Ảnh đồng hồ — phòng P06/ })
      expect(await within(dialog).findByRole('img', { name: 'Ảnh đồng hồ điện phòng P06' })).toBeInTheDocument()
      expect(within(dialog).getByRole('img', { name: 'Ảnh đồng hồ nước phòng P06' })).toBeInTheDocument()
    })

    it('asks to save the reading first when the row is not saved', async () => {
      mockApi({ [`GET ${listUrl}`]: () => jsonResponse([makeRow(6, 'P06')]) })
      render(<ReadingsPage />)

      await userEvent.click(await screen.findByRole('button', { name: 'Ảnh đồng hồ phòng P06' }))

      const dialog = screen.getByRole('dialog', { name: /Ảnh đồng hồ — phòng P06/ })
      expect(within(dialog).getByText('Lưu chỉ số trước rồi thêm ảnh')).toBeInTheDocument()
    })

    it('updates the count in the row after uploading in the dialog', async () => {
      let photos: unknown[] = []
      mockApi({
        [`GET ${listUrl}`]: () => jsonResponse([makeRow(6, 'P06', { electricity: 130, water: 25, readingId: 41 })]),
        'GET /api/readings/41/documents': () => jsonResponse(photos),
        'POST /api/readings/41/documents': () => {
          photos = [{ id: 3, kind: 'METER_WATER', originalName: 'n.jpg', contentType: 'image/jpeg', sizeBytes: 9, uploadedAt: '2026-12-09T10:00:00' }]
          return jsonResponse(photos[0], 201)
        },
      })
      render(<ReadingsPage />)
      await userEvent.click(await screen.findByRole('button', { name: 'Ảnh đồng hồ phòng P06' }))
      const dialog = screen.getByRole('dialog', { name: /Ảnh đồng hồ — phòng P06/ })
      await within(dialog).findByRole('button', { name: 'Tải lên ảnh đồng hồ nước phòng P06' })

      await userEvent.upload(
        within(dialog).getByLabelText('Chọn tệp ảnh đồng hồ nước phòng P06'),
        new File([new Uint8Array(10)], 'n.jpg', { type: 'image/jpeg' }),
      )

      expect(await within(dialog).findByRole('img', { name: 'Ảnh đồng hồ nước phòng P06' })).toBeInTheDocument()
      await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }))
      expect(screen.getByRole('button', { name: 'Ảnh đồng hồ phòng P06 (1 ảnh)' })).toBeInTheDocument()
    })

    it('shows photos of a locked row read-only', async () => {
      mockApi({
        [`GET ${listUrl}`]: () =>
          jsonResponse([makeRow(6, 'P06', { electricity: 130, water: 25, readingId: 41, photoCount: 1, locked: true })]),
        'GET /api/readings/41/documents': () =>
          jsonResponse([{ id: 1, kind: 'METER_ELECTRICITY', originalName: 'd.jpg', contentType: 'image/jpeg', sizeBytes: 9, uploadedAt: '2026-12-09T10:00:00' }]),
      })
      render(<ReadingsPage />)
      await userEvent.click(await screen.findByRole('button', { name: 'Ảnh đồng hồ phòng P06 (1 ảnh)' }))

      const dialog = screen.getByRole('dialog', { name: /Ảnh đồng hồ — phòng P06/ })
      expect(await within(dialog).findByRole('img', { name: 'Ảnh đồng hồ điện phòng P06' })).toBeInTheDocument()
      expect(within(dialog).getByText('Đã lập hoá đơn — ảnh chỉ xem')).toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: /Thay|Tải lên|Xoá/ })).not.toBeInTheDocument()
    })
  })})
