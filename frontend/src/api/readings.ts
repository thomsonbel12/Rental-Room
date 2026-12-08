import { apiFetch } from './client'
import type { Period, ReadingRow, SaveReadingRequest, SaveReadingResponse } from './types'

export function listReadings(period: Period) {
  return apiFetch<ReadingRow[]>(`/api/readings?period=${period}`)
}

export function saveReading(roomId: number, period: Period, req: SaveReadingRequest) {
  return apiFetch<SaveReadingResponse>(`/api/readings/${roomId}/${period}`, {
    method: 'PUT',
    body: JSON.stringify(req),
  })
}
