import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OpenProfileContext } from '../navigation'
import TenantsPage from './TenantsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody, typeDate } from './testUtils'

// Mở hộp thoại Thêm người thuê bằng nút ở đầu trang
async function openCreate() {
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm người thuê' }))
  return screen.getByRole('dialog', { name: 'Thêm người thuê' })
}

describe('TenantsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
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

  it('opens the profile with the icon button next to delete', async () => {
    mockApi({
      'GET /api/tenants': () =>
        jsonResponse([
          { id: 3, fullName: 'AN', phone: '0900', idNumber: null, hometown: null, vehicleCount: 0, temporaryResidenceUntil: null },
        ]),
    })
    const openProfile = vi.fn()
    render(
      <OpenProfileContext.Provider value={openProfile}>
        <TenantsPage />
      </OpenProfileContext.Provider>,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Hồ sơ của AN' }))

    expect(openProfile).toHaveBeenCalledWith(3)
    // nút trong dòng không mở khung sửa
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows an empty state when there are no tenants', async () => {
    mockApi({ 'GET /api/tenants': () => jsonResponse([]) })
    render(<TenantsPage />)

    expect(
      await screen.findByText('Chưa có người thuê nào. Bấm “Thêm người thuê” để thêm người đầu tiên.'),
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
    const dialog = await openCreate()

    await userEvent.type(within(dialog).getByLabelText('Họ tên'), 'An')
    await userEvent.type(within(dialog).getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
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
    const dialog = await openCreate()

    await userEvent.type(within(dialog).getByLabelText('Họ tên'), 'An')
    await userEvent.type(within(dialog).getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.type(within(dialog).getByLabelText('Quê quán'), ' Huế ')
    await typeDate(userEvent, within(dialog).getByPlaceholderText('dd/mm/yyyy'), '2027-06-30')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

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

  it('shows the shared temporary residence badges (none, expired, expiring soon, valid)', async () => {
    const base = { phone: '0900000000', idNumber: null, hometown: null, vehicleCount: 0 }
    const in10Days = new Date()
    in10Days.setDate(in10Days.getDate() + 10)
    const soon = `${in10Days.getFullYear()}-${String(in10Days.getMonth() + 1).padStart(2, '0')}-${String(in10Days.getDate()).padStart(2, '0')}`
    mockApi({
      'GET /api/tenants': () =>
        jsonResponse([
          { ...base, id: 1, fullName: 'AN', temporaryResidenceUntil: null },
          { ...base, id: 2, fullName: 'BÌNH', temporaryResidenceUntil: '2020-01-01' },
          { ...base, id: 3, fullName: 'CHI', temporaryResidenceUntil: '2099-06-30' },
          { ...base, id: 4, fullName: 'DUNG', temporaryResidenceUntil: soon },
        ]),
    })
    render(<TenantsPage />)

    expect(await screen.findByText('Chưa đăng ký')).toHaveClass('badge-muted')
    expect(screen.getByText('Hết hạn 01/01/2020')).toHaveClass('badge-danger')
    expect(screen.getByText('Sắp hết, còn 10 ngày')).toHaveClass('badge-warning')
    expect(screen.getByText('Còn hạn đến 30/06/2099')).toHaveClass('badge-success')
  })

  it('shows the name in capitals while typing, sends it uppercased, closes the popup and reloads', async () => {
    const created = {
      id: 1,
      fullName: 'NGUYỄN VĂN A',
      phone: '0900000000',
      idNumber: null,
      hometown: null,
      vehicleCount: 0,
      temporaryResidenceUntil: null,
    }
    let saved = false
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse(saved ? [created] : []),
      'POST /api/tenants': () => {
        saved = true
        return jsonResponse(created, 201)
      },
    })
    render(<TenantsPage />)
    const dialog = await openCreate()

    const nameInput = within(dialog).getByLabelText('Họ tên')
    expect(nameInput).toHaveFocus()
    expect(nameInput).toHaveClass('uppercase')
    await userEvent.type(nameInput, 'nguyễn văn a')
    await userEvent.type(within(dialog).getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    expect(await screen.findByRole('row', { name: 'Sửa người thuê NGUYỄN VĂN A' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sentBody(fetchMock, 'POST', '/api/tenants')).toMatchObject({ fullName: 'NGUYỄN VĂN A' })
  })

  it('shows the API error inside the Thêm người thuê popup and keeps it open', async () => {
    mockApi({
      'GET /api/tenants': () => jsonResponse([]),
      'POST /api/tenants': () => jsonResponse({ message: 'Số CCCD phải gồm đúng 12 chữ số' }, 400),
    })
    render(<TenantsPage />)
    const dialog = await openCreate()
    await userEvent.type(within(dialog).getByLabelText('Họ tên'), 'An')
    await userEvent.type(within(dialog).getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Số CCCD phải gồm đúng 12 chữ số')
    expect(screen.getByRole('dialog', { name: 'Thêm người thuê' })).toBeInTheDocument()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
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

  it('edits a tenant in the drawer and saves the name in capitals with PUT', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([an]),
      'PUT /api/tenants/1': () => jsonResponse({ ...an, fullName: 'TRẦN AN', phone: '0911111111' }),
    })
    render(<TenantsPage />)
    await userEvent.click(await screen.findByText('0900000000'))

    const drawer = screen.getByRole('dialog', { name: 'Sửa người thuê AN' })
    const name = within(drawer).getByLabelText('Họ tên')
    expect(name).toHaveValue('AN')
    expect(name).toHaveClass('uppercase')
    await userEvent.clear(name)
    await userEvent.type(name, 'trần an')
    const phone = within(drawer).getByLabelText('Số điện thoại')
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
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('closes the drawer with Huỷ without saving', async () => {
    const fetchMock = mockApi({ 'GET /api/tenants': () => jsonResponse([an]) })
    render(<TenantsPage />)
    await userEvent.click(await screen.findByRole('row', { name: 'Sửa người thuê AN' }))

    const drawer = screen.getByRole('dialog', { name: 'Sửa người thuê AN' })
    await userEvent.type(within(drawer).getByLabelText('CCCD'), '123')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Huỷ' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('opens the drawer with Space on a focused row', async () => {
    mockApi({ 'GET /api/tenants': () => jsonResponse([an]) })
    render(<TenantsPage />)
    ;(await screen.findByRole('row', { name: 'Sửa người thuê AN' })).focus()

    await userEvent.keyboard(' ')

    expect(screen.getByRole('dialog', { name: 'Sửa người thuê AN' })).toBeInTheDocument()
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

  it('edits hometown and residence date in the drawer', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([an]),
      'PUT /api/tenants/1': () => jsonResponse({ ...an, hometown: 'Huế' }),
    })
    render(<TenantsPage />)

    await userEvent.click(await screen.findByRole('row', { name: 'Sửa người thuê AN' }))
    const drawer = screen.getByRole('dialog', { name: 'Sửa người thuê AN' })
    await userEvent.type(within(drawer).getByLabelText('Quê quán'), 'Huế')
    await typeDate(userEvent, within(drawer).getByLabelText('Tạm trú đến'), '2027-01-31')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Lưu' }))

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

  it('shows the API error inside the drawer', async () => {
    mockApi({
      'GET /api/tenants': () => jsonResponse([an]),
      'PUT /api/tenants/1': () => jsonResponse({ message: 'CCCD phải gồm đúng 12 chữ số' }, 400),
    })
    render(<TenantsPage />)
    await userEvent.click(await screen.findByRole('row', { name: 'Sửa người thuê AN' }))
    const drawer = screen.getByRole('dialog', { name: 'Sửa người thuê AN' })

    await userEvent.type(within(drawer).getByLabelText('CCCD'), '123{Enter}')

    expect(await within(drawer).findByRole('alert')).toHaveTextContent('CCCD phải gồm đúng 12 chữ số')
  })

  it('does not open the drawer from the vehicles or delete icon', async () => {
    mockApi({
      'GET /api/tenants': () => jsonResponse([an]),
      'GET /api/tenants/1/vehicles': () => jsonResponse([]),
    })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<TenantsPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá người thuê AN' }))
    expect(confirm).toHaveBeenCalledWith('Xoá người thuê AN? Xe và giấy tờ (ảnh CCCD…) của người này cũng bị xoá.')
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Xe của AN' }))
    expect(screen.getByRole('dialog', { name: 'Xe của AN' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Sửa người thuê AN' })).toBeNull()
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
    expect(button).toHaveTextContent('1')
    await userEvent.click(button)

    const dialog = screen.getByRole('dialog', { name: 'Xe của AN' })
    expect(await within(dialog).findByText('59X1-111.11')).toBeInTheDocument()

    // xoá xe trong hộp thoại thì số xe ở bảng cập nhật luôn
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá xe máy 59X1-111.11' }))
    await within(dialog).findByText('Chưa có xe nào')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Xe của AN' })).toHaveTextContent('0')
  })
})

describe('TenantsPage date inputs', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses Vietnamese date inputs', async () => {
    mockApi({ 'GET /api/tenants': () => jsonResponse([]) })
    render(<TenantsPage />)
    const dialog = await openCreate()

    expect(document.querySelector('input[type="date"], input[type="month"]')).toBeNull()
    const input = within(dialog).getByPlaceholderText('dd/mm/yyyy')
    await typeDate(userEvent, input, '2027-06-30')
    expect(input).toHaveValue('30/06/2027')
  })
})

describe('TenantsPage current room and stay', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const base = { phone: '0900000000', idNumber: null, hometown: null, vehicleCount: 0, temporaryResidenceUntil: null }
  const tenants = [
    { ...base, id: 1, fullName: 'AN' },
    { ...base, id: 2, fullName: 'BÌNH' },
  ]
  const anLivesInP101 = {
    tenantId: 1,
    fullName: 'AN',
    phone: '0900000000',
    roomId: 7,
    roomCode: 'P101',
    contractId: 3,
    role: 'HOLDER',
    moveInDate: '2026-10-05',
    temporaryResidenceUntil: null,
    vehicleCount: 0,
  }

  it('shows the room link and how long the tenant has lived there, "—" for tenants without a stay', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 9, 10, 0), toFake: ['Date'] })
    mockApi({
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/residents': () => jsonResponse([anLivesInP101]),
    })
    const onOpenRoom = vi.fn()
    render(<TenantsPage onOpenRoom={onOpenRoom} />)

    const anRow = await screen.findByRole('row', { name: 'Sửa người thuê AN' })
    const stay = await within(anRow).findByText('2 tháng 4 ngày')
    expect(stay.closest('td')).toHaveAttribute('data-label', 'Đã ở được')
    expect(within(anRow).getByText('Vào ở 05/10/2026')).toBeInTheDocument()

    const binhRow = screen.getByRole('row', { name: 'Sửa người thuê BÌNH' })
    expect(binhRow.querySelector('td[data-label="Phòng"]')).toHaveTextContent('—')
    expect(binhRow.querySelector('td[data-label="Đã ở được"]')).toHaveTextContent('—')

    // bấm mã phòng mở Chi tiết phòng, không mở khung sửa
    await userEvent.click(within(anRow).getByRole('button', { name: 'P101' }))
    expect(onOpenRoom).toHaveBeenCalledWith(7)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the tenant list and shows "–" in both columns when residents fail to load', async () => {
    mockApi({
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/residents': () => jsonResponse({ message: 'Lỗi máy chủ' }, 500),
    })
    render(<TenantsPage />)

    const anRow = await screen.findByRole('row', { name: 'Sửa người thuê AN' })
    await waitFor(() => expect(anRow.querySelector('td[data-label="Phòng"]')).toHaveTextContent('–'))
    expect(anRow.querySelector('td[data-label="Đã ở được"]')).toHaveTextContent('–')
    expect(screen.getByRole('row', { name: 'Sửa người thuê BÌNH' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
