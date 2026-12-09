import { describe, expect, it } from 'vitest'
import type { ResidentResponse } from '../api/types'
import {
  currentStayByTenant,
  filterResidents,
  residenceStatus,
  residencesToRenew,
  stayDuration,
  summarizeResidents,
} from './residents'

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

describe('residencesToRenew', () => {
  const today = '2026-12-08'

  it('keeps expired, expiring (≤ 30 days) and unregistered people, drops valid ones', () => {
    const list = [
      resident({ tenantId: 1, temporaryResidenceUntil: '2027-01-08' }), // còn 31 ngày: bỏ
      resident({ tenantId: 2, temporaryResidenceUntil: '2027-01-07' }), // còn 30 ngày
      resident({ tenantId: 3, temporaryResidenceUntil: '2026-12-07' }), // hết hạn hôm qua
      resident({ tenantId: 4, temporaryResidenceUntil: null }), // chưa đăng ký
      resident({ tenantId: 5, temporaryResidenceUntil: '2026-12-08' }), // hết hạn hôm nay
    ]
    expect(residencesToRenew(list, today).map((r) => r.tenantId)).toEqual([3, 5, 2, 4])
  })

  it('puts dated people first (earliest end date first), then unregistered by room then name', () => {
    const list = [
      resident({ tenantId: 1, roomCode: 'P201', fullName: 'BÌNH', temporaryResidenceUntil: null }),
      resident({ tenantId: 2, roomCode: 'P101', fullName: 'CHI', temporaryResidenceUntil: null }),
      resident({ tenantId: 3, roomCode: 'P101', fullName: 'AN', temporaryResidenceUntil: null }),
      resident({ tenantId: 4, roomCode: 'P301', temporaryResidenceUntil: '2026-12-20' }),
      resident({ tenantId: 5, roomCode: 'P302', temporaryResidenceUntil: '2026-10-01' }),
    ]
    expect(residencesToRenew(list, today).map((r) => r.tenantId)).toEqual([5, 4, 3, 2, 1])
  })

  it('returns an empty list when everyone is registered for long enough', () => {
    expect(residencesToRenew([resident({ temporaryResidenceUntil: '2027-06-30' })], today)).toEqual([])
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

describe('stayDuration', () => {
  it('says the tenant moved in today on the same day', () => {
    expect(stayDuration('2026-12-09', '2026-12-09')).toBe('Hôm nay vào')
  })

  it('counts days up to 13, then weeks from 14 days', () => {
    expect(stayDuration('2026-12-08', '2026-12-09')).toBe('1 ngày')
    expect(stayDuration('2026-11-26', '2026-12-09')).toBe('13 ngày')
    expect(stayDuration('2026-11-25', '2026-12-09')).toBe('2 tuần')
    expect(stayDuration('2026-11-16', '2026-12-09')).toBe('3 tuần 2 ngày')
  })

  it('keeps weeks until two full calendar months have passed', () => {
    // 59 ngày nhưng chưa đủ 2 tháng (10/10 -> 10/12 mới đủ)
    expect(stayDuration('2026-10-10', '2026-12-08')).toBe('8 tuần 3 ngày')
    expect(stayDuration('2026-10-09', '2026-12-09')).toBe('2 tháng')
    expect(stayDuration('2026-10-05', '2026-12-09')).toBe('2 tháng 4 ngày')
  })

  it('clamps month ends (31/12 + 2 tháng = 28/02, 29/02 năm nhuận)', () => {
    expect(stayDuration('2025-12-31', '2026-02-28')).toBe('2 tháng')
    expect(stayDuration('2023-12-31', '2024-02-28')).toBe('8 tuần 3 ngày')
    expect(stayDuration('2023-12-31', '2024-02-29')).toBe('2 tháng')
    expect(stayDuration('2026-01-31', '2026-02-28')).toBe('4 tuần')
    expect(stayDuration('2026-01-31', '2026-04-30')).toBe('3 tháng')
    expect(stayDuration('2026-01-31', '2026-05-01')).toBe('3 tháng 1 ngày')
  })

  it('switches to years at exactly 12 months and drops the days', () => {
    expect(stayDuration('2025-12-10', '2026-12-09')).toBe('11 tháng 29 ngày')
    expect(stayDuration('2025-12-09', '2026-12-09')).toBe('1 năm')
    expect(stayDuration('2024-02-29', '2025-02-28')).toBe('1 năm')
    expect(stayDuration('2024-09-01', '2026-12-09')).toBe('2 năm 3 tháng')
  })

  it('shows the start date when the stay begins in the future', () => {
    expect(stayDuration('2026-12-10', '2026-12-09')).toBe('Sẽ vào 10/12/2026')
  })
})

describe('currentStayByTenant', () => {
  it('maps tenants to their stay, keeping the earliest move-in when listed twice', () => {
    const map = currentStayByTenant([
      resident({ tenantId: 1, roomCode: 'P102', moveInDate: '2026-05-01' }),
      resident({ tenantId: 2, roomCode: 'P201', moveInDate: '2026-03-01' }),
      resident({ tenantId: 1, roomCode: 'P101', moveInDate: '2026-02-01' }),
    ])

    expect(map.get(1)?.roomCode).toBe('P101')
    expect(map.get(2)?.roomCode).toBe('P201')
    expect(map.get(3)).toBeUndefined()
  })
})
