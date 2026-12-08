import { useEffect, useState } from 'react'
import { getBillingSettings, updateBillingSettings } from '../api/settings'
import AmenityCatalogCard from '../components/AmenityCatalogCard'
import FeeListEditor from '../components/FeeListEditor'
import MoneyInput from '../components/MoneyInput'
import PaymentSettingsCard from '../components/PaymentSettingsCard'
import { INVALID_AMOUNT_MESSAGE, isValidAmount, MAX_FEES, toFeeRequests, toFeeRows, type FeeRow } from '../lib/fees'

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
        setFees(toFeeRows(settings.fixedFees))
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
        fixedFees: toFeeRequests(fees),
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
              <MoneyInput value={electricityPrice} onChange={(v) => edit(() => setElectricityPrice(v))} />
              {electricityInvalid && <span className="alert-error">{INVALID_AMOUNT_MESSAGE}</span>}
            </label>
            <label className="field">
              Đơn giá nước (đ/m³)
              <MoneyInput value={waterPrice} onChange={(v) => edit(() => setWaterPrice(v))} />
              {waterInvalid && <span className="alert-error">{INVALID_AMOUNT_MESSAGE}</span>}
            </label>
          </div>

          <h2>Phí cố định hàng tháng</h2>
          <FeeListEditor fees={fees} onChange={(next) => edit(() => setFees(next))} />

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

      <PaymentSettingsCard />

      <AmenityCatalogCard />
    </section>
  )
}

export default SettingsPage
