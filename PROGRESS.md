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

## Bước tiếp theo

- Đợt 3 (Task 11–13): xe và phí xe. Task 11 đang được làm song song trong worktree `rental-room-task11`
  (nhánh `task11-vehicles`).
- Sau đợt 3: review tổng thể cả nhánh rồi quyết định merge.
