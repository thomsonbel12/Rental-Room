import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CurrentVehicleResponse } from '../api/types'
import { formatVnd } from '../lib/format'
import { OpenProfileContext } from '../navigation'
import { cellLabelsMatchHeaders, jsonResponse, mockApi } from './testUtils'
import VehiclesPage from './VehiclesPage'

function vehicle(overrides: Partial<CurrentVehicleResponse>): CurrentVehicleResponse {
  return {
    id: 1,
    type: 'MOTORBIKE',
    plate: '59X1-111.11',
    monthlyFee: 100_000,
    note: null,
    tenantId: 1,
    ownerName: 'NGUYỄN VĂN ĐỨC',
    roomId: 1,
    roomCode: 'P101',
    ...overrides,
  }
}

const vehicles = [
  vehicle({ id: 1 }),
  vehicle({ id: 2, type: 'BICYCLE', plate: null, monthlyFee: 0, note: 'Xe con gái', tenantId: 2, ownerName: 'LÊ HOA' }),
  vehicle({ id: 3, type: 'CAR', plate: '51A-999.99', monthlyFee: 1_000_000, tenantId: 3, ownerName: 'TRẦN BÌNH', roomId: 2, roomCode: 'P202' }),
]

function renderPage() {
  const onOpenRoom = vi.fn()
  const openProfile = vi.fn()
  render(
    <OpenProfileContext.Provider value={openProfile}>
      <VehiclesPage onOpenRoom={onOpenRoom} />
    </OpenProfileContext.Provider>,
  )
  return { onOpenRoom, openProfile }
}

describe('VehiclesPage', () => {
  it('shows the total count, count by type and fee per month', async () => {
    mockApi({ 'GET /api/vehicles/current': () => jsonResponse(vehicles) })
    renderPage()

    const summary = await screen.findByText(/^3 xe trong trọ/)
    expect(summary.textContent).toBe(`3 xe trong trọ, phí gửi ${formatVnd(1_100_000)}/tháng`)
    expect(screen.getByText('1 xe máy · 1 xe đạp · 1 ô tô')).toBeInTheDocument()

    const table = screen.getByRole('table')
    const { labels, headers } = cellLabelsMatchHeaders(table)
    expect(labels).toEqual(headers)
    expect(headers).toEqual(['Loại', 'Biển số', 'Chủ xe', 'Phòng', 'Phí/tháng', 'Ghi chú'])
    const bike = screen.getByRole('button', { name: 'LÊ HOA' }).closest('tr') as HTMLElement
    expect(within(bike).getByText('Xe đạp')).toBeInTheDocument()
    expect(within(bike).getByText('Không biển')).toBeInTheDocument()
    expect(within(bike).getByText('Xe con gái')).toBeInTheDocument()
  })

  it('searches by plate ignoring punctuation and by owner without accents', async () => {
    mockApi({ 'GET /api/vehicles/current': () => jsonResponse(vehicles) })
    renderPage()
    const search = await screen.findByRole('searchbox', { name: 'Tìm biển số, chủ xe' })

    await userEvent.type(search, '51a999')
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByText('51A-999.99')).toBeInTheDocument()

    await userEvent.clear(search)
    await userEvent.type(search, 'le hoa')
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'LÊ HOA' })).toBeInTheDocument()
  })

  it('opens the owner profile and the room detail', async () => {
    mockApi({ 'GET /api/vehicles/current': () => jsonResponse(vehicles) })
    const { onOpenRoom, openProfile } = renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'TRẦN BÌNH' }))
    expect(openProfile).toHaveBeenCalledWith(3)
    await userEvent.click(screen.getByRole('button', { name: 'P202' }))
    expect(onOpenRoom).toHaveBeenCalledWith(2)
  })

  it('explains when there is no vehicle', async () => {
    mockApi({ 'GET /api/vehicles/current': () => jsonResponse([]) })
    renderPage()
    expect(await screen.findByText(/Chưa có xe nào trong trọ/)).toBeInTheDocument()
  })
})
