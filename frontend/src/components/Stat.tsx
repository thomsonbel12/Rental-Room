import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export type StatTone = 'blue' | 'teal' | 'green' | 'amber' | 'neutral'

// Một ô số liệu: nhãn + icon (trang trí, màu theo `tone`), số lớn, phần thêm (vd thanh tỷ lệ), ghi chú ở chân ô.
// link: cả ô bấm được để mở trang danh sách đứng sau con số. Nút thật là nhãn (.stat-open, tên đọc = link.label);
// ::after của nó phủ cả ô nên bấm chỗ nào trong ô cũng mở.
export default function Stat({
  label,
  icon: Icon,
  tone,
  value,
  extra,
  link,
  children,
}: {
  label: string
  icon: LucideIcon
  tone: StatTone
  value: string
  extra?: ReactNode
  link?: { label: string; onOpen?: () => void }
  children: ReactNode
}) {
  const linked = link?.onOpen !== undefined
  return (
    <div className={linked ? 'stat stat-link' : 'stat'}>
      <div className="stat-head">
        <p className="stat-label">
          {link?.onOpen ? (
            <button type="button" className="stat-open" aria-label={link.label} title={link.label} onClick={link.onOpen}>
              {label}
            </button>
          ) : (
            label
          )}
        </p>
        <span className={`stat-icon stat-icon-${tone}`}>
          <Icon aria-hidden="true" />
        </span>
      </div>
      <div className="stat-main">
        <p className="stat-value">{value}</p>
      </div>
      {/* Luôn có (kể cả rỗng) để ô đủ 4 phần, thẳng hàng với các ô bên cạnh — xem .stat trong index.css */}
      <div className="stat-extra">{extra}</div>
      <div className="stat-foot">{children}</div>
    </div>
  )
}
