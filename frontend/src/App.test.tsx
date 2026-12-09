import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { pickMonth } from './pages/testUtils'

const navLabels = [
  'Tổng quan',
  'Phòng',
  'Người thuê',
  'Người đang ở',
  'Xe trong trọ',
  'Hợp đồng',
  'Chỉ số điện nước',
  'Hoá đơn',
  'Thu chi',
  'Sửa chữa',
  'Cài đặt',
]
// Trang Tổng quan (mặc định) khi API trả danh sách rỗng — dấu hiệu trang đã tải xong
const DASHBOARD_LOADED = 'Không còn hoá đơn nào chưa thu từ các tháng trước.'

// API giả có một phòng P101 (các danh sách khác rỗng) để mở được trang Chi tiết phòng
function stubFetchWithOneRoom() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/rooms') {
        return new Response(JSON.stringify([{ id: 1, code: 'P101', monthlyRent: 2500000, note: null }]))
      }
      if (url === '/api/settings/billing') {
        return new Response(JSON.stringify({ electricityPrice: 3500, waterPrice: 15000, fixedFees: [] }))
      }
      if (url.startsWith('/api/readings?period=')) {
        const row = { roomId: 1, roomCode: 'P101', tenantName: 'An', previousElectricity: 100, previousWater: 10 }
        return new Response(JSON.stringify([{ ...row, electricity: null, water: null, locked: false }]))
      }
      return new Response('[]')
    }),
  )
}

describe('App room detail', () => {
  beforeEach(stubFetchWithOneRoom)

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it('opens the room detail from the rooms list and goes back', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Phòng' }))

    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))

    expect(await screen.findByRole('heading', { name: 'Phòng P101' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Phòng' })).toHaveAttribute('aria-current', 'page')
    await screen.findByText('Phòng chưa có hoá đơn nào')

    await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }))

    expect(await screen.findByRole('button', { name: 'P101' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Phòng P101' })).not.toBeInTheDocument()
  })

  it('goes back to the readings page with the same month and freshly loaded data', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Chỉ số điện nước' }))
    await pickMonth(userEvent, await screen.findByLabelText('Tháng'), '2026-10')
    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))
    await screen.findByRole('heading', { name: 'Phòng P101' })
    const fetchMock = vi.mocked(fetch)
    const loadsOfOctober = () =>
      fetchMock.mock.calls.filter(([url]) => url === '/api/readings?period=2026-10').length
    const before = loadsOfOctober()

    await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }))

    // vẫn tháng 10 như lúc rời đi, và tải lại để thấy chỉ số / hoá đơn vừa làm ở trang phòng
    expect(await screen.findByLabelText('Tháng')).toHaveTextContent('Tháng 10/2026')
    await waitFor(() => expect(loadsOfOctober()).toBe(before + 1))
  })

  it('goes back to the dashboard with the same month after opening a room', async () => {
    render(<App />)
    await pickMonth(userEvent, await screen.findByLabelText('Tháng'), '2026-10')
    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))
    await screen.findByRole('heading', { name: 'Phòng P101' })

    await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Tổng quan' })).toBeInTheDocument()
    expect(await screen.findByLabelText('Tháng')).toHaveTextContent('Tháng 10/2026')
  })

  it('leaves the room detail when choosing another page in the sidebar', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))
    await screen.findByText('Phòng chưa có hoá đơn nào')

    await userEvent.click(screen.getByRole('button', { name: 'Phòng' }))

    expect(await screen.findByRole('button', { name: 'P101' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Phòng P101' })).not.toBeInTheDocument()
  })

  it('keeps the caller month when a room is opened from the global search', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Chỉ số điện nước' }))
    await pickMonth(userEvent, await screen.findByLabelText('Tháng'), '2026-10')
    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))
    await screen.findByRole('heading', { name: 'Phòng P101' })

    const search = screen.getByRole('combobox', { name: 'Tìm phòng, người thuê, biển số' })
    await userEvent.type(search, 'p101')
    await screen.findByRole('option', { name: /P101/ })
    await userEvent.keyboard('{Enter}')
    await screen.findByText('Phòng chưa có hoá đơn nào')
    await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }))

    expect(await screen.findByLabelText('Tháng')).toHaveTextContent('Tháng 10/2026')
  })

  it('opens the settings page from the room detail', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'P101' }))
    await screen.findByText('Phòng chưa có hoá đơn nào')

    await userEvent.click(await screen.findByRole('button', { name: 'Sửa phí ở Cài đặt' }))

    expect(screen.getByRole('button', { name: 'Cài đặt' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('heading', { name: 'Phòng P101' })).not.toBeInTheDocument()
  })
})

describe('App links', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('opens the residents page from the dashboard card', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response('[]')))
    render(<App />)
    await screen.findByText(DASHBOARD_LOADED)

    await userEvent.click(screen.getByRole('button', { name: 'Xem danh sách người đang ở' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Người đang ở' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Người đang ở' })).toHaveAttribute('aria-current', 'page')
    await screen.findByText(/Chưa có ai đang ở/)
  })

  it('opens a tenant profile from the global search and a room from the profile', async () => {
    const tenant = { id: 7, fullName: 'NGUYỄN VĂN ĐỨC', phone: '0901', idNumber: null, hometown: null, temporaryResidenceUntil: null, vehicleCount: 0 }
    const member = { id: 1, tenantId: 7, fullName: tenant.fullName, role: 'HOLDER', moveInDate: '2026-01-01', moveOutDate: null }
    const contract = { id: 1, roomId: 1, roomCode: 'P101', tenantId: 7, tenantName: tenant.fullName, startDate: '2026-01-01', endDate: null, monthlyRent: 1, deposit: 1, startElectricity: 0, startWater: 0, status: 'ACTIVE', expectedEndDate: null, occupants: [], members: [member], undoableChange: null, depositRefundedToId: null, depositRefundedToName: null, depositRefundedDate: null, earliestEndDate: null }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url === '/api/tenants') return new Response(JSON.stringify([tenant]))
        if (url === '/api/contracts') return new Response(JSON.stringify([contract]))
        if (url === '/api/rooms') return new Response(JSON.stringify([{ id: 1, code: 'P101', monthlyRent: 1, note: null }]))
        if (url === '/api/settings/billing') return new Response(JSON.stringify({ electricityPrice: 1, waterPrice: 1, fixedFees: [] }))
        return new Response('[]')
      }),
    )
    render(<App />)
    await screen.findByText(DASHBOARD_LOADED)

    await userEvent.keyboard('/')
    const search = screen.getByRole('combobox', { name: 'Tìm phòng, người thuê, biển số' })
    expect(search).toHaveFocus()
    await userEvent.type(search, 'duc')
    await screen.findByRole('option', { name: /NGUYỄN VĂN ĐỨC/ })
    await userEvent.keyboard('{Enter}')

    const profile = await screen.findByRole('dialog', { name: 'Hồ sơ NGUYỄN VĂN ĐỨC' })
    await userEvent.click(within(within(profile).getByRole('list', { name: 'Các lần ở' })).getByRole('button', { name: 'P101' }))

    expect(await screen.findByRole('heading', { name: 'Phòng P101' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await screen.findByText('Phòng chưa có hoá đơn nào')
  })

  it('opens the maintenance page with the request chosen in the global search', async () => {
    const repair = { id: 5, roomId: null, roomCode: null, title: 'Đèn cầu thang', description: null, status: 'OPEN', reportedDate: '2026-12-01', resolvedDate: null, cost: null, expenseId: null }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url === '/api/maintenance') return new Response(JSON.stringify([repair]))
        return new Response('[]')
      }),
    )
    render(<App />)
    await screen.findByText(DASHBOARD_LOADED)

    const search = screen.getByRole('combobox', { name: 'Tìm phòng, người thuê, biển số' })
    await userEvent.type(search, 'den cau')
    await userEvent.click(await screen.findByRole('option', { name: /Đèn cầu thang/ }))

    expect(screen.getByRole('button', { name: 'Sửa chữa' })).toHaveAttribute('aria-current', 'page')
    const drawer = await screen.findByRole('dialog', { name: 'Sửa phiếu sửa chữa' })
    expect(within(drawer).getByDisplayValue('Đèn cầu thang')).toBeInTheDocument()
  })
})

describe('App', () => {
  beforeEach(() => {
    // Trang Phòng (mặc định) gọi API khi mount
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => new Response('[]', { status: 200 })),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    // App lưu theme vào localStorage và <html>; dọn để test sau bắt đầu từ trạng thái sạch
    localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it('collapses the desktop sidebar to an icon rail and remembers it', async () => {
    render(<App />)
    const toggle = screen.getByRole('button', { name: 'Thu gọn menu' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(toggle)

    const expand = screen.getByRole('button', { name: 'Mở rộng menu' })
    expect(expand).toHaveAttribute('aria-expanded', 'false')
    expect(JSON.parse(localStorage.getItem('rental-room.sidebar') ?? '{}')).toMatchObject({ collapsed: true })
    // dải icon: tên mục vẫn là tên nút (chữ sr-only); chú thích nổi (aria-hidden) hiện cả khi focus bàn phím
    const invoices = screen.getByRole('button', { name: 'Hoá đơn' })
    expect(invoices.querySelector('.rail-tip[aria-hidden="true"]')).toHaveTextContent('Hoá đơn')
    expect(screen.getByRole('button', { name: 'Giao diện tối' }).querySelector('.rail-tip')).toHaveTextContent('Giao diện tối')
    expect(expand.querySelector('.rail-tip')).toHaveTextContent('Mở rộng menu')
    expect(document.querySelector('.app-main')).toHaveClass('lg:pl-[4.75rem]')
    await screen.findByText(DASHBOARD_LOADED)
  })

  it('starts collapsed when the choice was saved', async () => {
    localStorage.setItem('rental-room.sidebar', JSON.stringify({ collapsed: true, closedGroups: [] }))
    render(<App />)
    expect(screen.getByRole('button', { name: 'Mở rộng menu' })).toBeInTheDocument()
    await screen.findByText(DASHBOARD_LOADED)
  })

  it('folds a menu group but keeps the open page visible', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Hoá đơn' }))
    const monthly = screen.getByRole('button', { name: 'Hằng tháng' })
    expect(monthly).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(monthly)

    expect(monthly).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Hoá đơn' })).toBeInTheDocument() // trang đang mở
    expect(screen.queryByRole('button', { name: 'Thu chi' })).toBeNull()
    expect(JSON.parse(localStorage.getItem('rental-room.sidebar') ?? '{}')).toMatchObject({ closedGroups: ['Hằng tháng'] })

    await userEvent.click(screen.getByRole('button', { name: 'Quản lý' }))
    expect(screen.queryByRole('button', { name: 'Phòng' })).toBeNull()
    await userEvent.click(monthly)
    expect(screen.getByRole('button', { name: 'Thu chi' })).toBeInTheDocument()
    await screen.findByText('Chưa có hoá đơn tháng này')
  })

  it('toggles the dark theme from the sidebar and remembers it', async () => {
    render(<App />)
    const toggle = screen.getByRole('button', { name: 'Giao diện tối' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('rental-room-theme')).toBe('dark')
    await userEvent.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('light')
    await screen.findByText(DASHBOARD_LOADED)
  })

  it('opens on the dashboard', async () => {
    render(<App />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Tổng quan' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page')
    await screen.findByText(DASHBOARD_LOADED)
  })

  it('renders all ten navigation buttons', async () => {
    render(<App />)

    for (const label of navLabels) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
    // chờ trang Tổng quan tải xong để không còn cập nhật state sau khi test kết thúc
    expect(await screen.findByText(DASHBOARD_LOADED)).toBeInTheDocument()
  })

  it('marks only the open page button with aria-current="page"', async () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Hợp đồng' })).not.toHaveAttribute('aria-current')
    await screen.findByText(DASHBOARD_LOADED)

    await userEvent.click(screen.getByRole('button', { name: 'Hoá đơn' }))

    expect(screen.getByRole('button', { name: 'Hoá đơn' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Tổng quan' })).not.toHaveAttribute('aria-current')
    await screen.findByText('Chưa có hoá đơn tháng này')
  })

  it('shows the page heading after clicking a nav button', async () => {
    render(<App />)

    await userEvent.click(screen.getByRole('button', { name: 'Hoá đơn' }))

    expect(screen.getByRole('heading', { name: 'Hoá đơn' })).toBeInTheDocument()
    // chờ trang Hoá đơn tải xong (API giả trả danh sách rỗng)
    expect(await screen.findByText('Chưa có hoá đơn tháng này')).toBeInTheDocument()
  })

  it('opens the drawer with the menu button and closes it after choosing a page', async () => {
    render(<App />)
    const menu = screen.getByRole('button', { name: 'Mở menu' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Hoá đơn' }))
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('heading', { name: 'Hoá đơn' })).toBeInTheDocument()
    await screen.findByText('Chưa có hoá đơn tháng này')
  })

  it('closes the drawer with Escape and returns focus to the menu button', async () => {
    render(<App />)
    const menu = screen.getByRole('button', { name: 'Mở menu' })
    await userEvent.click(menu)
    // mở ngăn kéo thì focus vào trong (nút Đóng menu), nên việc trả focus ở dưới mới có ý nghĩa
    expect(screen.getByRole('button', { name: 'Đóng menu' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveFocus()
    await screen.findByText(DASHBOARD_LOADED)
  })

  it('groups navigation under "Quản lý" and "Hằng tháng"', async () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
    expect(within(nav).getByText('Quản lý')).toBeInTheDocument()
    expect(within(nav).getByText('Hằng tháng')).toBeInTheDocument()
    await screen.findByText(DASHBOARD_LOADED)
  })
})
