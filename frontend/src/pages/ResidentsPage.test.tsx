import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ResidentResponse } from '../api/types'
import { OpenProfileContext } from '../navigation'
import ResidentsPage from './ResidentsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi } from './testUtils'
import { downloadCsv } from '../lib/csv'
import { todayIso } from '../lib/format'

// Không tải file thật trong test: chỉ kiểm tên file + nội dung truyền cho downloadCsv
vi.mock('../lib/csv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/csv')>()),
  downloadCsv: vi.fn(),
}))

function resident(overrides: Partial<ResidentResponse>): ResidentResponse {
  return {
    tenantId: 1,
    fullName: 'AN',
    phone: '0900000001',
    roomId: 1,
    roomCode: 'P101',
    contractId: 1,
    role: 'HOLDER',
    moveInDate: '2026-01-01',
    temporaryResidenceUntil: null,
    vehicleCount: 0,
    ...overrides,
  }
}

const residents = [
  resident({ tenantId: 1, fullName: 'NGUYỄN VĂN ĐỨC', phone: '0901 111 222', vehicleCount: 2 }),
  resident({ tenantId: 2, fullName: 'LÊ HOA', role: 'OCCUPANT', moveInDate: '2026-03-05', temporaryResidenceUntil: '2020-01-01' }),
  resident({ tenantId: 3, fullName: 'TRẦN BÌNH', roomId: 2, roomCode: 'P202', temporaryResidenceUntil: '2099-01-01' }),
]

function renderPage() {
  const onOpenRoom = vi.fn()
  const openProfile = vi.fn()
  render(
    <OpenProfileContext.Provider value={openProfile}>
      <ResidentsPage onOpenRoom={onOpenRoom} />
    </OpenProfileContext.Provider>,
  )
  return { onOpenRoom, openProfile }
}

describe('ResidentsPage', () => {
  it('shows totals and one row per resident with role, move-in date and residence badge', async () => {
    mockApi({ 'GET /api/residents': () => jsonResponse(residents) })
    renderPage()

    expect(await screen.findByText('3 người đang ở trong 2 phòng')).toBeInTheDocument()
    const table = screen.getByRole('table')
    const { labels, headers } = cellLabelsMatchHeaders(table)
    expect(labels).toEqual(headers)
    expect(headers).toEqual(['Tên', 'Phòng', 'Vai trò', 'Ngày vào', 'Tạm trú', 'Xe'])

    const hoa = screen.getByRole('button', { name: 'LÊ HOA' }).closest('tr') as HTMLElement
    expect(within(hoa).getByText('Ở cùng')).toBeInTheDocument()
    expect(within(hoa).getByText('05/03/2026')).toBeInTheDocument()
    expect(within(hoa).getByText('Hết hạn 01/01/2020')).toBeInTheDocument()
    const duc = screen.getByRole('button', { name: 'NGUYỄN VĂN ĐỨC' }).closest('tr') as HTMLElement
    expect(within(duc).getByText('Chưa đăng ký')).toBeInTheDocument()
  })

  it('filters by name without accents, by phone and by room', async () => {
    mockApi({ 'GET /api/residents': () => jsonResponse(residents) })
    renderPage()
    const filter = await screen.findByRole('searchbox', { name: 'Lọc theo tên, SĐT, phòng' })

    await userEvent.type(filter, 'duc')
    expect(screen.getAllByRole('row')).toHaveLength(2) // tiêu đề + 1 dòng
    expect(screen.getByRole('button', { name: 'NGUYỄN VĂN ĐỨC' })).toBeInTheDocument()

    await userEvent.clear(filter)
    await userEvent.type(filter, 'p202')
    expect(screen.getByRole('button', { name: 'TRẦN BÌNH' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'LÊ HOA' })).not.toBeInTheDocument()

    await userEvent.clear(filter)
    await userEvent.type(filter, '0901111')
    expect(screen.getByText('1 / 3 người khớp bộ lọc')).toBeInTheDocument()

    await userEvent.clear(filter)
    await userEvent.type(filter, 'xyz')
    expect(screen.getByText('Không có ai khớp “xyz”.')).toBeInTheDocument()
  })

  it('opens the profile from the name and the room detail from the room code', async () => {
    mockApi({ 'GET /api/residents': () => jsonResponse(residents) })
    const { onOpenRoom, openProfile } = renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'TRẦN BÌNH' }))
    expect(openProfile).toHaveBeenCalledWith(3)
    await userEvent.click(screen.getByRole('button', { name: 'P202' }))
    expect(onOpenRoom).toHaveBeenCalledWith(2)
  })

  it('opens the vehicles dialog from the vehicle count', async () => {
    mockApi({
      'GET /api/residents': () => jsonResponse(residents),
      'GET /api/tenants/1/vehicles': () => jsonResponse([]),
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Xe của NGUYỄN VĂN ĐỨC' }))

    expect(await screen.findByRole('dialog', { name: 'Xe của NGUYỄN VĂN ĐỨC' })).toBeInTheDocument()
    // danh sách tải về 0 xe: số trên bảng cập nhật theo
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(screen.getByRole('button', { name: 'Xe của NGUYỄN VĂN ĐỨC' })).toHaveTextContent('0')
  })

  it('explains when nobody lives here yet', async () => {
    mockApi({ 'GET /api/residents': () => jsonResponse([]) })
    renderPage()
    expect(await screen.findByText(/Chưa có ai đang ở/)).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Xuất CSV' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('title', 'Không có người nào trong danh sách để xuất')
  })

  it('exports the rows that match the filter to nguoi-dang-o-<today>.csv', async () => {
    vi.mocked(downloadCsv).mockClear()
    mockApi({ 'GET /api/residents': () => jsonResponse(residents) })
    renderPage()

    await userEvent.type(await screen.findByRole('searchbox', { name: 'Lọc theo tên, SĐT, phòng' }), 'hoa')
    await userEvent.click(screen.getByRole('button', { name: 'Xuất CSV' }))

    expect(downloadCsv).toHaveBeenCalledWith(
      `nguoi-dang-o-${todayIso()}.csv`,
      '﻿' +
        ['Tên,SĐT,Phòng,Vai trò,Ngày vào,Tạm trú đến,Số xe', 'LÊ HOA,0900000001,P101,Ở cùng,2026-03-05,2020-01-01,0'].join(
          '\r\n',
        ),
    )
  })
})
