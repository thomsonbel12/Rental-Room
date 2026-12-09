import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ContractMemberResponse, ContractResponse, InvoiceSummary, TenantResponse } from '../api/types'
import { jsonResponse, mockApi } from '../pages/testUtils'
import TenantProfileDrawer from './TenantProfileDrawer'

const tenant: TenantResponse = {
  id: 7,
  fullName: 'NGUYỄN VĂN ĐỨC',
  phone: '0901 111 222',
  idNumber: '012345678901',
  hometown: 'Huế',
  temporaryResidenceUntil: null,
  vehicleCount: 1,
}

function member(overrides: Partial<ContractMemberResponse>): ContractMemberResponse {
  return { id: 1, tenantId: 7, fullName: tenant.fullName, role: 'HOLDER', moveInDate: '2026-01-01', moveOutDate: null, ...overrides }
}

function contract(id: number, overrides: Partial<ContractResponse>): ContractResponse {
  return {
    id,
    roomId: 1,
    roomCode: 'P101',
    tenantId: 7,
    tenantName: tenant.fullName,
    startDate: '2026-01-01',
    endDate: null,
    monthlyRent: 2_000_000,
    deposit: 2_000_000,
    startElectricity: 0,
    startWater: 0,
    status: 'ACTIVE',
    expectedEndDate: null,
    occupants: [],
    members: [],
    undoableChange: null,
    depositRefundedToId: null,
    depositRefundedToName: null,
    depositRefundedDate: null,
    earliestEndDate: null,
    ...overrides,
  }
}

function invoice(id: number, roomId: number, period: string, status: 'PAID' | 'UNPAID' = 'PAID'): InvoiceSummary {
  return { id, roomId, roomCode: roomId === 1 ? 'P101' : 'P202', tenantName: 'X', period, total: 1_000_000, status }
}

const contracts = [
  // Ở P101 từ 01/2026, dọn đi 15/03/2026 (hợp đồng kết thúc, đã trả cọc)
  contract(1, {
    status: 'ENDED',
    endDate: '2026-03-15',
    depositRefundedToId: 7,
    depositRefundedToName: tenant.fullName,
    depositRefundedDate: '2026-03-20',
    members: [member({ id: 10, moveOutDate: '2026-03-15' })],
  }),
  // Ở cùng ở P202 từ 05/2026, đang ở
  contract(2, {
    roomId: 2,
    roomCode: 'P202',
    tenantId: 9,
    tenantName: 'LÊ HOA',
    members: [
      member({ id: 20, tenantId: 9, fullName: 'LÊ HOA', moveInDate: '2026-04-01' }),
      member({ id: 21, role: 'OCCUPANT', moveInDate: '2026-05-10' }),
    ],
  }),
  // Hợp đồng của người khác: không liên quan
  contract(3, { roomId: 3, roomCode: 'P303', tenantId: 9, members: [member({ id: 30, tenantId: 9 })] }),
]

function mockProfile() {
  return mockApi({
    'GET /api/tenants': () => jsonResponse([tenant]),
    'GET /api/contracts': () => jsonResponse(contracts),
    'GET /api/tenants/7/vehicles': () =>
      jsonResponse([{ id: 3, tenantId: 7, type: 'MOTORBIKE', plate: '59X1-111.11', monthlyFee: 100_000, note: null }]),
    'GET /api/invoices/room/1': () =>
      jsonResponse([invoice(101, 1, '2026-04'), invoice(102, 1, '2026-03'), invoice(103, 1, '2026-01'), invoice(104, 1, '2025-12')]),
    'GET /api/tenants/7/documents': () =>
      jsonResponse([
        {
          id: 40,
          kind: 'ID_FRONT',
          originalName: 'truoc.jpg',
          contentType: 'image/jpeg',
          sizeBytes: 1000,
          uploadedAt: '2026-12-01T08:00:00',
        },
      ]),
    'GET /api/invoices/room/2': () =>
      jsonResponse([invoice(201, 2, '2026-06', 'UNPAID'), invoice(202, 2, '2026-05'), invoice(203, 2, '2026-04')]),
  })
}

describe('TenantProfileDrawer', () => {
  it('says how long the tenant has lived in the current room', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 9, 10, 0), toFake: ['Date'] })
    try {
      mockProfile()
      render(<TenantProfileDrawer tenantId={7} onClose={vi.fn()} />)

      const dialog = await screen.findByRole('dialog', { name: 'Hồ sơ NGUYỄN VĂN ĐỨC' })
      expect(within(dialog).getByText(/Đang ở phòng/)).toHaveTextContent(
        'Đang ở phòng P202 (ở cùng) từ 10/05/2026 · đã ở được 6 tháng 29 ngày',
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows personal info, every stay and the vehicles', async () => {
    mockProfile()
    render(<TenantProfileDrawer tenantId={7} onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog', { name: 'Hồ sơ NGUYỄN VĂN ĐỨC' })
    expect(within(dialog).getByText('012345678901')).toBeInTheDocument()
    expect(within(dialog).getByText('Huế')).toBeInTheDocument()
    expect(within(dialog).getByText('Chưa đăng ký')).toBeInTheDocument()
    expect(within(dialog).getByText(/Đang ở phòng/)).toHaveTextContent('Đang ở phòng P202 (ở cùng) từ 10/05/2026')

    const stays = within(within(dialog).getByRole('list', { name: 'Các lần ở' })).getAllByRole('listitem')
    expect(stays.map((s) => s.textContent)).toEqual([
      'Phòng P202Ở cùngĐang ở10/05/2026 – nay',
      'Phòng P101Đứng tên01/01/2026 – 15/03/2026',
    ])
    expect(within(dialog).getByText('59X1-111.11')).toBeInTheDocument()
  })

  it('lists only the invoices of the months the person lived in each room', async () => {
    mockProfile()
    render(<TenantProfileDrawer tenantId={7} onClose={vi.fn()} />)

    const table = await screen.findByRole('table', { name: 'Hoá đơn trong thời gian ở' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(['06/2026', '05/2026', '03/2026', '01/2026'])
    expect(within(rows[0]).getByText('Chưa thu')).toBeInTheDocument()
  })

  it('shows the deposit status of each contract', async () => {
    mockProfile()
    render(<TenantProfileDrawer tenantId={7} onClose={vi.fn()} />)

    expect(await screen.findByText('Đang giữ cọc')).toBeInTheDocument()
    expect(screen.getByText('Đã trả NGUYỄN VĂN ĐỨC, 20/03/2026')).toBeInTheDocument()
  })

  it('opens a room and closes with Đóng or Escape', async () => {
    mockProfile()
    const onClose = vi.fn()
    const onOpenRoom = vi.fn()
    render(<TenantProfileDrawer tenantId={7} onClose={onClose} onOpenRoom={onOpenRoom} />)
    const dialog = await screen.findByRole('dialog', { name: 'Hồ sơ NGUYỄN VĂN ĐỨC' })

    await userEvent.click(within(within(dialog).getByRole('list', { name: 'Các lần ở' })).getByRole('button', { name: 'P101' }))
    expect(onOpenRoom).toHaveBeenCalledWith(1)

    expect(within(dialog).queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument()
    await userEvent.click(within(dialog).getAllByRole('button', { name: 'Đóng' })[1])
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('shows the Giấy tờ section with the ID card slots', async () => {
    mockProfile()
    render(<TenantProfileDrawer tenantId={7} onClose={vi.fn()} />)

    const section = await screen.findByRole('region', { name: 'Giấy tờ' })
    expect(await within(section).findByRole('img', { name: 'CCCD mặt trước' })).toHaveAttribute('src', '/api/documents/40/content')
    expect(within(section).getByRole('button', { name: 'Tải lên CCCD mặt sau' })).toBeInTheDocument()
    expect(within(section).getByRole('button', { name: 'Tải lên giấy tờ khác' })).toBeInTheDocument()
  })
})
