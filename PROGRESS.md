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

## Bước tiếp theo

- Đợt 2 (Task 5–10): người ở cùng hợp đồng, chuyển giao, hoàn tác, trả cọc.
- Đợt 3 (Task 11–13): xe và phí xe.
