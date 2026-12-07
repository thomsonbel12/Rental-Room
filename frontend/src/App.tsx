import { useState } from 'react'
import ContractsPage from './pages/ContractsPage'
import RoomsPage from './pages/RoomsPage'
import TenantsPage from './pages/TenantsPage'

// Các trang chưa làm: Task 11-13 sẽ thay Placeholder bằng trang thật
function Placeholder({ title }: { title: string }) {
  return (
    <section>
      <h1>{title}</h1>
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
      <nav>
        {pages.map((p) => (
          <button
            key={p.key}
            type="button"
            className={p.key === page ? 'active' : ''}
            onClick={() => setPage(p.key)}
          >
            {p.label}
          </button>
        ))}
      </nav>
      <main>
        {page === 'rooms' && <RoomsPage />}
        {page === 'tenants' && <TenantsPage />}
        {page === 'contracts' && <ContractsPage />}
        {!['rooms', 'tenants', 'contracts'].includes(page) && (
          <Placeholder title={current.label} />
        )}
      </main>
    </>
  )
}

export default App
