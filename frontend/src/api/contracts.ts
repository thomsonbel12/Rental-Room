import { apiFetch } from './client'
import type {
  AddMemberRequest,
  ContractResponse,
  ContractStatus,
  CreateContractRequest,
  DepositRefundRequest,
  EndContractRequest,
  LivingTenantResponse,
  MoveOutRequest,
  TransferRequest,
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

// Thêm một người vào ở cùng từ ngày moveInDate
export function addMember(contractId: number, tenantId: number, moveInDate: string) {
  const body: AddMemberRequest = { tenantId, moveInDate }
  return apiFetch<ContractResponse>(`/api/contracts/${contractId}/members`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

// Một người ở cùng dọn đi
export function moveOutMember(contractId: number, memberId: number, moveOutDate: string) {
  const body: MoveOutRequest = { moveOutDate }
  return apiFetch<ContractResponse>(`/api/contracts/${contractId}/members/${memberId}/move-out`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

// Chuyển hợp đồng cho người ở cùng (memberId = dòng thành viên của người nhận)
export function transferContract(contractId: number, memberId: number, date: string) {
  const body: TransferRequest = { memberId, date }
  return apiFetch<ContractResponse>(`/api/contracts/${contractId}/transfer`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

// Hoàn tác thay đổi người ở gần nhất (ContractResponse.undoableChange)
export function undoMemberChange(contractId: number) {
  return apiFetch<ContractResponse>(`/api/contracts/${contractId}/undo`, { method: 'POST' })
}

export function markDepositRefunded(contractId: number, tenantId: number, date: string) {
  const body: DepositRefundRequest = { tenantId, date }
  return apiFetch<ContractResponse>(`/api/contracts/${contractId}/deposit-refund`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function clearDepositRefund(contractId: number) {
  return apiFetch<ContractResponse>(`/api/contracts/${contractId}/deposit-refund`, { method: 'DELETE' })
}
