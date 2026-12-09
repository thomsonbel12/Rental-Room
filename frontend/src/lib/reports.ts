// Hàm thuần cho trang Báo cáo năm (src/pages/ReportsPage.tsx).
import type { MonthReport, Period, RoomReport, YearlyReportResponse } from '../api/types'
import type { RevenueMonth } from '../components/RevenueChart'

// Khớp kiểm tra ở backend (ReportService): năm ngoài khoảng này → 400
export const REPORT_MIN_YEAR = 2000
export const REPORT_MAX_YEAR = 2100

export type SortDirection = 'asc' | 'desc'

/** Nhãn tháng ngắn trên trục biểu đồ: '2026-03' → 'T3'. */
export function monthLabel(period: Period): string {
  return `T${Number(period.slice(5, 7))}`
}

/** Dữ liệu cho RevenueChart: Đã thu = hoá đơn PAID, Còn nợ = phần chưa thu (theo tháng hoá đơn). */
export function revenueMonths(months: MonthReport[]): RevenueMonth[] {
  return months.map((m) => ({ period: m.period, collected: m.paidTotal, outstanding: m.unpaidTotal }))
}

/** Bảng theo phòng: theo tiền đã thu (bằng nhau thì theo mã phòng). Trả mảng mới. */
export function sortRooms(rooms: RoomReport[], direction: SortDirection): RoomReport[] {
  const sign = direction === 'asc' ? 1 : -1
  return [...rooms].sort((a, b) => sign * (a.paidTotal - b.paidTotal) || a.roomCode.localeCompare(b.roomCode))
}

/** Các năm trong ô chọn năm (mới nhất trước): năm sau, năm nay và 10 năm trước, luôn có năm đang chọn; trong 2000..2100. */
export function yearOptions(selected: number, current: number): number[] {
  const newest = Math.min(REPORT_MAX_YEAR, Math.max(current + 1, selected))
  const oldest = Math.max(REPORT_MIN_YEAR, Math.min(current - 10, selected))
  const years: number[] = []
  for (let y = newest; y >= oldest; y--) years.push(y)
  return years
}

/** Năm chưa có gì để báo cáo: không tháng nào có hoá đơn, khoản chi hay phòng có người thuê. */
export function isEmptyReport(report: YearlyReportResponse): boolean {
  return report.months.every((m) => m.invoicedTotal === 0 && m.expenseTotal === 0 && m.occupiedRooms === 0)
}