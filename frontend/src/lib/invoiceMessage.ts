import type { InvoiceDetail, InvoiceLineResponse, PaymentSettingsResponse } from '../api/types'
import { formatDate, formatPeriod, formatVnd } from './format'

// Một dòng khoản tiền. Điện / nước kèm chỉ số cũ → mới và số lượng × đơn giá để người thuê tự kiểm.
function lineText(line: InvoiceLineResponse, invoice: InvoiceDetail): string {
  const amount = formatVnd(line.amount)
  if (line.type === 'ELECTRICITY' || line.type === 'WATER') {
    const [oldValue, newValue] =
      line.type === 'ELECTRICITY'
        ? [invoice.electricityOld, invoice.electricityNew]
        : [invoice.waterOld, invoice.waterNew]
    return `- ${line.description} (${oldValue} → ${newValue}, ${line.quantity} × ${formatVnd(line.unitPrice)}): ${amount}`
  }
  return `- ${line.description}: ${amount}`
}

// Dòng chuyển khoản + nội dung chuyển khoản (vd "P101 T11 2026") cho hoá đơn chưa thu.
// Thiếu bất kỳ ô nào trong Cài đặt, hoặc hoá đơn đã thu → không có dòng nào. Dùng chung cho tin nhắn và bản in.
export function paymentLines(
  invoice: Pick<InvoiceDetail, 'roomCode' | 'period' | 'status'>,
  payment: PaymentSettingsResponse | null | undefined,
): string[] {
  if (invoice.status !== 'UNPAID' || !payment) return []
  const { bankName, bankAccountNumber, bankAccountHolder } = payment
  if (!bankName || !bankAccountNumber || !bankAccountHolder) return []
  const [year, month] = invoice.period.split('-')
  return [
    `Chuyển khoản: ${bankName} - ${bankAccountNumber} - ${bankAccountHolder}`,
    `Nội dung: ${memoRoomCode(invoice.roomCode)} T${month} ${year}`,
  ]
}

// Nội dung chuyển khoản chỉ gồm chữ không dấu, số, khoảng trắng: nhiều app ngân hàng tự bỏ "/", "-", dấu tiếng Việt
function memoRoomCode(roomCode: string): string {
  return roomCode
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
}

// Tin nhắn chữ thường để dán vào Zalo / SMS gửi người thuê. Chỉ đọc số đã có trong hoá đơn, không tính lại.
// Hoá đơn chỉ có Chưa thu / Đã thu (không thu một phần): chưa thu thì còn phải trả đúng bằng tổng.
export function invoiceMessage(invoice: InvoiceDetail, payment?: PaymentSettingsResponse | null): string {
  const lines = [
    `Hoá đơn tiền phòng ${invoice.roomCode} tháng ${formatPeriod(invoice.period)}`,
    `Người thuê: ${invoice.tenantName}`,
    ...invoice.lines.map((line) => lineText(line, invoice)),
    `Tổng cộng: ${formatVnd(invoice.total)}`,
  ]
  if (invoice.status === 'UNPAID') {
    lines.push(`Còn phải trả: ${formatVnd(invoice.total)}`, ...paymentLines(invoice, payment))
  } else if (invoice.paidAt) {
    lines.push(`Đã thanh toán ngày ${formatDate(invoice.paidAt.split('T')[0])}.`)
  } else {
    lines.push('Đã thanh toán.')
  }
  return lines.join('\n')
}
