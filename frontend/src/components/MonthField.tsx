import { useId, type ComponentProps } from 'react'
import MonthInput from './MonthInput'

// Ô .field có nhãn cho MonthInput. Không bọc MonthInput trong <label>: nút "Tháng trước" đứng đầu trong DOM
// (để Tab đi đúng thứ tự trên màn hình), nên label bọc ngoài sẽ gắn nhầm vào nút ‹. Ở đây label trỏ thẳng tới
// nút chính bằng htmlFor + id (useId): bấm chữ "Tháng" mở bảng chọn, test tìm nút bằng getByLabelText('Tháng').
export default function MonthField({
  label,
  className,
  ...inputProps
}: { label: string; className?: string } & Omit<ComponentProps<typeof MonthInput>, 'id'>) {
  const id = useId()
  return (
    <div className={className ? `field ${className}` : 'field'}>
      <label htmlFor={id}>{label}</label>
      <MonthInput id={id} {...inputProps} />
    </div>
  )
}
