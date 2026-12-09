import { useEffect, useState } from 'react'
import { listReadings } from '../api/readings'
import type { Period, ReadingRow } from '../api/types'
import MeterPhotos from './MeterPhotos'

// Ảnh đồng hồ (chỉ xem) trong Chi tiết hoá đơn (Đợt 16). Hoá đơn không mang id dòng chỉ số, nên tìm dòng của phòng
// trong GET /api/readings?period= (mã phòng là duy nhất). Không có ảnh / tải lỗi → không hiện gì (chỉ là phần thêm).
export default function InvoiceMeterPhotos({ roomCode, period }: { roomCode: string; period: Period }) {
  const [row, setRow] = useState<ReadingRow | null>(null)

  useEffect(() => {
    let ignore = false
    listReadings(period)
      .then((rows) => {
        if (!ignore) setRow(rows.find((r) => r.roomCode === roomCode) ?? null)
      })
      .catch(() => {
        if (!ignore) setRow(null)
      })
    return () => {
      ignore = true
    }
  }, [roomCode, period])

  if (!row || row.readingId === null || row.photoCount === 0) return null
  return (
    <div className="card no-print" role="region" aria-label="Ảnh đồng hồ">
      <h2>Ảnh đồng hồ</h2>
      <MeterPhotos readingId={row.readingId} roomCode={row.roomCode} locked />
    </div>
  )
}
