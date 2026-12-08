import { render, screen } from '@testing-library/react'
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
          </Popover>
        </span>
      </div>
      <button type="button">Bên ngoài</button>
    </div>
  )
}

describe('Popover', () => {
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
})
