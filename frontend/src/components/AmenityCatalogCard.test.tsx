import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockApi, sentBody } from '../pages/testUtils'
import AmenityCatalogCard from './AmenityCatalogCard'

const catalog = [
  { id: 1, name: 'Máy lạnh' },
  { id: 2, name: 'Giường' },
]

describe('AmenityCatalogCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('adds an amenity to the catalog', async () => {
    const fetchMock = mockApi({
      'GET /api/amenities': () => jsonResponse(catalog),
      'POST /api/amenities': () => jsonResponse({ id: 3, name: 'Bàn học' }, 201),
    })
    render(<AmenityCatalogCard />)

    const list = await screen.findByRole('list', { name: 'Danh mục nội thất' })
    expect(within(list).getAllByRole('listitem').map((li) => li.firstChild?.textContent)).toEqual([
      'Máy lạnh',
      'Giường',
    ])
    await userEvent.type(screen.getByLabelText('Nội thất mới'), '  Bàn học ')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm vào danh mục' }))

    expect(await within(list).findByText('Bàn học')).toBeInTheDocument()
    expect(sentBody(fetchMock, 'POST', '/api/amenities')).toEqual({ name: 'Bàn học' })
    expect(screen.getByLabelText('Nội thất mới')).toHaveValue('')
  })

  it('renames an amenity', async () => {
    const fetchMock = mockApi({
      'GET /api/amenities': () => jsonResponse(catalog),
      'PUT /api/amenities/1': () => jsonResponse({ id: 1, name: 'Điều hoà' }),
    })
    render(<AmenityCatalogCard />)

    await userEvent.click(await screen.findByRole('button', { name: 'Sửa Máy lạnh' }))
    const input = screen.getByLabelText('Tên nội thất')
    await userEvent.clear(input)
    await userEvent.type(input, 'Điều hoà{Enter}')

    expect(await screen.findByText('Điều hoà')).toBeInTheDocument()
    expect(sentBody(fetchMock, 'PUT', '/api/amenities/1')).toEqual({ name: 'Điều hoà' })
    expect(screen.queryByLabelText('Tên nội thất')).not.toBeInTheDocument()
  })

  it('deletes an amenity after confirmation and shows why it cannot', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mockApi({
      'GET /api/amenities': () => jsonResponse(catalog),
      'DELETE /api/amenities/2': () => new Response(null, { status: 204 }),
      'DELETE /api/amenities/1': () =>
        jsonResponse({ message: 'Nội thất đang có trong phòng, không thể xoá' }, 409),
    })
    render(<AmenityCatalogCard />)

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá Giường' }))
    expect(window.confirm).toHaveBeenCalledWith('Xoá "Giường" khỏi danh mục nội thất?')
    await screen.findByRole('button', { name: 'Sửa Máy lạnh' })
    expect(screen.queryByText('Giường')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Xoá Máy lạnh' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Nội thất đang có trong phòng, không thể xoá')
    expect(screen.getByText('Máy lạnh')).toBeInTheDocument()
  })
})
