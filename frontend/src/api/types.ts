// Mirrors the backend DTOs: update these types in the same change as the Java records.

export type Period = string // 'YYYY-MM'

export type ContractStatus = 'ACTIVE' | 'ENDED'
export type InvoiceStatus = 'UNPAID' | 'PAID'
export type LineType = 'RENT' | 'ELECTRICITY' | 'WATER' | 'FIXED_FEE'

// Room
export interface RoomResponse {
  id: number
  code: string
  monthlyRent: number
  note: string | null
  occupied: boolean // đang có hợp đồng hiệu lực
  hasDebt: boolean // còn hoá đơn chưa thu
}

export interface RoomRequest {
  code: string
  monthlyRent: number
  note: string | null
}

// Tenant
export interface TenantResponse {
  id: number
  fullName: string
  phone: string
  idNumber: string | null
  hometown: string | null // quê quán
  licensePlate: string | null // biển số xe, chữ hoa
  temporaryResidenceUntil: string | null // tạm trú đến ngày (YYYY-MM-DD); null = chưa đăng ký
}

export interface TenantRequest {
  fullName: string
  phone: string
  idNumber: string | null
  hometown: string | null
  licensePlate: string | null
  temporaryResidenceUntil: string | null
}

// Contract
// A person living in the room besides the tenant named on the contract
export interface OccupantResponse {
  id: number
  fullName: string
}

export interface ContractResponse {
  id: number
  roomId: number
  roomCode: string
  tenantId: number
  tenantName: string
  startDate: string // 'YYYY-MM-DD'
  endDate: string | null
  monthlyRent: number
  deposit: number
  startElectricity: number
  startWater: number
  status: ContractStatus
  expectedEndDate: string | null // ngày hết hạn dự kiến, tuỳ chọn
  occupants: OccupantResponse[] // người ở cùng, sắp theo tên
}

export interface CreateContractRequest {
  roomId: number
  tenantId: number
  startDate: string
  monthlyRent: number | null // null: take the room's current rent
  deposit: number
  startElectricity: number
  startWater: number
  expectedEndDate: string | null
  occupantIds: number[] // người ở cùng (không gồm người đứng tên)
}

export interface EndContractRequest {
  endDate: string
}

// Billing settings
export interface FeeItem {
  name: string
  amount: number
}

export interface BillingSettingsResponse {
  electricityPrice: number
  waterPrice: number
  fixedFees: FeeItem[]
}

export interface FixedFeeRequest {
  name: string
  amount: number
}

export interface BillingSettingsRequest {
  electricityPrice: number
  waterPrice: number
  fixedFees: FixedFeeRequest[]
}

// Meter readings
export interface ReadingRow {
  roomId: number
  roomCode: string
  tenantName: string
  previousElectricity: number
  previousWater: number
  electricity: number | null
  water: number | null
  locked: boolean
}

export interface SaveReadingRequest {
  electricity: number
  water: number
}

export interface SaveReadingResponse {
  row: ReadingRow
  warnings: string[]
}

// Invoices
export interface InvoiceSummary {
  id: number
  roomId: number
  roomCode: string
  tenantName: string
  period: Period
  total: number
  status: InvoiceStatus
}

export interface InvoiceLineResponse {
  type: LineType
  description: string
  quantity: number
  unitPrice: number
  amount: number
}

export interface InvoiceDetail {
  id: number
  roomCode: string
  tenantName: string
  period: Period
  electricityOld: number
  electricityNew: number
  waterOld: number
  waterNew: number
  lines: InvoiceLineResponse[]
  total: number
  status: InvoiceStatus
  paidAt: string | null // LocalDateTime
}

export interface GenerateInvoicesRequest {
  period: Period
  roomId?: number // bỏ trống: lập cho mọi phòng; có giá trị: chỉ phòng đó
}

export interface SkippedRoom {
  roomCode: string
  reason: string
}

export interface GenerateInvoicesResponse {
  created: InvoiceSummary[]
  skipped: SkippedRoom[]
}

// Furniture (amenities): shared catalog + what each room has. No money here.
export type AmenityCondition = 'GOOD' | 'BROKEN' | 'REPAIRING'

export interface AmenityResponse {
  id: number
  name: string
}

export interface AmenityRequest {
  name: string
}

export interface RoomAmenityItem {
  amenityId: number
  quantity: number
  condition: AmenityCondition
  note: string | null
}

export interface RoomAmenityResponse {
  amenityId: number
  name: string
  quantity: number
  condition: AmenityCondition
  note: string | null
}

// Expenses (thu chi): money the landlord pays out
export type ExpenseCategory = 'REPAIR' | 'UTILITY' | 'INTERNET' | 'OTHER'

export interface ExpenseResponse {
  id: number
  date: string // 'YYYY-MM-DD'
  category: ExpenseCategory
  description: string
  amount: number
}

export interface ExpenseRequest {
  date: string
  category: ExpenseCategory
  description: string
  amount: number
}
