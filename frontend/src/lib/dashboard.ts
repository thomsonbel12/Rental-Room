// Số liệu cho trang Tổng quan, tính từ dữ liệu API có sẵn. Toàn hàm thuần (không gọi API) để dễ test.
import type { ContractResponse, ExpenseResponse, InvoiceSummary, Period, ReadingRow, RoomResponse } from '../api/types'

/** Tỷ lệ phần trăm làm tròn; 0 khi mẫu số là 0 (không bao giờ ra NaN). */
function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part * 100) / whole)
}

function sum(numbers: number[]): number {
  return numbers.reduce((total, n) => total + n, 0)
}

/** `count` tháng liên tiếp, cũ → mới, tháng cuối là `period`. */
export function recentPeriods(period: Period, count: number): Period[] {
  const [year, month] = period.split('-').map(Number)
  const periods: Period[] = []
  for (let back = count - 1; back >= 0; back--) {
    const date = new Date(year, month - 1 - back, 1)
    periods.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)
  }
  return periods
}

/**
 * Phòng có người thuê **trong tháng đang xem** = có dòng chỉ số của tháng đó (cùng cách với Sơ đồ phòng),
 * nên xem tháng cũ không bị lẫn hợp đồng mới ký sau tháng đó.
 */
export function summarizeRooms(rooms: RoomResponse[], readings: ReadingRow[]) {
  const occupiedRoomIds = new Set(readings.map((r) => r.roomId))
  const vacantRooms = rooms.filter((r) => !occupiedRoomIds.has(r.id))
  const occupied = rooms.length - vacantRooms.length
  return {
    total: rooms.length,
    occupied,
    vacant: vacantRooms.length,
    occupancyPercent: percent(occupied, rooms.length),
    vacantRent: sum(vacantRooms.map((r) => r.monthlyRent)),
  }
}

export function summarizeMoney(invoices: InvoiceSummary[]) {
  const billed = sum(invoices.map((i) => i.total))
  const collected = sum(invoices.filter((i) => i.status === 'PAID').map((i) => i.total))
  return { billed, collected, outstanding: billed - collected, collectedPercent: percent(collected, billed) }
}

/** Lãi / lỗ của tháng theo tiền thật: tiền đã thu trừ các khoản chi (âm là lỗ). */
export function profitAndLoss(invoices: InvoiceSummary[], expenses: ExpenseResponse[]) {
  const collected = sum(invoices.filter((i) => i.status === 'PAID').map((i) => i.total))
  const spent = sum(expenses.map((e) => e.amount))
  return { collected, spent, profit: collected - spent }
}

/** Việc còn lại của tháng: dòng chỉ số là các phòng cần lập hoá đơn tháng đó. */
export function buildTodo(readings: ReadingRow[], invoices: InvoiceSummary[]) {
  const invoicedRoomIds = new Set(invoices.map((i) => i.roomId))
  const withoutInvoice = readings.filter((r) => !invoicedRoomIds.has(r.roomId))
  return {
    missingReadings: withoutInvoice.filter((r) => r.electricity === null || r.water === null),
    notInvoiced: withoutInvoice.filter((r) => r.electricity !== null && r.water !== null),
    unpaid: invoices.filter((i) => i.status === 'UNPAID'),
  }
}

export type RoomState = 'vacant' | 'notInvoiced' | 'unpaid' | 'paid'

/**
 * Trạng thái từng phòng trong tháng: có hoá đơn → đã thu / chưa thu; không có hoá đơn nhưng có dòng chỉ số
 * (tức có người thuê trong tháng) → chưa lập hoá đơn; còn lại → trống.
 */
export function roomBoard(rooms: RoomResponse[], readings: ReadingRow[], invoices: InvoiceSummary[]) {
  const invoiceByRoom = new Map(invoices.map((i) => [i.roomId, i]))
  const roomIdsWithReading = new Set(readings.map((r) => r.roomId))
  return [...rooms]
    .sort((a, b) => a.code.localeCompare(b.code, 'vi', { numeric: true }))
    .map((room) => {
      const invoice = invoiceByRoom.get(room.id)
      let state: RoomState = 'vacant'
      if (invoice) state = invoice.status === 'PAID' ? 'paid' : 'unpaid'
      else if (roomIdsWithReading.has(room.id)) state = 'notInvoiced'
      return { room, state }
    })
}

export function revenueByMonth(periods: Period[], invoicesByPeriod: Record<Period, InvoiceSummary[]>) {
  return periods.map((period) => {
    const money = summarizeMoney(invoicesByPeriod[period] ?? [])
    return { period, collected: money.collected, outstanding: money.outstanding }
  })
}

/** Hoá đơn chưa thu của các tháng trước `current` (trong các tháng đã tải), cũ nhất trước. */
export function olderUnpaid(
  periods: Period[],
  invoicesByPeriod: Record<Period, InvoiceSummary[]>,
  current: Period,
): InvoiceSummary[] {
  return periods
    .filter((p) => p < current)
    .flatMap((p) => (invoicesByPeriod[p] ?? []).filter((i) => i.status === 'UNPAID'))
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Số ngày từ `from` đến `to` (ngày dạng 'YYYY-MM-DD'); âm khi `to` đã qua. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / MS_PER_DAY)
}

/** Hợp đồng đang hiệu lực sắp hết hạn dự kiến trong `days` ngày, hoặc đã quá hạn; gần nhất trước. */
export function expiringContracts(contracts: ContractResponse[], today: string, days: number) {
  return contracts
    .filter((c) => c.status === 'ACTIVE' && c.expectedEndDate !== null)
    .map((contract) => ({ contract, daysLeft: daysBetween(today, contract.expectedEndDate as string) }))
    .filter((e) => e.daysLeft <= days)
    .sort((a, b) => a.daysLeft - b.daysLeft)
}

/** Chuyển vào: bắt đầu trong tháng. Chuyển đi: đã kết thúc, ngày kết thúc trong tháng. */
export function movesInPeriod(contracts: ContractResponse[], period: Period) {
  return {
    movedIn: contracts.filter((c) => c.startDate.startsWith(period)),
    movedOut: contracts.filter((c) => c.status === 'ENDED' && c.endDate?.startsWith(period)),
  }
}
