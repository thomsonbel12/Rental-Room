import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

const navLabels = ['Phòng', 'Người thuê', 'Hợp đồng', 'Chỉ số điện nước', 'Hoá đơn', 'Cài đặt']

describe('App', () => {
  it('renders all six navigation buttons', () => {
    render(<App />)

    for (const label of navLabels) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
  })

  it('shows the page heading after clicking a nav button', async () => {
    render(<App />)

    await userEvent.click(screen.getByRole('button', { name: 'Hoá đơn' }))

    expect(screen.getByRole('heading', { name: 'Hoá đơn' })).toBeInTheDocument()
    expect(screen.getByText('Đang xây dựng')).toBeInTheDocument()
  })
})
