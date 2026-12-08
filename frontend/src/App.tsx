import { useState } from 'react'
import ContractsPage from './pages/ContractsPage'
import ReadingsPage from './pages/ReadingsPage'
import RoomsPage from './pages/RoomsPage'
import TenantsPage from './pages/TenantsPage'

// Các trang chưa làm: Task 11-13 sẽ thay Placeholder bằng trang thật
function Placeholder({ title }: { title: string }) {
  return (
    <section>
      <div className="page-header">
        <h1>{title}</h1>
      </div>
      <p>Đang xây dựng</p>
    </section>
  )
}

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
  const current = pages.find((p) => p.key === page) ?? pages[0]

  return (
    <>
      <header className="app-header">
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
        {!['rooms', 'tenants', 'contracts', 'readings'].includes(page) && (
          <Placeholder title={current.label} />
        )}
      </main>
    </>
  )
}

export default App
