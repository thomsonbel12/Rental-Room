# Backend — Spring Boot REST API

## Lệnh (chạy trong thư mục `backend/`)

Máy dev là Windows, dùng Maven Wrapper (không cần cài Maven):

- Chạy test: `./mvnw.cmd test` (PowerShell) hoặc `./mvnw test` (Git Bash)
- Chạy 1 class test: `./mvnw test -Dtest=RoomServiceTest`
- Chạy app: `./mvnw spring-boot:run` → http://localhost:8080
- H2 console (dev): http://localhost:8080/h2-console

Luôn chạy `./mvnw test` và thấy pass trước khi báo "xong".

## Stack

- Java 21, Spring Boot 4.2, Maven
- Spring Web MVC, Spring Data JPA, Bean Validation, Flyway, H2
- Không dùng Lombok — dùng Java `record` cho DTO.

## Quy ước code

- Mọi endpoint có tiền tố `/api` (vd `GET /api/rooms`), danh từ số nhiều.
- Package theo tính năng: `com.example.rentalroom.<feature>` (vd `room`, `tenant`),
  mỗi package chứa entity, repository, service, controller, dto của tính năng đó.
- Controller không gọi repository trực tiếp — luôn qua service.
- Không trả entity ra API; map sang DTO `record` (`RoomResponse`, `CreateRoomRequest`...).
- Tiền: kiểu `long` (đồng), không dùng `double`/`float`.
- Lỗi nghiệp vụ ném exception riêng, xử lý tập trung ở một `@RestControllerAdvice`,
  trả JSON `{ "message": "<tiếng Việt>" }` để frontend hiển thị thẳng.

## Database & cấu hình

- Dev dùng H2 **file** ở `backend/data/` (git-ignored; xoá thư mục này để reset dữ liệu).
  Test dùng H2 in-memory.
- Schema do Flyway quản lý: `src/main/resources/db/migration` (`V1`–`V19`, hiện tại).
  **Không sửa migration đã áp dụng** — thêm file `V<n+1>__mo_ta.sql` mới.
- `spring.jackson.deserialization.accept-float-as-int=false`: JSON `3500.5` cho field số nguyên
  bị từ chối (tiền phải là số nguyên đồng), không âm thầm cắt phần lẻ.
- `src/test/resources/application.properties` **thay thế hoàn toàn** file chính trên classpath
  của test, nên setting nào của file chính mà test cần thì phải lặp lại ở đó.
- Ngày "hôm nay" lấy từ bean `java.time.Clock` (`common/ClockConfig`) để test cố định được ngày. Clock chạy theo múi giờ
  **`Asia/Ho_Chi_Minh`** (`ClockConfig.ZONE`), không theo múi giờ máy chủ; test dùng `Clock.fixed(..., ClockConfig.ZONE)`.

## Hợp đồng: người ở, chuyển giao, hoàn tác, trả cọc

- `V14` thay `contract_occupant` (V11) bằng `contract_member`: **mọi** người ở theo hợp đồng, kể cả người đứng tên
  (`role` = `HOLDER` / `OCCUPANT`), có `move_in_date` / `move_out_date`. "Đang ở" = dòng chưa có ngày dọn đi
  của hợp đồng ACTIVE. Người dọn đi vẫn giữ dòng (lịch sử). V14 cũng thêm `contract_member_event` (nhật ký thay đổi
  để hoàn tác) và cột `deposit_refunded_to` / `deposit_refunded_date` trên `contract`.
- Một người không được ở hai phòng cùng lúc: đang ở theo hợp đồng ACTIVE nào thì không được vào hợp đồng khác (409).
  Ngày vào cũng không được trước ngày dọn đi gần nhất của người đó (400) — các lần ở không chồng lên nhau.
- Chỉ thay đổi người ở trên hợp đồng ACTIVE; ngày không được ở tương lai.
  - Thêm người ở cùng: ngày vào ≥ ngày bắt đầu hợp đồng, tối đa 10 người ở cùng.
  - Dọn đi: chỉ người ở cùng còn đang ở; người đứng tên không dọn đi trực tiếp mà phải chuyển giao.
  - Chuyển giao: người nhận phải là người ở cùng đang ở; ngày chuyển giao phải từ ngày vào của **cả hai** người
    (người đứng tên và người nhận), sai thì 400. Dòng của người nhận thành `HOLDER`, người đứng tên cũ
    được ghi ngày dọn đi (vẫn giữ `role` `HOLDER` trong lịch sử). Người nhận tiếp nhận luôn tiền cọc.
  - Hoàn tác: chỉ thay đổi **gần nhất** (thêm / dọn đi / chuyển giao) trong `contract_member_event`; hoàn tác xong
    thì xoá sự kiện đó, nên có thể hoàn tác tiếp thay đổi trước nó. Hoàn tác dọn đi / chuyển giao bị chặn (409)
    nếu người quay lại đang ở phòng khác, **hoặc** có lần ở khác (dòng thành viên khác, mọi hợp đồng) vào từ ngày dọn đi
    đang hoàn tác trở đi (`ContractMemberRepository.findFirstOtherStayFrom`; "Không hoàn tác được: TÊN đã ở phòng X từ ngày …")
    — mở lại lần ở cũ sẽ chồng lên lần ở đó. `ContractResponse.undoableChange` cho biết thay đổi có thể hoàn tác.
- Kết thúc hợp đồng: ngày kết thúc ≥ ngày bắt đầu, không ở tương lai, và **không trước ngày vào / ngày dọn đi đã ghi gần nhất
  của mọi người ở** (`Contract.earliestEndDate()`, 400 "Ngày kết thúc không được trước ngày dd/MM/yyyy (ngày vào/ra gần nhất của người ở)") —
  kết thúc sẽ ghi ngày dọn đi = ngày kết thúc cho người còn ở, nên không được trước ngày vào của họ.
  `ContractResponse.earliestEndDate` trả giá trị đó cho hợp đồng ACTIVE (`null` khi đã ENDED) để frontend đặt `min` cho ô ngày.
- Trả cọc: chỉ cho hợp đồng ENDED (ACTIVE → 409). Người nhận phải là người từng ở theo hợp đồng; ngày trả
  ≥ ngày bắt đầu hợp đồng và ≤ hôm nay. Đánh dấu lại thì ghi đè; `DELETE` bỏ đánh dấu.
- Endpoint:
  - `GET /api/contracts/living` — mọi người đang ở theo hợp đồng ACTIVE, kèm mã phòng.
  - `POST /api/contracts/{id}/members` — `{ tenantId, moveInDate }`.
  - `POST /api/contracts/{id}/members/{memberId}/move-out` — `{ moveOutDate }`.
  - `POST /api/contracts/{id}/transfer` — `{ memberId, date }` (`memberId` là dòng thành viên của người nhận).
  - `POST /api/contracts/{id}/undo`.
  - `POST /api/contracts/{id}/deposit-refund` — `{ tenantId, date }`; `DELETE /api/contracts/{id}/deposit-refund`.

## Xe và phí gửi xe

- `V15` thêm bảng `vehicle(tenant_id, type MOTORBIKE|BICYCLE|CAR|OTHER, plate NULL, monthly_fee ≥ 0, note NULL)`
  (package `vehicle`). Mỗi người thuê có nhiều xe, mỗi xe một phí gửi riêng (không có bảng giá theo loại).
  V15 chuyển `tenant.license_plate` cũ thành một xe MOTORBIKE phí 0 rồi bỏ cột đó; `TenantResponse` giờ có `vehicleCount`.
  Biển số được trim và viết hoa; ô trống thành `null`. Xoá người thuê thì xe bị xoá theo (FK `ON DELETE CASCADE`).
- Quy tắc tính phí (`VehicleFeeService.feesFor(roomId, period)`) — mỗi xe chỉ thu **một lần mỗi tháng**:
  - Xét các lần ở (`contract_member`) của chủ xe chồng lên tháng đó (ngày dọn đi là ngày cuối còn tính, như tiền phòng).
  - Lần ở thắng: ngày vào sớm nhất; trùng thì lần chưa dọn đi / dọn đi muộn hơn; trùng nữa thì id nhỏ hơn.
    Phòng của lần ở đó thu phí xe, phòng khác không thu. Vd chuyển từ P101 sang P102 đúng ngày 1: tháng đó vẫn thu ở P101.
  - Xe phí 0 không tạo dòng. Dòng `FIXED_FEE` mô tả vd "Gửi xe máy 59X1-123.45" (không biển: "Gửi xe đạp"),
    xếp theo tên chủ xe, id chủ xe rồi id xe.
  - Hoá đơn: phí chung → phí riêng phòng → phí xe, rồi mới gọi `BillingCalculator`. Xoá xe / đổi phí không đổi hoá đơn đã lập.
- Endpoint:
  - `GET /api/tenants/{tenantId}/vehicles`; `POST /api/tenants/{tenantId}/vehicles` — `{ type, plate, monthlyFee, note }` (201).
  - `PUT /api/vehicles/{id}`; `DELETE /api/vehicles/{id}` (204).
  - `GET /api/rooms/{roomId}/vehicle-fees?period=YYYY-MM` — `[{ name, amount }]`, đúng danh sách hoá đơn sẽ cộng
    (frontend dùng cho tạm tính). Phòng không có: 404.

## Người đang ở và xe trong trọ (chỉ đọc)

- "Đang ở" có **một** nguồn: `ContractMemberRepository.findAllCurrentLiving()` (dòng thành viên chưa có ngày dọn đi
  của hợp đồng ACTIVE; fetch luôn hợp đồng, phòng, người; sắp theo mã phòng, tên, id người). Dùng chung cho
  `/api/contracts/living`, `/api/residents` và `/api/vehicles/current`. Ngày dọn đi không thể ở tương lai, và ngày dọn
  đi là ngày người đó có thể vào phòng khác, nên người dọn đi hôm nay **không** còn tính là đang ở (tránh đếm hai lần).
- Package `resident` (phụ thuộc `contract` + `vehicle`, không ai phụ thuộc ngược lại):
  `GET /api/residents` → `[{ tenantId, fullName, phone, roomId, roomCode, contractId, role (HOLDER|OCCUPANT),
  moveInDate, temporaryResidenceUntil, vehicleCount }]`. Số xe đếm bằng một truy vấn gộp (`VehicleRepository.countByTenantIds`).
- `GET /api/vehicles/current` (trong `VehicleService`) → `[{ id, type, plate, monthlyFee, note, tenantId, ownerName,
  roomId, roomCode }]`, kể cả xe phí 0; sắp theo mã phòng, chủ xe (tên, id), id xe.
- Cả hai: 2 truy vấn mỗi lời gọi (người đang ở, rồi xe / số xe theo danh sách id), không N+1.

## Sửa chữa (báo hỏng)

- `V16` thêm bảng `maintenance_request(room_id NULL, title ≤120, description ≤500 NULL, status OPEN|IN_PROGRESS|DONE,
  reported_date, resolved_date NULL, cost NULL > 0, expense_id NULL)` (package `maintenance`). `room_id` null = khu chung.
  Xoá phòng thì phiếu của phòng bị xoá theo (`ON DELETE CASCADE`); xoá tay khoản chi liên kết thì phiếu chỉ mất liên kết
  (`ON DELETE SET NULL`).
- Hoàn thành (`complete`): ngày xong ≥ ngày báo; có chi phí → tạo `Expense` `REPAIR` ngày = ngày xong, mô tả
  `Sửa: <việc> — phòng <mã>` / `— khu chung`, lưu `expenseId` (cùng transaction). Mở lại (`reopen`): về `IN_PROGRESS`, bỏ ngày xong,
  chi phí **và xoá khoản chi liên kết** (không chi trùng khi hoàn thành lại). Xoá phiếu: **giữ** khoản chi. Sửa việc / phòng của
  phiếu đã xong thì đổi luôn mô tả khoản chi liên kết (cùng transaction). Phí sửa **không** cộng vào hoá đơn người thuê.
- `complete` / `reopen` đọc phiếu bằng `MaintenanceRepository.findByIdForUpdate` (`@Lock(PESSIMISTIC_WRITE)`, khoá dòng tới hết
  transaction): hai lần bấm cùng lúc thì lần sau chờ rồi gặp trạng thái mới (409), không ghi khoản chi hai lần
  (`MaintenanceConcurrencyTest`, cố ý không `@Transactional`).
- Ngày báo và ngày xong không được ở tương lai (`Clock`, 400).
- `PUT`: phiếu chưa xong cần `status` OPEN / IN_PROGRESS (DONE → 400, phải qua complete); phiếu DONE bỏ qua `status`, chỉ đổi
  việc / mô tả / phòng / ngày báo (ngày báo không được sau ngày xong).
- Endpoint:
  - `GET /api/maintenance?status=&roomId=` (đều tuỳ chọn) — chưa xong trước, rồi ngày báo mới nhất, rồi id mới nhất.
  - `POST /api/maintenance` — `{ roomId?, title, description?, reportedDate, status? }` (201; mặc định OPEN, DONE → 400).
  - `PUT /api/maintenance/{id}`; `POST /api/maintenance/{id}/complete` — `{ resolvedDate, cost? }` (đã DONE → 409);
    `POST /api/maintenance/{id}/reopen` (chưa DONE → 409); `DELETE /api/maintenance/{id}` (204).
  - Response `{ id, roomId, roomCode, title, description, status, reportedDate, resolvedDate, cost, expenseId }`.

## Thông tin chuyển khoản (Đợt 8)

- `V17` thêm 3 cột nullable vào dòng cài đặt duy nhất `billing_settings`: `bank_name` ≤100, `bank_account_number` ≤30, `bank_account_holder` ≤100.
- Endpoint riêng (không gộp vào `/api/settings/billing`, để lưu giá không xoá nhầm thông tin ngân hàng và ngược lại):
  `GET|PUT /api/settings/payment` — `{ bankName, bankAccountNumber, bankAccountHolder }` (đều có thể `null`).
  `PUT` là **thay toàn bộ** 3 ô: ô không gửi (hoặc `null`) bị xoá — luôn gửi đủ 3 ô.
  Số tài khoản chỉ gồm chữ số và khoảng trắng; tên ngân hàng / chủ tài khoản không chứa ký tự điều khiển (400 tiếng Việt).
  Service bỏ khoảng trắng hai đầu kể cả NBSP / U+3000 (`strip()` không bỏ NBSP); rỗng lưu `null`.
  Không bắt buộc điền đủ 3 ô — frontend chỉ dùng khi đủ. Không có QR, không gọi dịch vụ ngoài.
- `BillingSettings` có `@DynamicUpdate` (UPDATE chỉ ghi cột đã đổi): `/billing` và `/payment` lưu chồng lên nhau không làm mất cột của bên kia
  (`SettingsServiceTest.savingPricesDoesNotOverwriteBankColumnsChangedMeanwhile`).
- Biết trước, chưa sửa: body vi phạm nhiều ràng buộc cùng lúc thì `GlobalExceptionHandler` trả lỗi `findFirst` — thứ tự không cố định.

## Báo cáo năm (Đợt 13)

- Package `report` (chỉ đọc, không bảng mới): `GET /api/reports/yearly?year=YYYY` → `{ year, months[12]: { period, invoicedTotal, paidTotal,
  unpaidTotal, expenseTotal, profit, occupiedRooms, totalRooms, occupancyPercent }, rooms: [{ roomId, roomCode, invoicedTotal, paidTotal,
  unpaidTotal, monthsInvoiced }], totals: { invoicedTotal, paidTotal, unpaidTotal, expenseTotal, profit, averageOccupancyPercent } }`.
  Năm ngoài 2000..2100 → 400 "Năm phải từ 2000 đến 2100"; thiếu / không phải số → 400 của handler chung.
- Định nghĩa: tiền hoá đơn theo **tháng hoá đơn** (`period`), đã thu = hoá đơn `PAID`; chi theo `expense_date`; `profit` = đã thu − chi
  (cùng cơ sở với `profitAndLoss` ở frontend, không theo ngày thu thật `paidAt`). Lấp đầy = phòng **hiện có** có hợp đồng (ACTIVE hoặc ENDED)
  chồng lên ít nhất một ngày của tháng (`ContractSpan.overlaps`, `endDate` null = đang chạy); `totalRooms` = số phòng hiện tại; % làm tròn, 0 nếu
  không có phòng. Tháng hiện tại chỉ xét tới **hôm nay** (hợp đồng bắt đầu sau hôm nay chưa lấp tháng này). Tháng **sau tháng hiện tại** (`Clock`):
  `occupancyPercent` = **null** (chưa tới, không phải 0%), `occupiedRooms` 0; `averageOccupancyPercent` = trung bình các tháng đã bắt đầu
  (năm tương lai → 0). `rooms` gồm mọi phòng hiện có (cả phòng không có hoá đơn), theo mã.
- Giới hạn đã biết: số phòng là số **hiện tại** cho mọi tháng (phòng đã xoá / thêm giữa năm làm lệch % của tháng cũ); phòng đã xoá không có trong `rooms`
  dù từng có hoá đơn.
- 4 truy vấn mỗi lời gọi, không N+1: `findAllByOrderByCodeAsc`, `InvoiceRepository.findTotalsBetween` (projection `InvoicePeriodTotal`),
  `ExpenseRepository.findAllByDateBetweenOrderByDateAscIdAsc`, `ContractRepository.findSpansOverlapping` (projection `ContractSpan`); gộp bằng Java.
- Test: `ReportServiceTest` (`@SpringBootTest @Transactional`, dựng service với `Clock.fixed` 15/06/2026), `ReportControllerTest`.

## Giấy tờ: ảnh CCCD, hợp đồng giấy (Đợt 14)

- **Giới hạn:** app không có đăng nhập — ai mở được backend là xem / xoá được CCCD. Không mở cổng ra mạng ngoài; tệp không mã hoá trên đĩa.
- `V18` bảng `document(owner_type TENANT|CONTRACT, owner_id, kind ID_FRONT|ID_BACK|CONTRACT_SCAN|OTHER, original_name ≤200, stored_name ≤60 unique,
  content_type, size_bytes > 0, uploaded_at)` + check cặp chủ / loại, index `(owner_type, owner_id)`. Chủ đa hình nên **không có FK**:
  `DocumentService` tự kiểm chủ tồn tại (404 "Không tìm thấy người thuê" / "… hợp đồng").
- Tệp: `DocumentStorage`, thư mục `app.documents.dir` (mặc định `data/uploads`, tương đối thư mục chạy như H2, đã git-ignore). Tên trên đĩa
  = `UUID.<jpg|png|webp|pdf>` do server sinh; khi đọc lại vẫn kiểm regex + phải nằm ngay trong thư mục gốc. Tên gốc chỉ là metadata:
  bỏ phần thư mục, ký tự điều khiển / định dạng và `" < > : * ? |`, cắt 200 ký tự, rỗng → `giay-to.<đuôi>`.
- Kiểm loại bằng **magic bytes** (`FileType.detect`) **và** Content-Type khai báo phải khớp (`image/jpg` = JPEG); sai → 400 "Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF".
  Tệp rỗng 400; > 5 MB → **413** "Tệp quá lớn (tối đa 5 MB)" (controller kiểm `getSize()` trước khi đọc; `MaxUploadSizeExceededException` của
  `spring.servlet.multipart.max-file-size=5MB` / `max-request-size=6MB` cũng thành 413 ở `GlobalExceptionHandler`). Tối đa 10 tệp mỗi chủ (400).
  Loại phải hợp chủ (TENANT: ID_FRONT/ID_BACK/OTHER; CONTRACT: CONTRACT_SCAN/OTHER), sai 400. ID_FRONT / ID_BACK tải lần nữa thì **thay** tệp cũ.
- Thứ tự ghi không để mồ côi: ghi tệp mới trước (rollback → xoá lại); tệp cũ / tệp bị xoá chỉ xoá **sau commit** (`TransactionSynchronization`).
  Tệp đã mất trên đĩa: `DELETE` vẫn 204, `content` thì 404.
- Xoá người thuê: `TenantService.delete` gọi `DocumentService.deleteAllFor(TENANT, id)` trong cùng transaction (giống xe bị xoá theo); người thuê có hợp đồng
  → FK 409, rollback, tệp còn nguyên. Không có xoá hợp đồng (xoá phòng có hợp đồng bị 409) nên giấy tờ hợp đồng không mồ côi.
- Endpoint: `GET|POST /api/tenants/{id}/documents`, `GET|POST /api/contracts/{id}/documents` (POST multipart `file` + `kind`, 201);
  `GET /api/documents/{id}/content` (Content-Type đã lưu, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline; filename*=UTF-8''…`,
  `Cache-Control: private, no-store`); `DELETE /api/documents/{id}` (204). Response `{ id, kind, originalName, contentType, sizeBytes, uploadedAt }`.
- Test: `DocumentApiTest` (`@SpringBootTest`, **không** `@Transactional` vì xoá tệp chạy sau commit; thư mục tạm qua `@DynamicPropertySource`,
  `@AfterEach` xoá dòng + tệp), `DocumentControllerTest` (`@WebMvcTest`, header), `FileTypeTest`. Test properties đặt `app.documents.dir=target/test-uploads`.

- **Sửa sau review (bảo mật):** `POST` / `DELETE` giấy tờ cần header `X-Requested-With: rental-room` và `Sec-Fetch-Site` (nếu có) là `same-origin` / `none`,
  sai → 403 "Yêu cầu bị từ chối: chỉ gửi được từ ứng dụng" (`DocumentController.requireAppRequest`; endpoint JSON khác chưa áp). Backend **chỉ nghe
  127.0.0.1** (`server.address`; LAN: `--server.address=0.0.0.0` hoặc `SERVER_ADDRESS`, chỉ mạng tin cậy). Tên tải về = tên gốc làm sạch + **đúng một đuôi
  theo loại đã nhận diện** (`DocumentService.downloadName`: `hopdong.bat` → `hopdong.pdf`, dấu `.` khác → `_`, rỗng → `giay-to`). `content` thêm
  CSP (ảnh `default-src 'none'; img-src 'self'; style-src 'unsafe-inline'`, PDF `sandbox`) + `Cross-Origin-Resource-Policy: same-origin`, đọc cả tệp vào
  bộ nhớ (tệp mất giữa chừng → 404). Upload khoá dòng chủ (`EntityManager.find(..., PESSIMISTIC_WRITE)`, H2 không có index unique một phần) — ô CCCD và
  giới hạn 10 đúng khi gửi cùng lúc (`DocumentApiTest.concurrent*`). `file-size-threshold=7MB`: multipart chỉ trong bộ nhớ, không ghi bản CCCD ra
  `java.io.tmpdir`. `MultipartException` khác → 400 "Yêu cầu tải lên không hợp lệ". `DocumentRollbackTest` (`@MockitoSpyBean` repository): lưu lỗi → tệp vừa ghi bị xoá.
  Test gửi kèm header `X-Requested-With: rental-room` cho mọi lệnh ghi giấy tờ.
- **Khoá chủ cho mọi lệnh ghi (Đợt 18):** `upload`, `delete` và `deleteAllFor` đều khoá dòng chủ trước (`DocumentService.lockOwnerRow`, mọi `OwnerType`).
  `deleteAllFor` khoá **trước** khi liệt kê, nên xoá người thuê đúng lúc đang tải lên sẽ chờ rồi xoá luôn dòng mới (không mồ côi dòng / tệp).
  `delete` sau khi khoá thì kiểm lại dòng (`existsById`, truy vấn thật): bị thay / xoá trong lúc chờ → 404 "Không tìm thấy giấy tờ" thay vì 500.
  Test: `DocumentApiTest.deletingTenantWaitsForAnUploadInProgress…`, `deletingDocumentReplacedMeanwhileReturns404` (giữ khoá trong `TransactionTemplate`).
- Chỉ nghe 127.0.0.1 **không** chặn DNS rebinding (trang lạ trỏ tên miền về 127.0.0.1, không kiểm header `Host`); app không có đăng nhập — chấp nhận cho bản học tập.

## Ảnh đồng hồ điện nước (Đợt 16)

- Dùng lại bảng `document` / `DocumentService` (không có đường tải lên riêng). `V19` chỉ drop + add lại 3 check constraint: thêm
  `owner_type READING` (`owner_id` = `meter_reading.id`, một dòng cho mỗi phòng + tháng, chứa cả điện lẫn nước) với loại `METER_ELECTRICITY` /
  `METER_WATER` — mỗi loại một ảnh, tải lần nữa thì **thay** (`DocumentKind.isSingleSlot`). Loại khác cho READING / loại đồng hồ cho chủ khác → 400.
- Chỉ ảnh (`OwnerType.imagesOnly`): PDF → 400 "Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP"; còn lại như giấy tờ (5 MB, magic bytes, CSRF header, khoá dòng chủ).
- Khoá theo hoá đơn, **cùng luật** với sửa chỉ số: phòng có hoá đơn tháng đó **hoặc sau** → tải lên / xoá ảnh 409 "Đã lập hoá đơn tháng MM/yyyy cho phòng X.
  Xoá hoá đơn trước khi sửa ảnh đồng hồ." (`DocumentService.rejectIfInvoiced`, kiểm dưới khoá `PESSIMISTIC_WRITE` của dòng chỉ số; `delete` cũng khoá).
  Xem / tải ảnh vẫn được. Giới hạn: lập hoá đơn không khoá dòng chỉ số, nên tải ảnh đúng lúc đang lập hoá đơn có thể lọt (không đổi tiền).
- Không mồ côi: chỉ số không có API xoá, lưu lại thì sửa tại chỗ (id giữ nguyên); xoá phòng có chỉ số bị FK chặn 409. Nếu sau này thêm xoá chỉ số thì gọi
  `DocumentService.deleteAllFor(READING, id)` như xoá người thuê.
- `ReadingRow` thêm `readingId` (null khi chưa lưu) và `photoCount` (một truy vấn gộp `DocumentRepository.countByOwnerIds`, qua
  `DocumentService.countByOwners`) — cả `GET /api/readings` lẫn kết quả `PUT`.
- Endpoint: `GET|POST /api/readings/{id}/documents` (`{id}` là **id dòng chỉ số**, khác `PUT /api/readings/{roomId}/{period}`); xem / xoá qua
  `/api/documents/{id}/content` và `DELETE /api/documents/{id}`. Không có dòng → 404 "Không tìm thấy chỉ số điện nước".
- Test: `MeterPhotoApiTest` (tải lên / thay / sai loại / PDF / 404 / khoá bởi hoá đơn tháng sau / hoá đơn tháng trước không khoá / `readingId` + `photoCount`
  / lưu lại giữ ảnh / xoá phòng bị chặn giữ ảnh / thiếu header), `DocumentControllerTest.meterPhotoUploadNeedsTheAppHeader…`.

## Test

- Service đơn giản: unit test JUnit 5 + Mockito (vd `ContractServiceTest`, dựng service bằng `Clock.fixed`).
- Controller: `@WebMvcTest` + `MockMvc`.
- Repository: `@DataJpaTest`.
- Service có hành vi phụ thuộc truy vấn thật (chỉ số, hoá đơn, cài đặt): `@SpringBootTest` + `@Transactional`
  (tự rollback sau mỗi test).
- Test commit thật, cố ý **không** `@Transactional` (vd `InvoiceGenerationCommitTest`): phải xoá mọi dòng
  đã tạo trong `@AfterEach`, vì DB in-memory dùng chung giữa các test.
- Tên test mô tả hành vi: `shouldRejectContractWhenRoomAlreadyRented()`.

## Bẫy đã gặp

- Spring Boot 4 đổi tên starter: dùng `spring-boot-starter-webmvc` (không phải `-web`),
  test starter tách riêng (`spring-boot-starter-webmvc-test`, `-data-jpa-test`...).
  Kiểm tra `pom.xml` trước khi thêm dependency, đừng đoán theo Spring Boot 3.
- Version trong `pom.xml` là `4.2.0`, không có hậu tố `.RELEASE`.
