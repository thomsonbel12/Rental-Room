import { useCallback, useEffect, useState } from 'react'
import { deleteInvoice, generateInvoices, getInvoice, listInvoices, payInvoice } from '../api/invoices'
import type { InvoiceSummary, Period, SkippedRoom } from '../api/types'
import { formatPeriod, formatVnd, isValidPeriod, previousPeriod } from '../lib/format'
import RoomLink from '../components/RoomLink'
import type { OpenRoom } from '../navigation'
import InvoiceDetail from './InvoiceDetail'
import MonthInput from '../components/MonthInput'
import ExportCsvButton from '../components/ExportCsvButton'
import { downloadCsv } from '../lib/csv'
import { invoicesCsv } from '../lib/exports'

interface GenerateResult {
  createdCount: number
  skipped: SkippedRoom[]
}

// initialPeriod: tháng mở sẵn (khi quay về từ trang Chi tiết phòng); bỏ trống = tháng trước
function InvoicesPage({ initialPeriod, onOpenRoom }: { initialPeriod?: Period; onOpenRoom?: OpenRoom }) {
  const [period, setPeriod] = useState<Period>(initialPeriod ?? previousPeriod())
  const [invoices, setInvoices] = useState<InvoiceSummary[] | null>(null)
  const [error, setError] = useState('')
  const [result, setResult] = useState<GenerateResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [exporting, setExporting] = useState(false)
  // Tăng số này để tải lại danh sách (sau khi lập / thu / xoá / quay lại từ chi tiết)
  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey((k) => k + 1), [])

  useEffect(() => {
    // ignore: bỏ kết quả của tháng cũ nếu người dùng đã đổi sang tháng khác
    let ignore = false
    listInvoices(period)
      .then((loaded) => {
        if (ignore) return
        setInvoices(loaded)
        setError('')
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [period, reloadKey])

  function handlePeriodChange(value: string) {
    if (!isValidPeriod(value)) return
    setInvoices(null)
    setResult(null)
    setError('')
    setPeriod(value)
  }

  async function handleGenerate() {
    setBusy(true)
    try {
      const response = await generateInvoices(period)
      setResult({ createdCount: response.created.length, skipped: response.skipped })
      setError('')
      reload()
    } catch (e) {
      setResult(null)
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function handlePay(invoice: InvoiceSummary) {
    const message = `Xác nhận đã thu ${formatVnd(invoice.total)} của phòng ${invoice.roomCode} tháng ${formatPeriod(period)}?`
    if (!window.confirm(message)) return
    setBusy(true)
    try {
      await payInvoice(invoice.id)
      setError('')
      reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(invoice: InvoiceSummary) {
    if (!window.confirm(`Xoá hoá đơn phòng ${invoice.roomCode} tháng ${formatPeriod(period)}?`)) {
      return
    }
    setBusy(true)
    try {
      await deleteInvoice(invoice.id)
      setError('')
      reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Bảng chỉ có tổng tiền: tải chi tiết từng hoá đơn (song song) để tách điện / nước / phí rồi mới tải file
  async function handleExport() {
    if (!invoices || invoices.length === 0) return
    setExporting(true)
    try {
      const details = await Promise.all(invoices.map((invoice) => getInvoice(invoice.id)))
      downloadCsv(`hoa-don-${period}.csv`, invoicesCsv(details))
      setError('')
    } catch (e) {
      setError(`Không xuất được file: ${(e as Error).message}`)
    } finally {
      setExporting(false)
    }
  }

  function handleBack() {
    setSelectedId(null)
    reload()
  }

  if (selectedId !== null) {
    return <InvoiceDetail invoiceId={selectedId} onBack={handleBack} />
  }

  const total = invoices?.reduce((sum, i) => sum + i.total, 0) ?? 0
  const collected =
    invoices?.filter((i) => i.status === 'PAID').reduce((sum, i) => sum + i.total, 0) ?? 0

  return (
    <section>
      <div className="page-header">
        <h1>Hoá đơn</h1>
        <div className="page-header-tools">
          <ExportCsvButton
            onClick={() => void handleExport()}
            empty={!invoices || invoices.length === 0}
            emptyTitle={`Chưa có hoá đơn tháng ${formatPeriod(period)} để xuất`}
            busy={exporting}
          />
          <button type="button" className="btn btn-primary" disabled={busy} onClick={handleGenerate}>
            Lập hoá đơn tháng {formatPeriod(period)}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {result && <p className="alert-success">Đã lập {result.createdCount} hoá đơn</p>}
      {result && result.skipped.length > 0 && (
        <div>
          {result.skipped.map((s) => (
            <p key={s.roomCode} className="alert-warning">
              {s.roomCode}: {s.reason}
            </p>
          ))}
        </div>
      )}

      <label className="field filter">
        Tháng
        <MonthInput value={period} onChange={handlePeriodChange} />
      </label>

      {invoices === null ? (
        !error && <p>Đang tải...</p>
      ) : invoices.length === 0 ? (
        <p className="card">Chưa có hoá đơn tháng này</p>
      ) : (
        <div className="table-wrap">
          <table className="table-responsive">
            <thead>
              <tr>
                <th>Phòng</th>
                <th>Người thuê</th>
                <th className="num">Tổng tiền</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td data-label="Phòng">
                    <RoomLink code={invoice.roomCode} onOpen={onOpenRoom && (() => onOpenRoom(invoice.roomId, period))} />
                  </td>
                  <td data-label="Người thuê">{invoice.tenantName}</td>
                  <td data-label="Tổng tiền" className="num">
                    {formatVnd(invoice.total)}
                  </td>
                  <td data-label="Trạng thái">
                    {invoice.status === 'PAID' ? (
                      <span className="badge badge-success">Đã thu</span>
                    ) : (
                      <span className="badge badge-muted">Chưa thu</span>
                    )}
                  </td>
                  <td data-label="" className="actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setSelectedId(invoice.id)}
                    >
                      Xem
                    </button>
                    {invoice.status === 'UNPAID' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={busy}
                          onClick={() => handlePay(invoice)}
                        >
                          Thu tiền
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          disabled={busy}
                          onClick={() => handleDelete(invoice)}
                        >
                          Xoá
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td data-label="" colSpan={5} className="totals">
                  <span>Tổng cộng: {formatVnd(total)}</span>
                  <span>Đã thu: {formatVnd(collected)}</span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  )
}

export default InvoicesPage
