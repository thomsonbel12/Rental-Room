import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TenantsPage from './TenantsPage'
import { cellLabelsMatchHeaders, jsonResponse, mockApi, sentBody } from './testUtils'

describe('TenantsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('gives every cell a data-label equal to its column header', async () => {
    mockApi({
      'GET /api/tenants': () =>
        jsonResponse([{ id: 1, fullName: 'An', phone: '0900000000', idNumber: null }]),
    })
    render(<TenantsPage />)

    const { labels, headers } = cellLabelsMatchHeaders(await screen.findByRole('table'))
    expect(labels).toEqual(headers)
  })

  it('shows an empty state when there are no tenants', async () => {
    mockApi({ 'GET /api/tenants': () => jsonResponse([]) })
    render(<TenantsPage />)

    expect(
      await screen.findByText('Chưa có người thuê nào. Thêm người thuê ở khung phía trên.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('sends idNumber null when the CCCD is left empty', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([]),
      'POST /api/tenants': () =>
        jsonResponse({ id: 1, fullName: 'An', phone: '0900000000', idNumber: null }, 201),
    })
    render(<TenantsPage />)
    await screen.findByRole('button', { name: 'Thêm' })

    await userEvent.type(screen.getByLabelText('Họ tên'), 'An')
    await userEvent.type(screen.getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))

    await screen.findByRole('button', { name: 'Thêm' })
    expect(sentBody(fetchMock, 'POST', '/api/tenants')).toEqual({
      fullName: 'AN',
      phone: '0900000000',
      idNumber: null,
    })
  })

  it('shows the name in capitals while typing and sends it uppercased', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants': () => jsonResponse([]),
      'POST /api/tenants': () =>
        jsonResponse({ id: 1, fullName: 'NGUYỄN VĂN A', phone: '0900000000', idNumber: null }, 201),
    })
    render(<TenantsPage />)
    await screen.findByRole('button', { name: 'Thêm' })

    const nameInput = screen.getByLabelText('Họ tên')
    expect(nameInput).toHaveClass('uppercase')
    await userEvent.type(nameInput, 'nguyễn văn a')
    await userEvent.type(screen.getByLabelText('Số điện thoại'), '0900000000')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))

    await screen.findByRole('button', { name: 'Thêm' })
    expect(sentBody(fetchMock, 'POST', '/api/tenants')).toMatchObject({ fullName: 'NGUYỄN VĂN A' })
  })
})
