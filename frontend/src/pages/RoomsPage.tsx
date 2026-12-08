import { createContext, useContext, useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { createRoom, deleteRoom, listRooms, updateRoom } from '../api/rooms'
import type { RoomRequest, RoomResponse } from '../api/types'
import DataTable from '../components/DataTable'
import { columnsFor } from '../lib/dataTable'
import MoneyInput from '../components/MoneyInput'
import RoomLink from '../components/RoomLink'
import { formatVnd } from '../lib/format'
import type { OpenRoom } from '../navigation'

// Ô đang sửa trên một dòng của bảng (giá trị dạng chuỗi như trong ô nhập)
interface RoomDraft {
  id: number
  code: string
  monthlyRent: string
  note: string
}

function toRequest(code: string, monthlyRent: string, note: string): RoomRequest {
  return {
    code: code.trim().toLocaleUpperCase('vi'),
    monthlyRent: Number(monthlyRent),
    note: note.trim() === '' ? null : note.trim(),
  }
}

// Trạng thái sửa trên dòng đi qua context: TanStack ghi nhớ hàng/ô, nên ô phải tự đọc
// trạng thái mới nhất thay vì dựa vào biến bị "đóng băng" lúc khai báo cột.
interface RoomRowActions {
  draft: RoomDraft | null
  setDraft: (draft: RoomDraft | null) => void
  save: () => void
  remove: (room: RoomResponse) => void
  onOpenRoom?: OpenRoom
}

const RoomRowContext = createContext<RoomRowActions | null>(null)

function useRoomRow(): RoomRowActions {
  const actions = useContext(RoomRowContext)
  if (!actions) throw new Error('RoomRowContext chưa được cung cấp')
  return actions
}

function CodeCell({ room }: { room: RoomResponse }) {
  const { draft, setDraft, onOpenRoom } = useRoomRow()
  if (draft?.id === room.id) {
    return (
      <input
        aria-label="Mã phòng"
        className="uppercase"
        value={draft.code}
        onChange={(e) => setDraft({ ...draft, code: e.target.value })}
      />
    )
  }
  return <RoomLink code={room.code} onOpen={onOpenRoom && (() => onOpenRoom(room.id))} />
}

function RentCell({ room }: { room: RoomResponse }) {
  const { draft, setDraft } = useRoomRow()
  if (draft?.id === room.id) {
    return (
      <MoneyInput aria-label="Tiền phòng" value={draft.monthlyRent} onChange={(v) => setDraft({ ...draft, monthlyRent: v })} />
    )
  }
  return <>{formatVnd(room.monthlyRent)}</>
}

// Tình trạng luôn có chữ (không chỉ dựa vào màu)
function StatusCell({ room }: { room: RoomResponse }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`badge ${room.occupied ? 'badge-success' : 'badge-muted'}`}>
        {room.occupied ? 'Đang thuê' : 'Trống'}
      </span>
      {room.hasDebt && <span className="badge badge-warning">Còn nợ</span>}
    </span>
  )
}

function NoteCell({ room }: { room: RoomResponse }) {
  const { draft, setDraft } = useRoomRow()
  if (draft?.id === room.id) {
    return <input aria-label="Ghi chú" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
  }
  return <>{room.note}</>
}

function ActionsCell({ room }: { room: RoomResponse }) {
  const { draft, setDraft, save, remove } = useRoomRow()
  if (draft?.id === room.id) {
    return (
      <>
        <button type="button" className="btn btn-primary" onClick={save} disabled={draft.monthlyRent === ''}>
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
          setDraft({ id: room.id, code: room.code, monthlyRent: String(room.monthlyRent), note: room.note ?? '' })
        }
      >
        Sửa
      </button>
      <button type="button" className="btn btn-danger" onClick={() => remove(room)}>
        Xoá
      </button>
    </>
  )
}

const column = columnsFor<RoomResponse>()
const columns = [
  column.accessor('code', {
    header: 'Mã phòng',
    sortFn: 'alphanumeric',
    cell: ({ row }) => <CodeCell room={row.original} />,
  }),
  column.accessor('monthlyRent', {
    header: 'Tiền phòng',
    sortFn: 'basic',
    meta: { className: 'num' },
    cell: ({ row }) => <RentCell room={row.original} />,
  }),
  column.display({
    id: 'status',
    header: 'Tình trạng',
    cell: ({ row }) => <StatusCell room={row.original} />,
  }),
  column.accessor('note', {
    header: 'Ghi chú',
    enableSorting: false,
    cell: ({ row }) => <NoteCell room={row.original} />,
  }),
  column.display({
    id: 'actions',
    header: '',
    meta: { className: 'actions' },
    cell: ({ row }) => <ActionsCell room={row.original} />,
  }),
]

function RoomsPage({ onOpenRoom }: { onOpenRoom?: OpenRoom }) {
  const [rooms, setRooms] = useState<RoomResponse[] | null>(null)
  const [error, setError] = useState('')
  const [code, setCode] = useState('')
  const [monthlyRent, setMonthlyRent] = useState('')
  const [note, setNote] = useState('')
  const [draft, setDraft] = useState<RoomDraft | null>(null)

  async function reload() {
    setRooms(await listRooms())
  }

  useEffect(() => {
    listRooms()
      .then(setRooms)
      .catch((e: Error) => setError(e.message))
  }, [])

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    try {
      await createRoom(toRequest(code, monthlyRent, note))
      await reload()
      setCode('')
      setMonthlyRent('')
      setNote('')
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function saveDraft() {
    // Ô tiền phòng trống thì không lưu (Number('') sẽ thành 0 đồng)
    if (!draft || draft.monthlyRent === '') return
    try {
      await updateRoom(draft.id, toRequest(draft.code, draft.monthlyRent, draft.note))
      await reload()
      setDraft(null)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function handleDelete(room: RoomResponse) {
    if (!window.confirm(`Xoá phòng ${room.code}?`)) return
    try {
      await deleteRoom(room.id)
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  // Đang sửa một dòng: Enter lưu, Escape huỷ
  function handleRowKeyDown(room: RoomResponse, event: KeyboardEvent<HTMLTableRowElement>) {
    if (draft?.id !== room.id) return
    // Enter trên nút (Lưu / Huỷ) để nút tự xử lý, không thì Enter ở nút Huỷ lại thành lưu
    if (event.target instanceof HTMLButtonElement) return
    if (event.key === 'Enter') {
      event.preventDefault()
      void saveDraft()
    } else if (event.key === 'Escape') {
      setDraft(null)
    }
  }

  const rowActions: RoomRowActions = {
    draft,
    setDraft,
    save: () => void saveDraft(),
    remove: (room) => void handleDelete(room),
    onOpenRoom,
  }

  return (
    <section>
      <div className="page-header">
        <h1>Phòng</h1>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      <form className="card form-grid" aria-label="Thêm phòng" onSubmit={handleCreate}>
        <label className="field">
          Mã phòng
          <input className="uppercase" value={code} onChange={(e) => setCode(e.target.value)} required />
        </label>
        <label className="field">
          Tiền phòng
          <MoneyInput value={monthlyRent} onChange={setMonthlyRent} required />
        </label>
        <label className="field">
          Ghi chú
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            Thêm
          </button>
        </div>
      </form>

      {rooms === null ? (
        !error && <p>Đang tải...</p>
      ) : rooms.length === 0 ? (
        <p className="empty-state">Chưa có phòng nào. Thêm phòng đầu tiên ở khung phía trên.</p>
      ) : (
        <RoomRowContext.Provider value={rowActions}>
          <DataTable data={rooms} columns={columns} getRowId={(room) => String(room.id)} onRowKeyDown={handleRowKeyDown} />
        </RoomRowContext.Provider>
      )}
    </section>
  )
}

export default RoomsPage
