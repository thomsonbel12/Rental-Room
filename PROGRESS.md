# Tiến độ

Kế hoạch: `docs/superpowers/plans/2026-12-08-contract-members-vehicles.md`

## Đợt 1 — Ô ngày / tháng tiếng Việt: XONG (Task 1–4)

| Task | Commit |
|---|---|
| Task 1 | `7928817` fix(frontend): right-align numeric headers and stop badges, dates and money from wrapping |
| Task 2 | `221e890` feat(frontend): Vietnamese date input with calendar + `a5d728b` fix focus / chặn submit ngày sai |
| Task 3 | `1785b76` feat(frontend): Vietnamese month picker |
| Task 4 | `6262cb0` feat(frontend): use Vietnamese date and month pickers everywhere |

- Không còn `<input type="date|month">` trong code (chỉ còn trong test khẳng định không có).
- Frontend: 20 file test, 178 test pass; `npm run build` và `npm run lint` sạch.

## Đợt 2 — Người ở cùng hợp đồng, chuyển giao, hoàn tác, trả cọc: XONG (Task 5–10)

| Task | Commit |
|---|---|
| Task 5 | `328971b` feat: contract members with move-in/out dates replace co-occupants (migration V14) |
| Task 6 | `5f459bb` feat(backend): add, move out, transfer and undo contract members |
| Sửa UI | `02f51e7` fix(frontend): popups never clipped, green calendar, amenity row and end button layout + `4d7b1e2` fix(frontend): keep keyboard focus order with portaled popups |
| Task 7 | `cc9e0c8` feat(backend): mark contract deposit as refunded |
| Task 8 | `d93fe88` feat(frontend): pick co-occupants from a searchable dialog |
| Task 9 | `5fae0d6` feat(frontend): members card with add, move out, transfer and undo + `fa3804d` fix(frontend): transfer date lower bound follows both people's move-in |
| Task 10 | 7081213 — feat(frontend): deposit refund status on contracts (cột "Cọc" + hộp thoại "Trả cọc" ở trang Hợp đồng, cập nhật `backend/CLAUDE.md`, `frontend/CLAUDE.md`) |

- Bảng `contract_member` (V14) thay `contract_occupant`: mọi người từng ở, có ngày vào / ngày dọn đi; một người không ở hai phòng cùng lúc.
- Backend: 242 test pass (`./mvnw test`).
- Frontend: 24 file test, 213 test pass; `npm run build` và `npm run lint` sạch.
- DB dev đã chạy V14. Bản sao trước khi áp V14: `backend/data/rental-room.before-V14.mv.db`
  (muốn quay lại dữ liệu cũ thì dừng app, chép đè lên `rental-room.mv.db`).

## Đợt 3 — Xe và phí xe: XONG (Task 11–13)

| Task | Commit |
|---|---|
| Task 11 | `f118fb1` feat: vehicles per tenant with a monthly fee, replacing the single licence plate (migration V15) + `19c3cf7` fix(frontend): members card test uses vehicleCount |
| Task 12 | `752ce0e` feat(backend): vehicle fees on the invoice of the room the owner lived in first that month + `67519df` docs: spec làm rõ chuyển phòng đúng ngày 1 |
| Task 13 | `62db45c` feat(frontend): manage vehicles per tenant and include vehicle fees in the estimate (cột "Xe" + hộp thoại "Xe của …" ở trang Người thuê, phí xe trong tạm tính, cập nhật `backend/CLAUDE.md`, `frontend/CLAUDE.md`) |

- Bảng `vehicle` (V15) thay cột `tenant.license_plate`: mỗi người nhiều xe, mỗi xe một phí gửi riêng; biển số cũ thành xe máy phí 0.
- Phí xe thu một lần mỗi tháng, ở phòng chủ xe vào ở sớm nhất trong tháng; thứ tự trên hoá đơn: phí chung → phí riêng phòng → phí xe.
  Tạm tính lấy đúng danh sách đó từ backend (`GET /api/rooms/{id}/vehicle-fees?period=`), không tính lại ở frontend.
- Backend: 277 test pass (`./mvnw test`).
- Frontend: 25 file test, 225 test pass; `npm run build` và `npm run lint` sạch.
- DB dev: V15 tự chạy khi backend khởi động lại (nên sao lưu `backend/data/rental-room.mv.db` trước, như lúc áp V14).

- Sửa sau Task 13: `a7a0203` phí xe tải lại khi đổi người ở (tạm tính khớp hoá đơn).
- DB dev đã chạy V15. Bản sao trước V15: `backend/data/rental-room.before-V15.mv.db`. Đã tạo dữ liệu giả qua API
  (phòng P03–P05, 7 người thuê, xe có phí, hoá đơn P02 tháng 11).

## Đợt 4 — Làm đẹp giao diện: XONG

| Việc | Commit |
|---|---|
| Sơ đồ phòng đều ô, form thêm xe gọn | `8eb305c`, `6a26f0c` |
| Kính trong suốt + nền vệt màu, Popover kẹp trong màn hình, lưới 5 ô số liệu | `58528e3` |
| Icon màu cho ô số liệu, vạch màu tiêu đề card | `9ccf0ce` |
| Nhãn biểu đồ trên điện thoại, bảng Chỉ số vừa 1366px, khoảng cách hộp thoại | `2d84432` |
| Bấm dòng để sửa trong khung trượt (`EditDrawer`), nút icon trong bảng (spec `5d2e610`) | `b7ea7de`, `7b47d15` |
| Sửa sau review: bấm đúp, không đóng khi đang lưu, bảng Hợp đồng vừa 1366px (kết thúc hợp đồng qua hộp thoại, gộp cột) | `70b0d7f` |

- Frontend: 28 file test, 262 test pass; `npm run build`, `npm run lint` sạch. `ui-reviewer` lần cuối: 0 lỗi.

## Đợt 4b — Theme xanh nước biển: XONG

- `21b0f99` theme xanh nước biển, kính trong hơn; `0dab49c` nút chính bị khoá dễ đọc, logo tối.

## Đợt 5 — Liên kết dữ liệu: người đang ở, xe trong trọ, tìm kiếm: XONG

Spec: `docs/superpowers/specs/2026-12-08-residents-vehicles-links-design.md` (`e3cd5e1`).

| Việc | Commit |
|---|---|
| Backend `GET /api/residents`, `GET /api/vehicles/current` (290 test) | `01f0a11` |
| Hàm lib: tìm không dấu, người ở, xe, hồ sơ người thuê | `92d8dfd` |
| Trang Người đang ở, Xe trong trọ, khung hồ sơ người thuê (chỉ xem) | `55b277c` |
| Tìm kiếm toàn cục (phím `/`), ô số liệu tổng quan có liên kết, lưới 7 ô | `2d1c886` |
| Sửa sau review: lỗi tìm kiếm kẹt, tải lại sau 30s, ARIA, badge tạm trú dùng chung, giữ tháng khi mở phòng | `47f4a48` |

- "Đang ở" = thành viên hợp đồng ACTIVE có `moveOutDate IS NULL`.
- Frontend: 36 file test, 316 test pass; build, lint sạch.
- Lưu ý: chạy `npm test` từ Git Bash với đường dẫn `/d/...` (ổ `D:` viết hoa) làm vitest lỗi "failed to find the current suite";
  chạy từ PowerShell / `d:\` thì bình thường.
- Để sau: hợp đồng bắt đầu trong tương lai vẫn tính đang ở; gộp người trùng; lịch sử vai trò khi chuyển giao.

## Đợt 6 — Báo hỏng / sửa chữa: XONG

Spec: `docs/superpowers/specs/2026-12-09-maintenance-requests-design.md`.

| Việc | Commit |
|---|---|
| Backend V16 `maintenance_request`, `/api/maintenance` (hoàn thành có chi phí → khoản chi REPAIR) | `b0faea4` |
| Trang Sửa chữa, thẻ Sửa chữa ở Chi tiết phòng, nhóm "Sửa chữa chưa xong" ở Tổng quan | `c3bbbef` |

- Backend: 328 test pass. Frontend: 39 file test, 340 test pass; build, lint sạch. Ảnh chụp desktop sáng + mobile 390px sáng/tối:
  không lỗi console/HTTP, không tràn ngang (công cụ ui-shot chưa có trang `maintenance` — đã chụp bằng bản sao script).
- DB dev đã lên V16; bản sao trước khi nâng: `backend/data/rental-room.before-V16.mv.db`.
- Để sau: ảnh hỏng hóc, người báo là người thuê, tìm phiếu ở GlobalSearch, đồng bộ mô tả khoản chi khi sửa tên phiếu đã xong.

## Đợt 7 — Nhắc việc & gửi hoá đơn: XONG

Spec: `docs/superpowers/specs/2026-12-09-reminders-invoice-share-design.md`. Chỉ frontend, không đổi quy tắc tính tiền.

| Việc | Commit |
|---|---|
| Spec + `residencesToRenew`, `invoiceMessage` (hàm thuần + test) | `39d5d46` |
| Nhóm "Tạm trú cần gia hạn" ở Tổng quan, nút "Sao chép tin nhắn" ở Chi tiết hoá đơn, phiếu sửa chữa chưa xong trong Tìm kiếm chung (mở đúng phiếu) | `3ba506e` |

- Frontend: 41 file test, 360 test pass; build, lint sạch. Ảnh chụp Tổng quan + Hoá đơn (desktop sáng, mobile 390px tối) và Chi tiết hoá đơn
  sau khi bấm sao chép: không lỗi console/HTTP, không tràn ngang.
- Quyết định: người chưa đăng ký tạm trú **có** vào nhóm (xếp sau người có ngày); hoá đơn không có thu một phần nên "Còn phải trả" = tổng khi chưa thu;
  chưa có thông tin ngân hàng trong Cài đặt nên tin nhắn không có dòng chuyển khoản.
- Để sau: thông tin chuyển khoản / QR trong Cài đặt rồi thêm vào tin nhắn.
- Vòng sửa sau review: tìm kiếm chung không hỏng khi `/api/maintenance` lỗi; tự mở phiếu chỉ khi còn chưa xong và chưa có khung mở;
  sao chép: đếm lại 3 giây mỗi lần bấm, báo lỗi lặp lại được đọc lại, lỗi thì focus ô tin nhắn; Tổng quan dùng `todayIso`;
  nhóm tạm trú giãn dòng, "tên · phòng" đi liền. Frontend: 41 file test, 366 test pass; build, lint sạch.
  Mục 4 và 8 của review: bỏ qua theo chỉ đạo.

## Đợt 8 — Thông tin chuyển khoản: XONG

Spec: `docs/superpowers/specs/2026-12-09-bank-transfer-info-design.md`. Không đổi quy tắc tính tiền, không thêm dependency, không QR / dịch vụ ngoài.

| Việc | Commit |
|---|---|
| Spec + backend: `V17` (3 cột nullable trên `billing_settings`), `GET|PUT /api/settings/payment`, validation, test | `ca699c4` |
| Frontend: thẻ "Thông tin chuyển khoản" ở Cài đặt, `paymentLines` trong tin nhắn hoá đơn, khối chuyển khoản trên Chi tiết hoá đơn / bản in | `419fd2b` |

- Backend: 344 test pass. Frontend: 42 file test, 378 test pass; build, lint sạch.
- Dev DB sao lưu trước V17: `backend/data/rental-room.before-V17.mv.db`; V17 đã áp dụng, thông tin chuyển khoản của dev để trống.
- Quyết định: endpoint riêng `/api/settings/payment` (không gộp vào `/billing`); lưu được từng phần, chỉ hiện khi đủ 3 ô; nội dung chuyển khoản
  `<MÃ PHÒNG> T<MM>/<YYYY>`; tải thông tin chuyển khoản lỗi ở Chi tiết hoá đơn thì bỏ qua im lặng.
- Ảnh chụp Cài đặt + Hoá đơn (desktop sáng, mobile tối) và Chi tiết hoá đơn có khối chuyển khoản (kể cả chế độ in), dùng giá trị giả rồi xoá:
  không lỗi console/HTTP, không tràn ngang.
- Vòng sửa sau review: `@DynamicUpdate` cho `BillingSettings` (lưu giá / chuyển khoản chồng nhau không mất cột); bỏ NBSP / U+3000 hai đầu,
  chặn ký tự điều khiển; Sao chép / In chờ tải xong thông tin chuyển khoản (lỗi → nhãn nhỏ, vẫn dùng được); nội dung chuyển khoản
  `P101 T11 2026` (bỏ `/`, dấu); in bỏ lề sidebar (`.app-main`) và thẻ chuyển khoản gọn; placeholder + khoá ô khi lưu.
  Backend 348 test, frontend 42 file / 381 test pass; build, lint sạch. Chưa sửa: thứ tự lỗi `findFirst` của `GlobalExceptionHandler` (có từ trước).

## Đợt 9 — Form popup, màu nhạt hơn: XONG

Yêu cầu: chuyển form Thêm ở đầu trang thành popup; xanh dương nhạt hơn một chút; giao diện tối bớt tối. Không thêm dependency, không đổi API.

| Việc | Commit |
|---|---|
| `FormDialog` (dựng trên `Modal`), nút ở đầu trang Phòng / Người thuê / Hợp đồng (wide) / Thu chi; Modal thành tấm trượt dưới 640px; hộp chồng nhau chỉ hộp trên cùng nhận Escape / Tab | `27de78a` |
| Màu: `--primary` sáng #1670a6 (chữ trắng 5.4:1), tối #2676ae (4.9:1); nền / vệt / kính / hộp nổi bản tối nâng sang xanh lam xám dịu (#14273b / #1a3148) | `d7ae9c9` |

- Frontend: 43 file test, 392 test pass; build, lint sạch.
- Quyết định: Thu chi cũng đổi sang popup (cùng kiểu form Thêm); Chỉ số / Hoá đơn (nhập hàng loạt theo bảng), Xe (đã là hộp thoại), Sửa chữa (đã có nút + khung) giữ nguyên.
  Form trống mỗi lần mở; nút gửi trong hộp giữ chữ cũ (Thêm / Tạo hợp đồng / Ghi khoản chi). `--link` / `--ring` bản sáng giữ #0a4f7a (sáng hơn là tụt dưới 4.7:1 trên kính).
  Bản tối: kính đặc hơn một chút (0.4 / 0.5 / 0.74), chữ phụ / link / đỏ sáng thêm để vẫn ≥ 4.5:1 trên nền sáng hơn. Màu biểu đồ giữ nguyên, validator dataviz vẫn pass.
- Ảnh chụp Phòng / Người thuê / Hợp đồng / Tổng quan (desktop sáng, tối, mobile tối) và từng popup (kể cả hộp chọn người ở cùng chồng lên): không lỗi console/HTTP, không tràn ngang.
- Vòng sửa sau review (SHA ở báo cáo): nền mờ Modal dùng `useBackdropClose`; form đã nhập thì hỏi trước khi đóng; Escape khi đang gõ IME không đóng
  hộp / lịch; lỗi trong popup được cuộn tới + focus; màn hình cảm ứng focus hộp thay vì ô đầu; "Đã lưu, nhưng không tải lại được danh sách…";
  bóng trên hàng nút khi còn ô bên dưới; `viewport-fit=cover`; thanh trên desktop bỏ backdrop-filter (hết dải đậm màu); bản tối `--glass-saturate` 1.3,
  vệt dịu hơn, `--surface` #172b40, `--primary` #2a7ab2 (chữ trắng 4.6:1, mép nút 3.1:1 so với hộp nổi). Frontend: 43 file, 400 test pass; build, lint sạch.

## Đợt 10 — Giao diện gọn hơn: XONG

Yêu cầu: chữ nhỏ lại, padding một số lưới chưa đều, bo góc vuông hơn, các khối gần nhau hơn. Hướng chọn: kiểu công cụ quản lý / sổ sách gọn, giữ nguyên theme kính xanh và mọi màu.
Không thêm dependency, không đổi hành vi.

| Việc | Commit |
|---|---|
| Token cỡ chữ / bo góc / khoảng cách trong `index.css`; sidebar w-64; các hộp thoại gap-3 | `ff65f6a` |

- Chữ: root giữ 16px (rem không đổi), body 15px, bảng 14px (tiêu đề cột 13px), nhãn `.field` / nhãn ô số liệu / badge / ghi chú 13px, h1 1.5rem, h2 1rem. Không chữ đọc được nào < 13px (trừ nhãn trục biểu đồ 12px có từ trước).
- Bo góc: `rounded-card` 10px (thẻ, ô số liệu, khung bảng, hộp thoại, hộp nổi, sidebar), `rounded-control` 6px (ô nhập, nút, badge, chip, ô phòng, mục gợi ý, icon ô số liệu, số bước).
- Khoảng cách: thẻ p-3 sm:p-4 mb-3; lưới ô số liệu / Tổng quan gap-3; ô bảng 0.5rem 0.75rem; đầu trang mb-4; khung trượt / hộp thoại p-3 sm:p-4.
- Có chuột (`pointer-fine:`): ô nhập / nút cao 36px chữ 14px, nút icon 32px; màn hình cảm ứng giữ 44px và ô nhập 16px (iOS không phóng to).
- Lưới đã sửa: Việc cần làm (nhóm có vạch ngăn, nhãn nhóm 14px), danh mục nội thất (chữ thẳng mép nhãn / ô nhập — trước thụt 8px), đầu trang cao 3.75rem = ô Tháng (tiêu đề mọi trang cùng một chỗ),
  ô số liệu (icon vuông 32px, số 1.5rem), ô sơ đồ phòng, hàng bảng điện thoại (px-3 py-1), khung trượt (header / body / footer cùng lề 12/16px).
- Ảnh trước / sau: mọi trang desktop sáng, tối, mobile 390px + popup (Tạo hợp đồng, Thêm người thuê mobile…): không lỗi console/HTTP, không tràn ngang.
- Frontend: 43 file, 400 test pass; build, lint sạch.

## Đợt 11 — Màu trung tính: XONG

Yêu cầu: màu hiện tại "chưa đẹp". Hướng chọn (không hỏi lại): xanh lam trung tính, dịu — nền gần trắng hơi lạnh, bỏ / hạ hẳn vệt màu, thẻ kính trắng
đặc hơn; xanh nước biển chỉ cho nút chính, link, viền focus, mục menu đang chọn và điểm nhấn nhỏ. Kèm sửa 2 lỗi backend từ review cả nhánh.

| Việc | Commit |
|---|---|
| Backend: ngày kết thúc hợp đồng không trước ngày vào / ra gần nhất của người ở (400) + `ContractResponse.earliestEndDate` (ô ngày Kết thúc dùng làm `min`); hoàn tác dọn đi / chuyển giao bị chặn (409) khi người đó có lần ở khác vào từ ngày dọn đi trở đi | `925d3a5` |
| Bảng màu trung tính (chỉ đổi biến trong `index.css`; vạch `h2` + thanh tỷ lệ dùng màu chính; rê chuột menu `hover:bg-line`) | `a7f288b` |

- Sáng: nền #f2f5f8, vệt góc #e6eef5 / #e9f0f2 / #e9ecf4 (bỏ vệt lặp giữa màn hình), kính 0.62 / 0.74 / 0.88 trắng, saturate 1.15, viền xám lạnh
  rgb(22 32 42 / 0.09), `--surface` #fff, `--ink` #16202a, `--ink-muted` #4a5664, `--link` #0f5c8c, `--ring` = `--primary` #1670a6.
- Tối: xám lam trung tính nền #192029, `--surface` #212a34, vệt gần trùng nền, saturate 1.1, `--ink` #e6ebf1, `--ink-muted` #aab5c2, `--link` / `--ring` #8cc4ec,
  `--primary` #2a7ab2 (hover #21689c).
- Tương phản (chỗ tệ nhất, kính trong nhất): sáng — chữ 15.5, chữ phụ 7.0, link 6.7, trạng thái ≥ 7.8, trắng trên nút chính 5.4, viền focus 5.3 so với thẻ;
  tối — chữ 11.9, chữ phụ 6.9, link 7.6, trạng thái ≥ 8.6, trắng trên nút chính 4.6, mép nút 3.1 so với hộp nổi, viền focus 7.8. Màu biểu đồ giữ nguyên,
  validator dataviz pass cả sáng (#fcfcfd) và tối (#202934): CVD ΔE 23.6, ≥ 3:1.
- Màu trạng thái (đã thu / chưa thu / lỗi) và màu biểu đồ không đổi.
- Ảnh: mọi trang desktop / `--dark` / `--mobile` / `--mobile --dark`, xem kỹ Tổng quan, Phòng, Hoá đơn, Hợp đồng, Cài đặt; sửa một vòng (vệt góc nhạt thêm vì thẻ đầu
  trên điện thoại hơi ám xanh; thanh tỷ lệ đổi nền xanh lá nhạt → xanh màu chính nhạt). Không lỗi console/HTTP, không tràn ngang.
- Backend: 356 test pass. Frontend: 43 file, 401 test pass; build, lint sạch.

## Đợt 12 — Xuất báo cáo & nhắc việc: XONG

Nhánh `enhance`. Chỉ frontend (không đổi backend, không thêm dependency). Spec: `docs/superpowers/specs/2026-12-09-export-and-reminders-design.md`.

| Việc | Commit |
|---|---|
| Spec | `f4ac250` |
| `lib/csv.ts` (quote, BOM, `\r\n`, chống CSV injection, `downloadCsv`) + `lib/exports.ts` (nội dung từng file) | `2f62b05` |
| Nút "Xuất CSV" ở Hoá đơn, Thu chi, Người đang ở, Xe trong trọ | `eccc95e` |
| "In danh sách" ở trang Phòng (Phòng, Tình trạng, Người thuê, Tiền phòng) | `ac53d3a` |
| `lib/reminders.ts` — chọn việc cần nhắc (hàm thuần) | `5e10bd1` |
| Chuông nhắc việc ở thanh trên + panel (tấm dưới trên điện thoại) | `95851b6` |
| Thẻ sáng tách nền hơn (viền 0.14, bóng đậm hơn chút), badge xám đậm hơn | `f4dd35e` |
| Sidebar thu gọn thành dải icon + gập nhóm menu, nhớ trong localStorage | `0753424` |
| Khi in: lề trái không còn transition | `d48c630` |

- Quyết định (không hỏi lại): "quá hạn" = hoá đơn UNPAID có tháng **trước tháng hiện tại**; "chưa nhập chỉ số" xét **tháng trước** (tháng cần chốt, như
  trang Chỉ số / Hoá đơn / Tổng quan — tháng này chưa hết); sửa chữa nhắc khi mở **hơn** 7 ngày; hợp đồng ≤ 30 ngày (kể cả quá hạn). Dữ liệu nhắc việc tải
  **khi app mở** (badge cần số) và khi mở lại panel sau 60 giây — lệch nhẹ yêu cầu "chỉ tải khi mở panel". Hoá đơn trong nhắc việc mở **Chi tiết phòng**
  đúng tháng (App không có đường mở thẳng một hoá đơn). Phí gửi xe trong CSV nhận theo mô tả dòng phí (hoá đơn không lưu nguồn phí): phí chung đặt tên
  kiểu "Gửi xe 123" sẽ bị tính nhầm là phí xe. File người đang ở / xe có ngày trong tên và chỉ gồm dòng đang hiện sau bộ lọc.
- Tương phản badge xám: sáng #36414d trên nền badge ≥ 8.1:1 (cũ 5.65), tối #c3ccd6 ≥ 6.4:1 (cũ 5.0); chữ badge chuông (`--surface` trên `--danger`) 8.3 / 9.1.
- Ảnh: Hoá đơn, Thu chi, Người đang ở, Xe, Phòng, Tổng quan — desktop sáng / tối, điện thoại; panel chuông desktop + điện thoại (sáng / tối), dải icon
  sáng / tối, nhóm gập, bản in danh sách phòng. Không lỗi console/HTTP, không tràn ngang. `shoot.mjs ... --mobile` một lần bấm trượt "Phòng" vào nút sắp xếp
  của bảng Xe (ngăn kéo đang trượt vào, nút menu còn `invisible`) — lỗi thời gian của công cụ, chụp lại riêng thì qua.
- Frontend: 48 file, 449 test pass; build, lint sạch.

### Sửa sau review (Đợt 12)

| Việc | Commit |
|---|---|
| Nhắc việc: quá hạn = trước **tháng cần chốt**; tải theo danh sách tháng (tháng cần chốt + 6 tháng trước) thay vì lịch sử từng phòng; `refreshKey` từ App (tải lại 400ms sau khi đi trang / mở phòng / hồ sơ), tải lại khi cửa sổ nhận focus nếu cũ > 60s; try/finally trả cờ đang tải + lỗi hiện trong panel; chọn việc → focus `h1` trang mới; tấm dưới cuộn trong, đáy chừa khoảng | `7a7f6ec` |
| CSV: SĐT / CCCD không thêm `'`, ngày `yyyy-MM-dd`, số lẻ làm tròn, NaN / Infinity → trống; Thu chi xuất được khi chỉ có tiền thu; hai nút Thu chi cùng hàng | `39baf39` |
| In danh sách phòng: `afterprint` bỏ bản in (không in tên người thuê cũ) | `0939db7` |
| Dải icon: `RailTip` hiện khi rê chuột / focus bàn phím / chạm; nút thu gọn đổi chữ theo trạng thái | `9ab15e0` |
| Đầu trang có ô Tháng: tiêu đề thẳng hàng với nút Tháng (`.page-header-month`) | `ce3ec2f` |

- Giữ nguyên, chỉ ghi chú: đoán phí xe theo mô tả dòng phí; `!important` của tấm dưới (thắng top/left inline của Popover).
- Giới hạn tải nhắc việc: phòng vừa có nợ trong 7 tháng gần nhất vừa có nợ cũ hơn thì món nợ cũ không hiện (phòng vẫn hiện).
- Ảnh kiểm: Thu chi điện thoại + desktop, Tổng quan với dải icon + điện thoại, tấm nhắc việc cuộn tới đáy, chú thích dải icon khi focus bàn phím.
- Frontend: 48 file, 457 test pass; build, lint sạch.

## Đợt 13 — Báo cáo năm: XONG

| Việc | Commit |
|---|---|
| Thiết kế `docs/superpowers/specs/2026-12-09-yearly-report-design.md` | `783d8cf` |
| Backend `GET /api/reports/yearly?year=` (package `report`, 4 truy vấn, không N+1) + test service / controller | `9d63dc3` |
| Frontend trang "Báo cáo": 5 ô số liệu, biểu đồ doanh thu / chi phí và lãi lỗ / lấp đầy, bảng theo phòng sắp được, xuất CSV 2 bảng | `306e14d` |

- Định nghĩa (chi tiết trong `backend/CLAUDE.md`): tiền theo tháng hoá đơn, chi theo ngày chi, lãi = đã thu − chi (như Tổng quan); lấp đầy theo hợp đồng
  chồng lên tháng, tháng tương lai = 0, trung bình chỉ tính các tháng đã tới; số phòng là số **hiện tại** (phòng đã xoá không tính).
- Quyết định: menu "Báo cáo" cuối nhóm Hằng tháng; dùng lại `RevenueChart` (thêm prop `label`), biểu đồ mới `MonthBarChart` (một trục, có phần âm);
  hai màu mới qua validator dataviz sáng / tối; chữ mở bảng giữ "Xem bảng số liệu" như Tổng quan (không đổi thành "Xem dạng bảng");
  `Stat` tách ra component dùng chung; chọn năm = 2 nút + `<select>` (không dùng `MonthInput`).
- Ảnh: Báo cáo desktop sáng / tối, điện thoại 390px — không lỗi console/HTTP, không tràn ngang. Lần sửa sau ảnh: biểu đồ chi phí rỗng (dữ liệu dev chưa có
  khoản chi / tiền thu) → câu hướng dẫn thay khung trống.
- Backend 367 test pass. Frontend: 51 file, 475 test pass; build, lint sạch.

### Sửa sau review (Đợt 13 + sidebar)

| Việc | Commit |
|---|---|
| Backend: tháng chưa tới `occupancyPercent` = null; tháng hiện tại chỉ tính tới hôm nay (hợp đồng bắt đầu sau hôm nay không lấp); Clock `Asia/Ho_Chi_Minh` | `4a8034d` |
| Báo cáo: ô "Sắp xếp" cho điện thoại + nút sắp xếp tiêu đề ẩn hẳn dưới 640px; sắp theo Phòng / Đã thu / Còn nợ; "chưa tới" / "—" / ô CSV trống; trục toàn âm một nhãn 0 + nhãn đáy; "Thử lại"; năm mặc định theo giờ VN; `YearlyCsvRow`; "các tháng đã bắt đầu" | `f79b583` |
| Sidebar: chữ chỉ hiện dần sau khi người dùng bấm (không lúc tải trang), "…" + `title` cho chữ bị cắt, bỏ `railButton` | `1188a3d` |

- Không làm theo yêu cầu (bỏ qua mục 5, 6, 8, 14); giới hạn đã biết ghi ở spec / `backend/CLAUDE.md`: số phòng hiện tại cho mọi tháng, phòng đã xoá không có trong bảng phòng.
- Backend 391 test pass (gồm test Đợt 14 đang có trong cây làm việc). Frontend: 54 file, 500/501 test pass — 1 test hỏng do sửa đổi **chưa commit, không rõ nguồn** trong
  `MonthBarChart.tsx` (chú giải "%" cho biểu đồ một chuỗi); commit của tôi không chứa sửa đổi đó. Build, lint sạch.

## Đợt 14 — Giấy tờ (CCCD, hợp đồng giấy): XONG

| Việc | Commit |
|---|---|
| Thiết kế `docs/superpowers/specs/2026-12-09-documents-design.md` (ghi rõ giới hạn: app không đăng nhập) | `c1ee520` |
| Backend `V18` bảng `document`, package `document`: tải lên / danh sách / nội dung / xoá, magic bytes, 5 MB, 10 tệp mỗi hồ sơ, CCCD thay tệp cũ; xoá người thuê xoá luôn giấy tờ | `6d67446` |
| Frontend `DocumentsPanel`: khu "Giấy tờ" trong Hồ sơ (CCCD mặt trước / sau + giấy tờ khác), hộp "Hợp đồng giấy" ở trang Hợp đồng; `apiFetch` gửi được FormData | `591da66` |

- Bảo mật: tệp ở `backend/data/uploads/` (đổi bằng `app.documents.dir`, `data/` đã git-ignore), tên UUID do server sinh, tên gốc chỉ là metadata đã làm sạch;
  tải về qua API với `nosniff`, `inline` + tên an toàn, `private, no-store`. **Không có đăng nhập** — ai mở được app là xem được CCCD; không mở cổng ra mạng ngoài.
- Quyết định: chủ sở hữu đa hình nên không có FK; xoá người thuê (luật cũ: xe cascade, có hợp đồng thì 409) xoá luôn giấy tờ, tệp xoá **sau commit**
  (bị 409 thì tệp còn nguyên). App không có xoá hợp đồng nên giấy tờ hợp đồng không mồ côi. Tệp mới ghi trước, rollback thì xoá lại.
- Ảnh: Hồ sơ (desktop sáng / tối, điện thoại 390px) và hộp Hợp đồng giấy, chụp trên backend riêng cổng 8082 (DB trống, seed qua API) + Vite tạm 5181 —
  không lỗi console, không tràn ngang. File `.exe` đổi tên gửi thật lên 8082 → 400 "Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF".
- Backend 390 test pass. Frontend: 53 file, 490 test pass; build, lint sạch.

### Sửa sau review (Đợt 14)

| Việc | Commit |
|---|---|
| Backend: CSRF header + `Sec-Fetch-Site` cho POST/DELETE giấy tờ (403), chỉ nghe 127.0.0.1, tên tải về đúng một đuôi theo loại, CSP / CORP, khoá dòng chủ khi tải lên (đua nhau), multipart chỉ trong bộ nhớ, `MultipartException` → 400, tệp mất giữa chừng → 404; `.gitignore` gốc | `bf6c8cb` |
| Frontend: `X-Requested-With` cho lệnh ghi, Vite proxy `127.0.0.1`, đoán loại theo đuôi + báo HEIC, "Đã lưu nhưng không tải lại được" + Tải lại | `08274be` |

- Khoá: H2 không có index unique một phần nên dùng `SELECT … FOR UPDATE` trên dòng người thuê / hợp đồng; test 4 lần tải CCCD cùng lúc → 1 tệp, 3 lần tải khi đã có 9 → đúng 10.
- PDF `sandbox` có giới hạn (trình xem PDF dựng sẵn có thể bỏ qua CSP). Header CSRF mới chỉ áp cho giấy tờ.
- Backend 400 test pass. Frontend: 54 file, 505/506 test pass — test hỏng duy nhất là `MonthBarChart.test.tsx` thuộc phần Đợt 13 đang sửa dở của agent khác
  (`MonthBarChart.tsx` chưa commit, không phải phần giấy tờ); build, lint sạch.

## Đợt 15 — Người thuê: phòng & thời gian ở

- Trang Người thuê thêm cột "Phòng" (`RoomLink` mở Chi tiết phòng) và "Đã ở được" (vd "2 tháng 4 ngày" + dòng phụ "Vào ở 05/10/2026"),
  ghép từ `GET /api/residents` theo `tenantId` (request riêng: lỗi chỉ hiện `–` ở hai cột, không ở đâu `—`). Hàm thuần `stayDuration` /
  `currentStayByTenant` trong `src/lib/residents.ts` (tháng theo lịch, kẹp cuối tháng, năm nhuận, "Sẽ vào …" cho ngày vào sau hôm nay).
  Hồ sơ ghi thêm "· đã ở được …". Bảng vừa 1366px; ảnh desktop sáng / tối + điện thoại không tràn ngang.
- Frontend: 54 file, 517 test pass; build, lint sạch.

## Đợt 17 — Nút tháng trước/sau

- `MonthInput` (dùng chung) thêm nút "Tháng trước" / "Tháng sau" hai bên, ghép liền với nút chọn tháng; lùi / tiến bằng `shiftMonth` (`src/lib/format.ts`,
  có test qua năm + dữ liệu sai); prop tuỳ chọn `min` / `max` khoá nút ở giới hạn. Áp cho mọi chỗ dùng `MonthInput`: Tổng quan, Chỉ số điện nước, Hoá đơn,
  Thu chi, Chi tiết phòng. Báo cáo năm giữ ô chọn năm riêng. Ảnh desktop sáng / tối + điện thoại 390px: một hàng, không tràn ngang.

## Đợt 16 — Ảnh đồng hồ điện nước

Spec: `docs/superpowers/specs/2026-12-09-meter-photos-design.md`. Dùng lại nguyên phần giấy tờ Đợt 14 (lưu tệp, magic bytes, CSRF header, khoá dòng chủ, xoá sau commit).

| Việc | Commit |
|---|---|
| Spec | `ea7aa6a` |
| Backend: `V19` (check constraint thêm `READING` + `METER_ELECTRICITY` / `METER_WATER`), `GET|POST /api/readings/{id}/documents`, chỉ ảnh (PDF 400), khoá theo hoá đơn tháng đó / sau (409), `ReadingRow.readingId` + `photoCount` (một truy vấn gộp) | `55258dc` |
| Frontend: cột "Ảnh" (icon máy ảnh + số) mở hộp "Ảnh đồng hồ — phòng X tháng …" với ô Điện / Nước; ô ảnh ngay dưới chỉ số ở Chi tiết phòng; ảnh chỉ xem ở Chi tiết hoá đơn; `capture="environment"` | `b2b693c` |

- Ảnh gắn vào **dòng chỉ số đã lưu** (một dòng / phòng / tháng, chứa cả điện và nước); chưa lưu thì hiện "Lưu chỉ số trước rồi thêm ảnh" (không gộp lưu + tải ảnh).
  Chỉ số không bị xoá và lưu lại giữ id nên ảnh không mồ côi; xoá phòng có chỉ số vẫn bị FK chặn (có test).
- Đã lập hoá đơn: ảnh chỉ xem ("Đã lập hoá đơn — ảnh chỉ xem"); server cũng chặn 409. Giới hạn: lập hoá đơn không khoá dòng chỉ số (đua rất hẹp, không đổi tiền).
- `DocumentsPanel` thêm `photosOnly` / `readOnly` / `slotNames` / `onCountChange`, danh sách tuỳ chọn — `MeterPhotos` chỉ là lớp mỏng bên trên.
- Backend 412 test pass. Frontend 56 file, 547 test pass; build, lint sạch. Ảnh Chỉ số desktop sáng / tối / điện thoại 390px + hộp ảnh: không lỗi console, không tràn ngang.
- DB dev: sao lưu `backend/data/rental-room.before-V19.mv.db` rồi chạy lại backend (V19 đã áp); ảnh thử đã xoá.

## Đợt 18 — Sửa nhỏ sau review

| Việc | Commit |
|---|---|
| Backend: `deleteAllFor` khoá dòng chủ trước khi liệt kê (xoá người thuê lúc đang tải lên không còn mồ côi dòng / tệp); `DocumentService.delete` khoá chủ mọi loại rồi kiểm lại dòng → 404 thay vì 500 khi đua với thay ảnh; ghi chú DNS rebinding | `b1246a6` |
| Frontend: `MonthInput` thứ tự DOM = trên màn hình `[‹][tháng][›]` (Tab đúng thứ tự); `MonthField` gắn nhãn "Tháng" bằng `htmlFor` + `useId` | `1851a21` |
| Frontend: nhãn trục y biểu đồ ở lề trái riêng (không đè cột T1 / nhãn T1); trục giữ mỗi phía ≥ 1/5 phía kia; chú thích neo theo một phần ba | `174a0a6` |

- Không xử lý header `Host` (DNS rebinding) — chỉ ghi giới hạn vào `backend/CLAUDE.md`, app không có đăng nhập.
- Backend 414 test pass. Frontend 56 file, 550 test pass; build, lint sạch. Ảnh Báo cáo desktop sáng / tối + điện thoại sáng / tối: không lỗi console, không tràn ngang.
## Bước tiếp theo

- Review tổng thể cả nhánh `fe-innovation` (đợt 1–6), kèm kiểm tra giao diện bằng `ui-reviewer`.
- Quyết định merge vào `main`.
- Tính năng gợi ý (chưa làm): mã QR chuyển khoản trên hoá đơn (thông tin chuyển khoản dạng chữ: xong ở đợt 8), thu từng phần, báo hỏng / bảo trì phòng,
  đặt phòng trước + lịch phòng, ảnh CCCD + sổ lưu trú. (Báo hỏng: xong ở đợt 6.)
