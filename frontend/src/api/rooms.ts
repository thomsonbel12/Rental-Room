import { apiFetch } from './client'
import type { RoomRequest, RoomResponse } from './types'

export function listRooms() {
  return apiFetch<RoomResponse[]>('/api/rooms')
}

export function createRoom(req: RoomRequest) {
  return apiFetch<RoomResponse>('/api/rooms', { method: 'POST', body: JSON.stringify(req) })
}

export function updateRoom(id: number, req: RoomRequest) {
  return apiFetch<RoomResponse>(`/api/rooms/${id}`, { method: 'PUT', body: JSON.stringify(req) })
}

export function deleteRoom(id: number) {
  return apiFetch<void>(`/api/rooms/${id}`, { method: 'DELETE' })
}
