import { describe, expect, it } from 'vitest'
import type {
  CurrentVehicleResponse,
  ExpenseResponse,
  InvoiceDetail,
  InvoiceLineResponse,
  InvoiceSummary,
  ResidentResponse,
} from '../api/types'
import { expensesCsv, invoiceAmounts, invoicesCsv, residentsCsv, vehiclesCsv } from './exports'

const BOM = '﻿'

function fee(description: string, amount: number): InvoiceLineResponse {
  return { type: 'FIXED_FEE', description, quantity: 1, unitPrice: amount, amount }
}

const lines: InvoiceLineResponse[] = [
  { type: 'RENT', description: 'Tiền phòng', quantity: 1, unitPrice: 2500000, amount: 2500000 },
  { type: 'ELECTRICITY', description: 'Điện', quantity: 50, unitPrice: 3500, amount: 175000 },
  { type: 'WATER', description: 'Nước', quantity: 5, unitPrice: 15000, amount: 75000 },
  fee('Rác', 20000),
  fee('Wifi', 100000),
  fee('Gửi xe máy 59X1-123.45', 100000),
  fee('Gửi xe đạp', 30000),
  fee('Gửi ô tô 51A-999.99', 1000000),
  fee('Gửi xe', 10000),
]

function detail(over: Partial<InvoiceDetail> = {}): InvoiceDetail {
  return {
    id: 7,
    roomCode: 'P101',
    tenantName: 'Nguyễn Văn An',
    period: '2026-11',
    electricityOld: 100,
    electricityNew: 150,
    waterOld: 10,
    waterNew: 15,
    lines,
    total: 4010000,
    status: 'PAID',
    paidAt: '2026-12-03T09:15:00',
    ...over,
  }
}

describe('invoiceAmounts', () => {
  it('splits lines into electricity, water, rent, other fees and vehicle fees', () => {
    expect(invoiceAmounts(lines)).toEqual({
      electricity: 175000,
      water: 75000,
      rent: 2500000,
      otherFees: 120000,
      vehicleFees: 1140000,
    })
  })

  it('does not take a fee that merely starts with "Gửi xe" + another word as a vehicle fee', () => {
    expect(invoiceAmounts([fee('Gửi xe hộ', 5000), fee('Gửi xe máy', 7000)])).toMatchObject({
      otherFees: 5000,
      vehicleFees: 7000,
    })
  })

  it('is all zeros for no lines', () => {
    expect(invoiceAmounts([])).toEqual({ electricity: 0, water: 0, rent: 0, otherFees: 0, vehicleFees: 0 })
  })
})

describe('invoicesCsv', () => {
  it('writes one row per invoice with plain integer money, status and paid date', () => {
    const unpaid = detail({ id: 8, roomCode: 'P102', tenantName: 'Trần, Bình', status: 'UNPAID', paidAt: null, lines: [], total: 0 })
    expect(invoicesCsv([detail(), unpaid])).toBe(
      BOM +
        [
          'Phòng,Người thuê,Tiền điện,Tiền nước,Tiền phòng,Phí khác,Phí gửi xe,Tổng,Trạng thái,Ngày thu',
          'P101,Nguyễn Văn An,175000,75000,2500000,120000,1140000,4010000,Đã thu,03/12/2026',
          'P102,"Trần, Bình",0,0,0,0,0,0,Chưa thu,',
        ].join('\r\n'),
    )
  })
})

describe('expensesCsv', () => {
  const expenses: ExpenseResponse[] = [
    { id: 1, date: '2026-11-03', category: 'REPAIR', description: 'Thay vòi nước', amount: 150000 },
    { id: 2, date: '2026-11-20', category: 'INTERNET', description: 'Cước "FPT"', amount: 300000 },
  ]
  const invoices: InvoiceSummary[] = [
    { id: 1, roomId: 1, roomCode: 'P101', tenantName: 'An', period: '2026-11', total: 3000000, status: 'PAID' },
    { id: 2, roomId: 2, roomCode: 'P102', tenantName: 'Bình', period: '2026-11', total: 2000000, status: 'UNPAID' },
  ]

  it('lists the expenses, a blank line, then the paid / spent / profit summary', () => {
    expect(expensesCsv(expenses, invoices)).toBe(
      BOM +
        [
          'Ngày,Loại,Nội dung,Số tiền',
          '03/11/2026,Sửa chữa,Thay vòi nước,150000',
          '20/11/2026,Internet,"Cước ""FPT""",300000',
          ',,,',
          ',,Tiền đã thu (hoá đơn),3000000',
          ',,Tổng chi,450000',
          ',,Lãi / lỗ,2550000',
        ].join('\r\n'),
    )
  })

  it('keeps a loss as a negative number', () => {
    expect(expensesCsv(expenses, []).endsWith(',,Lãi / lỗ,-450000')).toBe(true)
  })
})

describe('residentsCsv and vehiclesCsv', () => {
  it('writes residents with role, move-in date and residence date', () => {
    const residents: ResidentResponse[] = [
      {
        tenantId: 1,
        fullName: 'An',
        phone: '0901234567',
        roomId: 1,
        roomCode: 'P101',
        contractId: 1,
        role: 'HOLDER',
        moveInDate: '2026-01-05',
        temporaryResidenceUntil: null,
        vehicleCount: 2,
      },
      {
        tenantId: 2,
        fullName: 'Bình',
        phone: '+84901',
        roomId: 1,
        roomCode: 'P101',
        contractId: 1,
        role: 'OCCUPANT',
        moveInDate: '2026-02-01',
        temporaryResidenceUntil: '2027-01-31',
        vehicleCount: 0,
      },
    ]
    expect(residentsCsv(residents)).toBe(
      BOM +
        [
          'Tên,SĐT,Phòng,Vai trò,Ngày vào,Tạm trú đến,Số xe',
          'An,0901234567,P101,Đứng tên,05/01/2026,,2',
          "Bình,'+84901,P101,Ở cùng,01/02/2026,31/01/2027,0",
        ].join('\r\n'),
    )
  })

  it('writes vehicles with type label, plate (empty when none), owner, room and fee', () => {
    const vehicles: CurrentVehicleResponse[] = [
      { id: 1, type: 'MOTORBIKE', plate: '59X1-123.45', monthlyFee: 100000, note: null, tenantId: 1, ownerName: 'An', roomId: 1, roomCode: 'P101' },
      { id: 2, type: 'BICYCLE', plate: null, monthlyFee: 0, note: 'Để sau nhà', tenantId: 2, ownerName: 'Bình', roomId: 2, roomCode: 'P102' },
    ]
    expect(vehiclesCsv(vehicles)).toBe(
      BOM +
        [
          'Loại,Biển số,Chủ xe,Phòng,Phí/tháng,Ghi chú',
          'Xe máy,59X1-123.45,An,P101,100000,',
          'Xe đạp,,Bình,P102,0,Để sau nhà',
        ].join('\r\n'),
    )
  })
})
