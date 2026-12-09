import { createContext, useContext, useEffect, useState } from 'react'
import { Plus, Printer, Trash2 } from 'lucide-react'
import { listContracts } from '../api/contracts'
import { createRoom, deleteRoom, listRooms, updateRoom } from '../api/rooms'
import type { RoomRequest, RoomResponse } from '../api/types'
import DataTable from '../components/DataTable'
import EditDrawer from '../components/EditDrawer'
import FormDialog from '../components/FormDialog'
import IconButton from '../components/IconButton'
import { columnsFor } from '../lib/dataTable'
import MoneyInput from '../components/MoneyInput'
import RoomLink from '../components/RoomLink'
import { formatVnd } from '../lib/format'
import type { OpenRoom } from '../navigation'
import { savedButReloadFailed } from '../lib/messages'

// Phòng đang sửa trong khung trượt (giá trị dạng chuỗi như trong ô nhập)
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

// Thao tác trong ô đi qua context: TanStack ghi nhớ hàng/ô, nên ô phải tự đọc
// giá trị mới nhất thay vì dựa vào biến bị "đóng băng" lúc khai báo cột.
interface RoomRowActions {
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
  const { onOpenRoom } = useRoomRow()
  return <RoomLink code={room.code} onOpen={onOpenRoom && (() => onOpenRoom(room.id))} />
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

function ActionsCell({ room }: { room: RoomResponse }) {
  const { remove } = useRoomRow()
  return (
    <IconButton label={`Xoá phòng ${room.code}`} danger onClick={() => remove(room)}>
      <Trash2 size={18} aria-hidden="true" />
    </IconButton>
  )
}

// Một dòng của bản in danh sách phòng: tên người đứng tên hợp đồng đang hiệu lực (null = phòng trống)
interface PrintRow {
  room: RoomResponse
  tenantName: string | null
}

// Bảng chỉ hiện khi in (.print-only); bảng trên màn hình bị ẩn khi in (.no-print) để không in hai lần
function RoomPrintTable({ rows }: { rows: PrintRow[] }) {
  return (
    <div className="print-only">
      <h2>Danh sách phòng</h2>
      <table className="table-responsive">
        <thead>
          <tr>
            <th>Phòng</th>
            <th>Tình trạng</th>
            <th>Người thuê</th>
            <th className="num">Tiền phòng</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ room, tenantName }) => (
            <tr key={room.id}>
              <td data-label="Phòng">{room.code}</td>
              <td data-label="Tình trạng">
                {room.occupied ? 'Đang thuê' : 'Trống'}
                {room.hasDebt && ', còn nợ'}
              </td>
              <td data-label="Người thuê">{tenantName ?? ''}</td>
              <td data-label="Tiền phòng" className="num">
                {formatVnd(room.monthlyRent)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
    cell: ({ row }) => formatVnd(row.original.monthlyRent),
  }),
  column.display({
    id: 'status',
    header: 'Tình trạng',
    cell: ({ row }) => <StatusCell room={row.original} />,
  }),
  column.accessor('note', {
    header: 'Ghi chú',
    enableSorting: false,
    cell: ({ row }) => row.original.note,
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
  // Hộp thoại Thêm phòng đang mở
  const [creating, setCreating] = useState(false)
  // Phòng đang mở trong khung sửa (null = khung đóng)
  const [draft, setDraft] = useState<RoomDraft | null>(null)
  // Bản in danh sách phòng: dựng khi bấm "In danh sách" (cần tên người thuê từ hợp đồng), vẽ xong thì mở hộp in
  const [printRows, setPrintRows] = useState<PrintRow[] | null>(null)
  const [preparingPrint, setPreparingPrint] = useState(false)
  // Tăng mỗi lần bấm để bấm lại vẫn mở hộp in (kể cả khi dữ liệu không đổi)
  const [printRequest, setPrintRequest] = useState(0)

  useEffect(() => {
    if (printRequest > 0) window.print()
  }, [printRequest])

  // In xong (hoặc huỷ hộp in): bỏ bản in để lần in sau (kể cả Ctrl+P) không dùng tên người thuê cũ —
  // bấm "In danh sách" lần nữa luôn tải lại hợp đồng
  useEffect(() => {
    const clear = () => setPrintRows(null)
    window.addEventListener('afterprint', clear)
    return () => window.removeEventListener('afterprint', clear)
  }, [])

  async function handlePrint() {
    if (!rooms) return
    setPreparingPrint(true)
    try {
      const contracts = await listContracts('ACTIVE')
      const tenantByRoom = new Map(contracts.map((c) => [c.roomId, c.tenantName]))
      const sorted = [...rooms].sort((a, b) => a.code.localeCompare(b.code, 'vi', { numeric: true }))
      setPrintRows(sorted.map((room) => ({ room, tenantName: tenantByRoom.get(room.id) ?? null })))
      setPrintRequest((n) => n + 1)
      setError('')
    } catch (e) {
      setError(`Không chuẩn bị được bản in: ${(e as Error).message}`)
    } finally {
      setPreparingPrint(false)
    }
  }

  async function reload() {
    setRooms(await listRooms())
    setPrintRows(null) // danh sách đổi: bản in cũ không còn đúng, dựng lại khi bấm In
  }

  useEffect(() => {
    listRooms()
      .then(setRooms)
      .catch((e: Error) => setError(e.message))
  }, [])

  // Mỗi lần mở là một form trống
  function openCreate() {
    setCode('')
    setMonthlyRent('')
    setNote('')
    setCreating(true)
  }

  // Lỗi khi thêm: FormDialog bắt và hiện trong hộp (hộp vẫn mở).
  // Thêm xong: tải lại bảng (lỗi tải lại hiện ở trang) rồi đóng hộp.
  async function handleCreate() {
    await createRoom(toRequest(code, monthlyRent, note))
    try {
      await reload()
      setError('')
    } catch (e) {
      setError(savedButReloadFailed(e))
    }
    setCreating(false)
  }

  function openDraft(room: RoomResponse) {
    setDraft({ id: room.id, code: room.code, monthlyRent: String(room.monthlyRent), note: room.note ?? '' })
  }

  // Lỗi khi lưu: EditDrawer bắt và hiện trong khung (khung vẫn mở).
  // Lưu xong: tải lại bảng (lỗi tải lại hiện ở trang, không phải trong khung — vì đã lưu được) rồi đóng khung.
  async function saveDraft(current: RoomDraft) {
    await updateRoom(current.id, toRequest(current.code, current.monthlyRent, current.note))
    try {
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
    // chỉ đóng nếu khung vẫn đang mở đúng phòng này
    setDraft((open) => (open?.id === current.id ? null : open))
  }

  async function handleDelete(room: RoomResponse) {
    // Phiếu sửa chữa của phòng bị xoá theo (FK ON DELETE CASCADE)
    if (!window.confirm(`Xoá phòng ${room.code}? Các phiếu sửa chữa của phòng cũng bị xoá.`)) return
    try {
      await deleteRoom(room.id)
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const rowActions: RoomRowActions = {
    remove: (room) => void handleDelete(room),
    onOpenRoom,
  }

  return (
    <section>
      <div className="page-header">
        <h1>Phòng</h1>
        <div className="page-header-tools">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!rooms || rooms.length === 0 || preparingPrint}
            title={!rooms || rooms.length === 0 ? 'Chưa có phòng nào để in' : undefined}
            onClick={() => void handlePrint()}
          >
            <Printer size={18} aria-hidden="true" />
            In danh sách
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={18} aria-hidden="true" />
            Thêm phòng
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {rooms === null ? (
        !error && <p>Đang tải...</p>
      ) : rooms.length === 0 ? (
        <p className="empty-state">Chưa có phòng nào. Bấm “Thêm phòng” để thêm phòng đầu tiên.</p>
      ) : (
        // Đã dựng bản in: bảng màn hình không in (chỉ in bảng gọn ở dưới)
        <div className={printRows ? 'no-print' : undefined}>
          <RoomRowContext.Provider value={rowActions}>
            <DataTable
              data={rooms}
              columns={columns}
              getRowId={(room) => String(room.id)}
              rowClick={{ open: openDraft, label: (room) => `Sửa phòng ${room.code}` }}
            />
          </RoomRowContext.Provider>
        </div>
      )}
      {printRows && <RoomPrintTable rows={printRows} />}

      {creating && (
        <FormDialog
          title="Thêm phòng"
          submitLabel="Thêm"
          dirty={code !== '' || monthlyRent !== '' || note !== ''}
          onClose={() => setCreating(false)}
          onSubmit={handleCreate}
        >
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
        </FormDialog>
      )}

      {draft && (
        <EditDrawer
          title={`Sửa phòng ${rooms?.find((r) => r.id === draft.id)?.code ?? draft.code}`}
          onClose={() => setDraft(null)}
          onSave={() => saveDraft(draft)}
          // Ô tiền phòng trống thì không lưu (Number('') sẽ thành 0 đồng)
          saveDisabled={draft.monthlyRent === ''}
        >
          <label className="field">
            Mã phòng
            <input
              className="uppercase"
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value })}
              required
            />
          </label>
          <label className="field">
            Tiền phòng
            <MoneyInput value={draft.monthlyRent} onChange={(v) => setDraft({ ...draft, monthlyRent: v })} required />
          </label>
          <label className="field">
            Ghi chú
            <input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>
        </EditDrawer>
      )}
    </section>
  )
}

export default RoomsPage
