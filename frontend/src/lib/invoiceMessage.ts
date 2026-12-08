import type { InvoiceDetail, InvoiceLineResponse } from '../api/types'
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

// Tin nhắn chữ thường để dán vào Zalo / SMS gửi người thuê. Chỉ đọc số đã có trong hoá đơn, không tính lại.
// Hoá đơn chỉ có Chưa thu / Đã thu (không thu một phần): chưa thu thì còn phải trả đúng bằng tổng.
export function invoiceMessage(invoice: InvoiceDetail): string {
  const lines = [
    `Hoá đơn tiền phòng ${invoice.roomCode} tháng ${formatPeriod(invoice.period)}`,
    `Người thuê: ${invoice.tenantName}`,
    ...invoice.lines.map((line) => lineText(line, invoice)),
    `Tổng cộng: ${formatVnd(invoice.total)}`,
  ]
  if (invoice.status === 'UNPAID') {
    lines.push(`Còn phải trả: ${formatVnd(invoice.total)}`)
  } else if (invoice.paidAt) {
    lines.push(`Đã thanh toán ngày ${formatDate(invoice.paidAt.split('T')[0])}.`)
  } else {
    lines.push('Đã thanh toán.')
  }
  return lines.join('\n')
}
