import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ContractResponse, TenantResponse } from '../api/types'
import { todayIso } from '../lib/format'
import { jsonResponse, mockApi, sentBody, typeDate } from '../pages/testUtils'
import { OpenProfileContext } from '../navigation'
import ContractMembersCard from './ContractMembersCard'

const holder = {
  id: 10,
  tenantId: 4,
  fullName: 'NGUYỄN VĂN A',
  role: 'HOLDER' as const,
  moveInDate: '2026-10-01',
  moveOutDate: null,
}
const occupant = {
  id: 11,
  tenantId: 5,
  fullName: 'TRẦN THỊ B',
  role: 'OCCUPANT' as const,
  moveInDate: '2026-10-01',
  moveOutDate: null,
}
const pastOccupant = {
  id: 12,
  tenantId: 6,
  fullName: 'LÊ VĂN C',
  role: 'OCCUPANT' as const,
  moveInDate: '2026-10-01',
  moveOutDate: '2026-11-15',
}

const contract: ContractResponse = {
  id: 1,
  roomId: 1,
  roomCode: 'P101',
  tenantId: 4,
  tenantName: 'NGUYỄN VĂN A',
  startDate: '2026-10-01',
  endDate: null,
  monthlyRent: 2_500_000,
  deposit: 2_000_000,
  startElectricity: 0,
  startWater: 0,
  status: 'ACTIVE',
  expectedEndDate: null,
  occupants: [{ id: 5, fullName: 'TRẦN THỊ B' }],
  members: [holder, occupant, pastOccupant],
  undoableChange: null,
  depositRefundedToId: null,
  depositRefundedToName: null,
  depositRefundedDate: null,
  earliestEndDate: null,
}

function tenant(id: number, fullName: string, phone: string): TenantResponse {
  return {
    id,
    fullName,
    phone,
    idNumber: null,
    hometown: null,
    temporaryResidenceUntil: null,
    vehicleCount: 0,
  }
}

const tenants = [tenant(4, 'NGUYỄN VĂN A', '0901'), tenant(5, 'TRẦN THỊ B', '0902'), tenant(7, 'PHẠM VĂN D', '0907')]

function renderCard(overrides: Partial<ContractResponse> = {}, onChanged = vi.fn()) {
  render(
    <ContractMembersCard
      contract={{ ...contract, ...overrides }}
      tenants={tenants}
      livingIds={new Set([4, 5])}
      onChanged={onChanged}
    />,
  )
  return onChanged
}

describe('ContractMembersCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('opens the profile of a member from the name', async () => {
    const openProfile = vi.fn()
    render(
      <OpenProfileContext.Provider value={openProfile}>
        <ContractMembersCard contract={contract} tenants={tenants} livingIds={new Set([4, 5])} onChanged={vi.fn()} />
      </OpenProfileContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'LÊ VĂN C' }))
    expect(openProfile).toHaveBeenCalledWith(6)
  })

  it('lists current and past members with roles', () => {
    renderCard()

    expect(screen.getByRole('heading', { name: 'Người ở' })).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Người ở' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(3)
    expect(within(rows[0]).getByText('NGUYỄN VĂN A')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Đứng tên')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Đang ở')).toBeInTheDocument()
    expect(within(rows[0]).queryByRole('button', { name: 'Dọn đi' })).toBeNull()
    expect(within(rows[1]).getByText('Ở cùng')).toBeInTheDocument()
    expect(within(rows[1]).getByRole('button', { name: 'Dọn đi' })).toBeInTheDocument()
    expect(within(rows[2]).getByText('15/11/2026')).toBeInTheDocument()
    expect(within(rows[2]).queryByText('Đang ở')).toBeNull()
    expect(within(rows[2]).queryByRole('button', { name: 'Dọn đi' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Chuyển giao' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Hoàn tác/ })).toBeNull()
  })

  it('hides transfer and explains ending the contract when nobody else lives there', () => {
    renderCard({ members: [holder, pastOccupant], occupants: [] })

    expect(screen.queryByRole('button', { name: 'Chuyển giao' })).toBeNull()
    expect(
      screen.getByText('Người đứng tên dọn đi mà không còn ai ở: hãy kết thúc hợp đồng ở trang Hợp đồng.'),
    ).toBeInTheDocument()
  })

  it('adds a member with a move-in date', async () => {
    const updated = { ...contract, undoableChange: null }
    const fetchMock = mockApi({ 'POST /api/contracts/1/members': () => jsonResponse(updated) })
    const onChanged = renderCard()

    await userEvent.click(screen.getByRole('button', { name: 'Thêm người ở' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm người ở' })
    // Người đang ở (livingIds) không được gợi ý
    expect(within(dialog).queryByLabelText(/TRẦN THỊ B/)).toBeNull()
    expect(within(dialog).getByLabelText('Ngày vào')).toHaveValue(todayIso().split('-').reverse().join('/'))
    await userEvent.click(within(dialog).getByLabelText(/PHẠM VĂN D/))
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày vào'), '2026-11-20')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm' }))

    expect(sentBody(fetchMock, 'POST', '/api/contracts/1/members')).toEqual({ tenantId: 7, moveInDate: '2026-11-20' })
    expect(onChanged).toHaveBeenCalledWith(updated)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('moves an occupant out', async () => {
    const fetchMock = mockApi({ 'POST /api/contracts/1/members/11/move-out': () => jsonResponse(contract) })
    const onChanged = renderCard()

    await userEvent.click(screen.getByRole('button', { name: 'Dọn đi' }))
    const dialog = screen.getByRole('dialog', { name: 'Dọn đi — TRẦN THỊ B' })
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày dọn đi'), '2026-11-30')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }))

    expect(sentBody(fetchMock, 'POST', '/api/contracts/1/members/11/move-out')).toEqual({ moveOutDate: '2026-11-30' })
    expect(onChanged).toHaveBeenCalledWith(contract)
  })

  it('transfers to an occupant', async () => {
    const fetchMock = mockApi({ 'POST /api/contracts/1/transfer': () => jsonResponse(contract) })
    const onChanged = renderCard()

    await userEvent.click(screen.getByRole('button', { name: 'Chuyển giao' }))
    const dialog = screen.getByRole('dialog', { name: 'Chuyển giao hợp đồng' })
    expect(
      within(dialog).getByText('Người nhận tiếp nhận luôn tiền cọc; người đứng tên cũ được ghi là dọn đi.'),
    ).toBeInTheDocument()
    // Chỉ người ở cùng đang ở mới nhận được
    expect(within(dialog).getAllByRole('radio')).toHaveLength(1)
    await userEvent.click(within(dialog).getByRole('radio', { name: 'TRẦN THỊ B' }))
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày chuyển giao'), '2026-12-01')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Chuyển giao' }))

    expect(sentBody(fetchMock, 'POST', '/api/contracts/1/transfer')).toEqual({ memberId: 11, date: '2026-12-01' })
    expect(onChanged).toHaveBeenCalledWith(contract)
  })

  it('transfer date cannot be before the recipient moved in', async () => {
    const lateOccupant = { ...occupant, moveInDate: '2026-11-20' }
    const fetchMock = mockApi({ 'POST /api/contracts/1/transfer': () => jsonResponse(contract) })
    renderCard({ members: [holder, lateOccupant] })

    await userEvent.click(screen.getByRole('button', { name: 'Chuyển giao' }))
    const dialog = screen.getByRole('dialog', { name: 'Chuyển giao hợp đồng' })
    await userEvent.click(within(dialog).getByRole('radio', { name: 'TRẦN THỊ B' }))
    const dateInput = within(dialog).getByLabelText('Ngày chuyển giao')
    await typeDate(userEvent, dateInput, '2026-10-05')
    await userEvent.tab()

    expect(within(dialog).getByRole('alert')).toHaveTextContent('Ngày không được trước 20/11/2026')
    const submitButton = within(dialog).getByRole('button', { name: 'Chuyển giao' })
    expect(submitButton).toBeDisabled()
    await userEvent.click(submitButton)
    expect(fetchMock).not.toHaveBeenCalled()

    await typeDate(userEvent, dateInput, '2026-11-25')
    await userEvent.click(submitButton)
    expect(sentBody(fetchMock, 'POST', '/api/contracts/1/transfer')).toEqual({ memberId: 11, date: '2026-11-25' })
  })

  it('move-out date cannot be before the member moved in', async () => {
    const fetchMock = mockApi({})
    renderCard({ members: [holder, { ...occupant, moveInDate: '2026-11-20' }] })

    await userEvent.click(screen.getByRole('button', { name: 'Dọn đi' }))
    const dialog = screen.getByRole('dialog', { name: 'Dọn đi — TRẦN THỊ B' })
    await typeDate(userEvent, within(dialog).getByLabelText('Ngày dọn đi'), '2026-11-10')
    await userEvent.tab()

    expect(within(dialog).getByRole('alert')).toHaveTextContent('Ngày không được trước 20/11/2026')
    expect(within(dialog).getByRole('button', { name: 'Xác nhận' })).toBeDisabled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows and runs undo with confirmation', async () => {
    const fetchMock = mockApi({ 'POST /api/contracts/1/undo': () => jsonResponse(contract) })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onChanged = renderCard({ undoableChange: { type: 'MOVE_OUT', tenantName: 'LÊ VĂN C', date: '2026-11-15' } })

    await userEvent.click(screen.getByRole('button', { name: 'Hoàn tác: LÊ VĂN C dọn đi 15/11/2026' }))

    expect(confirm).toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledWith('/api/contracts/1/undo', expect.objectContaining({ method: 'POST' }))
    expect(onChanged).toHaveBeenCalledWith(contract)
  })

  it('labels undo of an add and of a transfer', () => {
    const { unmount } = render(
      <ContractMembersCard
        contract={{ ...contract, undoableChange: { type: 'ADD', tenantName: 'PHẠM VĂN D', date: '2026-11-20' } }}
        tenants={tenants}
        livingIds={new Set()}
        onChanged={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: 'Hoàn tác: thêm PHẠM VĂN D (20/11/2026)' })).toBeInTheDocument()
    unmount()
    renderCard({ undoableChange: { type: 'TRANSFER', tenantName: 'TRẦN THỊ B', date: '2026-12-01' } })
    expect(screen.getByRole('button', { name: 'Hoàn tác: chuyển giao cho TRẦN THỊ B 01/12/2026' })).toBeInTheDocument()
  })

  it('does not undo when the confirmation is cancelled', async () => {
    const fetchMock = mockApi({})
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderCard({ undoableChange: { type: 'MOVE_OUT', tenantName: 'LÊ VĂN C', date: '2026-11-15' } })

    await userEvent.click(screen.getByRole('button', { name: /Hoàn tác/ }))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows API error message', async () => {
    mockApi({
      'POST /api/contracts/1/members/11/move-out': () =>
        jsonResponse({ message: 'Ngày dọn đi không được trước ngày vào ở' }, 400),
    })
    const onChanged = renderCard()

    await userEvent.click(screen.getByRole('button', { name: 'Dọn đi' }))
    const dialog = screen.getByRole('dialog', { name: 'Dọn đi — TRẦN THỊ B' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Ngày dọn đi không được trước ngày vào ở')
    expect(onChanged).not.toHaveBeenCalled()
  })
})
