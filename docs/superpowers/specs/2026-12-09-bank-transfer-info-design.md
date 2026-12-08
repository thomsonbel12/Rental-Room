# Đợt 8 — Thông tin chuyển khoản

Thêm thông tin chuyển khoản của chủ trọ vào Cài đặt, rồi đưa vào tin nhắn hoá đơn và bản in hoá đơn **chưa thu**.
Không QR, không gọi dịch vụ ngoài, không thêm dependency, không đổi quy tắc tính tiền.

## 1. Backend

- Cài đặt là **một dòng** `billing_settings` (id = 1) → `V17__payment_settings.sql` thêm 3 cột **nullable** vào bảng này:
  `bank_name VARCHAR(100)`, `bank_account_number VARCHAR(30)`, `bank_account_holder VARCHAR(100)`. Không có dữ liệu mẫu.
- Endpoint **riêng** (quyết định): `GET|PUT /api/settings/payment` trong `SettingsController`, DTO
  `PaymentSettingsRequest` / `PaymentSettingsResponse` `{ bankName, bankAccountNumber, bankAccountHolder }` (đều có thể `null`).
  Lý do: thẻ Chuyển khoản lưu độc lập với form đơn giá; `PUT /api/settings/billing` giữ nguyên hợp đồng cũ nên không xoá nhầm
  thông tin ngân hàng (và ngược lại).
- Validation (400, tiếng Việt):
  - `bankName` ≤ 100 ký tự — "Tên ngân hàng tối đa 100 ký tự".
  - `bankAccountNumber` ≤ 30 ký tự — "Số tài khoản tối đa 30 ký tự"; chỉ chữ số và khoảng trắng (`^[0-9 ]*$`) —
    "Số tài khoản chỉ gồm chữ số và khoảng trắng".
  - `bankAccountHolder` ≤ 100 ký tự — "Tên chủ tài khoản tối đa 100 ký tự".
- Service: trim từng ô; chuỗi rỗng / chỉ khoảng trắng → lưu `null`. Không bắt buộc điền đủ cả 3 (lưu từng phần được);
  frontend chỉ hiện khối chuyển khoản khi đủ 3.

## 2. Frontend — Cài đặt

- Type `PaymentSettingsRequest` / `PaymentSettingsResponse`, API `getPaymentSettings` / `updatePaymentSettings` (`src/api/settings.ts`).
- Thẻ mới `<PaymentSettingsCard>` (tự tải như `AmenityCatalogCard`), tiêu đề "Thông tin chuyển khoản", form `.form-grid` 3 ô
  (Ngân hàng, Số tài khoản, Chủ tài khoản) + nút "Lưu thông tin chuyển khoản"; câu thành công / lỗi nằm trong thẻ.
  Trang Cài đặt dùng form thẳng trong thẻ (không dùng EditDrawer) nên thẻ này cũng vậy. Ô trống gửi `null`.
  Câu hướng dẫn: điền đủ 3 ô thì tin nhắn và bản in hoá đơn chưa thu có thêm thông tin chuyển khoản.

## 3. Tin nhắn hoá đơn

- `paymentLines(invoice, payment)` trong `src/lib/invoiceMessage.ts` trả về `[]` khi hoá đơn đã thu, `payment` là `null`
  hoặc thiếu bất kỳ ô nào; ngược lại:

  ```
  Chuyển khoản: <bankName> - <bankAccountNumber> - <bankAccountHolder>
  Nội dung: <ROOMCODE> T<MM>/<YYYY>
  ```

- `invoiceMessage(invoice, payment?)` nối hai dòng đó sau "Còn phải trả". Test so chuỗi chính xác: chưa thu + đủ 3 ô,
  đã thu (không có dòng chuyển khoản), thiếu một ô (không có).

## 4. Chi tiết hoá đơn / bản in

- `InvoiceDetail` tải thêm `getPaymentSettings()` (lỗi → coi như chưa có, không chặn trang). Hoá đơn chưa thu + đủ 3 ô →
  thẻ "Thông tin chuyển khoản" (có in) hiện đúng hai dòng `paymentLines`. Nút "Sao chép tin nhắn" truyền `payment` vào `invoiceMessage`.
