import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatDate, formatDateTime, formatPeriod, formatVnd, parseVnDate, previousPeriod } from './format'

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
