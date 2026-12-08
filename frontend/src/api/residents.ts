import { apiFetch } from './client'
import type { ResidentResponse } from './types'

// Mọi người đang ở (hợp đồng còn hiệu lực, chưa dọn đi), kèm phòng, vai trò, ngày vào và số xe
export function listResidents() {
  return apiFetch<ResidentResponse[]>('/api/residents')
}
