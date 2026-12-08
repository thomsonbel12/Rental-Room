// Mã phòng trong các bảng: bấm vào để mở trang Chi tiết phòng.
// Khi trang không được truyền onOpen (vd trong test riêng của trang) thì chỉ là chữ thường.
function RoomLink({ code, onOpen }: { code: string; onOpen?: () => void }) {
  if (!onOpen) return <>{code}</>
  return (
    <button type="button" className="link-button" onClick={onOpen}>
      {code}
    </button>
  )
}

export default RoomLink
