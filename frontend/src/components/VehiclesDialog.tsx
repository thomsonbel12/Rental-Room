import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import type { TenantResponse, VehicleRequest, VehicleResponse, VehicleType } from '../api/types'
import { createVehicle, deleteVehicle, listVehicles, updateVehicle } from '../api/vehicles'
import { formatVnd } from '../lib/format'
import { VEHICLE_TYPE_LABELS, VEHICLE_TYPES } from '../lib/vehicles'
import { clickableRow } from '../lib/rowClick'
import IconButton from './IconButton'
import Modal from './Modal'
import MoneyInput from './MoneyInput'

// Hộp thoại quản lý xe của một người thuê (mở từ cột "Xe" ở trang Người thuê).
// Phí gửi xe được cộng vào hoá đơn của phòng chủ xe ở trong tháng — backend tính, xem backend/CLAUDE.md.

const TYPE_LABELS = VEHICLE_TYPE_LABELS
const TYPES = VEHICLE_TYPES

// Giá trị các ô của form; id null = đang thêm xe mới, có id = đang sửa xe đó
interface VehicleFields {
  id: number | null
  type: VehicleType
  plate: string
  monthlyFee: string // chỉ gồm chữ số (MoneyInput)
  note: string
}

const EMPTY_FIELDS: VehicleFields = { id: null, type: 'MOTORBIKE', plate: '', monthlyFee: '', note: '' }

function orNull(value: string): string | null {
  return value.trim() === '' ? null : value.trim()
}

function toRequest(fields: VehicleFields): VehicleRequest {
  const plate = orNull(fields.plate)
  return {
    type: fields.type,
    plate: plate === null ? null : plate.toUpperCase(),
    monthlyFee: Number(fields.monthlyFee),
    note: orNull(fields.note),
  }
}

function toFields(vehicle: VehicleResponse): VehicleFields {
  return {
    id: vehicle.id,
    type: vehicle.type,
    plate: vehicle.plate ?? '',
    monthlyFee: String(vehicle.monthlyFee),
    note: vehicle.note ?? '',
  }
}

// vd "xe máy 59X1-111.11" hoặc "xe đạp"
function vehicleLabel(vehicle: VehicleResponse): string {
  const label = TYPE_LABELS[vehicle.type].toLowerCase()
  return vehicle.plate ? `${label} ${vehicle.plate}` : label
}

// Tên riêng của từng xe trong danh sách (tên dòng, nút xoá, câu xác nhận xoá). Hai xe trùng tên
// (vd hai xe đạp không biển số) thì thêm số thứ tự theo vị trí: "xe đạp 1", "xe đạp 2".
function vehicleNames(vehicles: VehicleResponse[]): Map<number, string> {
  const labels = vehicles.map(vehicleLabel)
  const seen = new Map<string, number>()
  const names = new Map<number, string>()
  vehicles.forEach((vehicle, i) => {
    const label = labels[i]
    if (labels.filter((l) => l === label).length === 1) {
      names.set(vehicle.id, label)
      return
    }
    const n = (seen.get(label) ?? 0) + 1
    seen.set(label, n)
    names.set(vehicle.id, `${label} ${n}`)
  })
  return names
}

export default function VehiclesDialog({
  tenant,
  onClose,
  onCountChange,
}: {
  // Chỉ cần id và tên: mở được từ trang Người thuê lẫn trang Người đang ở
  tenant: Pick<TenantResponse, 'id' | 'fullName'>
  onClose: () => void
  onCountChange: (n: number) => void
}) {
  const [vehicles, setVehicles] = useState<VehicleResponse[] | null>(null)
  const [fields, setFields] = useState<VehicleFields>(EMPTY_FIELDS)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // id của ô Loại xe: bấm dòng xe thì đưa focus về đây
  const typeSelectId = useId()

  // onCountChange thường là hàm mới mỗi lần render; giữ trong ref để chỉ tải lại khi đổi người thuê
  const onCountChangeRef = useRef(onCountChange)
  useEffect(() => {
    onCountChangeRef.current = onCountChange
  })

  useEffect(() => {
    let ignore = false
    listVehicles(tenant.id)
      .then((loaded) => {
        if (ignore) return
        setVehicles(loaded)
        // số xe trên bảng Người thuê có thể đã cũ: cập nhật theo danh sách vừa tải
        onCountChangeRef.current(loaded.length)
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [tenant.id])

  function replaceList(next: VehicleResponse[]) {
    setVehicles(next)
    onCountChange(next.length)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (fields.monthlyFee === '' || vehicles === null) return
    setBusy(true)
    try {
      if (fields.id === null) {
        const created = await createVehicle(tenant.id, toRequest(fields))
        replaceList([...vehicles, created])
      } else {
        const updated = await updateVehicle(fields.id, toRequest(fields))
        replaceList(vehicles.map((v) => (v.id === updated.id ? updated : v)))
      }
      setFields(EMPTY_FIELDS)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(vehicle: VehicleResponse, name: string) {
    if (!window.confirm(`Xoá ${name}?`) || vehicles === null) return
    setBusy(true)
    try {
      await deleteVehicle(vehicle.id)
      replaceList(vehicles.filter((v) => v.id !== vehicle.id))
      if (fields.id === vehicle.id) setFields(EMPTY_FIELDS)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Nạp xe vào form sửa và đưa focus xuống ô đầu của form (trên điện thoại form nằm dưới danh sách)
  function startEdit(vehicle: VehicleResponse) {
    if (busy) return
    setFields(toFields(vehicle))
    setError('')
    document.getElementById(typeSelectId)?.focus()
  }

  function setField<K extends keyof VehicleFields>(field: K, value: VehicleFields[K]) {
    setFields((current) => ({ ...current, [field]: value }))
  }

  const editing = fields.id !== null
  const names = vehicleNames(vehicles ?? [])

  return (
    <Modal title={`Xe của ${tenant.fullName}`} onClose={onClose} wide>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {vehicles === null ? (
        !error && <p>Đang tải...</p>
      ) : vehicles.length === 0 ? (
        <p className="empty-state">Chưa có xe nào</p>
      ) : (
        <div className="table-wrap">
          <table className="table-responsive" aria-label="Danh sách xe">
            <thead>
              <tr>
                <th>Loại</th>
                <th>Biển số</th>
                <th className="num">Phí/tháng</th>
                <th>Ghi chú</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => {
                const selected = fields.id === vehicle.id
                const name = names.get(vehicle.id) ?? vehicleLabel(vehicle)
                return (
                  // Bấm dòng (hoặc Enter / Space) nạp xe vào form sửa bên dưới; dòng đang sửa được tô nền
                  <tr
                    key={vehicle.id}
                    aria-current={selected ? 'true' : undefined}
                    {...clickableRow<HTMLTableRowElement>(
                      () => startEdit(vehicle),
                      `Sửa ${name}`,
                      selected ? 'row-selected' : '',
                    )}
                  >
                    <td data-label="Loại" className="nowrap">
                      {TYPE_LABELS[vehicle.type]}
                    </td>
                    <td data-label="Biển số" className="nowrap">
                      {vehicle.plate ?? ''}
                    </td>
                    <td data-label="Phí/tháng" className="num">
                      {formatVnd(vehicle.monthlyFee)}
                    </td>
                    <td data-label="Ghi chú" className="vehicle-note">
                      {vehicle.note ?? ''}
                    </td>
                    <td data-label="" className="actions">
                      <IconButton
                        label={`Xoá ${name}`}
                        danger
                        disabled={busy}
                        onClick={() => void handleDelete(vehicle, name)}
                      >
                        <Trash2 size={18} aria-hidden="true" />
                      </IconButton>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <form
        className="form-grid vehicle-form mt-4"
        aria-label={editing ? 'Sửa xe' : 'Thêm xe'}
        onSubmit={(event) => void handleSubmit(event)}
      >
        <label className="field">
          Loại xe
          <select id={typeSelectId} value={fields.type} onChange={(e) => setField('type', e.target.value as VehicleType)}>
            {TYPES.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Biển số
          <input
            className="uppercase"
            value={fields.plate}
            maxLength={20}
            onChange={(e) => setField('plate', e.target.value)}
          />
        </label>
        <label className="field">
          Phí gửi/tháng
          <MoneyInput value={fields.monthlyFee} onChange={(digits) => setField('monthlyFee', digits)} />
        </label>
        <label className="field">
          Ghi chú
          <input value={fields.note} maxLength={100} onChange={(e) => setField('note', e.target.value)} />
        </label>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || fields.monthlyFee === ''}>
            {editing ? 'Lưu' : 'Thêm xe'}
          </button>
          {editing && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setFields(EMPTY_FIELDS)
                setError('')
              }}
            >
              Huỷ
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}
