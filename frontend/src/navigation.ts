import {
  ChartColumn,
  DoorOpen,
  FileText,
  Gauge,
  LayoutDashboard,
  Motorbike,
  ReceiptText,
  Settings,
  UserRoundCheck,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { createContext, useContext } from 'react'
import type { Period } from './api/types'

export type PageKey =
  | 'dashboard'
  | 'rooms'
  | 'tenants'
  | 'residents'
  | 'vehicles'
  | 'contracts'
  | 'readings'
  | 'invoices'
  | 'expenses'
  | 'maintenance'
  | 'reports'
  | 'settings'

export interface NavItem {
  key: PageKey
  label: string
  icon: LucideIcon
}

// Nhóm theo cách chủ trọ làm việc: tổng quan trước, quản lý lâu dài, rồi việc lặp lại mỗi tháng.
// Nhóm không có label (Tổng quan) thì không hiện tiêu đề nhóm.
export const navGroups: { label: string; items: NavItem[] }[] = [
  { label: '', items: [{ key: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard }] },
  {
    label: 'Quản lý',
    items: [
      { key: 'rooms', label: 'Phòng', icon: DoorOpen },
      { key: 'tenants', label: 'Người thuê', icon: Users },
      { key: 'residents', label: 'Người đang ở', icon: UserRoundCheck },
      { key: 'vehicles', label: 'Xe trong trọ', icon: Motorbike },
      { key: 'contracts', label: 'Hợp đồng', icon: FileText },
    ],
  },
  {
    label: 'Hằng tháng',
    items: [
      { key: 'readings', label: 'Chỉ số điện nước', icon: Gauge },
      { key: 'invoices', label: 'Hoá đơn', icon: ReceiptText },
      { key: 'expenses', label: 'Thu chi', icon: Wallet },
      { key: 'maintenance', label: 'Sửa chữa', icon: Wrench },
      { key: 'reports', label: 'Báo cáo', icon: ChartColumn },
    ],
  },
]

export const settingsItem: NavItem = { key: 'settings', label: 'Cài đặt', icon: Settings }

const allItems = [...navGroups.flatMap((g) => g.items), settingsItem]

export function pageLabel(key: PageKey): string {
  return allItems.find((item) => item.key === key)?.label ?? ''
}

// Mở trang Chi tiết phòng; period: tháng đang xem ở trang gọi (bỏ trống = tháng trước)
export type OpenRoom = (roomId: number, period?: Period) => void

// Mở Hồ sơ người thuê (khung chỉ xem bên phải). App cung cấp qua context để mọi trang / thẻ gọi được
// mà không phải truyền prop qua nhiều lớp. Không có Provider (vd test riêng của trang) thì là null:
// tên chỉ hiện như chữ thường.
export type OpenProfile = (tenantId: number) => void

export const OpenProfileContext = createContext<OpenProfile | null>(null)

export function useOpenProfile(): OpenProfile | null {
  return useContext(OpenProfileContext)
}
