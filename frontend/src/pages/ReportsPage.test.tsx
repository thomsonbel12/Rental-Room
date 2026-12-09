import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { MonthReport, YearlyReportResponse } from '../api/types'
import { downloadCsv } from '../lib/csv'
import { formatVnd } from '../lib/format'
import ReportsPage from './ReportsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi } from './testUtils'

// Không tải file thật trong test: chỉ kiểm tên file + nội dung truyền cho downloadCsv
vi.mock('../lib/csv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/csv')>()),
  downloadCsv: vi.fn(),
}))

function months(year: number, over: Record<number, Partial<MonthReport>> = {}): MonthReport[] {
  return Array.from({ length: 12 }, (_, i) => ({
    period: `${year}-${String(i + 1).padStart(2, '0')}`,
    invoicedTotal: 0,
    paidTotal: 0,
    unpaidTotal: 0,
    expenseTotal: 0,
    profit: 0,
    occupiedRooms: 0,
    totalRooms: 2,
    occupancyPercent: 0,
    ...over[i + 1],
  }))
}

const report2026: YearlyReportResponse = {
  year: 2026,
  months: months(2026, {
    1: { invoicedTotal: 5_000_000, paidTotal: 3_000_000, unpaidTotal: 2_000_000, expenseTotal: 500_000, profit: 2_500_000, occupiedRooms: 2, occupancyPercent: 100 },
    2: { invoicedTotal: 4_000_000, paidTotal: 4_000_000, expenseTotal: 4_800_000, profit: -800_000, occupiedRooms: 1, occupancyPercent: 50 },
  }),
  rooms: [
    { roomId: 1, roomCode: 'P101', invoicedTotal: 4_000_000, paidTotal: 2_000_000, unpaidTotal: 2_000_000, monthsInvoiced: 2 },
    { roomId: 2, roomCode: 'P102', invoicedTotal: 5_000_000, paidTotal: 5_000_000, unpaidTotal: 0, monthsInvoiced: 2 },
  ],
  totals: {
    invoicedTotal: 9_000_000,
    paidTotal: 7_000_000,
    unpaidTotal: 2_000_000,
    expenseTotal: 5_300_000,
    profit: 1_700_000,
    averageOccupancyPercent: 63,
  },
}

const empty2025: YearlyReportResponse = {
  year: 2025,
  months: months(2025),
  rooms: [{ roomId: 1, roomCode: 'P101', invoicedTotal: 0, paidTotal: 0, unpaidTotal: 0, monthsInvoiced: 0 }],
  totals: { invoicedTotal: 0, paidTotal: 0, unpaidTotal: 0, expenseTotal: 0, profit: 0, averageOccupancyPercent: 0 },
}

function statValue(label: string): string {
  const stats = screen.getByRole('region', { name: /^Số liệu năm/ })
  const stat = within(stats).getByText(label).closest('.stat') as HTMLElement
  return stat.querySelector('.stat-value')?.textContent ?? ''
}

describe('ReportsPage', () => {
  it('shows loading, then the year summary, charts and the rooms table sorted by paid total', async () => {
    mockApi({ 'GET /api/reports/yearly?year=2026': () => jsonResponse(report2026) })
    const onOpenRoom = vi.fn()
    render(<ReportsPage initialYear={2026} onOpenRoom={onOpenRoom} />)

    expect(screen.getByText('Đang tải...')).toBeInTheDocument()
    expect(await screen.findByText('Doanh thu đã thu')).toBeInTheDocument()

    expect(statValue('Doanh thu đã thu')).toBe(formatVnd(7_000_000))
    expect(statValue('Còn nợ')).toBe(formatVnd(2_000_000))
    expect(statValue('Chi phí')).toBe(formatVnd(5_300_000))
    expect(statValue('Lãi / lỗ')).toBe(formatVnd(1_700_000))
    expect(statValue('Lấp đầy TB')).toBe('63%')

    // Biểu đồ: mỗi tháng một cột có nhãn đọc màn hình, nhãn trục ngắn T1..T12
    expect(screen.getAllByRole('img', { name: /^Tháng 02\/2026: Chi phí/ })).toHaveLength(1)
    expect(screen.getByRole('img', { name: /^Tháng 02\/2026: Chi phí .*Lãi \/ lỗ -800\.000/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Tháng 01\/2026: Lấp đầy 100%/ })).toBeInTheDocument()
    expect(screen.getAllByText('T12').length).toBeGreaterThanOrEqual(3)

    const roomsTable = screen.getByRole('table', { name: 'Doanh thu theo phòng năm 2026' })
    const { labels, headers } = cellLabelsMatchHeaders(roomsTable)
    expect(labels).toEqual(headers)
    const codes = () =>
      within(roomsTable)
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell')[0].textContent)
    expect(codes()).toEqual(['P102', 'P101'])

    const user = userEvent.setup()
    await user.click(within(roomsTable).getByRole('button', { name: /Đã thu/ }))
    expect(codes()).toEqual(['P101', 'P102'])
    expect(within(roomsTable).getByRole('columnheader', { name: /Đã thu/ })).toHaveAttribute('aria-sort', 'ascending')

    await user.click(within(roomsTable).getByRole('button', { name: 'Sắp xếp theo Còn nợ' }))
    expect(codes()).toEqual(['P101', 'P102'])
    expect(within(roomsTable).getByRole('columnheader', { name: /Còn nợ/ })).toHaveAttribute('aria-sort', 'descending')
    expect(within(roomsTable).getByRole('columnheader', { name: /Đã thu/ })).not.toHaveAttribute('aria-sort')
    await user.click(within(roomsTable).getByRole('button', { name: 'Sắp xếp theo Phòng' }))
    expect(codes()).toEqual(['P101', 'P102'])
    await user.click(within(roomsTable).getByRole('button', { name: 'Sắp xếp theo Phòng' }))
    expect(codes()).toEqual(['P102', 'P101'])

    await user.click(within(roomsTable).getByRole('button', { name: 'P101' }))
    expect(onOpenRoom).toHaveBeenCalledWith(1)
  })

  // Điện thoại: tiêu đề cột bị ẩn nên nút sắp xếp ẩn hẳn (không focus được), thay bằng ô "Sắp xếp" trên đầu thẻ
  it('offers a sort select for phones and hides the header sort buttons there', async () => {
    mockApi({ 'GET /api/reports/yearly?year=2026': () => jsonResponse(report2026) })
    render(<ReportsPage initialYear={2026} />)
    await screen.findByText('Doanh thu đã thu')
    const card = screen.getByRole('region', { name: 'Theo phòng' })
    const roomsTable = within(card).getByRole('table')
    for (const button of within(roomsTable).getAllByRole('button', { name: /^Sắp xếp theo/ })) {
      expect(button).toHaveClass('max-sm:hidden')
    }
    const select = within(card).getByRole('combobox', { name: 'Sắp xếp' })
    expect(select.closest('label')).toHaveClass('sm:hidden')
    expect(select).toHaveValue('paid-desc')

    const user = userEvent.setup()
    await user.selectOptions(select, 'unpaid-desc')
    const codes = within(roomsTable)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0].textContent)
    expect(codes).toEqual(['P101', 'P102'])
    expect(within(roomsTable).getByRole('columnheader', { name: /Còn nợ/ })).toHaveAttribute('aria-sort', 'descending')
  })

  // Năm sau: tháng chưa tới không phải 0% lấp đầy
  it('shows months not reached yet as "chưa tới" in the occupancy chart, table and CSV', async () => {
    const nextYear: YearlyReportResponse = {
      ...report2026,
      year: 2027,
      months: months(2027, {
        1: { invoicedTotal: 1_000_000, paidTotal: 1_000_000, profit: 1_000_000, occupancyPercent: null },
        2: { occupancyPercent: null },
      }).map((m) => ({ ...m, occupancyPercent: null })),
    }
    mockApi({ 'GET /api/reports/yearly?year=2027': () => jsonResponse(nextYear) })
    render(<ReportsPage initialYear={2027} />)

    expect(await screen.findByRole('img', { name: 'Tháng 05/2027: Lấp đầy chưa tới' })).toBeInTheDocument()
    const occupancy = screen.getByRole('table', { name: 'Tỷ lệ lấp đầy theo tháng năm 2027' })
    expect(occupancy.querySelector('tbody td.num')?.textContent).toBe('—chưa tới')

    const user = userEvent.setup()
    await user.click(within(screen.getByRole('region', { name: 'Doanh thu theo tháng' })).getByRole('button', { name: 'Xuất CSV' }))
    const csv = vi.mocked(downloadCsv).mock.lastCall?.[1] ?? ''
    expect(csv.split('\r\n')[1]).toBe('2027-01,1000000,1000000,0,0,1000000,0,2,')
  })

  it('retries a failed load', async () => {
    let calls = 0
    mockApi({
      'GET /api/reports/yearly?year=2026': () =>
        ++calls === 1 ? jsonResponse({ message: 'Không kết nối được máy chủ' }, 500) : jsonResponse(report2026),
    })
    render(<ReportsPage initialYear={2026} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Doanh thu đã thu')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(calls).toBe(2)
  })

  it('says so instead of an empty expense / profit chart when nothing was spent or collected', async () => {
    const unpaidOnly: YearlyReportResponse = {
      ...report2026,
      months: months(2026, { 3: { invoicedTotal: 1_000_000, unpaidTotal: 1_000_000, occupiedRooms: 1, occupancyPercent: 50 } }),
    }
    mockApi({ 'GET /api/reports/yearly?year=2026': () => jsonResponse(unpaidOnly) })
    render(<ReportsPage initialYear={2026} />)

    expect(await screen.findByText('Năm 2026 chưa có khoản chi hay tiền đã thu.')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Chi phí/ })).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Tháng 03\/2026: Lấp đầy 50%/ })).toBeInTheDocument()
  })

  it('shows the API error message', async () => {
    mockApi({ 'GET /api/reports/yearly?year=2026': () => jsonResponse({ message: 'Năm phải từ 2000 đến 2100' }, 400) })
    render(<ReportsPage initialYear={2026} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Năm phải từ 2000 đến 2100')
    expect(screen.queryByText('Đang tải...')).not.toBeInTheDocument()
  })

  it('refetches when the year changes (previous button and select) and shows the empty state', async () => {
    const fetchMock = mockApi({
      'GET /api/reports/yearly?year=2026': () => jsonResponse(report2026),
      'GET /api/reports/yearly?year=2025': () => jsonResponse(empty2025),
      'GET /api/reports/yearly?year=2024': () => jsonResponse({ ...empty2025, year: 2024, months: months(2024) }),
    })
    render(<ReportsPage initialYear={2026} />)
    await screen.findByText('Doanh thu đã thu')
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Năm trước' }))
    expect(await screen.findByText(/Năm 2025 chưa có hoá đơn, khoản chi hay hợp đồng nào/)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Năm' })).toHaveValue('2025')
    const monthsCard = screen.getByRole('region', { name: 'Doanh thu theo tháng' })
    expect(within(monthsCard).getByRole('button', { name: 'Xuất CSV' })).toBeDisabled()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Năm' }), '2024')
    expect(await screen.findByText(/Năm 2024 chưa có/)).toBeInTheDocument()
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/reports/yearly?year=2026',
      '/api/reports/yearly?year=2025',
      '/api/reports/yearly?year=2024',
    ])
  })

  it('exports the months and the rooms tables as CSV', async () => {
    mockApi({ 'GET /api/reports/yearly?year=2026': () => jsonResponse(report2026) })
    render(<ReportsPage initialYear={2026} />)
    await screen.findByText('Doanh thu đã thu')
    const user = userEvent.setup()

    await user.click(within(screen.getByRole('region', { name: 'Doanh thu theo tháng' })).getByRole('button', { name: 'Xuất CSV' }))
    expect(downloadCsv).toHaveBeenLastCalledWith('bao-cao-thang-2026.csv', expect.any(String))
    const monthsCsv = vi.mocked(downloadCsv).mock.lastCall?.[1] ?? ''
    expect(monthsCsv.split('\r\n')[1]).toBe('2026-01,5000000,3000000,2000000,500000,2500000,2,2,100')
    expect(monthsCsv.split('\r\n')).toHaveLength(14)

    await user.click(within(screen.getByRole('region', { name: 'Theo phòng' })).getByRole('button', { name: 'Xuất CSV' }))
    expect(downloadCsv).toHaveBeenLastCalledWith('bao-cao-phong-2026.csv', expect.any(String))
    const roomsCsv = vi.mocked(downloadCsv).mock.lastCall?.[1] ?? ''
    expect(roomsCsv.split('\r\n').slice(1)).toEqual(['P102,2,5000000,5000000,0', 'P101,2,4000000,2000000,2000000'])
  })
})
