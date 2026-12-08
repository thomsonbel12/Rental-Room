import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CurrentVehicleResponse, MaintenanceResponse, RoomResponse, TenantResponse } from '../api/types'
import { jsonResponse, mockApi } from '../pages/testUtils'
import GlobalSearch from './GlobalSearch'

const rooms: RoomResponse[] = [
  { id: 1, code: 'P101', monthlyRent: 2_000_000, note: null, occupied: true, hasDebt: false },
  { id: 2, code: 'P102', monthlyRent: 2_000_000, note: null, occupied: false, hasDebt: false },
]

const tenants: TenantResponse[] = [
  {
    id: 7,
    fullName: 'NGUYỄN VĂN ĐỨC',
    phone: '0901 111 222',
    idNumber: null,
    hometown: null,
    temporaryResidenceUntil: null,
    vehicleCount: 1,
  },
  {
    id: 8,
    fullName: 'TRẦN DUNG',
    phone: '0988 777 666',
    idNumber: null,
    hometown: null,
    temporaryResidenceUntil: null,
    vehicleCount: 0,
  },
]

const vehicles: CurrentVehicleResponse[] = [
  {
    id: 3,
    type: 'MOTORBIKE',
    plate: '59X1-111.11',
    monthlyFee: 100_000,
    note: null,
    tenantId: 7,
    ownerName: 'NGUYỄN VĂN ĐỨC',
    roomId: 1,
    roomCode: 'P101',
  },
]

function repair(id: number, title: string, status: MaintenanceResponse['status'], roomCode: string | null): MaintenanceResponse {
  return {
    id,
    roomId: roomCode ? 1 : null,
    roomCode,
    title,
    description: null,
    status,
    reportedDate: '2026-12-01',
    resolvedDate: status === 'DONE' ? '2026-12-02' : null,
    cost: null,
    expenseId: null,
  }
}

const maintenance: MaintenanceResponse[] = [
  repair(11, 'Vòi nước rỉ', 'OPEN', 'P101'),
  repair(12, 'Đèn cầu thang', 'IN_PROGRESS', null),
  repair(13, 'Vòi sen hỏng', 'DONE', 'P102'),
]

function mockSearchData(repairs = maintenance) {
  return mockApi({
    'GET /api/rooms': () => jsonResponse(rooms),
    'GET /api/tenants': () => jsonResponse(tenants),
    'GET /api/vehicles/current': () => jsonResponse(vehicles),
    'GET /api/maintenance': () => jsonResponse(repairs),
  })
}

function setup({ shortcutEnabled = true } = {}) {
  const onOpenRoom = vi.fn()
  const onOpenProfile = vi.fn()
  const onOpenMaintenance = vi.fn()
  render(
    <>
      <GlobalSearch
        onOpenRoom={onOpenRoom}
        onOpenProfile={onOpenProfile}
        onOpenMaintenance={onOpenMaintenance}
        shortcutEnabled={shortcutEnabled}
      />
      <label>
        Ô khác
        <input />
      </label>
    </>,
  )
  return { onOpenRoom, onOpenProfile, onOpenMaintenance, input: screen.getByRole('combobox', { name: /Tìm/ }) }
}

describe('GlobalSearch', () => {
  it('loads data only on first focus', async () => {
    const fetchMock = mockSearchData()
    const { input } = setup()
    expect(fetchMock).not.toHaveBeenCalled()

    await userEvent.click(input)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4))
    await userEvent.tab()
    await userEvent.click(input)
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('needs at least 2 characters before suggesting', async () => {
    mockSearchData()
    const { input } = setup()
    await userEvent.type(input, 'p')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(input).toHaveAttribute('aria-expanded', 'false')
  })

  it('groups suggestions and matches names without accents', async () => {
    mockSearchData()
    const { input } = setup()
    await userEvent.type(input, 'duc')

    const listbox = await screen.findByRole('listbox')
    expect(input).toHaveAttribute('aria-expanded', 'true')
    const people = within(listbox).getByRole('group', { name: 'Người thuê' })
    expect(within(people).getAllByRole('option').map((o) => o.textContent)).toEqual([
      expect.stringContaining('NGUYỄN VĂN ĐỨC'),
    ])
    expect(within(listbox).queryByRole('group', { name: 'Phòng' })).not.toBeInTheDocument()
  })

  it('matches room codes, phones and plates without punctuation', async () => {
    mockSearchData()
    const { input } = setup()
    await userEvent.type(input, 'p10')
    let listbox = await screen.findByRole('listbox')
    expect(within(within(listbox).getByRole('group', { name: 'Phòng' })).getAllByRole('option')).toHaveLength(2)
    // phiếu chưa xong của phòng cũng khớp theo mã phòng
    expect(within(within(listbox).getByRole('group', { name: 'Sửa chữa' })).getAllByRole('option')).toHaveLength(1)

    await userEvent.clear(input)
    await userEvent.type(input, '59x1111')
    listbox = await screen.findByRole('listbox')
    const group = within(listbox).getByRole('group', { name: 'Xe' })
    expect(within(group).getByRole('option')).toHaveTextContent('59X1-111.11')

    await userEvent.clear(input)
    await userEvent.type(input, '0988777')
    listbox = await screen.findByRole('listbox')
    expect(within(listbox).getByRole('option')).toHaveTextContent('TRẦN DUNG')
  })

  it('moves with arrow keys and opens the chosen item with Enter', async () => {
    mockSearchData([])
    const { input, onOpenRoom, onOpenProfile } = setup()
    await userEvent.type(input, 'p10')
    await screen.findByRole('listbox')

    // hai gợi ý P101, P102; mũi tên đi vòng ở hai đầu
    await userEvent.keyboard('{ArrowDown}')
    const first = screen.getAllByRole('option')[0]
    expect(first).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', first.id)

    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}')
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{ArrowUp}{Enter}')

    expect(onOpenRoom).toHaveBeenCalledWith(1)
    expect(onOpenProfile).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(input).toHaveValue('')
  })

  it('opens the owner profile when choosing a vehicle', async () => {
    mockSearchData()
    const { input, onOpenProfile } = setup()
    await userEvent.type(input, '59x1')
    await userEvent.click(await screen.findByRole('option', { name: /59X1-111\.11/ }))
    expect(onOpenProfile).toHaveBeenCalledWith(7)
  })

  it('suggests unfinished repairs by title or place and opens the chosen one', async () => {
    mockSearchData()
    const { input, onOpenMaintenance, onOpenRoom } = setup()
    await userEvent.type(input, 'voi')

    const listbox = await screen.findByRole('listbox')
    const group = within(listbox).getByRole('group', { name: 'Sửa chữa' })
    // phiếu đã xong (Vòi sen hỏng) không gợi ý
    expect(within(group).getAllByRole('option').map((o) => o.textContent)).toEqual(['Vòi nước rỉP101 · Mới báo'])

    await userEvent.clear(input)
    await userEvent.type(input, 'khu chung')
    const option = await screen.findByRole('option', { name: /Đèn cầu thang/ })
    expect(option).toHaveTextContent('Khu chung · Đang sửa')
    await userEvent.click(option)
    expect(onOpenMaintenance).toHaveBeenCalledWith(12)
    expect(onOpenRoom).not.toHaveBeenCalled()
  })

  it('still searches rooms and tenants when repairs fail to load', async () => {
    mockApi({
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => jsonResponse(tenants),
      'GET /api/vehicles/current': () => jsonResponse(vehicles),
      'GET /api/maintenance': () => jsonResponse({ message: 'Lỗi' }, 500),
    })
    const { input } = setup()
    await userEvent.type(input, 'duc')
    expect(await screen.findByRole('option', { name: /NGUYỄN VĂN ĐỨC/ })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await userEvent.clear(input)
    await userEvent.type(input, 'p10')
    const listbox = await screen.findByRole('listbox')
    expect(within(listbox).getAllByRole('option')).toHaveLength(2)
    expect(within(listbox).queryByRole('group', { name: 'Sửa chữa' })).not.toBeInTheDocument()
  })

  it('reaches the repairs group with the arrow keys and opens it with Enter', async () => {
    mockSearchData()
    const { input, onOpenMaintenance, onOpenRoom } = setup()
    await userEvent.type(input, 'p101')
    await screen.findByRole('listbox')

    // gợi ý: P101 (Phòng), rồi "Vòi nước rỉ" (Sửa chữa)
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    const repairOption = screen.getByRole('option', { name: /Vòi nước rỉ/ })
    expect(repairOption).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', repairOption.id)
    await userEvent.keyboard('{Enter}')
    expect(onOpenMaintenance).toHaveBeenCalledWith(11)
    expect(onOpenRoom).not.toHaveBeenCalled()
  })

  it('closes the list with Escape, then clears the text with a second Escape', async () => {
    mockSearchData()
    const { input } = setup()
    await userEvent.type(input, 'duc')
    await screen.findByRole('listbox')

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(input).toHaveValue('duc')
    await userEvent.keyboard('{Escape}')
    expect(input).toHaveValue('')
  })

  it('announces when nothing matches in an always-present live region', async () => {
    mockSearchData()
    const { input } = setup()
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    expect(input).not.toHaveAttribute('aria-controls')

    await userEvent.type(input, 'zzz')

    await waitFor(() => expect(status).toHaveTextContent('Không tìm thấy kết quả cho “zzz”'))
    expect(input).not.toHaveAttribute('aria-controls')
    await userEvent.clear(input)
    await userEvent.type(input, 'duc')
    const listbox = await screen.findByRole('listbox')
    expect(input).toHaveAttribute('aria-controls', listbox.id)
  })

  it('retries after a failed load and clears the error', async () => {
    let tenantCalls = 0
    mockApi({
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => {
        tenantCalls += 1
        return tenantCalls === 1 ? jsonResponse({ message: 'Không tải được người thuê' }, 404) : jsonResponse(tenants)
      },
      'GET /api/vehicles/current': () => jsonResponse(vehicles),
      'GET /api/maintenance': () => jsonResponse(maintenance),
    })
    const { input } = setup()
    await userEvent.type(input, 'duc')
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được người thuê')

    await userEvent.tab()
    await userEvent.click(input)

    expect(await screen.findByRole('option', { name: /NGUYỄN VĂN ĐỨC/ })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('reloads on focus when the data is older than 30 seconds, keeping old results meanwhile', async () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    let tenantCalls = 0
    let releaseSecond: () => void = () => {}
    const newcomer = { ...tenants[1], id: 9, fullName: 'ĐỖ DUY', phone: '0933' }
    mockApi({
      'GET /api/rooms': () => jsonResponse(rooms),
      'GET /api/tenants': () => {
        tenantCalls += 1
        if (tenantCalls === 1) return jsonResponse(tenants)
        return new Promise((resolve) => {
          releaseSecond = () => resolve(jsonResponse([...tenants, newcomer]))
        })
      },
      'GET /api/vehicles/current': () => jsonResponse(vehicles),
      'GET /api/maintenance': () => jsonResponse(maintenance),
    })
    const { input } = setup()
    await userEvent.click(input)
    await waitFor(() => expect(tenantCalls).toBe(1))

    // 10 giây sau: còn mới, không tải lại
    now += 10_000
    await userEvent.tab()
    await userEvent.click(input)
    expect(tenantCalls).toBe(1)

    // 31 giây sau lần tải: tải lại, trong lúc chờ vẫn gợi ý theo dữ liệu cũ
    now += 21_000
    await userEvent.tab()
    await userEvent.click(input)
    await waitFor(() => expect(tenantCalls).toBe(2))
    await userEvent.type(input, 'du')
    expect(await screen.findByRole('option', { name: /TRẦN DUNG/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /ĐỖ DUY/ })).not.toBeInTheDocument()

    releaseSecond()
    expect(await screen.findByRole('option', { name: /ĐỖ DUY/ })).toBeInTheDocument()
  })

  it('focuses the search box with "/" unless typing in another field', async () => {
    mockSearchData()
    const { input } = setup()
    const other = screen.getByRole('textbox', { name: 'Ô khác' })

    await userEvent.click(other)
    await userEvent.keyboard('/')
    expect(other).toHaveFocus()
    expect(other).toHaveValue('/')

    other.blur()
    await userEvent.keyboard('/')
    expect(input).toHaveFocus()
    expect(input).toHaveValue('')
  })

  it('ignores "/" while the shortcut is disabled (menu drawer open)', async () => {
    mockSearchData()
    const { input } = setup({ shortcutEnabled: false })
    await userEvent.keyboard('/')
    expect(input).not.toHaveFocus()
  })

  it('ignores "/" while a popover is open', async () => {
    mockSearchData()
    const { input } = setup()
    const popover = document.createElement('div')
    popover.className = 'popover'
    document.body.appendChild(popover)
    await userEvent.keyboard('/')
    expect(input).not.toHaveFocus()
    popover.remove()
  })
})
