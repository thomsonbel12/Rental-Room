import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { TenantResponse } from '../api/types'
import TenantPicker from './TenantPicker'

function tenant(id: number, fullName: string, phone: string): TenantResponse {
  return { id, fullName, phone, idNumber: null, hometown: null, licensePlate: null, temporaryResidenceUntil: null }
}

const people = [
  tenant(1, 'NGUYỄN VĂN A', '0901234567'),
  tenant(2, 'TRẦN THỊ B', '0912345678'),
  tenant(3, 'LÊ VĂN C', '0987654321'),
]

// Giữ selected trong state để thấy được kết quả của nhiều lần bấm liên tiếp
function Harness({ multiple, excludeIds = new Set<number>(), initial = [] }: {
  multiple: boolean
  excludeIds?: Set<number>
  initial?: number[]
}) {
  const [selected, setSelected] = useState<number[]>(initial)
  return (
    <>
      <TenantPicker tenants={people} excludeIds={excludeIds} selected={selected} onChange={setSelected} multiple={multiple} />
      <output>{selected.join(',')}</output>
    </>
  )
}

function optionLabels(role: 'checkbox' | 'radio') {
  return screen.getAllByRole(role).map((input) => input.closest('label')?.textContent)
}

describe('TenantPicker', () => {
  it('filters by name or phone', async () => {
    render(<Harness multiple />)
    expect(optionLabels('checkbox')).toEqual([
      'NGUYỄN VĂN A — 0901234567',
      'TRẦN THỊ B — 0912345678',
      'LÊ VĂN C — 0987654321',
    ])

    const search = screen.getByLabelText('Tìm theo tên hoặc số điện thoại')
    await userEvent.type(search, 'trần')
    expect(optionLabels('checkbox')).toEqual(['TRẦN THỊ B — 0912345678'])

    await userEvent.clear(search)
    await userEvent.type(search, '0987')
    expect(optionLabels('checkbox')).toEqual(['LÊ VĂN C — 0987654321'])

    await userEvent.clear(search)
    await userEvent.type(search, 'không ai')
    expect(screen.queryAllByRole('checkbox')).toEqual([])
    expect(screen.getByText('Không có người thuê nào phù hợp')).toBeInTheDocument()
  })

  it('hides excluded people', () => {
    render(<Harness multiple excludeIds={new Set([1, 3])} />)
    expect(optionLabels('checkbox')).toEqual(['TRẦN THỊ B — 0912345678'])
  })

  it('multiple selection toggles ids', async () => {
    render(<Harness multiple />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'TRẦN THỊ B — 0912345678' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'LÊ VĂN C — 0987654321' }))
    expect(screen.getByRole('status')).toHaveTextContent('2,3')
    expect(screen.getByRole('checkbox', { name: 'TRẦN THỊ B — 0912345678' })).toBeChecked()

    await userEvent.click(screen.getByRole('checkbox', { name: 'TRẦN THỊ B — 0912345678' }))
    expect(screen.getByRole('status')).toHaveTextContent(/^3$/)
  })

  it('single selection replaces the id', async () => {
    render(<Harness multiple={false} initial={[1]} />)
    expect(screen.getByRole('radio', { name: 'NGUYỄN VĂN A — 0901234567' })).toBeChecked()

    await userEvent.click(screen.getByRole('radio', { name: 'LÊ VĂN C — 0987654321' }))
    expect(screen.getByRole('status')).toHaveTextContent(/^3$/)
    expect(screen.getByRole('radio', { name: 'NGUYỄN VĂN A — 0901234567' })).not.toBeChecked()
  })
})
