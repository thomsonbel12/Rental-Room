import { describe, expect, it } from 'vitest'
import type { InvoiceDetail, PaymentSettingsResponse } from '../api/types'
import { invoiceMessage, paymentLines } from './invoiceMessage'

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

  // Giá trị giả rõ ràng, không phải tài khoản thật
  const payment: PaymentSettingsResponse = {
    bankName: 'Ngân hàng Thử',
    bankAccountNumber: '0000 1111 2222',
    bankAccountHolder: 'CHU TRO THU',
  }

  it('adds the bank transfer info and memo to an unpaid invoice when all bank fields are set', () => {
    expect(invoiceMessage({ ...invoice, roomCode: 'p101' }, payment)).toBe(
      [
        'Hoá đơn tiền phòng p101 tháng 11/2026',
        'Người thuê: NGUYỄN VĂN AN',
        `- Tiền phòng: 2.000.000${D}`,
        `- Điện (100 → 150, 50 × 3.500${D}): 175.000${D}`,
        `- Nước (10 → 15, 5 × 20.000${D}): 100.000${D}`,
        `- Rác: 30.000${D}`,
        `Tổng cộng: 2.305.000${D}`,
        `Còn phải trả: 2.305.000${D}`,
        'Chuyển khoản: Ngân hàng Thử - 0000 1111 2222 - CHU TRO THU',
        'Nội dung: P101 T11 2026',
      ].join('\n'),
    )
  })

  it('leaves out the bank lines on a paid invoice', () => {
    const paid = { ...invoice, status: 'PAID' as const, paidAt: '2026-12-05T09:30:00' }
    expect(invoiceMessage(paid, payment)).toBe(invoiceMessage(paid))
    expect(invoiceMessage(paid, payment).split('\n').slice(-2)).toEqual([
      `Tổng cộng: 2.305.000${D}`,
      'Đã thanh toán ngày 05/12/2026.',
    ])
  })

  it('leaves out the bank lines when any bank field is missing', () => {
    const withoutBank = invoiceMessage(invoice)
    expect(withoutBank.endsWith(`\nCòn phải trả: 2.305.000${D}`)).toBe(true)
    expect(invoiceMessage(invoice, { ...payment, bankName: null })).toBe(withoutBank)
    expect(invoiceMessage(invoice, { ...payment, bankAccountNumber: null })).toBe(withoutBank)
    expect(invoiceMessage(invoice, { ...payment, bankAccountHolder: null })).toBe(withoutBank)
    expect(invoiceMessage(invoice, null)).toBe(withoutBank)
  })
})

describe('paymentLines', () => {
  const payment = { bankName: 'NH Thử', bankAccountNumber: '123', bankAccountHolder: 'A' }

  it('returns the transfer line and a memo of letters, digits and spaces only (T<MM> <YYYY>)', () => {
    expect(paymentLines({ roomCode: 'P203', period: '2027-01', status: 'UNPAID' }, payment)).toEqual([
      'Chuyển khoản: NH Thử - 123 - A',
      'Nội dung: P203 T01 2027',
    ])
  })

  it('drops punctuation and accents from the room code in the memo (many bank apps strip them)', () => {
    expect(paymentLines({ roomCode: 'p-1.01/Đ', period: '2027-01', status: 'UNPAID' }, payment)[1]).toBe(
      'Nội dung: P101D T01 2027',
    )
  })

  it('returns nothing for a paid invoice or incomplete bank info', () => {
    expect(paymentLines({ roomCode: 'P203', period: '2027-01', status: 'PAID' }, payment)).toEqual([])
    expect(paymentLines({ roomCode: 'P203', period: '2027-01', status: 'UNPAID' }, { ...payment, bankName: '' })).toEqual([])
    expect(paymentLines({ roomCode: 'P203', period: '2027-01', status: 'UNPAID' }, undefined)).toEqual([])
  })
})
