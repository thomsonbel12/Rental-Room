# Bố cục kiểu ERP + trang Tổng quan — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nội dung trải đều toàn bộ bề ngang, khoảng cách nút/hàng form gọn gàng như trang quản trị ERP, và có trang "Tổng quan" (dashboard) làm trang mặc định.

**Architecture:** Bố cục chỉ sửa ở `App.tsx` + `index.css` (thêm `.table-wrap`, quy tắc khoảng cách trong `.card`). Dashboard tính toàn bộ ở frontend từ API có sẵn (phòng, hợp đồng, chỉ số tháng, hoá đơn 6 tháng) qua các hàm thuần trong `src/lib/dashboard.ts`; biểu đồ vẽ bằng HTML/CSS, không thêm thư viện. Backend chỉ thêm một trường hợp đồng "Hết hạn dự kiến" (Flyway V8).

**Tech Stack:** React 19 + TS + Tailwind 4 + Vitest; Spring Boot 4.2 + Flyway + JUnit 5.

## Trạng thái (cập nhật 2026-12-08, để phiên sau làm tiếp)

- Nhánh `fe-innovation`, HEAD `ba44345` (chữ hoa mã phòng/tên người — đã xong, BE 128/128, FE 87/87).
- **Task 1: xong** (commit ngay sau `ba44345`, FE 90/90). Ruling: quy tắc `td.actions > * + *` đã có sẵn từ trước — nút dính trong ảnh là `.form-actions` ở Cài đặt (sửa bằng gap-3 + mt-5).
- Task 2–5 chưa làm. Trước Task 2: hỏi lại người dùng
  (1) plan đã đúng ý chưa, thêm/bớt khối nào ở Tổng quan, (2) cách chạy — đề xuất **Native**
  (superpowers:executing-plans, tự làm từng task + 1 subagent review cuối, model mạnh nhất).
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
