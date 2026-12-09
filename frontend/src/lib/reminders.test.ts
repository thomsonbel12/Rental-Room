import { describe, expect, it } from 'vitest'
import type {
  ContractResponse,
  InvoiceSummary,
  MaintenanceResponse,
  ReadingRow,
  ResidentResponse,
} from '../api/types'
import {
  billingPeriodOf,
  buildReminders,
  overdueInvoices,
  overdueWindow,
  reminderCount,
  roomsNeedingHistory,
  staleRepairs,
  type ReminderSources,
} from './reminders'

const TODAY = '2026-12-09'

function invoice(over: Partial<InvoiceSummary>): InvoiceSummary {
  return { id: 1, roomId: 1, roomCode: 'P101', tenantName: 'An', period: '2026-10', total: 3000000, status: 'UNPAID', ...over }
}

function repair(over: Partial<MaintenanceResponse>): MaintenanceResponse {
  return {
    id: 1,
    roomId: 1,
    roomCode: 'P101',
    title: 'Vòi nước rỉ',
    description: null,
    status: 'OPEN',
    reportedDate: '2026-11-01',
    resolvedDate: null,
    cost: null,
    expenseId: null,
    ...over,
  }
}

function contract(over: Partial<ContractResponse>): ContractResponse {
  return {
    id: 1,
    roomId: 1,
    roomCode: 'P101',
    tenantId: 1,
    tenantName: 'An',
    startDate: '2026-01-01',
    endDate: null,
    monthlyRent: 2500000,
    deposit: 0,
    startElectricity: 0,
    startWater: 0,
    status: 'ACTIVE',
    expectedEndDate: null,
    occupants: [],
    members: [],
    undoableChange: null,
    depositRefundedToId: null,
    depositRefundedToName: null,
    depositRefundedDate: null,
    earliestEndDate: null,
    ...over,
  }
}

function resident(over: Partial<ResidentResponse>): ResidentResponse {
  return {
    tenantId: 1,
    fullName: 'An',
    phone: '090',
    roomId: 1,
    roomCode: 'P101',
    contractId: 1,
    role: 'HOLDER',
    moveInDate: '2026-01-01',
    temporaryResidenceUntil: '2099-01-01',
    vehicleCount: 0,
    ...over,
  }
}

function reading(over: Partial<ReadingRow>): ReadingRow {
  return {
    roomId: 1,
    roomCode: 'P101',
    tenantName: 'An',
    previousElectricity: 0,
    previousWater: 0,
    electricity: null,
    water: null,
    locked: false,
    readingId: null,
    photoCount: 0,
    ...over,
  }
}

function emptySources(): ReminderSources {
  return {
    unpaidInvoices: { data: [] },
    contracts: { data: [] },
    residents: { data: [] },
    maintenance: { data: [] },
    readings: { data: { period: '2026-11', readings: [], invoices: [] } },
  }
}

describe('overdueInvoices', () => {
  it('keeps unpaid invoices of months before the billing month (last month), oldest first, without duplicates', () => {
    const list = [
      invoice({ id: 1, period: '2026-10', roomCode: 'P102' }),
      invoice({ id: 2, period: '2026-11' }), // tháng cần chốt (vừa lập): chưa quá hạn
      invoice({ id: 7, period: '2026-12' }), // tháng này
      invoice({ id: 3, period: '2026-09', status: 'PAID' }),
      invoice({ id: 4, period: '2025-12' }),
      invoice({ id: 5, period: '2026-10', roomCode: 'P101' }),
      invoice({ id: 5, period: '2026-10', roomCode: 'P101' }), // cùng hoá đơn tải hai lần
    ]
    expect(overdueInvoices(list, TODAY).map((i) => i.id)).toEqual([4, 5, 1])
  })

  it('uses the billing month on the first and last day of a month, and across the new year', () => {
    expect(overdueInvoices([invoice({ period: '2026-10' })], '2026-12-01')).toHaveLength(1)
    expect(overdueInvoices([invoice({ period: '2026-11' })], '2026-12-31')).toHaveLength(0)
    expect(overdueInvoices([invoice({ period: '2026-11' })], '2027-01-05')).toHaveLength(1)
    expect(overdueInvoices([invoice({ period: '2026-12' })], '2027-01-05')).toHaveLength(0)
  })
})

describe('billing month, overdue window and rooms needing history', () => {
  it('computes the billing month and the six months before it', () => {
    expect(billingPeriodOf('2026-12-09')).toBe('2026-11')
    expect(billingPeriodOf('2027-01-01')).toBe('2026-12')
    expect(overdueWindow('2026-12-09')).toEqual(['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'])
    expect(overdueWindow('2027-02-01')).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
  })

  it('asks the history only of rooms whose debt is not in the loaded months', () => {
    const room = (id: number, hasDebt: boolean) => ({ id, code: `P${id}`, monthlyRent: 1, note: null, occupied: true, hasDebt })
    const loaded = [invoice({ roomId: 1 }), invoice({ roomId: 2, status: 'PAID' })]
    expect(roomsNeedingHistory([room(1, true), room(2, true), room(3, false)], loaded).map((r) => r.id)).toEqual([2])
    expect(roomsNeedingHistory([], [])).toEqual([])
  })
})

describe('staleRepairs', () => {
  it('keeps unfinished requests open for more than 7 days, oldest first', () => {
    const list = [
      repair({ id: 1, reportedDate: '2026-12-02' }), // 7 ngày: chưa nhắc
      repair({ id: 2, reportedDate: '2026-12-01' }), // 8 ngày
      repair({ id: 3, reportedDate: '2026-10-01', status: 'IN_PROGRESS' }),
      repair({ id: 4, reportedDate: '2026-10-01', status: 'DONE' }),
    ]
    expect(staleRepairs(list, TODAY).map((r) => r.request.id)).toEqual([3, 2])
    expect(staleRepairs(list, TODAY)[1].daysOpen).toBe(8)
  })
})

describe('buildReminders', () => {
  it('has no item when everything is empty', () => {
    const groups = buildReminders(emptySources(), TODAY)
    expect(reminderCount(groups)).toBe(0)
    expect(groups.every((g) => g.items.length === 0 && g.error === null)).toBe(true)
  })

  it('builds the five groups with links to the right place', () => {
    const sources: ReminderSources = {
      unpaidInvoices: { data: [invoice({ id: 7, roomId: 3, roomCode: 'P103', period: '2026-10', total: 1500000 })] },
      contracts: {
        data: [
          contract({ id: 1, roomId: 1, roomCode: 'P101', expectedEndDate: '2027-01-08' }), // 30 ngày: nhắc
          contract({ id: 2, roomId: 2, roomCode: 'P102', expectedEndDate: '2027-01-09' }), // 31 ngày: chưa
          contract({ id: 3, roomId: 4, roomCode: 'P104', expectedEndDate: '2026-12-01' }), // đã quá hạn
        ],
      },
      residents: {
        data: [
          resident({ tenantId: 5, fullName: 'Bình', temporaryResidenceUntil: null }),
          resident({ tenantId: 6, fullName: 'Cúc', temporaryResidenceUntil: '2026-12-20' }),
          resident({ tenantId: 7, fullName: 'Dũng', temporaryResidenceUntil: '2027-06-01' }),
        ],
      },
      maintenance: { data: [repair({ id: 9, roomId: null, roomCode: null, title: 'Đèn cầu thang', reportedDate: '2026-11-20' })] },
      readings: {
        data: {
          period: '2026-11',
          readings: [
            reading({ roomId: 1, roomCode: 'P101' }), // chưa nhập
            reading({ roomId: 2, roomCode: 'P102', electricity: 10, water: 2 }), // đủ chỉ số
            reading({ roomId: 3, roomCode: 'P103' }), // đã có hoá đơn
          ],
          invoices: [invoice({ roomId: 3, period: '2026-11' })],
        },
      },
    }
    const groups = buildReminders(sources, TODAY)
    expect(groups.map((g) => [g.label, g.items.length])).toEqual([
      ['Hoá đơn chưa thu quá hạn', 1],
      ['Hợp đồng sắp hết hạn', 2],
      ['Tạm trú cần gia hạn', 2],
      ['Sửa chữa chưa xong quá 7 ngày', 1],
      ['Chưa nhập chỉ số tháng 11/2026', 1],
    ])
    expect(reminderCount(groups)).toBe(7)

    const [invoices, contracts, residences, repairs, readings] = groups
    expect(invoices.items[0]).toMatchObject({
      title: 'P103 · tháng 10/2026',
      target: { kind: 'room', roomId: 3, period: '2026-10' },
    })
    expect(invoices.items[0].detail).toMatch(/^An · 1\.500\.000/)
    expect(contracts.items.map((i) => [i.title, i.detail])).toEqual([
      ['P104 · An', 'Quá hạn 8 ngày (01/12/2026)'],
      ['P101 · An', 'Còn 30 ngày (08/01/2027)'],
    ])
    expect(contracts.items[0].target).toEqual({ kind: 'room', roomId: 4 })
    expect(residences.items.map((i) => [i.title, i.detail, i.target])).toEqual([
      ['Cúc · P101', 'Còn 11 ngày (đến 20/12/2026)', { kind: 'profile', tenantId: 6 }],
      ['Bình · P101', 'Chưa đăng ký tạm trú', { kind: 'profile', tenantId: 5 }],
    ])
    expect(repairs.items[0]).toMatchObject({
      title: 'Khu chung · Đèn cầu thang',
      detail: 'Báo ngày 20/11/2026, 19 ngày chưa xong',
      target: { kind: 'maintenance', maintenanceId: 9 },
    })
    expect(readings.items[0]).toMatchObject({ title: 'P101 · An', target: { kind: 'room', roomId: 1, period: '2026-11' } })
  })

  it('says a contract ends today and a residence expired', () => {
    const sources = emptySources()
    sources.contracts = { data: [contract({ expectedEndDate: TODAY })] }
    sources.residents = { data: [resident({ temporaryResidenceUntil: '2026-12-08' })] }
    const [, contracts, residences] = buildReminders(sources, TODAY)
    expect(contracts.items[0].detail).toBe('Hết hạn hôm nay (09/12/2026)')
    expect(residences.items[0].detail).toBe('Hết hạn 08/12/2026')
  })

  it('keeps the error of a failed source in its own group only', () => {
    const sources = emptySources()
    sources.contracts = { error: 'Không kết nối được máy chủ' }
    sources.readings = { error: 'Lỗi' }
    sources.maintenance = { data: [repair({ reportedDate: '2026-11-01' })] }
    const groups = buildReminders(sources, TODAY)
    expect(groups[1]).toMatchObject({ label: 'Hợp đồng sắp hết hạn', items: [], error: 'Không kết nối được máy chủ' })
    expect(groups[4]).toMatchObject({ label: 'Chưa nhập chỉ số', items: [], error: 'Lỗi' })
    expect(reminderCount(groups)).toBe(1)
  })
})
