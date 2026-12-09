// Cách hiện sidebar trên máy tính (từ 1024px): thu gọn thành dải icon hay mở rộng, và các nhóm menu đang đóng.
// Nhớ trong localStorage; dữ liệu hỏng / bị chặn thì về mặc định (mở rộng, mọi nhóm mở).

export const SIDEBAR_STORAGE_KEY = 'rental-room.sidebar'

export interface SidebarPrefs {
  collapsed: boolean
  closedGroups: string[] // label của nhóm đang đóng (vd "Quản lý")
}

export const DEFAULT_SIDEBAR_PREFS: SidebarPrefs = { collapsed: false, closedGroups: [] }

export function readSidebarPrefs(): SidebarPrefs {
  try {
    const raw = localStorage.getItem(SIDEBAR_STORAGE_KEY)
    if (!raw) return DEFAULT_SIDEBAR_PREFS
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return DEFAULT_SIDEBAR_PREFS
    const { collapsed, closedGroups } = value as Partial<Record<keyof SidebarPrefs, unknown>>
    return {
      collapsed: collapsed === true,
      closedGroups: Array.isArray(closedGroups) ? closedGroups.filter((g): g is string => typeof g === 'string') : [],
    }
  } catch {
    return DEFAULT_SIDEBAR_PREFS // JSON hỏng hoặc trình duyệt chặn localStorage
  }
}

export function saveSidebarPrefs(prefs: SidebarPrefs): void {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // không lưu được thì thôi: lựa chọn vẫn dùng cho lần mở này
  }
}

/** Đóng / mở một nhóm (trả về prefs mới, không sửa prefs cũ). */
export function toggleGroup(prefs: SidebarPrefs, label: string): SidebarPrefs {
  const closed = prefs.closedGroups.includes(label)
  return {
    ...prefs,
    closedGroups: closed ? prefs.closedGroups.filter((g) => g !== label) : [...prefs.closedGroups, label],
  }
}

// Class cho chữ của mục menu. Dải icon (chỉ từ 1024px — dưới đó menu là ngăn kéo đầy đủ): chữ thành sr-only (vẫn là tên nút).
// Mở rộng: `.rail-label` (index.css) giữ chữ một dòng và cho chữ hiện dần, để chữ không xuống dòng / nhảy lúc bề rộng đang tăng.
export const railLabel = (collapsed: boolean) => (collapsed ? 'lg:sr-only' : 'rail-label')
// Nút không đổi canh lề giữa hai trạng thái: padding của Sidebar được chọn để dải icon vừa khít nút `px-2.5` + icon 20px,
// nên icon nằm giữa dải mà vẫn đứng yên một chỗ khi mở rộng / thu gọn. Giữ hàm (trả về rỗng) cho các nút đang dùng nó.
export const railButton = (_collapsed: boolean) => ''

/**
 * Mục nào của nhóm được hiện: nhóm mở → tất cả; nhóm đóng → chỉ mục của trang đang xem (nếu có),
 * để trang đang mở không bao giờ bị giấu.
 */
export function visibleItems<T extends { key: string }>(items: T[], open: boolean, current: string): T[] {
  return open ? items : items.filter((item) => item.key === current)
}
