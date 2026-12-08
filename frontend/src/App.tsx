import { Menu, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import { applyTheme, getInitialTheme, type Theme } from './lib/theme'
import type { Period } from './api/types'
import { pageLabel, type PageKey } from './navigation'
import ContractsPage from './pages/ContractsPage'
import DashboardPage from './pages/DashboardPage'
import ExpensesPage from './pages/ExpensesPage'
import InvoicesPage from './pages/InvoicesPage'
import ReadingsPage from './pages/ReadingsPage'
import RoomDetailPage from './pages/RoomDetailPage'
import RoomsPage from './pages/RoomsPage'
import SettingsPage from './pages/SettingsPage'
import TenantsPage from './pages/TenantsPage'

function App() {
  const [page, setPage] = useState<PageKey>('dashboard')
  // Trang Chi tiết phòng thay chỗ trang hiện tại; "Quay lại" về đúng trang đó (page không đổi).
  // Trang gọi được dựng lại khi quay về để tải dữ liệu mới (vừa thu tiền, lưu chỉ số… ở trang phòng);
  // callerPeriod giữ tháng nó đang xem để dựng lại đúng tháng đó.
  const [roomDetail, setRoomDetail] = useState<{ roomId: number; period?: Period } | null>(null)
  const [callerPeriod, setCallerPeriod] = useState<Period | undefined>(undefined)
  // Ngăn kéo menu chỉ dùng dưới 1024px; từ 1024px sidebar luôn hiện (CSS lo phần đó)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  function closeDrawer({ returnFocus }: { returnFocus: boolean }) {
    setDrawerOpen(false)
    if (returnFocus) menuButtonRef.current?.focus()
  }

  function navigate(key: PageKey) {
    setPage(key)
    setRoomDetail(null)
    setCallerPeriod(undefined)
    setDrawerOpen(false)
  }

  function openRoom(roomId: number, period?: Period) {
    setRoomDetail({ roomId, period })
    setCallerPeriod(period)
  }

  // Mở ngăn kéo: đưa focus vào trong; Escape: đóng và trả focus về nút ☰
  useEffect(() => {
    if (!drawerOpen) return
    closeButtonRef.current?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDrawerOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  return (
    <>
      <header className="no-print sticky top-0 z-20 flex items-center gap-2 border-b border-glass-border bg-glass px-2 py-2 backdrop-blur-xl lg:hidden">
        <button
          ref={menuButtonRef}
          type="button"
          aria-label="Mở menu"
          aria-expanded={drawerOpen}
          aria-controls="app-sidebar"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl hover:bg-glass-strong"
        >
          <Menu aria-hidden="true" className="size-6" />
        </button>
        {/* span, không phải heading: trang bên dưới đã có <h1> cùng tên */}
        <span className="font-semibold">{roomDetail ? 'Chi tiết phòng' : pageLabel(page)}</span>
      </header>

      {drawerOpen && (
        <div
          aria-hidden="true"
          onClick={() => closeDrawer({ returnFocus: false })}
          className="no-print fixed inset-0 z-30 bg-ink/30 lg:hidden"
        />
      )}

      <aside
        id="app-sidebar"
        className={`no-print fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] p-3 transition-[translate,visibility] duration-200 ease-out motion-reduce:transition-none lg:visible lg:translate-x-0 lg:p-4 ${
          drawerOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="h-full rounded-3xl border border-glass-border bg-glass shadow-glass backdrop-blur-xl">
          <Sidebar
            current={roomDetail ? 'rooms' : page}
            onNavigate={navigate}
            onClose={() => closeDrawer({ returnFocus: true })}
            closeButtonRef={closeButtonRef}
            footer={
              // Tên nút luôn là "Giao diện tối"; aria-pressed cho biết đang bật hay tắt
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left font-medium text-ink transition-colors hover:bg-glass-strong"
              >
                {theme === 'dark' ? (
                  <Sun aria-hidden="true" className="size-5 flex-none" />
                ) : (
                  <Moon aria-hidden="true" className="size-5 flex-none" />
                )}
                Giao diện tối
              </button>
            }
          />
        </div>
      </aside>

      <div className="lg:pl-72">
        <main className="p-4 sm:p-6 lg:px-8 lg:py-6">
          {roomDetail ? (
            <RoomDetailPage
              key={roomDetail.roomId}
              roomId={roomDetail.roomId}
              initialPeriod={roomDetail.period}
              onBack={() => setRoomDetail(null)}
              onOpenSettings={() => navigate('settings')}
            />
          ) : (
            <>
              {page === 'dashboard' && <DashboardPage initialPeriod={callerPeriod} onOpenRoom={openRoom} />}
              {page === 'rooms' && <RoomsPage onOpenRoom={openRoom} />}
              {page === 'tenants' && <TenantsPage />}
              {page === 'contracts' && <ContractsPage onOpenRoom={openRoom} />}
              {page === 'readings' && <ReadingsPage initialPeriod={callerPeriod} onOpenRoom={openRoom} />}
              {page === 'invoices' && <InvoicesPage initialPeriod={callerPeriod} onOpenRoom={openRoom} />}
              {page === 'expenses' && <ExpensesPage initialPeriod={callerPeriod} />}
              {page === 'settings' && <SettingsPage />}
            </>
          )}
        </main>
      </div>
    </>
  )
}

export default App
