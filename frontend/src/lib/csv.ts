// Xuất danh sách ra file CSV mở được bằng Excel / Google Sheets.
import { formatDate } from './format'

export type CsvCell = string | number | null | undefined

export interface CsvColumn<T> {
  header: string
  value: (row: T) => CsvCell
}

// BOM UTF-8: không có thì Excel trên Windows đọc file theo bảng mã cũ và vỡ chữ tiếng Việt
const BOM = '﻿'
// Excel / Sheets coi ô bắt đầu bằng các ký tự này là công thức (CSV injection) — kể cả sau tab / xuống dòng
const FORMULA_START = /^[=+\-@\t\r]/
const NEEDS_QUOTES = /[",\r\n]|^\s|\s$/

// Số (tiền VND, chỉ số) giữ nguyên dạng số nguyên — số âm (lỗ) vẫn là số, không bị coi là công thức.
// Chữ: chặn công thức bằng dấu ' ở đầu, rồi bọc "..." khi cần (dấu " bên trong nhân đôi).
function cell(value: CsvCell): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return String(value)
  const text = FORMULA_START.test(value) ? `'${value}` : value
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function line(cells: CsvCell[]): string {
  return cells.map(cell).join(',')
}

/** Nội dung file CSV: BOM, dòng tiêu đề, mỗi phần tử một dòng; xuống dòng kiểu Windows (\r\n) cho Excel. */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const lines = [line(columns.map((c) => c.header)), ...rows.map((row) => line(columns.map((c) => c.value(row))))]
  return BOM + lines.join('\r\n')
}

/** Ngày trong file CSV: 'YYYY-MM-DD' (hoặc ngày-giờ 'YYYY-MM-DDTHH:mm') → 'dd/MM/yyyy'; null → ô trống. */
export function csvDate(iso: string | null): string {
  return iso === null ? '' : formatDate(iso.slice(0, 10))
}

/** Tải file về máy: link <a download> tạm trỏ tới Blob, bấm rồi gỡ ngay và thu hồi URL. */
export function downloadCsv(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.hidden = true
  document.body.append(link)
  link.click()
  link.remove()
  // Thu hồi ở lượt sau: vài trình duyệt huỷ tải nếu URL bị thu hồi ngay trong lúc bấm
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
