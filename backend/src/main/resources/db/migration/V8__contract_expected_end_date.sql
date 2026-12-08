-- Ngày hết hạn dự kiến của hợp đồng (tuỳ chọn, người dùng nhập khi tạo).
-- Khác end_date: end_date chỉ có khi hợp đồng đã kết thúc thật.
ALTER TABLE contract ADD COLUMN expected_end_date DATE;
