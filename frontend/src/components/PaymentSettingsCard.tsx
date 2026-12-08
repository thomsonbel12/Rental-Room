import { useEffect, useState } from 'react'
import { getPaymentSettings, updatePaymentSettings } from '../api/settings'
import type { PaymentSettingsResponse } from '../api/types'

const ACCOUNT_NUMBER_PATTERN = /^[0-9 ]*$/
const INVALID_ACCOUNT_NUMBER = 'Số tài khoản chỉ gồm chữ số và khoảng trắng'

interface PaymentForm {
  bankName: string
  bankAccountNumber: string
  bankAccountHolder: string
}

function toForm(settings: PaymentSettingsResponse): PaymentForm {
  return {
    bankName: settings.bankName ?? '',
    bankAccountNumber: settings.bankAccountNumber ?? '',
    bankAccountHolder: settings.bankAccountHolder ?? '',
  }
}

// Ô trống / chỉ có khoảng trắng gửi null (backend cũng tự đổi)
function blankToNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

// Thông tin chuyển khoản của chủ trọ (Cài đặt). Đủ 3 ô thì tin nhắn và bản in hoá đơn chưa thu có thêm dòng chuyển khoản.
function PaymentSettingsCard() {
  const [form, setForm] = useState<PaymentForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    let ignore = false
    getPaymentSettings()
      .then((settings) => {
        if (!ignore) setForm(toForm(settings))
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [])

  // Mọi thay đổi đều xoá thông báo cũ
  function edit(field: keyof PaymentForm, value: string) {
    setForm((current) => (current ? { ...current, [field]: value } : current))
    setSuccess(false)
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return
    setSaving(true)
    try {
      const saved = await updatePaymentSettings({
        bankName: blankToNull(form.bankName),
        bankAccountNumber: blankToNull(form.bankAccountNumber),
        bankAccountHolder: blankToNull(form.bankAccountHolder),
      })
      setForm(toForm(saved))
      setError('')
      setSuccess(true)
    } catch (err) {
      setSuccess(false)
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const errorAlert = error && (
    <p role="alert" className="alert-error">
      {error}
    </p>
  )

  if (form === null) {
    return (
      <div className="card">
        <h2>Thông tin chuyển khoản</h2>
        {errorAlert || <p>Đang tải...</p>}
      </div>
    )
  }

  const accountNumberInvalid = !ACCOUNT_NUMBER_PATTERN.test(form.bankAccountNumber)

  return (
    <form className="card" aria-label="Thông tin chuyển khoản" onSubmit={handleSubmit}>
      <h2>Thông tin chuyển khoản</h2>
      <p className="text-ink-muted">
        Điền đủ 3 ô thì tin nhắn và bản in hoá đơn chưa thu có thêm thông tin chuyển khoản và nội dung chuyển khoản.
      </p>
      {errorAlert}
      {success && <p className="alert-success">Đã lưu thông tin chuyển khoản</p>}
      <div className="form-grid">
        <label className="field">
          Ngân hàng
          <input
            value={form.bankName}
            maxLength={100}
            placeholder="VD: Vietcombank"
            disabled={saving}
            onChange={(e) => edit('bankName', e.target.value)}
          />
        </label>
        <label className="field">
          Số tài khoản
          <input
            value={form.bankAccountNumber}
            maxLength={30}
            inputMode="numeric"
            placeholder="VD: 0123 456 789"
            disabled={saving}
            onChange={(e) => edit('bankAccountNumber', e.target.value)}
          />
          {accountNumberInvalid && <span className="alert-error">{INVALID_ACCOUNT_NUMBER}</span>}
        </label>
        <label className="field">
          Chủ tài khoản
          <input
            value={form.bankAccountHolder}
            maxLength={100}
            placeholder="VD: NGUYEN VAN A"
            disabled={saving}
            onChange={(e) => edit('bankAccountHolder', e.target.value)}
          />
        </label>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={accountNumberInvalid || saving}>
          Lưu thông tin chuyển khoản
        </button>
      </div>
    </form>
  )
}

export default PaymentSettingsCard
