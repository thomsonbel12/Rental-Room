import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { jsonResponse, mockApi } from '../pages/testUtils'
import InvoiceMeterPhotos from './InvoiceMeterPhotos'

function row(over: object) {
  return {
    roomId: 6,
    roomCode: 'P06',
    tenantName: 'A',
    previousElectricity: 1,
    previousWater: 1,
    electricity: 2,
    water: 2,
    locked: true,
    readingId: 41,
    photoCount: 1,
    ...over,
  }
}

describe('InvoiceMeterPhotos', () => {
  it('shows the meter photos of the invoiced room and month read-only', async () => {
    mockApi({
      'GET /api/readings?period=2026-11': () => jsonResponse([row({ roomCode: 'P05', readingId: 40 }), row({})]),
      'GET /api/readings/41/documents': () =>
        jsonResponse([{ id: 1, kind: 'METER_ELECTRICITY', originalName: 'd.jpg', contentType: 'image/jpeg', sizeBytes: 9, uploadedAt: '2026-12-09T10:00:00' }]),
    })
    render(<InvoiceMeterPhotos roomCode="P06" period="2026-11" />)

    expect(await screen.findByRole('img', { name: 'Ảnh đồng hồ điện phòng P06' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Ảnh đồng hồ' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thay|Tải lên|Xoá/ })).not.toBeInTheDocument()
  })

  it('renders nothing when the reading has no photos or cannot be loaded', async () => {
    const fetchMock = mockApi({ 'GET /api/readings?period=2026-11': () => jsonResponse([row({ photoCount: 0 })]) })
    const { container } = render(<InvoiceMeterPhotos roomCode="P06" period="2026-11" />)

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(container).toBeEmptyDOMElement()
  })
})
