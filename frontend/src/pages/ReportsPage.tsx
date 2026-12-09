import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Gauge, Hourglass, Receipt, Scale, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getYearlyReport } from '../api/reports'
import type { RoomReport, YearlyReportResponse } from '../api/types'
import ExportCsvButton from '../components/ExportCsvButton'
import MonthBarChart from '../components/MonthBarChart'
import RevenueChart from '../components/RevenueChart'
import RoomLink from '../components/RoomLink'
import Stat from '../components/Stat'
import { downloadCsv } from '../lib/csv'
import { yearlyMonthsCsv, yearlyRoomsCsv } from '../lib/exports'
import { formatVnd } from '../lib/format'
import {
  isEmptyReport,
  monthLabel,
  REPORT_MAX_YEAR,
  REPORT_MIN_YEAR,
  revenueMonths,
  sortRooms,
  yearOptions,
  type SortDirection,
} from '../lib/reports'

const compact = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 })
const percent = (value: number) => `${value}%`

// Báo cáo năm: số liệu do backend gộp sẵn (GET /api/reports/yearly) — trang chỉ hiển thị, không tự cộng lại.
function ReportsPage({ initialYear, onOpenRoom }: { initialYear?: number; onOpenRoom?: (roomId: number) => void }) {
  // Năm nay: đọc một lần khi mở trang (gợi ý trong ô chọn năm)
  const [currentYear] = useState(() => new Date().getFullYear())
  const [year, setYear] = useState(initialYear ?? currentYear)
  const [report, setReport] = useState<YearlyReportResponse | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    // Đổi năm nhanh: kết quả của năm cũ về muộn thì bỏ qua
    let cancelled = false
    getYearlyReport(year)
      .then((data) => {
        if (cancelled) return
        setReport(data)
        setError('')
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [year])

  function changeYear(next: number) {
    if (next < REPORT_MIN_YEAR || next > REPORT_MAX_YEAR) return
    setReport(null)
    setError('')
    setYear(next)
  }

  return (
    <div>
      <div className="page-header page-header-month">
        <h1>Báo cáo năm</h1>
        <div className="flex items-end gap-1">
          <button
            type="button"
            className="btn btn-secondary w-11 px-0 pointer-fine:w-9 pointer-fine:px-0"
            aria-label="Năm trước"
            title="Năm trước"
            disabled={year <= REPORT_MIN_YEAR}
            onClick={() => changeYear(year - 1)}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <label className="field w-28">
            Năm
            <select className="min-w-0" value={year} onChange={(e) => changeYear(Number(e.target.value))}>
              {yearOptions(year, currentYear).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-secondary w-11 px-0 pointer-fine:w-9 pointer-fine:px-0"
            aria-label="Năm sau"
            title="Năm sau"
            disabled={year >= REPORT_MAX_YEAR}
            onClick={() => changeYear(year + 1)}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {report === null ? !error && <p>Đang tải...</p> : <ReportBody report={report} onOpenRoom={onOpenRoom} />}
    </div>
  )
}

function ReportBody({ report, onOpenRoom }: { report: YearlyReportResponse; onOpenRoom?: (roomId: number) => void }) {
  const { year, months, totals } = report
  const empty = isEmptyReport(report)
  const lossMonths = months.filter((m) => m.profit < 0).length

  return (
    <>
      <section aria-label={`Số liệu năm ${year}`} className="stat-grid stat-grid-5">
        <Stat label="Doanh thu đã thu" icon={Wallet} tone="green" value={formatVnd(totals.paidTotal)}>
          <p className="stat-note">trên {formatVnd(totals.invoicedTotal)} đã lập hoá đơn</p>
        </Stat>
        <Stat label="Còn nợ" icon={Hourglass} tone="amber" value={formatVnd(totals.unpaidTotal)}>
          <p className="stat-note">hoá đơn năm {year} chưa thu</p>
        </Stat>
        <Stat label="Chi phí" icon={Receipt} tone="neutral" value={formatVnd(totals.expenseTotal)}>
          <p className="stat-note">theo ngày chi</p>
        </Stat>
        <Stat label="Lãi / lỗ" icon={Scale} tone="neutral" value={formatVnd(totals.profit)}>
          <p className="stat-note">{lossMonths > 0 ? `Đã thu trừ chi phí · ${lossMonths} tháng lỗ` : 'Đã thu trừ chi phí'}</p>
        </Stat>
        <Stat
          label="Lấp đầy TB"
          icon={Gauge}
          tone="blue"
          value={percent(totals.averageOccupancyPercent)}
          extra={
            <div
              className="meter"
              role="meter"
              aria-label="Tỷ lệ lấp đầy trung bình"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={totals.averageOccupancyPercent}
            >
              <span style={{ width: `${totals.averageOccupancyPercent}%` }} />
            </div>
          }
        >
          <p className="stat-note">các tháng đã qua, {months[0]?.totalRooms ?? 0} phòng</p>
        </Stat>
      </section>

      <section className="card" aria-labelledby="report-revenue">
        <CardHeader id="report-revenue" title="Doanh thu theo tháng">
          <ExportCsvButton
            empty={empty}
            emptyTitle={`Năm ${year} chưa có số liệu để xuất`}
            onClick={() => downloadCsv(`bao-cao-thang-${year}.csv`, yearlyMonthsCsv(report))}
          />
        </CardHeader>
        {empty ? (
          <p className="empty-state">Năm {year} chưa có hoá đơn, khoản chi hay hợp đồng nào.</p>
        ) : (
          <RevenueChart months={revenueMonths(months)} label={monthLabel} />
        )}
      </section>

      {!empty && (
        <div className="dashboard-grid">
          <section className="card mb-0" aria-labelledby="report-profit">
            <h2 id="report-profit">Chi phí và lãi / lỗ</h2>
            {/* Cả năm chưa chi và chưa thu: khung trống không trục khó hiểu, nói thẳng ra */}
            {months.every((m) => m.expenseTotal === 0 && m.profit === 0) ? (
              <p className="empty-state">Năm {year} chưa có khoản chi hay tiền đã thu.</p>
            ) : (
              <MonthBarChart
                series={[
                  { key: 'expense', label: 'Chi phí', colorClass: 'bg-chart-expense' },
                  { key: 'profit', label: 'Lãi / lỗ', colorClass: 'bg-chart-profit' },
                ]}
                months={months.map((m) => ({ period: m.period, values: { expense: m.expenseTotal, profit: m.profit } }))}
                format={formatVnd}
                formatTick={(v) => compact.format(v)}
                label={monthLabel}
                tableCaption={`Chi phí và lãi / lỗ theo tháng năm ${year}`}
              />
            )}
          </section>
          <section className="card mb-0" aria-labelledby="report-occupancy">
            <h2 id="report-occupancy">Lấp đầy theo tháng</h2>
            <MonthBarChart
              series={[{ key: 'occupancy', label: 'Lấp đầy', colorClass: 'bg-primary' }]}
              months={months.map((m) => ({ period: m.period, values: { occupancy: m.occupancyPercent } }))}
              format={percent}
              label={monthLabel}
              max={100}
              tableCaption={`Tỷ lệ lấp đầy theo tháng năm ${year}`}
            />
          </section>
        </div>
      )}

      <RoomsCard report={report} onOpenRoom={onOpenRoom} />
    </>
  )
}

function CardHeader({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 id={id} className="mb-0">
        {title}
      </h2>
      {children}
    </div>
  )
}

function RoomsCard({ report, onOpenRoom }: { report: YearlyReportResponse; onOpenRoom?: (roomId: number) => void }) {
  const [direction, setDirection] = useState<SortDirection>('desc')
  const rooms: RoomReport[] = sortRooms(report.rooms, direction)
  const SortIcon = direction === 'desc' ? ArrowDown : ArrowUp

  return (
    <section className="card" aria-labelledby="report-rooms">
      <CardHeader id="report-rooms" title="Theo phòng">
        <ExportCsvButton
          empty={rooms.length === 0}
          emptyTitle="Chưa có phòng nào để xuất"
          onClick={() => downloadCsv(`bao-cao-phong-${report.year}.csv`, yearlyRoomsCsv(rooms))}
        />
      </CardHeader>
      {rooms.length === 0 ? (
        <p className="empty-state">Chưa có phòng nào.</p>
      ) : (
        <div className="table-wrap mb-0">
          <table className="table-responsive">
            <caption className="sr-only">Doanh thu theo phòng năm {report.year}</caption>
            <thead>
              <tr>
                <th>Phòng</th>
                <th className="num">Số tháng có hoá đơn</th>
                <th className="num">Tổng hoá đơn</th>
                <th className="num" aria-sort={direction === 'desc' ? 'descending' : 'ascending'}>
                  <button
                    type="button"
                    className="link-button inline-flex items-center gap-1"
                    onClick={() => setDirection(direction === 'desc' ? 'asc' : 'desc')}
                  >
                    Đã thu
                    <SortIcon size={14} aria-hidden="true" />
                  </button>
                </th>
                <th className="num">Còn nợ</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r.roomId}>
                  <td data-label="Phòng">
                    <RoomLink code={r.roomCode} onOpen={onOpenRoom && (() => onOpenRoom(r.roomId))} />
                  </td>
                  <td data-label="Số tháng có hoá đơn" className="num">
                    {r.monthsInvoiced}
                  </td>
                  <td data-label="Tổng hoá đơn" className="num">
                    {formatVnd(r.invoicedTotal)}
                  </td>
                  <td data-label="Đã thu" className="num">
                    {formatVnd(r.paidTotal)}
                  </td>
                  <td data-label="Còn nợ" className="num">
                    {formatVnd(r.unpaidTotal)}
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

export default ReportsPage
