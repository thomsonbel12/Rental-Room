import { afterEach, describe, expect, it, vi } from 'vitest'
import { currentPeriod, formatPeriod, formatVnd } from './format'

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

describe('currentPeriod', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('zero-pads the month', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 2, 15))
    expect(currentPeriod()).toBe('2026-03')
  })
})
