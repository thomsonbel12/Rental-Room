import { apiFetch } from './client'
import type {
  ContractResponse,
  ContractStatus,
  CreateContractRequest,
  EndContractRequest,
  LivingTenantResponse,
} from './types'

// Bỏ status để lấy tất cả hợp đồng
export function listContracts(status?: ContractStatus) {
  const query = status ? `?status=${status}` : ''
  return apiFetch<ContractResponse[]>(`/api/contracts${query}`)
}

// Mọi người đang ở hợp đồng còn hiệu lực, kèm phòng (không phụ thuộc bộ lọc của trang)
export function listLivingTenants() {
  return apiFetch<LivingTenantResponse[]>('/api/contracts/living')
}

export function createContract(req: CreateContractRequest) {
  return apiFetch<ContractResponse>('/api/contracts', {
    method: 'POST',
    body: JSON.stringify(req),
  })
}

export function endContract(id: number, endDate: string) {
  const body: EndContractRequest = { endDate }
  return apiFetch<ContractResponse>(`/api/contracts/${id}/end`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
