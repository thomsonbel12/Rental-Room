# Giao diện mới: sidebar + kính mờ xanh ngọc — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Plan gồm hai phần.
- **Phần 1 (Task 1–3):** làm lại toàn bộ giao diện frontend: menu dạng sidebar (ngăn kéo trên điện thoại), phong cách kính mờ (glassmorphism) tông xanh lá ngọc, có nút bật/tắt giao diện tối, viết bằng Tailwind CSS.
- **Phần 2 (Task 4–6):** trang **Chi tiết phòng** gom mọi việc của một phòng vào một chỗ: thông tin, nhập chỉ số tháng, tạm tính, lập hoá đơn, thu tiền và lịch sử hoá đơn. Các trang nhập riêng vẫn giữ nguyên.

**Architecture:** Tailwind 4 qua plugin Vite. Màu được khai báo bằng biến CSS ngữ nghĩa (`--ink`, `--glass`…) trong `:root`, và `[data-theme='dark']` ghi đè các biến đó. `@theme inline` biến chúng thành utility Tailwind (`text-ink`, `bg-glass`…). Các class sẵn có (`.card`, `.btn-primary`, `.table-responsive`…) **giữ nguyên tên**, được viết lại bằng `@apply` trong `@layer components`, nên các trang gần như không phải sửa. Khung mới (sidebar, thanh trên, ngăn kéo) dùng utility trực tiếp trong JSX.

**Tech Stack:** React 19, TypeScript 7, Vite 8, Vitest 5 + Testing Library; thêm `tailwindcss` + `@tailwindcss/vite` 4.3.x, `lucide-react` 1.x, `@fontsource/be-vietnam-pro` 5.x.

**Spec:** Không có file spec riêng. Các quyết định user đã xác nhận ngày 2026-12-08 nằm ở mục "Quyết định thiết kế" bên dưới, và đó là căn cứ cho plan.

## Quyết định thiết kế (user đã xác nhận)

- Bảng màu **xanh lá ngọc** (jade); nền chuyển màu nhẹ; khung kính mờ.
- **Sidebar cố định** bên trái khi màn hình ≥ 1024px. Dưới 1024px dùng **ngăn kéo trượt**: nút ☰ ở thanh trên, có lớp phủ mờ, chọn mục xong thì tự đóng.
- **Dark mode có nút bật/tắt** trong sidebar và nhớ lựa chọn bằng localStorage. Lần đầu mở app thì theo cài đặt của máy.
- Thêm **lucide-react** (icon), **Be Vietnam Pro** (font, cài offline qua @fontsource) và **Tailwind**.
- Tailwind dùng **cách kết hợp**: giữ tên class chung (định nghĩa bằng `@apply`), còn layout mới dùng utility.
- Thứ tự menu (do người lập plan chọn, user duyệt khi review plan):
  - nhóm "Quản lý": Phòng, Người thuê, Hợp đồng;
  - nhóm "Hằng tháng": Chỉ số điện nước, Hoá đơn;
  - cuối sidebar: Cài đặt và nút giao diện tối.
  - Trang mặc định vẫn là Phòng.

## Global Constraints

- Chữ hiển thị bằng tiếng Việt; tên biến, hàm, class bằng tiếng Anh.
- Không đổi API, `src/api/`, `src/lib/format.ts` và logic các trang. 50 test hiện có phải pass mà **không sửa assertion**. Riêng `App.test.tsx` được thêm test mới.
- Phải dùng đúng các tên class đang có trong JSX:
  - `.card`, `.page-header`, `.form-grid`, `.fee-row`, `.field`, `.filter`, `.form-actions`, `.actions`
  - `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`
  - `.alert-error`, `.alert-warning`, `.alert-success`
  - `.badge`, `.badge-success`, `.badge-muted`
  - `.table-responsive` (gồm `td[data-label]`, `td.actions`, `td.totals`, `tfoot`), `.num`, `.invoice-detail`, `.no-print`
  - `.app-header`, `.app-title` và `.app-main` bị bỏ cùng `App.tsx` cũ.
- Mobile-first:
  - Bảng chuyển sang dạng thẻ dưới **640px** (`sm`), như hiện nay.
  - Sidebar cố định từ **1024px** (`lg`).
  - Input/select có cỡ chữ ≥ 16px.
  - Ô bấm cao ≥ 44px.
- Tương phản chữ ≥ 4.5:1 (WCAG AA) ở cả hai theme, đo trên nền `--glass-strong` đặt chồng lên `--bg`.
- Bản in (hoá đơn): nền trắng, chữ đen, không blur, không bóng, không sidebar/thanh trên/nút. Luôn in kiểu sáng kể cả khi đang ở dark mode.
- Hiệu ứng chuyển động chỉ dùng cho ngăn kéo (trượt và mờ lớp phủ, 200ms ease-out) và tắt khi `prefers-reduced-motion`. Không có hiệu ứng nào khác.
- Không viết nhãn IN HOA, không gắn "→" vào chữ trên nút.
- Commit không bao giờ được stage `.claude/` hoặc `.superpowers/`.

## Design tokens (giá trị chính xác)

| Biến | Sáng | Tối |
|---|---|---|
| `--bg` | `#E8F3EE` | `#0D1D18` |
| `--blob-1` | `#B5DECD` | `#174A3B` |
| `--blob-2` | `#CDE7EE` | `#12344A` |
| `--glass` (sidebar, thanh trên) | `rgb(255 255 255 / 0.62)` | `rgb(22 44 37 / 0.55)` |
| `--glass-strong` (card) | `rgb(255 255 255 / 0.82)` | `rgb(18 38 32 / 0.82)` |
| `--glass-border` | `rgb(255 255 255 / 0.75)` | `rgb(255 255 255 / 0.10)` |
| `--shadow` | `0 8px 32px rgb(22 48 42 / 0.10)` | `0 8px 32px rgb(0 0 0 / 0.35)` |
| `--ink` | `#16302A` | `#E3F1EB` |
| `--ink-muted` | `#4D6660` | `#9DB8AE` |
| `--line` | `rgb(22 48 42 / 0.12)` | `rgb(255 255 255 / 0.10)` |
| `--primary` / `--primary-hover` | `#1F7A5C` / `#17614A` | `#1F7A5C` / `#2A8C6B` |
| `--on-primary` | `#FFFFFF` | `#FFFFFF` |
| `--ring` (viền focus) | `#1F7A5C` | `#8FD1B5` |
| `--input-bg` / `--input-border` | `rgb(255 255 255 / 0.9)` / `#6B8A80` | `rgb(13 29 24 / 0.7)` / `#6F9487` |
| `--danger` / `--danger-bg` | `#B42318` / `#FDE7E4` | `#FDA29B` / `rgb(180 35 24 / 0.18)` |
| `--warning` / `--warning-bg` | `#8A4B00` / `#FEF1D6` | `#FEC84B` / `rgb(138 75 0 / 0.25)` |
| `--success` / `--success-bg` | `#17614A` / `#DDF2E8` | `#8FD1B5` / `rgb(31 122 92 / 0.25)` |

- **Font:** `'Be Vietnam Pro', system-ui, sans-serif` (400/500/600/700). `.num` dùng `tabular-nums`.
- **Cỡ chữ:** body 1rem; chữ phụ 0.875rem; h1 1.5rem (≥640px: 1.75rem), weight 600, letter-spacing −0.01em.
- **Bo góc theo cấp bậc:** sidebar/ngăn kéo 24px (`rounded-3xl`); card 16px (`rounded-2xl`); nút/input 12px (`rounded-xl`); badge `rounded-full`.
- **Độ mờ:**
  - Sidebar và thanh trên dùng `backdrop-blur-xl`; card dùng `backdrop-blur-md`. Hàng bảng không blur.
  - Fallback dùng `--glass-strong` và bỏ blur khi gặp một trong hai điều kiện:
    - `@supports not (backdrop-filter: blur(1px))`
    - `@media (prefers-reduced-transparency: reduce)`
- **Nền trang:** lớp `body::before` `position: fixed; inset: 0; z-index: -1`, gồm hai `radial-gradient` (`--blob-1` ở góc trên trái, `--blob-2` ở góc dưới phải) phủ lên `--bg`. Không dùng `background-attachment: fixed` vì iOS không hỗ trợ.

```
≥1024px                                   <1024px            ngăn kéo mở
┌──────────────────┐ ┌─────────────────┐  ┌────────────────┐ ┌──────────┬─────┐
│ ⌂ Quản lý phòng trọ│ │ Phòng   [Thêm…] │  │☰ Phòng         │ │⌂ …     ✕ │░░░░░│
│ Quản lý           │ │ ┌─────────────┐ │  ├────────────────┤ │Quản lý   │░░░░░│
│ ▣ Phòng  (đang mở) │ │ │ card / bảng │ │  │ card / bảng    │ │▣ Phòng   │░░░░░│
│ ◫ Người thuê       │ │ └─────────────┘ │  │ (dạng thẻ <640)│ │…         │░░░░░│
│ ✎ Hợp đồng         │ │                 │  │                │ │⚙ Cài đặt │░░░░░│
│ Hằng tháng        │ │                 │  └────────────────┘ │☾ Tối     │░░░░░│
│ ◔ Chỉ số điện nước │ │                 │                     └──────────┴─────┘
│ ▤ Hoá đơn          │ │                 │
│ ⚙ Cài đặt          │ │                 │
│ ☾ Giao diện tối    │ └─────────────────┘
└──────────────────┘
```

- Sidebar rộng 256px, nổi cách mép 16px.
- Nội dung `lg:pl-[288px]`, tối đa 1120px, căn trái.
- Nhãn nhóm ("Quản lý", "Hằng tháng") dùng chữ thường cỡ 0.875rem, màu `--ink-muted`.
- Mục đang mở: nền `--primary`, chữ `--on-primary`.

## Review Focus

1. **In hoá đơn khi đang ở dark mode:** người dùng chờ bản in sáng và sạch như hiện nay. Task 3 kiểm tra bằng print preview.
2. **Ngăn kéo đóng trên điện thoại:** phím Tab không được nhảy vào các nút menu đang ẩn (dùng `invisible` = visibility hidden). Task 2 kiểm tra thủ công ở 375px.
3. **localStorage bị chặn** (trình duyệt riêng tư, cookie bị tắt): app vẫn chạy và theme rơi về cài đặt của máy. Task 3 có test.
4. **Bảng rộng ở 375px** (tên người thuê dài, nhiều cột): bảng vẫn hiện dạng thẻ và không tràn ngang trong card kính. Task 1 kiểm tra thủ công.
5. **Chữ trên kính mờ phía trên vệt màu đậm nhất:** tương phản vẫn ≥ 4.5:1 ở cả hai theme. Task 1 và Task 3 đo các cặp màu trong bảng token.

---

### Task 1: Nền móng Tailwind + design system kính mờ (theme sáng)

**Files:**
- Modify: `frontend/package.json` (thêm deps; `tailwindcss`, `@tailwindcss/vite` vào devDependencies; `lucide-react`, `@fontsource/be-vietnam-pro` vào dependencies)
- Modify: `frontend/vite.config.ts` (thêm plugin `tailwindcss()` từ `@tailwindcss/vite`, đặt sau `react()`)
- Modify: `frontend/src/main.tsx` (import `@fontsource/be-vietnam-pro/400.css`, `500.css`, `600.css`, `700.css` trước `./index.css`)
- Rewrite: `frontend/src/index.css`

**Interfaces:**
- Produces:
  - Biến CSS trong bảng token (chỉ cột Sáng ở task này; khối `[data-theme='dark']` để Task 3 điền).
  - Utility `bg-glass`, `bg-glass-strong`, `border-glass-border`, `text-ink`, `text-ink-muted`, `bg-primary`, `text-on-primary`, `border-line`, `ring-ring`, sinh từ `@theme inline { --color-glass: var(--glass); … }`.
  - Variant `dark:` qua `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));`.
  - Mọi class component trong Global Constraints.

- [ ] **Step 1:** Cài gói: `npm install -D tailwindcss@^4.3 @tailwindcss/vite@^4.3` và `npm install lucide-react@^1 @fontsource/be-vietnam-pro@^5`. Đọc hướng dẫn cài Tailwind cho Vite tại tailwindcss.com/docs (mục Vite) để đối chiếu cú pháp `@import 'tailwindcss'`, `@theme inline`, `@custom-variant`.
- [ ] **Step 2:** Chạy `npm test`. Kết quả mong đợi: 50 test pass. Đây là baseline trước khi đổi CSS.
- [ ] **Step 3:** Viết lại `index.css` theo thứ tự:
  1. `@import 'tailwindcss'`
  2. `@custom-variant dark`
  3. `:root` token sáng (và khối `[data-theme='dark'] {}` rỗng, có comment "Task 3")
  4. `@theme inline` (màu + `--font-sans`)
  5. `@layer base`: body, `body::before`, h1, input/select/textarea ≥16px và cao 44px, `:focus-visible` dùng `--ring`
  6. `@layer components`: mọi class trong Global Constraints, viết bằng `@apply`, theo token, bo góc và độ mờ ở trên
  7. fallback `@supports` / `prefers-reduced-transparency`
  8. `@media print`, chép logic in hiện có: ẩn `.no-print`, tfoot dạng bảng, nền trắng, bỏ blur và bóng

  Giữ hành vi bảng hiện tại:
  - Dưới `sm`: `thead` ẩn, mỗi `tr` là một thẻ, `td::before { content: attr(data-label) }`, `td[data-label='']` không hiện nhãn, tfoot theo quy tắc mobile hiện có.
  - Từ `sm`: bảng thường, `.num` căn phải.

  Trong `App.tsx`, tạm thay `app-header`/`app-main` bằng utility tương đương (`no-print` cho header, `max-w-[1120px] p-4`). Task 2 sẽ thay hẳn phần khung.
- [ ] **Step 4:** Chạy `npm test`, `npm run build`, `npm run lint`. Kết quả mong đợi: 50 pass, build và lint sạch.
- [ ] **Step 5:** Kiểm tra mọi class dùng trong JSX đều đã được định nghĩa: `grep -rhoE 'className="[^"]*"' src --include=*.tsx` và đối chiếu với `index.css`.
- [ ] **Step 6:** Đo tương phản theme sáng cho các cặp `--ink`, `--ink-muted`, `--danger`, `--warning`, `--success`, `--primary` (dùng làm chữ) trên nền `--glass-strong` chồng lên `--bg`, và `--on-primary` trên `--primary`. Tất cả phải ≥ 4.5:1. Nếu không đạt, làm tối màu chữ và ghi lại giá trị mới trong report.
- [ ] **Step 7:** Kiểm tra trực quan bằng `npm run dev` ở 375px và 1280px trên trang Phòng, Hoá đơn và Cài đặt. Bảng ở 375px phải hiện dạng thẻ và không tràn ngang (Review Focus 4).
- [ ] **Step 8: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/vite.config.ts frontend/src/main.tsx frontend/src/index.css frontend/src/App.tsx
git commit -m "style(frontend): Tailwind glass design system with jade palette"
```

---

### Task 2: Sidebar + ngăn kéo trên điện thoại

**Files:**
- Create: `frontend/src/navigation.ts`
- Create: `frontend/src/components/Sidebar.tsx`
- Modify: `frontend/src/App.tsx`
- Test: `frontend/src/App.test.tsx` (giữ 3 test cũ, thêm test mới)

**Interfaces:**
- Consumes: utility và token từ Task 1.
- Produces:
  - `export type PageKey = 'rooms' | 'tenants' | 'contracts' | 'readings' | 'invoices' | 'settings'`
  - `export interface NavItem { key: PageKey; label: string; icon: LucideIcon }`
  - `export const navGroups: { label: string; items: NavItem[] }[]`, gồm `[{ label: 'Quản lý', items: rooms, tenants, contracts }, { label: 'Hằng tháng', items: readings, invoices }]`
  - `export const settingsItem: NavItem`
  - Nhãn giữ y như hiện nay: 'Phòng', 'Người thuê', 'Hợp đồng', 'Chỉ số điện nước', 'Hoá đơn', 'Cài đặt'.
  - Icon lucide: `DoorOpen`, `Users`, `FileText`, `Gauge`, `ReceiptText`, `Settings`; thanh trên dùng `Menu`, `X`, `House`. Nếu bản đã cài không có tên nào thì chọn icon gần nghĩa nhất và ghi vào report.
  - `export default function Sidebar(props: { current: PageKey; onNavigate: (key: PageKey) => void; onClose: () => void; footer?: ReactNode }): JSX.Element`
    - Render `<nav aria-label="Điều hướng chính">` gồm các nhóm (nhãn nhóm là `<p>`, không phải heading), `settingsItem` ở cuối và `footer` (Task 3 đặt nút theme vào đây).
    - Mỗi mục là `<button type="button">` có `aria-current="page"` khi đang mở; icon `aria-hidden`.
    - Nút `aria-label="Đóng menu"` có class `lg:hidden`.

Quy tắc của ngăn kéo (App giữ state `drawerOpen`):
- Nút ☰ `aria-label="Mở menu"`, `aria-expanded={drawerOpen}`, `aria-controls="app-sidebar"`, class `lg:hidden`.
- `<aside id="app-sidebar">`:
  - dưới `lg`, khi đóng là `-translate-x-full invisible`, khi mở là `translate-x-0 visible`;
  - từ `lg` luôn `lg:visible lg:translate-x-0`;
  - `transition` 200ms ease-out kèm `motion-reduce:transition-none`.
- Lớp phủ `aria-hidden="true"`, chỉ render khi mở, có class `lg:hidden`; bấm vào thì đóng.
- Phím Escape đóng ngăn kéo khi đang mở (listener `keydown` trên `document`, chỉ gắn khi mở). Khi đóng bằng Escape hoặc nút ✕, focus trả về nút ☰.
- Chọn một mục: đổi trang và đóng ngăn kéo.
- Thanh trên (`lg:hidden`, `no-print`, kính `bg-glass backdrop-blur-xl`, sticky top) hiện nút ☰ và tên trang đang mở.
  - Tên trang đặt trong `<span>`, **không phải heading**. Nếu là heading thì `getByRole('heading', { name: 'Hoá đơn' })` sẽ trùng với `<h1>` của trang.
- Test mới cần thêm `within` vào import từ `@testing-library/react`.
- Sidebar và thanh trên đều có `no-print`.

- [ ] **Step 1: Viết test (thêm vào `App.test.tsx`)**

```tsx
it('opens the drawer with the menu button and closes it after choosing a page', async () => {
  render(<App />)
  const menu = screen.getByRole('button', { name: 'Mở menu' })
  expect(menu).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(menu)
  expect(menu).toHaveAttribute('aria-expanded', 'true')
  await userEvent.click(screen.getByRole('button', { name: 'Hoá đơn' }))
  expect(menu).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('heading', { name: 'Hoá đơn' })).toBeInTheDocument()
  await screen.findByText('Chưa có hoá đơn tháng này')
})

it('closes the drawer with Escape and returns focus to the menu button', async () => {
  render(<App />)
  const menu = screen.getByRole('button', { name: 'Mở menu' })
  await userEvent.click(menu)
  await userEvent.keyboard('{Escape}')
  expect(menu).toHaveAttribute('aria-expanded', 'false')
  expect(menu).toHaveFocus()
  await screen.findByRole('table')
})

it('groups navigation under "Quản lý" and "Hằng tháng"', async () => {
  render(<App />)
  const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
  expect(within(nav).getByText('Quản lý')).toBeInTheDocument()
  expect(within(nav).getByText('Hằng tháng')).toBeInTheDocument()
  await screen.findByRole('table')
})
```

- [ ] **Step 2:** Chạy `npx vitest run src/App.test.tsx`. Kết quả mong đợi: 3 test mới FAIL (chưa có nút "Mở menu" và nhãn nhóm); 3 test cũ vẫn PASS.
- [ ] **Step 3:** Viết `navigation.ts` và `Sidebar.tsx`, rồi viết lại khung trong `App.tsx` theo các quy tắc trên. Cách render từng trang giữ nguyên (`page === 'rooms' && <RoomsPage />` …).
- [ ] **Step 4:** Chạy `npm test`, `npm run build`, `npm run lint`. Kết quả mong đợi: 53 pass, build và lint sạch.
- [ ] **Step 5:** Kiểm tra trực quan ở 375px, 768px và 1280px:
  - ngăn kéo trượt ra/vào;
  - bấm lớp phủ thì đóng;
  - khi ngăn kéo đóng ở 375px, Tab không đi vào menu (Review Focus 2);
  - ở 1280px sidebar luôn hiện, không có nút ☰.
- [ ] **Step 6: Commit**

```bash
git add frontend/src/navigation.ts frontend/src/components/Sidebar.tsx frontend/src/App.tsx frontend/src/App.test.tsx
git commit -m "feat(frontend): sidebar navigation with mobile drawer"
```

---

### Task 3: Giao diện tối có nút bật/tắt + cập nhật tài liệu

**Files:**
- Create: `frontend/src/lib/theme.ts`
- Test: `frontend/src/lib/theme.test.ts`
- Modify: `frontend/src/App.tsx` (state theme, truyền nút vào `footer` của Sidebar)
- Modify: `frontend/src/App.test.tsx`
- Modify: `frontend/src/index.css` (điền khối `[data-theme='dark']` theo cột Tối; print luôn dùng màu sáng)
- Modify: `frontend/index.html`
- Modify: `frontend/CLAUDE.md`

**Interfaces:**
- Produces (`src/lib/theme.ts`):
  - `export type Theme = 'light' | 'dark'`
  - `export const THEME_STORAGE_KEY = 'rental-room-theme'`
  - `export function getInitialTheme(): Theme`:
    - nếu giá trị đã lưu là `'light'` hoặc `'dark'` thì dùng giá trị đó;
    - nếu không, đọc `window.matchMedia?.('(prefers-color-scheme: dark)').matches`; nếu không đọc được thì `'light'`;
    - lỗi đọc localStorage thì bỏ qua (try/catch).
  - `export function applyTheme(theme: Theme): void`: đặt `document.documentElement.dataset.theme = theme` và lưu vào localStorage (lỗi thì bỏ qua).
- Nút theme (trong `footer` của Sidebar):
  - `<button type="button" aria-pressed={theme === 'dark'}>`, tên luôn là "Giao diện tối";
  - icon `Moon` khi đang sáng, `Sun` khi đang tối, `aria-hidden`.
- `index.html`: script inline trong `<head>`, chạy trước khi bundle tải để tránh nháy trắng. Nó đọc cùng key, rơi về `matchMedia` như trên, đặt `data-theme` và bọc toàn bộ trong try/catch.

- [ ] **Step 1: Viết test `theme.test.ts`**

```ts
afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('uses the stored theme', () => {
  localStorage.setItem(THEME_STORAGE_KEY, 'dark')
  expect(getInitialTheme()).toBe('dark')
})

it('ignores an invalid stored value and follows the system dark setting', () => {
  localStorage.setItem(THEME_STORAGE_KEY, 'purple')
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(prefers-color-scheme: dark)' }))
  expect(getInitialTheme()).toBe('dark')
})

it('defaults to light when nothing is stored and matchMedia is missing', () => {
  vi.stubGlobal('matchMedia', undefined)
  expect(getInitialTheme()).toBe('light')
})

it('does not throw when localStorage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
  expect(getInitialTheme()).toBe('light')
  expect(() => applyTheme('dark')).not.toThrow()
  expect(document.documentElement.dataset.theme).toBe('dark')
})

it('applyTheme sets data-theme on <html> and stores the choice', () => {
  applyTheme('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
})
```

Thêm vào `App.test.tsx` (afterEach dọn localStorage và `data-theme`):

```tsx
it('toggles the dark theme from the sidebar and remembers it', async () => {
  render(<App />)
  const toggle = screen.getByRole('button', { name: 'Giao diện tối' })
  expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-pressed', 'true')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('rental-room-theme')).toBe('dark')
  await userEvent.click(toggle)
  expect(document.documentElement.dataset.theme).toBe('light')
  await screen.findByRole('table')
})
```

- [ ] **Step 2:** Chạy `npx vitest run src/lib/theme.test.ts src/App.test.tsx`. Kết quả mong đợi: FAIL (chưa có module `theme`, chưa có nút).
- [ ] **Step 3:** Viết `theme.ts`.
  - Trong `App`: `const [theme, setTheme] = useState(getInitialTheme)` và `useEffect(() => applyTheme(theme), [theme])`.
  - Thêm nút vào `footer`.
  - Điền khối `[data-theme='dark']` trong `index.css`.
  - Trong `@media print`, đặt lại mọi biến màu về giá trị sáng (hoặc ghi thẳng màu trắng/đen) để bản in không phụ thuộc theme.
  - Thêm script inline vào `index.html`.
- [ ] **Step 4:** Chạy `npm test`, `npm run build`, `npm run lint`. Kết quả mong đợi: 59 pass, build và lint sạch.
- [ ] **Step 5:** Đo tương phản cho các cặp ở Task 1 Step 6, lần này theo cột Tối. Tất cả phải ≥ 4.5:1 (Review Focus 5).
- [ ] **Step 6:** Kiểm tra trực quan:
  - bật/tắt theme, tải lại trang: theme được nhớ và không nháy trắng;
  - ở dark mode, mở chi tiết một hoá đơn rồi Ctrl+P: bản in nền trắng, chữ đen, không có sidebar hay nút (Review Focus 1).
- [ ] **Step 7:** Cập nhật `frontend/CLAUDE.md`:
  - **Stack:** thêm Tailwind 4 (plugin Vite), lucide-react, Be Vietnam Pro (@fontsource).
  - **Giao diện:**
    - token là biến CSS trong `index.css`, dark mode ghi đè qua `[data-theme='dark']`;
    - class chung viết bằng `@apply` trong `@layer components`, trang mới tiếp tục dùng chúng; layout riêng thì dùng utility;
    - sidebar từ `lg` (1024px), bảng dạng thẻ dưới `sm` (640px);
    - kính mờ chỉ dùng cho sidebar, thanh trên và card, không dùng cho hàng bảng;
    - icon lucide luôn để `aria-hidden` khi đi kèm chữ.
  - Giữ dưới 200 dòng.
- [ ] **Step 8: Commit**

```bash
git add frontend/src/lib/theme.ts frontend/src/lib/theme.test.ts frontend/src/App.tsx frontend/src/App.test.tsx frontend/src/index.css frontend/index.html frontend/CLAUDE.md
git commit -m "feat(frontend): dark theme toggle remembered across visits"
```

---

# Phần 2 — Trang Chi tiết phòng

## Quyết định (user đã xác nhận ngày 2026-12-08)

- **Dịch vụ giữ là phí chung** (khai báo ở Cài đặt). Trang phòng chỉ hiện các phí này trong phần tạm tính, kèm nút "Sửa phí ở Cài đặt". Phần phí không đổi backend.
- **Lập hoá đơn và thu tiền được cho riêng một phòng.** API lập hoá đơn nhận thêm `roomId` (tuỳ chọn) và dùng chung logic cũ.
- **Có lịch sử hoá đơn của phòng** qua API mới `GET /api/invoices/room/{roomId}`, mới nhất trước.
- **Vào trang phòng từ 4 nơi:** bấm mã phòng ở các trang Phòng, Chỉ số điện nước, Hoá đơn và Hợp đồng.
- Các trang nhập riêng (Chỉ số, Hoá đơn…) **giữ nguyên**.

## Global Constraints (bổ sung)

- Đổi DTO backend thì cập nhật `src/api/types.ts` **trong cùng commit** (theo CLAUDE.md gốc).
- Tiền là số nguyên VND (`long` ở backend, `number` ở frontend). Tiền điện bằng (chỉ số mới − chỉ số cũ) × đơn giá; tiền nước tính tương tự.
- Backend theo `backend/CLAUDE.md`:
  - service test dùng `@SpringBootTest` + `@Transactional`;
  - thông báo lỗi bằng tiếng Việt;
  - không sửa migration đã chạy (phần này không cần migration).
- Tạm tính ở frontend **chỉ để xem trước**. Số tiền chính thức luôn là số trên hoá đơn do backend tính.
- Không thêm router. Điều hướng vẫn bằng state trong `App`.

## Review Focus (bổ sung)

1. **Phòng không có hợp đồng trong tháng đang xem** (phòng trống, hoặc hợp đồng đã kết thúc trước tháng đó): `GET /api/readings` không trả dòng cho phòng này.
   - Trang phải hiện "Tháng này phòng không có hợp đồng, không cần nhập chỉ số" và ẩn nút "Lập hoá đơn".
   - Test ở Task 5.
2. **Chỉ số mới nhỏ hơn chỉ số cũ:** không hiện tạm tính ("Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ"). Nếu vẫn bấm lưu, hiện lỗi `message` của backend. Test ở Task 5.
3. **Đổi tháng khi đang lưu chỉ số:** kết quả lưu của tháng cũ không được ghi đè lên màn hình tháng mới. Dùng cùng kiểu chặn bằng ref đang có ở ReadingsPage. Test ở Task 5.
4. **Lập hoá đơn cho phòng nhưng hoá đơn tháng đó vừa được lập ở trang Hoá đơn:** backend trả `skipped` với lý do "Đã có hoá đơn". Trang hiện lý do đó và tải lại lịch sử. Test ở Task 5.
5. **Thu tiền xong:** cả phần "Hoá đơn tháng" lẫn bảng lịch sử đều đổi sang "Đã thu" mà không cần tải lại trang. Test ở Task 5.

---

### Task 4: Backend: lập hoá đơn cho một phòng, lịch sử hoá đơn theo phòng

**Files:**
- Modify: `backend/src/main/java/com/example/rentalroom/invoice/dto/GenerateInvoicesRequest.java`
- Modify: `backend/src/main/java/com/example/rentalroom/invoice/dto/InvoiceSummary.java`
- Modify: `backend/src/main/java/com/example/rentalroom/invoice/InvoiceRepository.java`
- Modify: `backend/src/main/java/com/example/rentalroom/invoice/InvoiceService.java`
- Modify: `backend/src/main/java/com/example/rentalroom/invoice/InvoiceController.java`
- Modify: `frontend/src/api/types.ts`, `frontend/src/api/invoices.ts`
- Test: `backend/src/test/java/com/example/rentalroom/invoice/InvoiceServiceTest.java`, `InvoiceControllerTest.java`

**Interfaces:**
- Produces (backend):
  - `record GenerateInvoicesRequest(@NotNull(message = "Chưa chọn tháng") YearMonth period, Long roomId)`. `roomId` có thể null; null nghĩa là mọi phòng, như cũ.
  - `record InvoiceSummary(Long id, Long roomId, String roomCode, String tenantName, YearMonth period, long total, InvoiceStatus status)`. Thêm `roomId` ở vị trí thứ 2.
  - `InvoiceService.generate(YearMonth period, Long roomId)`:
    - khi `roomId != null`, chỉ xét phòng đó;
    - phòng không tồn tại thì báo 404 "Không tìm thấy phòng", tra bằng `roomRepository.findById(...)`, **không** qua `RoomService`. Lý do: tránh bẫy rollback-only đã ghi trong javadoc;
    - thứ tự kiểm tra và lý do `skipped` giữ y như cũ.
  - `InvoiceRepository.findAllByRoomIdOrderByPeriodDesc(Long roomId): List<Invoice>`
  - `InvoiceService.listByRoom(Long roomId): List<InvoiceSummary>`: phòng không tồn tại thì báo 404 "Không tìm thấy phòng".
  - `GET /api/invoices/room/{roomId}` → 200 kèm `InvoiceSummary[]`, mới nhất trước.
- Produces (frontend):
  - `InvoiceSummary.roomId: number`
  - `GenerateInvoicesRequest.roomId?: number`
  - `generateInvoices(period: Period, roomId?: number)`: chỉ gửi `roomId` khi có
  - `listRoomInvoices(roomId: number): Promise<InvoiceSummary[]>`

- [ ] **Step 1: Viết test (backend)**, theo dữ liệu mẫu sẵn có trong `InvoiceServiceTest`:
  - `generateForOneRoomOnlyBillsThatRoom`: 2 phòng đều đủ điều kiện, gọi `generate(period, roomA.id)`. Kết quả `created` có đúng 1 phần tử (roomA), `skipped` rỗng, và phòng B chưa có hoá đơn.
  - `generateForOneRoomReportsWhySkipped`: phòng A đã có hoá đơn. Kết quả `created` rỗng, `skipped` = `[("A", "Đã có hoá đơn")]`.
  - `generateForUnknownRoomThrowsNotFound`: kiểm tra `BusinessException` với message "Không tìm thấy phòng".
  - `listByRoomReturnsNewestFirstWithRoomId`: hai hoá đơn tháng 10 và 11. Thứ tự trả về là 11 rồi 10, `roomId` đúng.
  - `InvoiceControllerTest`:
    - `POST /api/invoices/generate` với body `{"period":"2026-11","roomId":5}` gọi `generate(2026-11, 5L)`;
    - `GET /api/invoices/room/5` → 200 và JSON có `roomId`;
    - sửa fixture `new InvoiceSummary(...)` cũ cho có thêm `roomId` (sửa fixture, không sửa assertion).
- [ ] **Step 2:** Chạy `cd backend && ./mvnw test -Dtest='Invoice*Test'`. Kết quả mong đợi: các test mới FAIL hoặc không biên dịch được.
- [ ] **Step 3:** Cài đặt theo Interfaces. Trong `generate`, lấy danh sách phòng là `List.of(room)` khi có `roomId`, ngược lại `findAllByOrderByCodeAsc()`; vòng lặp giữ nguyên.
- [ ] **Step 4:** Cập nhật `types.ts` và `invoices.ts`. Sửa các fixture `InvoiceSummary` trong test frontend cho có thêm `roomId`, để `npm run build` (tsc) pass.
- [ ] **Step 5:** Chạy toàn bộ: `./mvnw test` (khoảng 126 test, 0 lỗi) và `npm test`, `npm run build`, `npm run lint` ở frontend.
- [ ] **Step 6: Commit**

```bash
git add backend/src frontend/src/api frontend/src/pages/*.test.tsx
git commit -m "feat(invoice): generate for one room and list invoices by room"
```

---

### Task 5: Trang Chi tiết phòng

**Files:**
- Create: `frontend/src/pages/RoomDetailPage.tsx`
- Create: `frontend/src/lib/estimate.ts`
- Test: `frontend/src/pages/RoomDetailPage.test.tsx`, `frontend/src/lib/estimate.test.ts`
- Modify: `frontend/src/index.css` (thêm `.link-button`: nút trông như link, màu `--primary`, gạch chân khi hover, focus ring, ô bấm ≥ 44px trên mobile; thêm `.steps`: danh sách có số thứ tự cho 3 bước của tháng)

**Interfaces:**
- Consumes:
  - `listRooms`, `listContracts('ACTIVE')`, `listReadings(period)`, `saveReading`
  - `getBillingSettings`
  - `generateInvoices(period, roomId)`, `listRoomInvoices`, `payInvoice`
  - component `InvoiceDetail({ invoiceId, onBack })`
  - `formatVnd`, `formatPeriod`, `formatDate`, `isValidPeriod`, `previousPeriod`
- Produces:
  - `export interface Estimate { electricity: number; water: number; fees: FeeItem[]; rent: number; total: number }`
  - `export function estimateBill(input: { previousElectricity: number; previousWater: number; electricity: number; water: number; settings: BillingSettingsResponse; rent: number }): Estimate | null`:
    - trả `null` khi chỉ số mới nhỏ hơn chỉ số cũ;
    - tính tiền bằng phép nhân và cộng số nguyên.
  - `export default function RoomDetailPage(props: { roomId: number; initialPeriod?: Period; onBack: () => void; onOpenSettings: () => void }): JSX.Element`

Bố cục, từ trên xuống. Mọi khối dùng `.card`; tháng mặc định là `initialPeriod ?? previousPeriod()`.
1. **`.page-header`**
   - `<h1>Phòng {code}</h1>`;
   - nút "Quay lại" (`btn btn-secondary`);
   - ô chọn tháng `type="month"`, nhãn "Tháng", chỉ nhận giá trị qua `isValidPeriod`.
2. **Thông tin phòng**
   - Có hợp đồng ACTIVE:
     - giá phòng theo hợp đồng;
     - badge "Đang thuê" (`badge-success`);
     - tên người thuê, ngày bắt đầu (`formatDate`), tiền cọc.
   - Không có hợp đồng ACTIVE:
     - badge "Trống" (`badge-muted`);
     - giá phòng của phòng;
     - dòng "Phòng đang trống. Tạo hợp đồng ở trang Hợp đồng."
3. **Tháng {MM/yyyy}**: danh sách `.steps` gồm 3 bước có thứ tự.
   - **Bước "Chỉ số điện nước"**
     - Hiện chỉ số cũ và hai ô nhập "Chỉ số điện mới", "Chỉ số nước mới" (giá trị đầu là số đã lưu, nếu có), cùng nút "Lưu chỉ số".
     - Kiểm tra dữ liệu giống ReadingsPage:
       - số nguyên không âm, nếu không báo "Chỉ số phải là số nguyên không âm";
       - phải nhập đủ hai ô, nếu không báo "Nhập đủ chỉ số điện và nước".
     - Hiện `warnings` dưới dạng `.alert-warning`; lỗi API dưới dạng `.alert-error` hiện `message`.
     - Khi `locked`: ô nhập bị disabled, kèm dòng "Đã có hoá đơn tháng này, không sửa được chỉ số".
   - **Bước "Tạm tính"**
     - Bảng `.table-responsive` gồm Tiền phòng, Tiền điện (số dùng × đơn giá), Tiền nước, mỗi phí chung một dòng, và dòng Tổng.
     - Kèm dòng chú thích "Tạm tính, số tiền chính thức nằm trên hoá đơn" và nút `.link-button` "Sửa phí ở Cài đặt" (gọi `onOpenSettings`).
     - Chưa đủ chỉ số hợp lệ: "Nhập chỉ số để xem tạm tính". Chỉ số mới nhỏ hơn chỉ số cũ: "Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ".
   - **Bước "Hoá đơn"**
     - Đã có hoá đơn tháng này (tìm trong lịch sử theo `period`):
       - hiện tổng tiền và badge "Đã thu" hoặc "Chưa thu";
       - nút "Xem hoá đơn" mở `InvoiceDetail` ngay trong trang;
       - nút "Thu tiền" khi `UNPAID`, xác nhận bằng `window.confirm` với nội dung y như InvoicesPage: `Xác nhận đã thu {formatVnd(total)} của phòng {code} tháng {MM/yyyy}?`.
     - Chưa có hoá đơn: nút "Lập hoá đơn".
       - Nút bị disabled khi chưa lưu chỉ số tháng này; bên cạnh có lý do "Lưu chỉ số trước khi lập hoá đơn".
       - Bấm nút thì gọi `generateInvoices(period, roomId)`. Nếu `skipped` có phần tử thì hiện `.alert-error` với "{reason}"; nếu không thì tải lại lịch sử.
   - Không có dòng chỉ số cho phòng trong tháng: thay cả 3 bước bằng "Tháng này phòng không có hợp đồng, không cần nhập chỉ số".
4. **Lịch sử hoá đơn**
   - Bảng `.table-responsive` gồm cột Tháng, Tổng tiền (`.num`), Trạng thái và cột thao tác "Xem". Mỗi `td` có `data-label`.
   - Bảng rỗng thì hiện "Phòng chưa có hoá đơn nào".

- [ ] **Step 1: Viết test.**
  - `estimate.test.ts`:
    - với prev 100/10, mới 150/15, giá 3500/15000, phí `[{ name: 'Rác', amount: 20000 }]`, rent 2_500_000 → `{ electricity: 175000, water: 75000, rent: 2500000, total: 2770000 }`;
    - chỉ số mới nhỏ hơn cũ → `null`;
    - chỉ số mới bằng cũ → tiền điện 0.
  - `RoomDetailPage.test.tsx` (dùng `mockApi`, `sentBody`, `cellLabelsMatchHeaders` từ `testUtils.ts`; P101, id 1, tháng 2026-11):
    - `shows the active tenant and contract info`: có heading "Phòng P101", "Đang thuê" và tên người thuê.
    - `shows a vacant room`: không có hợp đồng ACTIVE → hiện "Trống" và câu hướng dẫn.
    - `hides the monthly steps when the room has no contract that month`: `GET /api/readings?period=2026-11` trả `[]` → hiện "Tháng này phòng không có hợp đồng, không cần nhập chỉ số", không có nút "Lập hoá đơn" (Review Focus 1).
    - `saves readings for this room`: nhập 150/15 → `PUT /api/readings/1/2026-11` với body `{ electricity: 150, water: 15 }`.
    - `rejects decimal readings without calling the API`: nhập "150.5" → "Chỉ số phải là số nguyên không âm", không có lời gọi PUT.
    - `shows the estimate from the typed readings`: hiện `formatVnd(175000)`, `formatVnd(75000)`, "Rác", `formatVnd(2770000)`.
    - `explains a reading lower than the previous one`: hiện "Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ" (Review Focus 2).
    - `ignores a save that finishes after the month changed`: PUT treo bằng promise; đổi tháng sang 2026-10 rồi mới resolve; màn hình tháng 10 không hiện kết quả của tháng 11 (Review Focus 3).
    - `locks inputs when the month already has an invoice`: `locked: true` → hai ô nhập disabled.
    - `generates the invoice for this room only`:
      - body gửi đi là `{ period: '2026-11', roomId: 1 }`;
      - khi `skipped: [{ roomCode: 'P101', reason: 'Đã có hoá đơn' }]` thì hiện "Đã có hoá đơn" và gọi lại `GET /api/invoices/room/1` (Review Focus 4).
    - `pays after confirmation and updates the status everywhere`:
      - `confirm` → true thì gọi `POST /api/invoices/7/pay`; sau đó cả phần tháng và bảng lịch sử đều hiện "Đã thu" (Review Focus 5);
      - `confirm` → false thì không gọi.
    - `lists invoice history newest first with matching cell labels`: kiểm tra thứ tự hàng và `cellLabelsMatchHeaders`.
- [ ] **Step 2:** Chạy `npx vitest run src/lib/estimate.test.ts src/pages/RoomDetailPage.test.tsx`. Kết quả mong đợi: FAIL (chưa có module).
- [ ] **Step 3:** Viết `estimate.ts`, `RoomDetailPage.tsx` và CSS `.link-button`, `.steps`.
  - Dùng cờ `ignore` trong effect cho các lần tải dữ liệu, và ref theo `period` cho lần lưu (giống ReadingsPage).
- [ ] **Step 4:** Chạy `npm test`, `npm run build`, `npm run lint`. Kết quả mong đợi: tất cả pass.
- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/RoomDetailPage.tsx frontend/src/pages/RoomDetailPage.test.tsx frontend/src/lib/estimate.ts frontend/src/lib/estimate.test.ts frontend/src/index.css
git commit -m "feat(frontend): room detail page with readings, estimate, invoice and history"
```

---

### Task 6: Lối vào trang phòng từ 4 trang + tài liệu

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/pages/RoomsPage.tsx`, `ReadingsPage.tsx`, `InvoicesPage.tsx`, `ContractsPage.tsx`
- Test: `frontend/src/App.test.tsx` và test của 4 trang
- Modify: `frontend/CLAUDE.md`

**Interfaces:**
- Consumes: `RoomDetailPage` (Task 5), `navigation.ts` và `Sidebar` (Task 2).
- Produces:
  - Mỗi trang trong 4 trang nhận thêm prop tuỳ chọn `onOpenRoom?: (roomId: number, period?: Period) => void`.
    - Khi có prop: ô mã phòng là `<button type="button" className="link-button">{code}</button>`.
    - Khi không có prop: vẫn là chữ thường. Nhờ vậy test cũ render trang không truyền prop vẫn giữ nguyên.
  - Tham số truyền vào `onOpenRoom`:
    - RoomsPage: `room.id`
    - ContractsPage: `contract.roomId`
    - ReadingsPage: `row.roomId` và `period` đang chọn
    - InvoicesPage: `invoice.roomId` và `period` đang chọn
  - `App` giữ thêm state `roomDetail: { roomId: number; period?: Period } | null`.
    - Khi state khác null: render `RoomDetailPage`.
      - `onBack` xoá state và trở về đúng trang trước (`page` không đổi);
      - `onOpenSettings` chuyển sang trang Cài đặt.
    - Sidebar: mục Phòng có `aria-current="page"` khi đang ở trang chi tiết phòng.
    - Bấm bất kỳ mục nào trong sidebar thì xoá `roomDetail`.
    - Thanh trên ở mobile hiện "Phòng {code}"; nếu chưa có mã phòng thì hiện "Chi tiết phòng".

- [ ] **Step 1: Viết test**
  - Mỗi trang trong 4 trang có 1 test: truyền `onOpenRoom = vi.fn()`, bấm nút "P101", kiểm tra `onOpenRoom` được gọi với `(1)` hoặc `(1, '2026-11')` tuỳ trang.
  - `App.test.tsx`:
    - `opens the room detail from the rooms list and goes back`: mock danh sách phòng có P101. Bấm "P101" → hiện heading "Phòng P101" và mục "Phòng" có `aria-current="page"`. Bấm "Quay lại" → hiện lại heading "Phòng" của danh sách.
    - `leaves the room detail when choosing another page in the sidebar`.
- [ ] **Step 2:** Chạy các test vừa viết. Kết quả mong đợi: FAIL.
- [ ] **Step 3:** Cài đặt theo Interfaces.
- [ ] **Step 4:** Chạy `npm test`, `npm run build`, `npm run lint`. Kết quả mong đợi: tất cả pass.
- [ ] **Step 5:** Kiểm tra trực quan ở 375px và 1280px, chạy cùng backend thật:
  - bấm mã phòng từ cả 4 trang;
  - làm trọn một vòng: nhập chỉ số → tạm tính → lập hoá đơn → thu tiền → lịch sử đổi trạng thái;
  - so tạm tính với số tiền trên hoá đơn thật: hai số phải bằng nhau.
- [ ] **Step 6:** Cập nhật `frontend/CLAUDE.md`:
  - Mục Giao diện: thêm `.link-button` và `.steps`.
  - Thêm một dòng: "Mở trang phòng: truyền `onOpenRoom`; trang Chi tiết phòng là nơi nhập theo phòng, các trang theo tháng vẫn giữ".
- [ ] **Step 7: Commit**

```bash
git add frontend/src/App.tsx frontend/src/App.test.tsx frontend/src/pages frontend/CLAUDE.md
git commit -m "feat(frontend): open room detail from rooms, readings, invoices and contracts"
```
