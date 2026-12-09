import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import Sidebar from './Sidebar'

function Harness() {
  const [collapsed, setCollapsed] = useState(false)
  const [closedGroups, setClosedGroups] = useState<string[]>([])
  return (
    <Sidebar
      current="dashboard"
      onNavigate={() => {}}
      onClose={() => {}}
      collapsed={collapsed}
      onToggleCollapsed={() => setCollapsed(!collapsed)}
      closedGroups={closedGroups}
      onToggleGroup={(label) =>
        setClosedGroups(closedGroups.includes(label) ? closedGroups.filter((g) => g !== label) : [...closedGroups, label])
      }
    />
  )
}

const animating = (container: HTMLElement) => container.querySelector('.rail-animate') !== null

describe('Sidebar', () => {
  // Chữ chỉ hiện dần khi người dùng mở rộng menu / mở nhóm — lần tải trang đầu chữ hiện ngay
  it('does not animate labels on first render, only after the user toggles', async () => {
    const { container } = render(<Harness />)
    expect(animating(container)).toBe(false)

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Thu gọn menu' }))
    await user.click(screen.getByRole('button', { name: 'Mở rộng menu' }))
    expect(animating(container)).toBe(true)
  })

  it('animates labels after a group is opened', async () => {
    const { container } = render(<Harness />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Quản lý' }))
    expect(animating(container)).toBe(true)
  })

  // Chữ dài bị cắt có dấu … và title để vẫn đọc được khi rê chuột
  it('gives expanded labels the full text as title', () => {
    render(<Harness />)
    expect(screen.getByText('Chỉ số điện nước')).toHaveAttribute('title', 'Chỉ số điện nước')
  })
})
