import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockApi, sentBody } from '../pages/testUtils'
import PaymentSettingsCard from './PaymentSettingsCard'

// Giá trị giả rõ ràng, không phải tài khoản thật
const saved = { bankName: 'Ngân hàng Thử', bankAccountNumber: '0000 1111', bankAccountHolder: null }

describe('PaymentSettingsCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the bank info, saves edits and sends blank fields as null', async () => {
    const fetchMock = mockApi({
      'GET /api/settings/payment': () => jsonResponse(saved),
      'PUT /api/settings/payment': () =>
        jsonResponse({ bankName: 'NH Giả', bankAccountNumber: '0000 1111', bankAccountHolder: 'CHU TRO THU' }),
    })
    const user = userEvent.setup()
    render(<PaymentSettingsCard />)

    const card = await screen.findByRole('form', { name: 'Thông tin chuyển khoản' })
    expect(within(card).getByLabelText('Ngân hàng')).toHaveValue('Ngân hàng Thử')
    expect(within(card).getByLabelText(/^Số tài khoản/)).toHaveValue('0000 1111')
    expect(within(card).getByLabelText('Chủ tài khoản')).toHaveValue('')

    await user.clear(within(card).getByLabelText('Ngân hàng'))
    await user.type(within(card).getByLabelText('Ngân hàng'), '  NH Giả ')
    await user.type(within(card).getByLabelText('Chủ tài khoản'), 'CHU TRO THU')
    await user.click(within(card).getByRole('button', { name: 'Lưu thông tin chuyển khoản' }))

    expect(await within(card).findByText('Đã lưu thông tin chuyển khoản')).toHaveClass('alert-success')
    expect(sentBody(fetchMock, 'PUT', '/api/settings/payment')).toEqual({
      bankName: 'NH Giả',
      bankAccountNumber: '0000 1111',
      bankAccountHolder: 'CHU TRO THU',
    })

    // xoá hết → gửi null
    await user.clear(within(card).getByLabelText('Ngân hàng'))
    await user.clear(within(card).getByLabelText(/^Số tài khoản/))
    await user.clear(within(card).getByLabelText('Chủ tài khoản'))
    expect(within(card).queryByText('Đã lưu thông tin chuyển khoản')).not.toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Lưu thông tin chuyển khoản' }))
    const bodies = fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'PUT')
      .map(([, init]) => JSON.parse(String(init?.body)))
    expect(bodies[1]).toEqual({ bankName: null, bankAccountNumber: null, bankAccountHolder: null })
  })

  it('blocks letters in the account number and shows API errors inside the card', async () => {
    mockApi({
      'GET /api/settings/payment': () => jsonResponse({ bankName: null, bankAccountNumber: null, bankAccountHolder: null }),
      'PUT /api/settings/payment': () => jsonResponse({ message: 'Tên ngân hàng tối đa 100 ký tự' }, 400),
    })
    const user = userEvent.setup()
    render(<PaymentSettingsCard />)
    const card = await screen.findByRole('form', { name: 'Thông tin chuyển khoản' })
    const save = within(card).getByRole('button', { name: 'Lưu thông tin chuyển khoản' })

    await user.type(within(card).getByLabelText(/^Số tài khoản/), '12a')
    expect(within(card).getByText('Số tài khoản chỉ gồm chữ số và khoảng trắng')).toBeInTheDocument()
    expect(save).toBeDisabled()

    await user.clear(within(card).getByLabelText(/^Số tài khoản/))
    await user.type(within(card).getByLabelText(/^Số tài khoản/), '12 34')
    expect(save).toBeEnabled()
    await user.click(save)

    expect(await within(card).findByRole('alert')).toHaveTextContent('Tên ngân hàng tối đa 100 ký tự')
  })

  it('locks the inputs while saving and shows example placeholders', async () => {
    let finish: (response: Response) => void = () => {}
    mockApi({
      'GET /api/settings/payment': () => jsonResponse(saved),
      'PUT /api/settings/payment': () => new Promise<Response>((resolve) => (finish = resolve)),
    })
    const user = userEvent.setup()
    render(<PaymentSettingsCard />)
    const card = await screen.findByRole('form', { name: 'Thông tin chuyển khoản' })
    const inputs = [
      within(card).getByLabelText('Ngân hàng'),
      within(card).getByLabelText(/^Số tài khoản/),
      within(card).getByLabelText('Chủ tài khoản'),
    ]
    expect(inputs.map((input) => input.getAttribute('placeholder'))).toEqual([
      'VD: Vietcombank',
      'VD: 0123 456 789',
      'VD: NGUYEN VAN A',
    ])

    await user.click(within(card).getByRole('button', { name: 'Lưu thông tin chuyển khoản' }))
    for (const input of inputs) expect(input).toBeDisabled()

    await act(async () => finish(jsonResponse(saved)))
    for (const input of inputs) expect(input).toBeEnabled()
  })

  it('shows a load error inside the card', async () => {
    mockApi({ 'GET /api/settings/payment': () => jsonResponse({ message: 'Lỗi máy chủ' }, 500) })
    render(<PaymentSettingsCard />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Lỗi máy chủ')
  })
})
