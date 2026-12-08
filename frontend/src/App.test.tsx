import { render, screen } from '@testing-library/react'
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
})
