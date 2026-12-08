import { createContext, useContext, useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { createTenant, deleteTenant, listTenants, updateTenant } from '../api/tenants'
import type { TenantRequest, TenantResponse } from '../api/types'
import DataTable from '../components/DataTable'
import { columnsFor } from '../lib/dataTable'

// Ô đang sửa trên một dòng của bảng
interface TenantDraft {
  id: number
  fullName: string
  phone: string
  idNumber: string
}

type DraftField = 'fullName' | 'phone' | 'idNumber'

function toRequest(fullName: string, phone: string, idNumber: string): TenantRequest {
  return {
    fullName: fullName.trim().toLocaleUpperCase('vi'),
    phone: phone.trim(),
    // Backend yêu cầu đúng 12 chữ số hoặc null, nên chuỗi rỗng phải gửi là null
    idNumber: idNumber.trim() === '' ? null : idNumber.trim(),
  }
}

// Trạng thái sửa trên dòng đi qua context (xem giải thích ở RoomsPage)
interface TenantRowActions {
  draft: TenantDraft | null
  setDraft: (draft: TenantDraft | null) => void
  save: () => void
  remove: (tenant: TenantResponse) => void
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
        onClick={() =>
          setDraft({ id: tenant.id, fullName: tenant.fullName, phone: tenant.phone, idNumber: tenant.idNumber ?? '' })
        }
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
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [idNumber, setIdNumber] = useState('')
  const [draft, setDraft] = useState<TenantDraft | null>(null)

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
      await createTenant(toRequest(fullName, phone, idNumber))
      await reload()
      setFullName('')
      setPhone('')
      setIdNumber('')
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function saveDraft() {
    if (!draft) return
    try {
      await updateTenant(draft.id, toRequest(draft.fullName, draft.phone, draft.idNumber))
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
    if (event.key === 'Enter') {
      event.preventDefault()
      void saveDraft()
    } else if (event.key === 'Escape') {
      setDraft(null)
    }
  }

  const rowActions: TenantRowActions = {
    draft,
    setDraft,
    save: () => void saveDraft(),
    remove: (tenant) => void handleDelete(tenant),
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
          <input className="uppercase" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </label>
        <label className="field">
          Số điện thoại
          <input value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </label>
        <label className="field">
          CCCD
          <input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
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
    </section>
  )
}

export default TenantsPage
