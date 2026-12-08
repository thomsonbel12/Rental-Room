import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const navLabels = ['Phòng', 'Người thuê', 'Hợp đồng', 'Chỉ số điện nước', 'Hoá đơn', 'Cài đặt']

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
    await screen.findByRole('table')
  })

  it('renders all six navigation buttons', async () => {
    render(<App />)

    for (const label of navLabels) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
    // chờ trang Phòng tải xong để không còn cập nhật state sau khi test kết thúc
    expect(await screen.findByRole('table')).toBeInTheDocument()
  })

  it('marks only the open page button with aria-current="page"', async () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Phòng' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Hợp đồng' })).not.toHaveAttribute('aria-current')
    await screen.findByRole('table')

    await userEvent.click(screen.getByRole('button', { name: 'Hoá đơn' }))

    expect(screen.getByRole('button', { name: 'Hoá đơn' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Phòng' })).not.toHaveAttribute('aria-current')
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
    await screen.findByRole('table')
  })

  it('groups navigation under "Quản lý" and "Hằng tháng"', async () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
    expect(within(nav).getByText('Quản lý')).toBeInTheDocument()
    expect(within(nav).getByText('Hằng tháng')).toBeInTheDocument()
    await screen.findByRole('table')
  })
})
