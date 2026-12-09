import { describe, expect, it } from 'vitest'
import type { ContractResponse, ExpenseResponse, InvoiceSummary, ReadingRow, RoomResponse } from '../api/types'
import {
  buildTodo,
  expiringContracts,
  movesInPeriod,
  olderUnpaid,
  recentPeriods,
  revenueByMonth,
  roomBoard,
  profitAndLoss,
  summarizeMoney,
  summarizeRooms,
} from './dashboard'

function room(id: number, code: string, monthlyRent: number): RoomResponse {
  return { id, code, monthlyRent, note: null, occupied: false, hasDebt: false }
}

function contract(overrides: Partial<ContractResponse>): ContractResponse {
  return {
    id: 1,
    roomId: 1,
    roomCode: 'P101',
    tenantId: 1,
    tenantName: 'AN',
    startDate: '2026-01-01',
    endDate: null,
    monthlyRent: 2_000_000,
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
    ...overrides,
  }
}

function reading(roomId: number, electricity: number | null, water: number | null): ReadingRow {
  return {
    roomId,
    roomCode: `P${roomId}`,
    tenantName: 'AN',
    previousElectricity: 0,
    previousWater: 0,
    electricity,
    water,
    locked: false,
    readingId: null,
    photoCount: 0,
  }
}

function invoice(id: number, roomId: number, total: number, status: 'PAID' | 'UNPAID', period = '2026-11'): InvoiceSummary {
  return { id, roomId, roomCode: `P${roomId}`, tenantName: 'AN', period, total, status }
}

describe('recentPeriods', () => {
  it('lists months oldest first, ending with the given month, across a year boundary', () => {
    expect(recentPeriods('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
  })
})

describe('summarizeRooms', () => {
  it('returns zeros when there are no rooms', () => {
    expect(summarizeRooms([], [])).toEqual({ total: 0, occupied: 0, vacant: 0, occupancyPercent: 0, vacantRent: 0 })
  })

  // Theo tháng đang xem (giống Sơ đồ phòng): có dòng chỉ số của tháng = có người thuê tháng đó.
  // Phòng 3 có thể đang có hợp đồng bắt đầu sau tháng này, nhưng tháng này vẫn là trống.
  it('counts rooms with a reading row of the month as occupied and sums the rent of vacant rooms', () => {
    const rooms = [room(1, 'P1', 2_000_000), room(2, 'P2', 2_500_000), room(3, 'P3', 3_000_000)]
    const readings = [reading(1, 100, 10), reading(2, null, null)]
    expect(summarizeRooms(rooms, readings)).toEqual({
      total: 3,
      occupied: 2,
      vacant: 1,
      occupancyPercent: 67,
      vacantRent: 3_000_000,
    })
  })
})

describe('summarizeMoney', () => {
  it('returns zeros when there are no invoices', () => {
    expect(summarizeMoney([])).toEqual({ billed: 0, collected: 0, outstanding: 0, collectedPercent: 0 })
  })

  it('splits billed money into collected and outstanding', () => {
    expect(summarizeMoney([invoice(1, 1, 3_000_000, 'PAID'), invoice(2, 2, 1_500_000, 'UNPAID')])).toEqual({
      billed: 4_500_000,
      collected: 3_000_000,
      outstanding: 1_500_000,
      collectedPercent: 67,
    })
  })
})

describe('profitAndLoss', () => {
  const expense = (amount: number): ExpenseResponse => ({
    id: amount,
    date: '2026-11-05',
    category: 'REPAIR',
    description: 'Sửa',
    amount,
  })

  it('subtracts the month expenses from the money collected', () => {
    const invoices = [invoice(1, 1, 3_000_000, 'PAID'), invoice(2, 2, 1_500_000, 'UNPAID')]

    expect(profitAndLoss(invoices, [expense(500_000), expense(200_000)])).toEqual({
      collected: 3_000_000,
      spent: 700_000,
      profit: 2_300_000,
    })
  })

  it('is a loss when spending exceeds collections', () => {
    expect(profitAndLoss([], [expense(400_000)])).toEqual({ collected: 0, spent: 400_000, profit: -400_000 })
  })
})

describe('buildTodo', () => {
  it('sorts rooms into missing readings, not invoiced and unpaid', () => {
    const readings = [reading(1, null, null), reading(2, 120, 40), reading(3, 130, 50), reading(4, 100, null)]
    const invoices = [invoice(9, 3, 1_000_000, 'UNPAID')]

    const todo = buildTodo(readings, invoices)

    expect(todo.missingReadings.map((r) => r.roomId)).toEqual([1, 4])
    expect(todo.notInvoiced.map((r) => r.roomId)).toEqual([2])
    expect(todo.unpaid.map((i) => i.id)).toEqual([9])
  })
})

describe('roomBoard', () => {
  it('gives each room the state of the month, sorted by code', () => {
    const rooms = [room(4, 'P4', 1), room(1, 'P1', 1), room(2, 'P2', 1), room(3, 'P3', 1)]
    const readings = [reading(1, 10, 10), reading(2, 10, 10), reading(3, null, null)]
    const invoices = [invoice(1, 1, 1, 'PAID'), invoice(2, 2, 1, 'UNPAID')]

    expect(roomBoard(rooms, readings, invoices).map((t) => [t.room.code, t.state])).toEqual([
      ['P1', 'paid'],
      ['P2', 'unpaid'],
      ['P3', 'notInvoiced'],
      ['P4', 'vacant'],
    ])
  })
})

describe('revenueByMonth', () => {
  it('sums collected and outstanding per month, zero for months without invoices', () => {
    const byPeriod = {
      '2026-10': [invoice(1, 1, 2_000_000, 'PAID', '2026-10'), invoice(2, 2, 500_000, 'UNPAID', '2026-10')],
    }
    expect(revenueByMonth(['2026-10', '2026-11'], byPeriod)).toEqual([
      { period: '2026-10', collected: 2_000_000, outstanding: 500_000 },
      { period: '2026-11', collected: 0, outstanding: 0 },
    ])
  })
})

describe('olderUnpaid', () => {
  it('lists unpaid invoices of earlier months, oldest first', () => {
    const byPeriod = {
      '2026-09': [invoice(1, 1, 100, 'UNPAID', '2026-09'), invoice(2, 2, 100, 'PAID', '2026-09')],
      '2026-10': [invoice(3, 1, 100, 'UNPAID', '2026-10')],
      '2026-11': [invoice(4, 1, 100, 'UNPAID', '2026-11')],
    }
    expect(olderUnpaid(['2026-09', '2026-10', '2026-11'], byPeriod, '2026-11').map((i) => i.id)).toEqual([1, 3])
  })
})

describe('expiringContracts', () => {
  it('keeps active contracts ending within the window or overdue, soonest first', () => {
    const contracts = [
      contract({ id: 1, expectedEndDate: '2026-12-20' }),
      contract({ id: 2, expectedEndDate: '2026-12-01' }),
      contract({ id: 3, expectedEndDate: '2027-02-01' }),
      contract({ id: 4, expectedEndDate: null }),
      contract({ id: 5, expectedEndDate: '2026-12-10', status: 'ENDED', endDate: '2026-11-30' }),
    ]

    expect(expiringContracts(contracts, '2026-12-08', 30).map((e) => [e.contract.id, e.daysLeft])).toEqual([
      [2, -7],
      [1, 12],
    ])
  })
})

describe('movesInPeriod', () => {
  it('finds contracts that started or ended in the month', () => {
    const contracts = [
      contract({ id: 1, startDate: '2026-11-05' }),
      contract({ id: 2, startDate: '2026-01-01', status: 'ENDED', endDate: '2026-11-30' }),
      contract({ id: 3, startDate: '2026-10-31' }),
    ]

    const moves = movesInPeriod(contracts, '2026-11')

    expect(moves.movedIn.map((c) => c.id)).toEqual([1])
    expect(moves.movedOut.map((c) => c.id)).toEqual([2])
  })
})
