import { useEffect, useState } from 'react'
import { listContracts } from '../api/contracts'
import { listRoomInvoices } from '../api/invoices'
import { listTenants } from '../api/tenants'
import type { ContractResponse, InvoiceSummary, TenantResponse, VehicleResponse } from '../api/types'
import { listVehicles } from '../api/vehicles'
import { formatDate, formatPeriod, formatVnd, todayIso } from '../lib/format'
import { depositStatus, invoicesDuringStays, tenantStays, type Stay } from '../lib/profile'
import { ROLE_LABELS, stayDuration } from '../lib/residents'
import { VEHICLE_TYPE_LABELS } from '../lib/vehicles'
import DocumentsPanel from './DocumentsPanel'
import ResidenceBadge from './ResidenceBadge'
import RoomLink from './RoomLink'
import ViewDrawer from './ViewDrawer'

interface ProfileData {
  tenant: TenantResponse
  stays: Stay[]
  vehicles: VehicleResponse[]
  invoices: InvoiceSummary[]
  // Hợp đồng của các lần ở (không trùng), mới nhất trước — để xem tình trạng cọc
  contracts: ContractResponse[]
}

// Tải mọi thứ của hồ sơ: người thuê, hợp đồng (lọc lần ở), xe, rồi hoá đơn của từng phòng đã ở
async function loadProfile(tenantId: number): Promise<ProfileData | null> {
  const [tenants, contracts, vehicles] = await Promise.all([listTenants(), listContracts(), listVehicles(tenantId)])
  const tenant = tenants.find((t) => t.id === tenantId)
  if (!tenant) return null
  const stays = tenantStays(contracts, tenantId)
  const roomIds = [...new Set(stays.map((s) => s.contract.roomId))]
  const roomInvoices = await Promise.all(roomIds.map((id) => listRoomInvoices(id)))
  const byRoom = Object.fromEntries(roomIds.map((id, i) => [id, roomInvoices[i]]))
  const stayContracts = [...new Map(stays.map((s) => [s.contract.id, s.contract])).values()]
  return { tenant, stays, vehicles, invoices: invoicesDuringStays(stays, byRoom), contracts: stayContracts }
}

// Hồ sơ người thuê (chỉ xem): thông tin cá nhân, các lần ở, xe, hoá đơn trong thời gian ở và tiền cọc.
// Mở từ trang Người đang ở, Xe trong trọ, Người thuê, thẻ Người ở và ô tìm kiếm chung (OpenProfileContext).
export default function TenantProfileDrawer({
  tenantId,
  onClose,
  onOpenRoom,
}: {
  tenantId: number
  onClose: () => void
  // Mở Chi tiết phòng (App đóng hồ sơ trước)
  onOpenRoom?: (roomId: number) => void
}) {
  const [data, setData] = useState<ProfileData | null | undefined>(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    loadProfile(tenantId)
      .then((loaded) => {
        if (!ignore) setData(loaded)
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [tenantId])

  const title = data ? `Hồ sơ ${data.tenant.fullName}` : 'Hồ sơ người thuê'
  const open = (roomId: number) => onOpenRoom && (() => onOpenRoom(roomId))

  return (
    <ViewDrawer title={title} onClose={onClose}>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {data === undefined && !error && <p>Đang tải...</p>}
      {data === null && <p className="empty-state">Không tìm thấy người thuê này.</p>}
      {data && <ProfileBody data={data} open={open} />}
    </ViewDrawer>
  )
}

function ProfileBody({
  data,
  open,
}: {
  data: ProfileData
  open: (roomId: number) => (() => void) | undefined
}) {
  const { tenant, stays, vehicles, invoices, contracts } = data
  const current = stays.find((s) => s.living)
  const today = todayIso()

  return (
    <>
      <section className="profile-section" aria-label="Thông tin cá nhân">
        <p className="profile-status">
          {current ? (
            <>
              Đang ở phòng <RoomLink code={current.contract.roomCode} onOpen={open(current.contract.roomId)} /> (
              {ROLE_LABELS[current.role].toLowerCase()}) từ {formatDate(current.moveInDate)}
              {/* vào hôm nay / ngày vào sau hôm nay thì không ghi thời gian ở */}
              {current.moveInDate < today &&` · đã ở được ${stayDuration(current.moveInDate, today).toLowerCase()}`}
            </>
          ) : (
            'Hiện không ở phòng nào'
          )}
        </p>
        <dl className="profile-facts">
          <dt>Số điện thoại</dt>
          <dd>
            <a className="link-button" href={`tel:${tenant.phone.replace(/\s/g, '')}`}>
              {tenant.phone}
            </a>
          </dd>
          <dt>CCCD</dt>
          <dd>{tenant.idNumber ?? 'Chưa có'}</dd>
          <dt>Quê quán</dt>
          <dd>{tenant.hometown ?? 'Chưa có'}</dd>
          <dt>Tạm trú</dt>
          <dd>
            <ResidenceBadge until={tenant.temporaryResidenceUntil} />
          </dd>
        </dl>
      </section>

      <section className="profile-section" aria-labelledby="profile-documents">
        <h3 id="profile-documents">Giấy tờ</h3>
        <DocumentsPanel
          owner="tenants"
          ownerId={tenant.id}
          slots={['ID_FRONT', 'ID_BACK']}
          listKinds={['OTHER']}
          listTitle="Giấy tờ khác"
        />
      </section>

      <section className="profile-section" aria-labelledby="profile-stays">
        <h3 id="profile-stays">Các lần ở ({stays.length})</h3>
        {stays.length === 0 ? (
          <p className="mb-0 text-ink-muted">Chưa ở phòng nào theo hợp đồng.</p>
        ) : (
          <ol className="stay-timeline" aria-label="Các lần ở">
            {stays.map((stay) => (
              <li key={stay.memberId} className={stay.living ? 'stay-living' : ''}>
                <span className="stay-room">
                  Phòng <RoomLink code={stay.contract.roomCode} onOpen={open(stay.contract.roomId)} />
                  <span className="badge badge-muted">{ROLE_LABELS[stay.role]}</span>
                  {stay.living && <span className="badge badge-success">Đang ở</span>}
                </span>
                <span className="stay-dates">
                  {formatDate(stay.moveInDate)} – {stay.moveOutDate ? formatDate(stay.moveOutDate) : 'nay'}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="profile-section" aria-labelledby="profile-vehicles">
        <h3 id="profile-vehicles">Xe ({vehicles.length})</h3>
        {vehicles.length === 0 ? (
          <p className="mb-0 text-ink-muted">Không có xe.</p>
        ) : (
          <ul className="profile-list">
            {vehicles.map((v) => (
              <li key={v.id}>
                <span>
                  {VEHICLE_TYPE_LABELS[v.type]} {v.plate && <strong className="tabular-nums">{v.plate}</strong>}
                </span>
                <span className="num text-ink-muted">{formatVnd(v.monthlyFee)}/tháng</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="profile-section" aria-labelledby="profile-invoices">
        <h3 id="profile-invoices">Hoá đơn trong thời gian ở ({invoices.length})</h3>
        {invoices.length === 0 ? (
          <p className="mb-0 text-ink-muted">Chưa có hoá đơn nào.</p>
        ) : (
          <div className="table-wrap mb-0">
            <table className="table-responsive compact-table" aria-label="Hoá đơn trong thời gian ở">
              <thead>
                <tr>
                  <th>Tháng</th>
                  <th>Phòng</th>
                  <th className="num">Số tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td data-label="Tháng">{formatPeriod(i.period)}</td>
                    <td data-label="Phòng">
                      <RoomLink code={i.roomCode} onOpen={open(i.roomId)} />
                    </td>
                    <td data-label="Số tiền" className="num">
                      {formatVnd(i.total)}
                    </td>
                    <td data-label="Trạng thái">
                      {i.status === 'PAID' ? (
                        <span className="badge badge-success">Đã thu</span>
                      ) : (
                        <span className="badge badge-warning">Chưa thu</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="profile-section" aria-labelledby="profile-deposits">
        <h3 id="profile-deposits">Tiền cọc</h3>
        {contracts.length === 0 ? (
          <p className="mb-0 text-ink-muted">Không có hợp đồng nào.</p>
        ) : (
          <ul className="profile-list">
            {contracts.map((c) => (
              <li key={c.id}>
                <span>
                  Phòng <RoomLink code={c.roomCode} onOpen={open(c.roomId)} />{' '}
                  <span className="num text-ink-muted">{formatVnd(c.deposit)}</span>
                </span>
                <DepositBadge contract={c} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function DepositBadge({ contract }: { contract: ContractResponse }) {
  const status = depositStatus(contract)
  switch (status.kind) {
    case 'held':
      return <span className="badge badge-muted">Đang giữ cọc</span>
    case 'notRefunded':
      return <span className="badge badge-warning">Chưa trả cọc</span>
    case 'refunded':
      return (
        <span className="badge badge-success">
          Đã trả {status.toName}, {formatDate(status.date)}
        </span>
      )
  }
}
