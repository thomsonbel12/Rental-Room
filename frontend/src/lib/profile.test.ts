import { describe, expect, it } from 'vitest'
import type { ContractMemberResponse, ContractResponse, InvoiceSummary } from '../api/types'
import { depositStatus, invoicesDuringStays, tenantStays } from './profile'

function member(overrides: Partial<ContractMemberResponse>): ContractMemberResponse {
  return { id: 1, tenantId: 7, fullName: 'AN', role: 'HOLDER', moveInDate: '2026-01-01', moveOutDate: null, ...overrides }
}

function contract(id: number, overrides: Partial<ContractResponse>): ContractResponse {
  return {
    id,
    roomId: 1,
    roomCode: 'P101',
    tenantId: 7,
    tenantName: 'AN',
    startDate: '2026-01-01',
    endDate: null,
    monthlyRent: 2_000_000,
    deposit: 2_000_000,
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

function invoice(id: number, roomId: number, period: string): InvoiceSummary {
  return { id, roomId, roomCode: `P${roomId}`, tenantName: 'AN', period, total: 100, status: 'PAID' }
}

describe('tenantStays', () => {
  it('collects every stay of the person across contracts, newest first', () => {
    const contracts = [
      contract(1, {
        roomId: 1,
        roomCode: 'P101',
        status: 'ENDED',
        endDate: '2026-05-31',
        members: [member({ id: 10, moveInDate: '2026-01-01', moveOutDate: null })],
      }),
      contract(2, {
        roomId: 2,
        roomCode: 'P202',
        tenantId: 9,
        members: [
          member({ id: 20, tenantId: 9, fullName: 'BÌNH' }),
          member({ id: 21, role: 'OCCUPANT', moveInDate: '2026-06-01' }),
        ],
      }),
      contract(3, { roomId: 3, members: [member({ id: 30, tenantId: 9 })] }),
    ]

    const stays = tenantStays(contracts, 7)

    expect(stays.map((s) => [s.memberId, s.contract.id, s.role, s.moveInDate, s.moveOutDate, s.living])).toEqual([
      [21, 2, 'OCCUPANT', '2026-06-01', null, true],
      // hợp đồng đã kết thúc: dòng thành viên chưa ghi ngày đi thì lấy ngày kết thúc hợp đồng
      [10, 1, 'HOLDER', '2026-01-01', '2026-05-31', false],
    ])
  })
})

describe('invoicesDuringStays', () => {
  it('keeps only invoices of the stay rooms whose month overlaps the stay', () => {
    const stays = tenantStays(
      [
        contract(1, {
          roomId: 1,
          status: 'ENDED',
          endDate: '2026-03-10',
          members: [member({ id: 10, moveInDate: '2026-01-15', moveOutDate: '2026-03-10' })],
        }),
      ],
      7,
    )
    const byRoom = {
      1: [invoice(1, 1, '2025-12'), invoice(2, 1, '2026-01'), invoice(3, 1, '2026-03'), invoice(4, 1, '2026-04')],
    }

    expect(invoicesDuringStays(stays, byRoom).map((i) => i.id)).toEqual([3, 2])
  })

  it('does not list the same invoice twice when two stays share a month', () => {
    const stays = tenantStays(
      [
        contract(1, { status: 'ENDED', endDate: '2026-02-10', members: [member({ id: 10, moveOutDate: '2026-02-10' })] }),
        contract(2, { members: [member({ id: 20, moveInDate: '2026-02-11' })] }),
      ],
      7,
    )
    expect(invoicesDuringStays(stays, { 1: [invoice(5, 1, '2026-02')] }).map((i) => i.id)).toEqual([5])
  })
})

describe('depositStatus', () => {
  it('describes held, unrefunded and refunded deposits', () => {
    expect(depositStatus(contract(1, {}))).toEqual({ kind: 'held' })
    expect(depositStatus(contract(1, { status: 'ENDED', endDate: '2026-05-31' }))).toEqual({ kind: 'notRefunded' })
    expect(
      depositStatus(
        contract(1, { status: 'ENDED', depositRefundedToName: 'AN', depositRefundedDate: '2026-06-02' }),
      ),
    ).toEqual({ kind: 'refunded', toName: 'AN', date: '2026-06-02' })
  })
})
