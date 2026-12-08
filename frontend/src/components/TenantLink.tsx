import { useOpenProfile } from '../navigation'

// Tên người thuê trong bảng / thẻ: bấm để mở Hồ sơ người thuê (OpenProfileContext do App cung cấp).
// Không có context (vd test riêng của trang) thì chỉ là chữ thường — giống RoomLink.
export default function TenantLink({ tenantId, name }: { tenantId: number; name: string }) {
  const openProfile = useOpenProfile()
  if (!openProfile) return <>{name}</>
  return (
    <button type="button" className="link-button text-left" title={`Xem hồ sơ ${name}`} onClick={() => openProfile(tenantId)}>
      {name}
    </button>
  )
}
