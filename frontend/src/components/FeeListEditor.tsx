import { INVALID_AMOUNT_MESSAGE, isValidAmount, type FeeRow } from '../lib/fees'
import MoneyInput from './MoneyInput'

interface FeeListEditorProps {
  fees: FeeRow[]
  onChange: (fees: FeeRow[]) => void
}

// Các dòng "Tên phí / Số tiền / Xoá". Nút Thêm và Lưu do trang chứa nó tự đặt.
function FeeListEditor({ fees, onChange }: FeeListEditorProps) {
  function update(index: number, patch: Partial<FeeRow>) {
    onChange(fees.map((f, i) => (i === index ? { ...f, ...patch } : f)))
  }

  return (
    <div className="fee-list">
      {fees.map((fee, index) => (
        <div className="form-grid fee-row" key={index}>
          <label className="field">
            Tên phí
            <input type="text" value={fee.name} onChange={(e) => update(index, { name: e.target.value })} />
          </label>
          <label className="field">
            Số tiền
            <MoneyInput value={fee.amount} onChange={(v) => update(index, { amount: v })} />
            {!isValidAmount(fee.amount) && <span className="alert-error">{INVALID_AMOUNT_MESSAGE}</span>}
          </label>
          <div>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onChange(fees.filter((_, i) => i !== index))}
            >
              Xoá
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export default FeeListEditor
