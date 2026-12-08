// Cấu hình TanStack Table (bản 9) dùng chung cho component DataTable và các trang khai báo cột.
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  type CellData,
  type ColumnDef,
  type RowData,
  type TableFeatures,
} from '@tanstack/react-table'

// Bản 9 chỉ bật những tính năng được khai báo: ở đây chỉ cần sắp xếp theo cột
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
})

type Features = typeof dataTableFeatures

// meta.className: class của ô (vd 'num' cho số tiền, 'actions' cho cột nút)
declare module '@tanstack/react-table' {
  interface ColumnMeta<in out TFeatures extends TableFeatures, in out TData extends RowData, TValue extends CellData = CellData> {
    className?: string
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- mỗi cột có kiểu giá trị riêng
export type DataColumn<T extends RowData> = ColumnDef<Features, T, any>

/** Trình tạo cột có kiểu cho một loại dòng, vd `columnsFor<RoomResponse>().accessor('code', {...})`. */
export function columnsFor<T extends RowData>() {
  return createColumnHelper<Features, T>()
}
