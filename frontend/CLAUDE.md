# Frontend — React + TypeScript + Vite

## Lệnh (chạy trong thư mục `frontend/`)

- Dev server: `npm run dev` → http://localhost:5173 (backend phải đang chạy ở 8080)
- Kiểm tra kiểu + build: `npm run build`
- Lint: `npm run lint` (dùng **oxlint**, không phải ESLint)
- Test: `npm test` (Vitest + Testing Library; `fetch` được mock bằng `vi.stubGlobal`, xem `src/pages/testUtils.ts`;
  `src/test/setup.ts` tự `vi.restoreAllMocks()` sau mỗi test nên spy `window.confirm` / `Date.now` không lọt sang test sau)

Chạy `npm test`, `npm run build` và `npm run lint` pass trước khi báo "xong".

## Stack

- Node 26 LTS (Vite 8 cần Node ≥ 20.19), React 19, TypeScript 7, Vite 8
- Tailwind CSS 4 (plugin `@tailwindcss/vite`, không có file `tailwind.config`), icon `lucide-react`,
  font Be Vietnam Pro (`@fontsource/be-vietnam-pro`, chạy offline).
- Bảng: `@tanstack/react-table` **bản 9** (API khác bản 8: `useTable({ features, columns, data })`, tính năng phải khai báo trong `tableFeatures`).
- Chưa dùng thư viện UI, router hay state management — hỏi trước khi thêm dependency mới.

## Quy ước code

- Chỉ function component + hooks, không class component.
- Mọi lời gọi API nằm trong `src/api/` (vd `src/api/rooms.ts`), dùng `fetch` với đường dẫn
  tương đối `/api/...` — không hard-code `http://localhost:8080`.
- Type cho dữ liệu API đặt trong `src/api/types.ts`, tên và field khớp DTO backend
  (`RoomResponse`, `CreateRoomRequest`...).
- Khi API trả lỗi, hiển thị trường `message` (tiếng Việt) từ body cho người dùng.
- Hiển thị tiền: `new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })`.
- Ô **nhập** tiền: dùng `<MoneyInput value={digits} onChange={setDigits} />` (`src/components/MoneyInput.tsx`) — hiện `2.500.000`,
  giá trị là chuỗi chỉ gồm chữ số nên trang vẫn gửi `Number(value)`. Không dùng `<input type="number">` cho tiền.
- Ô **nhập** ngày / tháng: dùng `<DateInput value={iso} onChange={setIso} />` (`YYYY-MM-DD`) và `<MonthInput value={period} onChange={setPeriod} />` (`YYYY-MM`)
  trong `src/components/` — hiện `dd/mm/yyyy` / `Tháng MM/yyyy`. Không dùng `<input type="date">` / `<input type="month">`.
  Trong test dùng `typeDate` / `pickMonth` (`src/pages/testUtils.ts`); nút `MonthInput` tìm bằng `getByLabelText('Tháng')`.
  **Nút tháng trước / sau (Đợt 17):** `MonthInput` là nút ghép `[‹][Tháng 11/2026][›]` (`.month-input`, `.month-step`, viền chung, bo 6px hai đầu,
  32–36px chuột / 44px cảm ứng): lùi / tiến 1 tháng qua `onChange` bằng `shiftMonth(period, delta)` (`src/lib/format.ts`, qua năm, sai dạng → `null`),
  đóng bảng chọn nếu đang mở. Tên nút `Tháng trước: 10/2026` / `Tháng sau: 12/2026` (test tìm theo tên này). Prop tuỳ chọn `min` / `max` ('YYYY-MM')
  khoá nút vượt giới hạn (`disabled`, `title` nói lý do); chưa chọn tháng thì khoá cả hai; bảng chọn không bị giới hạn. `.field:has(> .month-input)` có `min-width: max-content` nên ô `w-48` nở theo.
  **Đợt 18:** thứ tự DOM = thứ tự trên màn hình `[‹][tháng][›]` (bỏ mẹo CSS `order`) nên Tab đi đúng. Vì ‹ đứng đầu, **không** bọc `MonthInput` trong `<label>`
  (label gắn vào ‹) — dùng `<MonthField label="Tháng" className="w-48" value onChange />` (`src/components/MonthField.tsx`: `div.field` + `<label htmlFor>`
  trỏ tới id của nút chính từ `useId`; `MonthInput` cũng tự `useId` khi không có prop `id`). `getByLabelText('Tháng')` vẫn ra nút chính.

## Giao diện

Phong cách kính mờ nhẹ, **trung tính** (Đợt 11): nền gần trắng hơi lạnh, thẻ trắng, chữ / viền xám lạnh; xanh nước biển
(`--primary` #1670a6, tối #2a7ab2; `--link` #0f5c8c, tối #8cc4ec) **chỉ** dùng cho nút chính, link, viền focus, mục menu đang chọn
và điểm nhấn nhỏ (icon ô số liệu, vạch trước `h2` của thẻ, thanh tỷ lệ). Có giao diện tối. Cách tổ chức trong `src/index.css`:

- Màu là **biến CSS** trong `:root` (`--ink`, `--glass`, `--primary`…); giao diện tối chỉ ghi đè biến
  qua `[data-theme='dark']` (đặt trên `<html>` bởi `src/lib/theme.ts`). Không viết mã màu cứng trong JSX.
- `@theme inline` biến các biến đó thành utility Tailwind: `bg-glass`, `text-ink`, `border-line`…
- Class dùng chung (bên dưới) viết bằng `@apply` trong `@layer components`. Trang mới dùng lại chúng;
  utility Tailwind chỉ dùng cho bố cục riêng của từng chỗ (sidebar, lưới…).
- Nền app: `body::before` cố định, ba vệt ở góc `--blob-1/2/3` trên `--bg`. Đợt 11 hạ gần như trùng nền (sáng: nền #f2f5f8, vệt #e6eef5 /
  #e9f0f2 / #e9ecf4; tối: nền #192029 xám lam trung tính — không phải navy bão hoà —, vệt #1d2732 / #1b272e / #202734) và bỏ vệt lặp giữa màn hình:
  trang đọc như nền trơn, kính chỉ hơi có chiều sâu. Không dùng ảnh nền. Đừng đưa lại vệt màu đậm — đó là thứ làm giao diện "chưa đẹp".
- Ba độ đặc của kính: `--glass` (sidebar + thanh trên, class `.glass-panel`, trắng 0.62 / tối rgb(33 42 52) 0.62) < `--glass-card` (`.card`, `.stat`,
  0.74 / 0.72) < `--glass-strong` (khung bảng, hàng bảng trên điện thoại, nút phụ, 0.88 / 0.86). Viền kính `--glass-border` là xám lạnh mảnh
  (sáng rgb(22 32 42 / 0.09)) để thẻ trắng trên nền gần trắng vẫn tách bạch. Hộp nổi (hộp thoại, ngăn sửa, lịch, chọn tháng, chú thích biểu đồ)
  dùng `--surface` đặc (#fff / #212a34) + bóng `shadow-pop` (`--shadow-popover`). `--shadow` (`shadow-glass`) nhẹ, có sẵn viền sáng mép trên (`--glass-highlight`).
- Kính mờ (`backdrop-blur-[20px] backdrop-saturate-(--glass-saturate)`; `--glass-saturate` 1.15, tối 1.1 — nhẹ vì nền đã trung tính) chỉ cho
  `.glass-panel`, `.card`, `.stat` — không cho từng hàng bảng. Thanh trên từ 1024px bỏ hẳn `backdrop-filter` (`lg:backdrop-filter-none`), không thì dải
  đầu trang đậm màu hơn nền xung quanh.
- Rê chuột mục menu / nút ☰: `hover:bg-line` (xám trung tính) — `bg-glass-strong` gần như không thấy trên kính trắng.
- Màu ngữ nghĩa tách khỏi xanh thương hiệu: `--success` là xanh lá (đã thu), `--warning` hổ phách, `--danger` đỏ (Đợt 11 giữ nguyên).
- Chữ đặt thẳng trên kính phải ≥ 4.5:1 ở chỗ vệt màu đậm nhất (tính với màu vệt sau `saturate(--glass-saturate)`, lớp kính trong nhất).
  Số Đợt 11, bản sáng trên `--glass` / `--glass-card`: `--ink` #16202a 15.5 / 15.8, `--ink-muted` #4a5664 7.0 / 7.2, `--link` 6.7 / 6.9,
  `--success` 8.0 / 8.1, `--warning` 8.5 / 8.7, `--danger` 7.8 / 7.9; chữ trắng trên `--primary` 5.4 (hover #0f5f8f: 6.9); `--ring` (= `--primary`)
  5.3:1 so với thẻ, 4.9 so với nền; viền ô nhập #7c8794 3.6:1. Bản tối: `--ink` #e6ebf1 12.3 / 11.9, `--ink-muted` #aab5c2 7.1 / 6.9,
  `--link` 7.9 / 7.6, `--success` 8.9 / 8.6, `--warning` 9.5 / 9.2, `--danger` 9.2 / 8.9; chữ trắng trên `--primary` 4.6 (hover #21689c: 6.0),
  mép nút 3.1:1 so với `--surface` (3.2 so với thẻ); `--ring` #8cc4ec 7.8:1. Đổi màu nền / vệt / kính thì tính lại các số này
  (vệt sau saturate, kính trong nhất); `--primary` tối sáng thêm thì chữ trắng tụt dưới 4.5, tối đi thì mép nút tụt dưới 3:1.
  Chữ phụ (`text-ink-muted`) không đặt thẳng lên nền vệt màu — để trong thẻ (`.empty-state` cũng có nền kính).
- `prefers-reduced-transparency` → mọi lớp kính thành `--surface` đặc, bỏ blur; `forced-colors` → bỏ nền vệt màu và blur;
  in → nền trắng (biến tối chỉ áp cho `screen`).
- `Popover` tự đặt chỗ bằng `placeBox` (`src/lib/popover.ts`): neo ở nửa phải màn hình thì canh mép phải, luôn kẹp trong màn hình.
  Prop `className` thêm class cho hộp (vd `reminder-panel`).
- Icon lucide đi kèm chữ thì luôn `aria-hidden="true"`.
- **Mật độ (Đợt 10, kiểu công cụ quản lý gọn):** root 16px (rem không đổi), body 15px, bảng 14px (tiêu đề cột 13px), nhãn / badge / ghi chú 13px,
  h1 1.5rem, h2 1rem; không chữ đọc được nào dưới 13px. Bo góc chỉ dùng hai token: `rounded-card` (10px: thẻ, ô số liệu, khung bảng,
  hộp thoại, hộp nổi, sidebar) và `rounded-control` (6px: ô nhập, nút, badge, chip, ô phòng, mục gợi ý) — `rounded-full` chỉ cho chấm / thanh tỷ lệ / vạch.
  Thẻ `p-3 sm:p-4` `mb-3`, lưới gap-3. Kích thước theo con trỏ: mặc định (cảm ứng) ô nhập / nút cao 44px, ô nhập 16px; `pointer-fine:` (chuột) 36px, chữ 14px, nút icon 32px.
- Sidebar cố định từ `lg` (1024px), rộng `w-64` (nội dung `lg:pl-64`), dưới đó là ngăn kéo mở bằng nút ☰ (`src/App.tsx`).
  **Thu gọn (Đợt 12):** nút cuối sidebar "Thu gọn menu" / "Mở rộng menu" (`aria-expanded`, chỉ từ 1024px) chuyển sang dải icon 4.75rem
  (`.app-main` `lg:pl-[4.75rem]`, thanh trên `lg:ml-[4.75rem]`, có transition, tắt khi reduced-motion / khi in): chữ mục menu thành `lg:sr-only`
  (vẫn là tên nút) + chú thích nổi `<RailTip show label>` (span `aria-hidden` `.rail-tip`, hiện khi rê chuột / `:focus-visible` / `:active`;
  nút chứa nó phải `relative`; nav `lg:overflow-visible` ở chế độ dải để không cắt chú thích) — không dùng `title`. Tên nhóm thành vạch mảnh,
  logo chỉ còn icon; class dùng chung `railLabel` (`src/lib/sidebarPrefs.ts`). Nút thu gọn lấy tên từ chữ của nó.
  Nhóm "Quản lý" / "Hằng tháng" gập được (nút tên nhóm + chevron, `aria-expanded`); nhóm gập chỉ còn mục của trang đang mở (`visibleItems`),
  dải icon luôn hiện đủ. Lưu ở localStorage `rental-room.sidebar` = `{ collapsed, closedGroups }`; dữ liệu hỏng → mặc định (mở rộng, mở hết).
  Ngăn kéo điện thoại không đổi (luôn đầy đủ).
  Mở rộng không nhảy chữ: `railLabel(false)` = `.rail-label` (một dòng, thừa thì "…" — mục menu mở rộng có `title` đủ chữ; từ 1024px hiện dần 150ms
  sau 120ms **chỉ khi** Sidebar có `.rail-animate` — đặt khi người dùng bấm thu gọn / mở rộng hoặc mở / gập nhóm, nên lần tải trang đầu chữ hiện ngay;
  tắt khi reduced-motion; thu gọn thì chữ thành sr-only ngay); padding ngang từ 1024px như nhau ở hai trạng thái (aside `lg:px-2` + Sidebar `lg:px-2.25`,
  nút `px-2.5`) nên icon nằm giữa dải 4.75rem và đứng yên một chỗ (đã bỏ `railButton`).
- Nội dung trải hết bề ngang bên cạnh sidebar (không giới hạn max-width), padding đều hai bên.

Trang mới phải dùng lại các class của design system, không tự viết CSS riêng:

- Khung: `.card`, `.page-header`, `.form-grid` + `.field` (label bọc input).
- Nút: `.btn` + `.btn-primary` / `.btn-secondary` / `.btn-danger` (nút `disabled` tự mờ đi).
- Nút chỉ có icon trong bảng (Xoá, Trả cọc, Kết thúc, Xe...): `<IconButton label=... danger? onClick>` (`src/components/IconButton.tsx`,
  class `.btn-icon` / `.btn-icon-danger`) — luôn có `aria-label` + `title`, icon lucide `aria-hidden`. Xoá = `Trash2` + `danger`,
  label kèm tên đối tượng (vd `Xoá phòng P101`) — test tìm nút theo label này. Vẫn hỏi `window.confirm` trước khi xoá.
- **Form Thêm / Tạo là popup** (Đợt 9): trang danh sách không còn form nằm sẵn trên đầu. Nút `.btn-primary` + icon `Plus` ở `.page-header`
  ("Thêm phòng", "Thêm người thuê", "Tạo hợp đồng", "Ghi khoản chi"; nhiều thứ bên phải thì bọc trong `.page-header-tools`) mở
  `<FormDialog title submitLabel onClose onSubmit dirty? wide?>` (`src/components/FormDialog.tsx`, dựng trên `Modal`): ô `.field` xếp
  bằng `.form-grid`, cuối là nút gửi + Huỷ dính đáy vùng cuộn (`.form-dialog-actions`). Hành vi như EditDrawer: `onSubmit` gọi API, tải lại
  danh sách rồi trang tự đóng hộp (lỗi tải lại hiện ở trang); ném lỗi thì `message` hiện trong hộp (`role="alert"`, được cuộn tới và nhận focus,
  `tabIndex=-1`), hộp vẫn mở; đang lưu thì không đóng được (Đóng / Huỷ khoá, Escape và nền mờ bỏ qua). `dirty` (trang tự so với form trống):
  Huỷ / Đóng / Escape / nền mờ hỏi `window.confirm('Bỏ thông tin đang nhập?')` trước. Tạo được mà tải lại lỗi: trang báo
  `savedButReloadFailed(e)` (`src/lib/messages.ts`, "Đã lưu, nhưng không tải lại được danh sách: …") để người dùng không lưu lần nữa. Mỗi lần mở là form trống (`openCreate()` đặt lại state). Hợp đồng dùng `wide`.
  Câu danh sách rỗng chỉ tới nút (`Bấm “Thêm phòng” …`). Test: mở bằng nút ở đầu trang rồi `within(getByRole('dialog', { name }))`.
- Dưới 640px mọi `Modal` là tấm trượt từ mép dưới, rộng hết màn hình (`max-h-[92dvh]`, nội dung cuộn, `overscroll-contain`; `index.html` có
  `viewport-fit=cover` cho `env(safe-area-inset-bottom)`). Hàng nút của FormDialog có bóng phía trên khi còn ô bên dưới (scroll-driven animation
  `more-below`, trình duyệt không hỗ trợ thì chỉ có đường kẻ). `Modal` đóng bằng nền mờ qua `useBackdropClose` (nhấn + thả trên nền, bỏ qua 300ms đầu)
  như khung trượt. Màn hình cảm ứng (`(pointer: coarse)`): `useDialogFocus` focus chính hộp (`tabIndex=-1`) thay vì ô đầu để bàn phím ảo không bật.
  Escape lúc đang gõ bằng bộ gõ IME (`isComposing` / `keyCode 229`, `isComposingKey`) không đóng hộp / lịch.
  Hộp mở chồng lên hộp khác (vd "Chọn người ở cùng" trong Tạo hợp đồng): chỉ hộp trên cùng nhận Escape / Tab (`useDialogFocus`).
  `Modal` có `closeDisabled` để khoá nút Đóng.
- Thông báo: `.alert-error`, `.alert-warning`, `.alert-success`; nhãn trạng thái: `.badge` + biến thể (`.badge-success`, `.badge-muted`).
  `.badge-muted` (Đợt 12) dùng token riêng `--badge-muted-bg` / `--badge-muted-ink` (sáng #36414d trên 10% mực, ≥ 8.1:1; tối #c3ccd6, ≥ 6.4:1)
  + viền trong `inset 0 0 0 1px var(--line)`. Viền thẻ sáng `--glass-border` 0.14 (Đợt 11 là 0.09), `--shadow` đậm hơn chút.
- Bảng danh sách có sắp xếp: `<DataTable>` (`src/components/DataTable.tsx`, cột khai báo bằng `columnsFor<T>()` trong `src/lib/dataTable.ts`; `meta.className` cho `num`/`actions`). Thao tác trong ô (Xoá, mở trang phòng) đi qua **React context** tới component ô (TanStack ghi nhớ ô, closure trong khai báo cột sẽ bị cũ) — xem `RoomsPage`.
- **Bấm dòng để sửa** (Phòng, Người thuê, danh mục Nội thất, xe trong hộp thoại Xe): không có nút "Sửa" và không sửa ngay trên dòng.
  `DataTable` nhận `rowClick={{ open, label }}`; bảng / danh sách tự viết dùng `clickableRow(open, label)` (`src/lib/rowClick.ts`):
  dòng có `tabIndex=0`, Enter / Space mở, `aria-label` kiểu `Sửa phòng P101` (test: `getByRole('row', { name })`), class `.row-clickable`
  (con trỏ tay, nền `--row-hover`, viền focus thụt vào). Bấm vào nút / link / ô nhập bên trong dòng **không** mở.
- Khung sửa: `<EditDrawer title onClose onSave saveDisabled?>` (`src/components/EditDrawer.tsx`) — trượt từ phải, rộng 26rem
  (dưới 640px phủ toàn màn hình), nền `--surface` + `shadow-pop`, không trượt khi `prefers-reduced-motion`. Bên trong là các `.field`
  giống form Thêm của trang; cuối khung có Lưu / Huỷ. `onSave` gọi API, tải lại bảng rồi đóng khung; nếu nó ném lỗi thì `message`
  hiện trong khung (`role="alert"`). Lưu xong mà tải lại bảng lỗi thì vẫn đóng khung, lỗi hiện ở trang; chỉ đóng nếu khung còn mở
  đúng dòng vừa lưu (`setDraft(open => open?.id === id ? null : open)`). Đang lưu thì không đóng được (Huỷ / Đóng khoá, Escape và nền mờ
  bỏ qua). Bấm nền mờ chỉ đóng khi nhấn và thả đều trên nền, và không trong 300ms đầu (lần bấm thứ hai của double-click);
  `clickableRow` cũng bỏ qua `event.detail > 1` và phím giữ (`event.repeat`). Hành vi bàn phím dùng chung với `Modal` qua `useDialogFocus` (focus ô đầu, bẫy Tab, Escape đóng,
  focus trả về dòng đã mở); lịch / chọn tháng mở trong khung được vẽ vào chính khung.
- Bảng thường: `<div className="table-wrap">` bọc `<table className="table-responsive">` (khung viền + cuộn ngang ở div, bảng luôn rộng 100%), **mỗi `<td>` có `data-label`** trùng chữ tiêu đề cột (điện thoại hiện bảng dạng thẻ nhờ nó); số tiền/chỉ số thêm `.num`.
- Link dạng nút: `.link-button` (mã phòng, "Sửa phí ở Cài đặt"); các bước có thứ tự: `<ol className="steps">`.
- Danh sách rỗng: `<p className="empty-state">` với câu hướng dẫn, thay cho bảng trống. Danh sách phí (Tên phí / Số tiền / Xoá): dùng `<FeeListEditor>` + helper trong `src/lib/fees.ts`.
- Thứ không được in (nút, điều hướng): `.no-print`.
- Mobile-first, điểm ngắt 640px; input/select giữ cỡ chữ ≥ 16px trên màn hình cảm ứng để iOS không tự phóng to (chỉ `pointer-fine:` mới xuống 14px).

## Trang Chi tiết phòng

- `src/pages/RoomDetailPage.tsx` là nơi nhập theo **một phòng** (chỉ số → tạm tính → lập hoá đơn → thu tiền,
  kèm lịch sử hoá đơn). Các trang theo tháng (Chỉ số, Hoá đơn) vẫn giữ để nhập hàng loạt.
- Mở trang phòng: trang nhận prop `onOpenRoom` (`OpenRoom` trong `src/navigation.ts`) và hiện mã phòng bằng
  `<RoomLink>` (khi in, mã phòng vẫn hiện như chữ thường). `App` giữ state `roomDetail`; "Quay lại" dựng lại
  trang gọi để tải dữ liệu mới, với đúng tháng đang xem (`initialPeriod` của trang Chỉ số / Hoá đơn).
- "Lập hoá đơn" chỉ bật khi số trong ô khớp số đã lưu — hoá đơn luôn lập theo chỉ số đã lưu.
- Tạm tính (`src/lib/estimate.ts`) chỉ để xem trước, phải cùng công thức với `BillingCalculator` ở backend.
- Phí riêng của phòng (`RoomFeesCard`, API `GET|PUT /api/rooms/{id}/fees`) được cộng **sau** phí chung — cả ở hoá đơn
  (backend ghép danh sách trước khi gọi `BillingCalculator`) lẫn tạm tính (`estimateBill({ ..., roomFees })`).
- Phí xe cộng **sau** phí riêng phòng. Tạm tính lấy danh sách từ backend theo tháng đang xem
  (`getVehicleFees(roomId, period)` → `GET /api/rooms/{id}/vehicle-fees?period=`, tải cùng lúc với chỉ số) rồi truyền
  `estimateBill({ ..., vehicleFees })` — **không** tự tính lại ở frontend (quy tắc "phòng nào thu" nằm ở backend).
  Hai xe có thể trùng tên dòng ("Gửi xe đạp"), nên key của dòng phí kèm vị trí.
- Xe của người thuê: cột "Xe" ở trang Người thuê có nút icon xe + số xe (`TenantResponse.vehicleCount`, aria-label `Xe của TÊN`) mở `<VehiclesDialog>`
  (`src/components/VehiclesDialog.tsx`, API `src/api/vehicles.ts`): bảng xe + form thêm / sửa (loại, biển số,
  phí gửi bằng `MoneyInput`, ghi chú); bấm dòng xe nạp xe vào form (dòng được tô `.row-selected`), xoá bằng icon có xác nhận. Thêm / xoá xe gọi `onCountChange` để bảng cập nhật số xe.
- Nội thất: danh mục chung ở Cài đặt (`AmenityCatalogCard`, `/api/amenities`), mỗi phòng chọn từ danh mục
  (`RoomAmenitiesCard`, `GET|PUT /api/rooms/{id}/amenities`, thay cả danh sách). Nội thất **không** kèm tiền — thu thêm thì dùng phí riêng.
  Nhãn tình trạng trong `src/lib/amenities.ts`.
- Người ở cùng (`ContractResponse.occupants`, gửi `occupantIds` khi tạo hợp đồng): chọn lúc tạo, sau đó thêm / cho dọn đi
  ở thẻ "Người ở" (`ContractMembersCard`) trên trang Chi tiết phòng. Thẻ liệt kê `ContractResponse.members` (cả người đã đi),
  có Thêm người ở, Dọn đi, Chuyển giao (cho người ở cùng đang ở) và hoàn tác thay đổi gần nhất (`undoableChange`).
  Chỉ gợi ý người chưa ở theo hợp đồng còn hiệu lực nào (`GET /api/contracts/living`); backend là chốt chặn thật
  (409 nếu người đó đang ở phòng khác).
- Nút Kết thúc / Trả cọc / Bỏ đánh dấu ở trang Hợp đồng là `IconButton` (label kèm mã phòng, vd `Kết thúc hợp đồng P101`).
  Kết thúc mở hộp thoại "Kết thúc hợp đồng — phòng X" chọn ngày (mặc định hôm nay, trong [`earliestEndDate`, hôm nay] — `ContractResponse.earliestEndDate`
  là ngày vào / dọn đi gần nhất của người ở, không có thì lấy ngày bắt đầu; backend cũng chặn 400); hộp thoại là bước xác nhận.
- Bảng Hợp đồng (`.contracts-table`) phải vừa 1366px không cuộn ngang: chữ 14px, ô gọn, ô "Trạng thái" gộp nhãn trạng thái + nút
  Kết thúc + ngày (Từ / Kết thúc / Dự kiến hết, class `.contract-term`), cột "Điện / nước ban đầu" hiện `100 / 20`.
- Trả cọc: trên trang Hợp đồng, cột "Cọc" của hợp đồng **đã kết thúc** hiện `Chưa trả cọc` + nút "Trả cọc"
  (hộp thoại chọn một người từng ở — mặc định người đứng tên cuối cùng — và ngày trả) hoặc `Đã trả cọc` + tên, ngày
  + "Bỏ đánh dấu" (`ContractResponse.depositRefundedToName` / `depositRefundedDate`, API `POST|DELETE /api/contracts/{id}/deposit-refund`).
  Hợp đồng còn hiệu lực để trống ô này.
- Hộp thoại: `<Modal>` + `<TenantPicker>`. Lịch / chọn tháng (`Popover`) mở trong Modal được vẽ vào chính hộp thoại
  (`aria-modal`), ngoài Modal thì vào `<body>`.

## Trang Tổng quan

- `src/pages/DashboardPage.tsx` là trang mặc định (mục đầu menu). Mọi con số tính ở frontend bằng hàm thuần trong
  `src/lib/dashboard.ts` (có test riêng) từ API sẵn có: phòng, hợp đồng, chỉ số của tháng và hoá đơn **6 tháng**
  (`recentPeriods`). Đổi tháng nhanh thì kết quả cũ bị bỏ qua (cờ `cancelled` trong `useEffect`).
- Ô "Lãi / lỗ" = tiền **đã thu** của tháng − tổng chi (`profitAndLoss`, khoản chi từ `GET /api/expenses?period=`, nhập ở trang Thu chi `src/pages/ExpensesPage.tsx`).
- Tình trạng **hiện tại** của phòng (trang Phòng, Chi tiết phòng) lấy từ `RoomResponse.occupied` / `hasDebt` do backend tính.
- Trạng thái ở Sơ đồ phòng dựa vào **dòng chỉ số của tháng** (có dòng = có người thuê trong tháng), không dựa vào hợp đồng hiện tại.
- Biểu đồ `src/components/RevenueChart.tsx` vẽ bằng HTML/CSS, màu `--chart-paid` (xanh nước biển #1f78c1, tối #3c94d8) /
  `--chart-outstanding` (hổ phách #b8741a, tối #c98a2a) (đã kiểm bằng validator của skill dataviz cho cả sáng và tối, kiểm lại ở Đợt 11 với thẻ sáng #fcfcfd / tối #202934: CVD ΔE ≥ 23.6, đều ≥ 3:1 so với nền); luôn kèm chú giải và bảng số liệu ("Xem bảng số liệu").
- `.stat-grid` dành cho đúng **7 ô**, hai nhóm: 3 ô hiện tại (Phòng có người thuê, Người đang ở, Xe trong trọ) rồi 4 ô tiền của tháng.
  Điện thoại 2 cột: ô đầu trải hàng rồi 2 + 2 + 2; từ 640px (lưới 6 cột) 3 + 2 + 2; từ 1280px (lưới 12 cột) 3 + 4. Thêm / bớt ô thì
  sửa luật `:nth-child` của `.stat` trong `index.css` để không có ô lẻ loi.
- Ô "Người đang ở" (số người, `trong m phòng`, từ `GET /api/residents`) và "Xe trong trọ" (tổng xe, đếm theo loại, tổng phí gửi/tháng,
  từ `GET /api/vehicles/current`) bấm được: `Stat` nhận `link={{ label, onOpen }}` → nhãn thành nút `.stat-open` (tên đọc là `label`, vd
  `Xem danh sách người đang ở`) có `::after` phủ cả ô (`.stat-link`). `DashboardPage` nhận `onNavigate(PageKey)` từ `App`.
  Hai danh sách này không theo tháng nên tải trong `useEffect` riêng, một lần (đổi tháng không tải lại); lỗi chỉ hiện trong hai ô đó
  (số thành `–`, ghi chú màu `--danger`), phần còn lại của trang vẫn hiện.
- Cỡ số trong `.stat-value` co theo bề ngang ô (`cqi`, container là `.stat-main`) nên số tiền dài không tràn.
- Mỗi ô dựng bằng component `Stat` trong `DashboardPage.tsx`, luôn đủ 4 phần `.stat-head` (nhãn + `.stat-icon`) /
  `.stat-main` / `.stat-extra` (có thể rỗng) / `.stat-foot` (ghi chú); `.stat` dùng `subgrid` nên số và vạch chân
  các ô cùng hàng thẳng nhau. Màu icon: `.stat-icon-blue|teal|green|amber|neutral` (biến `--tone-blue(-bg)`,
  `--tone-teal(-bg)`, còn lại dùng `--success`, `--warning`, `--ink-muted`); icon luôn `aria-hidden`.
- Tiêu đề `h2` trong `.card` tự có vạch màu `--primary` phía trước (`.card h2::before`, ẩn khi in) — không thêm tay.
- Class riêng: `.stat-grid` + `.stat` (`.stat-label`, `.stat-value`, `.stat-note`), `.meter`, `.dashboard-grid`,
  `.todo-group`, `.room-board` + `.room-tile-<trạng thái>`, `.chart-*`, `.badge-warning`, `.badge-danger`, `.stat-link` / `.stat-open`.
- Test: số tiền định dạng có NBSP trước ₫ — `getByText(formatVnd(...))` không khớp, hãy so `textContent`.

## Người đang ở, Xe trong trọ, Hồ sơ, Tìm kiếm chung

- Trang `ResidentsPage` (PageKey `residents`) và `VehiclesPage` (`vehicles`), mục menu trong nhóm Quản lý. "Đang ở" do backend định nghĩa
  (`GET /api/residents`, `GET /api/vehicles/current`) — frontend không tự suy từ hợp đồng. Đầu trang là thẻ `.list-toolbar`
  (câu tổng `.list-summary` + `.list-summary-note`, ô lọc `type="search"`). Hàm thuần trong `src/lib/residents.ts` / `src/lib/vehicles.ts`
  (`VEHICLE_TYPE_LABELS` dùng chung với `VehiclesDialog`).
- Lọc / tìm bỏ dấu tiếng Việt: `matchesQuery` / `matchesAny` (`src/lib/search.ts`: NFD + bỏ dấu, đ → d, chữ thường; query có chữ số — biển số / SĐT —
  thì gõ thiếu gạch, chấm, cách vẫn khớp; query chỉ có chữ thì không, để `na` không khớp "Nguyễn Văn An"). Dùng cho mọi ô lọc mới.
- Nhãn tạm trú `<ResidenceBadge until>`: `Chưa đăng ký` / `Còn hạn đến …` / `Sắp hết, còn N ngày` (0–30 ngày, `RESIDENCE_EXPIRING_DAYS`) /
  `Hết hạn …` (`.badge-danger`); `residenceStatus(until, today)` có test biên.
- **Hồ sơ người thuê** `<TenantProfileDrawer>`: khung chỉ xem `<ViewDrawer>` (cùng kiểu EditDrawer, không form / Lưu, cuối khung là Đóng;
  nền mờ dùng chung `useBackdropClose`). Gom từ `GET /api/tenants`, `/api/contracts` (các lần ở = `members` của mọi hợp đồng, `tenantStays`),
  `/api/tenants/{id}/vehicles`, `/api/invoices/room/{id}` của từng phòng đã ở (`invoicesDuringStays`: tháng nằm trong [tháng vào, tháng đi];
  hợp đồng ENDED mà dòng thành viên chưa có ngày đi thì lấy ngày kết thúc hợp đồng) và tình trạng cọc (`depositStatus`) — hàm thuần ở
  `src/lib/profile.ts`. Các lần ở vẽ thành dòng thời gian `.stay-timeline` (chấm đặc = đang ở); bảng hoá đơn dùng `.compact-table` cho vừa 26rem.
- Mở hồ sơ: `App` cung cấp `OpenProfileContext` (`src/navigation.ts`, `useOpenProfile()`); tên người thuê hiện bằng `<TenantLink tenantId name>`
  (không có context → chữ thường, giống `RoomLink`). Trang Người thuê có IconButton `Hồ sơ của TÊN` cạnh Xoá; thẻ Người ở ở Chi tiết phòng,
  trang Người đang ở và Xe trong trọ dùng `TenantLink`. Bấm phòng trong hồ sơ: `App` đóng hồ sơ rồi mở Chi tiết phòng.
- **Tìm kiếm chung** `<GlobalSearch>` nằm trong thanh trên của `App` (điện thoại: cạnh ☰, thay chỗ tên trang dưới 640px; từ 1024px: hàng
  trong suốt phía trên nội dung, canh phải, `relative z-20` để gợi ý nổi trên thẻ kính — `backdrop-filter` tạo lớp chồng riêng).
  Mẫu ARIA combobox + listbox có nhóm (`role="group"`), ≥ 2 ký tự, tối đa 5 gợi ý mỗi nhóm Phòng / Người thuê / Xe / Sửa chữa; ↑↓ đi vòng,
  Enter mở (chưa chọn thì mở gợi ý đầu), Escape đóng rồi xoá chữ; `aria-controls` chỉ có khi listbox đang hiện; câu "Không tìm thấy…"
  đọc qua vùng `role="status"` luôn có trong DOM. Phím `/` focus ô tìm, trừ khi đang gõ trong ô khác, đang mở hộp thoại `aria-modal`,
  lịch / chọn tháng (`.popover`) hoặc ngăn kéo menu (`App` truyền `shortcutEnabled={!drawerOpen}`).
  Dữ liệu tải khi focus lần đầu và tải lại khi focus nếu lần tải trước đã quá 30 giây (`STALE_MS`); trong lúc tải lại vẫn gợi ý theo dữ liệu
  cũ, kết quả của lần tải cũ bị bỏ; lỗi chỉ hiện khi chưa có dữ liệu và bị xoá khi thử lại (focus lần sau).
  Phòng → Chi tiết phòng (giữ nguyên `callerPeriod`, "Quay lại" về đúng tháng của trang đã mở phòng trước đó); người thuê / xe → Hồ sơ.
- Trang Người thuê cũng dùng `<ResidenceBadge>` cho cột Tạm trú (nhãn giống trang Người đang ở và Hồ sơ).
- **Cột Phòng / Đã ở được (Đợt 15)** ở trang Người thuê (sau CCCD): ghép `GET /api/residents` theo `tenantId` (`currentStayByTenant`, người lỡ có
  hai dòng thì lấy ngày vào sớm nhất), tải trong `useEffect` riêng — đang tải `…`, lỗi `–` (title "Không tải được nơi đang ở", danh sách vẫn hiện),
  không đang ở `—` mờ. Phòng là `RoomLink` (`TenantsPage` nhận `onOpenRoom`); thời gian ở `stayDuration(moveInDate, today)` (`src/lib/residents.ts`):
  "Hôm nay vào" / "N ngày" (< 14) / "N tuần M ngày" (chưa đủ 2 tháng lịch) / "N tháng M ngày" / "N năm M tháng" (từ 12 tháng); tháng theo lịch, ngày cuối
  tháng kẹp lại (31/12 + 2 tháng = 28/02); ngày vào sau hôm nay → "Sẽ vào dd/mm/yyyy". Dòng phụ mờ "Vào ở dd/mm/yyyy". Hai cột không sắp xếp được.
  Hồ sơ ghi thêm "· đã ở được …" sau "Đang ở phòng X (…) từ …". Bảng vẫn vừa 1366px (tên dài xuống dòng).
- `.page-header` có `h1` cao tối thiểu bằng đầu trang có ô Tháng (`min-h-[3.875rem]`) để tiêu đề mọi trang nằm cùng một chỗ.
  Đầu trang có ô Tháng (Tổng quan, Thu chi) thêm `.page-header-month`: canh đáy, `h1` cao bằng nút (`leading-11` / chuột `leading-9`) nên chữ tiêu đề
  thẳng hàng với nút Tháng.

## Sửa chữa (báo hỏng)

- Trang `MaintenancePage` (PageKey `maintenance`, menu "Sửa chữa" icon `Wrench`, nhóm Hằng tháng sau Thu chi), API `src/api/maintenance.ts`
  (`GET|POST /api/maintenance`, `PUT|DELETE /api/maintenance/{id}`, `POST …/{id}/complete`, `POST …/{id}/reopen`), hàm thuần
  `src/lib/maintenance.ts` (nhãn / badge trạng thái, `placeLabel` — `roomId` null là "Khu chung", `filterMaintenance` dùng `matchesAny`).
- Thẻ `.list-toolbar`: câu tổng + ô chọn Trạng thái (Tất cả / Chưa xong / Đã xong, lọc ở frontend) + ô tìm. Bảng thường + `clickableRow`
  (`Sửa phiếu <việc>`) mở `<MaintenanceDrawer>` (dùng chung cho Báo hỏng; phiếu đã xong không có ô Trạng thái).
  Ô có nhiều dòng (việc + mô tả, nhãn + ngày xong) bọc trong một `<div>` để thẻ trên điện thoại không tách đôi.
- IconButton: `Hoàn thành <việc>` mở `<CompleteMaintenanceDialog>` (ngày xong ≥ ngày báo, chi phí tuỳ chọn bằng `MoneyInput`; có chi phí thì
  backend tự ghi khoản chi "Sửa chữa"); `Mở lại <việc>` (confirm báo khoản chi sẽ bị xoá); `Xoá phiếu <việc>` (confirm: khoản chi vẫn giữ).
  "Xem khoản chi" gọi `onOpenExpenses(tháng của ngày xong)` → `App` mở Thu chi đúng tháng (`callerPeriod`).
  Khoản chi bị xoá tay ở Thu chi (`expenseId` null mà có `cost`): chi phí gạch, màu mờ, ghi "khoản chi đã xoá", không cộng vào
  "Đã chi sửa chữa" (`hasRecordedExpense`). Thao tác / hoàn thành lỗi (vd 409) thì vẫn tải lại bảng. Phòng và phiếu tải riêng
  (danh sách phòng lỗi vẫn hiện phiếu). Ô ngày báo / ngày xong có `max` = hôm nay (backend cũng chặn).
- Chi tiết phòng: `<RoomMaintenanceCard>` tự tải `GET /api/maintenance?roomId=`, liệt kê việc chưa xong + Báo hỏng (phòng cố định: ô Phòng bị khoá, không có "Khu chung") +
  link "Xem trang Sửa chữa" (`onOpenMaintenance`). Lỗi chỉ hiện trong thẻ.
- Tổng quan: nhóm "Sửa chữa chưa xong (n)" trong Việc cần làm (tối đa 5 dòng chữ `Phòng: việc` + **một** nút "Xem tất cả sửa chữa"),
  tải riêng một lần như người đang ở; đang tải / lỗi giống ô Người đang ở: `(–)` và ghi chú (lỗi `text-danger`) chỉ trong nhóm đó.
- Xoá phòng: hỏi xác nhận kèm "Các phiếu sửa chữa của phòng cũng bị xoá." (FK `ON DELETE CASCADE`).
- Tìm kiếm chung có nhóm "Sửa chữa" (icon `Wrench`): chỉ phiếu **chưa xong**, khớp việc hoặc nơi (`placeLabel`), chi tiết `nơi · trạng thái`.
  Chọn → `onOpenMaintenance(id)`: `App` mở trang Sửa chữa với `initialOpenId` + `key` tăng dần (`maintenanceSeq`), trang tải xong thì mở
  ngăn sửa của phiếu đó — chỉ khi phiếu còn chưa xong và người dùng chưa tự mở khung nào (không thì chỉ hiện danh sách). Đi trang bằng menu
  thì xoá lựa chọn này. `/api/maintenance` lỗi thì ô tìm chỉ mất nhóm Sửa chữa (`.catch(() => [])`), các nhóm khác vẫn tìm được.

## Nhắc việc & gửi hoá đơn (Đợt 7)

- Tổng quan, Việc cần làm: nhóm "Tạm trú cần gia hạn (n)" sau nhóm Sửa chữa, từ dữ liệu người đang ở đã tải cho ô "Người đang ở"
  (đang tải / lỗi giống ô đó: `(–)` + ghi chú, chỉ trong nhóm). Chọn người bằng `residencesToRenew(residents, today)` (`src/lib/residents.ts`):
  hết hạn / sắp hết (≤ 30 ngày) / **chưa đăng ký** — người có ngày trước (hết hạn sớm nhất đầu), chưa đăng ký sau (theo phòng, tên).
  Mỗi người một dòng (`basis-full`): `<span>` gói `<TenantLink>` · `<RoomLink>` (đi liền nhau), rồi `<ResidenceBadge>` (hẹp thì xuống dòng dưới);
  danh sách giãn `gap-y-2` (`TodoGroup listClassName`) vì nhãn cao hơn chữ; tối đa 5 + "và N người khác" + nút "Xem người đang ở".
- Chi tiết hoá đơn: nút "Sao chép tin nhắn" (icon `Copy`) chép chữ thường từ `invoiceMessage(invoice)` (`src/lib/invoiceMessage.ts`, test so chuỗi
  chính xác): phòng, tháng, từng khoản (điện / nước kèm chỉ số cũ → mới, số lượng × đơn giá), tổng, "Còn phải trả" (UNPAID) hoặc
  "Đã thanh toán ngày …". Chỉ đọc số trong hoá đơn, không tính lại; dòng chuyển khoản xem mục Đợt 8.
  Kết quả báo qua `<p role="status">` luôn có trong DOM ("Đã sao chép tin nhắn", tự ẩn sau 3 giây, mỗi lần bấm đếm lại; câu báo nằm trong
  `<span key={attempt}>` nên lỗi lặp lại vẫn được đọc lại); không có `navigator.clipboard` hoặc bị chặn → câu cảnh báo + `textarea` chỉ đọc
  (nhãn "Tin nhắn hoá đơn" là `<label>` bọc ngoài), focus vào ô và chọn hết chữ để tự chép. Test: gán `navigator.clipboard`
  bằng `Object.defineProperty` và bấm bằng `fireEvent` (userEvent tự cài clipboard giả riêng).

## Thông tin chuyển khoản (Đợt 8)

- Cài đặt: thẻ `<PaymentSettingsCard>` (tự tải như `AmenityCatalogCard`, form thẳng trong thẻ, lưu riêng) — Ngân hàng / Số tài khoản / Chủ tài khoản,
  API `getPaymentSettings` / `updatePaymentSettings` (`GET|PUT /api/settings/payment`), ô trống gửi `null`. Số tài khoản có chữ khác số / khoảng trắng
  thì báo lỗi ngay trong nhãn và khoá nút Lưu (tên nhãn đổi theo lỗi — test tìm bằng `/^Số tài khoản/`).
- `paymentLines(invoice, payment)` (`src/lib/invoiceMessage.ts`): hoá đơn UNPAID **và** đủ 3 ô → `Chuyển khoản: <ngân hàng> - <số TK> - <chủ TK>` và
  `Nội dung: <MÃ PHÒNG> T<MM> <YYYY>` (chỉ chữ không dấu, số, khoảng trắng — app ngân hàng hay bỏ `/`); còn lại `[]`. `invoiceMessage(invoice, payment?)` nối sau "Còn phải trả".
- Chi tiết hoá đơn tải thêm `getPaymentSettings()`: đang tải thì Sao chép tin nhắn / In khoá (title "Đang tải…"; test chờ nút bật bằng
  `enabledCopyButton()`); lỗi thì vẫn dùng được, cạnh nút có `.badge badge-muted` "Không tải được thông tin chuyển khoản". Hiện thẻ `role="region"` "Thông tin chuyển khoản" (có in)
  với đúng hai dòng đó (`.transfer-card`, khi in gọn lại), và truyền `payment` cho "Sao chép tin nhắn". Không QR, không gọi dịch vụ ngoài.
- Ô nhập ở thẻ Cài đặt có placeholder ví dụ và bị khoá khi đang lưu.
- In: khung nội dung trong `App` có class `.app-main`; `@media print` bỏ `padding-left` (chỗ của sidebar).

## Xuất báo cáo & nhắc việc (Đợt 12)

- **CSV:** `src/lib/csv.ts` — `toCsv(rows, columns)` (`{ header, value(row) }`): BOM UTF-8, dòng nối `\r\n`, ô có `,` `"` xuống dòng / khoảng trắng
  đầu-cuối thì bọc `"…"` (`"` nhân đôi); ô **chữ** bắt đầu bằng `= + - @` / tab / CR thêm `'` (chống CSV injection) — trừ ô giống SĐT / CCCD
  (`/^\+?[0-9 ]+$/`, vd `+84901…`). Số (tiền VND) là số nguyên (số lẻ làm tròn, NaN / Infinity → ô trống), số âm không bị chặn;
  ngày `csvDate` → `yyyy-MM-dd` (không nhầm ngày / tháng giữa các vùng). `downloadCsv(filename, text)`: Blob + `<a download>` tạm, thu hồi URL ở lượt sau.
  **Mở bằng Excel:** dùng Data → From Text/CSV (đặt cột SĐT / CCCD là Text) — mở thẳng file thì Excel có thể bỏ số 0 đầu của SĐT. Không xuất `="0…"`
  (làm hỏng file với chương trình đọc CSV khác).
  Nội dung từng file là hàm thuần trong `src/lib/exports.ts` (`invoicesCsv`, `expensesCsv`, `residentsCsv`, `vehiclesCsv`).
- Nút `<ExportCsvButton>` ("Xuất CSV", `.btn-secondary` + `Download`; rỗng → `disabled` + `title` giải thích) ở Hoá đơn (`hoa-don-YYYY-MM.csv`:
  tải chi tiết từng hoá đơn lúc bấm để tách điện / nước / tiền phòng / phí khác / phí gửi xe — phí xe = dòng `FIXED_FEE` mô tả "Gửi xe máy|xe đạp|ô tô|xe"
  + hết chuỗi hoặc biển số, đúng nhãn `VehicleFeeService.describe` — đoán theo chữ vì hoá đơn không lưu nguồn phí: phí chung đặt tên kiểu "Gửi xe 12"
  sẽ bị tính là phí xe), Thu chi (`thu-chi-YYYY-MM.csv`: khoản chi + khối Tiền đã thu / Tổng chi / Lãi lỗ, hoá đơn tải lúc bấm; nút bật cả khi tháng
  không có khoản chi — không có cả chi lẫn tiền đã thu thì báo lỗi, không tải file), Người đang ở / Xe trong trọ (`nguoi-dang-o-<hôm nay>.csv`, `xe-trong-tro-<hôm nay>.csv`, đúng các dòng sau bộ lọc).
  Test trang `vi.mock('../lib/csv')` thay `downloadCsv` bằng `vi.fn()` rồi so tên file + nội dung.
- **In danh sách phòng:** nút "In danh sách" (`Printer`) ở trang Phòng tải hợp đồng ACTIVE (tên người thuê), vẽ bảng `.print-only` (Phòng, Tình trạng,
  Người thuê, Tiền phòng; ẩn trên màn hình), bảng màn hình thành `.no-print`, rồi `window.print()`. `afterprint` hoặc danh sách tải lại thì bỏ
  bản in, nên lần in sau luôn tải lại tên người thuê.
- **Nhắc việc:** `<ReminderCenter>` (chuông `Bell` cạnh ô tìm, badge `bg-danger text-surface`, `aria-label` "Nhắc việc (N việc)") mở `Popover`
  (`className="reminder-panel"`, `role="dialog"` "Nhắc việc"; focus vào nút Đóng, Escape / bấm ngoài đóng và trả focus về chuông; dưới 640px là tấm
  rộng hết màn hình ở mép dưới — `!important` thắng top/left inline của Popover, cuộn trong tấm, đáy chừa 1rem + vùng an toàn). Hàm thuần
  `src/lib/reminders.ts` → 5 nhóm: hoá đơn chưa thu **quá hạn** (tháng hoá đơn < **tháng cần chốt** `billingPeriodOf(today)` = tháng trước, nên hoá đơn
  vừa lập cho tháng trước không làm chuông kêu; nguồn: `/api/invoices?period=` của tháng cần chốt + 6 tháng trước nó (`overdueWindow`), chỉ phòng
  `hasDebt` có nợ ngoài các tháng đó mới hỏi `/api/invoices/room/{id}` — `roomsNeedingHistory`) → Chi tiết phòng đúng tháng; hợp đồng còn ≤ 30 ngày /
  quá hạn (`expiringContracts`) → Chi tiết phòng; tạm trú (`residencesToRenew`) → Hồ sơ; phiếu sửa chữa chưa xong > 7 ngày → trang Sửa chữa mở phiếu;
  chưa nhập chỉ số của tháng cần chốt (`buildTodo(...).missingReadings`) → Chi tiết phòng tháng đó. Nhóm rỗng ẩn; mỗi nguồn lỗi chỉ hiện
  "Không tải được: …" trong nhóm của nó; lỗi bất ngờ khi tải hiện ở đầu panel (cờ đang tải luôn được trả).
  Tải khi app mở (để badge có số); `App` truyền `refreshKey` (trang / phòng + tháng / hồ sơ / phiếu sửa chữa) — đổi thì tải lại sau 400ms
  (`REMINDERS_REFRESH_DEBOUNCE_MS`); mở panel hoặc quay lại cửa sổ (`focus`) tải nếu đã quá 60 giây (`REMINDERS_STALE_MS`).
  Chọn một việc: phòng / sửa chữa → focus tới `h1` của trang mới (`main h1`, thêm `tabindex=-1`); hồ sơ tự nhận focus.
  `App.openRoomFromReminder` đóng hồ sơ, giữ `callerPeriod`.
  Tổng quan giữ nguyên Việc cần làm riêng.

## Báo cáo năm (Đợt 13)

- Trang `ReportsPage` (PageKey `reports`, menu "Báo cáo" icon `ChartColumn`, cuối nhóm Hằng tháng). Một lời gọi `getYearlyReport(year)`
  (`src/api/reports.ts`, `GET /api/reports/yearly?year=`) — mọi con số do backend gộp, trang **không** tự cộng lại. Hàm thuần `src/lib/reports.ts`
  (`monthLabel` 'T3', `revenueMonths`, `sortRooms`, `yearOptions`, `isEmptyReport`, `REPORT_MIN_YEAR`/`MAX` = 2000/2100 như backend).
- Chọn năm: nút "Năm trước" / "Năm sau" (icon, `aria-label`) + `<select>` nhãn "Năm" (năm sau → 10 năm trước, luôn có năm đang chọn), mặc định năm nay;
  prop `initialYear` cho test. Đổi năm: `setReport(null)` rồi tải lại, kết quả cũ bị bỏ (cờ `cancelled`).
- `Stat` đã tách ra `src/components/Stat.tsx` (Tổng quan và Báo cáo dùng chung). 5 ô trong `.stat-grid stat-grid-5` (điện thoại 1 + 2 + 2, từ 640px 3 + 2,
  từ 1280px lưới 10 cột, 5 ô một hàng) — `.stat-grid` thường vẫn dành cho đúng 7 ô của Tổng quan.
- Biểu đồ (mỗi biểu đồ một trục): Doanh thu theo tháng dùng lại `RevenueChart` (prop mới `label` cho nhãn trục, `current` giờ tuỳ chọn);
  "Chi phí và lãi / lỗ" và "Lấp đầy theo tháng" dùng `<MonthBarChart series months format formatTick? label max? unit? tableCaption>`
  (`src/components/MonthBarChart.tsx`): cột cạnh nhau, cột âm đi xuống từ vạch 0 (`.chart-zero`), chú giải khi ≥ 2 chuỗi — một chuỗi thì chỉ có hàng `.chart-legend` ghi đơn vị
  (prop `unit`, mặc định `'%'`, `aria-hidden`, không ô màu) để thẻ biểu đồ cao bằng các thẻ có chú giải, chú thích khi rê chuột / focus,
  `role="img"` + `aria-label` mỗi tháng, bảng trong "Xem bảng số liệu". Trục: `niceMax` / `axisBounds` trong `src/lib/chart.ts`.
  Màu `--chart-expense` (#6a4ce2 / tối #9887ef) và `--chart-profit` (#0a8a6e / tối #14a88a), đã qua validator dataviz (thẻ sáng #fcfcfd / tối #202934:
  CVD ΔE 21.5 / 14.9, thường 27.9 / 23.3, đều ≥ 3:1); lấp đầy dùng `bg-primary`. Cả năm không có chi lẫn thu → câu `.empty-state` thay biểu đồ chi phí.
- Năm trống (`isEmptyReport`: không hoá đơn, khoản chi, phòng có người thuê) → `.empty-state` thay các biểu đồ, nút CSV bảng tháng khoá.
- Bảng "Theo phòng": sắp theo Phòng / Đã thu / Còn nợ (`sortRooms(rooms, key, direction)`; mặc định Đã thu giảm dần; tiêu đề cột = chữ + nút icon
  `Sắp xếp theo …` — cột đang sắp thì đổi chiều, cột khác thì tiền cao trước / mã A → Z; `aria-sort` trên `th`), mã phòng là `RoomLink`; điện thoại thành thẻ.
  Dưới 640px thead là sr-only nên nút sắp xếp `max-sm:hidden` (không focus được) và đầu thẻ có ô chọn "Sắp xếp" (`sm:hidden`, 6 cách).
- Tháng chưa tới (`occupancyPercent: null` từ backend): `MonthBarChart` nhận giá trị `null` → không vẽ cột, chú thích / nhãn đọc "chưa tới", bảng "—"
  (+ sr-only "chưa tới"), CSV ô trống. Ghi chú ô Lấp đầy TB: "các tháng đã bắt đầu".
- Trục `MonthBarChart`: toàn số âm thì chỉ một nhãn "0" (vạch 0 ở trên cùng); có phần âm thì đáy có nhãn mốc âm.
- **Đợt 18 (nhãn trục):** nhãn trục y (`.chart-tick`) nằm trong lề trái riêng của khung (`.chart-plot` và `.chart-labels` cùng `ml-11`), canh giữa theo vạch
  (`right-full -translate-y-1/2`) — không đè cột T1 hay nhãn tháng (dùng chung cho `RevenueChart`). `axisBounds` giữ mỗi phía ≥ 1/5 phía kia
  (`MIN_AXIS_SIDE_SHARE`, làm tròn 1-2-5): vạch 0 cách hai đầu ≥ 1/6 khung nên nhãn "0" không chạm nhãn mốc trên / dưới (vd lỗ nhỏ cạnh lãi 50 Tr → đáy −10 Tr).
  Chú thích cột neo theo **một phần ba** (`tipAnchor(index, count)`: trái / giữa / phải) — neo theo nửa làm ô của cột giữa tràn mép phải trên điện thoại.
- Năm mặc định theo giờ Việt Nam (`yearInVietnam`, `Intl` `timeZone: 'Asia/Ho_Chi_Minh'`), cùng múi giờ với Clock của backend.
  Tải lỗi: hộp `role="alert"` có nút "Thử lại" (tải lại cùng năm).
- CSV: `bao-cao-thang-YYYY.csv` (`yearlyMonthsCsv`, dòng kiểu `YearlyCsvRow`: 12 tháng + dòng "Cả năm YYYY", lấp đầy = trung bình, ô số phòng trống) và
  `bao-cao-phong-YYYY.csv` (`yearlyRoomsCsv`, đúng thứ tự đang hiện), trong `src/lib/exports.ts`.
- Giới hạn đã biết: số phòng mỗi tháng là số phòng **hiện tại** (do backend); ngày "hôm nay" ở các trang khác vẫn theo giờ máy.

## Giấy tờ: ảnh CCCD, hợp đồng giấy (Đợt 14)

- API `src/api/documents.ts` (`listDocuments(owner, id)`, `uploadDocument(owner, id, kind, file)` gửi `FormData`, `deleteDocument`, `documentContentUrl(id)`;
  `owner` = `'tenants' | 'contracts'`). `apiFetch` **không** đặt `Content-Type: application/json` khi body là `FormData` (trình duyệt tự thêm boundary).
- Hàm thuần `src/lib/documents.ts`: `checkDocumentFile` (cùng giới hạn backend: JPG / PNG / WebP / PDF theo `file.type`, ≤ 5 MB, không rỗng — câu lỗi giống hệt server),
  `formatFileSize` (`1,2 MB`), `DOCUMENT_KIND_LABELS`, `DOCUMENT_ACCEPT`. Backend mới là chốt chặn thật (magic bytes).
- `<DocumentsPanel owner ownerId slots? listKinds listTitle>` (`src/components/DocumentsPanel.tsx`) tự tải; ô một tệp (`slots`, vd CCCD mặt trước / sau):
  ảnh thu nhỏ `<img src=/api/documents/{id}/content>` (PDF: icon) trong link mở tab mới `rel="noopener noreferrer"` (`Mở CCCD mặt trước`), nút
  `Tải lên|Thay <tên ô>` + IconButton `Xoá <tên ô>`; danh sách `listKinds` (link tên tệp, cỡ · ngày, `Xoá <tên tệp>`), ≥ 2 loại thì có ô chọn "Loại giấy tờ".
  Nút tải lên bấm vào `<input type="file">` ẩn (`sr-only`, `tabIndex=-1`, nhãn `Chọn tệp <tên>`). Xoá hỏi `confirm('Xoá X? Tệp sẽ bị xoá hẳn.')`.
  Đang xử lý thì khoá nút (+ `role="status"` sr-only); lỗi máy / server hiện `role="alert"` trong khung. Bố cục bằng utility Tailwind, không thêm CSS.
- Nơi dùng: Hồ sơ người thuê (khu "Giấy tờ" ngay sau thông tin cá nhân); trang Hợp đồng — IconButton `Giấy tờ hợp đồng <PHÒNG>` (`FileText`, cạnh mã phòng)
  mở `Modal` "Hợp đồng giấy — phòng X" (`CONTRACT_SCAN` + `OTHER`). Xoá người thuê: confirm nói xe và giấy tờ cũng bị xoá.
- Test: `userEvent.upload` mặc định lọc theo `accept` — muốn thử tệp sai loại thì `userEvent.setup({ applyAccept: false })`.
- **Sửa sau review (Đợt 14):** `apiFetch` gửi `X-Requested-With: rental-room` cho mọi lệnh **không phải GET** (backend chặn CSRF ở endpoint giấy tờ).
  Vite proxy trỏ `http://127.0.0.1:8080` (backend chỉ nghe IPv4 loopback; `localhost` trên Windows có thể ra `::1`).
  `documentFileType(file)`: `file.type` rỗng thì đoán theo đuôi (.jpg/.jpeg/.png/.webp/.pdf) và `DocumentsPanel` tạo lại `File` với loại đó trước khi gửi
  (server so Content-Type với magic bytes); HEIC / HEIF → "Ảnh HEIC chưa hỗ trợ — hãy chụp/xuất ra JPG". Thao tác xong mà tải lại lỗi → alert
  "Đã lưu / Đã xoá nhưng không tải lại được danh sách: …" + nút "Tải lại danh sách".

## Ảnh đồng hồ điện nước (Đợt 16)

- `ReadingRow.readingId` (null khi chưa lưu) + `photoCount`; `DocumentKind` thêm `METER_ELECTRICITY` / `METER_WATER`; `DocumentOwner` thêm `'readings'`
  (`/api/readings/{readingId}/documents`). `src/lib/documents.ts`: `METER_PHOTO_ACCEPT` (`image/jpeg,image/png,image/webp`), `meterPhotoFileType`,
  `checkMeterPhotoFile` (như `checkDocumentFile` nhưng PDF / loại khác → "Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP", câu giống server).
- `DocumentsPanel` thêm prop: `photosOnly` (accept ảnh + `capture="environment"` — điện thoại mở máy ảnh), `readOnly` (không nút tải lên / thay / xoá,
  ô trống "Chưa có ảnh"), `slotNames` (`label` = tên đọc dùng trong nút / alt, `heading` = chữ ngắn trên ô), `onCountChange`; `listKinds` rỗng = không có danh sách.
- `<MeterPhotos readingId roomCode locked onCountChange?>`: hai ô "Điện" / "Nước", tên đọc `ảnh đồng hồ điện phòng P06` (nút `Tải lên|Thay|Xoá ảnh đồng hồ điện phòng P06`,
  ảnh `Ảnh đồng hồ điện phòng P06`, link `Mở …` tab mới `noopener noreferrer`). `readingId` null → "Lưu chỉ số trước rồi thêm ảnh"; `locked` → "Đã lập hoá đơn — ảnh chỉ xem".
- Trang Chỉ số: cột "Ảnh" (một IconButton `Camera` + số ảnh, tên `Ảnh đồng hồ phòng P06 (2 ảnh)`) mở `Modal` "Ảnh đồng hồ — phòng X tháng MM/yyyy"; số ảnh trong dòng
  cập nhật qua `onCountChange`. Bảng vẫn vừa 1366px; điện thoại là một dòng "Ảnh" trong thẻ.
- Chi tiết phòng: khối "Ảnh đồng hồ" ngay dưới ô chỉ số (bước 1). Chi tiết hoá đơn: `<InvoiceMeterPhotos roomCode period>` tìm dòng trong `GET /api/readings?period=`,
  có ảnh thì hiện thẻ "Ảnh đồng hồ" chỉ xem (`no-print`), không có / lỗi thì không hiện gì.
