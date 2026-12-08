import { formatDate, todayIso } from '../lib/format'
import { residenceStatus } from '../lib/residents'

// Nhãn tạm trú: còn hạn / sắp hết (≤ 30 ngày) / hết hạn / chưa đăng ký
export default function ResidenceBadge({ until }: { until: string | null }) {
  const status = residenceStatus(until, todayIso())
  switch (status.kind) {
    case 'none':
      return <span className="badge badge-muted">Chưa đăng ký</span>
    case 'expired':
      return <span className="badge badge-danger">Hết hạn {formatDate(until as string)}</span>
    case 'expiring':
      return (
        <span className="badge badge-warning" title={`Tạm trú đến ${formatDate(until as string)}`}>
          {status.daysLeft === 0 ? 'Hết hạn hôm nay' : `Sắp hết, còn ${status.daysLeft} ngày`}
        </span>
      )
    case 'valid':
      return <span className="badge badge-success">Còn hạn đến {formatDate(until as string)}</span>
  }
}
