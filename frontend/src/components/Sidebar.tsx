import { ChevronDown, House, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { useId, useState, type ReactNode, type Ref } from 'react'
import { railLabel, visibleItems } from '../lib/sidebarPrefs'
import { navGroups, settingsItem, type NavItem, type PageKey } from '../navigation'
import RailTip from './RailTip'

interface SidebarProps {
  current: PageKey
  onNavigate: (key: PageKey) => void
  onClose: () => void
  closeButtonRef?: Ref<HTMLButtonElement>
  footer?: ReactNode
  // Dải icon trên máy tính (từ 1024px); dưới 1024px ngăn kéo luôn đầy đủ nên các class thu gọn đều có tiền tố lg:
  collapsed?: boolean
  onToggleCollapsed?: () => void
  closedGroups?: string[]
  onToggleGroup?: (label: string) => void
}

function NavButton({
  item,
  current,
  onNavigate,
  collapsed,
}: {
  item: NavItem
  current: PageKey
  onNavigate: (key: PageKey) => void
  collapsed: boolean
}) {
  const Icon = item.icon
  return (
    <button
      type="button"
      aria-current={item.key === current ? 'page' : undefined}
      onClick={() => onNavigate(item.key)}
      className="relative flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-control px-2.5 text-left text-sm font-medium pointer-fine:min-h-9 text-ink transition-colors hover:bg-line aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
    >
      <Icon aria-hidden="true" className="size-5 flex-none" />
      {/* Mở rộng: chữ bị cắt (…) vẫn đọc được qua title; dải icon dùng RailTip, không title */}
      <span className={railLabel(collapsed)} title={collapsed ? undefined : item.label}>
        {item.label}
      </span>
      <RailTip show={collapsed} label={item.label} />
    </button>
  )
}

function NavGroup({
  label,
  items,
  current,
  onNavigate,
  collapsed,
  open,
  onToggle,
}: {
  label: string
  items: NavItem[]
  current: PageKey
  onNavigate: (key: PageKey) => void
  collapsed: boolean
  open: boolean
  onToggle?: () => void
}) {
  const listId = useId()
  // Nhóm đóng chỉ còn mục của trang đang xem. Dải icon (thu gọn) luôn hiện đủ icon — chỉ áp dụng từ 1024px,
  // nên mục bị đóng có class `hidden lg:flex`.
  const shown = new Set(visibleItems(items, open, current).map((i) => i.key))
  return (
    <div className="flex flex-col gap-0.5">
      {label && (
        <>
          {/* Dải icon: vạch mảnh thay cho tên nhóm */}
          {collapsed && <hr aria-hidden="true" className="mx-2 my-1 hidden border-line lg:block" />}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={onToggle}
            className={`mb-0.5 flex min-h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-control px-2.5 text-left text-[0.8125rem] text-ink-muted hover:bg-line ${collapsed ? 'lg:hidden' : 'rail-label'}`}
          >
            {label}
            <ChevronDown
              aria-hidden="true"
              className={`size-4 flex-none transition-transform motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}
            />
          </button>
        </>
      )}
      <div id={listId} className="flex flex-col gap-0.5">
        {items.map((item) => (
          <div
            key={item.key}
            hidden={!shown.has(item.key) && !collapsed}
            className={!shown.has(item.key) && collapsed ? 'hidden lg:block' : undefined}
          >
            <NavButton item={item} current={current} onNavigate={onNavigate} collapsed={collapsed} />
          </div>
        ))}
      </div>
    </div>
  )
}

function Sidebar({
  current,
  onNavigate,
  onClose,
  closeButtonRef,
  footer,
  collapsed = false,
  onToggleCollapsed,
  closedGroups = [],
  onToggleGroup,
}: SidebarProps) {
  // Chữ hiện dần (.rail-animate .rail-label) chỉ sau khi người dùng mở rộng menu / mở nhóm — không phải lúc tải trang đầu tiên
  const [animateLabels, setAnimateLabels] = useState(false)
  const toggleLabel = collapsed ? 'Mở rộng menu' : 'Thu gọn menu'
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose
  return (
    // Từ 1024px padding ngang giống nhau ở hai trạng thái (aside lg:px-2 + viền 1px + lg:px-2.25 = 18px, nút px-2.5): dải icon
    // 4.75rem vừa khít nút 40px nên icon nằm giữa dải, và icon đứng yên một chỗ khi mở rộng / thu gọn.
    <div className={`flex h-full flex-col gap-3 p-3 lg:px-2.25 ${animateLabels ? 'rail-animate' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 px-2.5 text-base font-bold" title={collapsed ? 'Quản lý phòng trọ' : undefined}>
          <House aria-hidden="true" className="size-5 flex-none text-link" />
          <span className={railLabel(collapsed)}>Quản lý phòng trọ</span>
        </span>
        <button
          ref={closeButtonRef}
          type="button"
          aria-label="Đóng menu"
          onClick={onClose}
          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-control hover:bg-line lg:hidden"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      {/* Dải icon: không cắt tràn để chú thích nổi (RailTip) hiện được bên phải dải */}
      <nav
        aria-label="Điều hướng chính"
        className={`flex flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto ${collapsed ? 'lg:overflow-visible' : ''}`}
      >
        {navGroups.map((group) => (
          <NavGroup
            key={group.label}
            label={group.label}
            items={group.items}
            current={current}
            onNavigate={onNavigate}
            collapsed={collapsed}
            open={!closedGroups.includes(group.label)}
            onToggle={
              onToggleGroup &&
              (() => {
                setAnimateLabels(true)
                onToggleGroup(group.label)
              })
            }
          />
        ))}

        <div className="mt-auto flex flex-col gap-0.5 border-t border-line pt-3">
          <NavButton item={settingsItem} current={current} onNavigate={onNavigate} collapsed={collapsed} />
          {footer}
          {onToggleCollapsed && (
            // Chỉ có trên máy tính: dưới 1024px menu là ngăn kéo, không thu gọn
            // Tên nút là chữ trong span (đổi theo trạng thái); dải icon: chữ sr-only + RailTip
            <button
              type="button"
              aria-expanded={!collapsed}
              aria-controls="app-sidebar"
              onClick={() => {
                setAnimateLabels(true)
                onToggleCollapsed()
              }}
              className="relative hidden min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-control px-2.5 text-left text-sm font-medium text-ink-muted transition-colors hover:bg-line lg:flex"
            >
              <ToggleIcon aria-hidden="true" className="size-5 flex-none" />
              <span className={railLabel(collapsed)}>{toggleLabel}</span>
              <RailTip show={collapsed} label={toggleLabel} />
            </button>
          )}
        </div>
      </nav>
    </div>
  )
}

export default Sidebar
