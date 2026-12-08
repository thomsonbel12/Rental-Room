# Đợt 5 — Người đang ở, xe trong trọ, hồ sơ người thuê, tìm kiếm chung

## Mục đích

Người dùng thấy app "quá ít tính năng" và muốn các tính năng **có liên kết**: con số nào cũng bấm được để ra danh sách
đứng sau nó, tên / phòng / xe bấm được để đi tới chỗ liên quan. Cụ thể muốn thấy **tổng số người đang thuê hiện tại**
và **số xe hiện có trong trọ**. Đợt này chỉ nối dữ liệu đã có — không thêm bảng.

## Cách làm

| Hướng | Đổi giá | Chọn? |
|---|---|---|
| Frontend tự ghép từ API sẵn có (gọi `/tenants/{id}/vehicles` cho từng người) | Không đụng backend, nhưng N lời gọi cho trang xe, tìm theo biển số phải tải hết | Không |
| **Thêm 2 endpoint đọc gọn ở backend** (người đang ở kèm phòng / ngày vào / số xe; xe của người đang ở kèm chủ / phòng) | Một lời gọi mỗi trang, backend là nguồn đúng duy nhất của "đang ở" | **Có** (quyết định của Claude) |

"Đang ở" = thành viên (`contract_member`) của hợp đồng ACTIVE **chưa có ngày dọn đi** (`moveOutDate IS NULL`) —
đúng định nghĩa `GET /api/contracts/living` đang dùng. (Bản nháp đầu có thêm "hoặc ngày dọn đi ≥ hôm nay"; đã bỏ khi làm:
ngày dọn đi là ngày người đó có thể vào phòng khác, nên nếu người chuyển phòng trong cùng một ngày vẫn tính là đang ở
phòng cũ thì họ bị đếm hai lần — ở cả phòng cũ lẫn phòng mới. Xem `backend/CLAUDE.md`, mục Người đang ở và xe trong trọ.)

## Thiết kế

### Backend (chỉ đọc, không migration)
- `GET /api/residents` → `[{ tenantId, fullName, phone, roomId, roomCode, contractId, role (HOLDER|OCCUPANT), moveInDate,
  temporaryResidenceUntil, vehicleCount }]`, sắp theo mã phòng rồi tên.
- `GET /api/vehicles/current` → `[{ id, type, plate, monthlyFee, note, tenantId, ownerName, roomId, roomCode }]` —
  xe của người đang ở, sắp theo mã phòng, chủ, id.
- Test service (H2) + controller; DTO mới có type tương ứng ở `frontend/src/api/types.ts`.

### Frontend
1. **Tổng quan — 2 ô mới** (dùng component `Stat` hiện có, icon màu): "Người đang ở" = số người / số phòng có người;
   "Xe trong trọ" = tổng xe, ghi chú theo loại (vd "4 xe máy · 1 xe đạp · 1 ô tô") và tổng phí xe/tháng.
   Cả ô là nút mở trang tương ứng. Lưới số liệu chỉnh cho 7 ô (không ô lẻ trơ trọi).
2. **Trang "Người đang ở"** (mục menu mới, nhóm Quản lý): bảng Tên · Phòng · Vai trò (Đứng tên / Ở cùng) · Ngày vào ·
   Tạm trú (badge: còn hạn / sắp hết ≤30 ngày / hết hạn / chưa đăng ký) · Xe. Tên mở **Hồ sơ người thuê**, phòng mở
   Chi tiết phòng, số xe mở hộp thoại Xe. Có ô lọc theo tên / SĐT / phòng. Đầu trang: tổng người, tổng phòng.
3. **Trang "Xe trong trọ"** (mục menu mới): bảng Loại · Biển số · Chủ xe · Phòng · Phí/tháng · Ghi chú, ô tìm theo
   biển số / tên, tổng số xe và tổng phí. Chủ xe mở Hồ sơ, phòng mở Chi tiết phòng.
4. **Hồ sơ người thuê** (khung trượt bên phải, chỉ xem, dùng `EditDrawer`/khung cùng kiểu): thông tin cá nhân,
   các lần ở (phòng, vai trò, ngày vào – ngày đi, từ `ContractResponse.members`), xe, hoá đơn của các phòng trong thời gian ở
   (từ `GET /api/invoices/room/{id}`, lọc theo tháng nằm trong thời gian ở), tình trạng cọc của các hợp đồng đó.
   Mở được từ: trang Người đang ở, trang Xe, trang Người thuê (nút icon "Hồ sơ" cạnh Xoá), thẻ Người ở ở Chi tiết phòng.
5. **Tìm kiếm chung** trên thanh trên (cả desktop và mobile): gõ ≥2 ký tự → gợi ý nhóm Phòng / Người thuê / Xe
   (khớp mã phòng, tên, SĐT, biển số; bỏ dấu tiếng Việt khi so). Chọn → mở Chi tiết phòng / Hồ sơ / Hồ sơ chủ xe.
   Bàn phím: ↑↓ Enter Esc; phím tắt `/` đưa con trỏ vào ô tìm. Dữ liệu: rooms + tenants + `vehicles/current`, tải khi focus lần đầu.

## Không làm

- Không thêm bảng / migration, không đổi luật tính tiền.
- Không thêm thư viện.
- Thu từng phần, QR, bảo trì, nhắc việc → đợt sau (bàn tiếp với người dùng sau đợt này).

## Kiểm tra

- Backend: test cho 2 endpoint (người đã dọn đi không tính, hợp đồng ENDED không tính, sắp xếp, đếm xe).
- Frontend: test ô số liệu + điều hướng, lọc/tìm (có bỏ dấu), Hồ sơ gom đúng lần ở và hoá đơn, tìm kiếm chung bằng bàn phím.
- `./mvnw test`, `npm test`, `npm run build`, `npm run lint` xanh; `ui-reviewer` desktop/mobile/sáng/tối.
- Dev backend phải khởi động lại để có endpoint mới (không có migration nên không cần sao lưu DB).
