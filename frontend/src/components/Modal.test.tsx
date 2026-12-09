import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import DateInput from './DateInput'
import Modal from './Modal'

function Harness({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState('2026-12-08')
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Mở
      </button>
      {open && (
        <Modal
          title="Hộp thử"
          onClose={() => {
            onClose()
            setOpen(false)
          }}
        >
          <label>
            Ngày
            <DateInput value={date} onChange={setDate} />
          </label>
        </Modal>
      )}
    </>
  )
}

// Hộp thoại mở từ trong hộp thoại khác (vd "Chọn người ở cùng" trong form Tạo hợp đồng)
function NestedHarness({ onCloseOuter }: { onCloseOuter: () => void }) {
  const [inner, setInner] = useState(false)
  return (
    <>
      <Modal title="Hộp ngoài" onClose={onCloseOuter}>
        <button type="button" onClick={() => setInner(true)}>
          Mở hộp trong
        </button>
      </Modal>
      {inner && (
        <Modal title="Hộp trong" onClose={() => setInner(false)}>
          <input aria-label="Ô trong" />
          <button type="button">Nút trong</button>
        </Modal>
      )}
    </>
  )
}

describe('Modal', () => {
  it('a dialog opened on top takes Escape and Tab for itself', async () => {
    const onCloseOuter = vi.fn()
    render(<NestedHarness onCloseOuter={onCloseOuter} />)
    const opener = screen.getByRole('button', { name: 'Mở hộp trong' })
    await userEvent.click(opener)

    expect(screen.getByLabelText('Ô trong')).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Nút trong' })).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Hộp trong' })).toBeNull()
    expect(onCloseOuter).not.toHaveBeenCalled()
    expect(opener).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    expect(onCloseOuter).toHaveBeenCalledTimes(1)
  })

  it('has a close button that can be disabled', () => {
    render(
      <Modal title="Hộp khoá" onClose={vi.fn()} closeDisabled>
        <p>Nội dung</p>
      </Modal>,
    )
    expect(screen.getByRole('button', { name: 'Đóng' })).toBeDisabled()
  })

  it('is a labelled dialog in <body>, focuses the first field and returns focus on Escape', async () => {
    const onClose = vi.fn()
    const { container } = render(<Harness onClose={onClose} />)
    const opener = screen.getByRole('button', { name: 'Mở' })
    await userEvent.click(opener)

    const dialog = screen.getByRole('dialog', { name: 'Hộp thử' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(container.contains(dialog)).toBe(false)
    expect(screen.getByLabelText('Ngày')).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
  })

  it('closes with the Đóng button', async () => {
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders an opened date popup inside the dialog, so aria-modal does not hide it', async () => {
    render(<Harness onClose={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }))

    const dialog = screen.getByRole('dialog', { name: 'Hộp thử' })
    expect(dialog).toContainElement(screen.getByRole('dialog', { name: 'Chọn ngày' }))
  })

  it('a date popup inside stays open on click and takes Escape for itself', async () => {
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }))
    const calendar = screen.getByRole('dialog', { name: 'Chọn ngày' })

    await userEvent.click(within(calendar).getByRole('button', { name: /15/ }))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Ngày')).toHaveValue('15/12/2026')

    await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Chọn ngày' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Hộp thử' })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
