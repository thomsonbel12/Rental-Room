import { CircleAlert, CircleCheck, CircleDashed, FilePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { listContracts } from '../api/contracts'
import { listExpenses } from '../api/expenses'
import { listInvoices } from '../api/invoices'
import { listReadings } from '../api/readings'
import { listRooms } from '../api/rooms'
import type { ContractResponse, ExpenseResponse, InvoiceSummary, Period, ReadingRow, RoomResponse } from '../api/types'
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
import { formatDate, formatPeriod, formatVnd, isValidPeriod, previousPeriod } from '../lib/format'
import type { OpenRoom } from '../navigation'
import MonthInput from '../components/MonthInput'

const MONTHS_OF_REVENUE = 6
const EXPIRING_WITHIN_DAYS = 30

interface DashboardData {
  rooms: RoomResponse[]
  contracts: ContractResponse[]
  readings: ReadingRow[]
  periods: Period[]
  invoicesByPeriod: Record<Period, InvoiceSummary[]>
  expenses: ExpenseResponse[]
}

const ROOM_STATES: Record<RoomState, { label: string; icon: typeof CircleCheck }> = {
  vacant: { label: 'Trống', icon: CircleDashed },
  notInvoiced: { label: 'Chưa lập HĐ', icon: FilePlus },
  unpaid: { label: 'Chưa thu', icon: CircleAlert },
  paid: { label: 'Đã thu', icon: CircleCheck },
}

// Ngày hôm nay theo giờ máy, dạng 'YYYY-MM-DD'
function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function daysLeftText(daysLeft: number): string {
  if (daysLeft < 0) return `Quá hạn ${-daysLeft} ngày`
  if (daysLeft === 0) return 'Hết hạn hôm nay'
  return `Còn ${daysLeft} ngày`
}

function DashboardPage({ initialPeriod, onOpenRoom }: { initialPeriod?: Period; onOpenRoom?: OpenRoom }) {
  const [period, setPeriod] = useState<Period>(initialPeriod ?? previousPeriod())
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')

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
      <div className="page-header">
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
      {data === null ? !error && <p>Đang tải...</p> : <DashboardBody data={data} period={period} openRoom={openRoom} />}
    </div>
  )
}

function DashboardBody({
  data,
  period,
  openRoom,
}: {
  data: DashboardData
  period: Period
  openRoom?: (roomId: number) => void
}) {
  const invoices = data.invoicesByPeriod[period] ?? []
  const roomStats = summarizeRooms(data.rooms, data.readings)
  const money = summarizeMoney(invoices)
  const result = profitAndLoss(invoices, data.expenses)
  const todo = buildTodo(data.readings, invoices)
  const board = roomBoard(data.rooms, data.readings, invoices)
  const expiring = expiringContracts(data.contracts, today(), EXPIRING_WITHIN_DAYS)
  const moves = movesInPeriod(data.contracts, period)
  const debts = olderUnpaid(data.periods, data.invoicesByPeriod, period)
  const open = (roomId: number) => openRoom && (() => openRoom(roomId))

  return (
    <>
      <section aria-label="Số liệu tháng" className="stat-grid">
        <div className="stat">
          <p className="stat-label">Phòng có người thuê</p>
          <p className="stat-value">
            {roomStats.occupied}/{roomStats.total}
          </p>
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
          <p className="stat-note">Lấp đầy {roomStats.occupancyPercent}%</p>
          {roomStats.vacant > 0 && (
            <p className="stat-note">Phòng trống bỏ lỡ {formatVnd(roomStats.vacantRent)}/tháng</p>
          )}
        </div>
        <div className="stat">
          <p className="stat-label">Đã lập hoá đơn</p>
          <p className="stat-value">{formatVnd(money.billed)}</p>
          <p className="stat-note">
            {invoices.length} hoá đơn tháng {formatPeriod(period)}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">Đã thu</p>
          <p className="stat-value">{formatVnd(money.collected)}</p>
          <p className="stat-note">{money.collectedPercent}% số tiền đã lập</p>
        </div>
        <div className="stat">
          <p className="stat-label">Còn phải thu</p>
          <p className="stat-value">{formatVnd(money.outstanding)}</p>
          <p className="stat-note">{todo.unpaid.length} hoá đơn chưa thu</p>
        </div>
        <div className="stat">
          <p className="stat-label">Lãi / lỗ</p>
          <p className="stat-value">{formatVnd(result.profit)}</p>
          <p className="stat-note">
            Tiền đã thu của hoá đơn tháng {formatPeriod(period)} trừ chi trong tháng {formatVnd(result.spent)}
          </p>
        </div>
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

function TodoGroup({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <div className="todo-group">
      <h3>
        {title} ({count})
      </h3>
      {count === 0 ? <p className="mb-0 text-ink-muted">Không có</p> : <ul>{children}</ul>}
    </div>
  )
}

export default DashboardPage
