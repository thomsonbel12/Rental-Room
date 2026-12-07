import { apiFetch } from './client'
import type {
  ContractResponse,
  ContractStatus,
  CreateContractRequest,
  EndContractRequest,
} from './types'

// Bỏ status để lấy tất cả hợp đồng
export function listContracts(status?: ContractStatus) {
  const query = status ? `?status=${status}` : ''
  return apiFetch<ContractResponse[]>(`/api/contracts${query}`)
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
