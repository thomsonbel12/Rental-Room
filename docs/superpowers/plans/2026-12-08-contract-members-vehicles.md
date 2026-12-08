# Người ở, chuyển giao, trả cọc, xe và lịch tiếng Việt — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sửa căn cột / xuống hàng, thay ô ngày–tháng bằng lịch tiếng Việt, theo dõi người ở theo hợp đồng (vào / đi / chuyển giao / hoàn tác / trả cọc) và quản lý xe có phí gửi riêng tính vào hoá đơn.

**Architecture:** 3 đợt độc lập, mỗi đợt dùng được ngay. Đợt 1 chỉ frontend (CSS + `DateInput`/`MonthInput` dùng `react-day-picker`). Đợt 2 thay `contract_occupant` bằng bảng `contract_member` (+ nhật ký `contract_member_event` để hoàn tác) và thêm các endpoint thao tác người ở; frontend có `Modal` + `TenantPicker` dùng chung. Đợt 3 thêm bảng `vehicle`, `VehicleFeeService` dùng chung cho hoá đơn và tạm tính.

**Tech Stack:** Spring Boot 4.2 / Java 21 / H2 / Flyway; React 19 + TS + Vite 8 + Tailwind 4; Vitest + Testing Library; thêm `react-day-picker` + `date-fns`.

**Spec:** `docs/superpowers/specs/2026-12-08-contract-members-vehicles-design.md`

## Global Constraints

- Tiền là số nguyên VND (`long` ở BE, `number` ở FE); DTO là record; lỗi nghiệp vụ ném `BusinessException` (message tiếng Việt), trả `{ message }`.
- Đổi DTO BE thì đổi `frontend/src/api/types.ts` trong cùng task.
- Migration mới V14, V15; không sửa V1–V13.
- TDD: test trước, xem đỏ, rồi code. Cuối mỗi task: `cd backend && ./mvnw test` (nếu đụng BE) và `cd frontend && npm test && npm run build && npm run lint` (nếu đụng FE) đều xanh.
- API luôn dùng `YYYY-MM-DD` / `YYYY-MM`; chỉ hiển thị là `dd/mm/yyyy` / `MM/yyyy`.
- Chỉ thêm dependency `react-day-picker`, `date-fns`. Không thêm gì khác.
- Tên code tiếng Anh, chữ hiển thị tiếng Việt. Không stage `.claude/` hay `.superpowers/`. Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Hoá đơn đã lập là bản chụp: không task nào được sửa `invoice` / `invoice_line` cũ.
- Sau mỗi đợt (sau Task 4, Task 10, Task 13): cập nhật `PROGRESS.md` ở gốc repo (đã làm gì, test nào pass, bước tiếp theo) và commit nó.

## Review Focus

1. Ngày gõ tay sai / ngoài khoảng (`31/02/2026`, `1/1/26`, ngày < min) → `DateInput` báo lỗi và trả `''`, form không gửi ngày sai (Task 2).
2. Hoàn tác chuyển giao khi người đứng tên cũ đã kịp vào phòng khác → 409, không tạo hai "đang ở" (Task 6).
3. Người chuyển phòng giữa tháng / đúng ngày 1 → xe chỉ thu ở một phòng (Task 12).
4. Thêm người có ngày vào trước ngày họ dọn khỏi phòng khác (lùi ngày) → 400 với tên phòng và ngày (Task 5, Task 6).
5. Kết thúc hợp đồng xong vẫn bấm Hoàn tác / Dọn đi từ tab cũ → 409 "Hợp đồng đã kết thúc", không đổi dữ liệu (Task 6).

---

# Đợt 1 — Giao diện

### Task 1: Căn phải tiêu đề cột số, chống xuống hàng

**Files:**
- Modify: `frontend/src/index.css` (khối `.badge` ~299, `.num` ~516, `.table-responsive th` ~623, `td.num` ~635)
- Modify: `frontend/src/components/DataTable.tsx:37` (th nhận `meta.className`)
- Modify: `<th>` của cột số trong `ContractsPage`, `DashboardPage`, `ExpensesPage`, `InvoiceDetail`, `InvoicesPage`, `ReadingsPage`, `RoomDetailPage` (mọi `th` có `td.num` tương ứng)
- Test: `frontend/src/pages/ContractsPage.test.tsx`, `frontend/src/pages/RoomsPage.test.tsx`

- [ ] **Step 1: Viết test đỏ**
  - `ContractsPage.test.tsx` → `test('numeric column headers are right-aligned like their cells')`: `screen.getByRole('columnheader', { name: 'Tiền phòng' })` có class `num`; tương tự `'Tiền cọc'`.
  - `RoomsPage.test.tsx` → `test('DataTable puts the column className on the header too')`: header cột giá phòng (cột đang có `meta: { className: 'num' }`) có class `num`.
- [ ] **Step 2:** `cd frontend && npx vitest run src/pages/ContractsPage.test.tsx src/pages/RoomsPage.test.tsx` → FAIL (không có class `num`).
- [ ] **Step 3: Sửa**
  - `DataTable`: `<th className={header.column.columnDef.meta?.className}>`. Thêm `className="num"` cho các `th` cột số ở các trang trên.
  - CSS (desktop, trong khối có `.table-responsive td.num`): `.table-responsive th.num { text-align: right; }`. Khi `th.num` có nút sắp xếp, nút dồn phải: `justify-content: flex-end`.
  - `.badge` thêm `whitespace-nowrap`; `.num` thêm `whitespace-nowrap`; ô ngày (`td` chứa `formatDate`) gắn class mới `.nowrap { @apply whitespace-nowrap; }`.
  - `td.actions` desktop: `white-space: nowrap`; nhóm ô ngày kết thúc + nút "Kết thúc" của ContractsPage là một `div` `flex flex-nowrap items-center gap-2`.
  - `select` trong `.field`: `min-width: 14rem`, để chữ "-- Chọn người thuê --" không bị cắt.
- [ ] **Step 4:** chạy lại 2 file test → PASS; rồi `npm test && npm run build && npm run lint` → xanh.
- [ ] **Step 5: Commit** `fix(frontend): right-align numeric headers and stop badges, dates and money from wrapping`

### Task 2: `DateInput` tiếng Việt

**Files:**
- Modify: `frontend/package.json` (`npm install react-day-picker date-fns`)
- Modify: `frontend/src/lib/format.ts` (thêm `parseVnDate`)
- Create: `frontend/src/components/Popover.tsx`, `frontend/src/components/DateInput.tsx`, `frontend/src/components/DateInput.test.tsx`
- Modify: `frontend/src/lib/format.test.ts`, `frontend/src/index.css` (style `.date-input`, `.popover`, và import CSS của react-day-picker hoặc tự style)

**Interfaces:**
- Produces:
  - `parseVnDate(text: string): string | null`: nhận `dd/mm/yyyy` (cho phép 1 chữ số ngày/tháng), trả ISO `YYYY-MM-DD`, hoặc `null` nếu sai / ngày không tồn tại. Năm phải có 4 chữ số.
  - `Popover({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string })`: `div role="dialog" aria-label={label}`, đặt ngay dưới phần tử cha `relative`. Đóng khi bấm Escape hoặc bấm ra ngoài. Khi đóng, focus trả về phần tử đã mở nó.
  - `DateInput(props: { value: string; onChange: (iso: string) => void; min?: string; max?: string; required?: boolean; disabled?: boolean; id?: string; 'aria-label'?: string })`.

- [ ] **Step 1: Test đỏ cho `parseVnDate`** trong `format.test.ts`:
  ```ts
  expect(parseVnDate('05/12/2026')).toBe('2026-12-05')
  expect(parseVnDate('5/1/2026')).toBe('2026-01-05')
  expect(parseVnDate('31/02/2026')).toBeNull()
  expect(parseVnDate('1/1/26')).toBeNull()
  expect(parseVnDate('')).toBeNull()
  ```
- [ ] **Step 2: Test đỏ cho `DateInput`** (`DateInput.test.tsx`, render trong `<label>Ngày bắt đầu<DateInput …/></label>`, bọc bằng một harness giữ state):
  - `shows the ISO value as dd/mm/yyyy`: value `'2026-12-05'` → `getByLabelText('Ngày bắt đầu')` có value `'05/12/2026'`. Ô text phải đứng **trước** nút lịch trong DOM, để label trỏ vào ô text.
  - `typing a valid date calls onChange with ISO`: gõ `'01/02/2026'` → onChange cuối cùng nhận `'2026-02-01'`.
  - `invalid date shows an error and clears the value`: gõ `'31/02/2026'`, rồi blur → thấy chữ `'Ngày không hợp lệ (dd/mm/yyyy)'`, onChange nhận `''`.
  - `date before min is rejected`: `min='2026-01-10'`, gõ `'09/01/2026'`, blur → `'Ngày không được trước 10/01/2026'`, onChange nhận `''`. Tương tự max → `'Ngày không được sau dd/mm/yyyy'`.
  - `calendar is Vietnamese and picks a day`: bấm nút `{ name: 'Chọn ngày' }` → trong `getByRole('dialog')` thấy tên tháng tiếng Việt (vd `/tháng 12/i`) và tiêu đề thứ bắt đầu bằng thứ Hai. Bấm nút ngày 15 → onChange `'2026-12-15'`, dialog đóng.
  - `Escape closes the calendar and returns focus to the button`.
- [ ] **Step 3:** `npx vitest run src/lib/format.test.ts src/components/DateInput.test.tsx` → FAIL (chưa có module).
- [ ] **Step 4: Cài thư viện và cài đặt**
  - `npm install react-day-picker date-fns`.
  - `DateInput` giữ text nội bộ. Khi text đổi: `parseVnDate` hợp lệ và trong [min, max] thì `onChange(iso)`. Khi blur: text khác rỗng mà không hợp lệ thì hiện lỗi (`role="alert"` hoặc `aria-describedby`) và gọi `onChange('')`. Text rỗng thì `onChange('')`, không báo lỗi; `required` để form tự chặn.
  - Khi `value` từ ngoài đổi, đồng bộ lại text.
  - `DayPicker mode="single" locale={vi} weekStartsOn={1}`, `disabled` theo min/max, `defaultMonth` = value hoặc hôm nay.
  - `placeholder="dd/mm/yyyy"`, `inputMode="numeric"`.
- [ ] **Step 5:** chạy lại → PASS; `npm test && npm run build && npm run lint` xanh.
- [ ] **Step 6: Commit** `feat(frontend): Vietnamese date input with calendar`

### Task 3: `MonthInput` tiếng Việt

**Files:**
- Create: `frontend/src/components/MonthInput.tsx`, `frontend/src/components/MonthInput.test.tsx`
- Modify: `frontend/src/pages/testUtils.ts` (thêm helper)

**Interfaces:**
- Consumes: `Popover` (Task 2).
- Produces:
  - `MonthInput(props: { value: string; onChange: (period: string) => void; id?: string; 'aria-label'?: string })`. Nút hiển thị `Tháng MM/yyyy` (vd `Tháng 11/2026`), `aria-haspopup="dialog"`.
  - Popup có nút `Năm trước` / `Năm sau`, tiêu đề năm, và 12 nút chữ `Th 1`…`Th 12` với `aria-label` `Tháng 1/2026`…; tháng đang chọn có `aria-pressed="true"`.
  - `testUtils.ts`:
    - `pickMonth(user: UserEvent, trigger: HTMLElement, period: string): Promise<void>`: mở popup, bấm năm trước/sau cho tới đúng năm, bấm tháng.
    - `typeDate(user: UserEvent, input: HTMLElement, iso: string): Promise<void>`: xoá ô rồi gõ `dd/mm/yyyy`.

- [ ] **Step 1: Test đỏ:**
  - `shows the month in Vietnamese`: value `'2026-11'` → nút có tên chứa `Tháng 11/2026`.
  - `picks a month in another year`: mở, bấm `Năm trước`, bấm `Tháng 3/2025` → onChange `'2025-03'`, popup đóng.
  - `marks the selected month`: mở → `Tháng 11/2026` có `aria-pressed="true"`.
  - `Escape closes`.
- [ ] **Step 2:** `npx vitest run src/components/MonthInput.test.tsx` → FAIL.
- [ ] **Step 3:** cài đặt `MonthInput` theo Interfaces, cùng `Popover` của Task 2. Thêm 2 helper vào `testUtils.ts`.
- [ ] **Step 4:** PASS; full suite + build + lint xanh.
- [ ] **Step 5: Commit** `feat(frontend): Vietnamese month picker`

### Task 4: Thay toàn bộ 11 ô ngày / tháng gốc

**Files:**
- Modify:
  - `ContractsPage.tsx` (170, 179, 310)
  - `DashboardPage.tsx:104`
  - `ExpensesPage.tsx` (92, 104)
  - `InvoicesPage.tsx:137`
  - `ReadingsPage.tsx:187`
  - `RoomDetailPage.tsx:490`
  - `TenantsPage.tsx` (102, 307)
- Modify: các file `*.test.tsx` tương ứng đang `fireEvent.change` / `user.type` vào ô ngày–tháng.
- Modify: `frontend/CLAUDE.md` (ghi quy ước: dùng `DateInput` / `MonthInput`, không dùng `<input type="date|month">`).

**Interfaces:**
- Consumes: `DateInput`, `MonthInput`, `pickMonth`, `typeDate` (Task 2–3).

- [ ] **Step 1: Test đỏ.** Mỗi trang có ô ngày–tháng: thêm vào file test của trang một test `uses Vietnamese date inputs`. Test khẳng định `container.querySelector('input[type="date"], input[type="month"]')` là `null`, và ô ngày hiển thị dạng `dd/mm/yyyy` (vd ContractsPage: sau khi gõ `typeDate(…, '2026-12-01')` ô hiện `01/12/2026`). Trang DashboardPage / InvoicesPage / ReadingsPage / RoomDetailPage / ExpensesPage: nút tháng hiện `Tháng MM/yyyy`.
- [ ] **Step 2:** `npm test` → các test mới FAIL.
- [ ] **Step 3: Thay thế.**
  - Giữ nguyên `min`/`max`/`required` như cũ: `ExpensesPage` có `min={first} max={last}`; ô hết hạn dự kiến có `min={startDate}`.
  - Ô ngày kết thúc trong hàng hợp đồng có `aria-label` như cũ.
  - Sửa các test cũ: thay `fireEvent.change(input, { target: { value: '2026-11' } })` bằng `pickMonth`, và ô ngày bằng `typeDate`. Kỳ vọng gửi API vẫn là ISO.
- [ ] **Step 4:** `grep -rn 'type="date"\|type="month"' frontend/src --include=*.tsx` → không còn kết quả. `npm test && npm run build && npm run lint` → xanh.
- [ ] **Step 5: Commit** `feat(frontend): use Vietnamese date and month pickers everywhere`
- [ ] **Step 6: Mốc đợt 1.**
  - Ghi `PROGRESS.md` ở gốc repo: đợt 1 xong (Task 1–4, commit, số test FE pass), bước tiếp theo là đợt 2 (Task 5–10).
  - Commit `docs: progress after phase 1`.

---

# Đợt 2 — Người ở, chuyển giao, hoàn tác, trả cọc

### Task 5: Bảng `contract_member`, tạo / kết thúc hợp đồng theo thành viên

**Files:**
- Create: `backend/src/main/resources/db/migration/V14__contract_members.sql`
- Create:
  - `backend/.../contract/ContractMember.java`
  - `MemberRole.java` (`HOLDER, OCCUPANT`)
  - `ContractMemberRepository.java`
  - `dto/ContractMemberResponse.java`
  - `dto/LivingTenantResponse.java`
- Modify: `Contract.java`, `ContractRepository.java`, `ContractService.java`, `ContractController.java`, `dto/ContractResponse.java`
- Test:
  - Rename `ContractOccupantTest.java` → `ContractMemberTest.java` (`@SpringBootTest @Transactional`, giữ các test cũ còn đúng nghĩa).
  - `ContractServiceTest.java` (Mockito): sửa stub cho repo mới.
  - `ContractControllerTest.java`.
- Modify FE: `frontend/src/api/types.ts`, `api/contracts.ts`, và fixture `ContractResponse` trong các test FE (thêm `members: []`, `undoableChange: null`, `depositRefundedToId: null`, `depositRefundedToName: null`, `depositRefundedDate: null`).

**Interfaces:**
- Produces (BE):
  - `V14`:
    - tạo bảng `contract_member(id identity PK, contract_id FK→contract ON DELETE CASCADE, tenant_id FK→tenant, role VARCHAR(10) NOT NULL, move_in_date DATE NOT NULL, move_out_date DATE)` + index `(tenant_id)`;
    - chép dữ liệu: mỗi `contract` → HOLDER (`start_date`, `end_date`); mỗi `contract_occupant` → OCCUPANT (`start_date`, `end_date` của hợp đồng); `DROP TABLE contract_occupant`;
    - tạo bảng `contract_member_event(id identity PK, contract_id FK cascade, type VARCHAR(10) NOT NULL, member_id BIGINT NOT NULL FK→contract_member ON DELETE CASCADE, previous_holder_id BIGINT FK→contract_member, happened_on DATE NOT NULL)`;
    - `ALTER TABLE contract ADD deposit_refunded_to BIGINT REFERENCES tenant(id)`, `ADD deposit_refunded_date DATE`.
  - `ContractMember`: `getId()`, `getContract()`, `getTenant()`, `getRole()`, `getMoveInDate()`, `getMoveOutDate()`, `isCurrent()` (= `moveOutDate == null`), `moveOut(LocalDate)`, `clearMoveOut()`, `setRole(MemberRole)`.
  - `Contract`: `@OneToMany(mappedBy="contract", cascade=ALL, orphanRemoval=true) @OrderBy("moveInDate, id") List<ContractMember> members`; `addMember(Tenant, MemberRole, LocalDate moveIn): ContractMember`; `getMembers()`; `currentMembers()`; `changeHolder(Tenant)` (đổi `tenant`). `end(date)` cũng đặt `moveOut(date)` cho mọi thành viên đang ở. Bỏ `occupants` / `addOccupants`.
  - `ContractMemberRepository`:
    - `findCurrentLivingIn(Long tenantId): List<ContractMember>`: thành viên `moveOutDate is null` của hợp đồng ACTIVE.
    - `findLatestMoveOut(Long tenantId): Optional<ContractMember>`: dòng có `moveOutDate` lớn nhất của người đó.
    - `findAllCurrentLiving(): List<ContractMember>`.
  - `ContractResponse` (thứ tự field): giữ 13 field đầu như cũ, rồi `List<OccupantResponse> occupants` (= OCCUPANT **đang ở**, theo tên), `List<ContractMemberResponse> members` (mọi dòng, theo ngày vào, id), `UndoableChangeResponse undoableChange` (Task 6; task này luôn `null`), `Long depositRefundedToId`, `String depositRefundedToName`, `LocalDate depositRefundedDate`.
  - `ContractMemberResponse(Long id, Long tenantId, String fullName, MemberRole role, LocalDate moveInDate, LocalDate moveOutDate)`.
  - `LivingTenantResponse(Long tenantId, String roomCode)`; `GET /api/contracts/living` → `List<LivingTenantResponse>`.
  - `ContractService.checkCanMoveIn(Tenant t, LocalDate moveIn, Contract target)` (private/package): ném lỗi khi
    - người đó đang ở hợp đồng ACTIVE (kể cả `target`) → 409 `"<TÊN> đang ở phòng <P> (hợp đồng còn hiệu lực)"`;
    - `moveIn` < ngày đi gần nhất của họ → 400 `"<TÊN> dọn khỏi phòng <P> ngày dd/MM/yyyy, ngày vào phải từ ngày đó trở đi"`.
- Produces (FE `types.ts`): `MemberRole = 'HOLDER' | 'OCCUPANT'`; `ContractMemberResponse`; `UndoableChangeResponse { type: 'ADD' | 'MOVE_OUT' | 'TRANSFER'; tenantName: string; date: string }`; `LivingTenantResponse`; `ContractResponse` thêm `members`, `undoableChange`, `depositRefundedToId`, `depositRefundedToName`, `depositRefundedDate`. `api/contracts.ts`: `listLivingTenants(): Promise<LivingTenantResponse[]>`.

- [ ] **Step 1: Test đỏ** (`ContractMemberTest`, H2 thật):
  - `createAddsHolderAndOccupantsAsMembers`: tạo với A + [B, C] → `members` có 3 dòng; A là `HOLDER`, B, C là `OCCUPANT`; cả 3 `moveInDate = START`, `moveOutDate = null`; `occupants` = [C, B] theo tên.
  - `holderLivingElsewhereIsRejected`: A đang đứng tên P101, tạo P102 cho A → 409 `"NGUYỄN VĂN A đang ở phòng P101 (hợp đồng còn hiệu lực)"`. Đây là luật mới thay ruling B6.
  - `occupantLivingElsewhereIsRejected`: giữ nguyên test cũ.
  - `moveInBeforeLatestMoveOutIsRejected`: A ở P101 từ 01/01, kết thúc 10/03 → tạo P102 cho A với start 05/03 → 400 `"NGUYỄN VĂN A dọn khỏi phòng P101 ngày 10/03/2026, ngày vào phải từ ngày đó trở đi"`. Start 10/03 → OK.
  - `endingContractMovesEveryoneOut`: end 10/03 → mọi member có `moveOutDate = 2026-03-10`; `occupants` rỗng.
  - `livingListsCurrentMembersOfActiveContracts`: `GET` logic `contractService.living()` trả A, B với room code P101; người của hợp đồng đã kết thúc thì không có.
  - `ContractControllerTest`: `GET /api/contracts/living` → 200, JSON `[{ "tenantId": 1, "roomCode": "P101" }]`.
- [ ] **Step 2:** `cd backend && ./mvnw test -Dtest='ContractMemberTest,ContractServiceTest,ContractControllerTest'` → FAIL (compile / thiếu class).
- [ ] **Step 3: Cài đặt.**
  - Migration V14.
  - Entity, repository, service:
    - `create`: kiểm tra `checkCanMoveIn` cho người đứng tên **và** từng người ở cùng, giữ 2 lỗi 400 cũ (trùng người / chọn lại người đứng tên).
    - `living()`.
  - Cập nhật `findActiveLivingIn` cũ: xoá; thay bằng repo mới.
  - FE types + fixture.
- [ ] **Step 4:** `./mvnw test` → xanh toàn bộ; `cd frontend && npm test && npm run build` xanh.
- [ ] **Step 5: Commit** `feat: contract members with move-in/out dates replace co-occupants`

### Task 6: Thêm người, dọn đi, chuyển giao, hoàn tác (backend)

**Files:**
- Create:
  - `backend/.../contract/ContractMemberEvent.java`
  - `MemberEventType.java` (`ADD, MOVE_OUT, TRANSFER`)
  - `ContractMemberEventRepository.java`
  - `dto/AddMemberRequest.java`
  - `dto/MoveOutRequest.java`
  - `dto/TransferRequest.java`
  - `dto/UndoableChangeResponse.java`
- Modify: `ContractService.java`, `ContractController.java`
- Test: `ContractMemberTest.java`, `ContractControllerTest.java`

**Interfaces:**
- Produces:
  - `AddMemberRequest(@NotNull("Chưa chọn người") Long tenantId, @NotNull("Chưa nhập ngày vào") LocalDate moveInDate)` → `POST /api/contracts/{id}/members` → 200 `ContractResponse`.
  - `MoveOutRequest(@NotNull("Chưa nhập ngày dọn đi") LocalDate moveOutDate)` → `POST /api/contracts/{id}/members/{memberId}/move-out` → `ContractResponse`.
  - `TransferRequest(@NotNull("Chưa chọn người nhận hợp đồng") Long memberId, @NotNull("Chưa nhập ngày chuyển giao") LocalDate date)` → `POST /api/contracts/{id}/transfer` → `ContractResponse`.
  - `POST /api/contracts/{id}/undo` → `ContractResponse`.
  - `UndoableChangeResponse(MemberEventType type, String tenantName, LocalDate date)`: sự kiện mới nhất (id lớn nhất) của hợp đồng ACTIVE; `null` nếu không có sự kiện hoặc hợp đồng ENDED. Với TRANSFER, `tenantName` là người **nhận**.
- Rules (mọi thao tác: hợp đồng ENDED → 409 `"Hợp đồng đã kết thúc"`; không tìm thấy → 404 `"Không tìm thấy hợp đồng"` / `"Không tìm thấy người ở"`; ngày > hôm nay (theo `Clock`) → 400 `"Ngày không được ở tương lai"`):
  - **Add:**
    - `moveInDate` < `startDate` → 400 `"Ngày vào phải từ ngày bắt đầu hợp đồng (dd/MM/yyyy)"`.
    - Rồi `checkCanMoveIn` (Task 5).
    - Đã có 10 người ở cùng đang ở → 400 `"Tối đa 10 người ở cùng"`.
    - Tạo OCCUPANT và sự kiện `ADD`.
  - **Move-out:**
    - Member phải thuộc hợp đồng, đang ở, và là OCCUPANT. HOLDER → 400 `"Người đứng tên không dọn đi trực tiếp, hãy chuyển giao hợp đồng"`; đã dọn → 409 `"Người này đã dọn đi"`.
    - `moveOutDate` < `moveInDate` → 400 `"Ngày dọn đi phải từ ngày vào (dd/MM/yyyy)"`.
    - Sự kiện `MOVE_OUT`.
  - **Transfer:**
    - Người nhận phải là OCCUPANT đang ở của hợp đồng này → nếu không, 400 `"Người nhận phải đang ở cùng trong phòng"`.
    - `date` < ngày vào của người đứng tên hiện tại hoặc của người nhận → 400 `"Ngày chuyển giao phải từ ngày vào của cả hai người"`.
    - Người đứng tên cũ: `moveOut(date)`, giữ role HOLDER trên dòng cũ.
    - Người nhận: role → HOLDER; `contract.changeHolder(newTenant)`.
    - Sự kiện `TRANSFER` với `member_id` = người nhận, `previous_holder_id` = dòng HOLDER cũ.
  - **Undo** sự kiện mới nhất, rồi xoá sự kiện; không có sự kiện → 409 `"Không có thay đổi nào để hoàn tác"`:
    - ADD → xoá dòng member.
    - MOVE_OUT → nếu người đó đang ở hợp đồng ACTIVE khác → 409 (`checkCanMoveIn`-style message, phòng khác); rồi `clearMoveOut()`.
    - TRANSFER → kiểm tra người cũ không đang ở nơi khác (409 như trên); `previous.clearMoveOut()`; người nhận role → OCCUPANT; `changeHolder(previous.tenant)`.

- [ ] **Step 1: Test đỏ** (`ContractMemberTest`, `Clock` cố định nếu service dùng `Clock`: dùng `@MockitoBean Clock` hoặc ngày trong quá khứ 2026-01..03, vì hôm nay là 2026-12-08):
  - `addsOccupantLater`: thêm B ngày 2026-02-01 → `members` có B `OCCUPANT` `moveInDate=2026-02-01`; `undoableChange = (ADD, "TRẦN THỊ B", 2026-02-01)`.
  - `addRejectsMoveInBeforeContractStart` → 400 đúng chữ.
  - `addRejectsPersonLivingElsewhere` → 409.
  - `moveOutSetsDateAndKeepsRow`; `moveOutRejectsHolder` → 400 đúng chữ; `moveOutRejectsDateBeforeMoveIn`.
  - `transferMakesOccupantTheHolder`: A holder, B occupant; transfer B ngày 2026-03-01 → `tenantId` = B; dòng A `moveOutDate=2026-03-01` role HOLDER; dòng B role HOLDER; `occupants` rỗng.
  - `transferRejectsPersonWhoIsNotLivingHere` → 400.
  - `undoAddRemovesMember`; `undoMoveOutClearsDate`; `undoTransferRestoresHolder` (tenantId về A, B về OCCUPANT, A `moveOutDate=null`).
  - `undoTransferRejectedWhenOldHolderLivesElsewhere`: sau transfer, A được thêm vào P102 → undo P101 → 409 `"NGUYỄN VĂN A đang ở phòng P102 (hợp đồng còn hiệu lực)"`; dữ liệu không đổi.
  - `undoTwiceUndoesTheTwoLatestChanges`; `undoWithNothingToUndoIs409`.
  - `actionsOnEndedContractAre409` (add / move-out / transfer / undo).
  - `invoiceAfterTransferUsesNewHolderName`: lập hoá đơn tháng sau transfer → `tenantName` là B. Hoá đơn lập trước đó vẫn tên A (tạo trước khi transfer).
  - `ContractControllerTest`: 4 route trả 200; body thiếu field → 400 với message validation.
- [ ] **Step 2:** `./mvnw test -Dtest='ContractMemberTest,ContractControllerTest'` → FAIL.
- [ ] **Step 3:** cài đặt theo Interfaces/Rules.
- [ ] **Step 4:** `./mvnw test` → xanh.
- [ ] **Step 5: Commit** `feat(backend): add, move out, transfer and undo contract members`

### Task 7: Trả cọc (backend)

**Files:**
- Create: `backend/.../contract/dto/DepositRefundRequest.java`
- Modify: `Contract.java`, `ContractService.java`, `ContractController.java`
- Test: `ContractMemberTest.java` (hoặc file mới `ContractDepositRefundTest.java`, `@SpringBootTest @Transactional`), `ContractControllerTest.java`

**Interfaces:**
- Produces:
  - `DepositRefundRequest(@NotNull("Chưa chọn người nhận cọc") Long tenantId, @NotNull("Chưa nhập ngày trả cọc") LocalDate date)` → `POST /api/contracts/{id}/deposit-refund` → `ContractResponse`.
  - `DELETE /api/contracts/{id}/deposit-refund` → `ContractResponse` (bỏ đánh dấu).
  - `Contract.markDepositRefunded(Tenant, LocalDate)`, `clearDepositRefund()`.
- Rules:
  - Hợp đồng ACTIVE → 409 `"Hợp đồng chưa kết thúc"`.
  - Người nhận không từng là member → 400 `"Người nhận cọc phải là người từng ở trong hợp đồng"`.
  - Ngày < `startDate` → 400 `"Ngày trả cọc phải từ ngày bắt đầu hợp đồng"`.
  - Ngày > hôm nay → 400 `"Ngày không được ở tương lai"`.
  - Đánh dấu lại khi đã có thì ghi đè (sửa nhầm người).

- [ ] **Step 1: Test đỏ:**
  - `marksDepositRefundedToAMember`: response có `depositRefundedToId`, `depositRefundedToName`, `depositRefundedDate`.
  - `rejectsActiveContract`.
  - `rejectsNonMember`.
  - `clearRemovesTheMark`.
  - Controller: 2 route.
- [ ] **Step 2:** chạy → FAIL.
- [ ] **Step 3:** cài đặt.
- [ ] **Step 4:** `./mvnw test` xanh.
- [ ] **Step 5: Commit** `feat(backend): mark contract deposit as refunded`

### Task 8: `Modal` + `TenantPicker`, dùng ở form Tạo hợp đồng

**Files:**
- Create: `frontend/src/components/Modal.tsx`, `frontend/src/components/TenantPicker.tsx`, `frontend/src/components/TenantPicker.test.tsx`
- Modify: `frontend/src/api/contracts.ts` (hàm API cho Task 6–7), `frontend/src/pages/ContractsPage.tsx`, `ContractsPage.test.tsx`, `frontend/src/index.css` (`.modal`, `.modal-backdrop`, bỏ `.occupant-picker` nếu không dùng)

**Interfaces:**
- Consumes: `listLivingTenants`, các type Task 5.
- Produces:
  - `Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode })`: `role="dialog" aria-modal="true" aria-labelledby` tiêu đề; Escape / nút `Đóng` gọi `onClose`; focus vào phần tử focus được đầu tiên khi mở, trả focus khi đóng.
  - `TenantPicker({ tenants, excludeIds, selected, onChange, multiple }: { tenants: TenantResponse[]; excludeIds: Set<number>; selected: number[]; onChange: (ids: number[]) => void; multiple: boolean })`:
    - ô `Tìm theo tên hoặc số điện thoại` (lọc không phân biệt hoa thường, so cả SĐT);
    - danh sách checkbox (multiple) hoặc radio, nhãn `HỌ TÊN — 0901234567`;
    - rỗng thì hiện `Không có người thuê nào phù hợp`.
  - `api/contracts.ts`:
    - `addMember(contractId: number, tenantId: number, moveInDate: string)`;
    - `moveOutMember(contractId: number, memberId: number, moveOutDate: string)`;
    - `transferContract(contractId: number, memberId: number, date: string)`;
    - `undoMemberChange(contractId: number)`;
    - `markDepositRefunded(contractId: number, tenantId: number, date: string)`;
    - `clearDepositRefund(contractId: number)`.

    Tất cả trả `Promise<ContractResponse>`.

- [ ] **Step 1: Test đỏ:**
  - `TenantPicker.test.tsx`:
    - `filters by name or phone`;
    - `hides excluded people`;
    - `multiple selection toggles ids`;
    - `single selection replaces the id`.
  - `ContractsPage.test.tsx`:
    - `picks co-occupants from a dialog that hides people living elsewhere`. Mock thêm `GET /api/contracts/living` trả người X ở P102. Bấm `Chọn người ở cùng` → `getByRole('dialog', { name: 'Chọn người ở cùng' })`; không có X, không có người đứng tên đã chọn. Tick B, bấm `Xong` → form hiện `TRẦN THỊ B` với nút `Bỏ TRẦN THỊ B`. Gửi → `sentBody(...).occupantIds = [B]`.
    - `living list does not depend on the status filter`: lọc `ENDED` vẫn ẩn X.
    - `occupants column shows people living there now`: fixture có member đã dọn đi → không hiện tên đó.
- [ ] **Step 2:** `npx vitest run src/components/TenantPicker.test.tsx src/pages/ContractsPage.test.tsx` → FAIL.
- [ ] **Step 3: Cài đặt.**
  - ContractsPage tải `listLivingTenants()` cùng lúc với `listTenants()` và `listContracts()`; tải lại sau khi tạo hợp đồng.
  - Bỏ `livingIds` tính từ danh sách hợp đồng.
  - Đổi người đứng tên thì bỏ người đó khỏi danh sách đã chọn (như cũ).
- [ ] **Step 4:** full FE suite + build + lint xanh.
- [ ] **Step 5: Commit** `feat(frontend): pick co-occupants from a searchable dialog`

### Task 9: Thẻ "Người ở" ở Chi tiết phòng

**Files:**
- Create: `frontend/src/components/ContractMembersCard.tsx`, `frontend/src/components/ContractMembersCard.test.tsx`
- Modify: `frontend/src/pages/RoomDetailPage.tsx` (render thẻ cho `activeContract`; bỏ dòng "Người ở cùng" trong `dl` vì thẻ đã thể hiện), `RoomDetailPage.test.tsx` (mock `GET /api/tenants`, `GET /api/contracts/living`)

**Interfaces:**
- Consumes: `Modal`, `TenantPicker`, `DateInput`, API của Task 8.
- Produces: `ContractMembersCard({ contract, tenants, livingIds, onChanged }: { contract: ContractResponse; tenants: TenantResponse[]; livingIds: Set<number>; onChanged: (c: ContractResponse) => void })`.

UI chốt:
- **Tiêu đề** `Người ở`. Bảng có các cột `Họ tên | Vai trò | Ngày vào | Ngày đi | (hành động)`.
  - Vai trò hiện `Đứng tên` / `Ở cùng`.
  - Ngày đi trống thì hiện badge `Đang ở`.
- **Nút trên thẻ:** `Thêm người ở`, `Chuyển giao` (chỉ khi có người ở cùng đang ở), và nút hoàn tác khi `undoableChange != null`. Nhãn nút hoàn tác:
  - `Hoàn tác: thêm TÊN (dd/mm/yyyy)`
  - `Hoàn tác: TÊN dọn đi dd/mm/yyyy`
  - `Hoàn tác: chuyển giao cho TÊN dd/mm/yyyy`

  Bấm nút → `window.confirm` rồi gọi API.
- **Mỗi người ở cùng đang ở** có nút `Dọn đi` → Modal `Dọn đi — TÊN` với `DateInput` `Ngày dọn đi` (mặc định hôm nay, min = ngày vào, max = hôm nay).
- **Thêm người ở** → Modal `Thêm người ở`:
  - `TenantPicker` single, loại `livingIds`;
  - `DateInput` `Ngày vào` (mặc định hôm nay, min = ngày bắt đầu hợp đồng, max = hôm nay);
  - nút `Thêm`.
- **Chuyển giao** → Modal `Chuyển giao hợp đồng`:
  - radio người ở cùng đang ở;
  - `DateInput` `Ngày chuyển giao`;
  - chú thích `Người nhận tiếp nhận luôn tiền cọc; người đứng tên cũ được ghi là dọn đi.`
- Không còn người ở cùng thì hiện chú thích `Người đứng tên dọn đi mà không còn ai ở: hãy kết thúc hợp đồng ở trang Hợp đồng.`
- Lỗi API hiện trong Modal / thẻ (`role="alert"`).

- [ ] **Step 1: Test đỏ** (`ContractMembersCard.test.tsx` với `mockApi`):
  - `lists current and past members with roles`;
  - `adds a member with a move-in date` (kiểm `sentBody` `POST /api/contracts/1/members` = `{ tenantId, moveInDate }`);
  - `moves an occupant out`;
  - `transfers to an occupant`;
  - `shows and runs undo with confirmation` (stub `window.confirm` → true);
  - `shows API error message`;
  - `RoomDetailPage.test`: `shows the members card for the active contract`.
- [ ] **Step 2:** chạy → FAIL.
- [ ] **Step 3:** cài đặt. `RoomDetailPage` tải thêm `listTenants()` và `listLivingTenants()` trong `Promise.all`; `onChanged` thay hợp đồng trong state và tải lại living.
- [ ] **Step 4:** full FE suite + build + lint xanh.
- [ ] **Step 5: Commit** `feat(frontend): members card with add, move out, transfer and undo`

### Task 10: Trả cọc trên trang Hợp đồng + tài liệu + mốc đợt 2

**Files:**
- Modify: `frontend/src/pages/ContractsPage.tsx`, `ContractsPage.test.tsx`
- Modify: `backend/CLAUDE.md` (V14, quy tắc người ở / chuyển giao / hoàn tác / trả cọc), `frontend/CLAUDE.md`
- Modify: `PROGRESS.md`

UI chốt:
- **Hàng hợp đồng ENDED** có cột `Cọc`:
  - badge `Chưa trả cọc` (muted), kèm nút `Trả cọc`;
  - hoặc badge `Đã trả cọc` (success), kèm chữ `TÊN, dd/mm/yyyy` và nút `Bỏ đánh dấu` (có `window.confirm`).
- **Hàng ACTIVE:** ô trống.
- **Nút `Trả cọc`** mở Modal `Trả cọc — phòng P101`:
  - radio các member từng ở (không trùng người), mặc định chọn người đứng tên cuối cùng;
  - `DateInput` `Ngày trả cọc`, mặc định hôm nay;
  - nút `Lưu`.

- [ ] **Step 1: Test đỏ:**
  - `marks an ended contract's deposit as refunded`: `sentBody` = `{ tenantId, date }`; sau đó hàng hiện `Đã trả cọc`.
  - `active contract has no deposit action`.
  - `clears the refund mark after confirmation`.
- [ ] **Step 2:** chạy → FAIL.
- [ ] **Step 3:** cài đặt; cập nhật 2 file CLAUDE.md.
- [ ] **Step 4:** `cd backend && ./mvnw test` và `cd frontend && npm test && npm run build && npm run lint` → xanh.
- [ ] **Step 5: Commit** `feat(frontend): deposit refund status on contracts`; rồi ghi `PROGRESS.md` (đợt 2 xong, số test BE/FE, bước tiếp: đợt 3 Task 11–13) và commit `docs: progress after phase 2`.

---

# Đợt 3 — Xe và phí xe

### Task 11: Bảng `vehicle` + CRUD, bỏ biển số trên người thuê

**Files:**
- Create: `backend/src/main/resources/db/migration/V15__vehicles.sql`
- Create:
  - `backend/.../vehicle/Vehicle.java`
  - `VehicleType.java` (`MOTORBIKE, BICYCLE, CAR, OTHER`)
  - `VehicleRepository.java`
  - `VehicleService.java`
  - `VehicleController.java`
  - `dto/VehicleRequest.java`
  - `dto/VehicleResponse.java`
- Modify: `Tenant.java`, `TenantRequest.java`, `TenantResponse.java`, `TenantService.java` (bỏ `licensePlate`, thêm `vehicleCount`)
- Test: `backend/.../vehicle/VehicleServiceTest.java` (`@SpringBootTest @Transactional`), `VehicleControllerTest.java` (`@WebMvcTest`), sửa `TenantServiceTest`, `TenantControllerTest`
- Modify FE: `api/types.ts` (bỏ `licensePlate`; thêm `vehicleCount`, `VehicleType`, `VehicleRequest`, `VehicleResponse`), `api/vehicles.ts` (mới), `pages/TenantsPage.tsx` (bỏ cột / ô biển số), `TenantsPage.test.tsx`

**Interfaces:**
- Produces:
  - **Migration `V15`:**
    - tạo bảng `vehicle(id identity PK, tenant_id BIGINT NOT NULL FK→tenant ON DELETE CASCADE, type VARCHAR(10) NOT NULL, plate VARCHAR(20), monthly_fee BIGINT NOT NULL, note VARCHAR(100))` + index `(tenant_id)`;
    - `INSERT INTO vehicle (tenant_id, type, plate, monthly_fee) SELECT id, 'MOTORBIKE', license_plate, 0 FROM tenant WHERE license_plate IS NOT NULL`;
    - `ALTER TABLE tenant DROP COLUMN license_plate`.
  - **`VehicleRequest`** (giữ pattern biển số cũ của `TenantRequest`):
    - `@NotNull("Chưa chọn loại xe") VehicleType type`;
    - `@Size(max=20) @Pattern(^[\\p{L}\\p{N} .-]*$) String plate`;
    - `@PositiveOrZero("Phí gửi xe không được âm") @Max(Limits.MAX_MONEY) long monthlyFee`;
    - `@Size(max=100, "Ghi chú tối đa 100 ký tự") String note`.

    Biển số / ghi chú trống thành null; biển số viết hoa.
  - `VehicleResponse(Long id, Long tenantId, VehicleType type, String plate, long monthlyFee, String note)`.
  - **Routes:**
    - `GET /api/tenants/{tenantId}/vehicles` (theo id);
    - `POST /api/tenants/{tenantId}/vehicles` → 201;
    - `PUT /api/vehicles/{id}`;
    - `DELETE /api/vehicles/{id}` → 204.

    Không tìm thấy → 404 `"Không tìm thấy xe"` / `"Không tìm thấy người thuê"`.
  - `TenantResponse(Long id, String fullName, String phone, String idNumber, String hometown, LocalDate temporaryResidenceUntil, int vehicleCount)`; `TenantRequest` bỏ `licensePlate` (constructor 5 tham số + constructor 3 tham số giữ nguyên).
  - FE `api/vehicles.ts`:
    - `listVehicles(tenantId)`;
    - `createVehicle(tenantId, req)`;
    - `updateVehicle(id, req)`;
    - `deleteVehicle(id)`.

- [ ] **Step 1: Test đỏ:**
  - `VehicleServiceTest`:
    - `createsVehicleWithUppercasePlate`;
    - `blankPlateBecomesNull`;
    - `listsVehiclesOfOneTenant`;
    - `updateAndDelete`;
    - `deletingTenantDeletesVehicles`;
    - `tenantResponseCountsVehicles`.
  - `VehicleControllerTest`: các route + 400 khi phí âm.
  - Sửa test tenant bỏ biển số.
- [ ] **Step 2:** `./mvnw test` → FAIL.
- [ ] **Step 3:** cài đặt BE + FE types / API; TenantsPage bỏ biển số (TextCell / ô form / cột).
- [ ] **Step 4:** `./mvnw test`; `npm test && npm run build && npm run lint` → xanh.
- [ ] **Step 5: Commit** `feat: vehicles per tenant with a monthly fee, replacing the single licence plate`

### Task 12: Phí xe trên hoá đơn + endpoint cho tạm tính

**Files:**
- Create: `backend/.../vehicle/VehicleFeeService.java`, `backend/.../vehicle/VehicleFeeServiceTest.java` (`@SpringBootTest @Transactional`)
- Modify: `InvoiceService.java` (`buildInvoice`), `ContractMemberRepository.java`, `RoomController.java` (hoặc `VehicleController`) cho route mới
- Test: `InvoiceServiceTest` / `InvoiceLifecycleTest` (một test tích hợp), controller test cho route mới

**Interfaces:**
- Consumes: `ContractMember` (Task 5), `Vehicle` (Task 11).
- Produces:
  - `VehicleFeeService.feesFor(Long roomId, YearMonth period): List<FeeItem>`.
  - `GET /api/rooms/{id}/vehicle-fees?period=YYYY-MM` → `List<FeeItem>` (404 phòng không tồn tại).
  - `ContractMemberRepository.findOverlapping(Long tenantId, LocalDate periodStart, LocalDate periodEnd)`: các dòng của người đó có `moveInDate <= periodEnd and (moveOutDate is null or moveOutDate >= periodStart)`.
  - `ContractMemberRepository.findOverlappingInRoom(Long roomId, LocalDate periodStart, LocalDate periodEnd)`.
- Algorithm (cố định):
  1. Lấy các member của mọi hợp đồng phòng `roomId` giao tháng P; lấy tập tenant (bỏ trùng).
  2. Với mỗi tenant: trong các dòng của họ giao P (mọi phòng), chọn dòng **ngày vào sớm nhất**. Hoà thì ưu tiên `moveOutDate` null, rồi `moveOutDate` muộn hơn, rồi id nhỏ hơn. Nếu phòng của dòng đó == `roomId` thì lấy xe của tenant.
  3. Bỏ xe `monthlyFee == 0`. Sắp theo tên tenant, rồi id xe.
  4. Mô tả: `"Gửi " + label + (plate != null ? " " + plate : "")` với label MOTORBIKE `xe máy`, BICYCLE `xe đạp`, CAR `ô tô`, OTHER `xe`.
- `InvoiceService.buildInvoice`: phí chung → phí riêng phòng → `vehicleFeeService.feesFor(room.getId(), period)`. Lưu ý comment cũ về rollback-only: `feesFor` không được ném lỗi (không check phòng).

- [ ] **Step 1: Test đỏ** (`VehicleFeeServiceTest`):
  - `chargesEachVehicleOfPeopleLivingInTheRoom`: A (xe máy `59X1-123.45`, 100000) ở P101 tháng 2026-02 → `[FeeItem("Gửi xe máy 59X1-123.45", 100000)]`.
  - `zeroFeeVehicleIsSkipped`.
  - `movedMidMonthIsChargedOnlyInTheFirstRoom`: B ở P101 tới 2026-02-10 rồi vào P102 từ 2026-02-10 → P101 có phí B, P102 không có.
  - `movedInMidMonthIsChargedInTheNewRoom`: C không ở đâu đầu tháng, vào P102 ngày 15 → P102 có phí.
  - `personWhoLeftBeforeTheMonthIsNotCharged`.
  - `bicycleWithoutPlate` → `"Gửi xe đạp"`.
  - Tích hợp: `invoiceIncludesVehicleFeesAfterRoomFees` (thứ tự dòng và tổng tiền).
  - Controller: route trả list.
- [ ] **Step 2:** `./mvnw test -Dtest='VehicleFeeServiceTest'` → FAIL.
- [ ] **Step 3:** cài đặt.
- [ ] **Step 4:** `./mvnw test` xanh.
- [ ] **Step 5: Commit** `feat(backend): vehicle fees on the invoice of the room the owner lived in first that month`

### Task 13: Quản lý xe ở trang Người thuê, phí xe trong tạm tính, mốc đợt 3

**Files:**
- Create: `frontend/src/components/VehiclesDialog.tsx`, `VehiclesDialog.test.tsx`
- Modify: `pages/TenantsPage.tsx` (cột `Xe` + nút), `TenantsPage.test.tsx`
- Modify: `api/rooms.ts` (`getVehicleFees(roomId: number, period: string): Promise<FeeItem[]>`), `lib/estimate.ts` (+ `vehicleFees: FeeItem[]`), `lib/estimate.test.ts`, `pages/RoomDetailPage.tsx` (tải phí xe theo tháng đang xem, truyền vào `MonthSteps`), `RoomDetailPage.test.tsx`
- Modify: `backend/CLAUDE.md` (V15, quy tắc phí xe), `frontend/CLAUDE.md`, `PROGRESS.md`

**Interfaces:**
- Consumes: `Modal`, `MoneyInput`, API Task 11–12.
- Produces:
  - `VehiclesDialog({ tenant, onClose, onCountChange }: { tenant: TenantResponse; onClose: () => void; onCountChange: (n: number) => void })`.
  - `EstimateInput.vehicleFees: FeeItem[]`; thứ tự `fees` = phí chung → phí phòng → phí xe.

UI chốt:
- **Cột `Xe`** ở bảng Người thuê có nút `Xe (n)`; aria-label `Xe của TÊN`.
- **Dialog `Xe của TÊN`:**
  - bảng xe: Loại, Biển số, Phí/tháng (`num`), Ghi chú, Sửa / Xoá;
  - form thêm / sửa:
    - `select` `Loại xe` (Xe máy / Xe đạp / Ô tô / Khác);
    - `Biển số`;
    - `MoneyInput` `Phí gửi/tháng`;
    - `Ghi chú`;
    - nút `Thêm xe` / `Lưu`.
  - Xoá có `window.confirm`.
  - Rỗng thì hiện `Chưa có xe nào`.

- [ ] **Step 1: Test đỏ:**
  - `estimate.test.ts`: `adds vehicle fees after room fees` (thứ tự + tổng).
  - `VehiclesDialog.test.tsx`:
    - `lists vehicles`;
    - `adds a vehicle` (`sentBody` = `{ type: 'MOTORBIKE', plate: '59X1-123.45', monthlyFee: 100000, note: null }`);
    - `edits a vehicle`;
    - `deletes after confirmation`;
    - `rejects empty fee` (nút Lưu bị khoá khi phí trống, như RoomsPage).
  - `TenantsPage.test`: `opens the vehicles dialog from the Xe column`.
  - `RoomDetailPage.test`: `estimate includes vehicle fees` (mock `GET /api/rooms/1/vehicle-fees?period=2026-11`).
- [ ] **Step 2:** chạy → FAIL.
- [ ] **Step 3:** cài đặt.
- [ ] **Step 4:** `./mvnw test`; `npm test && npm run build && npm run lint` → xanh.
- [ ] **Step 5: Commit** `feat(frontend): manage vehicles per tenant and include vehicle fees in the estimate`; ghi `PROGRESS.md` (đợt 3 xong, số test, việc còn lại: review cuối, quyết định merge) và commit `docs: progress after phase 3`.

## Rulings đã chốt khi lập plan

- Không có endpoint xoá hợp đồng. Thao tác lúc tạo hợp đồng không hoàn tác được; người ở cùng chọn nhầm thì bấm `Dọn đi` ngay ngày bắt đầu. Nếu sai thì chi phí thấp: dòng thừa vẫn nằm trong lịch sử.
- Hoàn tác là ngăn xếp: bấm nhiều lần sẽ lần lượt hoàn tác các thay đổi trước đó.
- Ngày trả cọc chỉ cần ≥ ngày bắt đầu và ≤ hôm nay (cho phép trả trước ngày kết thúc).
