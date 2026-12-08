# Đợt 7 — Nhắc việc & gửi hoá đơn

Chỉ frontend. Không đổi quy tắc tính tiền, không thêm dependency, không đổi API backend.

## 1. Tổng quan: nhóm "Tạm trú cần gia hạn"

- Nguồn: danh sách người đang ở (`GET /api/residents`) mà Tổng quan đã tải riêng một lần cho ô "Người đang ở".
- Hàm thuần `residencesToRenew(residents, today)` trong `src/lib/residents.ts` (dùng `residenceStatus`):
  - lấy người có tạm trú **hết hạn** hoặc **sắp hết** (0–30 ngày, `RESIDENCE_EXPIRING_DAYS`) hoặc **chưa đăng ký** (`null`);
  - người còn hạn > 30 ngày bị bỏ;
  - thứ tự: người có ngày trước (ngày hết hạn sớm nhất trước — tức quá hạn lâu nhất đứng đầu), rồi người chưa đăng ký
    (theo mã phòng, rồi tên). Quyết định: chưa đăng ký **có** tính — chủ trọ phải đi đăng ký, nhưng xếp sau người có hạn cụ thể.
- Hiển thị trong thẻ "Việc cần làm", sau nhóm "Sửa chữa chưa xong": tiêu đề `Tạm trú cần gia hạn (n)`, tối đa 5 người
  (mỗi người một dòng: `<TenantLink>` mở Hồ sơ · mã phòng `<RoomLink>` · `<ResidenceBadge>`), còn lại ghi "và N người khác",
  cuối nhóm một nút "Xem người đang ở" (mở trang Người đang ở).
- Đang tải / lỗi giống ô Người đang ở và nhóm Sửa chữa: tiêu đề `(–)`, ghi chú "Đang tải..." hoặc lời lỗi màu `--danger`,
  chỉ trong nhóm này.

## 2. Chi tiết hoá đơn: "Sao chép tin nhắn"

- Hàm thuần `invoiceMessage(invoice)` trong `src/lib/invoiceMessage.ts` trả về chữ thường (nhiều dòng) để dán vào Zalo / SMS:

  ```
  Hoá đơn tiền phòng P101 tháng 11/2026
  Người thuê: NGUYỄN VĂN AN
  - Tiền phòng: 2.000.000 ₫
  - Điện (100 → 150, 50 × 3.500 ₫): 175.000 ₫
  - Nước (10 → 15, 5 × 20.000 ₫): 100.000 ₫
  - Rác: 30.000 ₫
  Tổng cộng: 2.305.000 ₫
  Còn phải trả: 2.305.000 ₫
  ```

  - Số tiền dùng `formatVnd` (giống màn hình, có NBSP trước ₫).
  - Dòng Điện / Nước kèm chỉ số cũ → mới và số lượng × đơn giá (lấy đúng từ `InvoiceDetail`, không tính lại).
  - Hoá đơn chỉ có hai trạng thái (`UNPAID` / `PAID`, không có thanh toán một phần): `UNPAID` → "Còn phải trả: <tổng>";
    `PAID` → "Đã thanh toán ngày dd/mm/yyyy." (không có `paidAt` thì "Đã thanh toán.").
  - Cài đặt chưa có thông tin ngân hàng / chuyển khoản → không có dòng đó.
- Nút `btn btn-secondary` có icon `Copy` + chữ "Sao chép tin nhắn" (cạnh nút In, `.no-print`).
  Gọi `navigator.clipboard.writeText`; thành công → vùng `role="status"` (luôn có trong DOM) hiện "Đã sao chép tin nhắn"
  (tự xoá sau 3 giây); lỗi hoặc trình duyệt không hỗ trợ → báo "Không sao chép được, hãy chọn và sao chép đoạn tin nhắn bên dưới."
  và hiện một ô `textarea` chỉ đọc chứa tin nhắn.

## 3. Tìm kiếm chung: phiếu sửa chữa chưa xong

- `GlobalSearch` tải thêm `GET /api/maintenance` cùng lúc với phòng / người thuê / xe; nhóm mới "Sửa chữa" (icon `Wrench`),
  chỉ phiếu chưa xong, khớp theo việc + nơi (`placeLabel`: mã phòng hoặc "Khu chung"), tối đa 5. Chi tiết gợi ý:
  `<nơi> · <trạng thái>`.
- Chọn → `onOpenMaintenance(id)`: `App` mở trang Sửa chữa và truyền `initialOpenId`; `MaintenancePage` tải xong thì mở
  ngăn sửa của đúng phiếu đó (không tìm thấy thì chỉ hiện trang). Chọn lại khi đang ở trang Sửa chữa vẫn mở (key tăng dần).

## Test

- `residents.test.ts`: `residencesToRenew` (biên 30 / 31 ngày, hết hạn, chưa đăng ký, thứ tự).
- `invoiceMessage.test.ts`: chuỗi chính xác cho hoá đơn chưa thu và đã thu.
- `DashboardPage.test.tsx`: nhóm tạm trú hiện đúng người, lỗi chỉ trong nhóm.
- `InvoicesPage` / `InvoiceDetail` test: bấm nút → `writeText` nhận đúng chuỗi, status "Đã sao chép tin nhắn"; lỗi → textarea.
- `GlobalSearch.test.tsx`: gợi ý phiếu chưa xong, không gợi ý phiếu đã xong, chọn gọi `onOpenMaintenance(id)`.
- `MaintenancePage.test.tsx`: `initialOpenId` mở ngăn sửa.
