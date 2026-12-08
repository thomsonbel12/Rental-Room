import { DoorOpen, FileText, Gauge, ReceiptText, Settings, Users, type LucideIcon } from 'lucide-react'
import type { Period } from './api/types'

export type PageKey = 'rooms' | 'tenants' | 'contracts' | 'readings' | 'invoices' | 'settings'

export interface NavItem {
  key: PageKey
  label: string
  icon: LucideIcon
}

// Nhóm theo cách chủ trọ làm việc: quản lý lâu dài, rồi việc lặp lại mỗi tháng
export const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Quản lý',
    items: [
      { key: 'rooms', label: 'Phòng', icon: DoorOpen },
      { key: 'tenants', label: 'Người thuê', icon: Users },
      { key: 'contracts', label: 'Hợp đồng', icon: FileText },
    ],
  },
  {
    label: 'Hằng tháng',
    items: [
      { key: 'readings', label: 'Chỉ số điện nước', icon: Gauge },
      { key: 'invoices', label: 'Hoá đơn', icon: ReceiptText },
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
