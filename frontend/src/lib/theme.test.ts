import { afterEach, expect, it, vi } from 'vitest'
import { applyTheme, getInitialTheme, THEME_STORAGE_KEY } from './theme'

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('uses the stored theme', () => {
  localStorage.setItem(THEME_STORAGE_KEY, 'dark')
  expect(getInitialTheme()).toBe('dark')
})

it('ignores an invalid stored value and follows the system dark setting', () => {
  localStorage.setItem(THEME_STORAGE_KEY, 'purple')
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(prefers-color-scheme: dark)' }))
  expect(getInitialTheme()).toBe('dark')
})

it('defaults to light when nothing is stored and matchMedia is missing', () => {
  vi.stubGlobal('matchMedia', undefined)
  expect(getInitialTheme()).toBe('light')
})

it('does not throw when localStorage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(getInitialTheme()).toBe('light')
  expect(() => applyTheme('dark')).not.toThrow()
  expect(document.documentElement.dataset.theme).toBe('dark')
})

it('applyTheme sets data-theme on <html> and stores the choice', () => {
  applyTheme('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
})
