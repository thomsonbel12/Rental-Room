# Đợt 12 — Xuất báo cáo & trung tâm nhắc việc (thiết kế ngắn)

Ngày: 2026-12-09 · Nhánh `enhance` · Chỉ frontend (không thêm dependency, không đổi backend).

## 1. Xuất CSV & in

- `src/lib/csv.ts`
  - `toCsv(rows, columns)`: `columns = [{ header, value(row) }]`; ô là chuỗi / số / null.
    Bọc `"` khi ô có `,` `"` `\r` `\n` (hoặc khoảng trắng đầu/cuối), `"` nhân đôi; dòng nối bằng `\r\n`; đầu file có BOM `﻿`
    để Excel đọc đúng tiếng Việt. Chống CSV injection: ô **chữ** bắt đầu bằng `=` `+` `-` `@` (cả tab / CR) thêm `'` ở đầu.
    Số (tiền VND) xuất nguyên dạng số nguyên, không định dạng — số âm vẫn là số (không thêm `'`).
  - `csvDate(iso)` → `dd/MM/yyyy` (dùng lại `formatDate`), null → ô trống.
  - `downloadCsv(filename, text)`: `Blob` (`text/csv;charset=utf-8`) + `<a download>` tạm, bấm, gỡ, `URL.revokeObjectURL`.
- Nút "Xuất CSV" (`.btn btn-secondary` + icon `Download`) ở đầu trang; danh sách rỗng / chưa tải → `disabled` + `title`.
  - **Hoá đơn** (`hoa-don-YYYY-MM.csv`): bảng tóm tắt không có từng khoản, nên lúc bấm tải chi tiết từng hoá đơn
    (`GET /api/invoices/{id}`, song song). Cột: Phòng, Người thuê, Tiền điện, Tiền nước, Tiền phòng, Phí khác, Phí gửi xe, Tổng, Trạng thái, Ngày thu.
    Dòng `FIXED_FEE` có mô tả bắt đầu "Gửi " + loại xe (xe máy / xe đạp / ô tô / xe) là phí xe (đúng nhãn `VehicleFeeService.describe`), còn lại là phí khác.
    Lỗi tải chi tiết → báo `alert-error` ở trang, không tải file.
  - **Thu chi** (`thu-chi-YYYY-MM.csv`): các khoản chi (Ngày, Loại, Nội dung, Số tiền), một dòng trống, rồi khối tổng:
    "Tiền đã thu (hoá đơn)", "Tổng chi", "Lãi / lỗ" (cùng công thức `profitAndLoss`, hoá đơn tải lúc bấm).
  - **Người đang ở** (`nguoi-dang-o-YYYY-MM-DD.csv`) và **Xe trong trọ** (`xe-trong-tro-YYYY-MM-DD.csv`, ngày hôm nay): xuất các dòng đang hiện (sau bộ lọc).
- **In danh sách phòng**: nút "In danh sách" (icon `Printer`) ở trang Phòng. Lúc bấm tải hợp đồng ACTIVE để có tên người thuê,
  vẽ bảng chỉ để in (`.print-only`: Phòng, Tình trạng, Người thuê, Tiền phòng), ẩn bảng màn hình khi in, rồi `window.print()`.

## 2. Trung tâm nhắc việc

- Nút chuông (`Bell`) trong thanh trên, cạnh ô tìm. Badge số việc; `aria-label` "Nhắc việc (N việc)".
- Bấm mở `Popover` (`role="dialog"`, Escape / bấm ngoài đóng, focus về nút). Dưới 640px là tấm rộng hết màn hình ở mép dưới.
- Hàm thuần `src/lib/reminders.ts` → `buildReminders(data, today)` trả các nhóm:
  1. **Hoá đơn chưa thu quá hạn** — "quá hạn" = tháng của hoá đơn **trước tháng hiện tại** (theo `today`). Nguồn: phòng `hasDebt`
     → `GET /api/invoices/room/{id}` → lọc UNPAID có `period < tháng này`. Bấm → Chi tiết phòng đúng tháng hoá đơn.
  2. **Hợp đồng sắp hết hạn** — `expiringContracts(contracts ACTIVE, today, 30)`. Bấm → Chi tiết phòng.
  3. **Tạm trú cần gia hạn** — `residencesToRenew`. Bấm → Hồ sơ người thuê.
  4. **Sửa chữa chưa xong quá 7 ngày** — phiếu chưa xong có `today − reportedDate > 7` ngày. Bấm → trang Sửa chữa mở phiếu đó.
  5. **Chưa nhập chỉ số** — `buildTodo(readings, invoices).missingReadings` của **tháng cần chốt** (`previousPeriod()`,
     cùng tháng mặc định của Chỉ số / Hoá đơn / Tổng quan — tháng hiện tại chưa hết nên chưa ghi chỉ số được). Bấm → Chi tiết phòng tháng đó.
- Tải dữ liệu: lần đầu khi App dựng (để badge có số — ghi chú: lệch với yêu cầu "chỉ tải khi mở", vì badge cần số), và khi mở panel
  nếu lần tải trước đã quá 60 giây. Mỗi nguồn lỗi riêng: nhóm đó hiện lỗi trong panel, nhóm khác vẫn hiện; lỗi không hiện ở trang.
- Tổng quan giữ nguyên.

## 3. Tinh chỉnh giao diện sáng

- Thẻ tách khỏi nền hơn: `--glass-border` đậm hơn một chút, `--shadow` thêm bóng mảnh.
- Badge xám (`.badge-muted`: "Trống", "Chưa thu"): nền / chữ đậm hơn; chữ ≥ 4.5:1 (kiểm bằng script tương phản).

## 4. Sidebar thu gọn (bổ sung trong đợt)

- Từ 1024px: nút cuối sidebar "Thu gọn menu" / "Mở rộng menu" (`aria-expanded`, `aria-controls="app-sidebar"`) chuyển giữa
  mở rộng (`w-64`) và dải icon (4.75rem): chỉ icon, chữ thành `sr-only` (vẫn là tên nút) + `title`; mục đang mở vẫn tô `--primary`;
  logo chỉ còn icon; tên nhóm thay bằng vạch mảnh; Cài đặt + Giao diện tối (chỉ icon) vẫn ở cuối.
  `padding-left` của nội dung và `margin-left` của thanh trên đi theo, có transition (tắt khi `prefers-reduced-motion`).
- Nhóm menu ("Quản lý", "Hằng tháng") gập được bằng nút tên nhóm + chevron (`aria-expanded`). Nhóm gập chỉ còn mục của trang đang xem
  (trang đang mở không bao giờ bị giấu). Dải icon luôn hiện đủ icon.
- Nhớ trong localStorage `rental-room.sidebar` = `{ collapsed, closedGroups }` (hàm thuần `src/lib/sidebarPrefs.ts`, dữ liệu hỏng → mặc định).
- Dưới 1024px: ngăn kéo như cũ (luôn đầy đủ, không có nút thu gọn). In: sidebar `.no-print`, `.app-main` bỏ padding như trước.
- Không có "rê chuột để xem tạm".

## Kiểm thử

- `csv.test.ts` (quote, `""`, xuống dòng, BOM, `\r\n`, injection, số âm, null), `reminders.test.ts` (biên 30 ngày, 7 ngày, tháng hiện tại, rỗng).
- Test trang: bấm "Xuất CSV" → `downloadCsv` (mock) nhận đúng tên file + nội dung; nút bị khoá khi rỗng. Test App: chuông mở panel, Escape đóng.
