import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { clickableRow } from './rowClick'

function Row({ open }: { open: () => void }) {
  return (
    <ul>
      <li {...clickableRow<HTMLLIElement>(open, 'Sửa Máy lạnh')}>
        Máy lạnh <button type="button">Xoá</button>
      </li>
    </ul>
  )
}

describe('clickableRow', () => {
  it('opens on a single click but ignores the second click of a double-click', () => {
    const open = vi.fn()
    render(<Row open={open} />)
    const row = screen.getByRole('listitem', { name: 'Sửa Máy lạnh' })

    fireEvent.click(row, { detail: 1 })
    fireEvent.click(row, { detail: 2 })

    expect(open).toHaveBeenCalledTimes(1)
  })

  it('ignores clicks on buttons inside the row', () => {
    const open = vi.fn()
    render(<Row open={open} />)
    fireEvent.click(screen.getByRole('button', { name: 'Xoá' }), { detail: 1 })
    expect(open).not.toHaveBeenCalled()
  })

  it('opens with Enter / Space on the row, but not on a held-down (repeating) key', () => {
    const open = vi.fn()
    render(<Row open={open} />)
    const row = screen.getByRole('listitem', { name: 'Sửa Máy lạnh' })

    fireEvent.keyDown(row, { key: 'Enter' })
    fireEvent.keyDown(row, { key: ' ' })
    fireEvent.keyDown(row, { key: 'Enter', repeat: true })

    expect(open).toHaveBeenCalledTimes(2)
  })
})
