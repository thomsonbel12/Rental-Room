import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MaintenanceResponse } from '../api/types'
import { jsonResponse, mockApi, sentBody, typeDate } from '../pages/testUtils'
import RoomMaintenanceCard from './RoomMaintenanceCard'

function request(id: number, overrides: Partial<MaintenanceResponse> = {}): MaintenanceResponse {
  return {
    id,
    roomId: 1,
    roomCode: 'P101',
    title: 'Vòi nước rỉ',
    description: null,
    status: 'OPEN',
    reportedDate: '2026-12-01',
    resolvedDate: null,
    cost: null,
    expenseId: null,
    ...overrides,
  }
}

const tap = request(1)
const done = request(2, { title: 'Bóng đèn', status: 'DONE', resolvedDate: '2026-12-02' })

describe('RoomMaintenanceCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists only unfinished requests of the room and links to the page', async () => {
    mockApi({ 'GET /api/maintenance?roomId=1': () => jsonResponse([tap, done]) })
    const onOpenMaintenance = vi.fn()
    render(<RoomMaintenanceCard roomId={1} roomCode="P101" onOpenMaintenance={onOpenMaintenance} />)

    const card = await screen.findByRole('region', { name: 'Sửa chữa' })
    expect(await within(card).findByText('Vòi nước rỉ')).toBeInTheDocument()
    expect(within(card).getByText('Mới báo')).toBeInTheDocument()
    expect(within(card).queryByText('Bóng đèn')).not.toBeInTheDocument()
    expect(within(card).getByText('1 việc đã xong')).toBeInTheDocument()

    await userEvent.click(within(card).getByRole('button', { name: 'Xem trang Sửa chữa' }))
    expect(onOpenMaintenance).toHaveBeenCalled()
  })

  it('shows an empty note when nothing is broken', async () => {
    mockApi({ 'GET /api/maintenance?roomId=1': () => jsonResponse([]) })
    render(<RoomMaintenanceCard roomId={1} roomCode="P101" />)

    expect(await screen.findByText('Không có việc sửa chữa nào chưa xong.')).toBeInTheDocument()
  })

  it('reports a repair with the room filled in', async () => {
    let saved = false
    const fetchMock = mockApi({
      'GET /api/maintenance?roomId=1': () => jsonResponse(saved ? [tap] : []),
      'POST /api/maintenance': () => {
        saved = true
        return jsonResponse(tap, 201)
      },
    })
    render(<RoomMaintenanceCard roomId={1} roomCode="P101" />)
    await screen.findByText('Không có việc sửa chữa nào chưa xong.')

    await userEvent.click(screen.getByRole('button', { name: 'Báo hỏng' }))
    const drawer = screen.getByRole('dialog', { name: 'Báo hỏng' })
    const roomSelect = within(drawer).getByLabelText('Phòng')
    expect(roomSelect).toHaveValue('1')
    expect(roomSelect).toBeDisabled()
    expect(within(drawer).queryByRole('option', { name: 'Khu chung' })).not.toBeInTheDocument()
    await userEvent.type(within(drawer).getByLabelText('Việc cần sửa'), 'Vòi nước rỉ')
    await typeDate(userEvent, within(drawer).getByLabelText('Ngày báo'), '2026-12-01')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sentBody(fetchMock, 'POST', '/api/maintenance')).toMatchObject({ roomId: 1, title: 'Vòi nước rỉ' })
    expect(await screen.findByText('Vòi nước rỉ')).toBeInTheDocument()
  })

  it('shows a load error inside the card', async () => {
    mockApi({ 'GET /api/maintenance?roomId=1': () => jsonResponse({ message: 'Lỗi máy chủ' }, 500) })
    render(<RoomMaintenanceCard roomId={1} roomCode="P101" />)

    const card = await screen.findByRole('region', { name: 'Sửa chữa' })
    expect(await within(card).findByRole('alert')).toHaveTextContent('Lỗi máy chủ')
  })
})
