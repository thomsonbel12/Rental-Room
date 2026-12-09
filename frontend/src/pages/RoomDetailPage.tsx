import { useEffect, useRef, useState } from 'react'
import { listAmenities, listRoomAmenities } from '../api/amenities'
import { listContracts, listLivingTenants } from '../api/contracts'
import { generateInvoices, listRoomInvoices, payInvoice } from '../api/invoices'
import { listReadings, saveReading } from '../api/readings'
import MeterPhotos from '../components/MeterPhotos'
import { getRoomFees, getVehicleFees, listRooms } from '../api/rooms'
import { getBillingSettings } from '../api/settings'
import { listTenants } from '../api/tenants'
import type {
  AmenityResponse,
  BillingSettingsResponse,
  ContractResponse,
  FeeItem,
  InvoiceSummary,
  Period,
  ReadingRow,
  RoomAmenityResponse,
  RoomResponse,
  TenantResponse,
} from '../api/types'
import ContractMembersCard from '../components/ContractMembersCard'
import RoomAmenitiesCard from '../components/RoomAmenitiesCard'
import RoomFeesCard from '../components/RoomFeesCard'
import RoomMaintenanceCard from '../components/RoomMaintenanceCard'
import { estimateBill } from '../lib/estimate'
import { formatDate, formatPeriod, formatVnd, isValidPeriod, previousPeriod } from '../lib/format'
import InvoiceDetail from './InvoiceDetail'
import MonthInput from '../components/MonthInput'

// Trang Chi tiết phòng: mọi việc của MỘT phòng ở một chỗ — thông tin, nhập chỉ số tháng,
// tạm tính, lập hoá đơn, thu tiền và lịch sử hoá đơn. Các trang theo tháng vẫn giữ nguyên.

interface RoomDetailPageProps {
  roomId: number
  initialPeriod?: Period
  onBack: () => void
  onOpenSettings: () => void
  // Mở trang Sửa chữa (link trong thẻ Sửa chữa)
  onOpenMaintenance?: () => void
}

type Message = { kind: 'error' | 'success' | 'warning'; lines: string[] }

// Chỉ số phải là số nguyên không âm (ô trống thì chưa kiểm tra)
function isInvalidReading(value: string): boolean {
  if (value === '') return false
  const n = Number(value)
  return !Number.isInteger(n) || n < 0
}

// Hợp đồng có hiệu lực trong tháng: bắt đầu trước/trong tháng và chưa kết thúc trước tháng.
// Ngày dạng 'YYYY-MM-DD' nên so 7 ký tự đầu với 'YYYY-MM' là so theo thời gian.
function contractInPeriod(contract: ContractResponse, period: Period): boolean {
  return (
    contract.startDate.slice(0, 7) <= period &&
    (contract.endDate === null || contract.endDate.slice(0, 7) >= period)
  )
}

function StatusBadge({ status }: { status: InvoiceSummary['status'] }) {
  return status === 'PAID' ? (
    <span className="badge badge-success">Đã thu</span>
  ) : (
    <span className="badge badge-muted">Chưa thu</span>
  )
}

interface MonthStepsProps {
  roomId: number
  roomCode: string
  period: Period
  row: ReadingRow
  rent: number
  settings: BillingSettingsResponse
  roomFees: FeeItem[]
  vehicleFees: FeeItem[] // phí xe của tháng, backend tính (cùng hàm dùng khi lập hoá đơn)
  invoice: InvoiceSummary | undefined
  onSaved: (row: ReadingRow, period: Period) => void
  onGenerated: () => void
  onPaid: (invoiceId: number) => void
  onViewInvoice: (invoiceId: number) => void
  onOpenSettings: () => void
}

// Ba bước của một tháng. Được gắn key theo tháng nên đổi tháng là có ô nhập mới, trống.
function MonthSteps(props: MonthStepsProps) {
  const { roomId, roomCode, period, row, rent, settings, roomFees, vehicleFees, invoice } = props
  const [electricity, setElectricity] = useState(row.electricity === null ? '' : String(row.electricity))
  const [water, setWater] = useState(row.water === null ? '' : String(row.water))
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<Message | null>(null)
  const [busy, setBusy] = useState(false)
  const [invoiceError, setInvoiceError] = useState('')

  const invalidNumber = isInvalidReading(electricity) || isInvalidReading(water)
  const incomplete = electricity === '' || water === ''
  const halfFilled = incomplete && (electricity !== '' || water !== '')
  const estimate =
    incomplete || invalidNumber
      ? null
      : estimateBill({
          previousElectricity: row.previousElectricity,
          previousWater: row.previousWater,
          electricity: Number(electricity),
          water: Number(water),
          settings,
          roomFees,
          vehicleFees,
          rent,
        })
  const decreased = !incomplete && !invalidNumber && estimate === null
  // Hoá đơn được lập theo chỉ số ĐÃ LƯU; nếu ô đang có số khác (vừa sửa, chưa lưu) thì bắt lưu trước,
  // để số trên hoá đơn đúng bằng số đang thấy trong phần tạm tính
  const readingSaved =
    row.electricity !== null &&
    row.water !== null &&
    electricity === String(row.electricity) &&
    water === String(row.water)

  async function handleSave() {
    setSaving(true)
    setSaveMessage(null)
    try {
      const response = await saveReading(roomId, period, { electricity: Number(electricity), water: Number(water) })
      props.onSaved(response.row, period)
      setSaveMessage(
        response.warnings.length > 0
          ? { kind: 'warning', lines: response.warnings }
          : { kind: 'success', lines: ['Đã lưu chỉ số'] },
      )
    } catch (e) {
      setSaveMessage({ kind: 'error', lines: [(e as Error).message] })
    } finally {
      setSaving(false)
    }
  }

  async function handleGenerate() {
    setBusy(true)
    setInvoiceError('')
    try {
      const response = await generateInvoices(period, roomId)
      if (response.skipped.length > 0) setInvoiceError(response.skipped[0].reason)
    } catch (e) {
      setInvoiceError((e as Error).message)
    } finally {
      setBusy(false)
      props.onGenerated() // tải lại lịch sử: có thể hoá đơn vừa được lập ở trang Hoá đơn
    }
  }

  async function handlePay(target: InvoiceSummary) {
    const message = `Xác nhận đã thu ${formatVnd(target.total)} của phòng ${roomCode} tháng ${formatPeriod(period)}?`
    if (!window.confirm(message)) return
    setBusy(true)
    setInvoiceError('')
    try {
      await payInvoice(target.id)
      props.onPaid(target.id)
    } catch (e) {
      setInvoiceError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ol className="steps">
      <li>
        <h3>Chỉ số điện nước</h3>
        <p className="text-sm text-ink-muted">
          Chỉ số cũ: điện {row.previousElectricity}, nước {row.previousWater}
        </p>
        <div className="form-grid">
          <label className="field">
            Chỉ số điện mới
            <input
              type="number"
              min="0"
              step="1"
              value={electricity}
              disabled={row.locked}
              onChange={(e) => setElectricity(e.target.value)}
            />
          </label>
          <label className="field">
            Chỉ số nước mới
            <input
              type="number"
              min="0"
              step="1"
              value={water}
              disabled={row.locked}
              onChange={(e) => setWater(e.target.value)}
            />
          </label>
          {!row.locked && (
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={saving || incomplete || invalidNumber || decreased}
                onClick={handleSave}
              >
                Lưu chỉ số
              </button>
            </div>
          )}
        </div>
        {row.locked && <p className="mt-3 text-sm text-ink-muted">Đã có hoá đơn tháng này, không sửa được chỉ số</p>}
        <div className="mt-3" role="group" aria-label="Ảnh đồng hồ">
          <h4 className="mb-1.5 text-[0.8125rem] font-semibold text-ink-muted">Ảnh đồng hồ</h4>
          <MeterPhotos readingId={row.readingId} roomCode={roomCode} locked={row.locked} />
        </div>
        {halfFilled && <p className="alert-error mt-3">Nhập đủ chỉ số điện và nước</p>}
        {invalidNumber && <p className="alert-error mt-3">Chỉ số phải là số nguyên không âm</p>}
        {saveMessage?.kind === 'error' && (
          <p role="alert" className="alert-error mt-3">
            {saveMessage.lines[0]}
          </p>
        )}
        {saveMessage &&
          saveMessage.kind !== 'error' &&
          saveMessage.lines.map((line) => (
            <p key={line} className={`mt-3 ${saveMessage.kind === 'warning' ? 'alert-warning' : 'alert-success'}`}>
              {line}
            </p>
          ))}
      </li>

      <li>
        <h3>Tạm tính</h3>
        {decreased ? (
          <p className="alert-error">Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ</p>
        ) : estimate === null ? (
          <p className="text-ink-muted">Nhập chỉ số để xem tạm tính</p>
        ) : (
          <div className="table-wrap">
            <table className="table-responsive" aria-label="Tạm tính">
              <thead>
                <tr>
                  <th>Khoản</th>
                  <th className="num">Số tiền</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td data-label="Khoản">Tiền phòng</td>
                  <td data-label="Số tiền" className="num">
                    {formatVnd(estimate.rent)}
                  </td>
                </tr>
                <tr>
                  <td data-label="Khoản">
                    Tiền điện ({Number(electricity) - row.previousElectricity} kWh × {formatVnd(settings.electricityPrice)})
                  </td>
                  <td data-label="Số tiền" className="num">
                    {formatVnd(estimate.electricity)}
                  </td>
                </tr>
                <tr>
                  <td data-label="Khoản">
                    Tiền nước ({Number(water) - row.previousWater} m³ × {formatVnd(settings.waterPrice)})
                  </td>
                  <td data-label="Số tiền" className="num">
                    {formatVnd(estimate.water)}
                  </td>
                </tr>
                {/* hai xe cùng loại không biển có thể trùng tên dòng, nên key kèm vị trí */}
                {estimate.fees.map((fee, index) => (
                  <tr key={`${index}-${fee.name}`}>
                    <td data-label="Khoản">{fee.name}</td>
                    <td data-label="Số tiền" className="num">
                      {formatVnd(fee.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} data-label="" className="totals">
                    <span>Tổng</span>
                    <span>{formatVnd(estimate.total)}</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="mt-3 text-sm text-ink-muted">
          Tạm tính, số tiền chính thức nằm trên hoá đơn.{' '}
          <button type="button" className="link-button no-print" onClick={props.onOpenSettings}>
            Sửa phí ở Cài đặt
          </button>
        </p>
      </li>

      <li>
        <h3>Hoá đơn</h3>
        {invoiceError && (
          <p role="alert" className="alert-error">
            {invoiceError}
          </p>
        )}
        {invoice ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="num text-base font-semibold">{formatVnd(invoice.total)}</span>
            <StatusBadge status={invoice.status} />
            <button type="button" className="btn btn-secondary" onClick={() => props.onViewInvoice(invoice.id)}>
              Xem hoá đơn
            </button>
            {invoice.status === 'UNPAID' && (
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => handlePay(invoice)}>
                Thu tiền
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !readingSaved}
              onClick={handleGenerate}
            >
              Lập hoá đơn
            </button>
            {!readingSaved && <span className="text-sm text-ink-muted">Lưu chỉ số trước khi lập hoá đơn</span>}
          </div>
        )}
      </li>
    </ol>
  )
}

function RoomDetailPage({ roomId, initialPeriod, onBack, onOpenSettings, onOpenMaintenance }: RoomDetailPageProps) {
  const [period, setPeriod] = useState<Period>(initialPeriod ?? previousPeriod())
  // Tháng đang mở; dùng để bỏ kết quả lưu của tháng đã đóng
  const periodRef = useRef(period)
  const [room, setRoom] = useState<RoomResponse | null>(null)
  const [contracts, setContracts] = useState<ContractResponse[]>([])
  const [settings, setSettings] = useState<BillingSettingsResponse | null>(null)
  const [history, setHistory] = useState<InvoiceSummary[] | null>(null)
  const [roomFees, setRoomFees] = useState<FeeItem[] | null>(null)
  const [catalog, setCatalog] = useState<AmenityResponse[] | null>(null)
  const [roomAmenities, setRoomAmenities] = useState<RoomAmenityResponse[] | null>(null)
  const [tenants, setTenants] = useState<TenantResponse[] | null>(null)
  // Người đang ở theo hợp đồng còn hiệu lực (mọi phòng): không gợi ý khi thêm người ở
  const [livingIds, setLivingIds] = useState<Set<number>>(new Set())
  // undefined: đang tải; null: phòng không có hợp đồng trong tháng (API không trả dòng nào)
  const [reading, setReading] = useState<ReadingRow | null | undefined>(undefined)
  // Phí xe của tháng đang xem; tải cùng lúc với chỉ số (đổi tháng thì đổi theo)
  const [vehicleFees, setVehicleFees] = useState<FeeItem[]>([])
  // Đếm số lần tải phí xe; kết quả về muộn của lần cũ bị bỏ
  const vehicleFeesRequest = useRef(0)
  const [error, setError] = useState('')
  const [viewInvoiceId, setViewInvoiceId] = useState<number | null>(null)

  useEffect(() => {
    let ignore = false
    Promise.all([
      listRooms(),
      listContracts(),
      getBillingSettings(),
      listRoomInvoices(roomId),
      getRoomFees(roomId),
      listAmenities(),
      listRoomAmenities(roomId),
      listTenants(),
      listLivingTenants(),
    ])
      .then(([rooms, allContracts, loadedSettings, invoices, fees, amenities, items, allTenants, living]) => {
        if (ignore) return
        const found = rooms.find((r) => r.id === roomId)
        if (!found) {
          setError('Không tìm thấy phòng')
          return
        }
        setRoom(found)
        setContracts(allContracts.filter((c) => c.roomId === roomId))
        setSettings(loadedSettings)
        setHistory(invoices)
        setRoomFees(fees)
        setCatalog(amenities)
        setRoomAmenities(items)
        setTenants(allTenants)
        setLivingIds(new Set(living.map((l) => l.tenantId)))
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [roomId])

  useEffect(() => {
    // ignore: bỏ kết quả của tháng cũ nếu người dùng đã đổi sang tháng khác
    let ignore = false
    // lần tải lại phí xe đang chờ (sau khi đổi người ở) là của lần tải trước, bỏ đi
    vehicleFeesRequest.current += 1
    Promise.all([listReadings(period), getVehicleFees(roomId, period)])
      .then(([rows, fees]) => {
        if (ignore) return
        setVehicleFees(fees)
        setReading(rows.find((r) => r.roomId === roomId) ?? null)
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [roomId, period])

  function handlePeriodChange(value: string) {
    if (!isValidPeriod(value)) return
    setReading(undefined)
    // bắt đầu tải tháng mới: lỗi của tháng trước (vd không tải được phí xe) không còn đúng nữa
    setError('')
    periodRef.current = value
    setPeriod(value)
  }

  function handleSaved(saved: ReadingRow, savedPeriod: Period) {
    if (savedPeriod !== periodRef.current) return
    setReading(saved)
  }

  function reloadHistory() {
    listRoomInvoices(roomId)
      .then(setHistory)
      .catch((e: Error) => setError(e.message))
  }

  // Tải lại phí xe của tháng đang xem. Chỉ nhận kết quả của lần gọi mới nhất và khi vẫn đang xem đúng tháng đó.
  function reloadVehicleFees() {
    const requestedPeriod = periodRef.current
    const request = ++vehicleFeesRequest.current
    const isCurrent = () => request === vehicleFeesRequest.current && requestedPeriod === periodRef.current
    getVehicleFees(roomId, requestedPeriod)
      .then((fees) => {
        if (isCurrent()) setVehicleFees(fees)
      })
      .catch((e: Error) => {
        if (isCurrent()) setError(e.message)
      })
  }

  // Người ở đổi (thêm, dọn đi, chuyển giao, hoàn tác): thay hợp đồng, tải lại danh sách người đang ở
  // và phí xe (xe của người vào / ra làm đổi phí xe của phòng — tạm tính phải khớp hoá đơn sẽ lập)
  function handleMembersChanged(updated: ContractResponse) {
    setContracts((current) => current.map((c) => (c.id === updated.id ? updated : c)))
    listLivingTenants()
      .then((living) => setLivingIds(new Set(living.map((l) => l.tenantId))))
      .catch((e: Error) => setError(e.message))
    reloadVehicleFees()
  }

  function handlePaid(invoiceId: number) {
    setHistory((current) => current?.map((i) => (i.id === invoiceId ? { ...i, status: 'PAID' } : i)) ?? null)
  }

  if (viewInvoiceId !== null) {
    return (
      <InvoiceDetail
        invoiceId={viewInvoiceId}
        onBack={() => {
          setViewInvoiceId(null)
          reloadHistory() // có thể đã thu tiền ngay trong trang hoá đơn
        }}
      />
    )
  }

  const activeContract = contracts.find((c) => c.status === 'ACTIVE')
  const monthContract = contracts.find((c) => contractInPeriod(c, period))
  const rent = monthContract?.monthlyRent ?? room?.monthlyRent ?? 0
  const monthInvoice = history?.find((i) => i.period === period)

  return (
    <section>
      <div className="page-header">
        <div className="flex flex-wrap items-center gap-2">
          <h1>{room ? `Phòng ${room.code}` : 'Chi tiết phòng'}</h1>
          {room?.hasDebt && <span className="badge badge-warning">Còn nợ</span>}
        </div>
        <button type="button" className="btn btn-secondary no-print" onClick={onBack}>
          Quay lại
        </button>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {room && (
        <div className="card">
          <h2>Thông tin phòng</h2>
          {activeContract ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-ink-muted">Trạng thái</dt>
              <dd>
                <span className="badge badge-success">Đang thuê</span>
              </dd>
              <dt className="text-ink-muted">Người thuê</dt>
              <dd>{activeContract.tenantName}</dd>
              <dt className="text-ink-muted">Bắt đầu</dt>
              <dd>{formatDate(activeContract.startDate)}</dd>
              <dt className="text-ink-muted">Giá phòng</dt>
              <dd className="num">{formatVnd(activeContract.monthlyRent)}</dd>
              <dt className="text-ink-muted">Tiền cọc</dt>
              <dd className="num">{formatVnd(activeContract.deposit)}</dd>
            </dl>
          ) : (
            <>
              <p>
                <span className="badge badge-muted">Trống</span>{' '}
                <span className="num">Giá phòng {formatVnd(room.monthlyRent)}</span>
              </p>
              <p className="mb-0 text-ink-muted">Phòng đang trống. Tạo hợp đồng ở trang Hợp đồng.</p>
            </>
          )}
        </div>
      )}

      {room && activeContract && tenants && (
        <ContractMembersCard
          contract={activeContract}
          tenants={tenants}
          livingIds={livingIds}
          onChanged={handleMembersChanged}
        />
      )}

      {room && roomFees && <RoomFeesCard roomId={roomId} fees={roomFees} onSaved={setRoomFees} />}

      {room && catalog && roomAmenities && (
        <RoomAmenitiesCard roomId={roomId} catalog={catalog} items={roomAmenities} onOpenSettings={onOpenSettings} />
      )}

      {room && <RoomMaintenanceCard roomId={roomId} roomCode={room.code} onOpenMaintenance={onOpenMaintenance} />}

      <div className="card">
        <div className="page-header">
          <h2 className="mb-0">Tháng {formatPeriod(period)}</h2>
          <label className="field filter mb-0">
            Tháng
            <MonthInput value={period} onChange={handlePeriodChange} />
          </label>
        </div>
        {reading === undefined || !room || !settings || !roomFees ? (
          !error && <p>Đang tải...</p>
        ) : reading === null ? (
          <p className="mb-0 text-ink-muted">Tháng này phòng không có hợp đồng, không cần nhập chỉ số</p>
        ) : (
          <MonthSteps
            key={period}
            roomId={roomId}
            roomCode={room.code}
            period={period}
            row={reading}
            rent={rent}
            settings={settings}
            roomFees={roomFees}
            vehicleFees={vehicleFees}
            invoice={monthInvoice}
            onSaved={handleSaved}
            onGenerated={reloadHistory}
            onPaid={handlePaid}
            onViewInvoice={setViewInvoiceId}
            onOpenSettings={onOpenSettings}
          />
        )}
      </div>

      <div className="card">
        <h2>Lịch sử hoá đơn</h2>
        {history === null ? (
          !error && <p>Đang tải...</p>
        ) : history.length === 0 ? (
          <p className="mb-0 text-ink-muted">Phòng chưa có hoá đơn nào</p>
        ) : (
          <div className="table-wrap">
            <table className="table-responsive" aria-label="Lịch sử hoá đơn">
              <thead>
                <tr>
                  <th>Tháng</th>
                  <th className="num">Tổng tiền</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {history.map((invoice) => (
                  <tr key={invoice.id}>
                    <td data-label="Tháng">{formatPeriod(invoice.period)}</td>
                    <td data-label="Tổng tiền" className="num">
                      {formatVnd(invoice.total)}
                    </td>
                    <td data-label="Trạng thái">
                      <StatusBadge status={invoice.status} />
                    </td>
                    <td data-label="" className="actions">
                      <button type="button" className="btn btn-secondary" onClick={() => setViewInvoiceId(invoice.id)}>
                        Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

export default RoomDetailPage
