import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatVnd as rawFormatVnd } from '../lib/format'
import { jsonResponse, mockApi, sentBody } from '../pages/testUtils'
import VehiclesDialog from './VehiclesDialog'

// Testing Library chuẩn hoá khoảng trắng (kể cả nbsp) trong text của DOM
const formatVnd = (n: number) => rawFormatVnd(n).replace(/\s/g, ' ')

const tenant = {
  id: 4,
  fullName: 'NGUYỄN VĂN A',
  phone: '0900000000',
  idNumber: null,
  hometown: null,
  temporaryResidenceUntil: null,
  vehicleCount: 2,
}
const motorbike = { id: 10, tenantId: 4, type: 'MOTORBIKE', plate: '59X1-111.11', monthlyFee: 100_000, note: 'Xe đỏ' }
const bicycle = { id: 11, tenantId: 4, type: 'BICYCLE', plate: null, monthlyFee: 30_000, note: null }

function renderDialog() {
  const onClose = vi.fn()
  const onCountChange = vi.fn()
  render(<VehiclesDialog tenant={tenant} onClose={onClose} onCountChange={onCountChange} />)
  return { onClose, onCountChange }
}

describe('VehiclesDialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('lists vehicles', async () => {
    mockApi({ 'GET /api/tenants/4/vehicles': () => jsonResponse([motorbike, bicycle]) })
    const { onCountChange } = renderDialog()

    const dialog = screen.getByRole('dialog', { name: 'Xe của NGUYỄN VĂN A' })
    const table = await within(dialog).findByRole('table', { name: 'Danh sách xe' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Xe máy')).toBeInTheDocument()
    expect(within(rows[0]).getByText('59X1-111.11')).toBeInTheDocument()
    expect(within(rows[0]).getByText(formatVnd(100_000))).toBeInTheDocument()
    expect(within(rows[0]).getByText('Xe đỏ')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Xe đạp')).toBeInTheDocument()
    expect(onCountChange).toHaveBeenLastCalledWith(2)
  })

  it('shows an empty state without vehicles', async () => {
    mockApi({ 'GET /api/tenants/4/vehicles': () => jsonResponse([]) })
    renderDialog()

    expect(await screen.findByText('Chưa có xe nào')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('adds a vehicle', async () => {
    const created = { id: 12, tenantId: 4, type: 'MOTORBIKE', plate: '59X1-123.45', monthlyFee: 100_000, note: null }
    const fetchMock = mockApi({
      'GET /api/tenants/4/vehicles': () => jsonResponse([]),
      'POST /api/tenants/4/vehicles': () => jsonResponse(created, 201),
    })
    const { onCountChange } = renderDialog()
    await screen.findByText('Chưa có xe nào')

    expect(screen.getByLabelText('Loại xe')).toHaveValue('MOTORBIKE')
    await userEvent.type(screen.getByLabelText('Biển số'), ' 59X1-123.45 ')
    await userEvent.type(screen.getByLabelText('Phí gửi/tháng'), '100000')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm xe' }))

    expect(await screen.findByText('59X1-123.45')).toBeInTheDocument()
    expect(sentBody(fetchMock, 'POST', '/api/tenants/4/vehicles')).toEqual({
      type: 'MOTORBIKE',
      plate: '59X1-123.45',
      monthlyFee: 100000,
      note: null,
    })
    expect(onCountChange).toHaveBeenLastCalledWith(1)
    // form trống lại để thêm xe tiếp
    expect(screen.getByLabelText('Biển số')).toHaveValue('')
  })

  it('edits a vehicle', async () => {
    const updated = { ...motorbike, type: 'CAR', monthlyFee: 500_000 }
    const fetchMock = mockApi({
      'GET /api/tenants/4/vehicles': () => jsonResponse([motorbike]),
      'PUT /api/vehicles/10': () => jsonResponse(updated),
    })
    renderDialog()

    await userEvent.click(await screen.findByRole('row', { name: 'Sửa xe máy 59X1-111.11' }))
    expect(screen.getByLabelText('Biển số')).toHaveValue('59X1-111.11')
    expect(screen.getByLabelText('Phí gửi/tháng')).toHaveValue('100.000')
    expect(screen.getByLabelText('Ghi chú')).toHaveValue('Xe đỏ')

    await userEvent.selectOptions(screen.getByLabelText('Loại xe'), 'CAR')
    const fee = screen.getByLabelText('Phí gửi/tháng')
    await userEvent.clear(fee)
    await userEvent.type(fee, '500000')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))

    const table = screen.getByRole('table', { name: 'Danh sách xe' })
    expect(await within(table).findByText('Ô tô')).toBeInTheDocument()
    expect(sentBody(fetchMock, 'PUT', '/api/vehicles/10')).toEqual({
      type: 'CAR',
      plate: '59X1-111.11',
      monthlyFee: 500000,
      note: 'Xe đỏ',
    })
    expect(screen.getByRole('button', { name: 'Thêm xe' })).toBeInTheDocument()
  })

  it('deletes after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const fetchMock = mockApi({
      'GET /api/tenants/4/vehicles': () => jsonResponse([motorbike]),
      'DELETE /api/vehicles/10': () => new Response(null, { status: 204 }),
    })
    const { onCountChange } = renderDialog()

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá xe máy 59X1-111.11' }))
    expect(fetchMock).not.toHaveBeenCalledWith('/api/vehicles/10', expect.anything())

    await userEvent.click(screen.getByRole('button', { name: 'Xoá xe máy 59X1-111.11' }))
    expect(await screen.findByText('Chưa có xe nào')).toBeInTheDocument()
    expect(confirm).toHaveBeenCalledWith('Xoá xe máy 59X1-111.11?')
    expect(onCountChange).toHaveBeenLastCalledWith(0)
  })

  it('loads a vehicle into the form with Enter on its row and marks the row', async () => {
    mockApi({ 'GET /api/tenants/4/vehicles': () => jsonResponse([motorbike, bicycle]) })
    renderDialog()
    const row = await screen.findByRole('row', { name: 'Sửa xe đạp' })

    row.focus()
    await userEvent.keyboard('{Enter}')

    expect(screen.getByRole('form', { name: 'Sửa xe' })).toBeInTheDocument()
    expect(screen.getByLabelText('Loại xe')).toHaveValue('BICYCLE')
    expect(screen.getByLabelText('Loại xe')).toHaveFocus()
    expect(row).toHaveAttribute('aria-current', 'true')
  })

  it('does not load the vehicle when its delete icon is clicked', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    mockApi({ 'GET /api/tenants/4/vehicles': () => jsonResponse([motorbike]) })
    renderDialog()

    const button = await screen.findByRole('button', { name: 'Xoá xe máy 59X1-111.11' })
    expect(button).toHaveAttribute('title', 'Xoá xe máy 59X1-111.11')
    await userEvent.click(button)

    expect(screen.getByRole('form', { name: 'Thêm xe' })).toBeInTheDocument()
  })

  it('gives plate-less vehicles of the same type distinct names by position', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    mockApi({
      'GET /api/tenants/4/vehicles': () => jsonResponse([bicycle, motorbike, { ...bicycle, id: 12, note: 'Xe con' }]),
    })
    renderDialog()

    expect(await screen.findByRole('row', { name: 'Sửa xe đạp 1' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: 'Sửa xe đạp 2' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: 'Sửa xe máy 59X1-111.11' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Xoá xe đạp 2' }))
    expect(confirm).toHaveBeenCalledWith('Xoá xe đạp 2?')
  })

  it('rejects empty fee', async () => {
    mockApi({ 'GET /api/tenants/4/vehicles': () => jsonResponse([motorbike]) })
    renderDialog()

    // thêm: chưa nhập phí thì chưa thêm được
    await screen.findByRole('table', { name: 'Danh sách xe' })
    expect(screen.getByRole('button', { name: 'Thêm xe' })).toBeDisabled()

    // sửa: xoá trắng phí thì nút Lưu bị khoá
    await userEvent.click(screen.getByRole('row', { name: 'Sửa xe máy 59X1-111.11' }))
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled()
    await userEvent.clear(screen.getByLabelText('Phí gửi/tháng'))
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  })

  it('shows the API error message', async () => {
    mockApi({
      'GET /api/tenants/4/vehicles': () => jsonResponse([]),
      'POST /api/tenants/4/vehicles': () => jsonResponse({ message: 'Biển số chỉ gồm chữ, số, dấu - và .' }, 400),
    })
    renderDialog()
    await screen.findByText('Chưa có xe nào')

    await userEvent.type(screen.getByLabelText('Biển số'), '59X1@')
    await userEvent.type(screen.getByLabelText('Phí gửi/tháng'), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm xe' }))

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Biển số chỉ gồm chữ, số, dấu - và .'),
    )
  })

  it('clears the error when starting or cancelling an edit', async () => {
    mockApi({
      'GET /api/tenants/4/vehicles': () => jsonResponse([motorbike]),
      'POST /api/tenants/4/vehicles': () => jsonResponse({ message: 'Phí gửi xe vượt quá giới hạn' }, 400),
      'PUT /api/vehicles/10': () => jsonResponse({ message: 'Phí gửi xe vượt quá giới hạn' }, 400),
    })
    renderDialog()
    await screen.findByRole('table', { name: 'Danh sách xe' })

    await userEvent.type(screen.getByLabelText('Phí gửi/tháng'), '1')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm xe' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('row', { name: 'Sửa xe máy 59X1-111.11' }))
    expect(screen.queryByRole('alert')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
