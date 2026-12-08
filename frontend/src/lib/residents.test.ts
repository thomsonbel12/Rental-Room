import { describe, expect, it } from 'vitest'
import type { ResidentResponse } from '../api/types'
import { filterResidents, residenceStatus, summarizeResidents } from './residents'

function resident(overrides: Partial<ResidentResponse>): ResidentResponse {
  return {
    tenantId: 1,
    fullName: 'AN',
    phone: '0900000001',
    roomId: 1,
    roomCode: 'P101',
    contractId: 1,
    role: 'HOLDER',
    moveInDate: '2026-01-01',
    temporaryResidenceUntil: null,
    vehicleCount: 0,
    ...overrides,
  }
}

describe('residenceStatus', () => {
  const today = '2026-12-08'

  it('is "none" when never registered', () => {
    expect(residenceStatus(null, today)).toEqual({ kind: 'none' })
  })

  it('is expired only when the end date is before today', () => {
    expect(residenceStatus('2026-12-07', today)).toEqual({ kind: 'expired', daysLeft: -1 })
    expect(residenceStatus('2026-12-08', today)).toEqual({ kind: 'expiring', daysLeft: 0 })
  })

  it('is expiring within 30 days (inclusive), valid after that', () => {
    expect(residenceStatus('2027-01-07', today)).toEqual({ kind: 'expiring', daysLeft: 30 })
    expect(residenceStatus('2027-01-08', today)).toEqual({ kind: 'valid', daysLeft: 31 })
  })
})

describe('summarizeResidents', () => {
  it('counts people and distinct rooms', () => {
    const list = [
      resident({ tenantId: 1, roomId: 1 }),
      resident({ tenantId: 2, roomId: 1, role: 'OCCUPANT' }),
      resident({ tenantId: 3, roomId: 2, roomCode: 'P102' }),
    ]
    expect(summarizeResidents(list)).toEqual({ people: 3, rooms: 2 })
  })
})

describe('filterResidents', () => {
  const list = [
    resident({ tenantId: 1, fullName: 'NGUYỄN VĂN ĐỨC', phone: '0901 111 222', roomCode: 'P101' }),
    resident({ tenantId: 2, fullName: 'TRẦN THỊ HOA', phone: '0988777666', roomCode: 'P202' }),
  ]

  it('filters by name without accents', () => {
    expect(filterResidents(list, 'duc').map((r) => r.tenantId)).toEqual([1])
  })

  it('filters by phone and by room code', () => {
    expect(filterResidents(list, '0901111').map((r) => r.tenantId)).toEqual([1])
    expect(filterResidents(list, 'p202').map((r) => r.tenantId)).toEqual([2])
  })

  it('keeps everyone for an empty filter', () => {
    expect(filterResidents(list, '')).toHaveLength(2)
  })
})
