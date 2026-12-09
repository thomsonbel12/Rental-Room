import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { DocumentResponse } from '../api/types'
import { jsonResponse, mockApi } from '../pages/testUtils'
import MeterPhotos from './MeterPhotos'

function photo(id: number, kind: DocumentResponse['kind']): DocumentResponse {
  return {
    id,
    kind,
    originalName: `anh-${id}.jpg`,
    contentType: 'image/jpeg',
    sizeBytes: 2048,
    uploadedAt: '2026-12-09T10:00:00',
  }
}

function jpg(name = 'dien.jpg', size = 100, type = 'image/jpeg') {
  return new File([new Uint8Array(size)], name, { type })
}

describe('MeterPhotos', () => {
  it('asks to save the reading first when it is not saved yet', () => {
    const fetchMock = mockApi({})
    render(<MeterPhotos readingId={null} roomCode="P06" locked={false} />)

    expect(screen.getByText('Lưu chỉ số trước rồi thêm ảnh')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /ảnh đồng hồ/ })).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('lists both meters: thumbnail opening a new tab, or an upload button that opens the camera', async () => {
    mockApi({ 'GET /api/readings/9/documents': () => jsonResponse([photo(1, 'METER_ELECTRICITY')]) })
    render(<MeterPhotos readingId={9} roomCode="P06" locked={false} />)

    const image = await screen.findByRole('img', { name: 'Ảnh đồng hồ điện phòng P06' })
    expect(image).toHaveAttribute('src', '/api/documents/1/content')
    const link = screen.getByRole('link', { name: 'Mở ảnh đồng hồ điện phòng P06' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByRole('button', { name: 'Thay ảnh đồng hồ điện phòng P06' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xoá ảnh đồng hồ điện phòng P06' })).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Tải lên ảnh đồng hồ nước phòng P06' })).toBeInTheDocument()
    const input = screen.getByLabelText('Chọn tệp ảnh đồng hồ nước phòng P06')
    expect(input).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp')
    expect(input).toHaveAttribute('capture', 'environment')
    // không có danh sách "giấy tờ khác"
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('uploads a photo of the right meter, refreshes and reports the new count', async () => {
    let photos: DocumentResponse[] = []
    const onCountChange = vi.fn()
    const fetchMock = mockApi({
      'GET /api/readings/9/documents': () => jsonResponse(photos),
      'POST /api/readings/9/documents': () => {
        photos = [photo(5, 'METER_WATER')]
        return jsonResponse(photos[0], 201)
      },
    })
    render(<MeterPhotos readingId={9} roomCode="P06" locked={false} onCountChange={onCountChange} />)
    await screen.findByRole('button', { name: 'Tải lên ảnh đồng hồ nước phòng P06' })
    expect(onCountChange).toHaveBeenLastCalledWith(0)

    await userEvent.upload(screen.getByLabelText('Chọn tệp ảnh đồng hồ nước phòng P06'), jpg('nuoc.jpg'))

    expect(await screen.findByRole('img', { name: 'Ảnh đồng hồ nước phòng P06' })).toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    const body = call[1]!.body as FormData
    expect(body.get('kind')).toBe('METER_WATER')
    expect((body.get('file') as File).name).toBe('nuoc.jpg')
    expect(onCountChange).toHaveBeenLastCalledWith(1)
  })

  it('replaces an existing photo by uploading again for the same meter', async () => {
    let photos = [photo(1, 'METER_ELECTRICITY')]
    const fetchMock = mockApi({
      'GET /api/readings/9/documents': () => jsonResponse(photos),
      'POST /api/readings/9/documents': () => {
        photos = [photo(2, 'METER_ELECTRICITY')]
        return jsonResponse(photos[0], 201)
      },
    })
    render(<MeterPhotos readingId={9} roomCode="P06" locked={false} />)
    await screen.findByRole('button', { name: 'Thay ảnh đồng hồ điện phòng P06' })

    await userEvent.upload(screen.getByLabelText('Chọn tệp ảnh đồng hồ điện phòng P06'), jpg())

    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Ảnh đồng hồ điện phòng P06' })).toHaveAttribute('src', '/api/documents/2/content'),
    )
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
  })

  it('rejects a PDF or a too large photo before sending', async () => {
    const fetchMock = mockApi({ 'GET /api/readings/9/documents': () => jsonResponse([]) })
    const user = userEvent.setup({ applyAccept: false })
    render(<MeterPhotos readingId={9} roomCode="P06" locked={false} />)
    await screen.findByRole('button', { name: 'Tải lên ảnh đồng hồ điện phòng P06' })

    await user.upload(screen.getByLabelText('Chọn tệp ảnh đồng hồ điện phòng P06'), jpg('dien.pdf', 100, 'application/pdf'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP')

    await user.upload(screen.getByLabelText('Chọn tệp ảnh đồng hồ điện phòng P06'), jpg('to.jpg', 5 * 1024 * 1024 + 1))
    expect(screen.getByRole('alert')).toHaveTextContent('Tệp quá lớn (tối đa 5 MB)')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('deletes a photo only after confirmation', async () => {
    let photos = [photo(1, 'METER_ELECTRICITY')]
    const fetchMock = mockApi({
      'GET /api/readings/9/documents': () => jsonResponse(photos),
      'DELETE /api/documents/1': () => {
        photos = []
        return new Response(null, { status: 204 })
      },
    })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    render(<MeterPhotos readingId={9} roomCode="P06" locked={false} />)
    const remove = await screen.findByRole('button', { name: 'Xoá ảnh đồng hồ điện phòng P06' })

    await userEvent.click(remove)
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)

    await userEvent.click(remove)
    expect(confirm).toHaveBeenLastCalledWith('Xoá ảnh đồng hồ điện phòng P06? Tệp sẽ bị xoá hẳn.')
    expect(await screen.findByRole('button', { name: 'Tải lên ảnh đồng hồ điện phòng P06' })).toBeInTheDocument()
  })

  it('shows photos read-only when the reading is locked by an invoice', async () => {
    mockApi({ 'GET /api/readings/9/documents': () => jsonResponse([photo(1, 'METER_ELECTRICITY')]) })
    render(<MeterPhotos readingId={9} roomCode="P06" locked />)

    expect(await screen.findByRole('img', { name: 'Ảnh đồng hồ điện phòng P06' })).toBeInTheDocument()
    expect(screen.getByText('Đã lập hoá đơn — ảnh chỉ xem')).toBeInTheDocument()
    expect(screen.getByText('Chưa có ảnh')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thay|Tải lên|Xoá/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Chọn tệp/)).not.toBeInTheDocument()
  })

  it('shows the server error inline (e.g. locked meanwhile)', async () => {
    mockApi({
      'GET /api/readings/9/documents': () => jsonResponse([]),
      'POST /api/readings/9/documents': () =>
        jsonResponse({ message: 'Đã lập hoá đơn tháng 11/2026 cho phòng P06. Xoá hoá đơn trước khi sửa ảnh đồng hồ.' }, 409),
    })
    render(<MeterPhotos readingId={9} roomCode="P06" locked={false} />)
    await screen.findByRole('button', { name: 'Tải lên ảnh đồng hồ điện phòng P06' })

    await userEvent.upload(screen.getByLabelText('Chọn tệp ảnh đồng hồ điện phòng P06'), jpg())

    expect(await screen.findByRole('alert')).toHaveTextContent('Xoá hoá đơn trước khi sửa ảnh đồng hồ')
  })
})
