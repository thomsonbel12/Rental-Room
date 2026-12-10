// Trục của biểu đồ cột vẽ bằng HTML/CSS (RevenueChart, MonthBarChart): một trục, luôn có mốc 0.

/** Mốc trên cùng của trục: số "tròn" ≥ giá trị lớn nhất (1, 2, 5 × 10^n); 0 khi không có giá trị dương. */
export function niceMax(value: number): number {
  if (value <= 0) return 0
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 5, 10].find((s) => s * power >= value) ?? 10
  return step * power
}

/**
 * Khi trục có cả phần dương lẫn phần âm, mỗi phần ít nhất bằng 1/5 phần kia (làm tròn 1-2-5): vạch 0 luôn cách hai đầu
 * ≥ 1/6 chiều cao khung (32px trên khung 192px), nên nhãn "0" không đè nhãn mốc trên / dưới.
 */
export const MIN_AXIS_SIDE_SHARE = 0.2

/** Hai đầu trục: top ≥ 0 ≥ bottom; chỉ có phần âm khi có giá trị âm (vd tháng lỗ). */
export function axisBounds(values: number[]): { top: number; bottom: number } {
  let top = niceMax(Math.max(0, ...values))
  let below = niceMax(-Math.min(0, ...values))
  if (top > 0 && below > 0) {
    // tính từ giá trị gốc của cả hai phía (không phụ thuộc thứ tự)
    ;[top, below] = [
      Math.max(top, niceMax(below * MIN_AXIS_SIDE_SHARE)),
      Math.max(below, niceMax(top * MIN_AXIS_SIDE_SHARE)),
    ]
  }
  // -0 → 0 để so sánh / hiển thị không lạ
  return { top, bottom: below === 0 ? 0 : -below }
}

/**
 * Chỗ neo ô chú thích của cột thứ index (trong count cột): một phần ba đầu neo mép trái, giữa canh giữa, cuối neo mép phải —
 * ô rộng ~12rem không tràn khỏi màn hình hẹp (neo theo nửa thì cột giữa trên điện thoại đẩy ô ra ngoài mép phải).
 */
export function tipAnchor(index: number, count: number): string {
  if (index < count / 3) return 'left-0'
  if (index >= (count * 2) / 3) return 'right-0'
  return 'left-1/2 -translate-x-1/2'
}
