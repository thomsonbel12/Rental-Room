-- Mã phòng và tên người thuê luôn lưu chữ hoa (service tự chuyển khi lưu từ nay).
-- Chuyển dữ liệu đã có cho đồng bộ, kể cả tên người thuê đã chụp vào hoá đơn cũ.
-- Mã phòng vốn đã được RoomService chuyển chữ hoa từ đầu, nên UPPER không tạo mã trùng.
UPDATE room SET code = UPPER(code);
UPDATE tenant SET full_name = UPPER(full_name);
UPDATE invoice SET tenant_name = UPPER(tenant_name);
