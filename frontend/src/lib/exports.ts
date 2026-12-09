// Nội dung các file CSV "Xuất CSV" (hàm thuần, trang chỉ việc tải dữ liệu rồi gọi downloadCsv).
import type {
  CurrentVehicleResponse,
  ExpenseResponse,
  InvoiceDetail,
  InvoiceLineResponse,
  InvoiceSummary,
  MonthReport,
  ResidentResponse,
  RoomReport,
  YearlyReportResponse,
} from '../api/types'
import { csvDate, toCsv } from './csv'
import { profitAndLoss } from './dashboard'
import { EXPENSE_CATEGORY_LABELS } from './expenses'
import { ROLE_LABELS } from './residents'
import { VEHICLE_TYPE_LABELS } from './vehicles'

// Dòng phí xe trên hoá đơn là FIXED_FEE với mô tả do backend đặt (VehicleFeeService.describe):
// "Gửi xe máy 59X1-123.45", "Gửi xe đạp", "Gửi ô tô …", "Gửi xe …" (loại Khác). Hoá đơn không lưu nguồn của dòng phí,
// nên đây là cách duy nhất để tách phí xe khỏi phí chung / phí riêng phòng.
const VEHICLE_FEE = /^Gửi (xe máy|xe đạp|ô tô|xe)( |$)/

function isVehicleFee(line: InvoiceLineResponse): boolean {
  // "Gửi xe hộ" không phải phí xe: sau "Gửi xe" phải là hết chuỗi hoặc biển số (khoảng trắng rồi ký tự có số)
  if (line.type !== 'FIXED_FEE') return false
  const match = VEHICLE_FEE.exec(line.description)
  if (!match) return false
  const rest = line.description.slice(match[0].length)
  return rest === '' || /\d/.test(rest)
}

/** Tiền từng phần của hoá đơn: điện, nước, tiền phòng, phí khác (phí chung + phí riêng phòng), phí gửi xe. */
export function invoiceAmounts(lines: InvoiceLineResponse[]) {
  const amounts = { electricity: 0, water: 0, rent: 0, otherFees: 0, vehicleFees: 0 }
  for (const line of lines) {
    if (line.type === 'ELECTRICITY') amounts.electricity += line.amount
    else if (line.type === 'WATER') amounts.water += line.amount
    else if (line.type === 'RENT') amounts.rent += line.amount
    else if (isVehicleFee(line)) amounts.vehicleFees += line.amount
    else amounts.otherFees += line.amount
  }
  return amounts
}

export function invoicesCsv(invoices: InvoiceDetail[]): string {
  const rows = invoices.map((invoice) => ({ invoice, amounts: invoiceAmounts(invoice.lines) }))
  return toCsv(rows, [
    { header: 'Phòng', value: (r) => r.invoice.roomCode },
    { header: 'Người thuê', value: (r) => r.invoice.tenantName },
    { header: 'Tiền điện', value: (r) => r.amounts.electricity },
    { header: 'Tiền nước', value: (r) => r.amounts.water },
    { header: 'Tiền phòng', value: (r) => r.amounts.rent },
    { header: 'Phí khác', value: (r) => r.amounts.otherFees },
    { header: 'Phí gửi xe', value: (r) => r.amounts.vehicleFees },
    { header: 'Tổng', value: (r) => r.invoice.total },
    { header: 'Trạng thái', value: (r) => (r.invoice.status === 'PAID' ? 'Đã thu' : 'Chưa thu') },
    { header: 'Ngày thu', value: (r) => csvDate(r.invoice.paidAt) },
  ])
}

interface ExpenseRow {
  date: string
  category: string
  description: string
  amount: number | null
}

/** Khoản chi của tháng, một dòng trống, rồi khối tổng: tiền đã thu, tổng chi, lãi / lỗ (như ô Lãi / lỗ ở Tổng quan). */
export function expensesCsv(expenses: ExpenseResponse[], invoices: InvoiceSummary[]): string {
  const money = profitAndLoss(invoices, expenses)
  const summary = (description: string, amount: number): ExpenseRow => ({ date: '', category: '', description, amount })
  const rows: ExpenseRow[] = [
    ...expenses.map((e) => ({
      date: csvDate(e.date),
      category: EXPENSE_CATEGORY_LABELS[e.category],
      description: e.description,
      amount: e.amount,
    })),
    { date: '', category: '', description: '', amount: null },
    summary('Tiền đã thu (hoá đơn)', money.collected),
    summary('Tổng chi', money.spent),
    summary('Lãi / lỗ', money.profit),
  ]
  return toCsv(rows, [
    { header: 'Ngày', value: (r) => r.date },
    { header: 'Loại', value: (r) => r.category },
    { header: 'Nội dung', value: (r) => r.description },
    { header: 'Số tiền', value: (r) => r.amount },
  ])
}

export function residentsCsv(residents: ResidentResponse[]): string {
  return toCsv(residents, [
    { header: 'Tên', value: (r) => r.fullName },
    { header: 'SĐT', value: (r) => r.phone },
    { header: 'Phòng', value: (r) => r.roomCode },
    { header: 'Vai trò', value: (r) => ROLE_LABELS[r.role] },
    { header: 'Ngày vào', value: (r) => csvDate(r.moveInDate) },
    { header: 'Tạm trú đến', value: (r) => csvDate(r.temporaryResidenceUntil) },
    { header: 'Số xe', value: (r) => r.vehicleCount },
  ])
}

export function vehiclesCsv(vehicles: CurrentVehicleResponse[]): string {
  return toCsv(vehicles, [
    { header: 'Loại', value: (v) => VEHICLE_TYPE_LABELS[v.type] },
    { header: 'Biển số', value: (v) => v.plate },
    { header: 'Chủ xe', value: (v) => v.ownerName },
    { header: 'Phòng', value: (v) => v.roomCode },
    { header: 'Phí/tháng', value: (v) => v.monthlyFee },
    { header: 'Ghi chú', value: (v) => v.note },
  ])
}

// Một dòng của bao-cao-thang-YYYY.csv: một tháng, hoặc dòng "Cả năm" (không có số phòng: cộng số phòng các tháng không có nghĩa)
interface YearlyCsvRow {
  label: string
  invoicedTotal: number
  paidTotal: number
  unpaidTotal: number
  expenseTotal: number
  profit: number
  occupiedRooms: number | null
  totalRooms: number | null
  occupancyPercent: number | null // null: tháng chưa tới → ô trống
}

function monthCsvRow(m: MonthReport): YearlyCsvRow {
  return { label: m.period, ...m }
}

/** Bảng theo tháng của Báo cáo năm (bao-cao-thang-YYYY.csv): 12 tháng rồi dòng "Cả năm" (lấp đầy = trung bình các tháng đã bắt đầu). */
export function yearlyMonthsCsv(report: YearlyReportResponse): string {
  const { totals } = report
  const rows: YearlyCsvRow[] = [
    ...report.months.map(monthCsvRow),
    {
      label: `Cả năm ${report.year}`,
      invoicedTotal: totals.invoicedTotal,
      paidTotal: totals.paidTotal,
      unpaidTotal: totals.unpaidTotal,
      expenseTotal: totals.expenseTotal,
      profit: totals.profit,
      occupiedRooms: null,
      totalRooms: null,
      occupancyPercent: totals.averageOccupancyPercent,
    },
  ]
  return toCsv(rows, [
    { header: 'Tháng', value: (m) => m.label },
    { header: 'Tổng hoá đơn', value: (m) => m.invoicedTotal },
    { header: 'Đã thu', value: (m) => m.paidTotal },
    { header: 'Còn nợ', value: (m) => m.unpaidTotal },
    { header: 'Chi phí', value: (m) => m.expenseTotal },
    { header: 'Lãi / lỗ', value: (m) => m.profit },
    { header: 'Phòng có người thuê', value: (m) => m.occupiedRooms },
    { header: 'Tổng số phòng', value: (m) => m.totalRooms },
    { header: 'Lấp đầy (%)', value: (m) => m.occupancyPercent },
  ])
}

/** Bảng theo phòng của Báo cáo năm (bao-cao-phong-YYYY.csv), đúng thứ tự đang hiện. */
export function yearlyRoomsCsv(rooms: RoomReport[]): string {
  return toCsv(rooms, [
    { header: 'Phòng', value: (r) => r.roomCode },
    { header: 'Số tháng có hoá đơn', value: (r) => r.monthsInvoiced },
    { header: 'Tổng hoá đơn', value: (r) => r.invoicedTotal },
    { header: 'Đã thu', value: (r) => r.paidTotal },
    { header: 'Còn nợ', value: (r) => r.unpaidTotal },
  ])
}