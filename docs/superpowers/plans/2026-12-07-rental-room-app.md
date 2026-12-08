# Rental Room App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App quản lý phòng trọ: quản lý phòng, người thuê, hợp đồng; nhập chỉ số điện nước hàng tháng; tự tính tiền và lập hoá đơn; giao diện web để thao tác.

**Architecture:** Backend Spring Boot REST API (`/api/*`), lưu H2 dạng file, schema quản lý bằng Flyway. Phần tính tiền là một class thuần (`BillingCalculator`, không Spring, không DB) để test kỹ; hoá đơn lưu **bản chụp** đơn giá và các dòng tiền tại thời điểm lập, nên sửa giá về sau không làm đổi hoá đơn cũ. Frontend React gọi API qua proxy Vite, điều hướng bằng state (không router).

**Tech Stack:** Java 21, Spring Boot 4.2 (Web MVC, Data JPA, Validation, Flyway), H2, JUnit 5 + Mockito; Node 26, React 19, TypeScript 7, Vite 8, Vitest + Testing Library.

**Spec:** Không có file spec riêng. Yêu cầu lấy từ `CLAUDE.md`, `backend/CLAUDE.md`, `frontend/CLAUDE.md` và các quyết định ghi trong plan này. Thứ tự do người dùng chọn: dựng project + database → tính tiền điện nước → giao diện.

## Global Constraints

- Tiền là VND số nguyên: Java `long`, TS `number` nguyên. Không `double`/`float`. Mọi phép nhân/cộng tiền ở backend dùng `Math.multiplyExact` / `Math.addExact`.
- Giới hạn nhập: tiền (tiền phòng, cọc, đơn giá, phí) `0..1_000_000_000`; chỉ số công tơ `0..9_999_999`.
- Mọi endpoint bắt đầu bằng `/api`. Lỗi trả JSON `{ "message": "<tiếng Việt>" }`; không bao giờ trả stack trace.
- Package theo tính năng `com.example.rentalroom.<feature>`; controller → service → repository; không trả entity ra API, DTO là `record`; không Lombok.
- Tên trong code tiếng Anh, chữ hiển thị tiếng Việt.
- Kỳ (tháng) là `java.time.YearMonth`, chuỗi `YYYY-MM` trong JSON/URL, cột DB `VARCHAR(7)`.
- Spring Boot 4: starter là `spring-boot-starter-webmvc`, `spring-boot-starter-flyway`, test starter tách riêng (`spring-boot-starter-flyway-test`...). Version `4.2.0`, không `.RELEASE`.
- Backend xong task khi `cd backend && ./mvnw test` pass. Frontend xong task khi `npm test`, `npm run build`, `npm run lint` pass.
- Frontend: function component + hooks; mọi lời gọi API trong `src/api/`, đường dẫn tương đối `/api/...`.

## Ngoài phạm vi v1 (quyết định có chủ đích)

Tính tiền phòng theo ngày lẻ (vào/ra giữa tháng tính đủ tháng); đổi người thuê giữa tháng (bỏ qua phòng, báo lý do); thay công tơ (chặn chỉ số giảm, báo hướng dẫn); giá điện bậc thang; phí theo đầu người; đăng nhập, phân quyền; database production.

## Review Focus

1. **Sửa chỉ số sau khi đã lập hoá đơn** — phải bị chặn (409), nếu không hoá đơn và chỉ số lệch nhau. Test ở Task 9.
2. **Gõ thừa một chữ số khi nhập chỉ số** (1325 → 13250) — lưu được nhưng phải có cảnh báo lượng dùng bất thường. Test ở Task 7.
3. **Mã phòng khác hoa/thường hoặc có khoảng trắng** (`p101`, ` P101 `) — chuẩn hoá thành `P101`, trùng thì 409. Test ở Task 2.
4. **Sửa đơn giá sau khi lập hoá đơn** — hoá đơn cũ giữ nguyên số tiền. Test ở Task 8.
5. **Phòng trống vài tháng rồi có hợp đồng mới** — chỉ số cũ của kỳ đầu lấy từ chỉ số lúc nhận phòng của hợp đồng mới, không lấy chỉ số tháng cũ của người trước. Test ở Task 8.

---

## Cấu trúc file

```
backend/src/main/java/com/example/rentalroom/
  common/    BusinessException, ErrorResponse, GlobalExceptionHandler, YearMonthConverter, Limits
  room/      Room, RoomRepository, RoomService, RoomController, dto/
  tenant/    Tenant, TenantRepository, TenantService, TenantController, dto/
  contract/  Contract, ContractStatus, ContractRepository, ContractService, ContractController, dto/
  billing/   BillingCalculator, BillingInput, BillingResult, BillLine, LineType, FeeItem
  settings/  BillingSettings, FixedFee, *Repository, SettingsService, SettingsController, dto/
  reading/   MeterReading, MeterReadingRepository, ReadingService, ReadingController, dto/
  invoice/   Invoice, InvoiceLine, InvoiceStatus, InvoiceRepository, InvoiceService, InvoiceController, dto/
backend/src/main/resources/db/migration/  V1__rooms.sql ... V6__invoices.sql
frontend/src/
  api/       client.ts, types.ts, rooms.ts, tenants.ts, contracts.ts, settings.ts, readings.ts, invoices.ts
  lib/       format.ts
  pages/     RoomsPage, TenantsPage, ContractsPage, ReadingsPage, InvoicesPage, InvoiceDetail, SettingsPage
  App.tsx    thanh điều hướng + chọn trang
```

---

# Giai đoạn 1 — Dựng project và database

### Task 1: Database bền vững, Flyway và xử lý lỗi chung

**Mục tiêu:** Dữ liệu dev không mất khi tắt app; schema do Flyway quản lý; mọi lỗi API trả `{ "message" }` tiếng Việt.

**Files:**
- Modify: `backend/pom.xml` — thêm `spring-boot-starter-flyway` và `spring-boot-starter-flyway-test` (scope test)
- Modify: `backend/src/main/resources/application.properties`
- Create: `backend/src/test/resources/application.properties`
- Modify: `backend/.gitignore` — thêm `data/`
- Create: `common/BusinessException.java`, `common/ErrorResponse.java`, `common/GlobalExceptionHandler.java`, `common/YearMonthConverter.java`, `common/Limits.java`
- Test: `backend/src/test/java/com/example/rentalroom/common/GlobalExceptionHandlerTest.java`, `common/YearMonthConverterTest.java`

**Interfaces:**
- Produces:
  - `record ErrorResponse(String message)`
  - `class BusinessException extends RuntimeException` với `HttpStatus getStatus()` và factory `badRequest(String)`, `notFound(String)`, `conflict(String)`
  - `@Converter(autoApply = true) class YearMonthConverter implements AttributeConverter<YearMonth, String>`
  - `final class Limits { MAX_MONEY = 1_000_000_000L; MAX_READING = 9_999_999L; }`
  - Handler map: `BusinessException` → status của nó; `MethodArgumentNotValidException` → 400, message = `defaultMessage` của lỗi field đầu tiên; `MethodArgumentTypeMismatchException` và `HttpMessageNotReadableException` → 400 `"Dữ liệu gửi lên không hợp lệ"`; `DataIntegrityViolationException` → 409 `"Không thể thực hiện vì dữ liệu đang được sử dụng hoặc bị trùng"`; `Exception` → 500 `"Đã có lỗi xảy ra, vui lòng thử lại"`.

- [ ] **Step 0: Commit khung hiện có** (repo chưa có commit nào)

```bash
git add -A && git commit -m "chore: scaffold backend, frontend and Claude Code config"
```

- [ ] **Step 1: Viết test lỗi** — `GlobalExceptionHandlerTest` dùng `@WebMvcTest` với một `@RestController` test nội bộ (static nested class) ném từng loại exception:
  - `businessConflictReturns409WithMessage`: ném `BusinessException.conflict("Phòng đã có hợp đồng")` → status 409, `$.message == "Phòng đã có hợp đồng"`
  - `unexpectedErrorReturns500WithoutStackTrace`: ném `new IllegalStateException("secret")` → 500, body chỉ có key `message`, không chứa `"secret"`
  - `YearMonthConverterTest.roundTrip`: `YearMonth.of(2026, 12)` ↔ `"2026-12"`; `null` ↔ `null`

- [ ] **Step 2: Chạy** `cd backend && ./mvnw test -Dtest='GlobalExceptionHandlerTest,YearMonthConverterTest'` → FAIL (class chưa có)

- [ ] **Step 3: Cài đặt** các class ở mục Interfaces. Cấu hình:

```properties
# src/main/resources/application.properties
spring.datasource.url=jdbc:h2:file:./data/rental-room
spring.jpa.hibernate.ddl-auto=validate
spring.jpa.open-in-view=false
spring.h2.console.enabled=true

# src/test/resources/application.properties
spring.datasource.url=jdbc:h2:mem:testdb;DB_CLOSE_DELAY=-1
spring.h2.console.enabled=false
```

- [ ] **Step 4: Chạy** `./mvnw test` → PASS toàn bộ (kể cả `RentalRoomApplicationTests` với Flyway bật)
- [ ] **Step 5: Chạy app** `./mvnw spring-boot:run`, xác nhận thư mục `backend/data/` được tạo; `git status` không liệt kê `data/`
- [ ] **Step 6: Commit** `feat(backend): add file-based H2, Flyway and global error handling`

**Tiêu chí hoàn thành:** test pass; app khởi động với H2 file; lỗi bất kỳ trả JSON `{message}` không lộ chi tiết nội bộ.

---

### Task 2: Phòng (Room)

**Mục tiêu:** Thêm, sửa, xoá, liệt kê phòng; mã phòng duy nhất không phân biệt hoa/thường.

**Files:**
- Create: `db/migration/V1__rooms.sql`, `room/Room.java`, `room/RoomRepository.java`, `room/RoomService.java`, `room/RoomController.java`, `room/dto/RoomRequest.java`, `room/dto/RoomResponse.java`
- Test: `room/RoomServiceTest.java`, `room/RoomControllerTest.java`

**Interfaces:**
- Consumes: `BusinessException`, `Limits` (Task 1)
- Produces:
  - Bảng `room(id BIGINT IDENTITY PK, code VARCHAR(20) NOT NULL UNIQUE, monthly_rent BIGINT NOT NULL, note VARCHAR(200))`
  - `record RoomRequest(@NotBlank(message="Mã phòng không được trống") @Size(max=20) @Pattern(regexp="^\\s*[\\p{L}\\p{N}_-]+\\s*$", message="Mã phòng chỉ gồm chữ, số, '-' và '_'") String code, @PositiveOrZero @Max(Limits.MAX_MONEY) long monthlyRent, @Size(max=200) String note)`
  - `record RoomResponse(Long id, String code, long monthlyRent, String note)`
  - `RoomService`: `List<RoomResponse> findAll()` (sắp theo `code`), `RoomResponse create(RoomRequest)`, `RoomResponse update(Long id, RoomRequest)`, `void delete(Long id)`, `Room getEntity(Long id)` (404 `"Không tìm thấy phòng"`)
  - `RoomRepository.existsByCodeAndIdNot(String code, Long id)`, `existsByCode(String code)`
  - API: `GET /api/rooms`, `POST /api/rooms` (201), `PUT /api/rooms/{id}`, `DELETE /api/rooms/{id}` (204)

- [ ] **Step 1: Viết test**
  - `RoomServiceTest.createNormalizesCode`: request code `" p101 "` → repository lưu `"P101"`
  - `RoomServiceTest.createRejectsDuplicateCodeIgnoringCase`: `existsByCode("P101")` = true, tạo `"p101"` → `BusinessException` status 409, message `"Mã phòng P101 đã tồn tại"`
  - `RoomServiceTest.updateRejectsCodeOfAnotherRoom`: tương tự với `existsByCodeAndIdNot`
  - `RoomControllerTest.createReturns201`: POST hợp lệ → 201, `$.code == "P101"`
  - `RoomControllerTest.rejectsNegativeRent`: `monthlyRent: -1` → 400, `$.message` không rỗng
  - `RoomControllerTest.rejectsCodeWithSlash`: `code: "A/1"` → 400
- [ ] **Step 2: Chạy** `./mvnw test -Dtest='Room*Test'` → FAIL
- [ ] **Step 3: Cài đặt** — chuẩn hoá `code.trim().toUpperCase(Locale.ROOT)` trong service trước khi kiểm tra trùng và lưu
- [ ] **Step 4: Chạy** `./mvnw test` → PASS
- [ ] **Step 5: Commit** `feat(room): CRUD rooms with normalized unique code`

**Tiêu chí hoàn thành:** 4 endpoint hoạt động; `p101` và `P101` bị coi là trùng; dữ liệu sai trả 400 với message tiếng Việt.

---

### Task 3: Người thuê (Tenant)

**Mục tiêu:** Quản lý thông tin người thuê.

**Files:**
- Create: `db/migration/V2__tenants.sql`, `tenant/Tenant.java`, `tenant/TenantRepository.java`, `tenant/TenantService.java`, `tenant/TenantController.java`, `tenant/dto/TenantRequest.java`, `tenant/dto/TenantResponse.java`
- Test: `tenant/TenantControllerTest.java`, `tenant/TenantServiceTest.java`

**Interfaces:**
- Produces:
  - Bảng `tenant(id BIGINT IDENTITY PK, full_name VARCHAR(100) NOT NULL, phone VARCHAR(10) NOT NULL, id_number VARCHAR(12))`
  - `record TenantRequest(@NotBlank @Size(max=100) String fullName, @Pattern(regexp="^0\\d{9}$", message="Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0") String phone, @Pattern(regexp="^\\d{12}$", message="CCCD phải gồm 12 chữ số") String idNumber /* có thể null */)`
  - `record TenantResponse(Long id, String fullName, String phone, String idNumber)`
  - `TenantService`: `findAll()` (sắp theo `fullName`), `create`, `update(Long, TenantRequest)`, `delete(Long)`, `Tenant getEntity(Long)` (404 `"Không tìm thấy người thuê"`)
  - API: `GET/POST /api/tenants`, `PUT/DELETE /api/tenants/{id}`

- [ ] **Step 1: Viết test**
  - `createTrimsFullName`: `"  Nguyễn Văn A "` → lưu `"Nguyễn Văn A"`
  - `rejectsInvalidPhone`: `"12345"` → 400, `$.message == "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0"`
  - `acceptsMissingIdNumber`: `idNumber` null → 201
  - `getMissingTenantReturns404`: `PUT /api/tenants/999` → 404, `$.message == "Không tìm thấy người thuê"`
- [ ] **Step 2: Chạy** `./mvnw test -Dtest='Tenant*Test'` → FAIL
- [ ] **Step 3: Cài đặt**
- [ ] **Step 4: Chạy** `./mvnw test` → PASS
- [ ] **Step 5: Commit** `feat(tenant): CRUD tenants`

**Tiêu chí hoàn thành:** CRUD người thuê hoạt động, validate SĐT/CCCD bằng message tiếng Việt.

---

### Task 4: Hợp đồng (Contract) — mỗi phòng tối đa một hợp đồng hiệu lực

**Mục tiêu:** Tạo và kết thúc hợp đồng; database đảm bảo quy tắc "một phòng một hợp đồng hiệu lực" kể cả khi hai request đến cùng lúc; ghi chỉ số điện nước lúc nhận phòng làm mốc tính tiền.

**Files:**
- Create: `db/migration/V3__contracts.sql`, `contract/Contract.java`, `contract/ContractStatus.java`, `contract/ContractRepository.java`, `contract/ContractService.java`, `contract/ContractController.java`, `contract/dto/CreateContractRequest.java`, `contract/dto/EndContractRequest.java`, `contract/dto/ContractResponse.java`
- Test: `contract/ContractServiceTest.java`, `contract/ContractRepositoryTest.java`, `contract/ContractControllerTest.java`

**Interfaces:**
- Consumes: `RoomService.getEntity`, `TenantService.getEntity`
- Produces:
  - Bảng `contract(id, room_id FK NOT NULL, tenant_id FK NOT NULL, start_date DATE NOT NULL, end_date DATE, monthly_rent BIGINT NOT NULL, deposit BIGINT NOT NULL, start_electricity BIGINT NOT NULL, start_water BIGINT NOT NULL, status VARCHAR(10) NOT NULL, active_room_id BIGINT UNIQUE)` — `active_room_id = room_id` khi `ACTIVE`, `NULL` khi `ENDED`; ràng buộc UNIQUE trên cột này là chốt chặn ở tầng DB
  - `enum ContractStatus { ACTIVE, ENDED }`
  - `record CreateContractRequest(@NotNull Long roomId, @NotNull Long tenantId, @NotNull LocalDate startDate, @PositiveOrZero @Max(MAX_MONEY) Long monthlyRent /* null → lấy từ phòng */, @PositiveOrZero @Max(MAX_MONEY) long deposit, @PositiveOrZero @Max(MAX_READING) long startElectricity, @PositiveOrZero @Max(MAX_READING) long startWater)`
  - `record EndContractRequest(@NotNull LocalDate endDate)`
  - `record ContractResponse(Long id, Long roomId, String roomCode, Long tenantId, String tenantName, LocalDate startDate, LocalDate endDate, long monthlyRent, long deposit, long startElectricity, long startWater, ContractStatus status)`
  - `ContractService`: `ContractResponse create(CreateContractRequest)`, `ContractResponse end(Long id, EndContractRequest)`, `List<ContractResponse> findAll(ContractStatus statusOrNull)`, `List<Contract> findOverlapping(Long roomId, YearMonth period)` — hợp đồng có `startDate <= period.atEndOfMonth()` và (`endDate == null` hoặc `endDate >= period.atDay(1)`)
  - API: `GET /api/contracts?status=ACTIVE`, `POST /api/contracts` (201), `POST /api/contracts/{id}/end`

- [ ] **Step 1: Viết test**
  - `ContractServiceTest.rejectsSecondActiveContract`: phòng P101 đã có ACTIVE → 409 `"Phòng P101 đang có hợp đồng hiệu lực"`
  - `ContractServiceTest.defaultsRentFromRoom`: `monthlyRent` null, phòng 2_500_000 → hợp đồng 2_500_000
  - `ContractServiceTest.endRejectsDateBeforeStart`: start 2026-12-01, end 2026-11-30 → 400 `"Ngày kết thúc phải sau hoặc bằng ngày bắt đầu"`
  - `ContractServiceTest.endClearsActiveRoomId`: sau `end` → `status == ENDED`, `activeRoomId == null`
  - `ContractRepositoryTest.databaseRejectsTwoActiveContractsForSameRoom` (`@DataJpaTest`): lưu trực tiếp 2 contract cùng `activeRoomId` → `DataIntegrityViolationException`
  - `ContractRepositoryTest.findOverlappingCoversPartialMonths`: hợp đồng 2026-10-15 → 2026-12-10; `findOverlapping(room, 2026-12)` có, `2027-01` không, `2026-09` không
  - `ContractControllerTest.deletingRoomWithContractReturns409`: `DELETE /api/rooms/{id}` khi có hợp đồng → 409 (do handler `DataIntegrityViolationException` ở Task 1)
- [ ] **Step 2: Chạy** `./mvnw test -Dtest='Contract*Test'` → FAIL
- [ ] **Step 3: Cài đặt** — service kiểm tra `existsByActiveRoomId` để trả message rõ ràng; UNIQUE ở DB là lớp bảo vệ thứ hai
- [ ] **Step 4: Chạy** `./mvnw test` → PASS
- [ ] **Step 5: Commit** `feat(contract): create/end contracts, one active contract per room`

**Tiêu chí hoàn thành:** không thể có 2 hợp đồng ACTIVE cho một phòng (cả qua service lẫn ghi thẳng DB); hợp đồng lưu chỉ số lúc nhận phòng.

---

# Giai đoạn 2 — Tính tiền điện nước (phần quan trọng nhất)

### Task 5: BillingCalculator — lõi tính tiền thuần

**Mục tiêu:** Một class không phụ thuộc Spring/DB, nhận số liệu và trả về các dòng tiền + tổng. Đây là nơi duy nhất có phép tính tiền trong toàn hệ thống.

**Files:**
- Create: `billing/BillingCalculator.java`, `billing/BillingInput.java`, `billing/BillingResult.java`, `billing/BillLine.java`, `billing/LineType.java`, `billing/FeeItem.java`
- Test: `billing/BillingCalculatorTest.java` (unit test thuần, không `@SpringBootTest`)

**Interfaces:**
- Produces:
  - `enum LineType { RENT, ELECTRICITY, WATER, FIXED_FEE }`
  - `record FeeItem(String name, long amount)`
  - `record BillingInput(long monthlyRent, long electricityOld, long electricityNew, long waterOld, long waterNew, long electricityPrice, long waterPrice, List<FeeItem> fixedFees)`
  - `record BillLine(LineType type, String description, long quantity, long unitPrice, long amount)`
  - `record BillingResult(List<BillLine> lines, long total)`
  - `@Component class BillingCalculator { BillingResult calculate(BillingInput input) }` — thứ tự dòng: RENT (`"Tiền phòng"`, qty 1), ELECTRICITY (`"Điện"`, qty = kWh), WATER (`"Nước"`, qty = m³), rồi FIXED_FEE theo thứ tự danh sách (qty 1)

- [ ] **Step 1: Viết test**

```java
private static final List<FeeItem> FEES = List.of(new FeeItem("Internet", 100_000), new FeeItem("Rác, vệ sinh", 30_000));

@Test void calculatesTypicalMonth() {
    // 2_500_000 + (1325-1200)*3_500 + (352-340)*20_000 + 100_000 + 30_000 = 3_307_500
    var r = calc.calculate(new BillingInput(2_500_000, 1200, 1325, 340, 352, 3_500, 20_000, FEES));
    assertThat(r.total()).isEqualTo(3_307_500);
    assertThat(r.lines()).extracting(BillLine::type).containsExactly(RENT, ELECTRICITY, WATER, FIXED_FEE, FIXED_FEE);
    assertThat(r.lines().get(1)).isEqualTo(new BillLine(ELECTRICITY, "Điện", 125, 3_500, 437_500));
}
@Test void zeroUsageStillChargesRentAndFees()      // old == new → điện 0, nước 0, total = 2_630_000
@Test void noFixedFees()                            // fixedFees = List.of() → đúng 3 dòng (RENT, ELECTRICITY, WATER), total = 2_500_000 + 437_500 + 240_000 = 3_177_500
@Test void rejectsElectricityDecrease()             // old 1325 new 1200 → BusinessException 400 "Chỉ số điện mới (1200) nhỏ hơn chỉ số cũ (1325)"
@Test void rejectsWaterDecrease()                   // tương tự, "Chỉ số nước mới ..."
@Test void rejectsNegativeInputs()                  // giá -1 → BusinessException 400
@Test void overflowIsRejectedNotWrapped()           // electricityNew = Long.MAX_VALUE / 2, price 3_500 → BusinessException 400 "Số tiền vượt giới hạn cho phép"
@Test void totalEqualsSumOfLines()                  // với input bất kỳ hợp lệ: total == lines.stream().mapToLong(BillLine::amount).sum()
```

- [ ] **Step 2: Chạy** `./mvnw test -Dtest=BillingCalculatorTest` → FAIL
- [ ] **Step 3: Cài đặt** — `Math.multiplyExact`/`Math.addExact`, bắt `ArithmeticException` → `BusinessException.badRequest("Số tiền vượt giới hạn cho phép")`
- [ ] **Step 4: Chạy** `./mvnw test -Dtest=BillingCalculatorTest` → PASS (8 test)
- [ ] **Step 5: Commit** `feat(billing): pure BillingCalculator with overflow-safe arithmetic`

**Tiêu chí hoàn thành:** 8 test pass; không dùng `double`; tổng luôn bằng tổng các dòng.

---

### Task 6: Cấu hình đơn giá và phí cố định

**Mục tiêu:** Chủ trọ xem và sửa đơn giá điện, nước, danh sách phí cố định; giá trị sai bị chặn (bài học từ reviewer: `don-gia.json` không được kiểm tra dẫn tới hoá đơn `NaN`).

**Files:**
- Create: `db/migration/V4__billing_settings.sql`, `settings/BillingSettings.java`, `settings/FixedFee.java`, `settings/BillingSettingsRepository.java`, `settings/FixedFeeRepository.java`, `settings/SettingsService.java`, `settings/SettingsController.java`, `settings/dto/BillingSettingsRequest.java`, `settings/dto/FixedFeeRequest.java`, `settings/dto/BillingSettingsResponse.java`
- Test: `settings/SettingsServiceTest.java`, `settings/SettingsControllerTest.java`

**Interfaces:**
- Consumes: `FeeItem` (Task 5)
- Produces:
  - Bảng `billing_settings(id BIGINT PK CHECK (id = 1), electricity_price BIGINT NOT NULL, water_price BIGINT NOT NULL)` seed `(1, 3500, 20000)`; bảng `fixed_fee(id IDENTITY, name VARCHAR(50) NOT NULL, amount BIGINT NOT NULL, position INT NOT NULL)` seed `Internet 100000`, `Rác, vệ sinh 30000` (giá mẫu — chủ trọ sửa trên giao diện)
  - `record FixedFeeRequest(@NotBlank(message="Tên phí không được trống") @Size(max=50) String name, @PositiveOrZero @Max(MAX_MONEY) long amount)`
  - `record BillingSettingsRequest(@PositiveOrZero @Max(MAX_MONEY) long electricityPrice, @PositiveOrZero @Max(MAX_MONEY) long waterPrice, @NotNull @Size(max=10) List<@Valid FixedFeeRequest> fixedFees)`
  - `record BillingSettingsResponse(long electricityPrice, long waterPrice, List<FeeItem> fixedFees)`
  - `SettingsService`: `BillingSettingsResponse get()`, `BillingSettingsResponse update(BillingSettingsRequest)` (thay toàn bộ danh sách phí, giữ thứ tự gửi lên)
  - API: `GET /api/settings/billing`, `PUT /api/settings/billing`

- [ ] **Step 1: Viết test**
  - `getReturnsSeededDefaults` (`@SpringBootTest` + Flyway): `electricityPrice == 3500`, `waterPrice == 20000`, 2 phí theo đúng thứ tự
  - `updateReplacesFeesInOrder`: gửi `[Gửi xe 50000, Internet 120000]` → `get()` trả đúng 2 phí theo thứ tự đó
  - `rejectsBlankFeeName`: `name: " "` → 400 `"Tên phí không được trống"`
  - `rejectsPriceAsString`: JSON `"electricityPrice": "3500đ"` → 400 `"Dữ liệu gửi lên không hợp lệ"`
  - `rejectsDecimalPrice`: `"electricityPrice": 3500.5` → 400 (cấu hình `DeserializationFeature.ACCEPT_FLOAT_AS_INT` = false nếu Jackson mặc định đang chấp nhận)
- [ ] **Step 2: Chạy** `./mvnw test -Dtest='Settings*Test'` → FAIL
- [ ] **Step 3: Cài đặt**
- [ ] **Step 4: Chạy** `./mvnw test` → PASS
- [ ] **Step 5: Commit** `feat(settings): billing prices and fixed fees`

**Tiêu chí hoàn thành:** đơn giá đọc/sửa được qua API; mọi giá trị không phải số nguyên ≥ 0 bị từ chối.

---

### Task 7: Nhập chỉ số điện nước hàng tháng

**Mục tiêu:** Mỗi phòng có hợp đồng trong tháng được nhập một bộ chỉ số chốt cuối tháng; hệ thống tự biết chỉ số cũ; chặn chỉ số giảm; cảnh báo lượng dùng bất thường.

**Files:**
- Create: `db/migration/V5__meter_readings.sql`, `reading/MeterReading.java`, `reading/MeterReadingRepository.java`, `reading/ReadingService.java`, `reading/ReadingController.java`, `reading/dto/SaveReadingRequest.java`, `reading/dto/ReadingRow.java`, `reading/dto/SaveReadingResponse.java`, `reading/PreviousReading.java`
- Test: `reading/ReadingServiceTest.java`, `reading/ReadingControllerTest.java`

**Interfaces:**
- Consumes: `ContractService.findOverlapping` (Task 4), `RoomService.getEntity`, `YearMonthConverter`
- Produces:
  - Bảng `meter_reading(id, room_id FK NOT NULL, period VARCHAR(7) NOT NULL, electricity BIGINT NOT NULL, water BIGINT NOT NULL, UNIQUE(room_id, period))`
  - `MeterReadingRepository.findByRoomIdAndPeriod(Long roomId, YearMonth period): Optional<MeterReading>` (Task 8 dùng)
  - `record PreviousReading(long electricity, long water)`
  - `record SaveReadingRequest(@PositiveOrZero @Max(MAX_READING) long electricity, @PositiveOrZero @Max(MAX_READING) long water)`
  - `record ReadingRow(Long roomId, String roomCode, String tenantName, long previousElectricity, long previousWater, Long electricity, Long water, boolean locked)` — `electricity`/`water` null nếu chưa nhập; `locked` luôn `false` ở task này (Task 9 bật)
  - `record SaveReadingResponse(ReadingRow row, List<String> warnings)`
  - `ReadingService`:
    - `List<ReadingRow> listForPeriod(YearMonth period)` — chỉ các phòng có **đúng một** hợp đồng overlap kỳ đó, sắp theo `roomCode`
    - `SaveReadingResponse save(Long roomId, YearMonth period, SaveReadingRequest req)` — tạo mới hoặc cập nhật
    - `PreviousReading findPrevious(Contract contract, YearMonth period)` — chỉ số chốt gần nhất của phòng có `YearMonth.from(contract.startDate) <= kỳ < period`; không có thì lấy `contract.startElectricity/startWater`
  - API: `GET /api/readings?period=2026-12`, `PUT /api/readings/{roomId}/{period}`; tham số kỳ dùng `@DateTimeFormat(pattern = "yyyy-MM") YearMonth`

- [ ] **Step 1: Viết test**
  - `previousComesFromContractStartInFirstMonth`: hợp đồng bắt đầu 2026-12-15 (điện 1200, nước 340), chưa có chỉ số → `findPrevious(c, 2026-12) == (1200, 340)`
  - `previousComesFromLastReadingAfterFirstMonth`: có chỉ số 2026-12 (1325, 352) → `findPrevious(c, 2027-01) == (1325, 352)`
  - `previousSkipsGapMonths`: có 2026-12, không có 2027-01 → `findPrevious(c, 2027-02)` lấy 2026-12
  - `rejectsDecrease`: trước 1325, gửi 1200 → 400 `"Chỉ số điện mới (1200) nhỏ hơn chỉ số trước (1325). Nếu đã thay công tơ, hãy liên hệ để xử lý thủ công."`
  - `rejectsRoomWithoutContractInPeriod`: → 400 `"Phòng P101 không có hợp đồng trong tháng 12/2026"`
  - `warnsWhenUsageMoreThanTripleLastMonth`: tháng trước dùng 125 kWh, tháng này 12_050 kWh → lưu thành công, `warnings` chứa `"Điện dùng 12.050 kWh, gấp hơn 3 lần tháng trước (125 kWh) — kiểm tra lại chỉ số"`
  - `noWarningWithoutHistory`: kỳ đầu tiên → `warnings` rỗng
  - `saveTwiceUpdatesInsteadOfDuplicating`: lưu 2 lần cùng kỳ → repository có 1 bản ghi, giá trị lần 2
  - `ReadingControllerTest.badPeriodFormatReturns400`: `GET /api/readings?period=2026-13` → 400 `"Dữ liệu gửi lên không hợp lệ"`
- [ ] **Step 2: Chạy** `./mvnw test -Dtest='Reading*Test'` → FAIL
- [ ] **Step 3: Cài đặt** — "lượng dùng tháng trước" = chỉ số trước trừ chỉ số trước nữa (theo cùng quy tắc `findPrevious`); chỉ cảnh báo khi có đủ dữ liệu và lượng tháng trước > 0. Định dạng số trong message dùng `NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN"))`
- [ ] **Step 4: Chạy** `./mvnw test` → PASS
- [ ] **Step 5: Commit** `feat(reading): monthly meter readings with previous-reading lookup and usage warnings`

**Tiêu chí hoàn thành:** nhập chỉ số cho một kỳ, chỉ số cũ tự xác định đúng ở cả 3 trường hợp (tháng đầu, tháng tiếp theo, có tháng bỏ trống); chỉ số giảm bị chặn; lượng dùng tăng đột biến có cảnh báo.

---

### Task 8: Lập hoá đơn tháng

**Mục tiêu:** Một lệnh lập hoá đơn cho mọi phòng đủ điều kiện trong kỳ; hoá đơn lưu bản chụp chỉ số, đơn giá, từng dòng tiền; phòng không đủ điều kiện được liệt kê kèm lý do.

**Files:**
- Create: `db/migration/V6__invoices.sql`, `invoice/Invoice.java`, `invoice/InvoiceLine.java`, `invoice/InvoiceStatus.java`, `invoice/InvoiceRepository.java`, `invoice/InvoiceService.java`, `invoice/InvoiceController.java`, `invoice/dto/GenerateInvoicesRequest.java`, `invoice/dto/GenerateInvoicesResponse.java`, `invoice/dto/SkippedRoom.java`, `invoice/dto/InvoiceSummary.java`, `invoice/dto/InvoiceDetail.java`, `invoice/dto/InvoiceLineResponse.java`
- Test: `invoice/InvoiceServiceTest.java` (`@SpringBootTest` + `@Transactional`, dữ liệu thật qua các service trước), `invoice/InvoiceControllerTest.java`

**Interfaces:**
- Consumes: `BillingCalculator.calculate`, `SettingsService.get`, `ReadingService.findPrevious`, `MeterReadingRepository.findByRoomIdAndPeriod`, `ContractService.findOverlapping`, `RoomService.findAll`
- Produces:
  - Bảng `invoice(id, room_id FK, contract_id FK, period VARCHAR(7), tenant_name VARCHAR(100), electricity_old, electricity_new, water_old, water_new BIGINT, total BIGINT, status VARCHAR(10), paid_at TIMESTAMP, created_at TIMESTAMP NOT NULL, UNIQUE(room_id, period))`; bảng `invoice_line(id, invoice_id FK ON DELETE CASCADE, position INT, type VARCHAR(20), description VARCHAR(100), quantity BIGINT, unit_price BIGINT, amount BIGINT)`
  - `enum InvoiceStatus { UNPAID, PAID }`
  - `record GenerateInvoicesRequest(@NotNull YearMonth period)` — Jackson đọc `"2026-12"` thành `YearMonth`; `@DateTimeFormat` chỉ dùng cho `@RequestParam`/`@PathVariable`, không dùng trong body
  - `record SkippedRoom(String roomCode, String reason)`
  - `record InvoiceSummary(Long id, String roomCode, String tenantName, YearMonth period, long total, InvoiceStatus status)`
  - `record InvoiceLineResponse(LineType type, String description, long quantity, long unitPrice, long amount)`
  - `record InvoiceDetail(Long id, String roomCode, String tenantName, YearMonth period, long electricityOld, long electricityNew, long waterOld, long waterNew, List<InvoiceLineResponse> lines, long total, InvoiceStatus status, LocalDateTime paidAt)`
  - `record GenerateInvoicesResponse(List<InvoiceSummary> created, List<SkippedRoom> skipped)`
  - `InvoiceService`: `GenerateInvoicesResponse generate(YearMonth period)`, `List<InvoiceSummary> list(YearMonth period)`, `InvoiceDetail get(Long id)`
  - API: `POST /api/invoices/generate` (body `{"period":"2026-12"}`), `GET /api/invoices?period=2026-12`, `GET /api/invoices/{id}`

Lý do bỏ qua (chuỗi chính xác): `"Không có hợp đồng trong tháng"`, `"Có nhiều hợp đồng trong tháng (đổi người thuê giữa tháng) — chưa hỗ trợ"`, `"Chưa nhập chỉ số tháng 12/2026"`, `"Đã có hoá đơn"`, hoặc message của `BusinessException` từ calculator.

- [ ] **Step 1: Viết test**
  - `generatesInvoiceWithSnapshot`: P101 (hợp đồng 2_500_000, start điện 1200 nước 340), chỉ số 2026-12 (1325, 352), giá mặc định → 1 hoá đơn, `total == 3_307_500`, 5 dòng, `electricityOld == 1200`, `tenantName == "Nguyễn Văn A"`
  - `skipsRoomsWithReasons`: P102 không hợp đồng, P103 chưa nhập chỉ số → `skipped` chứa `("P102","Không có hợp đồng trong tháng")`, `("P103","Chưa nhập chỉ số tháng 12/2026")`, vẫn tạo hoá đơn P101
  - `secondGenerateSkipsExisting`: gọi 2 lần → lần 2 `created` rỗng, P101 `"Đã có hoá đơn"`, DB chỉ 1 hoá đơn
  - `priceChangeDoesNotAffectExistingInvoice` (Review Focus 4): lập hoá đơn, đổi giá điện thành 4_000 → `get(id).total` vẫn `3_307_500`
  - `newTenantAfterVacancyUsesContractStartReading` (Review Focus 5): P101 có hợp đồng A kết thúc 2026-10-31 với chỉ số 2026-10 = 1500; hợp đồng B bắt đầu 2027-01-01 với start điện 1550; chỉ số 2027-01 = 1600 → hoá đơn 2027-01 có `electricityOld == 1550`, điện 50 kWh
  - `InvoiceControllerTest.getMissingReturns404`: `GET /api/invoices/999` → 404 `"Không tìm thấy hoá đơn"`
- [ ] **Step 2: Chạy** `./mvnw test -Dtest='Invoice*Test'` → FAIL
- [ ] **Step 3: Cài đặt** — duyệt phòng theo `code`; mỗi phòng xử lý trong `try/catch (BusinessException)` để lỗi một phòng thành `SkippedRoom` thay vì huỷ cả lô
- [ ] **Step 4: Chạy** `./mvnw test` → PASS
- [ ] **Step 5: Commit** `feat(invoice): generate monthly invoices with price snapshot`

**Tiêu chí hoàn thành:** lập hoá đơn ra đúng số tiền tính tay; chạy lại không tạo trùng; sửa giá không đổi hoá đơn cũ; phòng có người thuê mới sau thời gian trống tính đúng chỉ số cũ.

---

### Task 9: Thanh toán, xoá hoá đơn và khoá chỉ số

**Mục tiêu:** Đánh dấu đã thu tiền; xoá hoá đơn chưa thu để lập lại; không cho sửa chỉ số đã dùng để lập hoá đơn.

**Files:**
- Modify: `invoice/InvoiceService.java`, `invoice/InvoiceController.java`, `invoice/InvoiceRepository.java`
- Modify: `reading/ReadingService.java` (kiểm tra khoá + điền `locked`)
- Test: `invoice/InvoiceLifecycleTest.java`, bổ sung `reading/ReadingServiceTest.java`

**Interfaces:**
- Produces:
  - `InvoiceService`: `InvoiceDetail markPaid(Long id)`, `void delete(Long id)`
  - `InvoiceRepository.existsByRoomIdAndPeriodGreaterThanEqual(Long roomId, YearMonth period)` — so sánh chuỗi `YYYY-MM` đúng thứ tự thời gian; nếu derived query không so sánh được qua converter thì viết `@Query` JPQL
  - API: `POST /api/invoices/{id}/pay`, `DELETE /api/invoices/{id}` (204)

- [ ] **Step 1: Viết test**
  - `markPaidSetsStatusAndTime`: → `status == PAID`, `paidAt != null`
  - `markPaidTwiceReturns409`: → 409 `"Hoá đơn đã được thanh toán"`
  - `cannotDeletePaidInvoice`: → 409 `"Hoá đơn đã thanh toán, không thể xoá"`
  - `deleteUnpaidThenRegenerate`: xoá rồi `generate` lại → hoá đơn mới tạo thành công
  - `ReadingServiceTest.readingLockedAfterInvoice` (Review Focus 1): có hoá đơn P101 kỳ 2026-12 → `save(P101, 2026-12, ...)` trả 409 `"Đã lập hoá đơn tháng 12/2026 cho phòng P101. Xoá hoá đơn trước khi sửa chỉ số."`
  - `ReadingServiceTest.earlierReadingLockedByLaterInvoice`: có hoá đơn 2027-01 → sửa chỉ số 2026-12 cũng bị 409 (vì là chỉ số cũ của hoá đơn 2027-01)
  - `ReadingServiceTest.listMarksLockedRows`: `listForPeriod(2026-12)` → dòng P101 `locked == true`
- [ ] **Step 2: Chạy** `./mvnw test -Dtest='InvoiceLifecycleTest,ReadingServiceTest'` → FAIL
- [ ] **Step 3: Cài đặt**
- [ ] **Step 4: Chạy** `./mvnw test` → PASS toàn bộ backend
- [ ] **Step 5: Commit** `feat(invoice): payment, deletion and reading lock`

**Tiêu chí hoàn thành:** backend hoàn chỉnh. Kịch bản tay bằng `curl` qua đủ vòng: tạo phòng → người thuê → hợp đồng → nhập chỉ số → lập hoá đơn → thu tiền, mỗi bước trả kết quả đúng.

---

# Giai đoạn 3 — Giao diện

### Task 10: Nền tảng frontend

**Mục tiêu:** Có công cụ test, lớp gọi API thống nhất, hàm định dạng tiền/tháng, khung điều hướng.

> Theo `frontend/CLAUDE.md`, thêm dependency phải hỏi trước. Task này thêm **devDependency** `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom` — duyệt plan này nghĩa là đồng ý. Không thêm router hay thư viện UI.

**Files:**
- Modify: `frontend/package.json` (script `"test": "vitest run"`), `frontend/vite.config.ts` (khối `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' }`), `frontend/src/App.tsx`, `frontend/src/index.css`
- Delete: `frontend/src/App.css`, `frontend/src/assets/*` (nội dung mẫu của Vite)
- Create: `src/test/setup.ts`, `src/api/client.ts`, `src/api/types.ts`, `src/lib/format.ts`
- Test: `src/api/client.test.ts`, `src/lib/format.test.ts`, `src/App.test.tsx`

**Interfaces:**
- Produces:
  - `class ApiError extends Error { status: number }`
  - `apiFetch<T>(path: string, init?: RequestInit): Promise<T>` — gắn `Content-Type: application/json` khi có body; 204 → `undefined`; lỗi → `throw new ApiError(body.message ?? 'Không kết nối được máy chủ', status)`
  - `types.ts`: interface khớp từng DTO backend (Task 2–9): `RoomResponse`, `RoomRequest`, `TenantResponse`, `TenantRequest`, `ContractResponse`, `CreateContractRequest`, `BillingSettingsResponse`, `BillingSettingsRequest`, `FeeItem`, `ReadingRow`, `SaveReadingRequest`, `SaveReadingResponse`, `InvoiceSummary`, `InvoiceDetail`, `InvoiceLineResponse`, `GenerateInvoicesResponse`, `SkippedRoom`; `type Period = string // 'YYYY-MM'`
  - `format.ts`: `formatVnd(n: number): string` (`Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })`), `formatPeriod(p: Period): string` (`'2026-12'` → `'12/2026'`), `currentPeriod(): Period`
  - `App.tsx`: thanh điều hướng 6 mục `Phòng | Người thuê | Hợp đồng | Chỉ số điện nước | Hoá đơn | Cài đặt`, state `page` chọn component

- [ ] **Step 1: Cài devDependency** `npm i -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom` — kiểm tra không có cảnh báo peer dependency với Vite 8
- [ ] **Step 2: Viết test**
  - `formatVnd(3307500)` chứa `'3.307.500'` và `'₫'`
  - `formatPeriod('2026-12') === '12/2026'`
  - `apiFetch` với `fetch` mock trả 409 `{message:'Mã phòng P101 đã tồn tại'}` → reject `ApiError` có `message` đó, `status === 409`
  - `apiFetch` khi `fetch` reject (mất mạng) → `ApiError` message `'Không kết nối được máy chủ'`
  - `App` render đủ 6 nút điều hướng; bấm `Hoá đơn` thì hiện tiêu đề `Hoá đơn`
- [ ] **Step 3: Chạy** `npm test` → FAIL
- [ ] **Step 4: Cài đặt** — trang chưa làm hiển thị tiêu đề + "Đang xây dựng"
- [ ] **Step 5: Chạy** `npm test && npm run build && npm run lint` → PASS
- [ ] **Step 6: Commit** `feat(frontend): api client, formatting helpers, navigation shell`

**Tiêu chí hoàn thành:** `npm test` chạy được; mọi trang sau chỉ cần gọi `apiFetch` và hiển thị `error.message`.

---

### Task 11: Màn hình Phòng, Người thuê, Hợp đồng

**Mục tiêu:** Thao tác dữ liệu nền qua giao diện.

**Files:**
- Create: `src/api/rooms.ts`, `src/api/tenants.ts`, `src/api/contracts.ts`, `src/pages/RoomsPage.tsx`, `src/pages/TenantsPage.tsx`, `src/pages/ContractsPage.tsx`
- Modify: `src/App.tsx`
- Test: `src/pages/RoomsPage.test.tsx`, `src/pages/ContractsPage.test.tsx`

**Interfaces:**
- Consumes: `apiFetch`, types (Task 10)
- Produces: `listRooms()`, `createRoom(req)`, `updateRoom(id, req)`, `deleteRoom(id)`; tương tự `listTenants/createTenant/updateTenant/deleteTenant`; `listContracts(status?)`, `createContract(req)`, `endContract(id, endDate)`

- [ ] **Step 1: Viết test** (mock `fetch` bằng `vi.stubGlobal`)
  - `RoomsPage` hiển thị bảng phòng với tiền phòng dạng `2.500.000 ₫`
  - `RoomsPage` tạo phòng trùng → hiển thị đúng `Mã phòng P101 đã tồn tại` từ API
  - `ContractsPage` form tạo hợp đồng có ô chỉ số điện, nước lúc nhận phòng; chọn phòng tự điền tiền phòng mặc định
  - `ContractsPage` bấm "Kết thúc" → gọi `POST /api/contracts/{id}/end` với ngày đã chọn
- [ ] **Step 2: Chạy** `npm test` → FAIL
- [ ] **Step 3: Cài đặt**
- [ ] **Step 4: Chạy** `npm test && npm run build && npm run lint` → PASS
- [ ] **Step 5: Commit** `feat(frontend): rooms, tenants and contracts pages`

**Tiêu chí hoàn thành:** chạy cả BE + FE, tạo được phòng → người thuê → hợp đồng hoàn toàn trên giao diện.

---

### Task 14: Giao diện đẹp, dùng tốt trên máy tính và điện thoại

> Thêm sau khi duyệt plan (người dùng yêu cầu ngày 2026-12-07). **Làm ngay sau Task 11, trước Task 12**, để Task 12–13 dùng lại cùng bộ class thay vì phải làm đẹp lại.

**Mục tiêu:** Giao diện gọn, dễ nhìn, nhất quán; dùng thoải mái trên điện thoại (màn hình 360–414px) lẫn máy tính.

**Quyết định:** CSS thuần, **không thêm dependency** (không Tailwind, không thư viện UI) — dễ đọc, hợp project học tập.

**Files:**
- Modify: `src/index.css` (viết lại thành hệ thống style), `src/App.tsx` (khung trang), `src/pages/RoomsPage.tsx`, `src/pages/TenantsPage.tsx`, `src/pages/ContractsPage.tsx` (gắn class, `data-label`), `index.html` (kiểm tra thẻ `<meta name="viewport">`)
- Test: bổ sung vào `src/pages/*.test.tsx`, `src/App.test.tsx`

**Interfaces:**
- Produces (Task 12–13 bắt buộc dùng lại, không tự đặt style riêng):
  - Biến CSS trong `:root`: màu (`--color-primary`, `--color-danger`, `--color-warning`, `--color-success`, `--color-text`, `--color-muted`, `--color-border`, `--color-bg`, `--color-surface`), khoảng cách (`--space-1..--space-6`), bo góc `--radius`
  - Khung: `.app-header` (tên app + điều hướng), `.app-main`; mục điều hướng đang chọn có `aria-current="page"`
  - Khối: `.card` (nền trắng, viền, bo góc), `.page-header` (tiêu đề + nút chính)
  - Form: `.form-grid` (1 cột trên điện thoại, nhiều cột trên máy tính), `.field` (label + input)
  - Nút: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`
  - Thông báo: `.alert-error` (cho `role="alert"`), `.alert-warning`, `.alert-success`
  - Trạng thái: `.badge`, `.badge-success`, `.badge-muted`
  - Bảng: `.table-responsive` — trên máy tính là bảng; dưới 640px mỗi dòng thành một thẻ, mỗi ô hiện nhãn cột lấy từ thuộc tính `data-label` của `<td>`

- [ ] **Step 1: Viết test**
  - `App`: nút điều hướng của trang đang mở có `aria-current="page"`, các nút khác không có
  - mỗi trang (Rooms, Tenants, Contracts): mọi `<td>` trong bảng có `data-label` trùng chữ của tiêu đề cột tương ứng
  - lỗi API vẫn hiện trong `role="alert"` (test cũ giữ nguyên, phải vẫn pass)
- [ ] **Step 2: Chạy** `npm test` → FAIL
- [ ] **Step 3: Cài đặt**
  - Điện thoại trước (mobile-first), một breakpoint chính `@media (min-width: 640px)`; điều hướng xuống dòng hoặc cuộn ngang được trên màn hình hẹp, không tràn trang
  - Ô bấm và ô nhập cao tối thiểu 44px trên điện thoại; `input` cỡ chữ ≥ 16px (tránh iOS tự phóng to)
  - Có `:focus-visible` rõ ràng; tương phản chữ/nền đạt WCAG AA
  - Số tiền căn phải trên bảng máy tính
- [ ] **Step 4: Chạy** `npm test && npm run build && npm run lint` → PASS
- [ ] **Step 5: Kiểm tra mắt** — `npm run dev`, xem ở bề rộng 375px và 1280px (DevTools → chế độ thiết bị): không có thanh cuộn ngang ở cấp trang, bảng thành thẻ trên điện thoại
- [ ] **Step 6: Commit** `style(frontend): responsive design system for all pages`

**Tiêu chí hoàn thành:** ba trang hiện có trông nhất quán và dùng được bằng một tay trên điện thoại; Task 12–13 chỉ cần dùng lại các class trên.

---

### Task 12: Màn hình nhập chỉ số điện nước

**Mục tiêu:** Màn hình dùng nhiều nhất mỗi tháng: chọn tháng, thấy chỉ số cũ từng phòng, nhập chỉ số mới, xem tiêu thụ ngay.

**Files:**
- Create: `src/api/readings.ts`, `src/pages/ReadingsPage.tsx`
- Test: `src/pages/ReadingsPage.test.tsx`

**Interfaces:**
- Consumes: `ReadingRow`, `SaveReadingResponse`, `formatPeriod`, `currentPeriod`
- Produces: `listReadings(period)`, `saveReading(roomId, period, req)`

- [ ] **Step 1: Viết test**
  - hiển thị mỗi phòng một dòng: chỉ số cũ, ô nhập mới, cột tiêu thụ = mới − cũ cập nhật khi gõ
  - chỉ số mới < cũ → báo đỏ ngay trên dòng, nút Lưu của dòng bị vô hiệu
  - lưu thành công có `warnings` → hiện cảnh báo vàng nội dung từ API
  - dòng `locked: true` → ô nhập chỉ đọc, ghi chú `Đã lập hoá đơn`
  - API trả lỗi → hiện `message` trên dòng đó, các dòng khác không ảnh hưởng
- [ ] **Step 2: Chạy** `npm test` → FAIL
- [ ] **Step 3: Cài đặt**
- [ ] **Step 4: Chạy** `npm test && npm run build && npm run lint` → PASS
- [ ] **Step 5: Commit** `feat(frontend): monthly meter readings page`

**Tiêu chí hoàn thành:** nhập chỉ số cho cả dãy phòng trong một màn hình; lỗi và cảnh báo hiện đúng dòng.

---

### Task 13: Hoá đơn và Cài đặt đơn giá

**Mục tiêu:** Lập hoá đơn, xem và in từng hoá đơn, đánh dấu đã thu, sửa đơn giá.

**Files:**
- Create: `src/api/invoices.ts`, `src/api/settings.ts`, `src/pages/InvoicesPage.tsx`, `src/pages/InvoiceDetail.tsx`, `src/pages/SettingsPage.tsx`
- Modify: `src/index.css` (khối `@media print` ẩn điều hướng và nút)
- Test: `src/pages/InvoicesPage.test.tsx`, `src/pages/SettingsPage.test.tsx`

**Interfaces:**
- Produces: `generateInvoices(period)`, `listInvoices(period)`, `getInvoice(id)`, `payInvoice(id)`, `deleteInvoice(id)`, `getBillingSettings()`, `updateBillingSettings(req)`

- [ ] **Step 1: Viết test**
  - bấm "Lập hoá đơn tháng 12/2026" → hiển thị số hoá đơn đã tạo và danh sách phòng bỏ qua kèm lý do
  - danh sách có cột tổng tiền `3.307.500 ₫`, trạng thái `Chưa thu` / `Đã thu`, dòng tổng thu cuối bảng
  - `InvoiceDetail` hiển thị chỉ số cũ/mới, từng dòng tiền và tổng; nút "In" gọi `window.print`
  - nút "Xoá" chỉ có ở hoá đơn chưa thu, hỏi xác nhận trước khi gọi API
  - `SettingsPage` thêm/xoá/sửa phí cố định rồi lưu → gửi đúng body `BillingSettingsRequest`; lỗi validate hiện message từ API
- [ ] **Step 2: Chạy** `npm test` → FAIL
- [ ] **Step 3: Cài đặt**
- [ ] **Step 4: Chạy** `npm test && npm run build && npm run lint` → PASS
- [ ] **Step 5: Kiểm thử tay toàn bộ** — chạy `./mvnw spring-boot:run` và `npm run dev`, đi hết vòng: tạo 2 phòng → 1 người thuê + hợp đồng → nhập chỉ số → lập hoá đơn (1 tạo, 1 bỏ qua) → in → thu tiền → thử sửa chỉ số (bị chặn)
- [ ] **Step 6: Commit** `feat(frontend): invoices and billing settings pages`

**Tiêu chí hoàn thành:** người dùng hoàn thành cả vòng tháng chỉ bằng giao diện; hoá đơn in ra gọn trên khổ A4/A5.
