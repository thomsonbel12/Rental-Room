// Biểu đồ cột chồng doanh thu theo tháng: Đã thu (dưới) + Còn nợ (trên).
// Vẽ bằng HTML/CSS (không thư viện); chiều cao cột theo % của mốc trên cùng.
import type { Period } from '../api/types'
import { niceMax } from '../lib/chart'
import { formatPeriod, formatVnd } from '../lib/format'

export interface RevenueMonth {
  period: Period
  collected: number
  outstanding: number
}

const compact = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 })

/** Nhãn trục ngắn: '2026-11' → '11/26' */
function shortPeriod(period: Period): string {
  const [year, month] = period.split('-')
  return `${month}/${year.slice(2)}`
}

// current: cột có thêm nhãn tổng (bỏ trống = không cột nào). label: nhãn trục tự chọn cho mọi bề ngang (vd 'T3' ở Báo cáo năm);
// mặc định '11/2026', biểu đồ hẹp thì '11/26'.
function RevenueChart({
  months,
  current,
  label,
}: {
  months: RevenueMonth[]
  current?: Period
  label?: (period: Period) => string
}) {
  const top = niceMax(Math.max(0, ...months.map((m) => m.collected + m.outstanding)))
  const height = (value: number) => (top === 0 ? '0%' : `${(value * 100) / top}%`)

  return (
    <>
      <div className="chart-legend">
        <span>
          <i className="bg-chart-paid" aria-hidden="true" />
          Đã thu
        </span>
        <span>
          <i className="bg-chart-outstanding" aria-hidden="true" />
          Còn nợ
        </span>
      </div>

      <div className="relative mt-6">
        <div className="chart-plot">
          {top > 0 && (
            <>
              <div className="chart-gridline top-0" aria-hidden="true">
                <span className="chart-tick">{compact.format(top)}</span>
              </div>
              <div className="chart-gridline top-1/2" aria-hidden="true">
                <span className="chart-tick">{compact.format(top / 2)}</span>
              </div>
            </>
          )}
          {months.map((m, index) => {
            const total = m.collected + m.outstanding
            const label = `Tháng ${formatPeriod(m.period)}: đã thu ${formatVnd(m.collected)}, còn nợ ${formatVnd(m.outstanding)}`
            // Nửa trái neo mép trái của cột, nửa phải neo mép phải: ô chú thích không tràn khỏi biểu đồ
            const tipAnchor = index < months.length / 2 ? 'left-0' : 'right-0'
            return (
              <div key={m.period} className="chart-column" tabIndex={0} role="img" aria-label={label}>
                <div className={`chart-tip ${tipAnchor}`} aria-hidden="true">
                  <span className="block font-semibold">Tháng {formatPeriod(m.period)}</span>
                  <strong className="mt-1 block">{formatVnd(m.collected)}</strong>
                  <span className="text-ink-muted">đã thu</span>
                  <strong className="mt-1 block">{formatVnd(m.outstanding)}</strong>
                  <span className="text-ink-muted">còn nợ</span>
                </div>
                {/* Cả cột cao theo tổng; hai đoạn chia nhau theo tỷ lệ (flex-grow) bên trong.
                    Nhãn tổng đặt tuyệt đối phía trên nên không chiếm chiều cao của cột. */}
                {total > 0 && (
                  <div className="chart-stack" style={{ height: height(total) }}>
                    {m.period === current && (
                      <span className="chart-total" aria-hidden="true">
                        {compact.format(total)}
                      </span>
                    )}
                    {m.outstanding > 0 && (
                      <div className="chart-bar rounded-t bg-chart-outstanding" style={{ flexGrow: m.outstanding }} />
                    )}
                    {m.collected > 0 && (
                      <div
                        className={`chart-bar bg-chart-paid ${m.outstanding > 0 ? '' : 'rounded-t'}`}
                        style={{ flexGrow: m.collected }}
                      />
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        {/* Nhãn dài "11/2026"; biểu đồ hẹp (điện thoại) thì nhãn ngắn "11/26" để 6 nhãn vừa khung.
            Đủ thông tin vẫn có ở aria-label của cột và bảng số liệu. */}
        <div className="chart-labels" aria-hidden="true">
          {months.map((m) => (
            <span key={m.period}>
              {label ? (
                label(m.period)
              ) : (
                <>
                  <span className="chart-label-long">{formatPeriod(m.period)}</span>
                  <span className="chart-label-short">{shortPeriod(m.period)}</span>
                </>
              )}
            </span>
          ))}
        </div>
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer font-semibold text-link">Xem bảng số liệu</summary>
        <div className="table-wrap mt-3">
          <table className="table-responsive">
            <thead>
              <tr>
                <th>Tháng</th>
                <th className="num">Đã thu</th>
                <th className="num">Còn nợ</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.period}>
                  <td data-label="Tháng">{formatPeriod(m.period)}</td>
                  <td data-label="Đã thu" className="num">
                    {formatVnd(m.collected)}
                  </td>
                  <td data-label="Còn nợ" className="num">
                    {formatVnd(m.outstanding)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}

export default RevenueChart
