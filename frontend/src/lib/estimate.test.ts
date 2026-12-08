import { describe, expect, it } from 'vitest'
import { estimateBill } from './estimate'

const settings = { electricityPrice: 3500, waterPrice: 15000, fixedFees: [{ name: 'Rác', amount: 20000 }] }

describe('estimateBill', () => {
  it('adds rent, electricity, water and every fixed fee', () => {
    const estimate = estimateBill({
      previousElectricity: 100,
      previousWater: 10,
      electricity: 150,
      water: 15,
      settings,
      roomFees: [],
      rent: 2_500_000,
    })

    expect(estimate).toEqual({
      electricity: 175000,
      water: 75000,
      fees: [{ name: 'Rác', amount: 20000 }],
      rent: 2500000,
      total: 2770000,
    })
  })

  it('returns null when a new reading is lower than the previous one', () => {
    expect(
      estimateBill({ previousElectricity: 100, previousWater: 10, electricity: 99, water: 15, settings, roomFees: [], rent: 0 }),
    ).toBeNull()
    expect(
      estimateBill({ previousElectricity: 100, previousWater: 10, electricity: 150, water: 9, settings, roomFees: [], rent: 0 }),
    ).toBeNull()
  })

  it('charges nothing for electricity when the reading did not change', () => {
    const estimate = estimateBill({
      previousElectricity: 100,
      previousWater: 10,
      electricity: 100,
      water: 10,
      settings,
      roomFees: [],
      rent: 1_000_000,
    })

    expect(estimate?.electricity).toBe(0)
    expect(estimate?.total).toBe(1_020_000)
  })

  it('adds the room fees after the shared fees', () => {
    const estimate = estimateBill({
      previousElectricity: 100,
      previousWater: 10,
      electricity: 100,
      water: 10,
      settings,
      roomFees: [{ name: 'Máy lạnh', amount: 200_000 }],
      rent: 1_000_000,
    })

    expect(estimate?.fees).toEqual([
      { name: 'Rác', amount: 20000 },
      { name: 'Máy lạnh', amount: 200_000 },
    ])
    expect(estimate?.total).toBe(1_220_000)
  })
})
