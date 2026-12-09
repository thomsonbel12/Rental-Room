import DocumentsPanel from './DocumentsPanel'

// Ảnh đồng hồ điện / nước của một dòng chỉ số (Đợt 16). Dựng trên DocumentsPanel (cùng tải lên / thay / xoá / lỗi).
// Chỉ số chưa lưu thì chưa có dòng để gắn ảnh → nhắc lưu trước. Đã lập hoá đơn (locked) → chỉ xem.
export default function MeterPhotos({
  readingId,
  roomCode,
  locked,
  onCountChange,
}: {
  readingId: number | null
  roomCode: string
  locked: boolean
  onCountChange?: (count: number) => void
}) {
  if (readingId === null || readingId === undefined) {
    return <p className="mb-0 text-[0.8125rem] text-ink-muted">Lưu chỉ số trước rồi thêm ảnh</p>
  }
  return (
    <div className="flex flex-col gap-2">
      {locked && <p className="mb-0 text-[0.8125rem] text-ink-muted">Đã lập hoá đơn — ảnh chỉ xem</p>}
      <DocumentsPanel
        key={readingId}
        owner="readings"
        ownerId={readingId}
        slots={['METER_ELECTRICITY', 'METER_WATER']}
        slotNames={{
          METER_ELECTRICITY: { label: `ảnh đồng hồ điện phòng ${roomCode}`, heading: 'Điện' },
          METER_WATER: { label: `ảnh đồng hồ nước phòng ${roomCode}`, heading: 'Nước' },
        }}
        photosOnly
        readOnly={locked}
        onCountChange={onCountChange}
      />
    </div>
  )
}
