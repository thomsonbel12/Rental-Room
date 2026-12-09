import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import MonthBarChart from './MonthBarChart'

const series = [
  { key: 'expense', label: 'Chi phí', colorClass: 'bg-chart-expense' },
  { key: 'profit', label: 'Lãi / lỗ', colorClass: 'bg-chart-profit' },
]
const format = (v: number) => String(v)

describe('MonthBarChart', () => {
  // Trục 2.000.000 → -1.000.000 (span 3 triệu): vạch 0 ở 1/3 từ đáy; cột dương mọc lên, cột âm đi xuống từ vạch 0
  it('draws positive bars up from zero and negative bars down from it, on one axis', () => {
    const { container } = render(
      <MonthBarChart
        series={series}
        months={[
          { period: '2026-01', values: { expense: 1_500_000, profit: -600_000 } },
          { period: '2026-02', values: { expense: 0, profit: 1_200_000 } },
        ]}
        format={format}
        label={(p) => p.slice(5)}
        tableCaption="Bảng"
      />,
    )

    const bars = Array.from(container.querySelectorAll<HTMLElement>('.chart-signed-bar')).map((el) => ({
      bottom: el.style.bottom,
      top: el.style.top,
      height: el.style.height,
    }))
    const third = 100 / 3
    expect(bars).toHaveLength(3) // zero values draw nothing
    expect(parseFloat(bars[0].bottom)).toBeCloseTo(third)
    expect(parseFloat(bars[0].height)).toBeCloseTo(50)
    expect(parseFloat(bars[1].top)).toBeCloseTo(100 - third)
    expect(parseFloat(bars[1].height)).toBeCloseTo(20)
    expect(parseFloat(bars[2].height)).toBeCloseTo(40)
    expect(container.querySelector('.chart-zero')).not.toBeNull()
  })

  it('has a legend for two series, readable columns and a table view', () => {
    render(
      <MonthBarChart
        series={series}
        months={[{ period: '2026-01', values: { expense: 5, profit: -2 } }]}
        format={format}
        label={(p) => p.slice(5)}
        tableCaption="Chi phí và lãi lỗ"
      />,
    )

    expect(screen.getByRole('img', { name: 'Tháng 01/2026: Chi phí 5, Lãi / lỗ -2' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Chi phí và lãi lỗ' })).toBeInTheDocument()
    expect(document.querySelector('.chart-legend')?.textContent).toBe('Chi phíLãi / lỗ')
  })

  it('has no legend for a single series and honours a fixed maximum', () => {
    const { container } = render(
      <MonthBarChart
        series={[{ key: 'occupancy', label: 'Lấp đầy', colorClass: 'bg-primary' }]}
        months={[{ period: '2026-01', values: { occupancy: 50 } }]}
        format={(v) => `${v}%`}
        label={(p) => p.slice(5)}
        max={100}
        tableCaption="Lấp đầy"
      />,
    )

    expect(container.querySelector('.chart-legend')).toBeNull()
    expect((container.querySelector('.chart-signed-bar') as HTMLElement).style.height).toBe('50%')
    expect(container.querySelector('.chart-tick')?.textContent).toBe('100%')
  })
})
