# Đợt 6 — Báo hỏng / sửa chữa (maintenance requests)

## Vì sao
Chủ trọ cần ghi lại việc hỏng hóc (vòi nước, bóng đèn, máy lạnh...) theo phòng, theo dõi đã sửa chưa,
và chi phí sửa phải chảy sang **Khoản chi** để báo lãi/lỗ đúng — không nhập hai lần. Tính năng phải
liên kết với dữ liệu sẵn có: phòng, khoản chi, tổng quan.

## Mục tiêu
- Tạo / sửa / xoá phiếu sửa chữa, gắn với một phòng hoặc "khu chung" (roomId null).
- Trạng thái: `OPEN` (Mới báo) → `IN_PROGRESS` (Đang sửa) → `DONE` (Đã xong).
- Hoàn thành phiếu: nhập ngày xong + chi phí (tuỳ chọn, VND nguyên, > 0). Có chi phí → tự tạo một
  `Expense` loại `REPAIR`, ngày = ngày xong, mô tả `Sửa: <tiêu đề> — phòng <mã>` (hoặc `— khu chung`),
  và lưu `expenseId` vào phiếu. Trong một transaction.
- Mở lại phiếu đã xong (`reopen`): về `IN_PROGRESS`, xoá ngày xong; nếu có khoản chi liên kết thì **xoá khoản chi đó**
  và bỏ liên kết (tránh chi trùng khi hoàn thành lại).
- Xoá phiếu: nếu có khoản chi liên kết thì giữ khoản chi (chỉ bỏ liên kết) — tiền đã chi là thật.

## Không làm
- Không tính phí sửa vào hoá đơn người thuê (không đụng quy tắc tính tiền).
- Không ảnh, không người báo là tenant (để sau).

## Backend
- Migration `V16__maintenance_requests.sql`: bảng `maintenance_request(id, room_id FK room NULL, title VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL, status VARCHAR(20) NOT NULL, reported_date DATE NOT NULL, resolved_date DATE NULL,
  cost BIGINT NULL CHECK cost > 0, expense_id FK expense NULL ON DELETE SET NULL)`; index theo status, room_id.
- Package `maintenance`. Endpoint:
  - `GET /api/maintenance?status=OPEN|IN_PROGRESS|DONE&roomId=` (cả hai tuỳ chọn), sắp xếp: chưa xong trước, rồi reportedDate mới nhất.
  - `POST /api/maintenance` `{roomId?, title, description?, reportedDate, status?}` (mặc định OPEN; không cho tạo DONE).
  - `PUT /api/maintenance/{id}` `{roomId?, title, description?, reportedDate, status}` — status chỉ OPEN/IN_PROGRESS ở đây
    (DONE phải qua complete) → 400 nếu gửi DONE; sửa phiếu đã DONE chỉ đổi title/description/roomId/reportedDate.
  - `POST /api/maintenance/{id}/complete` `{resolvedDate, cost?}` — 409 nếu đã DONE; resolvedDate >= reportedDate (400).
  - `POST /api/maintenance/{id}/reopen` — 409 nếu chưa DONE.
  - `DELETE /api/maintenance/{id}`.
- Response: `{id, roomId, roomCode, title, description, status, reportedDate, resolvedDate, cost, expenseId}`.
- Lỗi theo `common` (message tiếng Việt). Test: @SpringBootTest service (complete tạo expense; reopen xoá expense;
  delete giữ expense; validate) + @WebMvcTest controller.

## Frontend
- `src/api/maintenance.ts` + type khớp DTO.
- Trang **Sửa chữa** (PageKey `maintenance`, sidebar sau "Khoản chi", icon `Wrench`): bộ lọc trạng thái (Tất cả / Chưa xong / Đã xong)
  + ô tìm (không dấu, dùng `lib/search.ts`); bảng: Phòng (link mở phòng), Việc, Ngày báo, Trạng thái (badge), Chi phí, nút icon.
  Bấm dòng → `EditDrawer` sửa; nút "Báo hỏng" thêm mới; nút icon "Hoàn thành" mở dialog (ngày xong, chi phí);
  "Mở lại", "Xoá" có confirm. Chi phí có link "Xem khoản chi" sang trang Khoản chi đúng tháng.
- RoomDetailPage: card "Sửa chữa" liệt kê phiếu chưa xong của phòng + nút "Báo hỏng" (roomId điền sẵn) + link sang trang.
- Dashboard "Việc cần làm": nhóm "Sửa chữa chưa xong" (đếm + vài dòng, bấm mở trang Sửa chữa). Tải riêng như residents (lỗi chỉ hiện trong nhóm).
- GlobalSearch: không bắt buộc.
- Theo design system trong `frontend/CLAUDE.md` (glass, IconButton, EditDrawer, clickableRow, Popover). Mobile 390px không tràn ngang.
