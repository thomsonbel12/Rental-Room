import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_SIDEBAR_PREFS,
  railLabel,
  readSidebarPrefs,
  saveSidebarPrefs,
  SIDEBAR_STORAGE_KEY,
  toggleGroup,
  visibleItems,
} from './sidebarPrefs'

describe('sidebar prefs', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('defaults to expanded with every group open', () => {
    expect(readSidebarPrefs()).toEqual({ collapsed: false, closedGroups: [] })
  })

  it('saves and reads back the choice', () => {
    saveSidebarPrefs({ collapsed: true, closedGroups: ['Quản lý'] })
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe('{"collapsed":true,"closedGroups":["Quản lý"]}')
    expect(readSidebarPrefs()).toEqual({ collapsed: true, closedGroups: ['Quản lý'] })
  })

  it('falls back to the default for broken or odd values', () => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, '{not json')
    expect(readSidebarPrefs()).toEqual(DEFAULT_SIDEBAR_PREFS)
    localStorage.setItem(SIDEBAR_STORAGE_KEY, 'null')
    expect(readSidebarPrefs()).toEqual(DEFAULT_SIDEBAR_PREFS)
    localStorage.setItem(SIDEBAR_STORAGE_KEY, '{"collapsed":"yes","closedGroups":["A",1]}')
    expect(readSidebarPrefs()).toEqual({ collapsed: false, closedGroups: ['A'] })
  })

  it('keeps working when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readSidebarPrefs()).toEqual(DEFAULT_SIDEBAR_PREFS)
    expect(() => saveSidebarPrefs({ collapsed: true, closedGroups: [] })).not.toThrow()
  })

  it('toggles a group without touching the old prefs', () => {
    const before = { collapsed: false, closedGroups: ['Hằng tháng'] }
    expect(toggleGroup(before, 'Quản lý').closedGroups).toEqual(['Hằng tháng', 'Quản lý'])
    expect(toggleGroup(before, 'Hằng tháng').closedGroups).toEqual([])
    expect(before.closedGroups).toEqual(['Hằng tháng'])
  })

  it('shows every item of an open group, only the current page of a closed one', () => {
    const items = [{ key: 'rooms' }, { key: 'tenants' }]
    expect(visibleItems(items, true, 'rooms')).toEqual(items)
    expect(visibleItems(items, false, 'tenants')).toEqual([{ key: 'tenants' }])
    expect(visibleItems(items, false, 'dashboard')).toEqual([])
  })
})

describe('railLabel', () => {
  it('collapsed: sr-only text (still the button name); expanded: one-line fading label', () => {
    expect(railLabel(true)).toBe('lg:sr-only')
    expect(railLabel(false)).toBe('rail-label')
  })
})
