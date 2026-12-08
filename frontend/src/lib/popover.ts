const GAP = 4 // khoảng cách giữa hộp và neo, và giữa hộp và mép màn hình

// Toạ độ (top/left, theo khung nhìn) của hộp nổi rộng `width`, cao `height` cạnh neo `a` (getBoundingClientRect):
// - Dưới neo; không đủ chỗ mà bên trên đủ thì lật lên trên.
// - Neo nằm ở nửa phải màn hình: mép phải hộp thẳng mép phải neo (hộp mở sang trái, không lòi ra ngoài thẻ);
//   nửa trái: mép trái hộp thẳng mép trái neo.
// - Cuối cùng luôn kẹp vào trong màn hình, cả ngang lẫn dọc.
export function placeBox(
  a: { top: number; bottom: number; left: number; right: number },
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
): { top: number; left: number } {
  let top = a.bottom + GAP
  if (top + height > viewportHeight - GAP && a.top - GAP - height >= GAP) top = a.top - GAP - height
  top = Math.max(GAP, Math.min(top, viewportHeight - height - GAP))

  const nearRight = (a.left + a.right) / 2 > viewportWidth / 2
  const preferred = nearRight ? a.right - width : a.left
  const left = Math.max(GAP, Math.min(preferred, viewportWidth - width - GAP))
  return { top, left }
}
