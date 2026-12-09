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
    expect(document.querySelectorAll('.chart-legend i')).toHaveLength(2)
    expect(document.querySelector('.chart-legend')?.hasAttribute('aria-hidden')).toBe(false)
  })

  // Toàn tháng lỗ: trục 0 → -1.000.000; vạch 0 ở trên cùng chỉ một nhãn "0", đáy có nhãn mốc âm
  it('labels zero once and the bottom tick when every value is negative', () => {
    const { container } = render(
      <MonthBarChart
        series={[{ key: 'profit', label: 'Lãi / lỗ', colorClass: 'bg-chart-profit' }]}
        months={[{ period: '2026-01', values: { profit: -600_000 } }]}
        format={format}
        label={(p) => p.slice(5)}
        tableCaption="Bảng"
      />,
    )

    const ticks = Array.from(container.querySelectorAll('.chart-tick')).map((el) => el.textContent)
    expect(ticks).toEqual(['0', '-1000000'])
    const bar = container.querySelector<HTMLElement>('.chart-signed-bar')!
    expect(bar.style.top).toBe('0%')
    expect(parseFloat(bar.style.height)).toBeCloseTo(60)
  })

  // Tháng chưa tới (null): không vẽ cột, chú thích / nhãn đọc "chưa tới", bảng hiện "—"
  it('shows months without a value as not reached yet', () => {
    const { container } = render(
      <MonthBarChart
        series={[{ key: 'occupancy', label: 'Lấp đầy', colorClass: 'bg-primary' }]}
        months={[
          { period: '2026-11', values: { occupancy: 50 } },
          { period: '2026-12', values: { occupancy: null } },
        ]}
        format={(v) => `${v}%`}
        label={(p) => p.slice(5)}
        max={100}
        tableCaption="Lấp đầy"
      />,
    )

    expect(container.querySelectorAll('.chart-signed-bar')).toHaveLength(1)
    expect(screen.getByRole('img', { name: 'Tháng 12/2026: Lấp đầy chưa tới' })).toBeInTheDocument()
    const lastRow = screen.getByRole('table', { name: 'Lấp đầy' }).querySelectorAll('tbody tr')[1]
    expect(lastRow.querySelector('td.num')?.textContent).toBe('—chưa tới')
  })

  it('shows only a unit row (no series legend) for a single series and honours a fixed maximum', () => {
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

    // Hàng đơn vị chỉ để các thẻ biểu đồ cao bằng nhau: không có ô màu, không có tên chuỗi, ẩn với trình đọc màn hình
    const legend = container.querySelector('.chart-legend')
    expect(legend?.textContent).toBe('%')
    expect(legend?.getAttribute('aria-hidden')).toBe('true')
    expect(legend?.querySelector('i')).toBeNull()
    expect((container.querySelector('.chart-signed-bar') as HTMLElement).style.height).toBe('50%')
    expect(container.querySelector('.chart-tick')?.textContent).toBe('100%')
  })

  it('shows a custom unit for a single series', () => {
    const { container } = render(
      <MonthBarChart
        series={[{ key: 'rooms', label: 'Số phòng', colorClass: 'bg-primary' }]}
        months={[{ period: '2026-01', values: { rooms: 3 } }]}
        format={(v) => `${v} phòng`}
        label={(p) => p.slice(5)}
        unit="phòng"
        tableCaption="Số phòng"
      />,
    )

    expect(container.querySelector('.chart-legend')?.textContent).toBe('phòng')
  })
})
