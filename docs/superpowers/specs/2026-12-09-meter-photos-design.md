# Đợt 16 — Ảnh đồng hồ điện nước

Ngày: 2026-12-09

## Mục tiêu

Khi ghi chỉ số điện nước, chủ trọ chụp / tải lên ảnh **đồng hồ điện** và **đồng hồ nước** của phòng để làm bằng chứng
(người thuê thắc mắc số thì mở ảnh ra xem).

## Dữ liệu hiện có

- `meter_reading` (V5): **một dòng cho mỗi phòng + tháng**, chứa cả `electricity` lẫn `water`; unique `(room_id, period)`.
- Lưu lại chỉ số (`PUT /api/readings/{roomId}/{period}`) **sửa tại chỗ** dòng cũ (`MeterReading.update`) — id giữ nguyên.
- Không có API xoá chỉ số. Xoá phòng có chỉ số bị chặn (chỉ số cần hợp đồng, và FK hợp đồng / chỉ số → phòng chặn 409).
- Khoá: chỉ số bị khoá khi phòng đã có hoá đơn tháng đó **hoặc tháng sau** (`ReadingService.rejectIfLocked`, 409).

## Quyết định

1. **Ảnh thuộc dòng chỉ số**: dùng lại bảng `document` (Đợt 14) với `owner_type = READING`, `owner_id = meter_reading.id`,
   hai loại mới `METER_ELECTRICITY`, `METER_WATER`. Mỗi loại **một ảnh** (giống `ID_FRONT` / `ID_BACK`): tải lần nữa thì thay.
2. **Chỉ ảnh**: READING chỉ nhận JPG / PNG / WebP (không PDF) → 400 "Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP". Giới hạn 5 MB, magic bytes,
   CSRF header, khoá dòng chủ (`PESSIMISTIC_WRITE` trên `meter_reading`), xoá tệp sau commit — dùng lại nguyên `DocumentService` / `DocumentStorage`.
3. **Chỉ số chưa lưu thì chưa có ảnh**: không có dòng → không có `owner_id`. Phương án đơn giản, chắc chắn: UI chỉ bật tải ảnh khi chỉ số **đã lưu**
   (`ReadingRow.readingId != null`), chưa lưu thì hiện "Lưu chỉ số trước rồi thêm ảnh". Không gộp lưu + tải ảnh trong một lần (hai yêu cầu, lỗi giữa chừng khó báo).
4. **Khoá theo hoá đơn**: tải lên / xoá ảnh của chỉ số đã khoá → 409 "Đã lập hoá đơn tháng MM/yyyy cho phòng X. Xoá hoá đơn trước khi sửa ảnh đồng hồ."
   (cùng luật với sửa chỉ số). Xem / tải ảnh vẫn được (chỉ đọc).
5. **Xoá chủ**: chỉ số không bao giờ bị xoá, lưu lại không đổi id → ảnh không mồ côi; không cần dọn. Có test khẳng định xoá phòng có ảnh bị chặn
   và ảnh còn nguyên (nếu sau này thêm xoá chỉ số thì phải gọi `DocumentService.deleteAllFor(READING, id)` như xoá người thuê).
6. **Số ảnh trong bảng**: `ReadingRow` thêm `readingId` (null khi chưa lưu) và `photoCount` (một truy vấn gộp `DocumentRepository.countByOwners`,
   không N+1) để bảng hiện icon máy ảnh + số mà không tải danh sách từng dòng.

## Backend

- `V19__meter_photos.sql`: drop + add lại ba check constraint `ck_document_owner_type`, `ck_document_kind`, `ck_document_kind_owner`
  (thêm `READING` → `METER_ELECTRICITY|METER_WATER`). Cột `kind` VARCHAR(20) đủ dài.
- `OwnerType.READING("chỉ số điện nước", {METER_ELECTRICITY, METER_WATER})`, `DocumentKind.isSingleSlot` gồm hai loại mới.
- Endpoint: `GET|POST /api/readings/{id}/documents` (`{id}` là **id dòng chỉ số**, khác `PUT /api/readings/{roomId}/{period}`);
  nội dung / xoá dùng `/api/documents/{id}/content` và `DELETE /api/documents/{id}` sẵn có. Chủ không có → 404 "Không tìm thấy chỉ số điện nước".
- Test: `MeterPhotoApiTest` (tải lên / danh sách / thay / sai loại / PDF / chủ không có / đã khoá / xoá phòng bị chặn giữ ảnh / số ảnh trong
  `GET /api/readings`), `DocumentControllerTest` (header CSRF cho endpoint mới).

## Frontend

- Type: `ReadingRow.readingId`, `ReadingRow.photoCount`; `DocumentKind` thêm hai loại; `DocumentOwner` thêm `'readings'`.
- `lib/documents.ts`: `METER_PHOTO_ACCEPT`, `checkMeterPhotoFile` (như `checkDocumentFile` nhưng không PDF), nhãn hai loại.
- `DocumentsPanel.tsx` xuất `DocumentSlot` / `UploadButton` (thêm `accept`, `capture`, `readOnly`, nhãn hiện ngắn + tên đọc đầy đủ) để dùng lại.
- `<MeterPhotos readingId roomCode locked onCountChange>`: hai ô "Điện" / "Nước" (ảnh thu nhỏ mở tab mới `rel="noopener noreferrer"`,
  Tải lên / Thay / Xoá có confirm), input `accept="image/jpeg,image/png,image/webp" capture="environment"`, tên đọc
  "Ảnh đồng hồ điện phòng P06". Đã khoá: chỉ xem + câu "Đã lập hoá đơn — ảnh chỉ xem".
- Trang Chỉ số: bảng đã chật nên thêm **một** cột "Ảnh": IconButton máy ảnh (`Ảnh đồng hồ phòng P06`, kèm số ảnh khi > 0) mở `Modal`
  "Ảnh đồng hồ — phòng P06 tháng MM/yyyy" chứa `<MeterPhotos>`; chưa lưu chỉ số thì hộp hiện câu nhắc.
- Chi tiết phòng: bước "Chỉ số điện nước" có `<MeterPhotos>` ngay dưới ô nhập (đủ chỗ, không cần hộp thoại).
- Chi tiết hoá đơn: ảnh chỉ xem của phòng / tháng đó (tìm `readingId` từ `GET /api/readings?period=`, rồi danh sách ảnh) — rẻ, không thêm API.

## Không làm

Nén / xoay ảnh, đọc số tự động từ ảnh, nhiều ảnh mỗi đồng hồ, ảnh cho chỉ số đầu hợp đồng.
Giới hạn đã biết: lập hoá đơn không khoá dòng chỉ số, nên tải ảnh đúng lúc đang lập hoá đơn có thể lọt qua (chỉ là ảnh, không đổi tiền).
