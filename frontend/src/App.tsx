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
      <header className="app-header no-print">
        <span className="app-title">Quản lý phòng trọ</span>
        <nav aria-label="Điều hướng chính">
          {pages.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-current={p.key === page ? 'page' : undefined}
              onClick={() => setPage(p.key)}
            >
              {p.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="app-main">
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
