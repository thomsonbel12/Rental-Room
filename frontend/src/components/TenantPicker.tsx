import { useId, useState } from 'react'
import type { TenantResponse } from '../api/types'

// Chọn người thuê từ danh sách có ô tìm kiếm (theo tên hoặc số điện thoại).
// multiple: ô tick, chọn nhiều; ngược lại: nút radio, chọn một (selected chỉ có tối đa 1 id).
// excludeIds: người không được chọn (vd đang ở hợp đồng khác, người đứng tên) — ẩn hẳn khỏi danh sách.
export default function TenantPicker({
  tenants,
  excludeIds,
  selected,
  onChange,
  multiple,
}: {
  tenants: TenantResponse[]
  excludeIds: Set<number>
  selected: number[]
  onChange: (ids: number[]) => void
  multiple: boolean
}) {
  const [query, setQuery] = useState('')
  const radioName = useId()

  const needle = query.trim().toLocaleLowerCase('vi')
  const visible = tenants.filter(
    (t) =>
      !excludeIds.has(t.id) &&
      (t.fullName.toLocaleLowerCase('vi').includes(needle) || t.phone.includes(needle)),
  )

  function toggle(id: number, checked: boolean) {
    if (!multiple) onChange([id])
    else onChange(checked ? [...selected, id] : selected.filter((x) => x !== id))
  }

  return (
    <div className="tenant-picker">
      <label className="field">
        Tìm theo tên hoặc số điện thoại
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {visible.length === 0 ? (
        <p className="mb-0 text-ink-muted">Không có người thuê nào phù hợp</p>
      ) : (
        <ul className="tenant-picker-list">
          {visible.map((t) => (
            <li key={t.id}>
              <label className="checkbox">
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={multiple ? undefined : radioName}
                  checked={selected.includes(t.id)}
                  onChange={(e) => toggle(t.id, e.target.checked)}
                />
                {`${t.fullName} — ${t.phone}`}
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
