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

  it('renames an amenity in the edit drawer opened from its row', async () => {
    let renamed = false
    const fetchMock = mockApi({
      'GET /api/amenities': () => jsonResponse(catalog),
      'PUT /api/amenities/1': () => {
        renamed = true
        return jsonResponse({ id: 1, name: 'Điều hoà' })
      },
    })
    render(<AmenityCatalogCard />)

    await userEvent.click(await screen.findByText('Máy lạnh'))
    const drawer = screen.getByRole('dialog', { name: 'Sửa nội thất Máy lạnh' })
    const input = within(drawer).getByLabelText('Tên nội thất')
    expect(input).toHaveValue('Máy lạnh')
    expect(input).toHaveFocus()
    await userEvent.clear(input)
    await userEvent.type(input, ' Điều hoà {Enter}')

    expect(await screen.findByText('Điều hoà')).toBeInTheDocument()
    expect(renamed).toBe(true)
    expect(sentBody(fetchMock, 'PUT', '/api/amenities/1')).toEqual({ name: 'Điều hoà' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('listitem', { name: 'Sửa Điều hoà' })).toHaveFocus()
  })

  it('opens the drawer with Enter on a focused row and shows API errors inside it', async () => {
    mockApi({
      'GET /api/amenities': () => jsonResponse(catalog),
      'PUT /api/amenities/2': () => jsonResponse({ message: 'Tên nội thất đã có trong danh mục' }, 409),
    })
    render(<AmenityCatalogCard />)

    ;(await screen.findByRole('listitem', { name: 'Sửa Giường' })).focus()
    await userEvent.keyboard('{Enter}')
    const drawer = screen.getByRole('dialog', { name: 'Sửa nội thất Giường' })
    await userEvent.click(within(drawer).getByRole('button', { name: 'Lưu' }))

    expect(await within(drawer).findByRole('alert')).toHaveTextContent('Tên nội thất đã có trong danh mục')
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
    await screen.findByRole('listitem', { name: 'Sửa Máy lạnh' })
    expect(screen.queryByText('Giường')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Xoá Máy lạnh' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Nội thất đang có trong phòng, không thể xoá')
    expect(screen.getByText('Máy lạnh')).toBeInTheDocument()
  })
})
