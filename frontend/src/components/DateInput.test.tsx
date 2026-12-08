import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import DateInput from './DateInput'

// Ô có state thật như trong các trang; onIso để xem giá trị gửi ra ngoài
function Harness({
  initial = '',
  min,
  max,
  onIso,
}: {
  initial?: string
  min?: string
  max?: string
  onIso?: (v: string) => void
}) {
  const [value, setValue] = useState(initial)
  return (
    <label>
      Ngày bắt đầu
      <DateInput
        value={value}
        min={min}
        max={max}
        onChange={(v) => {
          setValue(v)
          onIso?.(v)
        }}
      />
    </label>
  )
}

describe('DateInput', () => {
  it('shows the ISO value as dd/mm/yyyy', () => {
    render(<Harness initial="2026-12-05" />)
    expect(screen.getByLabelText('Ngày bắt đầu')).toHaveValue('05/12/2026')
  })

  it('typing a valid date calls onChange with ISO', async () => {
    const onIso = vi.fn()
    render(<Harness onIso={onIso} />)
    await userEvent.type(screen.getByLabelText('Ngày bắt đầu'), '01/02/2026')
    expect(onIso).toHaveBeenLastCalledWith('2026-02-01')
  })

  it('invalid date shows an error and clears the value', async () => {
    const onIso = vi.fn()
    render(<Harness onIso={onIso} />)
    await userEvent.type(screen.getByLabelText('Ngày bắt đầu'), '31/02/2026')
    await userEvent.tab()
    expect(screen.getByText('Ngày không hợp lệ (dd/mm/yyyy)')).toBeInTheDocument()
    expect(onIso).toHaveBeenLastCalledWith('')
  })

  it('date before min is rejected', async () => {
    const onIso = vi.fn()
    render(<Harness min="2026-01-10" onIso={onIso} />)
    await userEvent.type(screen.getByLabelText('Ngày bắt đầu'), '09/01/2026')
    await userEvent.tab()
    expect(screen.getByText('Ngày không được trước 10/01/2026')).toBeInTheDocument()
    expect(onIso).toHaveBeenLastCalledWith('')
  })

  it('date after max is rejected', async () => {
    const onIso = vi.fn()
    render(<Harness max="2026-01-10" onIso={onIso} />)
    await userEvent.type(screen.getByLabelText('Ngày bắt đầu'), '11/01/2026')
    await userEvent.tab()
    expect(screen.getByText('Ngày không được sau 10/01/2026')).toBeInTheDocument()
    expect(onIso).toHaveBeenLastCalledWith('')
  })

  it('calendar is Vietnamese and picks a day', async () => {
    const onIso = vi.fn()
    render(<Harness initial="2026-12-05" onIso={onIso} />)
    await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(/tháng mười hai/i)
    const headers = dialog.querySelectorAll('th')
    expect(headers[0]).toHaveTextContent(/^Th 2$/)
    await userEvent.click(screen.getByRole('button', { name: /15/ }))
    expect(onIso).toHaveBeenLastCalledWith('2026-12-15')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Escape closes the calendar and returns focus to the button', async () => {
    render(<Harness initial="2026-12-05" />)
    const button = screen.getByRole('button', { name: 'Chọn ngày' })
    await userEvent.click(button)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
  })

  it('keeps focus in the text input while the calendar is open', async () => {
    render(<Harness initial="2026-12-05" />)
    await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }))
    // Lịch mở nằm trong <label> nên text của label dài ra; tìm ô theo placeholder
    const input = screen.getByPlaceholderText('dd/mm/yyyy')
    await userEvent.clear(input)
    await userEvent.type(input, '01/02')
    expect(input).toHaveFocus()
    expect(input).toHaveValue('01/02')
  })

  it('blocks form submit for invalid text and allows valid text', async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Harness initial="2026-12-05" />
        <button type="submit">Lưu</button>
      </form>,
    )
    const input = screen.getByLabelText('Ngày bắt đầu')
    await userEvent.clear(input)
    await userEvent.type(input, '31/02/2026')
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(onSubmit).not.toHaveBeenCalled()
    await userEvent.clear(input)
    await userEvent.type(input, '01/02/2026')
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
