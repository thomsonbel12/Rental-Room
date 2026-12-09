// Biểu đồ cột theo tháng, một hoặc vài chuỗi đặt cạnh nhau (không chồng), MỘT trục — có thể có phần âm (tháng lỗ):
// cột dương mọc lên từ vạch 0, cột âm đi xuống. Vẽ bằng HTML/CSS như RevenueChart: chú giải (≥ 2 chuỗi; một chuỗi chỉ có hàng đơn vị), chú thích khi rê chuột /
// focus, nhãn đọc màn hình cho từng tháng và bảng số liệu trong <details>.
import type { Period } from '../api/types'
import { axisBounds } from '../lib/chart'
import { formatPeriod } from '../lib/format'

export interface BarSeries {
  key: string
  label: string
  // class nền của cột, vd 'bg-chart-expense' (màu từ biến CSS, đổi theo giao diện tối)
  colorClass: string
}

export interface BarMonth {
  period: Period
  // null: tháng chưa tới (vd lấp đầy của tháng sau tháng hiện tại) — không vẽ cột, chữ "chưa tới" thay cho 0
  values: Record<string, number | null>
}

const NOT_YET = 'chưa tới'

function MonthBarChart({
  series,
  months,
  format,
  formatTick = format,
  label,
  max,
  unit = '%',
  tableCaption,
}: {
  series: BarSeries[]
  months: BarMonth[]
  // số trong chú thích / bảng (vd formatVnd), số ở vạch trục (vd dạng gọn "2 Tr")
  format: (value: number) => string
  formatTick?: (value: number) => string
  // nhãn ngắn dưới cột (vd 'T3')
  label: (period: Period) => string
  // mốc trên cố định (vd 100 cho %); bỏ trống = tự làm tròn theo dữ liệu
  max?: number
  // đơn vị hiện ở hàng chú giải khi chỉ có một chuỗi (thay cho chú giải)
  unit?: string
  tableCaption: string
}) {
  const valueOf = (m: BarMonth, key: string) => m.values[key] ?? null
  const text = (value: number | null) => (value === null ? NOT_YET : format(value))
  const values = months.flatMap((m) => series.map((s) => valueOf(m, s.key) ?? 0))
  const bounds = axisBounds(values)
  const top = max ?? bounds.top
  const bottom = bounds.bottom
  const span = top - bottom
  // Vị trí vạch 0 tính từ đáy khung (%)
  const zero = span === 0 ? 0 : (-bottom * 100) / span
  const size = (value: number) => (span === 0 ? 0 : (Math.abs(value) * 100) / span)

  return (
    <>
      {series.length > 1 ? (
        <div className="chart-legend">
          {series.map((s) => (
            <span key={s.key}>
              <i className={s.colorClass} aria-hidden="true" />
              {s.label}
            </span>
          ))}
        </div>
      ) : (
        // Một chuỗi: không cần chú giải, chỉ một hàng ghi đơn vị để thẻ biểu đồ cao bằng các thẻ có chú giải
        <div className="chart-legend" aria-hidden="true">
          <span>{unit}</span>
        </div>
      )}
      <div className="relative mt-6">
        <div className={`chart-plot ${bottom < 0 ? 'chart-plot-signed' : ''}`}>
          {span > 0 && (
            <>
              {/* Toàn số âm (top = 0): vạch 0 nằm ở trên cùng, chỉ một nhãn "0" (của vạch 0) */}
              {top > 0 && (
                <div className="chart-gridline top-0" aria-hidden="true">
                  <span className="chart-tick">{formatTick(top)}</span>
                </div>
              )}
              {bottom < 0 ? (
                <>
                  <div className="chart-gridline chart-zero" style={{ bottom: `${zero}%` }} aria-hidden="true">
                    <span className="chart-tick">0</span>
                  </div>
                  <div className="chart-gridline bottom-0" aria-hidden="true">
                    <span className="chart-tick">{formatTick(bottom)}</span>
                  </div>
                </>
              ) : (
                <div className="chart-gridline top-1/2" aria-hidden="true">
                  <span className="chart-tick">{formatTick(top / 2)}</span>
                </div>
              )}
            </>
          )}
          {months.map((m, index) => {
            const description = series.map((s) => `${s.label} ${text(valueOf(m, s.key))}`).join(', ')
            const tipAnchor = index < months.length / 2 ? 'left-0' : 'right-0'
            return (
              <div
                key={m.period}
                className="chart-column"
                tabIndex={0}
                role="img"
                aria-label={`Tháng ${formatPeriod(m.period)}: ${description}`}
              >
                <div className={`chart-tip ${tipAnchor}`} aria-hidden="true">
                  <span className="block font-semibold">Tháng {formatPeriod(m.period)}</span>
                  {series.map((s) => (
                    <span key={s.key} className="mt-1 flex items-center gap-2">
                      <i className={`inline-block size-2.5 flex-none rounded-sm ${s.colorClass}`} />
                      <span className="text-ink-muted">{s.label}</span>
                      <strong className="ml-auto pl-3 tabular-nums">{text(valueOf(m, s.key))}</strong>
                    </span>
                  ))}
                </div>
                <div className="chart-group">
                  {series.map((s) => {
                    const value = valueOf(m, s.key) ?? 0
                    return (
                      <div key={s.key} className="chart-slot">
                        {value !== 0 && (
                          <div
                            className={`chart-signed-bar ${s.colorClass} ${value > 0 ? 'rounded-t' : 'rounded-b'}`}
                            style={
                              value > 0
                                ? { bottom: `${zero}%`, height: `${size(value)}%` }
                                : { top: `${100 - zero}%`, height: `${size(value)}%` }
                            }
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
        <div className="chart-labels" aria-hidden="true">
          {months.map((m) => (
            <span key={m.period}>{label(m.period)}</span>
          ))}
        </div>
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer font-semibold text-link">Xem bảng số liệu</summary>
        <div className="table-wrap mt-3">
          <table className="table-responsive">
            <caption className="sr-only">{tableCaption}</caption>
            <thead>
              <tr>
                <th>Tháng</th>
                {series.map((s) => (
                  <th key={s.key} className="num">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.period}>
                  <td data-label="Tháng">{formatPeriod(m.period)}</td>
                  {series.map((s) => {
                    const value = valueOf(m, s.key)
                    return (
                      <td key={s.key} data-label={s.label} className="num">
                        {value === null ? (
                          <>
                            <span aria-hidden="true">—</span>
                            <span className="sr-only">{NOT_YET}</span>
                          </>
                        ) : (
                          format(value)
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}

export default MonthBarChart
