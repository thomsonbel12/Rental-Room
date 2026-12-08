import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Vitest không bật globals nên Testing Library không tự dọn DOM sau mỗi test.
// restoreAllMocks: trả window.confirm, Date.now... về như cũ sau mỗi test (spy không lọt sang test sau)
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
