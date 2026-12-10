import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import RevenueChart from './RevenueChart'

const months = [
  { period: '2026-08', collected: 1_000_000, outstanding: 0 },
  { period: '2026-09', collected: 2_000_000, outstanding: 0 },
  { period: '2026-10', collected: 8_000_000, outstanding: 2_000_000 },
  { period: '2026-11', collected: 10_000_000, outstanding: 0 },
]

describe('RevenueChart', () => {
  // Cột tháng đang xem có thêm nhãn tổng; nhãn đó không được làm cột thấp đi
  it('gives months with equal totals the same column height, including the current month', () => {
    const { container } = render(<RevenueChart months={months} current="2026-11" />)

    const heights = Array.from(container.querySelectorAll<HTMLElement>('.chart-stack')).map((el) => el.style.height)
    expect(heights).toEqual(['10%', '20%', '100%', '100%'])
  })

  // Ô chú thích nằm trong khung biểu đồ: nửa trái neo trái, nửa phải neo phải (không tràn ngang trên điện thoại)
  it('anchors tooltips to the inner side of the chart', () => {
    const { container } = render(<RevenueChart months={months} current="2026-11" />)

    const anchors = Array.from(container.querySelectorAll('.chart-tip')).map((el) =>
      el.classList.contains('left-0') ? 'left' : el.classList.contains('right-0') ? 'right' : el.classList.contains('left-1/2') ? 'center' : 'none',
    )
    // thirds: left, centered, right (tipAnchor) — a tip never sticks out past the screen edge
    expect(anchors).toEqual(['left', 'left', 'center', 'right'])
  })
})
