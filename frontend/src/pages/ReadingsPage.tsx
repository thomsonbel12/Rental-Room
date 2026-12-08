import { useEffect, useState } from 'react'
import { listReadings, saveReading } from '../api/readings'
import type { Period, ReadingRow } from '../api/types'
import { currentPeriod, formatPeriod } from '../lib/format'

type RowMessage = { kind: 'error' | 'success' | 'warning'; lines: string[] }

// Số dùng = mới - cũ; "—" khi chưa nhập chỉ số mới
function usageOf(newValue: string, oldValue: number): number | null {
  if (newValue === '') return null
  return Number(newValue) - oldValue
}

interface ReadingTableRowProps {
  row: ReadingRow
  period: Period
  onSaved: (row: ReadingRow) => void
}

function ReadingTableRow({ row, period, onSaved }: ReadingTableRowProps) {
  const [electricity, setElectricity] = useState(row.electricity === null ? '' : String(row.electricity))
  const [water, setWater] = useState(row.water === null ? '' : String(row.water))
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<RowMessage | null>(null)

  const electricityUsage = usageOf(electricity, row.previousElectricity)
  const waterUsage = usageOf(water, row.previousWater)
  const decreased =
    (electricityUsage !== null && electricityUsage < 0) || (waterUsage !== null && waterUsage < 0)
  const incomplete = electricity === '' || water === ''

  async function handleSave() {
    setSaving(true)
    try {
      const response = await saveReading(row.roomId, period, {
        electricity: Number(electricity),
        water: Number(water),
      })
      onSaved(response.row)
      if (response.warnings.length > 0) {
        setMessage({ kind: 'warning', lines: response.warnings })
      } else {
        setMessage({ kind: 'success', lines: ['Đã lưu'] })
      }
    } catch (e) {
      setMessage({ kind: 'error', lines: [(e as Error).message] })
    } finally {
      setSaving(false)
    }
  }

  return (
    <tr>
      <td data-label="Phòng">{row.roomCode}</td>
      <td data-label="Người thuê">{row.tenantName}</td>
      <td data-label="Điện cũ" className="num">
        {row.previousElectricity}
      </td>
      <td data-label="Điện mới" className="num">
        <input
          type="number"
          min="0"
          step="1"
          aria-label={`Điện mới ${row.roomCode}`}
          value={electricity}
          readOnly={row.locked}
          onChange={(e) => setElectricity(e.target.value)}
        />
      </td>
      <td data-label="Điện dùng (kWh)" className="num">
        {electricityUsage === null ? '—' : electricityUsage}
      </td>
      <td data-label="Nước cũ" className="num">
        {row.previousWater}
      </td>
      <td data-label="Nước mới" className="num">
        <input
          type="number"
          min="0"
          step="1"
          aria-label={`Nước mới ${row.roomCode}`}
          value={water}
          readOnly={row.locked}
          onChange={(e) => setWater(e.target.value)}
        />
      </td>
      <td data-label="Nước dùng (m³)" className="num">
        {waterUsage === null ? '—' : waterUsage}
      </td>
      <td data-label="" className="actions">
        {row.locked ? (
          <span className="badge badge-muted">Đã lập hoá đơn</span>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving || incomplete || decreased}
            onClick={handleSave}
          >
            Lưu
          </button>
        )}
        {decreased && <p className="alert-error">Chỉ số mới nhỏ hơn chỉ số cũ</p>}
        {message?.kind === 'error' && (
          <p role="alert" className="alert-error">
            {message.lines[0]}
          </p>
        )}
        {message && message.kind !== 'error' &&
          message.lines.map((line) => (
            <p key={line} className={message.kind === 'warning' ? 'alert-warning' : 'alert-success'}>
              {line}
            </p>
          ))}
      </td>
    </tr>
  )
}

function ReadingsPage() {
  const [period, setPeriod] = useState<Period>(currentPeriod())
  const [rows, setRows] = useState<ReadingRow[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    // ignore: bỏ kết quả của tháng cũ nếu người dùng đã đổi sang tháng khác
    let ignore = false
    listReadings(period)
      .then((loaded) => {
        if (ignore) return
        setRows(loaded)
        setError('')
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [period])

  function handlePeriodChange(value: string) {
    if (value === '') return
    setRows(null)
    setPeriod(value)
  }

  function handleSaved(saved: ReadingRow) {
    setRows((current) => current?.map((r) => (r.roomId === saved.roomId ? saved : r)) ?? null)
  }

  return (
    <section>
      <div className="page-header">
        <h1>Chỉ số điện nước tháng {formatPeriod(period)}</h1>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      <label className="field filter">
        Tháng
        <input type="month" value={period} onChange={(e) => handlePeriodChange(e.target.value)} />
      </label>

      {rows === null ? (
        !error && <p>Đang tải...</p>
      ) : rows.length === 0 ? (
        <p className="card">Không có phòng nào có hợp đồng trong tháng này</p>
      ) : (
        <table className="table-responsive">
          <thead>
            <tr>
              <th>Phòng</th>
              <th>Người thuê</th>
              <th>Điện cũ</th>
              <th>Điện mới</th>
              <th>Điện dùng (kWh)</th>
              <th>Nước cũ</th>
              <th>Nước mới</th>
              <th>Nước dùng (m³)</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <ReadingTableRow
                key={`${period}-${row.roomId}`}
                row={row}
                period={period}
                onSaved={handleSaved}
              />
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default ReadingsPage
