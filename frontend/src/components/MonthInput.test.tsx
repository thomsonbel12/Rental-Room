import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { pickMonth } from '../pages/testUtils'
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
