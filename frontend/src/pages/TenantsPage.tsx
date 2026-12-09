import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { IdCard, Motorbike, Plus, Trash2 } from 'lucide-react'
import { listResidents } from '../api/residents'
import { createTenant, deleteTenant, listTenants, updateTenant } from '../api/tenants'
import type { ResidentResponse, TenantRequest, TenantResponse } from '../api/types'
import RoomLink from '../components/RoomLink'
import { formatDate, todayIso } from '../lib/format'
import { currentStayByTenant, stayDuration } from '../lib/residents'
import DataTable from '../components/DataTable'
import EditDrawer from '../components/EditDrawer'
import FormDialog from '../components/FormDialog'
import IconButton from '../components/IconButton'
import ResidenceBadge from '../components/ResidenceBadge'
import { columnsFor } from '../lib/dataTable'
import DateInput from '../components/DateInput'
import VehiclesDialog from '../components/VehiclesDialog'
import { useOpenProfile, type OpenRoom } from '../navigation'
import { savedButReloadFailed } from '../lib/messages'

// Giá trị các ô nhập (form Thêm và khung sửa); ô trống là chuỗi rỗng
interface TenantFields {
  fullName: string
  phone: string
  idNumber: string
  hometown: string
  temporaryResidenceUntil: string
}

// Người thuê đang sửa trong khung trượt
interface TenantDraft extends TenantFields {
  id: number
  // tên trước khi sửa, cho tiêu đề khung
  originalName: string
}

const EMPTY_FIELDS: TenantFields = {
  fullName: '',
  phone: '',
  idNumber: '',
  hometown: '',
  temporaryResidenceUntil: '',
}

// Ô trống gửi null (backend yêu cầu CCCD đúng 12 chữ số hoặc null)
function orNull(value: string): string | null {
  return value.trim() === '' ? null : value.trim()
}

function toRequest(fields: TenantFields): TenantRequest {
  return {
    fullName: fields.fullName.trim().toLocaleUpperCase('vi'),
    phone: fields.phone.trim(),
    idNumber: orNull(fields.idNumber),
    hometown: orNull(fields.hometown),
    temporaryResidenceUntil: orNull(fields.temporaryResidenceUntil),
  }
}

function toDraft(tenant: TenantResponse): TenantDraft {
  return {
    id: tenant.id,
    originalName: tenant.fullName,
    fullName: tenant.fullName,
    phone: tenant.phone,
    idNumber: tenant.idNumber ?? '',
    hometown: tenant.hometown ?? '',
    temporaryResidenceUntil: tenant.temporaryResidenceUntil ?? '',
  }
}

// Nơi đang ở của người thuê, từ GET /api/residents (tải riêng: lỗi chỉ làm trống 2 cột Phòng / Đã ở được)
type StaysState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; byTenant: Map<number, ResidentResponse>; today: string }

// Thao tác / dữ liệu trong ô đi qua context (xem giải thích ở RoomsPage)
interface TenantRowActions {
  remove: (tenant: TenantResponse) => void
  openVehicles: (tenant: TenantResponse) => void
  openRoom?: (roomId: number) => void
  stays: StaysState
}

const TenantRowContext = createContext<TenantRowActions | null>(null)

function useTenantRow(): TenantRowActions {
  const actions = useContext(TenantRowContext)
  if (!actions) throw new Error('TenantRowContext chưa được cung cấp')
  return actions
}

// Nút icon mở hộp thoại quản lý xe, kèm số xe hiện có
function VehiclesCell({ tenant }: { tenant: TenantResponse }) {
  const { openVehicles } = useTenantRow()
  return (
    <IconButton
      label={`Xe của ${tenant.fullName}`}
      title={`Xe của ${tenant.fullName}: ${tenant.vehicleCount} xe`}
      onClick={() => openVehicles(tenant)}
    >
      <Motorbike size={18} aria-hidden="true" />
      <span>{tenant.vehicleCount}</span>
    </IconButton>
  )
}

// Chung cho 2 ô Phòng / Đã ở được: đang tải "…", lỗi "–", không ở đâu "—" (chữ mờ); có lần ở thì vẽ bằng render
function StayCell({ tenant, render }: { tenant: TenantResponse; render: (stay: ResidentResponse, today: string) => ReactNode }) {
  const { stays } = useTenantRow()
  if (stays.status === 'loading') return <span className="text-ink-muted">…</span>
  if (stays.status === 'error') {
    return (
      <span className="text-ink-muted" title="Không tải được nơi đang ở">
        –
      </span>
    )
  }
  const stay = stays.byTenant.get(tenant.id)
  if (!stay) return <span className="text-ink-muted">—</span>
  return render(stay, stays.today)
}

function RoomCell({ tenant }: { tenant: TenantResponse }) {
  const { openRoom } = useTenantRow()
  return (
    <StayCell
      tenant={tenant}
      render={(stay) => <RoomLink code={stay.roomCode} onOpen={openRoom && (() => openRoom(stay.roomId))} />}
    />
  )
}

// "2 tháng 4 ngày" + dòng phụ "Vào ở 05/10/2026" (ngày vào sau hôm nay thì chỉ một dòng "Sẽ vào …")
function StayDurationCell({ tenant }: { tenant: TenantResponse }) {
  return (
    <StayCell
      tenant={tenant}
      render={(stay, today) => (
        <div>
          <span className="whitespace-nowrap">{stayDuration(stay.moveInDate, today)}</span>
          {stay.moveInDate <= today && (
            <span className="block whitespace-nowrap text-[13px] text-ink-muted">Vào ở {formatDate(stay.moveInDate)}</span>
          )}
        </div>
      )}
    />
  )
}

// Hồ sơ (chỉ xem, OpenProfileContext) + Xoá
function ActionsCell({ tenant }: { tenant: TenantResponse }) {
  const { remove } = useTenantRow()
  const openProfile = useOpenProfile()
  return (
    <span className="inline-flex gap-1">
      {openProfile && (
        <IconButton label={`Hồ sơ của ${tenant.fullName}`} onClick={() => openProfile(tenant.id)}>
          <IdCard size={18} aria-hidden="true" />
        </IconButton>
      )}
      <IconButton label={`Xoá người thuê ${tenant.fullName}`} danger onClick={() => remove(tenant)}>
        <Trash2 size={18} aria-hidden="true" />
      </IconButton>
    </span>
  )
}

const column = columnsFor<TenantResponse>()
const columns = [
  column.accessor('fullName', {
    header: 'Họ tên',
    // So theo tiếng Việt (Đ sau D, dấu đúng thứ tự)
    sortFn: (a, b, id) => String(a.getValue(id)).localeCompare(String(b.getValue(id)), 'vi'),
    cell: ({ row }) => row.original.fullName,
  }),
  column.accessor('phone', {
    header: 'Số điện thoại',
    enableSorting: false,
    cell: ({ row }) => row.original.phone,
  }),
  column.accessor('idNumber', {
    header: 'CCCD',
    enableSorting: false,
    cell: ({ row }) => row.original.idNumber,
  }),
  column.display({
    id: 'room',
    header: 'Phòng',
    cell: ({ row }) => <RoomCell tenant={row.original} />,
  }),
  column.display({
    id: 'stay',
    header: 'Đã ở được',
    cell: ({ row }) => <StayDurationCell tenant={row.original} />,
  }),
  column.accessor('hometown', {
    header: 'Quê quán',
    enableSorting: false,
    cell: ({ row }) => row.original.hometown,
  }),
  column.accessor('temporaryResidenceUntil', {
    header: 'Tạm trú',
    // chưa đăng ký (null) xếp trước, rồi theo ngày hết hạn
    sortFn: (a, b, id) => String(a.getValue(id) ?? '').localeCompare(String(b.getValue(id) ?? '')),
    cell: ({ row }) => <ResidenceBadge until={row.original.temporaryResidenceUntil} />,
  }),
  column.accessor('vehicleCount', {
    header: 'Xe',
    cell: ({ row }) => <VehiclesCell tenant={row.original} />,
  }),
  column.display({
    id: 'actions',
    header: '',
    meta: { className: 'actions' },
    cell: ({ row }) => <ActionsCell tenant={row.original} />,
  }),
]

// Các ô nhập của một người thuê — dùng chung cho form Thêm và khung sửa
function TenantInputs({
  fields,
  onChange,
}: {
  fields: TenantFields
  onChange: (field: keyof TenantFields, value: string) => void
}) {
  return (
    <>
      <label className="field">
        Họ tên
        <input
          className="uppercase"
          value={fields.fullName}
          onChange={(e) => onChange('fullName', e.target.value)}
          required
        />
      </label>
      <label className="field">
        Số điện thoại
        <input value={fields.phone} onChange={(e) => onChange('phone', e.target.value)} required />
      </label>
      <label className="field">
        CCCD
        <input value={fields.idNumber} onChange={(e) => onChange('idNumber', e.target.value)} />
      </label>
      <label className="field">
        Quê quán
        <input value={fields.hometown} maxLength={100} onChange={(e) => onChange('hometown', e.target.value)} />
      </label>
      <label className="field">
        Tạm trú đến
        <DateInput
          value={fields.temporaryResidenceUntil}
          onChange={(iso) => onChange('temporaryResidenceUntil', iso)}
        />
      </label>
    </>
  )
}

function TenantsPage({ onOpenRoom }: { onOpenRoom?: OpenRoom }) {
  const [tenants, setTenants] = useState<TenantResponse[] | null>(null)
  const [stays, setStays] = useState<StaysState>({ status: 'loading' })
  const [error, setError] = useState('')
  const [fields, setFields] = useState<TenantFields>(EMPTY_FIELDS)
  // Hộp thoại Thêm người thuê đang mở
  const [creating, setCreating] = useState(false)
  // Người thuê đang mở trong khung sửa (null = khung đóng)
  const [draft, setDraft] = useState<TenantDraft | null>(null)
  // Người thuê đang mở hộp thoại Xe
  const [vehiclesTenant, setVehiclesTenant] = useState<TenantResponse | null>(null)

  async function reload() {
    setTenants(await listTenants())
  }

  useEffect(() => {
    listTenants()
      .then(setTenants)
      .catch((e: Error) => setError(e.message))
  }, [])

  // Phòng đang ở + ngày vào: request riêng, lỗi chỉ hiện "–" ở 2 cột đó, danh sách vẫn hiện
  useEffect(() => {
    let cancelled = false
    listResidents()
      .then((residents) => {
        if (!cancelled) setStays({ status: 'ready', byTenant: currentStayByTenant(residents), today: todayIso() })
      })
      .catch(() => {
        if (!cancelled) setStays({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Mỗi lần mở là một form trống
  function openCreate() {
    setFields(EMPTY_FIELDS)
    setCreating(true)
  }

  // Lỗi khi thêm: FormDialog bắt và hiện trong hộp (hộp vẫn mở).
  // Thêm xong: tải lại bảng (lỗi tải lại hiện ở trang) rồi đóng hộp.
  async function handleCreate() {
    await createTenant(toRequest(fields))
    try {
      await reload()
      setError('')
    } catch (e) {
      setError(savedButReloadFailed(e))
    }
    setCreating(false)
  }

  // Lỗi khi lưu: EditDrawer bắt và hiện trong khung (khung vẫn mở).
  // Lưu xong: tải lại bảng (lỗi tải lại hiện ở trang, không phải trong khung — vì đã lưu được) rồi đóng khung.
  async function saveDraft(current: TenantDraft) {
    await updateTenant(current.id, toRequest(current))
    try {
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
    // chỉ đóng nếu khung vẫn đang mở đúng người này
    setDraft((open) => (open?.id === current.id ? null : open))
  }

  async function handleDelete(tenant: TenantResponse) {
    // Backend xoá xe (FK cascade) và giấy tờ (DocumentService) cùng người thuê
    if (!window.confirm(`Xoá người thuê ${tenant.fullName}? Xe và giấy tờ (ảnh CCCD…) của người này cũng bị xoá.`)) return
    try {
      await deleteTenant(tenant.id)
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  function setField(field: keyof TenantFields, value: string) {
    setFields((current) => ({ ...current, [field]: value }))
  }

  function setDraftField(field: keyof TenantFields, value: string) {
    setDraft((current) => current && { ...current, [field]: value })
  }

  const rowActions: TenantRowActions = {
    remove: (tenant) => void handleDelete(tenant),
    openVehicles: setVehiclesTenant,
    openRoom: onOpenRoom && ((roomId) => onOpenRoom(roomId)),
    stays,
  }

  // Thêm / xoá xe trong hộp thoại: cập nhật số xe trên bảng, không cần tải lại cả danh sách
  function handleVehicleCount(tenantId: number, count: number) {
    setTenants((current) => current?.map((t) => (t.id === tenantId ? { ...t, vehicleCount: count } : t)) ?? null)
  }

  return (
    <section>
      <div className="page-header">
        <h1>Người thuê</h1>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={18} aria-hidden="true" />
          Thêm người thuê
        </button>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {tenants === null ? (
        !error && <p>Đang tải...</p>
      ) : tenants.length === 0 ? (
        <p className="empty-state">Chưa có người thuê nào. Bấm “Thêm người thuê” để thêm người đầu tiên.</p>
      ) : (
        <TenantRowContext.Provider value={rowActions}>
          <DataTable
            data={tenants}
            columns={columns}
            getRowId={(tenant) => String(tenant.id)}
            rowClick={{ open: (tenant) => setDraft(toDraft(tenant)), label: (tenant) => `Sửa người thuê ${tenant.fullName}` }}
          />
        </TenantRowContext.Provider>
      )}

      {creating && (
        <FormDialog
          title="Thêm người thuê"
          submitLabel="Thêm"
          dirty={Object.values(fields).some((value) => value !== '')}
          onClose={() => setCreating(false)}
          onSubmit={handleCreate}
        >
          <TenantInputs fields={fields} onChange={setField} />
        </FormDialog>
      )}

      {draft && (
        <EditDrawer
          title={`Sửa người thuê ${draft.originalName}`}
          onClose={() => setDraft(null)}
          onSave={() => saveDraft(draft)}
        >
          <TenantInputs fields={draft} onChange={setDraftField} />
        </EditDrawer>
      )}

      {vehiclesTenant && (
        <VehiclesDialog
          tenant={vehiclesTenant}
          onClose={() => setVehiclesTenant(null)}
          onCountChange={(count) => handleVehicleCount(vehiclesTenant.id, count)}
        />
      )}
    </section>
  )
}

export default TenantsPage
