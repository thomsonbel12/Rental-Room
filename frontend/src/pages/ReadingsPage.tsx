import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { listReadings, saveReading } from '../api/readings'
import type { Period, ReadingRow } from '../api/types'
import RoomLink from '../components/RoomLink'
import { formatPeriod, isValidPeriod, previousPeriod } from '../lib/format'
import type { OpenRoom } from '../navigation'
import MonthInput from '../components/MonthInput'
import IconButton from '../components/IconButton'
import MeterPhotos from '../components/MeterPhotos'
import Modal from '../components/Modal'

type RowMessage = { kind: 'error' | 'success' | 'warning'; lines: string[] }

// Số dùng = mới - cũ; "—" khi chưa nhập chỉ số mới
function usageOf(newValue: string, oldValue: number): number | null {
  if (newValue === '') return null
  return Number(newValue) - oldValue
}

// Chỉ số phải là số nguyên không âm (ô trống thì chưa kiểm tra)
function isInvalidReading(value: string): boolean {
  if (value === '') return false
  const n = Number(value)
  return !Number.isInteger(n) || n < 0
}

interface ReadingTableRowProps {
  row: ReadingRow
  period: Period
  onSaved: (row: ReadingRow, period: Period) => void
  onOpenRoom?: OpenRoom
  onOpenPhotos: (roomId: number) => void
}

// Tên nút ảnh: luôn có mã phòng; có ảnh thì kèm số ("Ảnh đồng hồ phòng P06 (2 ảnh)")
function photoButtonLabel(roomCode: string, photoCount: number): string {
  return photoCount > 0 ? `Ảnh đồng hồ phòng ${roomCode} (${photoCount} ảnh)` : `Ảnh đồng hồ phòng ${roomCode}`
}

function ReadingTableRow({ row, period, onSaved, onOpenRoom, onOpenPhotos }: ReadingTableRowProps) {
  const [electricity, setElectricity] = useState(row.electricity === null ? '' : String(row.electricity))
  const [water, setWater] = useState(row.water === null ? '' : String(row.water))
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<RowMessage | null>(null)

  const electricityUsage = usageOf(electricity, row.previousElectricity)
  const waterUsage = usageOf(water, row.previousWater)
  const decreased =
    (electricityUsage !== null && electricityUsage < 0) || (waterUsage !== null && waterUsage < 0)
  const invalidNumber = isInvalidReading(electricity) || isInvalidReading(water)
  const incomplete = electricity === '' || water === ''
  // Chỉ nhắc khi mới nhập một nửa; hàng chưa nhập gì thì để yên
  const halfFilled = incomplete && (electricity !== '' || water !== '')

  async function handleSave() {
    setSaving(true)
    try {
      const response = await saveReading(row.roomId, period, {
        electricity: Number(electricity),
        water: Number(water),
      })
      onSaved(response.row, period)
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
      <td data-label="Phòng">
        <RoomLink code={row.roomCode} onOpen={onOpenRoom && (() => onOpenRoom(row.roomId, period))} />
      </td>
      <td data-label="Người thuê" className="tenant-name">
        {row.tenantName}
      </td>
      <td data-label="Điện cũ" className="num">
        {row.previousElectricity}
      </td>
      <td data-label="Điện mới" className="num">
        <input
          type="number"
          min="0"
          step="1"
          className="reading-input"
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
          className="reading-input"
          aria-label={`Nước mới ${row.roomCode}`}
          value={water}
          readOnly={row.locked}
          onChange={(e) => setWater(e.target.value)}
        />
      </td>
      <td data-label="Nước dùng (m³)" className="num">
        {waterUsage === null ? '—' : waterUsage}
      </td>
      <td data-label="Ảnh">
        <IconButton label={photoButtonLabel(row.roomCode, row.photoCount)} onClick={() => onOpenPhotos(row.roomId)}>
          <Camera size={18} aria-hidden="true" />
          {row.photoCount > 0 && <span>{row.photoCount}</span>}
        </IconButton>
      </td>
      <td data-label="" className="actions">
        {row.locked ? (
          <span className="badge badge-muted">Đã lập hoá đơn</span>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving || incomplete || decreased || invalidNumber}
            onClick={handleSave}
          >
            Lưu
          </button>
        )}
        {halfFilled && <p className="alert-error">Nhập đủ chỉ số điện và nước</p>}
        {invalidNumber && <p className="alert-error">Chỉ số phải là số nguyên không âm</p>}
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

// initialPeriod: tháng mở sẵn (khi quay về từ trang Chi tiết phòng); bỏ trống = tháng trước
function ReadingsPage({ initialPeriod, onOpenRoom }: { initialPeriod?: Period; onOpenRoom?: OpenRoom }) {
  const [period, setPeriod] = useState<Period>(initialPeriod ?? previousPeriod())
  const [rows, setRows] = useState<ReadingRow[] | null>(null)
  const [error, setError] = useState('')
  // Tháng đang mở; dùng để bỏ kết quả lưu của tháng đã đóng
  const periodRef = useRef(period)
  // Phòng đang mở hộp ảnh đồng hồ (lấy dòng mới nhất từ rows để có readingId / số ảnh mới)
  const [photoRoomId, setPhotoRoomId] = useState<number | null>(null)
  const photoRow = rows?.find((r) => r.roomId === photoRoomId) ?? null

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
    if (!isValidPeriod(value)) return
    setRows(null)
    setPhotoRoomId(null)
    periodRef.current = value
    setPeriod(value)
  }

  function handleSaved(saved: ReadingRow, savedPeriod: Period) {
    if (savedPeriod !== periodRef.current) return
    setRows((current) => current?.map((r) => (r.roomId === saved.roomId ? saved : r)) ?? null)
  }

  function handlePhotoCount(roomId: number, photoCount: number) {
    setRows((current) => current?.map((r) => (r.roomId === roomId ? { ...r, photoCount } : r)) ?? null)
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
        <MonthInput value={period} onChange={handlePeriodChange} />
      </label>

      {rows === null ? (
        !error && <p>Đang tải...</p>
      ) : rows.length === 0 ? (
        <p className="card">Không có phòng nào có hợp đồng trong tháng này</p>
      ) : (
        <div className="table-wrap">
          <table className="table-responsive readings-table">
            <thead>
              <tr>
                <th>Phòng</th>
                <th>Người thuê</th>
                <th className="num">Điện cũ</th>
                <th className="num">Điện mới</th>
                <th className="num">Điện dùng (kWh)</th>
                <th className="num">Nước cũ</th>
                <th className="num">Nước mới</th>
                <th className="num">Nước dùng (m³)</th>
                <th>Ảnh</th>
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
                  onOpenRoom={onOpenRoom}
                  onOpenPhotos={setPhotoRoomId}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {photoRow && (
        <Modal
          title={`Ảnh đồng hồ — phòng ${photoRow.roomCode} tháng ${formatPeriod(period)}`}
          onClose={() => setPhotoRoomId(null)}
        >
          <MeterPhotos
            readingId={photoRow.readingId}
            roomCode={photoRow.roomCode}
            locked={photoRow.locked}
            onCountChange={(count) => handlePhotoCount(photoRow.roomId, count)}
          />
        </Modal>
      )}
    </section>
  )
}

export default ReadingsPage
