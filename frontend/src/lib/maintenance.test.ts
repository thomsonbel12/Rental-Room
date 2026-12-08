import { describe, expect, it } from 'vitest'
import type { MaintenanceResponse } from '../api/types'
import { defaultResolvedDate, filterMaintenance, isUnfinished, placeLabel, summarizeMaintenance } from './maintenance'

function request(id: number, overrides: Partial<MaintenanceResponse> = {}): MaintenanceResponse {
  return {
    id,
    roomId: 1,
    roomCode: 'P101',
    title: 'Vòi nước rỉ',
    description: null,
    status: 'OPEN',
    reportedDate: '2026-12-01',
    resolvedDate: null,
    cost: null,
    expenseId: null,
    ...overrides,
  }
}

const tap = request(1)
const light = request(2, { roomId: null, roomCode: null, title: 'Đèn cầu thang', status: 'IN_PROGRESS' })
const aircon = request(3, {
  roomId: 2,
  roomCode: 'P102',
  title: 'Máy lạnh',
  description: 'Chảy nước',
  status: 'DONE',
  resolvedDate: '2026-12-05',
  cost: 300_000,
  expenseId: 9,
})
const all = [tap, light, aircon]

describe('maintenance helpers', () => {
  it('names the place: room code or common area', () => {
    expect(placeLabel(tap)).toBe('P101')
    expect(placeLabel(light)).toBe('Khu chung')
  })

  it('treats OPEN and IN_PROGRESS as unfinished', () => {
    expect(all.filter(isUnfinished).map((m) => m.id)).toEqual([1, 2])
  })

  it('filters by status group', () => {
    expect(filterMaintenance(all, 'all', '').map((m) => m.id)).toEqual([1, 2, 3])
    expect(filterMaintenance(all, 'unfinished', '').map((m) => m.id)).toEqual([1, 2])
    expect(filterMaintenance(all, 'done', '').map((m) => m.id)).toEqual([3])
  })

  it('searches title, description and place without accents', () => {
    expect(filterMaintenance(all, 'all', 'den cau').map((m) => m.id)).toEqual([2])
    expect(filterMaintenance(all, 'all', 'chay nuoc').map((m) => m.id)).toEqual([3])
    expect(filterMaintenance(all, 'all', 'khu chung').map((m) => m.id)).toEqual([2])
    expect(filterMaintenance(all, 'all', 'p102').map((m) => m.id)).toEqual([3])
    expect(filterMaintenance(all, 'done', 'voi').map((m) => m.id)).toEqual([])
  })

  it('summarizes unfinished count and total repair cost', () => {
    expect(summarizeMaintenance(all)).toEqual({ total: 3, unfinished: 2, cost: 300_000 })
    expect(summarizeMaintenance([])).toEqual({ total: 0, unfinished: 0, cost: 0 })
  })

  it('counts only costs still recorded as an expense (expense deleted by hand is not spent twice)', () => {
    const orphan = { ...aircon, id: 4, cost: 99_000, expenseId: null }
    expect(summarizeMaintenance([...all, orphan]).cost).toBe(300_000)
  })

  it('suggests today as resolved date, but never before the reported date', () => {
    expect(defaultResolvedDate('2026-12-01', '2026-12-09')).toBe('2026-12-09')
    expect(defaultResolvedDate('2026-12-10', '2026-12-09')).toBe('2026-12-10')
  })
})
