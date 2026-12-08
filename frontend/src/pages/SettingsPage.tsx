import { useEffect, useState } from 'react'
import { getBillingSettings, updateBillingSettings } from '../api/settings'

const MAX_FEES = 10

// Mỗi phí giữ số tiền dạng chuỗi để người dùng gõ tự do; chỉ đổi sang số khi gửi
interface FeeRow {
  name: string
  amount: string
}

// Số nguyên không âm (ô trống coi là không hợp lệ vì API cần một con số)
function isValidAmount(value: string): boolean {
  if (value === '') return false
  const n = Number(value)
  return Number.isInteger(n) && n >= 0
}

const INVALID_MESSAGE = 'Giá trị phải là số nguyên không âm'

function SettingsPage() {
  const [loaded, setLoaded] = useState(false)
  const [electricityPrice, setElectricityPrice] = useState('')
  const [waterPrice, setWaterPrice] = useState('')
  const [fees, setFees] = useState<FeeRow[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    let ignore = false
    getBillingSettings()
      .then((settings) => {
        if (ignore) return
        setElectricityPrice(String(settings.electricityPrice))
        setWaterPrice(String(settings.waterPrice))
        setFees(settings.fixedFees.map((f) => ({ name: f.name, amount: String(f.amount) })))
        setLoaded(true)
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [])

  // Mọi thay đổi đều xoá thông báo cũ
  function edit(change: () => void) {
    change()
    setSuccess(false)
    setError('')
  }

  function updateFee(index: number, patch: Partial<FeeRow>) {
    edit(() => setFees((current) => current.map((f, i) => (i === index ? { ...f, ...patch } : f))))
  }

  const electricityInvalid = !isValidAmount(electricityPrice)
  const waterInvalid = !isValidAmount(waterPrice)
  const allValid =
    isValidAmount(electricityPrice) &&
    isValidAmount(waterPrice) &&
    fees.every((f) => isValidAmount(f.amount))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await updateBillingSettings({
        electricityPrice: Number(electricityPrice),
        waterPrice: Number(waterPrice),
        fixedFees: fees.map((f) => ({ name: f.name.trim(), amount: Number(f.amount) })),
      })
      setError('')
      setSuccess(true)
    } catch (err) {
      setSuccess(false)
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Cài đặt</h1>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {success && <p className="alert-success">Đã lưu cài đặt</p>}

      {!loaded ? (
        !error && <p>Đang tải...</p>
      ) : (
        <form className="card" aria-label="Cài đặt đơn giá" onSubmit={handleSubmit}>
          <div className="form-grid">
            <label className="field">
              Đơn giá điện (đ/kWh)
              <input
                type="number"
                min="0"
                step="1"
                value={electricityPrice}
                onChange={(e) => edit(() => setElectricityPrice(e.target.value))}
              />
              {electricityInvalid && <span className="alert-error">{INVALID_MESSAGE}</span>}
            </label>
            <label className="field">
              Đơn giá nước (đ/m³)
              <input
                type="number"
                min="0"
                step="1"
                value={waterPrice}
                onChange={(e) => edit(() => setWaterPrice(e.target.value))}
              />
              {waterInvalid && <span className="alert-error">{INVALID_MESSAGE}</span>}
            </label>
          </div>

          <h2>Phí cố định hàng tháng</h2>
          <div className="fee-list">
            {fees.map((fee, index) => (
              <div className="form-grid fee-row" key={index}>
                <label className="field">
                  Tên phí
                  <input
                    type="text"
                    value={fee.name}
                    onChange={(e) => updateFee(index, { name: e.target.value })}
                  />
                </label>
                <label className="field">
                  Số tiền
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={fee.amount}
                    onChange={(e) => updateFee(index, { amount: e.target.value })}
                  />
                  {!isValidAmount(fee.amount) && (
                    <span className="alert-error">{INVALID_MESSAGE}</span>
                  )}
                </label>
                <div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => edit(() => setFees((current) => current.filter((_, i) => i !== index)))}
                  >
                    Xoá
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={fees.length >= MAX_FEES}
              onClick={() => edit(() => setFees((current) => [...current, { name: '', amount: '0' }]))}
            >
              Thêm phí
            </button>
            <button type="submit" className="btn btn-primary" disabled={!allValid || saving}>
              Lưu cài đặt
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

export default SettingsPage
