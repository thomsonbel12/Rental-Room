// Chú thích nổi bên phải nút của dải icon (sidebar thu gọn, từ 1024px): hiện khi rê chuột, khi focus bằng bàn phím
// (:focus-visible) và khi chạm (:active) — `title` thì không hiện với bàn phím / cảm ứng. aria-hidden: tên nút đã có
// (chữ sr-only trong nút), không đọc hai lần. Nút chứa nó phải `relative`.
export default function RailTip({ show, label }: { show: boolean; label: string }) {
  if (!show) return null
  return (
    <span aria-hidden="true" className="rail-tip">
      {label}
    </span>
  )
}
