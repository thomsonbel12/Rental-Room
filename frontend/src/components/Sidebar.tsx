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
      className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-control px-2.5 text-left text-sm font-medium pointer-fine:min-h-9 text-ink transition-colors hover:bg-glass-strong aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
    >
      <Icon aria-hidden="true" className="size-5 flex-none" />
      {item.label}
    </button>
  )
}

function Sidebar({ current, onNavigate, onClose, closeButtonRef, footer }: SidebarProps) {
  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 px-1 text-base font-bold">
          <House aria-hidden="true" className="size-5 text-link" />
          Quản lý phòng trọ
        </span>
        <button
          ref={closeButtonRef}
          type="button"
          aria-label="Đóng menu"
          onClick={onClose}
          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-control hover:bg-glass-strong lg:hidden"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col gap-3 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            {group.label && <p className="mb-0.5 px-2.5 text-[0.8125rem] text-ink-muted">{group.label}</p>}
            {group.items.map((item) => (
              <NavButton key={item.key} item={item} current={current} onNavigate={onNavigate} />
            ))}
          </div>
        ))}

        <div className="mt-auto flex flex-col gap-0.5 border-t border-line pt-3">
          <NavButton item={settingsItem} current={current} onNavigate={onNavigate} />
          {footer}
        </div>
      </nav>
    </div>
  )
}

export default Sidebar
