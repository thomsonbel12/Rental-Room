import { apiFetch } from './client'
import type { FeeItem, FixedFeeRequest, RoomRequest, RoomResponse } from './types'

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

export function getRoomFees(id: number) {
  return apiFetch<FeeItem[]>(`/api/rooms/${id}/fees`)
}

// Thay cả danh sách phí riêng của phòng
export function saveRoomFees(id: number, fees: FixedFeeRequest[]) {
  return apiFetch<FeeItem[]>(`/api/rooms/${id}/fees`, { method: 'PUT', body: JSON.stringify({ fees }) })
}

// Phí xe phòng phải thu trong tháng (period 'YYYY-MM'), đúng danh sách backend dùng khi lập hoá đơn
export function getVehicleFees(roomId: number, period: string) {
  return apiFetch<FeeItem[]>(`/api/rooms/${roomId}/vehicle-fees?period=${period}`)
}
