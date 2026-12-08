import { useState } from 'react'
import ContractsPage from './pages/ContractsPage'
import InvoicesPage from './pages/InvoicesPage'
import ReadingsPage from './pages/ReadingsPage'
import RoomsPage from './pages/RoomsPage'
import SettingsPage from './pages/SettingsPage'
import TenantsPage from './pages/TenantsPage'

const pages = [
  { key: 'rooms', label: 'Phòng' },
  { key: 'tenants', label: 'Người thuê' },
  { key: 'contracts', label: 'Hợp đồng' },
  { key: 'readings', label: 'Chỉ số điện nước' },
  { key: 'invoices', label: 'Hoá đơn' },
  { key: 'settings', label: 'Cài đặt' },
]

function App() {
  const [page, setPage] = useState(pages[0].key)

  return (
    <>
      {/* Khung tạm (Task 1); Task 2 thay bằng sidebar */}
      <header className="no-print flex flex-wrap items-center gap-3 border-b border-line bg-glass px-4 py-3 backdrop-blur-xl">
        <span className="text-lg font-bold">Quản lý phòng trọ</span>
        <nav aria-label="Điều hướng chính" className="flex gap-2 overflow-x-auto p-1">
          {pages.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-current={p.key === page ? 'page' : undefined}
              onClick={() => setPage(p.key)}
              className="btn btn-secondary flex-none aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
            >
              {p.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-280 p-4 sm:p-6">
        {page === 'rooms' && <RoomsPage />}
        {page === 'tenants' && <TenantsPage />}
        {page === 'contracts' && <ContractsPage />}
        {page === 'readings' && <ReadingsPage />}
        {page === 'invoices' && <InvoicesPage />}
        {page === 'settings' && <SettingsPage />}
      </main>
    </>
  )
}

export default App
