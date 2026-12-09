import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { pickMonth } from '../pages/testUtils'
import MonthField from './MonthField'
import MonthInput from './MonthInput'

describe('MonthInput', () => {
  it('shows the month in Vietnamese', () => {
    render(<MonthInput value="2026-11" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /Tháng 11\/2026/ })).toBeInTheDocument()
  })

  it('picks a month in another year', async () => {
    const onChange = vi.fn()
    render(<MonthInput value="2026-11" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: /Tháng 11\/2026/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Năm trước' }))
    await userEvent.click(screen.getByRole('button', { name: 'Tháng 3/2025' }))
    expect(onChange).toHaveBeenCalledWith('2025-03')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('marks the selected month', async () => {
    render(<MonthInput value="2026-11" onChange={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: /Tháng 11\/2026/ }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Tháng 11/2026' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(dialog).getByRole('button', { name: 'Tháng 10/2026' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('Escape closes the popup', async () => {
    render(<MonthInput value="2026-11" onChange={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: /Tháng 11\/2026/ }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('MonthInput previous / next buttons', () => {
  it('steps one month back and forward', async () => {
    const onChange = vi.fn()
    render(<MonthInput value="2026-11" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Tháng trước: 10/2026' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-10')
    await userEvent.click(screen.getByRole('button', { name: 'Tháng sau: 12/2026' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-12')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('rolls over the year', async () => {
    const onChange = vi.fn()
    const { rerender } = render(<MonthInput value="2026-12" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Tháng sau: 01/2027' }))
    expect(onChange).toHaveBeenLastCalledWith('2027-01')
    rerender(<MonthInput value="2027-01" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Tháng trước: 12/2026' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-12')
  })

  it('disables the button that would cross min / max, with the reason in title', async () => {
    const onChange = vi.fn()
    render(<MonthInput value="2026-11" onChange={onChange} min="2026-11" max="2026-11" />)
    const previous = screen.getByRole('button', { name: /^Tháng trước/ })
    const next = screen.getByRole('button', { name: /^Tháng sau/ })
    expect(previous).toBeDisabled()
    expect(next).toBeDisabled()
    expect(previous).toHaveAttribute('title', expect.stringContaining('11/2026'))
    expect(next).toHaveAttribute('title', expect.stringContaining('11/2026'))
    await userEvent.click(previous)
    await userEvent.click(next)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('disables both buttons when no month is chosen', () => {
    render(<MonthInput value="" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /^Tháng trước/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Tháng sau/ })).toBeDisabled()
  })

  it('keeps DOM order equal to the visual order, so Tab goes ‹ → month → ›', async () => {
    const user = userEvent.setup()
    render(<MonthInput value="2026-11" onChange={() => {}} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
      'Tháng trước: 10/2026',
      'Tháng 11/2026',
      'Tháng sau: 12/2026',
    ])
    await user.tab()
    expect(screen.getByRole('button', { name: 'Tháng trước: 10/2026' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Tháng 11/2026' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Tháng sau: 12/2026' })).toHaveFocus()
  })

  it('MonthField labels the main button (not ‹) and the label opens the popover', async () => {
    render(<MonthField label="Tháng" className="w-48" value="2026-11" onChange={() => {}} />)
    const main = screen.getByLabelText('Tháng')
    expect(main).toHaveTextContent('Tháng 11/2026')
    expect(main.id).not.toBe('')
    await userEvent.click(screen.getByText('Tháng', { selector: 'label' }))
    expect(screen.getByRole('dialog', { name: 'Chọn tháng' })).toBeInTheDocument()
  })

  it('closes an open popover when stepping', async () => {
    const onChange = vi.fn()
    render(<MonthInput value="2026-11" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: /Tháng 11\/2026/ }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tháng sau: 12/2026' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-12')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('pickMonth helper', () => {
  it('navigates forward and backward to the target year', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<MonthInput value="2026-11" onChange={onChange} />)
    await pickMonth(user, screen.getByRole('button', { name: /Tháng 11\/2026/ }), '2028-02')
    expect(onChange).toHaveBeenLastCalledWith('2028-02')
    await pickMonth(user, screen.getByRole('button', { name: /Tháng 11\/2026/ }), '2024-12')
    expect(onChange).toHaveBeenLastCalledWith('2024-12')
  })
})
