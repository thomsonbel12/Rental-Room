import { createContext, useContext, useEffect, useState } from 'react'
import type { CurrentVehicleResponse } from '../api/types'
import { listCurrentVehicles } from '../api/vehicles'
import DataTable from '../components/DataTable'
import RoomLink from '../components/RoomLink'
import TenantLink from '../components/TenantLink'
import { columnsFor } from '../lib/dataTable'
import ExportCsvButton from '../components/ExportCsvButton'
import { downloadCsv } from '../lib/csv'
import { vehiclesCsv } from '../lib/exports'
import { formatVnd, todayIso } from '../lib/format'
import { filterVehicles, summarizeVehicles, VEHICLE_TYPE_LABELS } from '../lib/vehicles'
import type { OpenRoom } from '../navigation'

// Mở phòng từ ô đi qua context (TanStack ghi nhớ ô — xem RoomsPage). Chủ xe mở hồ sơ qua TenantLink.
const OpenRoomContext = createContext<((roomId: number) => void) | undefined>(undefined)

function RoomCell({ vehicle }: { vehicle: CurrentVehicleResponse }) {
  const openRoom = useContext(OpenRoomContext)
  return <RoomLink code={vehicle.roomCode} onOpen={openRoom && (() => openRoom(vehicle.roomId))} />
}

const compareVi = (a: unknown, b: unknown) => String(a ?? '').localeCompare(String(b ?? ''), 'vi')

const column = columnsFor<CurrentVehicleResponse>()
const columns = [
  column.accessor('type', {
    header: 'Loại',
    sortFn: (a, b) => compareVi(VEHICLE_TYPE_LABELS[a.original.type], VEHICLE_TYPE_LABELS[b.original.type]),
    cell: ({ row }) => VEHICLE_TYPE_LABELS[row.original.type],
  }),
  column.accessor('plate', {
    header: 'Biển số',
    sortFn: (a, b, id) => compareVi(a.getValue(id), b.getValue(id)),
    meta: { className: 'nowrap tabular-nums' },
    cell: ({ row }) => row.original.plate ?? <span className="text-ink-muted">Không biển</span>,
  }),
  column.accessor('ownerName', {
    header: 'Chủ xe',
    sortFn: (a, b, id) => compareVi(a.getValue(id), b.getValue(id)),
    cell: ({ row }) => <TenantLink tenantId={row.original.tenantId} name={row.original.ownerName} />,
  }),
  column.accessor('roomCode', {
    header: 'Phòng',
    sortFn: (a, b, id) => compareVi(a.getValue(id), b.getValue(id)),
    cell: ({ row }) => <RoomCell vehicle={row.original} />,
  }),
  column.accessor('monthlyFee', {
    header: 'Phí/tháng',
    meta: { className: 'num' },
    cell: ({ row }) => formatVnd(row.original.monthlyFee),
  }),
  column.accessor('note', {
    header: 'Ghi chú',
    enableSorting: false,
    cell: ({ row }) => row.original.note,
  }),
]

// Xe trong trọ: xe của mọi người đang ở (GET /api/vehicles/current), kể cả xe phí 0.
// Thêm / sửa xe vẫn làm ở hộp thoại Xe (trang Người thuê, Người đang ở).
function VehiclesPage({ onOpenRoom }: { onOpenRoom?: OpenRoom }) {
  const [vehicles, setVehicles] = useState<CurrentVehicleResponse[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    listCurrentVehicles()
      .then(setVehicles)
      .catch((e: Error) => setError(e.message))
  }, [])

  const summary = vehicles && summarizeVehicles(vehicles)
  const shown = vehicles ? filterVehicles(vehicles, query) : []
  const filtering = query.trim() !== ''

  return (
    <section>
      <div className="page-header">
        <h1>Xe trong trọ</h1>
        {/* Xuất đúng các dòng đang hiện (sau bộ lọc) */}
        <ExportCsvButton
          onClick={() => downloadCsv(`xe-trong-tro-${todayIso()}.csv`, vehiclesCsv(shown))}
          empty={shown.length === 0}
          emptyTitle="Không có xe nào trong danh sách để xuất"
        />
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {vehicles === null || summary === null ? (
        !error && <p>Đang tải...</p>
      ) : vehicles.length === 0 ? (
        <p className="empty-state">Chưa có xe nào trong trọ. Thêm xe cho người thuê ở trang Người thuê (cột Xe).</p>
      ) : (
        <>
          <div className="card list-toolbar">
            <div>
              <p className="list-summary">
                {summary.total} xe trong trọ, phí gửi {formatVnd(summary.monthlyFee)}/tháng
              </p>
              <p className="list-summary-note">{summary.byType}</p>
              {filtering && (
                <p className="list-summary-note" aria-live="polite">
                  {shown.length} / {vehicles.length} xe khớp
                </p>
              )}
            </div>
            <label className="field filter mb-0">
              Tìm biển số, chủ xe
              <input
                type="search"
                placeholder="Biển số, chủ xe hoặc phòng…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          {shown.length === 0 ? (
            <p className="empty-state">Không có xe nào khớp “{query.trim()}”.</p>
          ) : (
            <OpenRoomContext.Provider value={onOpenRoom && ((roomId) => onOpenRoom(roomId))}>
              <DataTable data={shown} columns={columns} getRowId={(v) => String(v.id)} />
            </OpenRoomContext.Provider>
          )}
        </>
      )}
    </section>
  )
}

export default VehiclesPage
