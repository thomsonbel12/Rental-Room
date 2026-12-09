import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FileText, FileX2, HandCoins, Plus, Undo2, UserPlus, X } from 'lucide-react'
import {
  clearDepositRefund,
  createContract,
  endContract,
  listContracts,
  listLivingTenants,
  markDepositRefunded,
} from '../api/contracts'
import { listRooms } from '../api/rooms'
import { listTenants } from '../api/tenants'
import type {
  ContractResponse,
  ContractStatus,
  LivingTenantResponse,
  RoomResponse,
  TenantResponse,
} from '../api/types'
import RoomLink from '../components/RoomLink'
import { formatDate, formatVnd } from '../lib/format'
import type { OpenRoom } from '../navigation'
import MoneyInput from '../components/MoneyInput'
import DateInput from '../components/DateInput'
import FormDialog from '../components/FormDialog'
import IconButton from '../components/IconButton'
import DocumentsPanel from '../components/DocumentsPanel'
import Modal from '../components/Modal'
import TenantPicker from '../components/TenantPicker'
import { savedButReloadFailed } from '../lib/messages'

const statusLabels: Record<ContractStatus, string> = {
  ACTIVE: 'Đang hiệu lực',
  ENDED: 'Đã kết thúc',
}

// Ngày hôm nay theo giờ máy, dạng 'YYYY-MM-DD'
function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

// Những người từng ở theo hợp đồng (mỗi người một lần, theo thứ tự vào ở) — ai cũng có thể nhận lại tiền cọc
function refundCandidates(contract: ContractResponse): { tenantId: number; fullName: string }[] {
  const seen = new Set<number>()
  const people: { tenantId: number; fullName: string }[] = []
  for (const member of contract.members) {
    if (seen.has(member.tenantId)) continue
    seen.add(member.tenantId)
    people.push({ tenantId: member.tenantId, fullName: member.fullName })
  }
  return people
}

function ContractsPage({ onOpenRoom }: { onOpenRoom?: OpenRoom }) {
  const [contracts, setContracts] = useState<ContractResponse[] | null>(null)
  const [rooms, setRooms] = useState<RoomResponse[]>([])
  const [tenants, setTenants] = useState<TenantResponse[]>([])
  // Người đang ở theo hợp đồng còn hiệu lực — lấy riêng từ backend, không phụ thuộc bộ lọc trạng thái
  const [living, setLiving] = useState<LivingTenantResponse[]>([])
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState<ContractStatus | ''>('')
  // Hộp thoại "Kết thúc hợp đồng": hợp đồng đang kết thúc (null = hộp đang đóng), ngày kết thúc, lỗi API
  const [endingContract, setEndingContract] = useState<ContractResponse | null>(null)
  const [endDate, setEndDate] = useState('')
  const [endError, setEndError] = useState('')

  // Hộp thoại Tạo hợp đồng đang mở
  const [creating, setCreating] = useState(false)
  const [roomId, setRoomId] = useState('')
  const [tenantId, setTenantId] = useState('')
  const [startDate, setStartDate] = useState(today())
  const [expectedEndDate, setExpectedEndDate] = useState('')
  const [monthlyRent, setMonthlyRent] = useState('')
  const [deposit, setDeposit] = useState('')
  const [startElectricity, setStartElectricity] = useState('')
  const [startWater, setStartWater] = useState('')
  const [occupantIds, setOccupantIds] = useState<number[]>([])
  // Lựa chọn tạm trong hộp thoại "Chọn người ở cùng"; null = hộp đang đóng
  const [draftOccupantIds, setDraftOccupantIds] = useState<number[] | null>(null)
  // Hộp thoại "Trả cọc": hợp đồng đang trả cọc (null = hộp đang đóng), người nhận, ngày trả
  const [refundContract, setRefundContract] = useState<ContractResponse | null>(null)
  // Hộp thoại "Hợp đồng giấy" (Đợt 14): hợp đồng đang xem giấy tờ, null = đóng
  const [documentsContract, setDocumentsContract] = useState<ContractResponse | null>(null)
  const [refundTenantId, setRefundTenantId] = useState<number | null>(null)
  const [refundDate, setRefundDate] = useState('')
  const [refundError, setRefundError] = useState('')

  async function reload() {
    const [loadedContracts, loadedLiving] = await Promise.all([
      listContracts(statusFilter || undefined),
      listLivingTenants(),
    ])
    setContracts(loadedContracts)
    setLiving(loadedLiving)
  }

  useEffect(() => {
    listContracts(statusFilter || undefined)
      .then(setContracts)
      .catch((e: Error) => setError(e.message))
  }, [statusFilter])

  useEffect(() => {
    Promise.all([listRooms(), listTenants(), listLivingTenants()])
      .then(([loadedRooms, loadedTenants, loadedLiving]) => {
        setRooms(loadedRooms)
        setTenants(loadedTenants)
        setLiving(loadedLiving)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  // Không gợi ý làm người ở cùng: người đang ở hợp đồng còn hiệu lực khác, và người đứng tên đã chọn.
  // Chỉ là gợi ý — backend vẫn chặn (409) nếu người đó đang ở phòng khác.
  const excludedOccupantIds = new Set(living.map((l) => l.tenantId))
  if (tenantId) excludedOccupantIds.add(Number(tenantId))
  const chosenOccupants = occupantIds
    .map((id) => tenants.find((t) => t.id === id))
    .filter((t) => t !== undefined)

  function handleTenantChange(value: string) {
    setTenantId(value)
    // người đứng tên không đồng thời là người ở cùng
    setOccupantIds((current) => current.filter((id) => String(id) !== value))
  }

  function removeOccupant(id: number) {
    setOccupantIds((current) => current.filter((x) => x !== id))
  }

  function confirmOccupants() {
    if (draftOccupantIds) setOccupantIds(draftOccupantIds)
    setDraftOccupantIds(null)
  }

  function handleRoomChange(value: string) {
    setRoomId(value)
    const room = rooms.find((r) => r.id === Number(value))
    if (room) setMonthlyRent(String(room.monthlyRent))
  }

  // Mỗi lần mở là một form trống (ngày bắt đầu: hôm nay)
  function openCreate() {
    setRoomId('')
    setTenantId('')
    setStartDate(today())
    setMonthlyRent('')
    setDeposit('')
    setStartElectricity('')
    setStartWater('')
    setExpectedEndDate('')
    setOccupantIds([])
    setCreating(true)
  }

  // Lỗi khi tạo: FormDialog bắt và hiện trong hộp (hộp vẫn mở).
  // Tạo xong: tải lại bảng + danh sách đang ở (lỗi tải lại hiện ở trang) rồi đóng hộp.
  async function handleCreate() {
    await createContract({
      roomId: Number(roomId),
      tenantId: Number(tenantId),
      startDate,
      monthlyRent: Number(monthlyRent),
      deposit: Number(deposit),
      startElectricity: Number(startElectricity),
      startWater: Number(startWater),
      expectedEndDate: expectedEndDate || null,
      occupantIds,
    })
    try {
      await reload()
      setError('')
    } catch (e) {
      setError(savedButReloadFailed(e))
    }
    setCreating(false)
  }

  function openEnd(contract: ContractResponse) {
    setEndingContract(contract)
    setEndDate(today())
    setEndError('')
  }

  // Hộp thoại chính là bước xác nhận. Lỗi khi kết thúc: hiện trong hộp (vẫn mở). Xong thì đóng hộp; lỗi tải lại hiện ở trang.
  async function handleEnd(event: FormEvent) {
    event.preventDefault()
    if (!endingContract || !endDate) return
    try {
      await endContract(endingContract.id, endDate)
    } catch (e) {
      setEndError((e as Error).message)
      return
    }
    setEndingContract(null)
    try {
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  function openRefund(contract: ContractResponse) {
    setRefundContract(contract)
    // mặc định: người đứng tên cuối cùng của hợp đồng
    setRefundTenantId(contract.tenantId)
    setRefundDate(today())
    setRefundError('')
  }

  async function handleRefund(event: FormEvent) {
    event.preventDefault()
    if (!refundContract || refundTenantId === null) return
    // Lỗi khi đánh dấu: hiện trong hộp thoại (vẫn mở). Đánh dấu xong thì đóng hộp; lỗi tải lại hiện ở trang.
    try {
      await markDepositRefunded(refundContract.id, refundTenantId, refundDate)
    } catch (e) {
      setRefundError((e as Error).message)
      return
    }
    setRefundContract(null)
    try {
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function handleClearRefund(contract: ContractResponse) {
    if (!window.confirm(`Bỏ đánh dấu đã trả cọc của hợp đồng phòng ${contract.roomCode}?`)) return
    try {
      await clearDepositRefund(contract.id)
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Hợp đồng</h1>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={18} aria-hidden="true" />
          Tạo hợp đồng
        </button>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {creating && (
        <FormDialog
          title="Tạo hợp đồng"
          submitLabel="Tạo hợp đồng"
          wide
          dirty={
            roomId !== '' ||
            tenantId !== '' ||
            startDate !== today() ||
            expectedEndDate !== '' ||
            monthlyRent !== '' ||
            deposit !== '' ||
            startElectricity !== '' ||
            startWater !== '' ||
            occupantIds.length > 0
          }
          onClose={() => setCreating(false)}
          onSubmit={handleCreate}
        >
          <label className="field">
            Phòng
            <select value={roomId} onChange={(e) => handleRoomChange(e.target.value)} required>
              <option value="">-- Chọn phòng --</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.code}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Người thuê
            <select value={tenantId} onChange={(e) => handleTenantChange(e.target.value)} required>
              <option value="">-- Chọn người thuê --</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.fullName}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Ngày bắt đầu
            <DateInput value={startDate} onChange={setStartDate} required />
          </label>
          <label className="field">
            Hết hạn dự kiến
            <DateInput min={startDate} value={expectedEndDate} onChange={setExpectedEndDate} />
          </label>
          <label className="field">
            Tiền phòng
            <MoneyInput value={monthlyRent} onChange={setMonthlyRent} required />
          </label>
          <label className="field">
            Tiền cọc
            <MoneyInput value={deposit} onChange={setDeposit} required />
          </label>
          <label className="field">
            Chỉ số điện lúc nhận phòng
            <input
              type="number"
              min="0"
              step="1"
              value={startElectricity}
              onChange={(e) => setStartElectricity(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Chỉ số nước lúc nhận phòng
            <input
              type="number"
              min="0"
              step="1"
              value={startWater}
              onChange={(e) => setStartWater(e.target.value)}
              required
            />
          </label>
          <fieldset className="occupant-picker">
            <legend>Người ở cùng</legend>
            {chosenOccupants.length === 0 ? (
              <span className="text-ink-muted">Chưa chọn ai.</span>
            ) : (
              chosenOccupants.map((t) => (
                <span key={t.id} className="occupant-chip">
                  {t.fullName}
                  <button
                    type="button"
                    className="occupant-chip-remove"
                    aria-label={`Bỏ ${t.fullName}`}
                    onClick={() => removeOccupant(t.id)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </span>
              ))
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setDraftOccupantIds(occupantIds)}>
              <UserPlus size={18} aria-hidden="true" />
              Chọn người ở cùng
            </button>
          </fieldset>
        </FormDialog>
      )}

      {draftOccupantIds && (
        <Modal title="Chọn người ở cùng" onClose={() => setDraftOccupantIds(null)}>
          {tenants.length === 0 ? (
            <p className="mb-0 text-ink-muted">Chưa có người thuê nào (thêm ở trang Người thuê).</p>
          ) : (
            <TenantPicker
              tenants={tenants}
              excludeIds={excludedOccupantIds}
              selected={draftOccupantIds}
              onChange={setDraftOccupantIds}
              multiple
            />
          )}
          <div className="form-actions modal-actions">
            <button type="button" className="btn btn-primary" onClick={confirmOccupants}>
              Xong
            </button>
          </div>
        </Modal>
      )}

      {endingContract && (
        <Modal title={`Kết thúc hợp đồng — phòng ${endingContract.roomCode}`} onClose={() => setEndingContract(null)}>
          <form className="flex flex-col gap-3" onSubmit={handleEnd}>
            {endError && (
              <p role="alert" className="alert-error mb-0">
                {endError}
              </p>
            )}
            <p className="mb-0">
              Người thuê: <strong>{endingContract.tenantName}</strong>, bắt đầu {formatDate(endingContract.startDate)}.
            </p>
            <label className="field">
              Ngày kết thúc
              <DateInput
                value={endDate}
                onChange={setEndDate}
                min={endingContract.earliestEndDate ?? endingContract.startDate}
                max={today()}
                required
              />
            </label>
            <div className="form-actions modal-actions">
              <button type="submit" className="btn btn-primary" disabled={!endDate}>
                Kết thúc hợp đồng
              </button>
            </div>
          </form>
        </Modal>
      )}

      {refundContract && (
        <Modal title={`Trả cọc — phòng ${refundContract.roomCode}`} onClose={() => setRefundContract(null)}>
          <form className="flex flex-col gap-3" onSubmit={handleRefund}>
            {refundError && (
              <p role="alert" className="alert-error mb-0">
                {refundError}
              </p>
            )}
            <fieldset className="m-0 flex flex-col border-0 p-0">
              <legend className="mb-1 p-0 text-sm font-semibold">Người nhận tiền cọc</legend>
              {refundCandidates(refundContract).map((person) => (
                <label key={person.tenantId} className="checkbox">
                  <input
                    type="radio"
                    name="refund-recipient"
                    checked={refundTenantId === person.tenantId}
                    onChange={() => setRefundTenantId(person.tenantId)}
                  />
                  {person.fullName}
                </label>
              ))}
            </fieldset>
            <label className="field">
              Ngày trả cọc
              <DateInput
                value={refundDate}
                onChange={setRefundDate}
                min={refundContract.startDate}
                max={today()}
                required
              />
            </label>
            <div className="form-actions modal-actions">
              <button type="submit" className="btn btn-primary" disabled={refundTenantId === null || !refundDate}>
                Lưu
              </button>
            </div>
          </form>
        </Modal>
      )}

      {documentsContract && (
        <Modal title={`Hợp đồng giấy — phòng ${documentsContract.roomCode}`} onClose={() => setDocumentsContract(null)}>
          <DocumentsPanel
            owner="contracts"
            ownerId={documentsContract.id}
            listKinds={['CONTRACT_SCAN', 'OTHER']}
            listTitle="Hợp đồng giấy"
          />
        </Modal>
      )}

      <label className="field filter">
        Trạng thái
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ContractStatus | '')}
        >
          <option value="">Tất cả</option>
          <option value="ACTIVE">Đang hiệu lực</option>
          <option value="ENDED">Đã kết thúc</option>
        </select>
      </label>

      {contracts === null ? (
        !error && <p>Đang tải...</p>
      ) : contracts.length === 0 ? (
        <p className="empty-state">Chưa có hợp đồng nào.</p>
      ) : (
        <div className="table-wrap">
          <table className="table-responsive contracts-table">
            <thead>
              <tr>
                <th>Phòng</th>
                <th>Người thuê</th>
                <th>Người ở cùng</th>
                <th>Trạng thái</th>
                <th className="num">Tiền phòng</th>
                <th className="num">Tiền cọc</th>
                <th className="num">Điện / nước ban đầu</th>
                <th>Cọc</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map((contract) => (
                <tr key={contract.id}>
                  <td data-label="Phòng">
                    <span className="flex items-center gap-1">
                      <RoomLink code={contract.roomCode} onOpen={onOpenRoom && (() => onOpenRoom(contract.roomId))} />
                      <IconButton label={`Giấy tờ hợp đồng ${contract.roomCode}`} onClick={() => setDocumentsContract(contract)}>
                        <FileText size={18} aria-hidden="true" />
                      </IconButton>
                    </span>
                  </td>
                  <td data-label="Người thuê" className="nowrap">
                    {contract.tenantName}
                  </td>
                  <td data-label="Người ở cùng">{contract.occupants.map((o) => o.fullName).join(', ')}</td>
                  <td data-label="Trạng thái">
                    {/* Trạng thái + nút Kết thúc, dưới là thời hạn — gộp một ô để bảng vừa màn hình laptop */}
                    <div className="contract-term">
                      <span className="flex items-center gap-2">
                        <span
                          className={`badge ${contract.status === 'ACTIVE' ? 'badge-success' : 'badge-muted'}`}
                        >
                          {statusLabels[contract.status]}
                        </span>
                        {contract.status === 'ACTIVE' && (
                          <IconButton label={`Kết thúc hợp đồng ${contract.roomCode}`} onClick={() => openEnd(contract)}>
                            <FileX2 size={18} aria-hidden="true" />
                          </IconButton>
                        )}
                      </span>
                      <span>
                        Từ <time dateTime={contract.startDate}>{formatDate(contract.startDate)}</time>
                      </span>
                      {contract.endDate ? (
                        <span>
                          Kết thúc <time dateTime={contract.endDate}>{formatDate(contract.endDate)}</time>
                        </span>
                      ) : (
                        contract.expectedEndDate && (
                          <span>
                            Dự kiến hết <time dateTime={contract.expectedEndDate}>{formatDate(contract.expectedEndDate)}</time>
                          </span>
                        )
                      )}
                    </div>
                  </td>
                  <td data-label="Tiền phòng" className="num">
                    {formatVnd(contract.monthlyRent)}
                  </td>
                  <td data-label="Tiền cọc" className="num">
                    {formatVnd(contract.deposit)}
                  </td>
                  <td data-label="Điện / nước ban đầu" className="num">
                    {`${contract.startElectricity} / ${contract.startWater}`}
                  </td>
                  <td data-label="Cọc">
                    {contract.status === 'ENDED' &&
                      (contract.depositRefundedDate ? (
                        // min-w-0 + wrap-anywhere: tên người nhận dài được xuống dòng, không làm tràn thẻ trên điện thoại
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="badge badge-success">Đã trả cọc</span>
                          <span className="min-w-0 wrap-anywhere">
                            {`${contract.depositRefundedToName}, ${formatDate(contract.depositRefundedDate)}`}
                          </span>
                          <IconButton
                            label={`Bỏ đánh dấu trả cọc hợp đồng ${contract.roomCode}`}
                            onClick={() => handleClearRefund(contract)}
                          >
                            <Undo2 size={18} aria-hidden="true" />
                          </IconButton>
                        </div>
                      ) : (
                        <div className="flex flex-nowrap items-center gap-2">
                          <span className="badge badge-muted">Chưa trả cọc</span>
                          <IconButton label={`Trả cọc hợp đồng ${contract.roomCode}`} onClick={() => openRefund(contract)}>
                            <HandCoins size={18} aria-hidden="true" />
                          </IconButton>
                        </div>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default ContractsPage
