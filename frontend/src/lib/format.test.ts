import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatDate, formatDateTime, formatPeriod, formatVnd, parseVnDate, previousPeriod, shiftMonth } from './format'

describe('shiftMonth', () => {
  it('moves forward and back inside a year', () => {
    expect(shiftMonth('2026-11', 1)).toBe('2026-12')
    expect(shiftMonth('2026-11', -1)).toBe('2026-10')
    expect(shiftMonth('2026-11', 0)).toBe('2026-11')
  })

  it('rolls over the year boundary', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(shiftMonth('2026-03', -15)).toBe('2024-12')
    expect(shiftMonth('2026-03', 22)).toBe('2028-01')
  })

  it('returns null for invalid input', () => {
    expect(shiftMonth('', 1)).toBeNull()
    expect(shiftMonth('2026-13', 1)).toBeNull()
    expect(shiftMonth('2026-1', 1)).toBeNull()
    expect(shiftMonth('11/2026', 1)).toBeNull()
    expect(shiftMonth('2026-11', 0.5)).toBeNull()
    expect(shiftMonth('2026-11', Number.NaN)).toBeNull()
    expect(shiftMonth('9999-12', 1)).toBeNull()
    expect(shiftMonth('1000-01', -1)).toBeNull()
  })
})

describe('formatVnd', () => {
  it('uses dot separators and the dong sign', () => {
    const text = formatVnd(3307500)
    expect(text).toContain('3.307.500')
    expect(text).toContain('₫')
  })
})

describe('formatPeriod', () => {
  it('turns YYYY-MM into MM/YYYY', () => {
    expect(formatPeriod('2026-12')).toBe('12/2026')
  })
})

describe('previousPeriod', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns the month before the current one, zero-padded', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 3, 15))
    expect(previousPeriod()).toBe('2026-03')
  })

  it('goes back to December of the previous year in January', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2027, 0, 5))
    expect(previousPeriod()).toBe('2026-12')
  })
})

describe('formatDate', () => {
  it('turns YYYY-MM-DD into dd/MM/yyyy', () => {
    expect(formatDate('2026-12-01')).toBe('01/12/2026')
  })
})

describe('formatDateTime', () => {
  it('turns an ISO local date-time into dd/MM/yyyy HH:mm', () => {
    expect(formatDateTime('2026-12-08T09:05:30')).toBe('08/12/2026 09:05')
  })
})

describe('parseVnDate', () => {
  it('parses dd/mm/yyyy into an ISO date', () => {
    expect(parseVnDate('05/12/2026')).toBe('2026-12-05')
    expect(parseVnDate('5/1/2026')).toBe('2026-01-05')
  })

  it('rejects wrong or nonexistent dates', () => {
    expect(parseVnDate('31/02/2026')).toBeNull()
    expect(parseVnDate('1/1/26')).toBeNull()
    expect(parseVnDate('')).toBeNull()
  })
})
