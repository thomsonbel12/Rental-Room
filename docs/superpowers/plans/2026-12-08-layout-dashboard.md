# Bố cục kiểu ERP + trang Tổng quan — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nội dung trải đều toàn bộ bề ngang, khoảng cách nút/hàng form gọn gàng như trang quản trị ERP, và có trang "Tổng quan" (dashboard) làm trang mặc định.

**Architecture:** Bố cục chỉ sửa ở `App.tsx` + `index.css` (thêm `.table-wrap`, quy tắc khoảng cách trong `.card`). Dashboard tính toàn bộ ở frontend từ API có sẵn (phòng, hợp đồng, chỉ số tháng, hoá đơn 6 tháng) qua các hàm thuần trong `src/lib/dashboard.ts`; biểu đồ vẽ bằng HTML/CSS, không thêm thư viện. Backend chỉ thêm một trường hợp đồng "Hết hạn dự kiến" (Flyway V8).

**Tech Stack:** React 19 + TS + Tailwind 4 + Vitest; Spring Boot 4.2 + Flyway + JUnit 5.

## Trạng thái (cập nhật 2026-12-08, để phiên sau làm tiếp)

- Nhánh `fe-innovation`, HEAD `ba44345` (chữ hoa mã phòng/tên người — đã xong, BE 128/128, FE 87/87).
- **Task 1: xong** (commit ngay sau `ba44345`, FE 90/90). Ruling: quy tắc `td.actions > * + *` đã có sẵn từ trước — nút dính trong ảnh là `.form-actions` ở Cài đặt (sửa bằng gap-3 + mt-5).
- **Task 2: xong** (FE 92/92, BE 130/130). Ruling: `CreateContractRequest` có thêm constructor 7 tham số (expectedEndDate = null) vì field là tuỳ chọn; còn constructor entity `Contract` thì sửa các chỗ gọi trong test (thêm `null`).
- **Task 3: xong** (`src/lib/dashboard.ts`, 11 test).
- **Task 4: xong** (trang Tổng quan + `RevenueChart`, 7 test; FE 110/110). Màu biểu đồ qua validator dataviz: sáng `#0f8a62`/`#e8a33d` (CVD ΔE 15.7, tương phản cam 2.03 → có chú giải + bảng số liệu), tối `#1f9068`/`#c98a2a` (ALL PASS). Ruling: test số tiền so `textContent` vì `getByText` không khớp NBSP của `formatVnd` (giống test trang Phòng).
- **Task 5: xong** (Tổng quan là trang mặc định; FE 112/112). Tiếp theo: review toàn nhánh (subagent), rồi Phần B.
- **Review cuối (Opus): 0 Critical.** Đã sửa (RED→GREEN, FE 114/114): (1) ô số phòng đếm theo dòng chỉ số của tháng đang xem, khớp Sơ đồ phòng — test `counts rooms with a reading row of the month…`; (2) chú thích biểu đồ neo trái/phải, không tràn ngang ở 375px — `anchors tooltips to the inner side`; (3) nâng Minor→Important: cột tháng hiện tại bị vẽ thấp do nhãn tổng chiếm chỗ → cột cao theo tổng, nhãn đặt tuyệt đối — `gives months with equal totals the same column height`. Kèm `role="img"` cho cột.
- Minor để sau: lỗi cũ không xoá khi đổi tháng; trang Tổng quan rỗng chưa chỉ đường tới trang Phòng/hoá đơn; phòng đổi người giữa tháng hiện "Trống"; "Nợ các tháng trước" chỉ 5 tháng; ô Hết hạn dự kiến cho chọn đúng ngày bắt đầu (backend từ chối); ô ngày trống hiện rỗng thay vì "—"; V7 sửa cả tên trong hoá đơn cũ (cố ý).
- Phần B đã có quyết định (cuối file). Người dùng đã duyệt, cách chạy: Native. (Câu hỏi cũ:
  (1) plan đã đúng ý chưa, thêm/bớt khối nào ở Tổng quan, (2) cách chạy — đề xuất **Native**
  (superpowers:executing-plans, tự làm từng task + 1 subagent review cuối, model mạnh nhất).)
- Ledger khi chạy: `.superpowers/sdd/2026-12-08-layout-dashboard/progress.md`.
- Skill dataviz (validator màu): `C:/Users/lam.nsh/AppData/Local/Temp/claude/bundled-skills/2.1.337/d898023bbb6a2e9d31bf28d3ec288757/dataviz/scripts/validate_palette.js`
  (thư mục tạm, có thể mất — khi đó gọi lại skill `dataviz`).
- Máy không có Python: sửa file bằng Edit/sed, không dùng script python.
- Việc còn treo từ trước (không thuộc plan này): quyết định merge/PR nhánh `fe-innovation`, có commit
  `.claude/hooks/` + `.claude/settings.json` không, các bài học còn lại (MCP → plugins → headless → đóng gói plugin).

**Spec:** Quyết định của người dùng trong hội thoại ngày 2026-12-08 (không có file spec riêng):
- Nội dung **full width** cạnh sidebar, padding đều hai bên.
- Dashboard gồm: số phòng (tổng/đang thuê/trống, tỷ lệ lấp đầy), tiền tháng (đã lập/đã thu/còn phải thu),
  việc cần làm (chưa nhập chỉ số, chưa lập hoá đơn, chưa thu — bấm mở Chi tiết phòng), hợp đồng sắp hết hạn,
  "còn gì thì tìm hiểu xem khách sạn có những gì".
- Dashboard là **trang mặc định**, mục "Tổng quan" trên cùng menu.
- Tháng mặc định = **tháng trước**, đổi được.
- Thêm trường **"Hết hạn dự kiến"** (tuỳ chọn) cho hợp đồng; dashboard liệt kê hợp đồng hết hạn trong 30 ngày hoặc đã quá hạn.

Phần "như khách sạn" (đề xuất của plan, người dùng duyệt plan là duyệt luôn), lấy từ dashboard PMS khách sạn:
- **Sơ đồ phòng** (room rack): mỗi phòng một ô, trạng thái Trống / Đã thu / Chưa thu / Chưa lập hoá đơn.
- **Doanh thu 6 tháng**: cột chồng Đã thu + Còn nợ theo tháng.
- **Nợ các tháng trước** (công nợ tồn): hoá đơn chưa thu của 5 tháng trước tháng đang xem.
- **Chuyển vào / chuyển đi trong tháng** (tương tự arrivals/departures).
- **Tiền phòng đang bỏ trống** mỗi tháng (tương tự doanh thu mất do phòng trống).

## Global Constraints

- Chữ hiển thị tiếng Việt, tên code tiếng Anh; tiền VND số nguyên, hiển thị bằng `formatVnd`.
- Không thêm dependency mới (biểu đồ tự vẽ bằng HTML/CSS).
- Không mã màu cứng trong JSX: màu mới là biến CSS trong `:root` + `[data-theme='dark']`, map qua `@theme inline`.
- Mỗi `<td>` có `data-label` trùng tiêu đề cột; icon lucide `aria-hidden="true"`; trạng thái không chỉ bằng màu (luôn kèm chữ).
- Không sửa migration đã áp dụng; thêm `V8__contract_expected_end_date.sql`.
- Đổi DTO backend thì cập nhật `src/api/types.ts` trong cùng commit.
- Trước khi báo xong: `npm test`, `npm run build`, `npm run lint` (frontend) và `./mvnw test` (backend) đều pass.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; không stage `.claude/`, `.superpowers/`.

## Review Focus

1. Dữ liệu rỗng (0 phòng, 0 hoá đơn, tháng chưa có chỉ số): dashboard hiện số 0 và chữ hướng dẫn, không `NaN%`, không chia cho 0 ở tỷ lệ lấp đầy, % đã thu và chiều cao cột biểu đồ.
2. Đổi tháng liên tiếp nhanh: kết quả tải của tháng cũ về muộn không được ghi đè tháng mới.
3. Phòng có hợp đồng bắt đầu **sau** tháng đang xem / hợp đồng đã kết thúc: sơ đồ phòng và "chưa lập hoá đơn" không được tính sai (dựa vào dòng chỉ số của tháng, không dựa vào hợp đồng hiện tại).
4. Giao diện tối + màn 375px: ô số liệu, sơ đồ phòng, biểu đồ không tràn ngang; bảng trong `.table-wrap` cuộn ngang được.
5. "Quay lại" từ Chi tiết phòng mở từ dashboard: về lại dashboard đúng tháng đang xem, dữ liệu tải mới.

---

### Task 1: Bố cục full width, khoảng cách kiểu ERP, trạng thái rỗng

**Files:**
- Modify: `frontend/src/App.tsx` (thẻ `<main>`), `frontend/src/index.css`
- Modify (bọc bảng trong `<div className="table-wrap">`): `RoomsPage.tsx`, `TenantsPage.tsx`, `ContractsPage.tsx`, `ReadingsPage.tsx`, `InvoicesPage.tsx`, `InvoiceDetail.tsx`, `RoomDetailPage.tsx`
- Modify: `frontend/src/pages/SettingsPage.tsx` (bọc các hàng phí trong `<div className="fee-list">`)
- Test: `RoomsPage.test.tsx`, `TenantsPage.test.tsx`, `ContractsPage.test.tsx`
- Docs: `frontend/CLAUDE.md` (mục Giao diện + danh sách class)

**Interfaces:**
- Produces: class `.table-wrap` (khung bảng: viền, bo góc, nền kính, cuộn ngang từ 640px), `.fee-list`, `.empty-state`; mọi trang sau dùng lại.

- [ ] **Step 1: Viết test trạng thái rỗng** — mỗi trang với API trả `[]`:
  - `RoomsPage`: `it('shows an empty state when there are no rooms')` → `findByText('Chưa có phòng nào. Thêm phòng đầu tiên ở khung phía trên.')` và `queryByRole('table')` là `null`.
  - `TenantsPage`: chữ `'Chưa có người thuê nào. Thêm người thuê ở khung phía trên.'`.
  - `ContractsPage`: chữ `'Chưa có hợp đồng nào.'`.
- [ ] **Step 2: Chạy** `npx vitest run src/pages/RoomsPage.test.tsx src/pages/TenantsPage.test.tsx src/pages/ContractsPage.test.tsx` — Expected: 3 test mới FAIL (không tìm thấy chữ).
- [ ] **Step 3: Cài đặt**
  - Ba trang: danh sách rỗng → `<p className="empty-state">…</p>` thay cho bảng.
  - `App.tsx`: `<main className="p-4 sm:p-6 lg:px-8 lg:py-6">` (bỏ `mx-auto max-w-280 lg:mx-0`).
  - `index.css` `@layer components`:
    - `.page-header` → `mb-6`; `.form-actions` → `gap-3`.
    - `.card > h2` → `mt-6 first:mt-0`; `.card > .form-actions` → `mt-5`.
    - `.fee-list` → `flex flex-col gap-3`.
    - `.empty-state` → giống `.card` nhưng chữ `text-ink-muted`, căn giữa, `py-10`.
    - `.table-wrap` → `mb-4`; từ 640px (khối unlayered) `.table-wrap` nhận viền/bo/nền/`overflow-x:auto` mà `.table-responsive` đang có, còn `.table-responsive` thành `display:table; width:100%` không viền.
    - Ô thao tác từ 640px: `.table-responsive td.actions > * + * { margin-left: .5rem }` (JSX không có khoảng trắng giữa các nút nên hiện đang dính nhau).
    - In: `.table-wrap` không viền, không cuộn.
  - Bọc mọi `<table className="table-responsive">` trong `<div className="table-wrap">`.
  - `SettingsPage`: bọc `fees.map(...)` trong `<div className="fee-list">`.
- [ ] **Step 4: Chạy** `npm test && npm run build && npm run lint` — Expected: tất cả PASS. Rồi `grep -F ".table-wrap" dist/assets/*.css` có kết quả.
- [ ] **Step 5: Cập nhật `frontend/CLAUDE.md`** (bảng bọc `.table-wrap`, `.empty-state`, nội dung full width) rồi commit `feat(frontend): full-width layout, ERP spacing and empty states`.

### Task 2: Hợp đồng có "Hết hạn dự kiến"

**Files:**
- Create: `backend/src/main/resources/db/migration/V8__contract_expected_end_date.sql` — `ALTER TABLE contract ADD COLUMN expected_end_date DATE;`
- Modify: `contract/Contract.java` (field + getter, tham số constructor cuối), `dto/CreateContractRequest.java` (thêm `LocalDate expectedEndDate` **cuối**, nullable), `dto/ContractResponse.java` (thêm `LocalDate expectedEndDate` **cuối**), `ContractService.java` (`create`, `toResponse`)
- Modify tests gọi constructor: `ContractServiceTest`, `ContractControllerTest`, `InvoiceGenerationCommitTest`, `InvoiceLifecycleTest`, `InvoiceServiceTest` (thêm `null`)
- Modify FE: `src/api/types.ts` (`ContractResponse.expectedEndDate: string | null`, `CreateContractRequest.expectedEndDate: string | null`), `src/pages/ContractsPage.tsx` (ô `<input type="date">` nhãn **"Hết hạn dự kiến"**, không bắt buộc; cột bảng cùng tên, hiện `formatDate` hoặc `—`)
- Docs: `backend/CLAUDE.md` (`V1`–`V8`)

**Interfaces:**
- Produces: `ContractResponse.expectedEndDate: string | null` ('YYYY-MM-DD') — Task 3 dùng.

- [ ] **Step 1: Test backend** trong `ContractServiceTest`:
  - `storesExpectedEndDate()` — tạo với `expectedEndDate = 2027-11-30`, `response.expectedEndDate()` = `2027-11-30`.
  - `rejectsExpectedEndDateNotAfterStartDate()` — start `2026-12-01`, expected `2026-12-01` → `BusinessException` status `BAD_REQUEST`, message `"Ngày hết hạn dự kiến phải sau ngày bắt đầu"`, `save` không được gọi.
- [ ] **Step 2: Chạy** `./mvnw test -Dtest=ContractServiceTest` — Expected: lỗi biên dịch/FAIL vì chưa có field.
- [ ] **Step 3: Cài đặt** migration, entity, DTO, service (kiểm tra trước `save`), sửa các lời gọi constructor trong test.
- [ ] **Step 4: Chạy** `./mvnw test` — Expected: toàn bộ PASS.
- [ ] **Step 5: Test FE** trong `ContractsPage.test.tsx`: `it('sends expectedEndDate null when left empty and the date when filled')` — kiểm tra `sentBody(..., 'POST', '/api/contracts')` có `expectedEndDate: null` lần 1, `'2027-11-30'` lần 2 (hoặc hai test riêng). Chạy → FAIL; cài đặt → PASS; `npm test && npm run build && npm run lint` PASS.
- [ ] **Step 6: Commit** `feat(contract): optional expected end date`.

### Task 3: Hàm tính số liệu dashboard

**Files:**
- Create: `frontend/src/lib/dashboard.ts`, `frontend/src/lib/dashboard.test.ts`

**Interfaces:**
- Consumes: `RoomResponse`, `ContractResponse` (có `expectedEndDate`), `ReadingRow`, `InvoiceSummary`, `Period` từ `src/api/types.ts`.
- Produces (tất cả hàm thuần, không gọi API):
  - `recentPeriods(period: Period, count: number): Period[]` — cũ → mới, kết thúc bằng `period`.
  - `summarizeRooms(rooms: RoomResponse[], contracts: ContractResponse[]): { total: number; occupied: number; vacant: number; occupancyPercent: number; vacantRent: number }` — "đang thuê" = có hợp đồng `ACTIVE`; `occupancyPercent` làm tròn số nguyên, 0 khi không có phòng.
  - `summarizeMoney(invoices: InvoiceSummary[]): { billed: number; collected: number; outstanding: number; collectedPercent: number }` — 0% khi `billed = 0`.
  - `buildTodo(readings: ReadingRow[], invoices: InvoiceSummary[]): { missingReadings: ReadingRow[]; notInvoiced: ReadingRow[]; unpaid: InvoiceSummary[] }` — `missingReadings`: dòng có `electricity` hoặc `water` null và chưa có hoá đơn; `notInvoiced`: đủ hai chỉ số, chưa có hoá đơn cùng `roomId`; `unpaid`: `status === 'UNPAID'`.
  - `roomBoard(rooms: RoomResponse[], readings: ReadingRow[], invoices: InvoiceSummary[]): { room: RoomResponse; state: RoomState }[]` với `type RoomState = 'vacant' | 'notInvoiced' | 'unpaid' | 'paid'` — có hoá đơn → `paid`/`unpaid`; không hoá đơn nhưng có dòng chỉ số của tháng → `notInvoiced`; còn lại `vacant`. Sắp theo `code`.
  - `revenueByMonth(periods: Period[], invoicesByPeriod: Record<Period, InvoiceSummary[]>): { period: Period; collected: number; outstanding: number }[]`.
  - `olderUnpaid(periods: Period[], invoicesByPeriod: Record<Period, InvoiceSummary[]>, current: Period): InvoiceSummary[]` — hoá đơn UNPAID của các tháng trước `current`, cũ nhất trước.
  - `expiringContracts(contracts: ContractResponse[], today: string, days: number): { contract: ContractResponse; daysLeft: number }[]` — `ACTIVE`, có `expectedEndDate`, `daysLeft ≤ days` (âm = đã quá hạn), sắp tăng dần.
  - `movesInPeriod(contracts: ContractResponse[], period: Period): { movedIn: ContractResponse[]; movedOut: ContractResponse[] }` — `startDate` trong tháng; `endDate` (đã kết thúc) trong tháng.

- [ ] **Step 1: Viết test** — mỗi hàm ít nhất một ca chính và một ca biên, ví dụ:
  - `recentPeriods('2026-02', 3)` → `['2025-12','2026-01','2026-02']`.
  - `summarizeRooms([], [])` → `{ total: 0, occupied: 0, vacant: 0, occupancyPercent: 0, vacantRent: 0 }`; 3 phòng (rent 2_000_000, 2_500_000, 3_000_000), 2 hợp đồng ACTIVE + 1 ENDED → `occupied 2, vacant 1, occupancyPercent 67, vacantRent` = tiền phòng của phòng trống.
  - `summarizeMoney` với hoá đơn 3_000_000 PAID + 1_500_000 UNPAID → `{ billed: 4_500_000, collected: 3_000_000, outstanding: 1_500_000, collectedPercent: 67 }`; rỗng → tất cả 0.
  - `buildTodo`: phòng A chưa chỉ số, B đủ chỉ số chưa hoá đơn, C có hoá đơn UNPAID → mỗi danh sách đúng một phần tử.
  - `roomBoard`: phòng không có dòng chỉ số → `vacant` (kể cả khi có hợp đồng bắt đầu sau tháng đó).
  - `expiringContracts(..., '2026-12-08', 30)`: hết hạn `2026-12-20` → `daysLeft 12`; `2026-12-01` → `-7`; `2027-02-01` bị loại; hợp đồng ENDED hoặc `expectedEndDate` null bị loại.
  - `movesInPeriod`, `revenueByMonth` (tháng không có hoá đơn → 0/0), `olderUnpaid`.
- [ ] **Step 2: Chạy** `npx vitest run src/lib/dashboard.test.ts` — Expected: FAIL (module chưa có).
- [ ] **Step 3: Cài đặt** `src/lib/dashboard.ts`.
- [ ] **Step 4: Chạy lại** — Expected: PASS; `npm run build && npm run lint` PASS.
- [ ] **Step 5: Commit** `feat(frontend): dashboard metrics helpers`.

### Task 4: Trang Tổng quan + biểu đồ doanh thu

**Files:**
- Create: `frontend/src/pages/DashboardPage.tsx`, `frontend/src/pages/DashboardPage.test.tsx`, `frontend/src/components/RevenueChart.tsx`
- Modify: `frontend/src/index.css` (token biểu đồ + class `.stat-grid`, `.stat`, `.meter`, `.room-board`, `.room-tile` theo trạng thái)

**Interfaces:**
- Consumes: mọi hàm ở Task 3; `listRooms`, `listContracts`, `listReadings`, `listInvoices`; `RoomLink`, `OpenRoom`; `previousPeriod`, `formatPeriod`, `formatVnd`, `formatDate`.
- Produces: `DashboardPage({ initialPeriod?: Period; onOpenRoom?: OpenRoom })` (default export) — Task 5 dùng.

Bố cục (từ trên xuống, mỗi khối là `.card` có `<h2>`):
1. `.page-header`: `<h1>Tổng quan</h1>` + ô `<input type="month">` nhãn "Tháng" (giống trang Chỉ số).
2. `.stat-grid` (1 cột → 2 cột ≥640 → 4 cột ≥1280), 4 ô: **Phòng đang thuê** (`8/10` + thanh `.meter` tỷ lệ + dòng "Phòng trống: N · mất X/tháng"), **Đã lập hoá đơn**, **Đã thu** (+ "x% số tiền đã lập"), **Còn phải thu**.
3. Lưới 2 cột từ `xl` (1280px): trái **Việc cần làm** (3 nhóm có tiêu đề + số đếm; mỗi phòng là `RoomLink` gọi `onOpenRoom(roomId, period)`; nhóm rỗng hiện "Không có"), phải **Sơ đồ phòng** (`.room-board` lưới `repeat(auto-fill,minmax(7rem,1fr))`, mỗi ô là `<button>` mở phòng, hiện mã phòng + chữ trạng thái "Trống" / "Chưa lập HĐ" / "Chưa thu" / "Đã thu" + icon).
4. **Doanh thu 6 tháng** (`RevenueChart`): cột chồng Đã thu (dưới) + Còn nợ (trên), cột ≤ 24px, bo 4px đầu trên, khe 2px giữa hai đoạn, lưới mảnh; chú giải hai mục; nhãn tổng trên đỉnh cột tháng đang xem; mỗi đoạn có `title`/tooltip khi hover + focus (`tabIndex=0`, `aria-label` "Tháng 11/2026: đã thu 12.000.000 ₫"); kèm `<details><summary>Xem bảng số liệu</summary>` chứa bảng `.table-responsive` (Tháng / Đã thu / Còn nợ).
5. Lưới 2 cột từ `xl`: **Hợp đồng sắp hết hạn** (bảng: Phòng / Người thuê / Hết hạn dự kiến / Còn lại — "Quá hạn N ngày" dùng `.badge` cảnh báo), **Chuyển vào / chuyển đi** trong tháng, **Nợ các tháng trước** (bảng Phòng / Tháng / Số tiền).

Dữ liệu: một `useEffect` theo `period` tải `listRooms()`, `listContracts()`, `listReadings(period)`, và `listInvoices(p)` cho `recentPeriods(period, 6)` bằng `Promise.all`; bỏ kết quả nếu `period` đã đổi (cờ `cancelled` trong cleanup). Lỗi → `.alert-error` với `message`. "Hôm nay" cho hợp đồng = ngày máy (`new Date()` → 'YYYY-MM-DD').

Màu: thêm `--chart-paid`, `--chart-outstanding`, `--tile-*` cho sáng & tối; **chạy** `node <dataviz>/scripts/validate_palette.js "<paid>,<outstanding>" --mode light` và `--mode dark`, sửa tới khi PASS, ghi kết quả vào ledger. Chữ luôn dùng token chữ (`text-ink`, `text-ink-muted`), không dùng màu series.

- [ ] **Step 1: Viết test** `DashboardPage.test.tsx` (mock API bằng `mockApi`, tháng truyền `initialPeriod="2026-11"`):
  - `shows room and money figures for the month` — 3 phòng, 2 hợp đồng ACTIVE, hoá đơn 3_000_000 PAID + 1_500_000 UNPAID → thấy `2/3`, `formatVnd(4_500_000)`, `formatVnd(3_000_000)`, `formatVnd(1_500_000)`, `67%`.
  - `lists rooms to do and opens a room with the month` — bấm mã phòng trong nhóm "Chưa nhập chỉ số" → `onOpenRoom` được gọi với `(roomId, '2026-11')`.
  - `shows the room board states as text` — thấy chữ "Trống", "Chưa thu", "Đã thu" trong vùng `getByRole('region', { name: 'Sơ đồ phòng' })`.
  - `shows the revenue table for six months` — mở "Xem bảng số liệu", bảng có 6 dòng tháng 06/2026 → 11/2026.
  - `lists contracts ending within 30 days` — hợp đồng có `expectedEndDate` gần (dùng `vi.useFakeTimers({ now: new Date('2026-12-08') })` hoặc tính ngày theo `new Date()`), thấy mã phòng và "Còn N ngày".
  - `shows zeros and no NaN when there is no data` — mọi API trả `[]` → thấy `0/0`, `0%`, không có chữ `NaN`.
  - `reloads when the month changes` — đổi ô Tháng sang `2026-10` → có request `GET /api/readings?period=2026-10` (đúng dạng URL mà `listReadings` đang gọi).
- [ ] **Step 2: Chạy** `npx vitest run src/pages/DashboardPage.test.tsx` — Expected: FAIL (chưa có trang).
- [ ] **Step 3: Cài đặt** `RevenueChart.tsx`, `DashboardPage.tsx`, CSS + token; chạy validator màu.
- [ ] **Step 4: Chạy** `npm test && npm run build && npm run lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(frontend): dashboard page with room board and revenue chart`.

### Task 5: Đưa Tổng quan vào menu, làm trang mặc định

**Files:**
- Modify: `frontend/src/navigation.ts` (`PageKey` thêm `'dashboard'`; nhóm đầu tiên `{ label: 'Tổng quan', items: [{ key: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard }] }`), `frontend/src/App.tsx` (`useState<PageKey>('dashboard')`; render `<DashboardPage initialPeriod={callerPeriod} onOpenRoom={openRoom} />`; Sidebar `current` khi đang xem phòng giữ nguyên `'rooms'`), `frontend/src/App.test.tsx`
- Docs: `frontend/CLAUDE.md` mục mới "Trang Tổng quan" (dữ liệu tính ở `src/lib/dashboard.ts`, tải 6 tháng hoá đơn, trạng thái sơ đồ phòng dựa vào dòng chỉ số của tháng)

**Interfaces:**
- Consumes: `DashboardPage` từ Task 4.

- [ ] **Step 1: Test** trong `App.test.tsx` (thêm mock API cho dashboard vào helper sẵn có):
  - `opens on the dashboard` — `findByRole('heading', { level: 1, name: 'Tổng quan' })`, nút "Tổng quan" có `aria-current="page"`.
  - `goes back to the dashboard with the same month after opening a room` — đổi tháng `2026-10`, bấm phòng, "Quay lại" → heading "Tổng quan" và ô Tháng = `2026-10`.
  - Sửa `renders all six navigation buttons` thành bảy nút; các test giả định trang đầu là "Phòng" bấm "Phòng" trước.
- [ ] **Step 2: Chạy** `npx vitest run src/App.test.tsx` — Expected: test mới FAIL.
- [ ] **Step 3: Cài đặt** navigation + App; `DashboardPage` nhận `onOpenRoom` gọi với tháng đang xem để `callerPeriod` giữ đúng tháng.
- [ ] **Step 4: Chạy** `npm test && npm run build && npm run lint` và `cd ../backend && ./mvnw test` — Expected: tất cả PASS.
- [ ] **Step 5: Commit** `feat(frontend): dashboard as the home page`.

### Sau Task 5

Review toàn nhánh bằng subagent (model mạnh nhất) theo Review Focus; sửa Critical/Important một lượt (TDD); báo cáo ngắn + danh sách việc cần người dùng tự xem (1920px, 375px, giao diện tối).

---

## Phần B — Yêu cầu bổ sung (2026-12-08), CHƯA lên task chi tiết

Người dùng yêu cầu thêm sau Task 1. Mỗi mục cần người dùng trả lời các câu **Hỏi** trước khi viết task
(bước, test, interface) theo writing-plans. Thứ tự đề xuất: B1 → B2 → B5 → B4 → B3 → B6, xen sau Task 2
(vì B3/B4/B6 cũng đổi hợp đồng/hoá đơn ở backend). Có thể tách thành plan riêng nếu quá dài.

### B1. Bảng dữ liệu bằng thư viện, sửa trực tiếp trên bảng
- Bấm "Sửa" → các ô của dòng đó thành ô nhập ngay trong bảng (Lưu / Huỷ trên dòng), bỏ kiểu đổ dữ liệu lên form phía trên.
  Áp dụng cho Phòng, Người thuê (Hợp đồng chỉ có thao tác kết thúc nên giữ nguyên).
- **Hỏi — thư viện nào** (CLAUDE.md: hỏi trước khi thêm dependency):
  - *TanStack Table* (đề xuất): headless, nhẹ, giữ nguyên markup/CSS hiện có (kể cả dạng thẻ trên điện thoại);
    sửa trên dòng tự viết (đơn giản). Có sẵn sắp xếp, lọc, phân trang.
  - *AG Grid Community*: sửa ô, sắp xếp, lọc có sẵn; nặng (~1 MB), giao diện riêng phải chỉnh theme kính mờ,
    không có dạng thẻ trên điện thoại.
- Test giữ nguyên quy ước `data-label` nếu dùng TanStack.

### B2. Tình trạng phòng hiện tại
- Cột "Tình trạng" ở trang Phòng (và trong Chi tiết phòng): **Đang thuê** / **Trống** / **Còn nợ** (có hoá đơn chưa thu)
  / (tuỳ chọn) **Đã cọc giữ chỗ**.
- Backend tính sẵn: `RoomResponse.status` (enum) từ hợp đồng ACTIVE + hoá đơn UNPAID; dùng lại cho Sơ đồ phòng ở Task 4.
- **Hỏi:** có thêm trạng thái "Đã cọc giữ chỗ" không (cần lưu khoản cọc giữ chỗ khi chưa ký hợp đồng — trang tham khảo có)?

### B3. Nội thất / tài sản của phòng
- Danh mục nội thất dùng chung ở Cài đặt (Máy lạnh, Máy nước nóng, Tủ lạnh, Giường, Tủ quần áo…): thêm/sửa/xoá.
- Mỗi phòng gắn nội thất: số lượng, tình trạng (Tốt / Hỏng / Đang sửa), ghi chú. Hiện ở Chi tiết phòng + cột tóm tắt ở trang Phòng.
- Backend: bảng `amenity` (danh mục) + `room_amenity(room_id, amenity_id, quantity, condition, note)`, migration mới.
- **Hỏi:** nội thất có kèm tiền thuê thêm không (vd máy lạnh +200.000/tháng)? Nếu có thì đi qua B4.

### B4. Tiền dịch vụ riêng từng phòng
- Ngoài phí chung (Cài đặt), mỗi phòng có thể có phí riêng (vd máy lạnh, chỗ để xe): `room_fee(room_id, name, amount)`.
- Hoá đơn thêm dòng phí riêng (kiểu dòng mới `ROOM_FEE` hoặc dùng `FIXED_FEE`); `BillingCalculator` và
  `src/lib/estimate.ts` phải cùng công thức; snapshot vào hoá đơn như phí chung.
- **Hỏi:** phí riêng **cộng thêm** vào phí chung, hay **thay thế** phí chung cùng tên cho phòng đó?
- (Từ trang tham khảo) dịch vụ có **đơn vị tính**: theo phòng / theo người / theo số (vd rác theo người, internet theo phòng). **Hỏi:** có cần tính theo người không (cần B6)?

### B5. Ô nhập tiền tự thêm dấu phân cách nghìn
- Component `MoneyInput`: hiển thị `2,500,000` khi gõ, giá trị gửi API vẫn là số nguyên; dùng cho mọi ô tiền
  (Phòng, Hợp đồng, Cài đặt, phí riêng). Giữ con trỏ đúng vị trí khi chèn dấu; `inputMode="numeric"`.
- **Hỏi:** dùng dấu **phẩy** như yêu cầu (`2,500,000`) hay dấu **chấm** cho khớp chỗ hiển thị tiền hiện tại
  (`formatVnd` theo vi-VN ra `2.500.000 ₫`)?

### B6. Người ở cùng trong hợp đồng
- Form tạo hợp đồng: chọn nhiều "Người ở cùng" từ danh sách người thuê (trừ người đứng tên).
  Backend: bảng `contract_occupant(contract_id, tenant_id)`; `CreateContractRequest.occupantIds: Long[]`,
  `ContractResponse.occupants: {id, fullName}[]`. Hiện ở bảng Hợp đồng và Chi tiết phòng.
- **Hỏi:** một người có được ở cùng trong hai hợp đồng đang hiệu lực không (đề xuất: không, báo lỗi 409)?
  Có cần thêm/bớt người ở cùng sau khi hợp đồng đã tạo không?

### B7. Gợi ý thêm từ quanlytro.me (người dùng chọn mục nào làm)
- **Tạm trú & quê quán** của người thuê (đã đăng ký tạm trú chưa, ngày hết hạn tạm trú).
- **Quản lý xe**: biển số xe theo người thuê / phòng.
- **Cọc giữ chỗ** cho phòng trống (liên quan B2).
- **Nhắc thu tiền & chia sẻ hoá đơn**: xuất hoá đơn thành ảnh/PDF để gửi Zalo (hiện chỉ có in).
- **Thu chi**: ghi khoản chi (sửa chữa, điện nước tổng, internet) → báo cáo lãi/lỗ theo tháng trên Tổng quan.
- **Nhiều dãy trọ / nhà**: mỗi phòng thuộc một nhà; lọc theo nhà (thay đổi lớn, cân nhắc sau cùng).
- Trang không nhắc: hợp đồng, nội thất, thanh toán online — app này đã/ sẽ có hợp đồng, B3 là nội thất.

### Quyết định cho Phần B (người dùng: "tự quyết hết đi", 2026-12-08)

Mỗi dòng: quyết định — lý do — giá phải trả nếu sai.
- B1: **TanStack Table** (`@tanstack/react-table`), sửa trên dòng cho Phòng + Người thuê — giữ dạng thẻ trên điện thoại và CSS hiện có, nhẹ — nếu muốn lọc/sửa ô kiểu Excel thì sau đổi sang AG Grid phải viết lại các bảng.
- B2: **không** thêm "Đã cọc giữ chỗ"; `RoomResponse` thêm `occupied: boolean` + `hasDebt: boolean` (nợ = có hoá đơn UNPAID bất kỳ), hiển thị "Đang thuê"/"Trống" + nhãn "Còn nợ" — YAGNI, cọc giữ chỗ cần dữ liệu mới — thêm sau là một migration + một trạng thái.
- B3: nội thất **không** kèm tiền; muốn thu tiền thì thêm phí riêng (B4) — tách bạch tài sản và tiền — người dùng phải nhập hai chỗ.
- B4: phí riêng **cộng thêm** vào phí chung; **không** tính theo đầu người — đơn giản, đủ cho ví dụ máy lạnh/chỗ xe — phí theo người cần làm sau cùng B6.
- B5: dấu **chấm** (`2.500.000`) — khớp `formatVnd` vi-VN đang hiển thị khắp app, tránh hai kiểu số — đổi sang phẩy chỉ là một hằng số trong `MoneyInput`.
- B6: một người **không** được ở cùng trong hai hợp đồng ACTIVE (409); người ở cùng chọn lúc tạo, chưa sửa sau — tránh trùng chỗ ở — sửa người ở cùng sau khi tạo để lần sau.
- B7: làm **tạm trú + quê quán + biển số xe** (thêm field người thuê) và **thu chi** (khoản chi + lãi/lỗ trên Tổng quan); để sau: cọc giữ chỗ, xuất ảnh/PDF (đã có In → PDF của trình duyệt), nhiều dãy trọ.
- Thứ tự: Task 2 → 3 → 4 → 5, rồi B5 → B1 → B2 → B4 → B3 → B6 → B7. Mỗi mục B được viết task chi tiết (test trước) ngay trước khi làm.

### Tiến độ Phần B
- **B1: xong** — `DataTable` (TanStack Table 9) cho Phòng + Người thuê: bấm tiêu đề để sắp xếp (lần đầu tăng dần, tên theo `localeCompare('vi')`), Sửa → ô nhập trên dòng, Lưu/Huỷ, Enter/Escape; form trên chỉ còn Thêm. 6 test mới, FE 125/125. Ruling: trạng thái sửa qua context vì ô bị TanStack ghi nhớ (closure cũ làm mất chữ gõ).
- **B5: xong** — `MoneyInput` (5 test, có kiểm tra đột biến cho vị trí con trỏ) dùng cho Tiền phòng (Phòng, Hợp đồng), Tiền cọc, Đơn giá điện/nước, Số tiền phí. Ruling: test cũ "số thập phân/âm" viết lại thành "chỉ nhận chữ số, ô trống thì khoá Lưu" vì không còn gõ được số âm/thập phân.
- **B2: xong** — `RoomResponse` thêm `occupied` (có hợp đồng ACTIVE) và `hasDebt` (có hoá đơn UNPAID). Trang Phòng có cột "Tình trạng" (Đang thuê / Trống + Còn nợ); Chi tiết phòng thêm nhãn "Còn nợ" cạnh tiêu đề. BE 131/131, FE 128/128. Ruling: không có trạng thái "đặt cọc giữ chỗ" (đã quyết ở trên); Tổng quan vẫn tính theo dòng chỉ số của tháng, cột Tình trạng là trạng thái **hiện tại**.
- **B4: xong** — bảng `room_fee` (V9, xoá phòng thì xoá phí), `GET|PUT /api/rooms/{id}/fees`, hoá đơn cộng phí riêng sau phí chung (dòng `FIXED_FEE`, snapshot), tạm tính cùng công thức; thẻ "Phí riêng của phòng" ở Chi tiết phòng. BE 142/142, FE 131/131. Ruling: dùng lại `FIXED_FEE` thay vì thêm `ROOM_FEE` — không đổi enum/hoá đơn cũ; hoá đơn không phân biệt phí chung/riêng (nếu cần thì thêm loại dòng sau). Ruling: tách `FeeListEditor` + `lib/fees.ts` dùng chung với Cài đặt (test Cài đặt giữ nguyên, vẫn xanh).
- **B3: xong** — `amenity` + `room_amenity` (V10, 5 món mẫu), `/api/amenities` (thêm/sửa tên/xoá; trùng tên hoặc đang có trong phòng → 409) và `GET|PUT /api/rooms/{id}/amenities` (trùng món → 400). Cài đặt có thẻ "Danh mục nội thất", Chi tiết phòng có thẻ "Nội thất" (món, số lượng 1–99, Tốt/Hỏng/Đang sửa, ghi chú). BE 165/165, FE 137/137. Ruling: bỏ cột tóm tắt ở trang Phòng (xem Task B3). Ruling: dòng nội thất mới tự chọn món chưa có, ô chọn ẩn món đã có ở dòng khác — tránh lỗi 400 trùng món ngay từ giao diện.
- **B6: xong** — `contract_occupant` (V11), `CreateContractRequest.occupantIds` (tối đa 10), `ContractResponse.occupants` (sắp theo tên). Lỗi: chọn người đứng tên / chọn trùng → 400, người ở cùng đang ở hợp đồng ACTIVE khác (đứng tên hoặc ở cùng) → 409 "X đang ở phòng P… (hợp đồng còn hiệu lực)". Form Hợp đồng có nhóm ô đánh dấu "Người ở cùng" + cột trong bảng; Chi tiết phòng hiện người ở cùng. BE 175/175, FE 141/141. Ruling: người **đứng tên** vẫn được thuê nhiều phòng như trước (quy tắc 409 chỉ áp cho người ở cùng) — không phá dữ liệu/luồng cũ; nếu sai thì thêm kiểm tra cho người đứng tên. Ruling: khi lọc "Đã kết thúc", form không biết ai đang ở nên không lọc gợi ý; backend vẫn chặn.
- **B7a: xong** — người thuê thêm Quê quán, Biển số xe (chữ hoa; chữ/số/khoảng trắng/./-) và "Tạm trú đến" (V12; trống = chưa đăng ký). Bảng Người thuê có 3 cột mới, sửa được trên dòng; cột Tạm trú hiện "Chưa đăng ký" / "Hết hạn dd/MM/yyyy" (cảnh báo) / "Đến dd/MM/yyyy". BE 180/180, FE 144/144. Ruling: tạm trú là **một ngày hết hạn** (null = chưa đăng ký) thay vì cờ + ngày — ít trường, đủ để cảnh báo; nếu cần ngày đăng ký thì thêm cột sau.
- **B7b: xong** — bảng `expense` (V13), `GET /api/expenses?period=`, `POST`, `DELETE /{id}`; trang "Thu chi" (menu Hằng tháng: chọn tháng, ghi khoản chi — ô ngày giới hạn trong tháng, bảng + tổng chi, xoá có xác nhận); Tổng quan thêm ô "Lãi / lỗ" (đã thu − chi); lưới ô số liệu đổi sang `auto-fit` để 5 ô không bị lẻ hàng. BE 191/191, FE 150/150. Ruling: trang Thu chi mở mặc định **tháng hiện tại** (đang chi tiêu), khác Tổng quan (tháng trước) — đi từ trang khác thì theo tháng của trang đó.

### Task B4 (chi tiết)
- **BE:** `V9__room_fees.sql` — `room_fee(id, room_id FK room ON DELETE CASCADE, name VARCHAR(50), amount BIGINT, position INT)`.
  Entity `room/RoomFee`, `RoomFeeRepository.findAllByRoomIdOrderByPositionAsc`, `RoomFeeService.list(roomId)` / `replace(roomId, RoomFeesRequest)`
  (thay cả danh sách, giữ thứ tự, tối đa 10, dùng lại `FixedFeeRequest`). Endpoint `GET|PUT /api/rooms/{id}/fees` → `List<FeeItem>`; phòng không tồn tại → 404.
- **Hoá đơn:** `InvoiceService.buildInvoice` đưa `phí chung + phí riêng` (theo thứ tự đó) vào `BillingCalculator` — công thức không đổi; dòng phí riêng dùng `FIXED_FEE`, snapshot như phí chung.
- **FE:** `getRoomFees` / `saveRoomFees` trong `api/rooms.ts`; `estimateBill` nhận thêm `roomFees`; Chi tiết phòng có thẻ "Phí riêng của phòng" (tên + `MoneyInput`, Thêm/Xoá, Lưu) và tạm tính cộng phí riêng.
- **Test trước:** RoomFeeServiceTest (thay danh sách, 404), RoomControllerTest (GET/PUT, validate), InvoiceServiceTest (hoá đơn có dòng phí riêng, tổng đúng), estimate.test (cộng phí riêng), RoomDetailPage.test (lưu phí riêng, tạm tính có phí riêng).

### Task B3 (chi tiết)
- **BE:** `V10__amenities.sql` — `amenity(id, name VARCHAR(50) UNIQUE)` có sẵn 5 mục mẫu; `room_amenity(id, room_id FK CASCADE, amenity_id FK, quantity INT, item_condition VARCHAR(20), note VARCHAR(200), position INT, UNIQUE(room_id, amenity_id))`.
  Package `amenity`: `AmenityService` (list theo id, create/rename trim + trùng tên → 409, delete đang gắn cho phòng → 409) + `/api/amenities` GET/POST/PUT/DELETE;
  `RoomAmenityService.list/replace` + `GET|PUT /api/rooms/{roomId}/amenities` (thay cả danh sách; trùng nội thất → 400, nội thất/phòng không có → 404; số lượng 1–99; tình trạng `GOOD|BROKEN|REPAIRING`).
- **FE:** `api/amenities.ts`, `lib/amenities.ts` (nhãn Tốt / Hỏng / Đang sửa). Cài đặt: thẻ "Danh mục nội thất" (thêm, sửa tên, xoá). Chi tiết phòng: thẻ "Nội thất" (chọn nội thất, số lượng, tình trạng, ghi chú; Thêm/Xoá; Lưu).
- **Test trước:** AmenityServiceTest, RoomAmenityServiceTest, AmenityControllerTest, RoomAmenityControllerTest, SettingsPage.test (danh mục), RoomDetailPage.test (lưu nội thất).
- Ruling: bỏ "cột tóm tắt ở trang Phòng" — bảng Phòng đã 5 cột, xem nội thất ở Chi tiết phòng; cần thì thêm sau.

### Task B7b (chi tiết) — Thu chi
- **BE:** `V13__expenses.sql` — `expense(id, expense_date, category, description, amount > 0)`. Package `expense`: `ExpenseCategory` (REPAIR / UTILITY / INTERNET / OTHER),
  `ExpenseService.list(YearMonth)` (theo ngày, rồi id), `create` (trim nội dung), `delete` (404 nếu không có). `GET /api/expenses?period=YYYY-MM`, `POST` (201), `DELETE /{id}` (204).
- **FE:** trang "Thu chi" (nhóm Hằng tháng): chọn tháng, form Ngày / Loại / Nội dung / Số tiền (`MoneyInput`), bảng khoản chi + tổng chi, Xoá có xác nhận.
  Tổng quan: ô "Lãi / lỗ tháng" = **đã thu** của tháng − tổng chi (`profitAndLoss` trong `lib/dashboard.ts`).
- **Test trước:** ExpenseServiceTest, ExpenseControllerTest, dashboard.test (`profitAndLoss`), ExpensesPage.test, DashboardPage.test (ô lãi/lỗ).
- Ruling: chưa có Sửa khoản chi (xoá rồi nhập lại) và chưa gắn khoản chi với phòng — đủ cho lãi/lỗ theo tháng; thêm sau nếu cần.
- Ruling: lãi/lỗ tính theo tiền **đã thu** (tiền thật vào túi), không theo tổng hoá đơn đã lập.

### Review cuối Phần B (Opus, 2026-12-08)
Không có Critical. Đã sửa (mỗi lỗi có test RED→GREEN, FE 155/155, BE 191/191):
- Final: fixed sửa phòng trên dòng với Tiền phòng trống lưu thành 0 đ — "does not save an inline edit with an empty rent" (nút Lưu khoá, Enter bỏ qua).
- Final: fixed MoneyInput nuốt số 0 khi xoá chữ số đầu (1.000.000 → xoá 1 → gõ 2 ra 2) — "keeps the zeros when the first digit is deleted and replaced"; số 0 thừa chỉ bỏ khi rời ô.
- Final: fixed Enter trên nút Huỷ lại lưu (Phòng, Người thuê) — "Enter on the Huỷ button cancels instead of saving" ×2. (Reviewer xếp Minor; xếp lại Important vì làm thay đổi dữ liệu ngoài ý muốn.)
- Final: Ruling: "Lãi / lỗ" giữ cách tính theo **kỳ hoá đơn** (đã thu của hoá đơn tháng đó − chi trong tháng) và ghi rõ trên ô — khớp cách chủ trọ hỏi "tháng 11 lãi bao nhiêu"; tính theo ngày thu thật cần `paidAt` trong `InvoiceSummary` — nếu sai thì thêm sau.
- Final: Ruling: B7b "đi từ trang khác thì theo tháng của trang đó" không xảy ra (không trang nào mở Thu chi kèm tháng) — bỏ ý đó, Thu chi luôn mở tháng hiện tại.

Deferred minors:
- Phần tử null trong `fees`/`items` → 500 (cần `List<@NotNull @Valid ...>`).
- Luật người ở cùng: kiểm tra trước khi ghi (không có ràng buộc DB, hai request song song có thể lọt); không đối xứng (người đang ở cùng phòng khác vẫn đứng tên được); gợi ý ở form phụ thuộc bộ lọc trạng thái.
- Xoá người thuê đang là người ở cùng → 409 câu chung chung.
- Thứ tự người ở cùng theo mã ký tự, không theo tiếng Việt.
- Thu chi: `reload()` dùng tháng cũ nếu đổi tháng giữa lúc ghi/xoá.
- MoneyInput: dán "3.500,5" / "-500000" bị đổi âm thầm; chưa giới hạn 10 chữ số; có thể nhảy con trỏ khi gõ ký tự không phải số (chưa kiểm).
- Migration thiếu CHECK (room_fee.amount ≥ 0, item_condition); tên nội thất trùng khác hoa/thường.
- N+1 truy vấn ở RoomService.findAll và ContractService.findAll.
- FE chưa có type `RoomFeesRequest` / `RoomAmenitiesRequest`; ô sửa trên dòng ở Người thuê thiếu maxLength; nút Xoá trong FeeListEditor thiếu aria-label theo dòng.
- Phí riêng trùng tên phí chung ra hai dòng giống nhau trên hoá đơn; estimate.ts không chặn tràn số ở giá trị cực lớn.
