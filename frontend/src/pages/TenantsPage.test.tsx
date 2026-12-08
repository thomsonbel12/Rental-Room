import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TenantsPage from './TenantsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody, typeDate } from './testUtils'

describe('TenantsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('gives every cell a data-label equal to its column header', async () => {
    mockApi({
      'GET /api/tenants': () =>
        jsonResponse([
          {
            id: 1,
            fullName: 'An',
            phone: '0900000000',
            idNumber: null,
            hometown: null,
            vehicleCount: 0,
            temporaryResidenceUntil: null,
          },
        ]),
    })
    render(<TenantsPage />)

    const { labels, headers } = cellLabelsMatchHeaders(await screen.findByRole('table'))
    expect(labels).toEqual(headers)
  })

  it('shows an empty state when there are no tenants', async () => {
    mockApi({ 'GET /api/tenants': () => jsonResponse([]) })
    render(<TenantsPage />)

    expect(
      await screen.findByText('Chưa có người thuê nào. Thêm người thuê ở khung phía trên.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('sends idNumber null when the CCCD is left empty', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([]),
      'POST /api/tenants': () =>
        jsonResponse({ id: 1, fullName: 'An', phone: '0900000000', idNumber: null }, 201),
    })
    render(<TenantsPage />)
    await screen.findByRole('button', { name: 'Thêm' })

    await userEvent.type(screen.getByLabelText('Họ tên'), 'An')
    await userEvent.type(screen.getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))

    await screen.findByRole('button', { name: 'Thêm' })
    expect(sentBody(fetchMock, 'POST', '/api/tenants')).toEqual({
      fullName: 'AN',
      phone: '0900000000',
      idNumber: null,
      hometown: null,
      temporaryResidenceUntil: null,
    })
  })

  it('sends hometown and residence date, with no licence plate field', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([]),
      'POST /api/tenants': () => jsonResponse({ id: 1, fullName: 'AN', phone: '0900000000', idNumber: null }, 201),
    })
    render(<TenantsPage />)
    await screen.findByRole('button', { name: 'Thêm' })

    await userEvent.type(screen.getByLabelText('Họ tên'), 'An')
    await userEvent.type(screen.getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.type(screen.getByLabelText('Quê quán'), ' Huế ')
    await typeDate(userEvent, screen.getByPlaceholderText('dd/mm/yyyy'), '2027-06-30')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))

    await waitFor(() =>
      expect(sentBody(fetchMock, 'POST', '/api/tenants')).toMatchObject({
        hometown: 'Huế',
        temporaryResidenceUntil: '2027-06-30',
      }),
    )
    // biển số giờ thuộc về từng xe (/api/tenants/{id}/vehicles), không còn trên người thuê
    expect(screen.queryByLabelText('Biển số xe')).toBeNull()
    expect(sentBody(fetchMock, 'POST', '/api/tenants')).not.toHaveProperty('licensePlate')
  })

  it('shows whether the temporary residence is registered or expired', async () => {
    const base = { phone: '0900000000', idNumber: null, hometown: null, vehicleCount: 0 }
    mockApi({
      'GET /api/tenants': () =>
        jsonResponse([
          { ...base, id: 1, fullName: 'AN', temporaryResidenceUntil: null },
          { ...base, id: 2, fullName: 'BÌNH', temporaryResidenceUntil: '2020-01-01' },
          { ...base, id: 3, fullName: 'CHI', temporaryResidenceUntil: '2099-06-30' },
        ]),
    })
    render(<TenantsPage />)

    expect(await screen.findByText('Chưa đăng ký')).toHaveClass('badge-muted')
    expect(screen.getByText('Hết hạn 01/01/2020')).toHaveClass('badge-warning')
    expect(screen.getByText('Đến 30/06/2099')).toBeInTheDocument()
  })

  it('shows the name in capitals while typing and sends it uppercased', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([]),
      'POST /api/tenants': () =>
        jsonResponse({ id: 1, fullName: 'NGUYỄN VĂN A', phone: '0900000000', idNumber: null }, 201),
    })
    render(<TenantsPage />)
    await screen.findByRole('button', { name: 'Thêm' })

    const nameInput = screen.getByLabelText('Họ tên')
    expect(nameInput).toHaveClass('uppercase')
    await userEvent.type(nameInput, 'nguyễn văn a')
    await userEvent.type(screen.getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))

    await screen.findByRole('button', { name: 'Thêm' })
    expect(sentBody(fetchMock, 'POST', '/api/tenants')).toMatchObject({ fullName: 'NGUYỄN VĂN A' })
  })

  const an = {
    id: 1,
    fullName: 'AN',
    phone: '0900000000',
    idNumber: null,
    hometown: null,
    vehicleCount: 0,
    temporaryResidenceUntil: null,
  }

  it('edits a tenant inline and saves the name in capitals with PUT', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([an]),
      'PUT /api/tenants/1': () => jsonResponse({ ...an, fullName: 'TRẦN AN', phone: '0911111111' }),
    })
    render(<TenantsPage />)
    const row = (await screen.findByText('AN')).closest('tr') as HTMLElement

    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }))
    const name = within(row).getByRole('textbox', { name: 'Họ tên' })
    await userEvent.clear(name)
    await userEvent.type(name, 'trần an')
    const phone = within(row).getByRole('textbox', { name: 'Số điện thoại' })
    await userEvent.clear(phone)
    await userEvent.type(phone, '0911111111{Enter}')

    await waitFor(() =>
      expect(sentBody(fetchMock, 'PUT', '/api/tenants/1')).toEqual({
        fullName: 'TRẦN AN',
        phone: '0911111111',
        idNumber: null,
        hometown: null,
        temporaryResidenceUntil: null,
      }),
    )
  })

  it('cancels inline editing with Huỷ without saving', async () => {
    const fetchMock = mockApi({ 'GET /api/tenants': () => jsonResponse([an]) })
    render(<TenantsPage />)
    const row = (await screen.findByText('AN')).closest('tr') as HTMLElement

    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }))
    await userEvent.type(within(row).getByRole('textbox', { name: 'CCCD' }), '123')
    await userEvent.click(within(row).getByRole('button', { name: 'Huỷ' }))

    expect(within(row).queryByRole('textbox')).toBeNull()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('sorts tenants by name when the column header is clicked', async () => {
    mockApi({
      'GET /api/tenants': () =>
        jsonResponse([
          { ...an, id: 1, fullName: 'CHI' },
          { ...an, id: 2, fullName: 'AN' },
          { ...an, id: 3, fullName: 'BÌNH' },
        ]),
    })
    render(<TenantsPage />)
    await screen.findByText('CHI')

    await userEvent.click(screen.getByRole('button', { name: 'Họ tên' }))

    const names = screen.getAllByRole('row').slice(1).map((r) => r.querySelector('td')?.textContent)
    expect(names).toEqual(['AN', 'BÌNH', 'CHI'])
  })

  it('has no licence plate column', async () => {
    mockApi({ 'GET /api/tenants': () => jsonResponse([an]) })
    render(<TenantsPage />)

    await screen.findByRole('table')
    expect(screen.queryByRole('columnheader', { name: /Biển số/ })).toBeNull()
  })

  it('edits hometown and residence date inline', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([an]),
      'PUT /api/tenants/1': () => jsonResponse({ ...an, hometown: 'Huế' }),
    })
    render(<TenantsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }))
    const row = screen.getAllByRole('row')[1]
    await userEvent.type(within(row).getByLabelText('Quê quán'), 'Huế')
    await typeDate(userEvent, within(row).getByLabelText('Tạm trú đến'), '2027-01-31')
    await userEvent.click(within(row).getByRole('button', { name: 'Lưu' }))

    await waitFor(() =>
      expect(sentBody(fetchMock, 'PUT', '/api/tenants/1')).toEqual({
        fullName: 'AN',
        phone: '0900000000',
        idNumber: null,
        hometown: 'Huế',
        temporaryResidenceUntil: '2027-01-31',
      }),
    )
  })

  it('Enter on the Huỷ button cancels instead of saving', async () => {
    const fetchMock = mockApi({ 'GET /api/tenants': () => jsonResponse([an]) })
    render(<TenantsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }))
    const row = screen.getAllByRole('row')[1]
    await userEvent.type(within(row).getByLabelText('Quê quán'), 'Huế')
    within(row).getByRole('button', { name: 'Huỷ' }).focus()
    await userEvent.keyboard('{Enter}')

    expect(within(row).queryByLabelText('Quê quán')).toBeNull()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('opens the vehicles dialog from the Xe column', async () => {
    const bike = { id: 10, tenantId: 1, type: 'MOTORBIKE', plate: '59X1-111.11', monthlyFee: 100_000, note: null }
    mockApi({
      'GET /api/tenants': () => jsonResponse([{ ...an, vehicleCount: 1 }]),
      'GET /api/tenants/1/vehicles': () => jsonResponse([bike]),
      'DELETE /api/vehicles/10': () => new Response(null, { status: 204 }),
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<TenantsPage />)

    expect(await screen.findByRole('columnheader', { name: 'Xe' })).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Xe của AN' })
    expect(button).toHaveTextContent('Xe (1)')
    await userEvent.click(button)

    const dialog = screen.getByRole('dialog', { name: 'Xe của AN' })
    expect(await within(dialog).findByText('59X1-111.11')).toBeInTheDocument()

    // xoá xe trong hộp thoại thì số xe ở bảng cập nhật luôn
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá' }))
    await within(dialog).findByText('Chưa có xe nào')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Xe của AN' })).toHaveTextContent('Xe (0)')
  })
})

describe('TenantsPage date inputs', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses Vietnamese date inputs', async () => {
    mockApi({ 'GET /api/tenants': () => jsonResponse([]) })
    const { container } = render(<TenantsPage />)
    await screen.findByRole('button', { name: 'Thêm' })

    expect(container.querySelector('input[type="date"], input[type="month"]')).toBeNull()
    const input = screen.getByPlaceholderText('dd/mm/yyyy')
    await typeDate(userEvent, input, '2027-06-30')
    expect(input).toHaveValue('30/06/2027')
  })

})
