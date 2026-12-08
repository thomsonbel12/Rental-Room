import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SettingsPage from './SettingsPage'
import { jsonResponse, mockApi, sentBody } from './testUtils'

const settings = {
  electricityPrice: 3500,
  waterPrice: 15000,
  fixedFees: [
    { name: 'Rác', amount: 20000 },
    { name: 'Internet', amount: 100000 },
  ],
}

const noPayment = { bankName: null, bankAccountNumber: null, bankAccountHolder: null }

describe('SettingsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads settings, lets the user edit/add/remove fees, and saves the exact request body', async () => {
    const fetchMock = mockApi({
      'GET /api/amenities': () => jsonResponse([]),
      'GET /api/settings/billing': () => jsonResponse(settings),
      'GET /api/settings/payment': () => jsonResponse(noPayment),
      'PUT /api/settings/billing': () => jsonResponse({}),
    })
    render(<SettingsPage />)
    expect(await screen.findByLabelText(/^Đơn giá điện/)).toHaveValue('3.500')
    expect(screen.getByLabelText(/^Đơn giá nước/)).toHaveValue('15.000')

    // sửa đơn giá điện
    await userEvent.clear(screen.getByLabelText(/^Đơn giá điện/))
    await userEvent.type(screen.getByLabelText(/^Đơn giá điện/), '4000')
    // xoá phí đầu tiên (Rác)
    await userEvent.click(screen.getAllByRole('button', { name: 'Xoá' })[0])
    // sửa phí còn lại
    const nameInput = screen.getByLabelText('Tên phí')
    await userEvent.clear(nameInput)
    await userEvent.type(nameInput, '  Wifi ')
    // thêm phí mới
    await userEvent.click(screen.getByRole('button', { name: 'Thêm phí' }))
    const names = screen.getAllByLabelText('Tên phí')
    const amounts = screen.getAllByLabelText(/^Số tiền/)
    await userEvent.type(names[1], 'Gửi xe')
    await userEvent.type(amounts[1], '50000')

    await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }))

    expect(await screen.findByText('Đã lưu cài đặt')).toHaveClass('alert-success')
    expect(sentBody(fetchMock, 'PUT', '/api/settings/billing')).toEqual({
      electricityPrice: 4000,
      waterPrice: 15000,
      fixedFees: [
        { name: 'Wifi', amount: 100000 },
        { name: 'Gửi xe', amount: 50000 },
      ],
    })
  })

  it('shows the validation message from the API', async () => {
    mockApi({
      'GET /api/amenities': () => jsonResponse([]),
      'GET /api/settings/billing': () => jsonResponse(settings),
      'GET /api/settings/payment': () => jsonResponse(noPayment),
      'PUT /api/settings/billing': () =>
        jsonResponse({ message: 'Tên phí không được để trống' }, 400),
    })
    render(<SettingsPage />)
    await screen.findByLabelText(/^Đơn giá điện/)

    await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Tên phí không được để trống')
    expect(alert).toHaveClass('alert-error')
    expect(screen.queryByText('Đã lưu cài đặt')).not.toBeInTheDocument()
  })

  // Ô tiền chỉ nhận chữ số (MoneyInput): dấu trừ, dấu phẩy bị bỏ qua; ô trống thì báo lỗi và khoá nút Lưu
  it('accepts digits only in money fields and disables saving when one is empty', async () => {
    const fetchMock = mockApi({
      'GET /api/amenities': () => jsonResponse([]),
      'GET /api/settings/billing': () => jsonResponse(settings),
      'GET /api/settings/payment': () => jsonResponse(noPayment),
    })
    render(<SettingsPage />)
    const electricity = await screen.findByLabelText(/^Đơn giá điện/)

    await userEvent.clear(electricity)
    await userEvent.type(electricity, '-3,5')
    expect(electricity).toHaveValue('35')
    expect(screen.getByRole('button', { name: 'Lưu cài đặt' })).toBeEnabled()

    await userEvent.clear(screen.getAllByLabelText(/^Số tiền/)[0])
    expect(screen.getByText('Giá trị phải là số nguyên không âm')).toHaveClass('alert-error')
    expect(screen.getByRole('button', { name: 'Lưu cài đặt' })).toBeDisabled()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('disables Thêm phí at 10 fees', async () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ name: `Phí ${i}`, amount: 1000 }))
    mockApi({
      'GET /api/amenities': () => jsonResponse([]),
      'GET /api/settings/billing': () => jsonResponse({ ...settings, fixedFees: many }),
      'GET /api/settings/payment': () => jsonResponse(noPayment),
    })
    render(<SettingsPage />)
    await screen.findByLabelText(/^Đơn giá điện/)

    expect(screen.getByRole('button', { name: 'Thêm phí' })).toBeDisabled()
    const form = within(screen.getByRole('form', { name: 'Cài đặt đơn giá' }))
    expect(form.getAllByLabelText('Tên phí')).toHaveLength(10)
  })

  it('shows the validation message when a price or fee amount is empty', async () => {
    mockApi({
      'GET /api/amenities': () => jsonResponse([]),
      'GET /api/settings/billing': () => jsonResponse(settings),
      'GET /api/settings/payment': () => jsonResponse(noPayment),
    })
    render(<SettingsPage />)
    const electricity = await screen.findByLabelText(/^Đơn giá điện/)

    await userEvent.clear(electricity)
    expect(screen.getByText('Giá trị phải là số nguyên không âm')).toHaveClass('alert-error')
    expect(screen.getByRole('button', { name: 'Lưu cài đặt' })).toBeDisabled()

    await userEvent.type(electricity, '3500')
    expect(screen.queryByText('Giá trị phải là số nguyên không âm')).not.toBeInTheDocument()

    await userEvent.clear(screen.getAllByLabelText(/^Số tiền/)[0])
    expect(screen.getByText('Giá trị phải là số nguyên không âm')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu cài đặt' })).toBeDisabled()
  })

  it('shows the bank transfer card next to the price form', async () => {
    mockApi({
      'GET /api/amenities': () => jsonResponse([]),
      'GET /api/settings/billing': () => jsonResponse(settings),
      'GET /api/settings/payment': () => jsonResponse(noPayment),
    })
    render(<SettingsPage />)

    const card = await screen.findByRole('form', { name: 'Thông tin chuyển khoản' })
    expect(within(card).getByLabelText('Số tài khoản')).toHaveValue('')
  })
})
