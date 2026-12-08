import { House, X } from 'lucide-react'
import type { ReactNode, Ref } from 'react'
import { navGroups, settingsItem, type NavItem, type PageKey } from '../navigation'

interface SidebarProps {
  current: PageKey
  onNavigate: (key: PageKey) => void
  onClose: () => void
  closeButtonRef?: Ref<HTMLButtonElement>
  footer?: ReactNode
}

function NavButton({ item, current, onNavigate }: { item: NavItem; current: PageKey; onNavigate: (key: PageKey) => void }) {
  const Icon = item.icon
  return (
    <button
      type="button"
      aria-current={item.key === current ? 'page' : undefined}
      onClick={() => onNavigate(item.key)}
      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left font-medium text-ink transition-colors hover:bg-glass-strong aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
    >
      <Icon aria-hidden="true" className="size-5 flex-none" />
      {item.label}
    </button>
  )
}

function Sidebar({ current, onNavigate, onClose, closeButtonRef, footer }: SidebarProps) {
  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-lg font-bold">
          <House aria-hidden="true" className="size-6 text-primary" />
          Quản lý phòng trọ
        </span>
        <button
          ref={closeButtonRef}
          type="button"
          aria-label="Đóng menu"
          onClick={onClose}
          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl hover:bg-glass-strong lg:hidden"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col gap-4 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            {group.label && <p className="mb-1 px-3 text-sm text-ink-muted">{group.label}</p>}
            {group.items.map((item) => (
              <NavButton key={item.key} item={item} current={current} onNavigate={onNavigate} />
            ))}
          </div>
        ))}

        <div className="mt-auto flex flex-col gap-1 border-t border-line pt-3">
          <NavButton item={settingsItem} current={current} onNavigate={onNavigate} />
          {footer}
        </div>
      </nav>
    </div>
  )
}

export default Sidebar
