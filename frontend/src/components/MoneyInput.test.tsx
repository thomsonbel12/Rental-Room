import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import MoneyInput from './MoneyInput'

// Ô có state thật như trong các trang; onDigits để xem giá trị gửi ra ngoài
function Harness({ initial = '', onDigits }: { initial?: string; onDigits?: (v: string) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <label>
      Tiền phòng
      <MoneyInput
        value={value}
        onChange={(v) => {
          setValue(v)
          onDigits?.(v)
        }}
      />
    </label>
  )
}

describe('MoneyInput', () => {
  it('shows the value with a dot every thousand', () => {
    render(<Harness initial="2500000" />)
    expect(screen.getByLabelText('Tiền phòng')).toHaveValue('2.500.000')
  })

  it('formats while typing and gives out digits only', async () => {
    const onDigits = vi.fn()
    render(<Harness onDigits={onDigits} />)

    await userEvent.type(screen.getByLabelText('Tiền phòng'), '2500000')

    expect(screen.getByLabelText('Tiền phòng')).toHaveValue('2.500.000')
    expect(onDigits).toHaveBeenLastCalledWith('2500000')
  })

  it('ignores anything that is not a digit', async () => {
    render(<Harness />)

    await userEvent.type(screen.getByLabelText('Tiền phòng'), '1a2-3,4')

    expect(screen.getByLabelText('Tiền phòng')).toHaveValue('1.234')
  })

  it('keeps the caret after the typed digit when typing in the middle', async () => {
    render(<Harness initial="123" />)
    const input = screen.getByLabelText('Tiền phòng') as HTMLInputElement

    // "123": con trỏ sau "1", gõ 9 → "1.923" (dấu chấm mới chen vào), con trỏ phải ngay sau 9 (vị trí 3)
    await userEvent.type(input, '9', { initialSelectionStart: 1, initialSelectionEnd: 1 })

    expect(input).toHaveValue('1.923')
    expect(input.selectionStart).toBe(3)
  })

  it('keeps the zeros when the first digit is deleted and replaced', async () => {
    const onDigits = vi.fn()
    render(<Harness initial="1000000" onDigits={onDigits} />)
    const input = screen.getByLabelText('Tiền phòng') as HTMLInputElement

    // con trỏ sau "1": xoá 1 rồi gõ 2 → phải là 2.000.000, không phải 2
    await userEvent.type(input, '{Backspace}2', { initialSelectionStart: 1, initialSelectionEnd: 1 })

    expect(input).toHaveValue('2.000.000')
    expect(onDigits).toHaveBeenLastCalledWith('2000000')
  })

  it('drops leading zeros when leaving the field', async () => {
    const onDigits = vi.fn()
    render(<Harness initial="1000000" onDigits={onDigits} />)
    const input = screen.getByLabelText('Tiền phòng') as HTMLInputElement

    await userEvent.type(input, '{Backspace}', { initialSelectionStart: 1, initialSelectionEnd: 1 })
    await userEvent.tab()

    expect(input).toHaveValue('0')
    expect(onDigits).toHaveBeenLastCalledWith('0')
  })

  it('opens the numeric keyboard on phones', () => {
    render(<Harness />)
    expect(screen.getByLabelText('Tiền phòng')).toHaveAttribute('inputmode', 'numeric')
  })
})
