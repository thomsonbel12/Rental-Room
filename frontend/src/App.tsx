import { Menu, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import GlobalSearch from './components/GlobalSearch'
import RailTip from './components/RailTip'
import ReminderCenter from './components/ReminderCenter'
import Sidebar from './components/Sidebar'
import TenantProfileDrawer from './components/TenantProfileDrawer'
import {
  railButton,
  railLabel,
  readSidebarPrefs,
  saveSidebarPrefs,
  toggleGroup,
  type SidebarPrefs,
} from './lib/sidebarPrefs'
import { applyTheme, getInitialTheme, type Theme } from './lib/theme'
import type { Period } from './api/types'
import { OpenProfileContext, pageLabel, type PageKey } from './navigation'
import ContractsPage from './pages/ContractsPage'
import DashboardPage from './pages/DashboardPage'
import ExpensesPage from './pages/ExpensesPage'
import InvoicesPage from './pages/InvoicesPage'
import MaintenancePage from './pages/MaintenancePage'
import ReportsPage from './pages/ReportsPage'
import ReadingsPage from './pages/ReadingsPage'
import ResidentsPage from './pages/ResidentsPage'
import RoomDetailPage from './pages/RoomDetailPage'
import RoomsPage from './pages/RoomsPage'
import SettingsPage from './pages/SettingsPage'
import TenantsPage from './pages/TenantsPage'
import VehiclesPage from './pages/VehiclesPage'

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
  // Sidebar trên máy tính: thu gọn thành dải icon / mở rộng, và các nhóm menu đang đóng (nhớ trong localStorage)
  const [sidebarPrefs, setSidebarPrefs] = useState<SidebarPrefs>(readSidebarPrefs)
  const collapsed = sidebarPrefs.collapsed

  function updateSidebarPrefs(next: SidebarPrefs) {
    setSidebarPrefs(next)
    saveSidebarPrefs(next)
  }
  // Hồ sơ người thuê đang mở (khung trượt chỉ xem, nổi trên trang hiện tại); mọi trang mở qua OpenProfileContext
  const [profileId, setProfileId] = useState<number | null>(null)
  // Phiếu sửa chữa chọn từ ô tìm kiếm chung; `seq` tăng mỗi lần chọn để trang Sửa chữa dựng lại (kể cả khi đang mở)
  const [maintenanceOpen, setMaintenanceOpen] = useState<{ id: number; seq: number } | null>(null)
  const maintenanceSeq = useRef(0)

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
    setMaintenanceOpen(null)
  }

  // Chọn phiếu sửa chữa ở ô tìm kiếm chung: mở trang Sửa chữa với ngăn sửa của phiếu đó
  function openMaintenance(id: number) {
    navigate('maintenance')
    setProfileId(null)
    maintenanceSeq.current += 1
    setMaintenanceOpen({ id, seq: maintenanceSeq.current })
  }

  // "Xem khoản chi" ở trang Sửa chữa: mở Thu chi đúng tháng của khoản chi
  function openExpenses(period: Period) {
    navigate('expenses')
    setCallerPeriod(period)
  }

  function openRoom(roomId: number, period?: Period) {
    setRoomDetail({ roomId, period })
    setCallerPeriod(period)
  }

  // Mở phòng từ ô tìm kiếm chung / hồ sơ: không biết tháng trang đang xem, nên giữ nguyên callerPeriod
  // ("Quay lại" vẫn về đúng tháng của trang đã mở phòng trước đó)
  function openRoomKeepingCaller(roomId: number) {
    setRoomDetail({ roomId })
  }

  // Từ chuông nhắc việc: đóng hồ sơ (nếu đang mở) rồi mở phòng, đúng tháng của việc (vd hoá đơn quá hạn);
  // callerPeriod giữ nguyên như khi mở từ ô tìm kiếm
  function openRoomFromReminder(roomId: number, period?: Period) {
    setProfileId(null)
    setRoomDetail({ roomId, period })
  }

  // Từ hồ sơ mở Chi tiết phòng: đóng hồ sơ trước
  function openRoomFromProfile(roomId: number) {
    setProfileId(null)
    openRoomKeepingCaller(roomId)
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
    <OpenProfileContext.Provider value={setProfileId}>
      {/* Thanh trên: điện thoại / máy tính bảng là thanh kính dính đầu trang (☰, tên trang, ô tìm);
          từ 1024px chỉ còn ô tìm, nằm trong suốt phía trên nội dung, canh phải, không dính
          (relative + z-20 để danh sách gợi ý nổi trên các thẻ kính — backdrop-filter tạo lớp chồng riêng).
          Từ 1024px bỏ hẳn backdrop-filter (cả saturate), không thì dải thanh trên đậm màu hơn nền xung quanh */}
      {/* lg:ml-* theo bề rộng sidebar (mở rộng w-64 / dải icon 4.75rem) */}
      <header className={`no-print sticky top-0 z-20 glass-panel flex items-center gap-2 border-b px-2 py-2 transition-[margin] duration-200 ease-out motion-reduce:transition-none lg:relative ${collapsed ? 'lg:ml-[4.75rem]' : 'lg:ml-64'} lg:justify-end lg:border-0 lg:bg-transparent lg:px-6 lg:pt-4 lg:pb-0 lg:shadow-none lg:backdrop-filter-none`}>
        <button
          ref={menuButtonRef}
          type="button"
          aria-label="Mở menu"
          aria-expanded={drawerOpen}
          aria-controls="app-sidebar"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-control hover:bg-line lg:hidden"
        >
          <Menu aria-hidden="true" className="size-6" />
        </button>
        {/* span, không phải heading: trang bên dưới đã có <h1> cùng tên */}
        {/* Dưới 640px nhường chỗ cho ô tìm (trang bên dưới đã có tiêu đề) */}
        <span className="hidden font-semibold whitespace-nowrap sm:inline lg:hidden">
          {roomDetail ? 'Chi tiết phòng' : pageLabel(page)}
        </span>
        <GlobalSearch
          onOpenRoom={openRoomKeepingCaller}
          onOpenProfile={setProfileId}
          onOpenMaintenance={openMaintenance}
          shortcutEnabled={!drawerOpen}
        />
        <ReminderCenter
          onOpenRoom={openRoomFromReminder}
          onOpenProfile={setProfileId}
          onOpenMaintenance={openMaintenance}
          // Đổi khi đi trang / mở, rời Chi tiết phòng / mở, đóng hồ sơ: sau đa số thao tác (thu tiền, lưu chỉ số, kết thúc hợp đồng…)
          // người dùng rời chỗ đó, nên chuông tải lại để badge không cũ
          refreshKey={`${page}|${roomDetail?.roomId ?? ''}|${roomDetail?.period ?? ''}|${profileId ?? ''}|${maintenanceOpen?.seq ?? ''}`}
        />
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
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 max-w-[85vw] p-3 transition-[translate,visibility,width] duration-200 ease-out motion-reduce:transition-none lg:visible lg:translate-x-0 lg:px-2 lg:py-4 ${
          collapsed ? 'lg:w-[4.75rem]' : ''
        } ${drawerOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}
      >
        <div className="glass-panel h-full rounded-card border">
          <Sidebar
            current={roomDetail ? 'rooms' : page}
            onNavigate={navigate}
            onClose={() => closeDrawer({ returnFocus: true })}
            closeButtonRef={closeButtonRef}
            collapsed={collapsed}
            onToggleCollapsed={() => updateSidebarPrefs({ ...sidebarPrefs, collapsed: !collapsed })}
            closedGroups={sidebarPrefs.closedGroups}
            onToggleGroup={(label) => updateSidebarPrefs(toggleGroup(sidebarPrefs, label))}
            footer={
              // Tên nút luôn là "Giao diện tối"; aria-pressed cho biết đang bật hay tắt. Dải icon: chỉ icon + RailTip
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className={`relative flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-control px-2.5 text-left text-sm font-medium pointer-fine:min-h-9 text-ink transition-colors hover:bg-line ${railButton(collapsed)}`}
              >
                {theme === 'dark' ? (
                  <Sun aria-hidden="true" className="size-5 flex-none" />
                ) : (
                  <Moon aria-hidden="true" className="size-5 flex-none" />
                )}
                <span className={railLabel(collapsed)}>Giao diện tối</span>
                <RailTip show={collapsed} label="Giao diện tối" />
              </button>
            }
          />
        </div>
      </aside>

      <div
        className={`app-main transition-[padding] duration-200 ease-out motion-reduce:transition-none ${collapsed ? 'lg:pl-[4.75rem]' : 'lg:pl-64'}`}
      >
        <main className="p-3 sm:p-5 lg:px-6 lg:pt-3 lg:pb-5">
          {roomDetail ? (
            <RoomDetailPage
              key={roomDetail.roomId}
              roomId={roomDetail.roomId}
              initialPeriod={roomDetail.period}
              onBack={() => setRoomDetail(null)}
              onOpenSettings={() => navigate('settings')}
              onOpenMaintenance={() => navigate('maintenance')}
            />
          ) : (
            <>
              {page === 'dashboard' && (
                <DashboardPage initialPeriod={callerPeriod} onOpenRoom={openRoom} onNavigate={navigate} />
              )}
              {page === 'rooms' && <RoomsPage onOpenRoom={openRoom} />}
              {page === 'tenants' && <TenantsPage />}
              {page === 'residents' && <ResidentsPage onOpenRoom={openRoom} />}
              {page === 'vehicles' && <VehiclesPage onOpenRoom={openRoom} />}
              {page === 'contracts' && <ContractsPage onOpenRoom={openRoom} />}
              {page === 'readings' && <ReadingsPage initialPeriod={callerPeriod} onOpenRoom={openRoom} />}
              {page === 'invoices' && <InvoicesPage initialPeriod={callerPeriod} onOpenRoom={openRoom} />}
              {page === 'expenses' && <ExpensesPage initialPeriod={callerPeriod} />}
              {page === 'maintenance' && (
                <MaintenancePage
                  key={maintenanceOpen?.seq ?? 0}
                  initialOpenId={maintenanceOpen?.id}
                  onOpenRoom={openRoom}
                  onOpenExpenses={openExpenses}
                />
              )}
              {page === 'reports' && <ReportsPage onOpenRoom={openRoom} />}
              {page === 'settings' && <SettingsPage />}
            </>
          )}
        </main>
      </div>

      {profileId !== null && (
        <TenantProfileDrawer
          key={profileId}
          tenantId={profileId}
          onClose={() => setProfileId(null)}
          onOpenRoom={openRoomFromProfile}
        />
      )}
    </OpenProfileContext.Provider>
  )
}

export default App
