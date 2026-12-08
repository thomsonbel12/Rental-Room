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
- Schema do Flyway quản lý: `src/main/resources/db/migration` (`V1`–`V12`, hiện tại).
  **Không sửa migration đã áp dụng** — thêm file `V<n+1>__mo_ta.sql` mới.
- `spring.jackson.deserialization.accept-float-as-int=false`: JSON `3500.5` cho field số nguyên
  bị từ chối (tiền phải là số nguyên đồng), không âm thầm cắt phần lẻ.
- `src/test/resources/application.properties` **thay thế hoàn toàn** file chính trên classpath
  của test, nên setting nào của file chính mà test cần thì phải lặp lại ở đó.
- Ngày "hôm nay" lấy từ bean `java.time.Clock` (`common/ClockConfig`) để test cố định được ngày.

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
