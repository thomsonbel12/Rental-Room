import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  DoorOpen,
  FilePlus,
  Hourglass,
  Motorbike,
  ReceiptText,
  Scale,
  UserRoundCheck,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { listContracts } from '../api/contracts'
import { listExpenses } from '../api/expenses'
import { listInvoices } from '../api/invoices'
import { listMaintenance } from '../api/maintenance'
import { listReadings } from '../api/readings'
import { listResidents } from '../api/residents'
import { listRooms } from '../api/rooms'
import { listCurrentVehicles } from '../api/vehicles'
import type {
  ContractResponse,
  CurrentVehicleResponse,
  ExpenseResponse,
  InvoiceSummary,
  MaintenanceResponse,
  Period,
  ReadingRow,
  ResidentResponse,
  RoomResponse,
} from '../api/types'
import RevenueChart from '../components/RevenueChart'
import RoomLink from '../components/RoomLink'
import {
  buildTodo,
  expiringContracts,
  movesInPeriod,
  olderUnpaid,
  recentPeriods,
  revenueByMonth,
  roomBoard,
  profitAndLoss,
  summarizeMoney,
  summarizeRooms,
  type RoomState,
} from '../lib/dashboard'
import { formatDate, formatPeriod, formatVnd, isValidPeriod, previousPeriod, todayIso } from '../lib/format'
import { isUnfinished, placeLabel } from '../lib/maintenance'
import { residencesToRenew, summarizeResidents } from '../lib/residents'
import ResidenceBadge from '../components/ResidenceBadge'
import TenantLink from '../components/TenantLink'
import { summarizeVehicles } from '../lib/vehicles'
import type { OpenRoom, PageKey } from '../navigation'
import MonthInput from '../components/MonthInput'

const MONTHS_OF_REVENUE = 6
const EXPIRING_WITHIN_DAYS = 30
// Số việc sửa chữa chưa xong hiện tên ở Việc cần làm (còn lại ghi "và N việc khác")
const MAINTENANCE_SHOWN = 5
// Số người cần lo tạm trú hiện ở Việc cần làm (còn lại ghi "và N người khác")
const RESIDENCE_SHOWN = 5

interface DashboardData {
  rooms: RoomResponse[]
  contracts: ContractResponse[]
  readings: ReadingRow[]
  periods: Period[]
  invoicesByPeriod: Record<Period, InvoiceSummary[]>
  expenses: ExpenseResponse[]
}

// Hiện tại (không theo tháng): người đang ở và xe của họ — tải riêng một lần, lỗi chỉ hiện trong 2 ô của chúng
type CurrentData =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; residents: ResidentResponse[]; vehicles: CurrentVehicleResponse[] }

// Việc sửa chữa chưa xong (không theo tháng) — tải riêng một lần, lỗi chỉ hiện trong nhóm của nó ở Việc cần làm
type MaintenanceData =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; unfinished: MaintenanceResponse[] }

const ROOM_STATES: Record<RoomState, { label: string; icon: typeof CircleCheck }> = {
  vacant: { label: 'Trống', icon: CircleDashed },
  notInvoiced: { label: 'Chưa lập HĐ', icon: FilePlus },
  unpaid: { label: 'Chưa thu', icon: CircleAlert },
  paid: { label: 'Đã thu', icon: CircleCheck },
}


function daysLeftText(daysLeft: number): string {
  if (daysLeft < 0) return `Quá hạn ${-daysLeft} ngày`
  if (daysLeft === 0) return 'Hết hạn hôm nay'
  return `Còn ${daysLeft} ngày`
}

function DashboardPage({
  initialPeriod,
  onOpenRoom,
  onNavigate,
}: {
  initialPeriod?: Period
  onOpenRoom?: OpenRoom
  // Mở trang khác (ô Người đang ở / Xe trong trọ)
  onNavigate?: (key: PageKey) => void
}) {
  const [period, setPeriod] = useState<Period>(initialPeriod ?? previousPeriod())
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const [current, setCurrent] = useState<CurrentData>({ state: 'loading' })
  const [maintenance, setMaintenance] = useState<MaintenanceData>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    listMaintenance()
      .then((list) => {
        if (!cancelled) setMaintenance({ state: 'ready', unfinished: list.filter(isUnfinished) })
      })
      .catch((e: Error) => {
        if (!cancelled) setMaintenance({ state: 'error', message: e.message })
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([listResidents(), listCurrentVehicles()])
      .then(([residents, vehicles]) => {
        if (!cancelled) setCurrent({ state: 'ready', residents, vehicles })
      })
      .catch((e: Error) => {
        if (!cancelled) setCurrent({ state: 'error', message: e.message })
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    // Đổi tháng nhanh: kết quả của tháng cũ về muộn thì bỏ qua
    let cancelled = false
    const periods = recentPeriods(period, MONTHS_OF_REVENUE)
    Promise.all([
      listRooms(),
      listContracts(),
      listReadings(period),
      Promise.all(periods.map((p) => listInvoices(p))),
      listExpenses(period),
    ])
      .then(([rooms, contracts, readings, invoiceLists, expenses]) => {
        if (cancelled) return
        const invoicesByPeriod = Object.fromEntries(periods.map((p, i) => [p, invoiceLists[i]]))
        setData({ rooms, contracts, readings, periods, invoicesByPeriod, expenses })
        setError('')
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [period])

  function handlePeriodChange(value: string) {
    if (!isValidPeriod(value)) return
    setData(null)
    setPeriod(value)
  }

  const openRoom = onOpenRoom && ((roomId: number) => onOpenRoom(roomId, period))

  return (
    <div>
      <div className="page-header page-header-month">
        <h1>Tổng quan</h1>
        <label className="field w-48">
          Tháng
          <MonthInput value={period} onChange={handlePeriodChange} />
        </label>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {data === null ? (
        !error && <p>Đang tải...</p>
      ) : (
        <DashboardBody
          data={data}
          current={current}
          maintenance={maintenance}
          period={period}
          openRoom={openRoom}
          onNavigate={onNavigate}
        />
      )}
    </div>
  )
}

function DashboardBody({
  data,
  current,
  maintenance,
  period,
  openRoom,
  onNavigate,
}: {
  data: DashboardData
  current: CurrentData
  maintenance: MaintenanceData
  period: Period
  openRoom?: (roomId: number) => void
  onNavigate?: (key: PageKey) => void
}) {
  const invoices = data.invoicesByPeriod[period] ?? []
  const roomStats = summarizeRooms(data.rooms, data.readings)
  const money = summarizeMoney(invoices)
  const result = profitAndLoss(invoices, data.expenses)
  const todo = buildTodo(data.readings, invoices)
  const board = roomBoard(data.rooms, data.readings, invoices)
  const expiring = expiringContracts(data.contracts, todayIso(), EXPIRING_WITHIN_DAYS)
  const moves = movesInPeriod(data.contracts, period)
  const debts = olderUnpaid(data.periods, data.invoicesByPeriod, period)
  const open = (roomId: number) => openRoom && (() => openRoom(roomId))
  const people = current.state === 'ready' ? summarizeResidents(current.residents) : null
  const vehicles = current.state === 'ready' ? summarizeVehicles(current.vehicles) : null
  // Ô Người đang ở / Xe khi chưa có số: đang tải hoặc lỗi (chỉ trong 2 ô này)
  const currentNote =
    current.state === 'error' ? (
      <p className="stat-note text-danger">{current.message}</p>
    ) : (
      <p className="stat-note">Đang tải...</p>
    )
  const goTo = (key: PageKey) => onNavigate && (() => onNavigate(key))

  return (
    <>
      <section aria-label="Số liệu tháng" className="stat-grid">
        <Stat
          label="Phòng có người thuê"
          icon={DoorOpen}
          tone="blue"
          value={`${roomStats.occupied}/${roomStats.total}`}
          extra={
            <div
              className="meter"
              role="meter"
              aria-label="Tỷ lệ lấp đầy"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={roomStats.occupancyPercent}
            >
              <span style={{ width: `${roomStats.occupancyPercent}%` }} />
            </div>
          }
        >
          <p className="stat-note">Lấp đầy {roomStats.occupancyPercent}%</p>
          {roomStats.vacant > 0 && (
            <p className="stat-note">Phòng trống bỏ lỡ {formatVnd(roomStats.vacantRent)}/tháng</p>
          )}
        </Stat>
        <Stat
          label="Người đang ở"
          icon={UserRoundCheck}
          tone="blue"
          value={people ? `${people.people} người` : '–'}
          link={{ label: 'Xem danh sách người đang ở', onOpen: goTo('residents') }}
        >
          {people ? <p className="stat-note">trong {people.rooms} phòng</p> : currentNote}
        </Stat>
        <Stat
          label="Xe trong trọ"
          icon={Motorbike}
          tone="neutral"
          value={vehicles ? `${vehicles.total} xe` : '–'}
          link={{ label: 'Xem danh sách xe trong trọ', onOpen: goTo('vehicles') }}
        >
          {vehicles ? (
            <>
              <p className="stat-note">
                {vehicles.total === 0 ? 'Chưa có xe nào' : <NoBreakParts parts={vehicles.byTypeParts} />}
              </p>
              <p className="stat-note">
                Phí gửi <span className="whitespace-nowrap">{formatVnd(vehicles.monthlyFee)}/tháng</span>
              </p>
            </>
          ) : (
            currentNote
          )}
        </Stat>
        <Stat label="Đã lập hoá đơn" icon={ReceiptText} tone="teal" value={formatVnd(money.billed)}>
          <p className="stat-note">
            {invoices.length} hoá đơn tháng {formatPeriod(period)}
          </p>
        </Stat>
        <Stat label="Đã thu" icon={Wallet} tone="green" value={formatVnd(money.collected)}>
          <p className="stat-note">{money.collectedPercent}% số tiền đã lập</p>
        </Stat>
        <Stat label="Còn phải thu" icon={Hourglass} tone="amber" value={formatVnd(money.outstanding)}>
          <p className="stat-note">{todo.unpaid.length} hoá đơn chưa thu</p>
        </Stat>
        <Stat label="Lãi / lỗ" icon={Scale} tone="neutral" value={formatVnd(result.profit)}>
          <p className="stat-note">
            Tiền đã thu của hoá đơn tháng {formatPeriod(period)} trừ chi trong tháng {formatVnd(result.spent)}
          </p>
        </Stat>
      </section>

      <div className="dashboard-grid">
        <section className="card" aria-labelledby="dash-todo">
          <h2 id="dash-todo">Việc cần làm</h2>
          <TodoGroup title="Chưa nhập chỉ số" count={todo.missingReadings.length}>
            {todo.missingReadings.map((r) => (
              <li key={r.roomId}>
                <RoomLink code={r.roomCode} onOpen={open(r.roomId)} />
              </li>
            ))}
          </TodoGroup>
          <TodoGroup title="Chưa lập hoá đơn" count={todo.notInvoiced.length}>
            {todo.notInvoiced.map((r) => (
              <li key={r.roomId}>
                <RoomLink code={r.roomCode} onOpen={open(r.roomId)} />
              </li>
            ))}
          </TodoGroup>
          <TodoGroup title="Chưa thu tiền" count={todo.unpaid.length}>
            {todo.unpaid.map((i) => (
              <li key={i.id}>
                <RoomLink code={i.roomCode} onOpen={open(i.roomId)} />{' '}
                <span className="text-ink-muted tabular-nums">{formatVnd(i.total)}</span>
              </li>
            ))}
          </TodoGroup>
          <MaintenanceTodo maintenance={maintenance} onOpen={goTo('maintenance')} />
          <ResidenceTodo current={current} openRoom={open} onOpen={goTo('residents')} />
        </section>

        <section className="card" aria-labelledby="dash-board">
          <h2 id="dash-board">Sơ đồ phòng</h2>
          {board.length === 0 ? (
            <p className="mb-0 text-ink-muted">Chưa có phòng nào.</p>
          ) : (
            <ul className="room-board">
              {board.map(({ room, state }) => {
                const { label, icon: Icon } = ROOM_STATES[state]
                return (
                  <li key={room.id}>
                    <button
                      type="button"
                      className={`room-tile room-tile-${state} w-full`}
                      onClick={() => openRoom?.(room.id)}
                      disabled={!openRoom}
                    >
                      <span className="room-tile-code">{room.code}</span>
                      <span className="room-tile-state">
                        <Icon aria-hidden="true" className="size-4" />
                        {label}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="dash-revenue">
        <h2 id="dash-revenue">Doanh thu {MONTHS_OF_REVENUE} tháng</h2>
        <RevenueChart months={revenueByMonth(data.periods, data.invoicesByPeriod)} current={period} />
      </section>

      <div className="dashboard-grid">
        <section className="card" aria-labelledby="dash-expiring">
          <h2 id="dash-expiring">Hợp đồng sắp hết hạn</h2>
          {expiring.length === 0 ? (
            <p className="mb-0 text-ink-muted">Không có hợp đồng nào hết hạn trong {EXPIRING_WITHIN_DAYS} ngày tới.</p>
          ) : (
            <div className="table-wrap mb-0">
              <table className="table-responsive">
                <thead>
                  <tr>
                    <th>Phòng</th>
                    <th>Người thuê</th>
                    <th>Hết hạn dự kiến</th>
                    <th>Còn lại</th>
                  </tr>
                </thead>
                <tbody>
                  {expiring.map(({ contract, daysLeft }) => (
                    <tr key={contract.id}>
                      <td data-label="Phòng">
                        <RoomLink code={contract.roomCode} onOpen={open(contract.roomId)} />
                      </td>
                      <td data-label="Người thuê">{contract.tenantName}</td>
                      <td data-label="Hết hạn dự kiến" className="nowrap">{formatDate(contract.expectedEndDate as string)}</td>
                      <td data-label="Còn lại">
                        <span className={`badge ${daysLeft < 0 ? 'badge-warning' : 'badge-muted'}`}>
                          {daysLeftText(daysLeft)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="dash-moves">
          <h2 id="dash-moves">Chuyển vào / chuyển đi tháng {formatPeriod(period)}</h2>
          <TodoGroup title="Chuyển vào" count={moves.movedIn.length}>
            {moves.movedIn.map((c) => (
              <li key={c.id}>
                <RoomLink code={c.roomCode} onOpen={open(c.roomId)} /> {c.tenantName}, {formatDate(c.startDate)}
              </li>
            ))}
          </TodoGroup>
          <TodoGroup title="Chuyển đi" count={moves.movedOut.length}>
            {moves.movedOut.map((c) => (
              <li key={c.id}>
                <RoomLink code={c.roomCode} onOpen={open(c.roomId)} /> {c.tenantName}, {formatDate(c.endDate as string)}
              </li>
            ))}
          </TodoGroup>
        </section>
      </div>

      <section className="card" aria-labelledby="dash-debts">
        <h2 id="dash-debts">Nợ các tháng trước</h2>
        {debts.length === 0 ? (
          <p className="mb-0 text-ink-muted">Không còn hoá đơn nào chưa thu từ các tháng trước.</p>
        ) : (
          <div className="table-wrap mb-0">
            <table className="table-responsive">
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th>Tháng</th>
                  <th>Người thuê</th>
                  <th className="num">Số tiền</th>
                </tr>
              </thead>
              <tbody>
                {debts.map((i) => (
                  <tr key={i.id}>
                    <td data-label="Phòng">
                      <RoomLink code={i.roomCode} onOpen={open(i.roomId)} />
                    </td>
                    <td data-label="Tháng">{formatPeriod(i.period)}</td>
                    <td data-label="Người thuê">{i.tenantName}</td>
                    <td data-label="Số tiền" className="num">
                      {formatVnd(i.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}

// Một ô số liệu: nhãn + icon (trang trí, màu theo `tone`), số lớn, phần thêm (vd thanh tỷ lệ), ghi chú ở chân ô.
// link: cả ô bấm được để mở trang danh sách đứng sau con số. Nút thật là nhãn (.stat-open, tên đọc = link.label);
// ::after của nó phủ cả ô nên bấm chỗ nào trong ô cũng mở.
function Stat({
  label,
  icon: Icon,
  tone,
  value,
  extra,
  link,
  children,
}: {
  label: string
  icon: LucideIcon
  tone: 'blue' | 'teal' | 'green' | 'amber' | 'neutral'
  value: string
  extra?: React.ReactNode
  link?: { label: string; onOpen?: () => void }
  children: React.ReactNode
}) {
  const linked = link?.onOpen !== undefined
  return (
    <div className={linked ? 'stat stat-link' : 'stat'}>
      <div className="stat-head">
        <p className="stat-label">
          {link?.onOpen ? (
            <button type="button" className="stat-open" aria-label={link.label} title={link.label} onClick={link.onOpen}>
              {label}
            </button>
          ) : (
            label
          )}
        </p>
        <span className={`stat-icon stat-icon-${tone}`}>
          <Icon aria-hidden="true" />
        </span>
      </div>
      <div className="stat-main">
        <p className="stat-value">{value}</p>
      </div>
      {/* Luôn có (kể cả rỗng) để ô đủ 4 phần, thẳng hàng với các ô bên cạnh — xem .stat trong index.css */}
      <div className="stat-extra">{extra}</div>
      <div className="stat-foot">{children}</div>
    </div>
  )
}

// 'A · B · C', mỗi phần không bị ngắt dòng ở giữa (chỉ xuống dòng ở chỗ ' · ')
function NoBreakParts({ parts }: { parts: string[] }) {
  return parts.map((part, i) => (
    <Fragment key={part}>
      {i > 0 && ' · '}
      <span className="whitespace-nowrap">{part}</span>
    </Fragment>
  ))
}

// Nhóm "Sửa chữa chưa xong": vài việc đầu (chữ thường) + một nút mở trang Sửa chữa.
// Đang tải / lỗi giống ô Người đang ở: số thành "–", ghi chú (lỗi màu --danger) chỉ trong nhóm này.
function MaintenanceTodo({ maintenance, onOpen }: { maintenance: MaintenanceData; onOpen?: () => void }) {
  const title = 'Sửa chữa chưa xong'
  if (maintenance.state !== 'ready') {
    return (
      <div className="todo-group">
        <h3>{title} (–)</h3>
        <p className={`mb-0 ${maintenance.state === 'error' ? 'text-danger' : 'text-ink-muted'}`}>
          {maintenance.state === 'error' ? maintenance.message : 'Đang tải...'}
        </p>
      </div>
    )
  }
  const { unfinished } = maintenance
  const more = unfinished.length - MAINTENANCE_SHOWN
  return (
    <TodoGroup title={title} count={unfinished.length}>
      {unfinished.slice(0, MAINTENANCE_SHOWN).map((m) => (
        <li key={m.id}>
          {placeLabel(m)}: {m.title}
        </li>
      ))}
      {more > 0 && <li className="text-ink-muted">và {more} việc khác</li>}
      {onOpen && (
        <li className="basis-full">
          <button type="button" className="link-button" onClick={onOpen}>
            Xem tất cả sửa chữa
          </button>
        </li>
      )}
    </TodoGroup>
  )
}

// Nhóm "Tạm trú cần gia hạn": người đang ở có tạm trú hết hạn / sắp hết / chưa đăng ký (residencesToRenew),
// mỗi người một dòng (tên mở Hồ sơ · phòng · nhãn tạm trú), tối đa RESIDENCE_SHOWN người + nút mở trang Người đang ở.
// Dùng chung dữ liệu với ô Người đang ở nên đang tải / lỗi giống ô đó, chỉ trong nhóm này.
function ResidenceTodo({
  current,
  openRoom,
  onOpen,
}: {
  current: CurrentData
  openRoom: (roomId: number) => (() => void) | undefined
  onOpen?: () => void
}) {
  const title = 'Tạm trú cần gia hạn'
  if (current.state !== 'ready') {
    return (
      <div className="todo-group">
        <h3>{title} (–)</h3>
        <p className={`mb-0 ${current.state === 'error' ? 'text-danger' : 'text-ink-muted'}`}>
          {current.state === 'error' ? current.message : 'Đang tải...'}
        </p>
      </div>
    )
  }
  const list = residencesToRenew(current.residents, todayIso())
  const more = list.length - RESIDENCE_SHOWN
  return (
    // Nhãn tạm trú cao hơn dòng chữ nên giãn dòng thêm (gap-y-2) cho bằng mắt các nhóm khác;
    // "tên · phòng" đi liền nhau, hẹp thì cả nhãn xuống dòng dưới
    <TodoGroup title={title} count={list.length} listClassName="gap-y-2">
      {list.slice(0, RESIDENCE_SHOWN).map((r) => (
        <li key={`${r.tenantId}-${r.contractId}`} className="flex basis-full flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            <TenantLink tenantId={r.tenantId} name={r.fullName} />
            {' · '}
            <RoomLink code={r.roomCode} onOpen={openRoom(r.roomId)} />
          </span>{' '}
          <ResidenceBadge until={r.temporaryResidenceUntil} />
        </li>
      ))}
      {more > 0 && <li className="text-ink-muted">và {more} người khác</li>}
      {onOpen && (
        <li className="basis-full">
          <button type="button" className="link-button" onClick={onOpen}>
            Xem người đang ở
          </button>
        </li>
      )}
    </TodoGroup>
  )
}

function TodoGroup({
  title,
  count,
  listClassName,
  children,
}: {
  title: string
  count: number
  listClassName?: string
  children: React.ReactNode
}) {
  return (
    <div className="todo-group">
      <h3>
        {title} ({count})
      </h3>
      {count === 0 ? <p className="mb-0 text-ink-muted">Không có</p> : <ul className={listClassName}>{children}</ul>}
    </div>
  )
}

export default DashboardPage
