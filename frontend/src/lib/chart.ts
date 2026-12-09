// Trục của biểu đồ cột vẽ bằng HTML/CSS (RevenueChart, MonthBarChart): một trục, luôn có mốc 0.

/** Mốc trên cùng của trục: số "tròn" ≥ giá trị lớn nhất (1, 2, 5 × 10^n); 0 khi không có giá trị dương. */
export function niceMax(value: number): number {
  if (value <= 0) return 0
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 5, 10].find((s) => s * power >= value) ?? 10
  return step * power
}

/** Hai đầu trục: top ≥ 0 ≥ bottom; chỉ có phần âm khi có giá trị âm (vd tháng lỗ). */
export function axisBounds(values: number[]): { top: number; bottom: number } {
  const top = niceMax(Math.max(0, ...values))
  const bottom = -niceMax(-Math.min(0, ...values))
  // -0 → 0 để so sánh / hiển thị không lạ
  return { top, bottom: bottom === 0 ? 0 : bottom }
}