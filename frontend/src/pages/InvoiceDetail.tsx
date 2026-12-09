import { Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getInvoice, payInvoice } from '../api/invoices'
import { getPaymentSettings } from '../api/settings'
import type { InvoiceDetail as InvoiceDetailData, PaymentSettingsResponse } from '../api/types'
import InvoiceMeterPhotos from '../components/InvoiceMeterPhotos'
import { formatDateTime, formatPeriod, formatVnd } from '../lib/format'
import { invoiceMessage, paymentLines } from '../lib/invoiceMessage'

const COPIED_NOTICE_MS = 3000
const LOADING_TITLE = 'Đang tải…'

interface InvoiceDetailProps {
  invoiceId: number
  onBack: () => void
}

function InvoiceDetail({ invoiceId, onBack }: InvoiceDetailProps) {
  const [invoice, setInvoice] = useState<InvoiceDetailData | null>(null)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  // attempt tăng mỗi lần bấm: đếm lại giờ ẩn câu báo và để vùng status đọc lại câu báo lỗi lặp lại
  const [copy, setCopy] = useState<{ state: 'idle' | 'copied' | 'failed'; attempt: number }>({ state: 'idle', attempt: 0 })
  const messageBoxRef = useRef<HTMLTextAreaElement>(null)
  // Thông tin chuyển khoản trong Cài đặt. Sao chép / In chờ tới khi tải xong (để không thiếu dòng chuyển khoản);
  // tải lỗi thì coi như chưa có — vẫn sao chép / in được, chỉ hiện một ghi chú nhỏ
  const [payment, setPayment] = useState<PaymentSettingsResponse | null>(null)
  const [paymentState, setPaymentState] = useState<'loading' | 'loaded' | 'failed'>('loading')

  useEffect(() => {
    let ignore = false
    getPaymentSettings()
      .then((loaded) => {
        if (ignore) return
        setPayment(loaded)
        setPaymentState('loaded')
      })
      .catch(() => {
        if (!ignore) setPaymentState('failed')
      })
    return () => {
      ignore = true
    }
  }, [])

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
      await navigator.clipboard.writeText(invoiceMessage(invoice, payment))
      setCopy((c) => ({ state: 'copied', attempt: c.attempt + 1 }))
    } catch {
      setCopy((c) => ({ state: 'failed', attempt: c.attempt + 1 }))
    }
  }

  // Mỗi lần bấm (attempt mới): "Đã sao chép" đếm lại 3 giây; lỗi thì đưa focus vào ô tin nhắn (tự chọn hết chữ)
  useEffect(() => {
    if (copy.state === 'failed') messageBoxRef.current?.focus()
    if (copy.state !== 'copied') return
    const timer = setTimeout(() => setCopy((c) => ({ ...c, state: 'idle' })), COPIED_NOTICE_MS)
    return () => clearTimeout(timer)
  }, [copy.state, copy.attempt])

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

  const transferLines = paymentLines(invoice, payment)
  const paymentLoading = paymentState === 'loading'

  return (
    <section className="invoice-detail">
      <div className="page-header">
        <h1>Hoá đơn tiền phòng tháng {formatPeriod(invoice.period)}</h1>
        <div className="form-actions no-print">
          {paymentState === 'failed' && (
            <span className="badge badge-muted">Không tải được thông tin chuyển khoản</span>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            disabled={paymentLoading}
            title={paymentLoading ? LOADING_TITLE : undefined}
            onClick={handleCopy}
          >
            <Copy size={18} aria-hidden="true" />
            Sao chép tin nhắn
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={paymentLoading}
            title={paymentLoading ? LOADING_TITLE : undefined}
            onClick={() => window.print()}
          >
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
      {/* span có key = attempt: mỗi lần bấm là nút chữ mới nên câu báo giống lần trước vẫn được đọc lại */}
      <p
        role="status"
        className={
          copy.state === 'idle' ? 'sr-only' : copy.state === 'copied' ? 'alert-success no-print' : 'alert-warning no-print'
        }
      >
        {copy.state !== 'idle' && (
          <span key={copy.attempt}>
            {copy.state === 'copied'
              ? 'Đã sao chép tin nhắn'
              : 'Không sao chép được, hãy chọn và sao chép đoạn tin nhắn bên dưới.'}
          </span>
        )}
      </p>
      {copy.state === 'failed' && (
        <label className="field no-print mb-3">
          Tin nhắn hoá đơn
          <textarea
            ref={messageBoxRef}
            readOnly
            rows={invoice.lines.length + 4 + transferLines.length}
            value={invoiceMessage(invoice, payment)}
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

      <InvoiceMeterPhotos roomCode={invoice.roomCode} period={invoice.period} />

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

      {transferLines.length > 0 && (
        <div className="card transfer-card" role="region" aria-label="Thông tin chuyển khoản">
          <h2>Thông tin chuyển khoản</h2>
          {transferLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
    </section>
  )
}

export default InvoiceDetail
