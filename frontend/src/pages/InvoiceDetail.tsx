import { Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getInvoice, payInvoice } from '../api/invoices'
import type { InvoiceDetail as InvoiceDetailData } from '../api/types'
import { formatDateTime, formatPeriod, formatVnd } from '../lib/format'
import { invoiceMessage } from '../lib/invoiceMessage'

const COPIED_NOTICE_MS = 3000

interface InvoiceDetailProps {
  invoiceId: number
  onBack: () => void
}

function InvoiceDetail({ invoiceId, onBack }: InvoiceDetailProps) {
  const [invoice, setInvoice] = useState<InvoiceDetailData | null>(null)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    // ignore: bỏ kết quả nếu đã chuyển sang hoá đơn khác hoặc đã đóng
    let ignore = false
    getInvoice(invoiceId)
      .then((loaded) => {
        if (ignore) return
        setInvoice(loaded)
        setError('')
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [invoiceId])

  async function handlePay() {
    if (!invoice) return
    const message = `Xác nhận đã thu ${formatVnd(invoice.total)} của phòng ${invoice.roomCode} tháng ${formatPeriod(invoice.period)}?`
    if (!window.confirm(message)) return
    setPaying(true)
    try {
      await payInvoice(invoiceId)
      // Lấy lại chi tiết để hiện trạng thái và giờ thu tiền mới nhất
      setInvoice(await getInvoice(invoiceId))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPaying(false)
    }
  }

  // Sao chép tin nhắn gửi người thuê; không có clipboard / bị chặn thì hiện ô chữ để người dùng tự chép
  async function handleCopy() {
    if (!invoice) return
    try {
      if (!navigator.clipboard) throw new Error('Trình duyệt không hỗ trợ sao chép')
      await navigator.clipboard.writeText(invoiceMessage(invoice))
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  // Câu "Đã sao chép" tự ẩn sau một lúc
  useEffect(() => {
    if (copyState !== 'copied') return
    const timer = setTimeout(() => setCopyState('idle'), COPIED_NOTICE_MS)
    return () => clearTimeout(timer)
  }, [copyState])

  const backButton = (
    <button type="button" className="btn btn-secondary no-print" onClick={onBack}>
      Quay lại
    </button>
  )

  if (invoice === null) {
    return (
      <section>
        {error ? (
          <p role="alert" className="alert-error">
            {error}
          </p>
        ) : (
          <p>Đang tải...</p>
        )}
        {backButton}
      </section>
    )
  }

  return (
    <section className="invoice-detail">
      <div className="page-header">
        <h1>Hoá đơn tiền phòng tháng {formatPeriod(invoice.period)}</h1>
        <div className="form-actions no-print">
          <button type="button" className="btn btn-secondary" onClick={handleCopy}>
            <Copy size={18} aria-hidden="true" />
            Sao chép tin nhắn
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            In
          </button>
          {invoice.status === 'UNPAID' && (
            <button type="button" className="btn btn-primary" disabled={paying} onClick={handlePay}>
              Thu tiền
            </button>
          )}
          {backButton}
        </div>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {/* Vùng live luôn có trong DOM (vùng vừa thêm vào thường không được đọc); rỗng thì không chiếm chỗ */}
      <p role="status" className={copyState === 'idle' ? 'sr-only' : copyState === 'copied' ? 'alert-success no-print' : 'alert-warning no-print'}>
        {copyState === 'copied' && 'Đã sao chép tin nhắn'}
        {copyState === 'failed' && 'Không sao chép được, hãy chọn và sao chép đoạn tin nhắn bên dưới.'}
      </p>
      {copyState === 'failed' && (
        <label className="field no-print mb-4">
          Tin nhắn hoá đơn
          <textarea
            aria-label="Tin nhắn hoá đơn"
            readOnly
            rows={invoice.lines.length + 4}
            value={invoiceMessage(invoice)}
            onFocus={(event) => event.target.select()}
          />
        </label>
      )}

      <div className="card">
        <p>
          Phòng: <strong>{invoice.roomCode}</strong>
        </p>
        <p>
          Người thuê: <strong>{invoice.tenantName}</strong>
        </p>
        <p>
          Trạng thái:{' '}
          {invoice.status === 'PAID' ? (
            <span className="badge badge-success">Đã thu</span>
          ) : (
            <span className="badge badge-muted">Chưa thu</span>
          )}
          {invoice.status === 'PAID' && invoice.paidAt && (
            <span> (lúc {formatDateTime(invoice.paidAt)})</span>
          )}
        </p>
      </div>

      <div className="table-wrap">
        <table className="table-responsive" aria-label="Chỉ số">
          <thead>
            <tr>
              <th>Loại</th>
              <th className="num">Chỉ số cũ</th>
              <th className="num">Chỉ số mới</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td data-label="Loại">Điện</td>
              <td data-label="Chỉ số cũ" className="num">
                {invoice.electricityOld}
              </td>
              <td data-label="Chỉ số mới" className="num">
                {invoice.electricityNew}
              </td>
            </tr>
            <tr>
              <td data-label="Loại">Nước</td>
              <td data-label="Chỉ số cũ" className="num">
                {invoice.waterOld}
              </td>
              <td data-label="Chỉ số mới" className="num">
                {invoice.waterNew}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="table-wrap">
        <table className="table-responsive" aria-label="Chi tiết">
          <thead>
            <tr>
              <th>Khoản</th>
              <th className="num">Số lượng</th>
              <th className="num">Đơn giá</th>
              <th className="num">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((line, index) => (
              <tr key={index}>
                <td data-label="Khoản">{line.description}</td>
                <td data-label="Số lượng" className="num">
                  {line.quantity}
                </td>
                <td data-label="Đơn giá" className="num">
                  {formatVnd(line.unitPrice)}
                </td>
                <td data-label="Thành tiền" className="num">
                  {formatVnd(line.amount)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td data-label="Tổng cộng" colSpan={3}>
                <strong>Tổng cộng</strong>
              </td>
              <td data-label="Tổng cộng" className="num">
                <strong>{formatVnd(invoice.total)}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}

export default InvoiceDetail
