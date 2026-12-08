import { describe, expect, it } from 'vitest'
import { placeBox } from './popover'

// Màn hình 1000 × 800, hộp 260 × 200
const W = 1000
const H = 800
const rect = (left: number, right: number, top = 100, bottom = 144) => ({ left, right, top, bottom })

describe('placeBox', () => {
  it('opens below the anchor, left edges aligned, when the anchor is on the left half', () => {
    expect(placeBox(rect(100, 380), 260, 200, W, H)).toEqual({ top: 148, left: 100 })
  })

  it('aligns right edges when the anchor is on the right half, so the box opens to the left', () => {
    // neo 700–980: mép phải hộp = 980
    expect(placeBox(rect(700, 980), 260, 200, W, H)).toEqual({ top: 148, left: 720 })
  })

  it('never goes past the right edge of the viewport', () => {
    expect(placeBox(rect(400, 420), 700, 200, W, H).left).toBe(W - 700 - 4)
  })

  it('never goes past the left edge of the viewport', () => {
    // neo hẹp ở nửa phải nhưng hộp rộng hơn phần bên trái của neo
    expect(placeBox(rect(560, 600), 900, 200, W, H).left).toBe(4)
  })

  it('flips above when there is no room below but room above', () => {
    expect(placeBox(rect(100, 380, 700, 744), 260, 200, W, H).top).toBe(700 - 4 - 200)
  })

  it('stays inside the viewport vertically when there is room neither below nor above', () => {
    expect(placeBox(rect(100, 380, 150, 194), 260, 700, W, H).top).toBe(H - 700 - 4)
  })
})
