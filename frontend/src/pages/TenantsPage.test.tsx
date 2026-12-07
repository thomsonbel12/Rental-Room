import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TenantsPage from './TenantsPage'
import { jsonResponse, mockApi, sentBody } from './testUtils'

describe('TenantsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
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
      fullName: 'An',
      phone: '0900000000',
      idNumber: null,
    })
  })
})
