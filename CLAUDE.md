# Rental Room — App quản lý phòng trọ

<!-- Ghi chú cho người: comment HTML như dòng này bị loại bỏ trước khi đưa vào context của Claude. -->

Ứng dụng giúp chủ nhà trọ quản lý phòng, người thuê, hợp đồng và hóa đơn hàng tháng.
Đây là project học tập: ưu tiên code dễ đọc hơn code "thông minh".

## Cấu trúc

Hai project độc lập trong cùng một repo, mỗi bên có CLAUDE.md riêng với lệnh và quy ước chi tiết:

- `backend/` — Spring Boot REST API (cổng 8080). Xem `backend/CLAUDE.md`.
- `frontend/` — React + TypeScript + Vite (cổng 5173). Xem `frontend/CLAUDE.md`.

FE và BE chỉ giao tiếp qua HTTP JSON. Mọi endpoint BE bắt đầu bằng `/api`;
khi dev, Vite proxy `/api/*` sang `localhost:8080` nên không cần cấu hình CORS.

Chạy cả hai khi dev (2 terminal):
1. `cd backend && ./mvnw spring-boot:run`
2. `cd frontend && npm run dev` → mở http://localhost:5173

Khi đổi DTO ở backend, cập nhật luôn type tương ứng ở frontend trong cùng một thay đổi.

## Thuật ngữ nghiệp vụ

| Tiếng Việt | Tên trong code |
|---|---|
| Phòng | `Room` |
| Người thuê | `Tenant` |
| Hợp đồng thuê | `Contract` |
| Hóa đơn tháng | `Invoice` |
| Chỉ số điện / nước | `electricityReading` / `waterReading` |

- Một phòng chỉ có tối đa **một** hợp đồng đang hiệu lực tại một thời điểm.
- Tiền điện = (chỉ số mới − chỉ số cũ) × đơn giá. Tiền nước tính tương tự.
- Tiền tệ là VND, luôn là số nguyên (đơn vị đồng) ở cả FE và BE.
- Tên biến, class, hàm bằng tiếng Anh; chữ hiển thị cho người dùng bằng tiếng Việt.

## Model khi làm việc với Claude

- Viết code / thực hiện task: dùng model **Opus 5.5**, effort **medium**.
- Commit: chuyển sang model **Haiku** (giao bước `git add` + `git commit` cho một subagent chạy Haiku), không commit bằng model lớn.
