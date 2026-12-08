# Bấm dòng để sửa (khung trượt) + nút icon trong bảng

## Mục đích

Sửa nhanh hơn và bảng gọn hơn: bấm vào một dòng là mở khung sửa, không phải tìm nút "Sửa";
các nút trong bảng đổi thành icon nhỏ. Người dùng chọn kiểu **khung trượt bên phải** (B) thay vì sửa ngay trên dòng (A).

## Cách làm đã chọn

| Hướng | Đổi giá | Chọn? |
|---|---|---|
| A. Sửa ngay trên dòng (bấm dòng → dòng thành ô nhập) | Nhanh cho bảng ít cột; bảng Người thuê 6 trường bị chật, điện thoại khó dùng | Không |
| **B. Khung trượt bên phải** (điện thoại: hộp thoại toàn màn) | Đủ chỗ cho mọi trường, một kiểu chung cho mọi bảng, bảng vẫn thấy bên cạnh | **Có** |

## Thiết kế

- **`EditDrawer`** (component mới): khung trượt từ phải, rộng ~26rem trên máy tính, dưới 640px phủ toàn màn hình.
  Dùng lại hành vi của `Modal` (`aria-modal`, bẫy Tab, Esc đóng, trả focus về chỗ mở, lịch/Popover vẽ vào trong khung).
  Nền đặc `--surface` + `shadow-pop` (giống hộp nổi khác). Tiêu đề kiểu "Sửa phòng P02", cuối khung có Lưu / Huỷ,
  lỗi API hiện trong khung, lưu xong thì đóng và bảng tải lại.
- **Bấm dòng để sửa** ở: Phòng, Người thuê, danh mục Nội thất (Cài đặt). Cả dòng có con trỏ tay + nền nổi khi rê chuột.
  Bàn phím: dòng nhận focus (Tab) và Enter/Space mở khung. Các phần bấm được riêng trong dòng
  (mã phòng mở Chi tiết phòng, nút icon) **không** mở khung sửa.
- **Trường trong khung** = đúng các trường của form thêm hiện tại trên mỗi trang (Phòng: mã, tiền, ghi chú;
  Người thuê: họ tên, SĐT, CCCD, quê quán, tạm trú đến; Nội thất: tên). Bỏ chế độ sửa ngay trên dòng cũ.
- **Nút icon trong bảng** (lucide, có `aria-label` + `title` để rê chuột thấy chữ): Xoá → thùng rác (màu nguy hiểm, vẫn hỏi xác nhận);
  Xe ở Người thuê → icon xe + số (vd `🛵 2`); hộp thoại Xe: bấm dòng xe nạp vào form sửa bên dưới, Xoá thành icon;
  trang Hợp đồng: Kết thúc, Trả cọc, Bỏ đánh dấu thành icon có `title`.
- Phong cách theo design system kính hiện có; nút icon dùng chung một class (vd `.btn-icon`).

## Không làm

- Không đổi API/DTO backend, không đổi luật nghiệp vụ.
- Không thêm thư viện.
- Không đổi các bảng chỉ để xem (Hoá đơn, Chỉ số, Tổng quan).

## Kiểm tra

- Test hiện có tìm nút theo chữ "Sửa"/"Xoá" → đổi sang `aria-label`; thêm test: bấm dòng mở khung, Enter mở khung,
  bấm mã phòng không mở khung, lưu gửi đúng body và đóng khung, lỗi hiện trong khung.
- `npm test`, `npm run build`, `npm run lint` xanh; chạy `ui-reviewer` desktop/mobile/sáng/tối.

## Để người làm tự quyết

Độ rộng chính xác, hiệu ứng trượt (tôn trọng `prefers-reduced-motion`), chọn icon lucide cụ thể.
