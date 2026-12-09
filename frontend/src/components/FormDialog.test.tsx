import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import FormDialog from './FormDialog'

function Harness({ onSubmit }: { onSubmit: (name: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Mở form
      </button>
      {open && (
        <FormDialog
          title="Thêm thử"
          submitLabel="Thêm"
          onClose={() => setOpen(false)}
          onSubmit={async () => {
            await onSubmit(name)
            setOpen(false)
          }}
        >
          <label className="field">
            Tên
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="field">
            Ghi chú
            <input />
          </label>
        </FormDialog>
      )}
    </>
  )
}

describe('FormDialog', () => {
  it('focuses the first field, submits and lets the caller close it', async () => {
    const onSubmit = vi.fn(async () => {})
    render(<Harness onSubmit={onSubmit} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở form' }))

    const dialog = screen.getByRole('dialog', { name: 'Thêm thử' })
    expect(within(dialog).getByLabelText('Tên')).toHaveFocus()
    await userEvent.type(within(dialog).getByLabelText('Tên'), 'An')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    expect(onSubmit).toHaveBeenCalledWith('An')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: 'Mở form' })).toHaveFocus()
  })

  it('shows the error inside and stays open when submitting fails', async () => {
    render(<Harness onSubmit={() => Promise.reject(new Error('Tên đã tồn tại'))} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở form' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm thử' })
    await userEvent.type(within(dialog).getByLabelText('Tên'), 'An')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Tên đã tồn tại')
    expect(screen.getByRole('dialog', { name: 'Thêm thử' })).toBeInTheDocument()
  })

  it('closes with Huỷ, Escape and the backdrop', async () => {
    render(<Harness onSubmit={vi.fn(async () => {})} />)
    const open = () => userEvent.click(screen.getByRole('button', { name: 'Mở form' }))

    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    await open()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()

    await open()
    await userEvent.click(document.querySelector('.modal-backdrop') as HTMLElement)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('cannot be closed while saving', async () => {
    let finish: () => void = () => {}
    render(<Harness onSubmit={() => new Promise<void>((resolve) => (finish = resolve))} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở form' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm thử' })
    await userEvent.type(within(dialog).getByLabelText('Tên'), 'An')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    expect(within(dialog).getByRole('button', { name: 'Thêm' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Huỷ' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Đóng' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(document.querySelector('.modal-backdrop') as HTMLElement)
    expect(screen.getByRole('dialog', { name: 'Thêm thử' })).toBeInTheDocument()

    finish()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
