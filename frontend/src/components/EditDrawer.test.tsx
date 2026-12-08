import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DateInput from './DateInput'
import EditDrawer from './EditDrawer'

function Harness({ onSave, saveDisabled = false }: { onSave: (name: string) => Promise<void>; saveDisabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('P101')
  const [date, setDate] = useState('2026-12-08')
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Mở
      </button>
      {open && (
        <EditDrawer
          title="Sửa phòng P101"
          onClose={() => setOpen(false)}
          saveDisabled={saveDisabled}
          onSave={async () => {
            await onSave(name)
            setOpen(false)
          }}
        >
          <label className="field">
            Mã phòng
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            Ngày
            <DateInput value={date} onChange={setDate} />
          </label>
        </EditDrawer>
      )}
    </>
  )
}

describe('EditDrawer', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is a labelled modal dialog in <body> that focuses the first field', async () => {
    const { container } = render(<Harness onSave={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))

    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })
    expect(drawer).toHaveAttribute('aria-modal', 'true')
    expect(container.contains(drawer)).toBe(false)
    expect(within(drawer).getByLabelText('Mã phòng')).toHaveFocus()
  })

  it('closes on Escape and returns focus to the opener', async () => {
    render(<Harness onSave={vi.fn()} />)
    const opener = screen.getByRole('button', { name: 'Mở' })
    await userEvent.click(opener)

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
  })

  it('closes with Huỷ without saving', async () => {
    const onSave = vi.fn()
    render(<Harness onSave={onSave} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))

    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('saves with Lưu or Enter in a field', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(<Harness onSave={onSave} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    await userEvent.type(screen.getByLabelText('Mã phòng'), 'A{Enter}')

    expect(onSave).toHaveBeenCalledWith('P101A')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the API error inside the drawer and stays open', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Mã phòng P102 đã tồn tại'))
    render(<Harness onSave={onSave} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))

    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })
    expect(await within(drawer).findByRole('alert')).toHaveTextContent('Mã phòng P102 đã tồn tại')
    expect(within(drawer).getByRole('button', { name: 'Lưu' })).toBeEnabled()
  })

  it('disables Lưu when saveDisabled', async () => {
    render(<Harness onSave={vi.fn()} saveDisabled />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  })

  it('ignores a backdrop click that comes right after opening (second click of a double-click)', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000)
    render(<Harness onSave={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    const backdrop = document.querySelector('.drawer-backdrop') as HTMLElement

    now.mockReturnValue(1_100)
    fireEvent.mouseDown(backdrop)
    fireEvent.click(backdrop)
    expect(screen.getByRole('dialog', { name: 'Sửa phòng P101' })).toBeInTheDocument()

    now.mockReturnValue(2_000)
    fireEvent.mouseDown(backdrop)
    fireEvent.click(backdrop)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not close when a press starts inside the drawer and ends on the backdrop', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000)
    render(<Harness onSave={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    vi.spyOn(Date, 'now').mockReturnValue(5_000)

    fireEvent.mouseDown(screen.getByLabelText('Mã phòng'))
    fireEvent.click(document.querySelector('.drawer-backdrop') as HTMLElement)

    expect(screen.getByRole('dialog', { name: 'Sửa phòng P101' })).toBeInTheDocument()
  })

  it('cannot be closed while saving (Escape, Huỷ, Đóng, backdrop)', async () => {
    let finish: () => void = () => {}
    const onSave = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    vi.spyOn(Date, 'now').mockReturnValue(1_000)
    render(<Harness onSave={onSave} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    vi.spyOn(Date, 'now').mockReturnValue(5_000)
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))

    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })
    expect(within(drawer).getByRole('button', { name: 'Huỷ' })).toBeDisabled()
    expect(within(drawer).getByRole('button', { name: 'Đóng' })).toBeDisabled()
    expect(within(drawer).getByRole('button', { name: 'Lưu' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    const backdrop = document.querySelector('.drawer-backdrop') as HTMLElement
    fireEvent.mouseDown(backdrop)
    fireEvent.click(backdrop)
    expect(screen.getByRole('dialog', { name: 'Sửa phòng P101' })).toBeInTheDocument()

    await act(async () => finish())
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('renders a date popup inside the drawer and lets it take Escape', async () => {
    render(<Harness onSave={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mở' }))
    await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }))

    const drawer = screen.getByRole('dialog', { name: 'Sửa phòng P101' })
    expect(drawer).toContainElement(screen.getByRole('dialog', { name: 'Chọn ngày' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Chọn ngày' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Sửa phòng P101' })).toBeInTheDocument()
  })
})
