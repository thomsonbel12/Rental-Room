import { ArrowRightLeft, Undo2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { addMember, moveOutMember, transferContract, undoMemberChange } from '../api/contracts'
import type { ContractMemberResponse, ContractResponse, TenantResponse, UndoableChangeResponse } from '../api/types'
import { formatDate, todayIso } from '../lib/format'
import DateInput from './DateInput'
import Modal from './Modal'
import TenantLink from './TenantLink'
import TenantPicker from './TenantPicker'

interface ContractMembersCardProps {
  contract: ContractResponse
  tenants: TenantResponse[]
  // Người đang ở theo một hợp đồng còn hiệu lực (phòng này hay phòng khác): không gợi ý khi thêm
  livingIds: Set<number>
  onChanged: (contract: ContractResponse) => void
}

// Hộp thoại đang mở (tối đa một)
type Dialog = { kind: 'add' } | { kind: 'moveOut'; member: ContractMemberResponse } | { kind: 'transfer' }

function undoLabel(change: UndoableChangeResponse): string {
  const date = formatDate(change.date)
  switch (change.type) {
    case 'ADD':
      return `Hoàn tác: thêm ${change.tenantName} (${date})`
    case 'MOVE_OUT':
      return `Hoàn tác: ${change.tenantName} dọn đi ${date}`
    case 'TRANSFER':
      return `Hoàn tác: chuyển giao cho ${change.tenantName} ${date}`
  }
}

// Thẻ "Người ở" của hợp đồng đang hiệu lực: ai đang ở / đã đi, thêm người, cho một người ở cùng dọn đi,
// chuyển hợp đồng cho người ở cùng, và hoàn tác thay đổi gần nhất.
function ContractMembersCard({ contract, tenants, livingIds, onChanged }: ContractMembersCardProps) {
  const [dialog, setDialog] = useState<Dialog | null>(null)
  // Ô nhập của hộp thoại đang mở; đặt lại mỗi lần mở
  const [tenantIds, setTenantIds] = useState<number[]>([])
  const [recipientId, setRecipientId] = useState<number | null>(null)
  const [date, setDate] = useState('')
  const [dialogError, setDialogError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const today = todayIso()
  const undoable = contract.undoableChange
  const livingOccupants = contract.members.filter((m) => m.role === 'OCCUPANT' && m.moveOutDate === null)
  // Ngày chuyển giao không được trước ngày vào của người đứng tên hiện tại lẫn của người nhận (luật ở backend).
  // Ngày dạng 'YYYY-MM-DD' nên so chuỗi là so theo thời gian.
  const holder = contract.members.find((m) => m.role === 'HOLDER' && m.moveOutDate === null)
  const recipient = livingOccupants.find((m) => m.id === recipientId)
  const holderMoveIn = holder?.moveInDate ?? contract.startDate
  const transferMin = recipient && recipient.moveInDate > holderMoveIn ? recipient.moveInDate : holderMoveIn
  // Đổi người nhận sau khi đã chọn ngày có thể làm ngày cũ ra ngoài khoảng: kiểm lại trước khi cho gửi
  const transferDateOk = date !== '' && date >= transferMin && date <= today

  function open(next: Dialog) {
    setDialog(next)
    setTenantIds([])
    setRecipientId(null)
    setDate(today)
    setDialogError('')
    setError('')
  }

  // Gọi API của hộp thoại; thành công thì đóng hộp, lỗi thì hiện trong hộp
  async function submit(event: React.FormEvent, call: () => Promise<ContractResponse>) {
    event.preventDefault()
    setBusy(true)
    setDialogError('')
    try {
      const updated = await call()
      setDialog(null)
      onChanged(updated)
    } catch (e) {
      setDialogError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function handleUndo(change: UndoableChangeResponse) {
    if (!window.confirm(`${undoLabel(change)}?`)) return
    setBusy(true)
    setError('')
    try {
      onChanged(await undoMemberChange(contract.id))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const dialogAlert = dialogError && (
    <p role="alert" className="alert-error">
      {dialogError}
    </p>
  )

  return (
    <div className="card">
      <h2>Người ở</h2>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      <div className="table-wrap">
        <table className="table-responsive" aria-label="Người ở">
          <thead>
            <tr>
              <th>Họ tên</th>
              <th>Vai trò</th>
              <th>Ngày vào</th>
              <th>Ngày đi</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {contract.members.map((member) => (
              <tr key={member.id}>
                <td data-label="Họ tên">
                  <TenantLink tenantId={member.tenantId} name={member.fullName} />
                </td>
                <td data-label="Vai trò">{member.role === 'HOLDER' ? 'Đứng tên' : 'Ở cùng'}</td>
                <td data-label="Ngày vào">{formatDate(member.moveInDate)}</td>
                <td data-label="Ngày đi">
                  {member.moveOutDate ? (
                    formatDate(member.moveOutDate)
                  ) : (
                    <span className="badge badge-success">Đang ở</span>
                  )}
                </td>
                <td data-label="" className="actions">
                  {member.role === 'OCCUPANT' && member.moveOutDate === null && (
                    <button
                      type="button"
                      className="btn btn-secondary no-print"
                      onClick={() => open({ kind: 'moveOut', member })}
                    >
                      Dọn đi
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {livingOccupants.length === 0 && (
        <p className="mt-3 mb-0 text-sm text-ink-muted">
          Người đứng tên dọn đi mà không còn ai ở: hãy kết thúc hợp đồng ở trang Hợp đồng.
        </p>
      )}
      <div className="form-actions no-print">
        <button type="button" className="btn btn-secondary" onClick={() => open({ kind: 'add' })}>
          <UserPlus size={18} aria-hidden="true" />
          Thêm người ở
        </button>
        {livingOccupants.length > 0 && (
          <button type="button" className="btn btn-secondary" onClick={() => open({ kind: 'transfer' })}>
            <ArrowRightLeft size={18} aria-hidden="true" />
            Chuyển giao
          </button>
        )}
        {undoable && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => handleUndo(undoable)}
          >
            <Undo2 size={18} aria-hidden="true" />
            {undoLabel(undoable)}
          </button>
        )}
      </div>

      {dialog?.kind === 'add' && (
        <Modal title="Thêm người ở" onClose={() => setDialog(null)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => submit(e, () => addMember(contract.id, tenantIds[0], date))}
          >
            {dialogAlert}
            <TenantPicker
              tenants={tenants}
              excludeIds={livingIds}
              selected={tenantIds}
              onChange={setTenantIds}
              multiple={false}
            />
            <label className="field">
              Ngày vào
              <DateInput value={date} onChange={setDate} min={contract.startDate} max={today} required />
            </label>
            <div className="form-actions modal-actions">
              <button type="submit" className="btn btn-primary" disabled={busy || tenantIds.length === 0 || !date}>
                Thêm
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog?.kind === 'moveOut' && (
        <Modal title={`Dọn đi — ${dialog.member.fullName}`} onClose={() => setDialog(null)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => submit(e, () => moveOutMember(contract.id, dialog.member.id, date))}
          >
            {dialogAlert}
            <label className="field">
              Ngày dọn đi
              <DateInput value={date} onChange={setDate} min={dialog.member.moveInDate} max={today} required />
            </label>
            <div className="form-actions modal-actions">
              <button type="submit" className="btn btn-primary" disabled={busy || !date}>
                Xác nhận
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog?.kind === 'transfer' && (
        <Modal title="Chuyển giao hợp đồng" onClose={() => setDialog(null)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => submit(e, () => transferContract(contract.id, recipientId!, date))}
          >
            {dialogAlert}
            <fieldset className="m-0 flex flex-col border-0 p-0">
              <legend className="mb-1 p-0 text-sm font-semibold">Người nhận hợp đồng</legend>
              {livingOccupants.map((member) => (
                <label key={member.id} className="checkbox">
                  <input
                    type="radio"
                    name="transfer-recipient"
                    checked={recipientId === member.id}
                    onChange={() => setRecipientId(member.id)}
                  />
                  {member.fullName}
                </label>
              ))}
            </fieldset>
            <label className="field">
              Ngày chuyển giao
              <DateInput value={date} onChange={setDate} min={transferMin} max={today} required />
            </label>
            <p className="mb-0 text-sm text-ink-muted">
              Người nhận tiếp nhận luôn tiền cọc; người đứng tên cũ được ghi là dọn đi.
            </p>
            <div className="form-actions modal-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy || recipientId === null || !transferDateOk}
              >
                Chuyển giao
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

export default ContractMembersCard
