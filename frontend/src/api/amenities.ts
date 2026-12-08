import { apiFetch } from './client'
import type { AmenityRequest, AmenityResponse, RoomAmenityItem, RoomAmenityResponse } from './types'

export function listAmenities() {
  return apiFetch<AmenityResponse[]>('/api/amenities')
}

export function createAmenity(req: AmenityRequest) {
  return apiFetch<AmenityResponse>('/api/amenities', { method: 'POST', body: JSON.stringify(req) })
}

export function renameAmenity(id: number, req: AmenityRequest) {
  return apiFetch<AmenityResponse>(`/api/amenities/${id}`, { method: 'PUT', body: JSON.stringify(req) })
}

export function deleteAmenity(id: number) {
  return apiFetch<void>(`/api/amenities/${id}`, { method: 'DELETE' })
}

export function listRoomAmenities(roomId: number) {
  return apiFetch<RoomAmenityResponse[]>(`/api/rooms/${roomId}/amenities`)
}

// Thay cả danh sách nội thất của phòng
export function saveRoomAmenities(roomId: number, items: RoomAmenityItem[]) {
  return apiFetch<RoomAmenityResponse[]>(`/api/rooms/${roomId}/amenities`, {
    method: 'PUT',
    body: JSON.stringify({ items }),
  })
}
