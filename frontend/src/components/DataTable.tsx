// Bảng dữ liệu dùng chung, dựng trên TanStack Table (bản 9): lo phần sắp xếp theo cột,
// còn markup vẫn là bảng của design system (.table-wrap / .table-responsive, data-label cho dạng thẻ trên điện thoại).
import { useTable, type RowData } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { dataTableFeatures, type DataColumn } from '../lib/dataTable'
import { clickableRow } from '../lib/rowClick'

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

interface DataTableProps<T extends RowData> {
  data: T[]
  columns: DataColumn<T>[]
  getRowId: (row: T) => string
  /**
   * Bấm dòng (hoặc Enter / Space khi dòng có focus) để sửa — thường là mở `<EditDrawer>`.
   * Bấm vào nút / link bên trong dòng thì không gọi. `label` là tên đọc của dòng, vd "Sửa phòng P101".
   */
  rowClick?: { open: (row: T) => void; label: (row: T) => string }
}

function DataTable<T extends RowData>({ data, columns, getRowId, rowClick }: DataTableProps<T>) {
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId: (row) => getRowId(row),
    sortDescFirst: false, // bấm tiêu đề lần đầu: tăng dần (kể cả cột số)
  })

  return (
    <div className="table-wrap">
      <table className="table-responsive">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted()
                const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
                return (
                  <th
                    key={header.id}
                    aria-sort={sorted ? ARIA_SORT[sorted] : undefined}
                    className={header.column.columnDef.meta?.className}
                  >
                    {header.column.getCanSort() ? (
                      <button type="button" className="sort-button" onClick={header.column.getToggleSortingHandler()}>
                        <table.FlexRender header={header} />
                        <SortIcon aria-hidden="true" className="size-4" />
                      </button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              {...(rowClick &&
                clickableRow<HTMLTableRowElement>(
                  () => rowClick.open(row.original),
                  rowClick.label(row.original),
                ))}
            >
              {row.getAllCells().map((cell) => {
                const header = cell.column.columnDef.header
                return (
                  <td
                    key={cell.id}
                    data-label={typeof header === 'string' ? header : ''}
                    className={cell.column.columnDef.meta?.className}
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default DataTable
