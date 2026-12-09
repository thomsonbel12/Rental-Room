import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import Popover from './Popover'

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <div className="table-wrap" data-testid="clipper" style={{ overflowX: 'auto' }}>
        <span className="date-input">
          <button type="button" onClick={() => setOpen(true)}>
            Mở
          </button>
          <Popover open={open} onClose={() => setOpen(false)} label="Hộp thử">
            <button type="button">Bên trong</button>
            <button type="button" tabIndex={-1}>
              Không Tab tới
            </button>
            <button type="button">Cuối</button>
          </Popover>
        </span>
      </div>
      <button type="button">Bên ngoài</button>
    </div>
  )
}

describe('Popover', () => {
  it('ignores Escape while an IME is composing text', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape', isComposing: true })
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape', keyCode: 229 })
    expect(screen.getByRole('dialog', { name: 'Hộp thử' })).toBeInTheDocument()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('renders into <body>, outside the scrolling container, so it is never clipped', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    const dialog = screen.getByRole('dialog', { name: 'Hộp thử' })
    expect(dialog.parentElement).toBe(document.body)
    expect(screen.getByTestId('clipper')).not.toContainElement(dialog)
  })

  it('clicking inside stays open; clicking outside closes', async () => {
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Mở' })
    await userEvent.click(opener)
    await userEvent.click(screen.getByRole('button', { name: 'Bên trong' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Bên ngoài' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Tab from the opener moves focus into the popover', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Bên trong' })).toHaveFocus()
  })

  it('Escape closes and returns focus to the opener', async () => {
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Mở' })
    await userEvent.click(opener)
    await userEvent.tab()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('Shift+Tab from the first control closes and returns focus to the opener', async () => {
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Mở' })
    await userEvent.click(opener)
    await userEvent.tab()
    await userEvent.tab({ shift: true })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('Tab from the last control (skipping tabindex=-1) closes and returns focus to the opener', async () => {
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Mở' })
    await userEvent.click(opener)
    await userEvent.tab() // Bên trong
    await userEvent.tab() // Cuối (nút tabindex=-1 bị bỏ qua)
    expect(screen.getByRole('button', { name: 'Cuối' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })
})
