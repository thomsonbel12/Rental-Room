import { Motorbike } from 'lucide-react'
import { createContext, useContext, useEffect, useState } from 'react'
import { listResidents } from '../api/residents'
import type { ResidentResponse } from '../api/types'
import DataTable from '../components/DataTable'
import IconButton from '../components/IconButton'
import ResidenceBadge from '../components/ResidenceBadge'
import RoomLink from '../components/RoomLink'
import TenantLink from '../components/TenantLink'
import VehiclesDialog from '../components/VehiclesDialog'
import { columnsFor } from '../lib/dataTable'
import ExportCsvButton from '../components/ExportCsvButton'
import { downloadCsv } from '../lib/csv'
import { residentsCsv } from '../lib/exports'
import { formatDate, todayIso } from '../lib/format'
import { filterResidents, ROLE_LABELS, summarizeResidents } from '../lib/residents'
import type { OpenRoom } from '../navigation'

// Thao tác trong ô đi qua context (TanStack ghi nhớ ô — xem RoomsPage). Mở hồ sơ dùng OpenProfileContext (TenantLink).
interface ResidentRowActions {
  openRoom?: (roomId: number) => void
  openVehicles: (resident: ResidentResponse) => void
}

const ResidentRowContext = createContext<ResidentRowActions | null>(null)

function useResidentRow(): ResidentRowActions {
  const actions = useContext(ResidentRowContext)
  if (!actions) throw new Error('ResidentRowContext chưa được cung cấp')
  return actions
}

function RoomCell({ resident }: { resident: ResidentResponse }) {
  const { openRoom } = useResidentRow()
  return <RoomLink code={resident.roomCode} onOpen={openRoom && (() => openRoom(resident.roomId))} />
}

function VehiclesCell({ resident }: { resident: ResidentResponse }) {
  const { openVehicles } = useResidentRow()
  return (
    <IconButton
      label={`Xe của ${resident.fullName}`}
      title={`Xe của ${resident.fullName}: ${resident.vehicleCount} xe`}
      onClick={() => openVehicles(resident)}
    >
      <Motorbike size={18} aria-hidden="true" />
      <span>{resident.vehicleCount}</span>
    </IconButton>
  )
}

const compareVi = (a: unknown, b: unknown) => String(a ?? '').localeCompare(String(b ?? ''), 'vi')

const column = columnsFor<ResidentResponse>()
const columns = [
  column.accessor('fullName', {
    header: 'Tên',
    sortFn: (a, b, id) => compareVi(a.getValue(id), b.getValue(id)),
    cell: ({ row }) => <TenantLink tenantId={row.original.tenantId} name={row.original.fullName} />,
  }),
  column.accessor('roomCode', {
    header: 'Phòng',
    sortFn: (a, b, id) => compareVi(a.getValue(id), b.getValue(id)),
    cell: ({ row }) => <RoomCell resident={row.original} />,
  }),
  column.accessor('role', {
    header: 'Vai trò',
    cell: ({ row }) => ROLE_LABELS[row.original.role],
  }),
  column.accessor('moveInDate', {
    header: 'Ngày vào',
    sortFn: (a, b, id) => compareVi(a.getValue(id), b.getValue(id)),
    meta: { className: 'nowrap' },
    cell: ({ row }) => formatDate(row.original.moveInDate),
  }),
  column.accessor('temporaryResidenceUntil', {
    header: 'Tạm trú',
    // chưa đăng ký (null) xếp trước, rồi theo ngày hết hạn
    sortFn: (a, b, id) => compareVi(a.getValue(id), b.getValue(id)),
    cell: ({ row }) => <ResidenceBadge until={row.original.temporaryResidenceUntil} />,
  }),
  column.accessor('vehicleCount', {
    header: 'Xe',
    cell: ({ row }) => <VehiclesCell resident={row.original} />,
  }),
]

// Người đang ở: thành viên chưa dọn đi của hợp đồng còn hiệu lực (GET /api/residents, backend định nghĩa "đang ở").
function ResidentsPage({ onOpenRoom }: { onOpenRoom?: OpenRoom }) {
  const [residents, setResidents] = useState<ResidentResponse[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [vehiclesOf, setVehiclesOf] = useState<ResidentResponse | null>(null)

  useEffect(() => {
    listResidents()
      .then(setResidents)
      .catch((e: Error) => setError(e.message))
  }, [])

  // Thêm / xoá xe trong hộp thoại: cập nhật số xe trên bảng
  function handleVehicleCount(tenantId: number, count: number) {
    setResidents((current) => current?.map((r) => (r.tenantId === tenantId ? { ...r, vehicleCount: count } : r)) ?? null)
  }

  const actions: ResidentRowActions = {
    openRoom: onOpenRoom && ((roomId) => onOpenRoom(roomId)),
    openVehicles: setVehiclesOf,
  }

  const summary = residents && summarizeResidents(residents)
  const shown = residents ? filterResidents(residents, query) : []
  const filtering = query.trim() !== ''

  return (
    <section>
      <div className="page-header">
        <h1>Người đang ở</h1>
        {/* Xuất đúng các dòng đang hiện (sau bộ lọc) */}
        <ExportCsvButton
          onClick={() => downloadCsv(`nguoi-dang-o-${todayIso()}.csv`, residentsCsv(shown))}
          empty={shown.length === 0}
          emptyTitle="Không có người nào trong danh sách để xuất"
        />
      </div>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {residents === null ? (
        !error && <p>Đang tải...</p>
      ) : residents.length === 0 ? (
        <p className="empty-state">Chưa có ai đang ở. Tạo hợp đồng ở trang Hợp đồng để thêm người vào phòng.</p>
      ) : (
        <>
          <div className="card list-toolbar">
            <div>
              <p className="list-summary">
                {summary?.people} người đang ở trong {summary?.rooms} phòng
              </p>
              {filtering && (
                <p className="list-summary-note" aria-live="polite">
                  {shown.length} / {residents.length} người khớp bộ lọc
                </p>
              )}
            </div>
            <label className="field filter mb-0">
              Lọc theo tên, SĐT, phòng
              <input
                type="search"
                placeholder="Tên, SĐT hoặc phòng…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          {shown.length === 0 ? (
            <p className="empty-state">Không có ai khớp “{query.trim()}”.</p>
          ) : (
            <ResidentRowContext.Provider value={actions}>
              <DataTable data={shown} columns={columns} getRowId={(r) => `${r.contractId}-${r.tenantId}`} />
            </ResidentRowContext.Provider>
          )}
        </>
      )}

      {vehiclesOf && (
        <VehiclesDialog
          tenant={{ id: vehiclesOf.tenantId, fullName: vehiclesOf.fullName }}
          onClose={() => setVehiclesOf(null)}
          onCountChange={(count) => handleVehicleCount(vehiclesOf.tenantId, count)}
        />
      )}
    </section>
  )
}

export default ResidentsPage
