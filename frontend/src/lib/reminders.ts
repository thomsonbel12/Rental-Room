// Trung tâm nhắc việc (chuông ở thanh trên): chọn việc cần làm từ dữ liệu API có sẵn. Toàn hàm thuần để dễ test.
import type {
  ContractResponse,
  InvoiceSummary,
  MaintenanceResponse,
  Period,
  ReadingRow,
  ResidentResponse,
  RoomResponse,
} from '../api/types'
import { buildTodo, expiringContracts, recentPeriods } from './dashboard'
import { formatDate, formatPeriod, formatVnd } from './format'
import { isUnfinished, placeLabel } from './maintenance'
import { daysBetween, residenceStatus, residencesToRenew } from './residents'

// Hợp đồng nhắc khi còn ≤ 30 ngày (như Tổng quan); phiếu sửa chữa nhắc khi đã mở hơn 7 ngày
export const CONTRACT_REMINDER_DAYS = 30
export const REPAIR_STALE_DAYS = 7

// Mỗi nguồn dữ liệu tải riêng: lỗi của nguồn nào chỉ hiện ở nhóm đó
export type Source<T> = { data: T } | { error: string }

export interface ReminderSources {
  // Hoá đơn của các tháng trong cửa sổ quá hạn (+ lịch sử của phòng còn nợ ngoài cửa sổ); trùng id được bỏ
  unpaidInvoices: Source<InvoiceSummary[]>
  // Hợp đồng đang hiệu lực
  contracts: Source<ContractResponse[]>
  residents: Source<ResidentResponse[]>
  maintenance: Source<MaintenanceResponse[]>
  // Chỉ số + hoá đơn của tháng cần chốt (tháng trước)
  readings: Source<{ period: Period; readings: ReadingRow[]; invoices: InvoiceSummary[] }>
}

export type ReminderTarget =
  | { kind: 'room'; roomId: number; period?: Period }
  | { kind: 'profile'; tenantId: number }
  | { kind: 'maintenance'; maintenanceId: number }

export interface ReminderItem {
  key: string
  title: string
  detail: string
  target: ReminderTarget
}

export interface ReminderGroup {
  id: 'invoices' | 'contracts' | 'residences' | 'repairs' | 'readings'
  label: string
  items: ReminderItem[]
  error: string | null
}

// Số tháng (trước tháng cần chốt) tải theo danh sách tháng để tìm hoá đơn quá hạn — cùng cỡ cửa sổ 6 tháng của Tổng quan
export const OVERDUE_WINDOW_MONTHS = 6

/** Tháng cần chốt (lập hoá đơn) theo `today`: tháng trước tháng của `today` ('2026-01-05' → '2025-12'). */
export function billingPeriodOf(today: string): Period {
  const [year, month] = today.split('-').map(Number)
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`
}

/** Các tháng tải để tìm hoá đơn quá hạn: OVERDUE_WINDOW_MONTHS tháng ngay trước tháng cần chốt, cũ → mới. */
export function overdueWindow(today: string): Period[] {
  const monthBeforeBilling = billingPeriodOf(`${billingPeriodOf(today)}-01`)
  return recentPeriods(monthBeforeBilling, OVERDUE_WINDOW_MONTHS)
}

/**
 * "Quá hạn" = hoá đơn chưa thu của tháng **trước tháng cần chốt** (app lập hoá đơn cho tháng trước, nên hoá đơn vừa lập
 * cho tháng trước chưa tính là quá hạn). Bỏ trùng theo id; tháng cũ nhất trước, rồi theo phòng.
 */
export function overdueInvoices(invoices: InvoiceSummary[], today: string): InvoiceSummary[] {
  const billing = billingPeriodOf(today)
  const unique = [...new Map(invoices.map((i) => [i.id, i])).values()]
  return unique
    .filter((i) => i.status === 'UNPAID' && i.period < billing)
    .sort((a, b) => a.period.localeCompare(b.period) || a.roomCode.localeCompare(b.roomCode, 'vi', { numeric: true }))
}

/**
 * Phòng còn nợ (`hasDebt`) mà nợ không nằm trong các danh sách tháng đã tải (cửa sổ + tháng cần chốt): nợ đó cũ hơn cửa sổ
 * (hoặc của tháng hiện tại) — chỉ những phòng này mới phải hỏi lịch sử hoá đơn riêng (thường là không phòng nào).
 */
export function roomsNeedingHistory(rooms: RoomResponse[], loadedInvoices: InvoiceSummary[]): RoomResponse[] {
  const explained = new Set(loadedInvoices.filter((i) => i.status === 'UNPAID').map((i) => i.roomId))
  return rooms.filter((r) => r.hasDebt && !explained.has(r.id))
}

/** Phiếu chưa xong đã mở hơn 7 ngày tính từ ngày báo; mở lâu nhất trước. */
export function staleRepairs(list: MaintenanceResponse[], today: string) {
  return list
    .filter(isUnfinished)
    .map((request) => ({ request, daysOpen: daysBetween(request.reportedDate, today) }))
    .filter((r) => r.daysOpen > REPAIR_STALE_DAYS)
    .sort((a, b) => b.daysOpen - a.daysOpen)
}

function contractDetail(daysLeft: number, date: string): string {
  if (daysLeft < 0) return `Quá hạn ${-daysLeft} ngày (${formatDate(date)})`
  if (daysLeft === 0) return `Hết hạn hôm nay (${formatDate(date)})`
  return `Còn ${daysLeft} ngày (${formatDate(date)})`
}

function residenceDetail(until: string | null, today: string): string {
  const status = residenceStatus(until, today)
  if (status.kind === 'none' || until === null) return 'Chưa đăng ký tạm trú'
  if (status.kind === 'expired') return `Hết hạn ${formatDate(until)}`
  if (status.daysLeft === 0) return `Hết hạn hôm nay (${formatDate(until)})`
  return `Còn ${status.daysLeft} ngày (đến ${formatDate(until)})`
}

// Nhóm từ một nguồn: nguồn lỗi → nhóm rỗng kèm lỗi
function group<T>(
  id: ReminderGroup['id'],
  label: string,
  source: Source<T>,
  toItems: (data: T) => ReminderItem[],
): ReminderGroup {
  if ('error' in source) return { id, label, items: [], error: source.error }
  return { id, label, items: toItems(source.data), error: null }
}

/** Năm nhóm nhắc việc theo thứ tự cố định (kể cả nhóm rỗng — panel tự ẩn nhóm rỗng không lỗi). */
export function buildReminders(sources: ReminderSources, today: string): ReminderGroup[] {
  const readingsLabel =
    'data' in sources.readings ? `Chưa nhập chỉ số tháng ${formatPeriod(sources.readings.data.period)}` : 'Chưa nhập chỉ số'
  return [
    group('invoices', 'Hoá đơn chưa thu quá hạn', sources.unpaidInvoices, (invoices) =>
      overdueInvoices(invoices, today).map((i) => ({
        key: `invoice-${i.id}`,
        title: `${i.roomCode} · tháng ${formatPeriod(i.period)}`,
        detail: `${i.tenantName} · ${formatVnd(i.total)}`,
        target: { kind: 'room', roomId: i.roomId, period: i.period },
      })),
    ),
    group('contracts', 'Hợp đồng sắp hết hạn', sources.contracts, (contracts) =>
      expiringContracts(contracts, today, CONTRACT_REMINDER_DAYS).map(({ contract, daysLeft }) => ({
        key: `contract-${contract.id}`,
        title: `${contract.roomCode} · ${contract.tenantName}`,
        detail: contractDetail(daysLeft, contract.expectedEndDate as string),
        target: { kind: 'room', roomId: contract.roomId },
      })),
    ),
    group('residences', 'Tạm trú cần gia hạn', sources.residents, (residents) =>
      residencesToRenew(residents, today).map((r) => ({
        key: `residence-${r.contractId}-${r.tenantId}`,
        title: `${r.fullName} · ${r.roomCode}`,
        detail: residenceDetail(r.temporaryResidenceUntil, today),
        target: { kind: 'profile', tenantId: r.tenantId },
      })),
    ),
    group('repairs', `Sửa chữa chưa xong quá ${REPAIR_STALE_DAYS} ngày`, sources.maintenance, (list) =>
      staleRepairs(list, today).map(({ request, daysOpen }) => ({
        key: `repair-${request.id}`,
        title: `${placeLabel(request)} · ${request.title}`,
        detail: `Báo ngày ${formatDate(request.reportedDate)}, ${daysOpen} ngày chưa xong`,
        target: { kind: 'maintenance', maintenanceId: request.id },
      })),
    ),
    group('readings', readingsLabel, sources.readings, ({ period, readings, invoices }) =>
      buildTodo(readings, invoices).missingReadings.map((r) => ({
        key: `reading-${r.roomId}`,
        title: `${r.roomCode} · ${r.tenantName}`,
        detail: 'Mở phòng để nhập số điện, nước',
        target: { kind: 'room', roomId: r.roomId, period },
      })),
    ),
  ]
}

/** Số việc trên badge của chuông (nhóm lỗi không tính). */
export function reminderCount(groups: ReminderGroup[]): number {
  return groups.reduce((n, g) => n + g.items.length, 0)
}
