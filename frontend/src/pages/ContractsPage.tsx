import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { createContract, endContract, listContracts } from '../api/contracts'
import { listRooms } from '../api/rooms'
import { listTenants } from '../api/tenants'
import type {
  ContractResponse,
  ContractStatus,
  RoomResponse,
  TenantResponse,
} from '../api/types'
import RoomLink from '../components/RoomLink'
import { formatDate, formatVnd } from '../lib/format'
import type { OpenRoom } from '../navigation'
import MoneyInput from '../components/MoneyInput'
import DateInput from '../components/DateInput'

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

function ContractsPage({ onOpenRoom }: { onOpenRoom?: OpenRoom }) {
  const [contracts, setContracts] = useState<ContractResponse[] | null>(null)
  const [rooms, setRooms] = useState<RoomResponse[]>([])
  const [tenants, setTenants] = useState<TenantResponse[]>([])
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState<ContractStatus | ''>('')
  const [endDates, setEndDates] = useState<Record<number, string>>({})

  const [roomId, setRoomId] = useState('')
  const [tenantId, setTenantId] = useState('')
  const [startDate, setStartDate] = useState(today())
  const [expectedEndDate, setExpectedEndDate] = useState('')
  const [monthlyRent, setMonthlyRent] = useState('')
  const [deposit, setDeposit] = useState('')
  const [startElectricity, setStartElectricity] = useState('')
  const [startWater, setStartWater] = useState('')
  const [occupantIds, setOccupantIds] = useState<number[]>([])

  async function reload() {
    setContracts(await listContracts(statusFilter || undefined))
  }

  useEffect(() => {
    listContracts(statusFilter || undefined)
      .then(setContracts)
      .catch((e: Error) => setError(e.message))
  }, [statusFilter])

  useEffect(() => {
    Promise.all([listRooms(), listTenants()])
      .then(([loadedRooms, loadedTenants]) => {
        setRooms(loadedRooms)
        setTenants(loadedTenants)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  // Người đang ở theo một hợp đồng còn hiệu lực (đứng tên hoặc ở cùng) không được chọn làm người ở cùng nữa.
  // Khi lọc "Đã kết thúc" thì danh sách không có hợp đồng hiệu lực — backend vẫn chặn (409) nên chỉ là gợi ý.
  const livingIds = new Set(
    (contracts ?? [])
      .filter((c) => c.status === 'ACTIVE')
      .flatMap((c) => [c.tenantId, ...c.occupants.map((o) => o.id)]),
  )
  const occupantCandidates = tenants.filter((t) => String(t.id) !== tenantId && !livingIds.has(t.id))

  function handleTenantChange(value: string) {
    setTenantId(value)
    // người đứng tên không đồng thời là người ở cùng
    setOccupantIds((current) => current.filter((id) => String(id) !== value))
  }

  function toggleOccupant(id: number, checked: boolean) {
    setOccupantIds((current) => (checked ? [...current, id] : current.filter((x) => x !== id)))
  }

  function handleRoomChange(value: string) {
    setRoomId(value)
    const room = rooms.find((r) => r.id === Number(value))
    if (room) setMonthlyRent(String(room.monthlyRent))
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    try {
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
      await reload()
      setRoomId('')
      setTenantId('')
      setMonthlyRent('')
      setDeposit('')
      setStartElectricity('')
      setStartWater('')
      setExpectedEndDate('')
      setOccupantIds([])
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function handleEnd(contract: ContractResponse) {
    const endDate = endDates[contract.id] ?? today()
    if (!window.confirm(`Kết thúc hợp đồng phòng ${contract.roomCode} ngày ${formatDate(endDate)}?`)) return
    try {
      await endContract(contract.id, endDate)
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
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      <form className="card form-grid" onSubmit={handleCreate}>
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
          {occupantCandidates.length === 0 ? (
            <p className="mb-0 text-ink-muted">Không còn người thuê nào khác để chọn (thêm ở trang Người thuê).</p>
          ) : (
            occupantCandidates.map((t) => (
              <label key={t.id} className="checkbox">
                <input
                  type="checkbox"
                  checked={occupantIds.includes(t.id)}
                  onChange={(e) => toggleOccupant(t.id, e.target.checked)}
                />
                {t.fullName}
              </label>
            ))
          )}
        </fieldset>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            Tạo hợp đồng
          </button>
        </div>
      </form>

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
          <table className="table-responsive">
            <thead>
              <tr>
                <th>Phòng</th>
                <th>Người thuê</th>
                <th>Người ở cùng</th>
                <th>Ngày bắt đầu</th>
                <th>Hết hạn dự kiến</th>
                <th>Ngày kết thúc</th>
                <th className="num">Tiền phòng</th>
                <th className="num">Tiền cọc</th>
                <th className="num">Điện ban đầu</th>
                <th className="num">Nước ban đầu</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {contracts.map((contract) => (
                <tr key={contract.id}>
                  <td data-label="Phòng">
                    <RoomLink code={contract.roomCode} onOpen={onOpenRoom && (() => onOpenRoom(contract.roomId))} />
                  </td>
                  <td data-label="Người thuê">{contract.tenantName}</td>
                  <td data-label="Người ở cùng">{contract.occupants.map((o) => o.fullName).join(', ')}</td>
                  <td data-label="Ngày bắt đầu" className="nowrap">{formatDate(contract.startDate)}</td>
                  <td data-label="Hết hạn dự kiến" className="nowrap">
                    {contract.expectedEndDate ? formatDate(contract.expectedEndDate) : ''}
                  </td>
                  <td data-label="Ngày kết thúc" className="nowrap">{contract.endDate ? formatDate(contract.endDate) : ''}</td>
                  <td data-label="Tiền phòng" className="num">
                    {formatVnd(contract.monthlyRent)}
                  </td>
                  <td data-label="Tiền cọc" className="num">
                    {formatVnd(contract.deposit)}
                  </td>
                  <td data-label="Điện ban đầu" className="num">
                    {contract.startElectricity}
                  </td>
                  <td data-label="Nước ban đầu" className="num">
                    {contract.startWater}
                  </td>
                  <td data-label="Trạng thái">
                    <span
                      className={`badge ${contract.status === 'ACTIVE' ? 'badge-success' : 'badge-muted'}`}
                    >
                      {statusLabels[contract.status]}
                    </span>
                  </td>
                  <td data-label="" className="actions">
                    {contract.status === 'ACTIVE' && (
                      // Điện thoại: ô ngày chiếm cả dòng, nút xuống dòng dưới; từ sm: cùng một dòng
                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
                        <div className="w-full sm:w-auto">
                          <DateInput
                            aria-label={`Ngày kết thúc hợp đồng ${contract.roomCode}`}
                            max={today()}
                            value={endDates[contract.id] ?? today()}
                            onChange={(iso) => setEndDates({ ...endDates, [contract.id]: iso })}
                          />
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary whitespace-nowrap"
                          onClick={() => handleEnd(contract)}
                        >
                          Kết thúc
                        </button>
                      </div>
                    )}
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
