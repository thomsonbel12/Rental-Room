// Hồ sơ người thuê: gom các lần ở, hoá đơn trong thời gian ở và tình trạng cọc từ dữ liệu sẵn có.
import type { ContractResponse, InvoiceSummary, MemberRole } from '../api/types'

// Một lần ở của người thuê theo một hợp đồng
export interface Stay {
  memberId: number // ContractMemberResponse.id: duy nhất cho mỗi lần ở
  contract: ContractResponse
  role: MemberRole
  moveInDate: string // 'YYYY-MM-DD'
  moveOutDate: string | null // null = đang ở
  living: boolean
}

// Mọi lần ở của người thuê (từ ContractResponse.members của mọi hợp đồng), mới nhất trước.
// Hợp đồng đã kết thúc mà dòng thành viên chưa có ngày đi: lấy ngày kết thúc hợp đồng.
export function tenantStays(contracts: ContractResponse[], tenantId: number): Stay[] {
  const stays: Stay[] = []
  for (const contract of contracts) {
    for (const member of contract.members) {
      if (member.tenantId !== tenantId) continue
      const moveOutDate = member.moveOutDate ?? (contract.status === 'ENDED' ? contract.endDate : null)
      stays.push({
        memberId: member.id,
        contract,
        role: member.role,
        moveInDate: member.moveInDate,
        moveOutDate,
        living: moveOutDate === null,
      })
    }
  }
  return stays.sort((a, b) => b.moveInDate.localeCompare(a.moveInDate))
}

// Hoá đơn của các phòng đã ở, chỉ những tháng chạm vào thời gian ở (tháng vào .. tháng đi).
// byRoom: hoá đơn theo roomId (GET /api/invoices/room/{id}). Kết quả tháng mới nhất trước, không trùng.
export function invoicesDuringStays(stays: Stay[], byRoom: Record<number, InvoiceSummary[]>): InvoiceSummary[] {
  const found = new Map<number, InvoiceSummary>()
  for (const stay of stays) {
    const from = stay.moveInDate.slice(0, 7)
    const to = stay.moveOutDate?.slice(0, 7) ?? '9999-12'
    for (const invoice of byRoom[stay.contract.roomId] ?? []) {
      if (invoice.period >= from && invoice.period <= to) found.set(invoice.id, invoice)
    }
  }
  return [...found.values()].sort(
    (a, b) => b.period.localeCompare(a.period) || a.roomCode.localeCompare(b.roomCode),
  )
}

export type DepositStatus =
  | { kind: 'held' } // hợp đồng còn hiệu lực: đang giữ cọc
  | { kind: 'notRefunded' }
  | { kind: 'refunded'; toName: string; date: string }

export function depositStatus(contract: ContractResponse): DepositStatus {
  if (contract.status === 'ACTIVE') return { kind: 'held' }
  if (contract.depositRefundedDate && contract.depositRefundedToName) {
    return { kind: 'refunded', toName: contract.depositRefundedToName, date: contract.depositRefundedDate }
  }
  return { kind: 'notRefunded' }
}
