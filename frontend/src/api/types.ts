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
  temporaryResidenceUntil: string | null // tạm trú đến ngày (YYYY-MM-DD); null = chưa đăng ký
  vehicleCount: number // số xe của người thuê (xem api/vehicles.ts)
}

export interface TenantRequest {
  fullName: string
  phone: string
  idNumber: string | null
  hometown: string | null
  temporaryResidenceUntil: string | null
}

// Vehicle: xe của một người thuê, mỗi xe một phí gửi riêng mỗi tháng
export type VehicleType = 'MOTORBIKE' | 'BICYCLE' | 'CAR' | 'OTHER'

export interface VehicleResponse {
  id: number
  tenantId: number
  type: VehicleType
  plate: string | null // biển số, chữ hoa; null = không có biển (xe đạp...)
  monthlyFee: number // VND
  note: string | null
}

export interface VehicleRequest {
  type: VehicleType
  plate: string | null
  monthlyFee: number
  note: string | null
}

// Contract
// A person living in the room besides the tenant named on the contract
export interface OccupantResponse {
  id: number
  fullName: string
}

export type MemberRole = 'HOLDER' | 'OCCUPANT'

// One stay of a person under a contract (holder included); moveOutDate null = still living there
export interface ContractMemberResponse {
  id: number
  tenantId: number
  fullName: string
  role: MemberRole
  moveInDate: string // 'YYYY-MM-DD'
  moveOutDate: string | null
}

// The latest member change of an ACTIVE contract, which can still be undone
export interface UndoableChangeResponse {
  type: 'ADD' | 'MOVE_OUT' | 'TRANSFER'
  tenantName: string
  date: string // 'YYYY-MM-DD'
}

// A person currently living under an ACTIVE contract
export interface LivingTenantResponse {
  tenantId: number
  roomCode: string
}

// Người đang ở (GET /api/residents): thành viên chưa dọn đi của hợp đồng ACTIVE, sắp theo mã phòng rồi tên
export interface ResidentResponse {
  tenantId: number
  fullName: string
  phone: string
  roomId: number
  roomCode: string
  contractId: number
  role: MemberRole
  moveInDate: string // 'YYYY-MM-DD'
  temporaryResidenceUntil: string | null // 'YYYY-MM-DD'
  vehicleCount: number
}

// Xe của người đang ở (GET /api/vehicles/current), kể cả xe phí 0; sắp theo mã phòng, chủ xe, id
export interface CurrentVehicleResponse {
  id: number
  type: VehicleType
  plate: string | null
  monthlyFee: number // VND
  note: string | null
  tenantId: number
  ownerName: string
  roomId: number
  roomCode: string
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
  occupants: OccupantResponse[] // người ở cùng đang ở, sắp theo tên
  members: ContractMemberResponse[] // mọi người từng ở (kể cả người đứng tên), theo ngày vào
  undoableChange: UndoableChangeResponse | null
  depositRefundedToId: number | null
  depositRefundedToName: string | null
  depositRefundedDate: string | null
  // ngày kết thúc sớm nhất được phép (ngày vào / dọn đi gần nhất của người ở); null khi đã kết thúc
  earliestEndDate: string | null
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

// Thêm người ở cùng vào hợp đồng đang hiệu lực
export interface AddMemberRequest {
  tenantId: number
  moveInDate: string // 'YYYY-MM-DD'
}

export interface MoveOutRequest {
  moveOutDate: string // 'YYYY-MM-DD'
}

// Chuyển giao hợp đồng cho một người ở cùng (memberId = dòng thành viên của người nhận)
export interface TransferRequest {
  memberId: number
  date: string // 'YYYY-MM-DD'
}

// Đánh dấu đã trả cọc cho một người từng ở trong hợp đồng (chỉ khi hợp đồng đã kết thúc)
export interface DepositRefundRequest {
  tenantId: number
  date: string // 'YYYY-MM-DD'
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

// Thông tin chuyển khoản (GET|PUT /api/settings/payment); null = chưa điền
export interface PaymentSettingsResponse {
  bankName: string | null
  bankAccountNumber: string | null
  bankAccountHolder: string | null
}

export type PaymentSettingsRequest = PaymentSettingsResponse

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
  readingId: number | null // dòng chỉ số đã lưu (null khi chưa lưu) — ảnh đồng hồ gắn vào dòng này (Đợt 16)
  photoCount: number // số ảnh đồng hồ (0..2)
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

// Maintenance (sửa chữa): repair requests for a room or the common area (roomId null)
export type MaintenanceStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE'

export interface MaintenanceResponse {
  id: number
  roomId: number | null // null = khu chung
  roomCode: string | null
  title: string
  description: string | null
  status: MaintenanceStatus
  reportedDate: string // 'YYYY-MM-DD'
  resolvedDate: string | null
  cost: number | null // VND, chỉ khi đã xong và có chi phí
  expenseId: number | null // khoản chi REPAIR tạo lúc hoàn thành
}

export interface CreateMaintenanceRequest {
  roomId: number | null
  title: string
  description: string | null
  reportedDate: string
  status: MaintenanceStatus | null // null = OPEN; DONE bị từ chối
}

// Phiếu chưa xong: status OPEN / IN_PROGRESS (bắt buộc). Phiếu DONE: backend bỏ qua status.
export interface UpdateMaintenanceRequest {
  roomId: number | null
  title: string
  description: string | null
  reportedDate: string
  status: MaintenanceStatus | null
}

export interface CompleteMaintenanceRequest {
  resolvedDate: string
  cost: number | null
}

// GET /api/reports/yearly?year=YYYY (Báo cáo năm). Tiền là số nguyên VND.
// profit = đã thu (hoá đơn theo tháng hoá đơn) − chi (theo ngày chi), cùng cơ sở với profitAndLoss ở Tổng quan.
export interface MonthReport {
  period: Period
  invoicedTotal: number
  paidTotal: number
  unpaidTotal: number
  expenseTotal: number
  profit: number
  occupiedRooms: number
  totalRooms: number
  occupancyPercent: number | null // null: tháng chưa tới (sau tháng hiện tại) — không phải 0%
}

export interface RoomReport {
  roomId: number
  roomCode: string
  invoicedTotal: number
  paidTotal: number
  unpaidTotal: number
  monthsInvoiced: number
}

export interface YearTotals {
  invoicedTotal: number
  paidTotal: number
  unpaidTotal: number
  expenseTotal: number
  profit: number
  averageOccupancyPercent: number
}

export interface YearlyReportResponse {
  year: number
  months: MonthReport[] // luôn đủ 12 tháng
  rooms: RoomReport[] // mọi phòng hiện có, theo mã phòng
  totals: YearTotals
}

// Giấy tờ (Đợt 14): ảnh CCCD của người thuê, bản scan hợp đồng giấy — DocumentResponse ở backend
// Đợt 16: ảnh đồng hồ điện / nước của một dòng chỉ số (chỉ ảnh, mỗi loại một tệp)
export type DocumentKind = 'ID_FRONT' | 'ID_BACK' | 'CONTRACT_SCAN' | 'OTHER' | 'METER_ELECTRICITY' | 'METER_WATER'

export interface DocumentResponse {
  id: number
  kind: DocumentKind
  originalName: string // tên tệp gốc đã làm sạch, chỉ để hiện
  contentType: string // image/jpeg | image/png | image/webp | application/pdf
  sizeBytes: number
  uploadedAt: string // 'YYYY-MM-DDTHH:mm:ss'
}
