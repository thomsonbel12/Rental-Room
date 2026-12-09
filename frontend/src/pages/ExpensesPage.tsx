import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { createExpense, deleteExpense, listExpenses } from '../api/expenses'
import type { ExpenseCategory, ExpenseResponse, Period } from '../api/types'
import FormDialog from '../components/FormDialog'
import IconButton from '../components/IconButton'
import MoneyInput from '../components/MoneyInput'
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS } from '../lib/expenses'
import { formatDate, formatPeriod, formatVnd, isValidPeriod, todayIso } from '../lib/format'
import MonthInput from '../components/MonthInput'
import DateInput from '../components/DateInput'
import { savedButReloadFailed } from '../lib/messages'
import { listInvoices } from '../api/invoices'
import ExportCsvButton from '../components/ExportCsvButton'
import { downloadCsv } from '../lib/csv'
import { expensesCsv } from '../lib/exports'

// Ngày đầu và cuối của tháng 'YYYY-MM' (ô ngày chỉ cho chọn trong tháng đang xem)
function monthRange(period: Period): { first: string; last: string } {
  const [year, month] = period.split('-').map(Number)
  const lastDay = new Date(year, month, 0).getDate()
  return { first: `${period}-01`, last: `${period}-${String(lastDay).padStart(2, '0')}` }
}

// Ngày gợi ý khi ghi khoản chi: hôm nay nếu thuộc tháng đang xem, không thì ngày đầu tháng
function defaultDate(period: Period): string {
  const today = todayIso()
  return today.startsWith(period) ? today : monthRange(period).first
}

// Thu chi: ghi các khoản chủ trọ phải chi trong tháng; Tổng quan lấy tổng chi để tính lãi / lỗ.
function ExpensesPage({ initialPeriod }: { initialPeriod?: Period }) {
  const [period, setPeriod] = useState<Period>(initialPeriod ?? todayIso().slice(0, 7))
  const [expenses, setExpenses] = useState<ExpenseResponse[] | null>(null)
  const [error, setError] = useState('')
  // Hộp thoại Ghi khoản chi đang mở
  const [creating, setCreating] = useState(false)
  const [date, setDate] = useState(() => defaultDate(period))
  const [category, setCategory] = useState<ExpenseCategory>('REPAIR')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    // Đổi tháng nhanh: bỏ kết quả của tháng cũ
    let ignore = false
    listExpenses(period)
      .then((list) => {
        if (!ignore) setExpenses(list)
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [period])

  function handlePeriodChange(value: string) {
    if (!isValidPeriod(value)) return
    setExpenses(null)
    setError('')
    setPeriod(value)
  }

  async function reload() {
    setExpenses(await listExpenses(period))
  }

  // Mỗi lần mở là một form trống, ngày gợi ý theo tháng đang xem
  function openCreate() {
    setDate(defaultDate(period))
    setCategory('REPAIR')
    setDescription('')
    setAmount('')
    setCreating(true)
  }

  // Lỗi khi ghi: FormDialog bắt và hiện trong hộp (hộp vẫn mở).
  // Ghi xong: tải lại danh sách (lỗi tải lại hiện ở trang) rồi đóng hộp.
  async function handleCreate() {
    await createExpense({ date, category, description: description.trim(), amount: Number(amount) })
    try {
      await reload()
      setError('')
    } catch (e) {
      setError(savedButReloadFailed(e))
    }
    setCreating(false)
  }

  async function handleDelete(expense: ExpenseResponse) {
    if (!window.confirm(`Xoá khoản chi "${expense.description}"?`)) return
    try {
      await deleteExpense(expense.id)
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  // Khối tổng cuối file cần tiền đã thu của tháng: tải hoá đơn lúc bấm (trang không hiện hoá đơn).
  // Tháng không có khoản chi vẫn xuất được nếu có tiền thu; không có cả hai thì báo, không tải file rỗng.
  async function handleExport() {
    if (!expenses) return
    setExporting(true)
    try {
      const invoices = await listInvoices(period)
      if (expenses.length === 0 && !invoices.some((i) => i.status === 'PAID')) {
        setError(`Tháng ${formatPeriod(period)} chưa có khoản chi hay tiền đã thu để xuất.`)
        return
      }
      downloadCsv(`thu-chi-${period}.csv`, expensesCsv(expenses, invoices))
      setError('')
    } catch (e) {
      setError(`Không xuất được file: ${(e as Error).message}`)
    } finally {
      setExporting(false)
    }
  }

  const { first, last } = monthRange(period)
  const total = (expenses ?? []).reduce((sum, e) => sum + e.amount, 0)

  return (
    <section>
      <div className="page-header page-header-month">
        <h1>Thu chi</h1>
        <div className="page-header-tools">
          <label className="field w-48">
            Tháng
            <MonthInput value={period} onChange={handlePeriodChange} />
          </label>
          {/* Hai nút luôn đi cùng một hàng (điện thoại: hàng dưới ô Tháng) */}
          <div className="flex flex-wrap gap-2">
            <ExportCsvButton
              onClick={() => void handleExport()}
              empty={expenses === null}
              emptyTitle="Đang tải khoản chi…"
              busy={exporting}
            />
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={18} aria-hidden="true" />
              Ghi khoản chi
            </button>
          </div>
        </div>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {creating && (
        <FormDialog
          title="Ghi khoản chi"
          submitLabel="Ghi khoản chi"
          dirty={description !== '' || amount !== '' || category !== 'REPAIR' || date !== defaultDate(period)}
          onClose={() => setCreating(false)}
          onSubmit={handleCreate}
        >
          <label className="field">
            Ngày chi
            <DateInput min={first} max={last} value={date} onChange={setDate} required />
          </label>
          <label className="field">
            Loại chi
            <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {EXPENSE_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Nội dung
            <input value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} required />
          </label>
          <label className="field">
            Số tiền
            <MoneyInput value={amount} onChange={setAmount} required />
          </label>
        </FormDialog>
      )}

      {expenses === null ? (
        !error && <p>Đang tải...</p>
      ) : expenses.length === 0 ? (
        <p className="empty-state">Chưa ghi khoản chi nào trong tháng {formatPeriod(period)}.</p>
      ) : (
        <div className="table-wrap">
          <table className="table-responsive" aria-label={`Khoản chi tháng ${formatPeriod(period)}`}>
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Loại</th>
                <th>Nội dung</th>
                <th className="num">Số tiền</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id}>
                  <td data-label="Ngày" className="nowrap">{formatDate(expense.date)}</td>
                  <td data-label="Loại">{EXPENSE_CATEGORY_LABELS[expense.category]}</td>
                  <td data-label="Nội dung">{expense.description}</td>
                  <td data-label="Số tiền" className="num">
                    {formatVnd(expense.amount)}
                  </td>
                  <td data-label="" className="actions">
                    <IconButton label={`Xoá ${expense.description}`} danger onClick={() => void handleDelete(expense)}>
                      <Trash2 size={18} aria-hidden="true" />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} data-label="" className="font-semibold">
                  Tổng chi
                </td>
                <td data-label="Số tiền" className="num font-semibold" data-testid="expense-total">
                  {formatVnd(total)}
                </td>
                <td data-label=""></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  )
}

export default ExpensesPage
