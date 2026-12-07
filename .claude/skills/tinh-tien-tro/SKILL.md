---
name: tinh-tien-tro
description: Tính tiền trọ tháng và xuất hoá đơn (hóa đơn) cho từng phòng từ chỉ số điện nước cũ/mới. Dùng khi người dùng muốn tính tiền điện nước, chốt chỉ số công tơ, lập hoặc in hoá đơn tiền phòng, hay hỏi phòng nào phải trả bao nhiêu tháng này.
argument-hint: "[YYYY-MM] [file-chi-so.csv]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/tinh-tien.mjs" *)
---

# Tính tiền trọ

Mọi phép tính tiền do script làm. Không tự nhân, cộng tiền bằng tay, kể cả khi chỉ có một phòng.

## Các bước

1. **Tháng** (`YYYY-MM`): lấy từ tham số nếu có (`$ARGUMENTS`); nếu không có, hỏi người dùng, gợi ý tháng hiện tại.
2. **Dữ liệu chỉ số:**
   - Tham số có đường dẫn file `.csv` → dùng file đó.
   - Không có file → hỏi chỉ số từng phòng, ghi vào `hoa-don/<YYYY-MM>/chi-so.csv` (ở thư mục gốc project)
     theo định dạng bên dưới, rồi cho người dùng xem lại bảng và xác nhận trước khi tính.
3. **Chạy script** (từ thư mục gốc project):
   ```bash
   node "${CLAUDE_SKILL_DIR}/scripts/tinh-tien.mjs" <file.csv> <YYYY-MM> hoa-don/<YYYY-MM>
   ```
4. **Script báo lỗi** (exit code khác 0): đưa nguyên danh sách lỗi cho người dùng và hỏi số đúng.
   Không tự sửa chỉ số. Chỉ số mới nhỏ hơn cũ có thể do thay công tơ — hỏi người dùng, đừng đoán.
5. **Báo kết quả:** in bảng tổng hợp script trả về, kèm đường dẫn các file hoá đơn.

## Định dạng CSV

```csv
phong,nguoi_thue,tien_phong,dien_cu,dien_moi,nuoc_cu,nuoc_moi
P101,Nguyễn Văn A,2500000,1200,1325,340,352
```

- Các cột số là số nguyên, không có dấu chấm phân cách nghìn. `tien_phong` tính bằng đồng.
- `nguoi_thue` được để trống. Tên người thuê không được chứa dấu phẩy.

## Đơn giá và mẫu hoá đơn

- Đơn giá điện, nước và phí cố định: [don-gia.json](don-gia.json). Chỉ sửa khi người dùng yêu cầu rõ,
  và báo lại "giá cũ → giá mới".
- Mẫu hoá đơn: [mau-hoa-don.md](mau-hoa-don.md). Các placeholder `{{...}}` do script điền;
  thêm placeholder mới thì phải sửa script tương ứng.
