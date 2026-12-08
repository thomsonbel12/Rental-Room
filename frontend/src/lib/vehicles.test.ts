import { describe, expect, it } from 'vitest'
import type { CurrentVehicleResponse } from '../api/types'
import { filterVehicles, summarizeVehicles } from './vehicles'

function vehicle(overrides: Partial<CurrentVehicleResponse>): CurrentVehicleResponse {
  return {
    id: 1,
    type: 'MOTORBIKE',
    plate: '59X1-111.11',
    monthlyFee: 100_000,
    note: null,
    tenantId: 1,
    ownerName: 'AN',
    roomId: 1,
    roomCode: 'P101',
    ...overrides,
  }
}

describe('summarizeVehicles', () => {
  it('counts by type in a fixed order and sums the monthly fee', () => {
    const list = [
      vehicle({ id: 1, type: 'CAR', monthlyFee: 1_000_000 }),
      vehicle({ id: 2 }),
      vehicle({ id: 3, type: 'BICYCLE', plate: null, monthlyFee: 0 }),
      vehicle({ id: 4 }),
    ]
    expect(summarizeVehicles(list)).toEqual({
      total: 4,
      byType: '2 xe máy · 1 xe đạp · 1 ô tô',
      byTypeParts: ['2 xe máy', '1 xe đạp', '1 ô tô'],
      monthlyFee: 1_200_000,
    })
  })

  it('is empty for no vehicles', () => {
    expect(summarizeVehicles([])).toEqual({ total: 0, byType: '', byTypeParts: [], monthlyFee: 0 })
  })
})

describe('filterVehicles', () => {
  const list = [
    vehicle({ id: 1, plate: '59X1-111.11', ownerName: 'NGUYỄN VĂN ĐỨC' }),
    vehicle({ id: 2, plate: null, type: 'BICYCLE', ownerName: 'TRẦN HOA' }),
  ]

  it('finds by plate ignoring punctuation', () => {
    expect(filterVehicles(list, '59x1111').map((v) => v.id)).toEqual([1])
  })

  it('finds by owner name without accents', () => {
    expect(filterVehicles(list, 'tran hoa').map((v) => v.id)).toEqual([2])
  })
})
