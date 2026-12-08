import { createContext, useContext, useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { createTenant, deleteTenant, listTenants, updateTenant } from '../api/tenants'
import type { TenantRequest, TenantResponse } from '../api/types'
import DataTable from '../components/DataTable'
import { columnsFor } from '../lib/dataTable'
import { formatDate, todayIso } from '../lib/format'
import DateInput from '../components/DateInput'
import VehiclesDialog from '../components/VehiclesDialog'

// Giá trị các ô nhập (form Thêm và dòng đang sửa); ô trống là chuỗi rỗng
interface TenantFields {
  fullName: string
  phone: string
  idNumber: string
  hometown: string
  temporaryResidenceUntil: string
}

// Ô đang sửa trên một dòng của bảng
interface TenantDraft extends TenantFields {
  id: number
}

type DraftField = 'fullName' | 'phone' | 'idNumber' | 'hometown'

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
    fullName: tenant.fullName,
    phone: tenant.phone,
    idNumber: tenant.idNumber ?? '',
    hometown: tenant.hometown ?? '',
    temporaryResidenceUntil: tenant.temporaryResidenceUntil ?? '',
  }
}

// Trạng thái sửa trên dòng đi qua context (xem giải thích ở RoomsPage)
interface TenantRowActions {
  draft: TenantDraft | null
  setDraft: (draft: TenantDraft | null) => void
  save: () => void
  remove: (tenant: TenantResponse) => void
  openVehicles: (tenant: TenantResponse) => void
}

const TenantRowContext = createContext<TenantRowActions | null>(null)

function useTenantRow(): TenantRowActions {
  const actions = useContext(TenantRowContext)
  if (!actions) throw new Error('TenantRowContext chưa được cung cấp')
  return actions
}

// Một ô chữ: đang sửa dòng này thì là ô nhập, không thì hiện giá trị
function TextCell({ tenant, field, label }: { tenant: TenantResponse; field: DraftField; label: string }) {
  const { draft, setDraft } = useTenantRow()
  if (draft?.id === tenant.id) {
    return (
      <input
        aria-label={label}
        className={field === 'fullName' ? 'uppercase' : undefined}
        value={draft[field]}
        onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
      />
    )
  }
  return <>{tenant[field]}</>
}

// Tạm trú: chưa đăng ký / hết hạn (cảnh báo) / còn hạn đến ngày
function ResidenceCell({ tenant }: { tenant: TenantResponse }) {
  const { draft, setDraft } = useTenantRow()
  if (draft?.id === tenant.id) {
    return (
      <DateInput
        aria-label="Tạm trú đến"
        value={draft.temporaryResidenceUntil}
        onChange={(iso) => setDraft({ ...draft, temporaryResidenceUntil: iso })}
      />
    )
  }
  const until = tenant.temporaryResidenceUntil
  if (until === null) return <span className="badge badge-muted">Chưa đăng ký</span>
  if (until < todayIso()) return <span className="badge badge-warning">Hết hạn {formatDate(until)}</span>
  return <>Đến {formatDate(until)}</>
}

// Nút mở hộp thoại quản lý xe, kèm số xe hiện có
function VehiclesCell({ tenant }: { tenant: TenantResponse }) {
  const { openVehicles } = useTenantRow()
  return (
    <button
      type="button"
      className="btn btn-secondary nowrap"
      aria-label={`Xe của ${tenant.fullName}`}
      onClick={() => openVehicles(tenant)}
    >
      Xe ({tenant.vehicleCount})
    </button>
  )
}

function ActionsCell({ tenant }: { tenant: TenantResponse }) {
  const { draft, setDraft, save, remove } = useTenantRow()
  if (draft?.id === tenant.id) {
    return (
      <>
        <button type="button" className="btn btn-primary" onClick={save}>
          Lưu
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>
          Huỷ
        </button>
      </>
    )
  }
  return (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => setDraft(toDraft(tenant))}
      >
        Sửa
      </button>
      <button type="button" className="btn btn-danger" onClick={() => remove(tenant)}>
        Xoá
      </button>
    </>
  )
}

const column = columnsFor<TenantResponse>()
const columns = [
  column.accessor('fullName', {
    header: 'Họ tên',
    // So theo tiếng Việt (Đ sau D, dấu đúng thứ tự)
    sortFn: (a, b, id) => String(a.getValue(id)).localeCompare(String(b.getValue(id)), 'vi'),
    cell: ({ row }) => <TextCell tenant={row.original} field="fullName" label="Họ tên" />,
  }),
  column.accessor('phone', {
    header: 'Số điện thoại',
    enableSorting: false,
    cell: ({ row }) => <TextCell tenant={row.original} field="phone" label="Số điện thoại" />,
  }),
  column.accessor('idNumber', {
    header: 'CCCD',
    enableSorting: false,
    cell: ({ row }) => <TextCell tenant={row.original} field="idNumber" label="CCCD" />,
  }),
  column.accessor('hometown', {
    header: 'Quê quán',
    enableSorting: false,
    cell: ({ row }) => <TextCell tenant={row.original} field="hometown" label="Quê quán" />,
  }),
  column.accessor('temporaryResidenceUntil', {
    header: 'Tạm trú',
    // chưa đăng ký (null) xếp trước, rồi theo ngày hết hạn
    sortFn: (a, b, id) => String(a.getValue(id) ?? '').localeCompare(String(b.getValue(id) ?? '')),
    cell: ({ row }) => <ResidenceCell tenant={row.original} />,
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

function TenantsPage() {
  const [tenants, setTenants] = useState<TenantResponse[] | null>(null)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<TenantFields>(EMPTY_FIELDS)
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

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    try {
      await createTenant(toRequest(fields))
      await reload()
      setFields(EMPTY_FIELDS)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function saveDraft() {
    if (!draft) return
    try {
      await updateTenant(draft.id, toRequest(draft))
      await reload()
      setDraft(null)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function handleDelete(tenant: TenantResponse) {
    if (!window.confirm(`Xoá người thuê ${tenant.fullName}?`)) return
    try {
      await deleteTenant(tenant.id)
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  // Đang sửa một dòng: Enter lưu, Escape huỷ
  function handleRowKeyDown(tenant: TenantResponse, event: KeyboardEvent<HTMLTableRowElement>) {
    if (draft?.id !== tenant.id) return
    // Enter trên nút (Lưu / Huỷ) để nút tự xử lý, không thì Enter ở nút Huỷ lại thành lưu
    if (event.target instanceof HTMLButtonElement) return
    if (event.key === 'Enter') {
      event.preventDefault()
      void saveDraft()
    } else if (event.key === 'Escape') {
      setDraft(null)
    }
  }

  function setField(field: keyof TenantFields, value: string) {
    setFields((current) => ({ ...current, [field]: value }))
  }

  const rowActions: TenantRowActions = {
    draft,
    setDraft,
    save: () => void saveDraft(),
    remove: (tenant) => void handleDelete(tenant),
    openVehicles: setVehiclesTenant,
  }

  // Thêm / xoá xe trong hộp thoại: cập nhật số xe trên bảng, không cần tải lại cả danh sách
  function handleVehicleCount(tenantId: number, count: number) {
    setTenants((current) => current?.map((t) => (t.id === tenantId ? { ...t, vehicleCount: count } : t)) ?? null)
  }

  return (
    <section>
      <div className="page-header">
        <h1>Người thuê</h1>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      <form className="card form-grid" aria-label="Thêm người thuê" onSubmit={handleCreate}>
        <label className="field">
          Họ tên
          <input
            className="uppercase"
            value={fields.fullName}
            onChange={(e) => setField('fullName', e.target.value)}
            required
          />
        </label>
        <label className="field">
          Số điện thoại
          <input value={fields.phone} onChange={(e) => setField('phone', e.target.value)} required />
        </label>
        <label className="field">
          CCCD
          <input value={fields.idNumber} onChange={(e) => setField('idNumber', e.target.value)} />
        </label>
        <label className="field">
          Quê quán
          <input value={fields.hometown} maxLength={100} onChange={(e) => setField('hometown', e.target.value)} />
        </label>
        <label className="field">
          Tạm trú đến
          <DateInput
            value={fields.temporaryResidenceUntil}
            onChange={(iso) => setField('temporaryResidenceUntil', iso)}
          />
        </label>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            Thêm
          </button>
        </div>
      </form>

      {tenants === null ? (
        !error && <p>Đang tải...</p>
      ) : tenants.length === 0 ? (
        <p className="empty-state">Chưa có người thuê nào. Thêm người thuê ở khung phía trên.</p>
      ) : (
        <TenantRowContext.Provider value={rowActions}>
          <DataTable
            data={tenants}
            columns={columns}
            getRowId={(tenant) => String(tenant.id)}
            onRowKeyDown={handleRowKeyDown}
          />
        </TenantRowContext.Provider>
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
