import { Download } from 'lucide-react'

// Nút "Xuất CSV" (nút phụ) ở đầu các trang danh sách. Danh sách rỗng thì khoá, title giải thích vì sao;
// busy: đang tải thêm dữ liệu để xuất (vd chi tiết hoá đơn).
export default function ExportCsvButton({
  onClick,
  empty,
  emptyTitle,
  busy = false,
}: {
  onClick: () => void
  empty: boolean
  emptyTitle: string
  busy?: boolean
}) {
  const title = empty ? emptyTitle : busy ? 'Đang xuất…' : undefined
  return (
    <button type="button" className="btn btn-secondary" disabled={empty || busy} title={title} onClick={onClick}>
      <Download size={18} aria-hidden="true" />
      Xuất CSV
    </button>
  )
}
