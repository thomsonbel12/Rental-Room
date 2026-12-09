# Đợt 14 — Giấy tờ (ảnh CCCD, hợp đồng giấy)

Ngày: 2026-12-09

## Mục tiêu

Chủ trọ chụp / scan và lưu kèm trong app:

- Người thuê: ảnh **CCCD mặt trước**, **CCCD mặt sau** (mỗi loại tối đa một tệp), và "giấy tờ khác".
- Hợp đồng: bản scan **hợp đồng giấy** và giấy tờ khác.

## Giới hạn bảo mật (phải biết)

Ảnh CCCD là dữ liệu cá nhân nhạy cảm. App này là app **một chủ trọ, chạy trên máy cá nhân, không có đăng nhập**:
ai mở được `http://localhost:8080` (hoặc cổng 5173 khi dev) là xem / tải / xoá được mọi giấy tờ. Không mã hoá tệp trên đĩa.
Không được mở cổng backend ra mạng ngoài / Internet khi đã lưu CCCD. Sao lưu thư mục tệp như sao lưu DB (cùng mức nhạy cảm).

Giảm thiểu trong phạm vi app:

- Tệp nằm trên đĩa **ngoài web root và ngoài git**: mặc định `backend/data/uploads/` (`data/` đã git-ignore),
  đổi bằng property `app.documents.dir` (mặc định `data/uploads`, tương đối với thư mục chạy backend như DB H2).
- Tên tệp trên đĩa do server sinh: `UUID` + đuôi theo loại đã kiểm (`.jpg|.png|.webp|.pdf`). Không dùng tên / đường dẫn người dùng gửi
  → không thể path traversal. Khi đọc lại, tên đã lưu còn được kiểm bằng regex và đường dẫn phải nằm trong thư mục gốc.
- Tên gốc chỉ là **metadata**: bỏ phần thư mục (`/`, `\`), bỏ ký tự điều khiển và `" < > : * ? |`, cắt 200 ký tự; rỗng → `giay-to.<đuôi>`.
- Loại tệp kiểm bằng **magic bytes** (JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF....WEBP`, PDF `%PDF-`),
  và `Content-Type` khai báo phải khớp loại phát hiện (`image/jpg` coi như `image/jpeg`). Sai → 400 "Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF".
- Chỉ phục vụ qua API `GET /api/documents/{id}/content` với `Content-Type` = loại đã lưu, `X-Content-Type-Options: nosniff`,
  `Content-Disposition: inline; filename*=UTF-8''…` (tên đã làm sạch), `Cache-Control: private, no-store`.

## Dữ liệu — `V18__documents.sql`

Bảng `document`: `id`, `owner_type` (`TENANT|CONTRACT`), `owner_id`, `kind` (`ID_FRONT|ID_BACK|CONTRACT_SCAN|OTHER`),
`original_name` (200), `stored_name` (60, unique), `content_type` (50), `size_bytes`, `uploaded_at`; check constraint cho hai enum,
cho cặp chủ / loại (TENANT không có CONTRACT_SCAN, CONTRACT không có ID_*), `size_bytes > 0`; index `(owner_type, owner_id)`.
Chủ sở hữu đa hình nên **không có FK** — service tự kiểm chủ tồn tại và tự dọn khi xoá.

## API (package `document`)

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| POST | `/api/tenants/{id}/documents`, `/api/contracts/{id}/documents` | multipart `file` + `kind`; 201 + metadata |
| GET | `/api/tenants/{id}/documents`, `/api/contracts/{id}/documents` | danh sách metadata, mới nhất trước |
| GET | `/api/documents/{id}/content` | nội dung tệp, header như trên |
| DELETE | `/api/documents/{id}` | 204; tệp đã mất trên đĩa không phải lỗi |

Metadata: `{ id, kind, originalName, contentType, sizeBytes, uploadedAt }`.

Quy tắc:

- Chủ không tồn tại → 404 ("Không tìm thấy người thuê" / "Không tìm thấy hợp đồng").
- `kind` hợp với chủ: TENANT → `ID_FRONT|ID_BACK|OTHER`; CONTRACT → `CONTRACT_SCAN|OTHER`; sai → 400.
- `ID_FRONT` / `ID_BACK`: tải lên lần nữa **thay** tệp cũ cùng loại (xoá dòng + tệp cũ).
- Tối đa **5 MB** mỗi tệp (`spring.servlet.multipart.max-file-size=5MB`, `max-request-size=6MB`; service kiểm lại).
  Quá → 413 "Tệp quá lớn (tối đa 5 MB)" (cả `MaxUploadSizeExceededException` ở `GlobalExceptionHandler`). Tệp rỗng → 400.
- Tối đa **10** giấy tờ mỗi chủ (thay CCCD không tính thêm) → 400 "Mỗi hồ sơ lưu tối đa 10 giấy tờ".

Thứ tự ghi để không mồ côi tệp: ghi tệp mới trước, rồi lưu dòng; tệp cũ (bị thay / bị xoá) chỉ xoá **sau khi transaction commit**
(`TransactionSynchronization.afterCommit`); transaction rollback thì xoá tệp mới vừa ghi.

## Xoá chủ sở hữu

- Hợp đồng: app **không có** xoá hợp đồng (xoá phòng có hợp đồng bị FK chặn 409), nên giấy tờ hợp đồng không thể mồ côi qua đường này.
- Người thuê: theo luật sẵn có, xe của người thuê **bị xoá cùng** (cascade) còn người thuê có hợp đồng thì FK chặn 409.
  Giấy tờ đi theo xe: `TenantService.delete` gọi `DocumentService.deleteAllFor(TENANT, id)` trong cùng transaction — dòng bị xoá cùng,
  tệp xoá sau commit; nếu xoá người thuê bị 409 thì rollback và tệp còn nguyên. Frontend: câu xác nhận xoá người thuê nói thêm giấy tờ bị xoá.

## Frontend

- `api/documents.ts`: `listTenantDocuments`, `listContractDocuments`, `uploadTenantDocument`, `uploadContractDocument` (FormData),
  `deleteDocument`, `documentContentUrl(id)`. `apiFetch` không đặt `Content-Type: application/json` khi body là `FormData`
  (trình duyệt tự đặt boundary).
- `lib/documents.ts`: nhãn loại, `checkDocumentFile(file)` (cùng giới hạn 5 MB + đuôi / MIME), `formatFileSize`.
- `<DocumentsSection>` dùng chung: ô "CCCD mặt trước" / "CCCD mặt sau" (ảnh thu nhỏ `<img src=content>` hoặc icon PDF; bấm mở tab mới
  `rel="noopener noreferrer"`; nút Tải lên / Thay / Xoá kèm tên ô, Xoá hỏi `confirm`) + danh sách "Giấy tờ khác".
  Input file thật (ẩn khéo, có nhãn), `accept="image/jpeg,image/png,image/webp,application/pdf"`. Đang tải lên thì khoá nút,
  lỗi (client hoặc server) hiện `role="alert"` trong khu vực.
- Hồ sơ người thuê (`TenantProfileDrawer`): khu "Giấy tờ" (2 ô CCCD + giấy tờ khác).
- Trang Hợp đồng: IconButton `Giấy tờ hợp đồng <PHÒNG>` (icon `FileText`) mở `<Modal>` "Hợp đồng giấy — phòng X" với danh sách scan + tải lên / xoá.

## Không làm

Đăng nhập / phân quyền, mã hoá tệp, quét virus, nén / xoay ảnh, xem trước PDF trong app.

## Sửa sau review bảo mật (Đợt 14)

- **CSRF:** không có đăng nhập nên không có token phiên. `POST` / `DELETE` giấy tờ bắt buộc header `X-Requested-With: rental-room`
  (`apiFetch` gửi cho mọi lệnh không phải GET; form / ảnh của trang khác không thêm được, fetch khác nguồn kèm header cần preflight CORS mà
  backend không cho) và nếu có `Sec-Fetch-Site` thì phải là `same-origin` / `none`. Sai → 403 "Yêu cầu bị từ chối: chỉ gửi được từ ứng dụng".
  Chỉ áp cho endpoint giấy tờ (endpoint JSON khác chưa đổi).
- **Chỉ nghe trên máy:** `server.address=127.0.0.1` mặc định; muốn dùng trong mạng LAN thì chạy với `--server.address=0.0.0.0`
  (hoặc biến môi trường `SERVER_ADDRESS`) — chỉ trên mạng tin cậy, vì vẫn không có đăng nhập. Vite proxy trỏ `127.0.0.1:8080`
  (trên Windows `localhost` có thể ra `::1` trước).
- **Tên khi tải về:** `Content-Disposition` dùng tên gốc đã làm sạch nhưng **chỉ một đuôi, đúng loại đã nhận diện**: bỏ đuôi cũ, dấu `.` còn lại
  thành `_`, rỗng → `giay-to` (`hopdong.bat` → `hopdong.pdf`, `scan.pdf.exe` → `scan_pdf.pdf`). `original_name` trong DB giữ nguyên (chỉ để hiện).
- **Header nội dung:** ảnh `Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'unsafe-inline'`; PDF `Content-Security-Policy: sandbox`
  (giới hạn: trình xem PDF dựng sẵn của trình duyệt có thể bỏ qua CSP — `sandbox` chủ yếu chặn script nếu trình duyệt vẽ PDF như trang);
  thêm `Cross-Origin-Resource-Policy: same-origin`. Nội dung đọc hết vào bộ nhớ (≤ 5 MB): tệp mất giữa chừng → 404, không 500.
- **Đua nhau tải lên:** H2 không có index unique một phần ("một ID_FRONT mỗi người"), nên upload khoá dòng người thuê / hợp đồng
  (`EntityManager.find(..., PESSIMISTIC_WRITE)` → `SELECT … FOR UPDATE`) tới hết transaction; ô CCCD và giới hạn 10 tệp được kiểm dưới khoá đó.
- **Tệp tạm:** mặc định Tomcat ghi phần multipart ra `java.io.tmpdir` (một bản CCCD không mã hoá tồn tại chốc lát). Đặt
  `spring.servlet.multipart.file-size-threshold=7MB` (> giới hạn yêu cầu 6 MB) nên tệp tải lên **chỉ nằm trong bộ nhớ**, không ghi ra thư mục tạm.
- `MultipartException` khác (thân yêu cầu hỏng / cắt ngang) → 400 "Yêu cầu tải lên không hợp lệ".
- `.gitignore` ở gốc repo bỏ `data/`, `**/data/uploads/` (thêm vào `backend/.gitignore` sẵn có), `app.documents.dir` vẫn tương đối thư mục chạy backend.
- Frontend: tệp trình duyệt không cho loại (`file.type` rỗng) thì đoán theo đuôi (.jpg/.jpeg/.png/.webp/.pdf) và gửi kèm loại đó; HEIC / HEIF báo
  "Ảnh HEIC chưa hỗ trợ — hãy chụp/xuất ra JPG". Tải lên / xoá xong mà tải lại danh sách lỗi → "Đã lưu (Đã xoá) nhưng không tải lại được danh sách: …" + nút "Tải lại danh sách".
