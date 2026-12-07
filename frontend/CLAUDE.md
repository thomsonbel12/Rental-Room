# Frontend — React + TypeScript + Vite

## Lệnh (chạy trong thư mục `frontend/`)

- Dev server: `npm run dev` → http://localhost:5173 (backend phải đang chạy ở 8080)
- Kiểm tra kiểu + build: `npm run build`
- Lint: `npm run lint` (dùng **oxlint**, không phải ESLint)

Chạy `npm run build` và `npm run lint` pass trước khi báo "xong".
Chưa có framework test cho frontend.

## Stack

- Node 26 LTS (Vite 8 cần Node ≥ 20.19), React 19, TypeScript 7, Vite 8
- Chưa dùng thư viện UI, router hay state management — hỏi trước khi thêm dependency mới.

## Quy ước code

- Chỉ function component + hooks, không class component.
- Mọi lời gọi API nằm trong `src/api/` (vd `src/api/rooms.ts`), dùng `fetch` với đường dẫn
  tương đối `/api/...` — không hard-code `http://localhost:8080`.
- Type cho dữ liệu API đặt trong `src/api/types.ts`, tên và field khớp DTO backend
  (`RoomResponse`, `CreateRoomRequest`...).
- Khi API trả lỗi, hiển thị trường `message` (tiếng Việt) từ body cho người dùng.
- Hiển thị tiền: `new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })`.
