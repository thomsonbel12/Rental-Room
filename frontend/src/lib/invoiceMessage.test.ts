import { describe, expect, it } from 'vitest'
import type { InvoiceDetail } from '../api/types'
import { invoiceMessage } from './invoiceMessage'

// formatVnd đặt NBSP (U+00A0) trước ₫
const D = ' ₫'

const invoice: InvoiceDetail = {
  id: 1,
  roomCode: 'P101',
  tenantName: 'NGUYỄN VĂN AN',
  period: '2026-11',
  electricityOld: 100,
  electricityNew: 150,
  waterOld: 10,
  waterNew: 15,
  lines: [
    { type: 'RENT', description: 'Tiền phòng', quantity: 1, unitPrice: 2_000_000, amount: 2_000_000 },
    { type: 'ELECTRICITY', description: 'Điện', quantity: 50, unitPrice: 3_500, amount: 175_000 },
    { type: 'WATER', description: 'Nước', quantity: 5, unitPrice: 20_000, amount: 100_000 },
    { type: 'FIXED_FEE', description: 'Rác', quantity: 1, unitPrice: 30_000, amount: 30_000 },
  ],
  total: 2_305_000,
  status: 'UNPAID',
  paidAt: null,
}

describe('invoiceMessage', () => {
  it('lists each line, the total and the amount still owed for an unpaid invoice', () => {
    expect(invoiceMessage(invoice)).toBe(
      [
        'Hoá đơn tiền phòng P101 tháng 11/2026',
        'Người thuê: NGUYỄN VĂN AN',
        `- Tiền phòng: 2.000.000${D}`,
        `- Điện (100 → 150, 50 × 3.500${D}): 175.000${D}`,
        `- Nước (10 → 15, 5 × 20.000${D}): 100.000${D}`,
        `- Rác: 30.000${D}`,
        `Tổng cộng: 2.305.000${D}`,
        `Còn phải trả: 2.305.000${D}`,
      ].join('\n'),
    )
  })

  it('says when a paid invoice was paid instead of an amount owed', () => {
    const paid = { ...invoice, status: 'PAID' as const, paidAt: '2026-12-05T09:30:00' }
    expect(invoiceMessage(paid).split('\n').slice(-2)).toEqual([
      `Tổng cộng: 2.305.000${D}`,
      'Đã thanh toán ngày 05/12/2026.',
    ])
    expect(invoiceMessage({ ...paid, paidAt: null }).endsWith('\nĐã thanh toán.')).toBe(true)
  })
})
