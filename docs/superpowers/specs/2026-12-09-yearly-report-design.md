# Báo cáo năm (Đợt 13) — thiết kế

## Mục tiêu

Một trang "Báo cáo" cho chủ trọ xem cả năm: thu, nợ, chi, lãi / lỗ, lấp đầy theo tháng và theo phòng, xuất CSV.

## Backend — package `report`

`GET /api/reports/yearly?year=YYYY` (`ReportController` → `ReportService`, chỉ đọc).
`year` ngoài 2000..2100 → 400 "Năm phải từ 2000 đến 2100"; thiếu / không phải số → 400 (handler chung).

```
{ year,
  months: [{ period:'YYYY-MM', invoicedTotal, paidTotal, unpaidTotal, expenseTotal, profit,
             occupiedRooms, totalRooms, occupancyPercent }]   // luôn đủ 12 tháng
  rooms:  [{ roomId, roomCode, invoicedTotal, paidTotal, unpaidTotal, monthsInvoiced }]  // mọi phòng hiện có, theo mã
  totals: { invoicedTotal, paidTotal, unpaidTotal, expenseTotal, profit, averageOccupancyPercent } }
```

Định nghĩa (tiền là `long` VND):

- `invoicedTotal` = tổng `invoice.total` của hoá đơn có **tháng hoá đơn** (period) đó; `paidTotal` = phần của hoá đơn `PAID`;
  `unpaidTotal` = `invoicedTotal − paidTotal`.
- `expenseTotal` = tổng khoản chi có `expense_date` trong tháng đó (theo ngày chi).
- `profit` = `paidTotal − expenseTotal` — **cùng cơ sở với `profitAndLoss` ở frontend**: tiền đã thu của hoá đơn theo tháng
  hoá đơn trừ chi theo ngày chi (không theo ngày thu tiền thật `paidAt`).
- `occupiedRooms` = số phòng (hiện còn) có hợp đồng — ACTIVE hay ENDED — chồng lên ít nhất một ngày của tháng
  (`startDate ≤ cuối tháng` và (`endDate` null hoặc `endDate ≥ đầu tháng`)). `totalRooms` = số phòng **hiện tại**.
  `occupancyPercent` = làm tròn `occupied × 100 / total` (0 nếu không có phòng).
- Tháng **sau tháng hiện tại** (theo `Clock`, múi giờ `Asia/Ho_Chi_Minh`) có `occupancyPercent` = **null** — chưa tới, không phải 0%
  (`occupiedRooms` 0); tiền thì vẫn là số thật (thường là 0). Frontend hiện "—" / "chưa tới", CSV ô trống.
- Tháng hiện tại chỉ xét tới **hôm nay**: hợp đồng bắt đầu sau hôm nay chưa lấp tháng này (vẫn là luật "ít nhất một ngày chồng lên",
  với ngày cuối của tháng hiện tại = hôm nay).
- `averageOccupancyPercent` = làm tròn trung bình lấp đầy của các tháng đã bắt đầu (≤ tháng hiện tại); năm tương lai → 0.
- Giới hạn đã biết: số phòng là số **hiện tại** cho mọi tháng (phòng thêm / xoá giữa năm làm lệch % các tháng cũ); phòng đã xoá không có
  trong bảng theo phòng dù từng có hoá đơn.
- Mỗi phòng: tổng hoá đơn / đã thu / còn nợ trong năm, `monthsInvoiced` = số tháng có hoá đơn.

Truy vấn: 4 truy vấn mỗi lời gọi, không N+1 — phòng (`findAllByOrderByCodeAsc`), hoá đơn của năm (projection
`roomId, period, total, status`), khoản chi của năm (`findAllByDateBetween…` có sẵn), hợp đồng chồng lên năm
(projection `roomId, startDate, endDate`). Gộp theo tháng / phòng bằng Java.

Test: `@SpringBootTest @Transactional` (đã thu / chưa thu, biên tháng của khoản chi, lấp đầy: hợp đồng bắt đầu / kết thúc
giữa tháng, hợp đồng ENDED, tháng tương lai với `Clock` cố định, năm rỗng, kiểm tra năm) + `@WebMvcTest` cho controller.

## Frontend — trang "Báo cáo"

- PageKey `reports`, menu "Báo cáo" (icon `ChartColumn`) cuối nhóm Hằng tháng, sau Sửa chữa.
- `src/api/reports.ts` (`getYearlyReport(year)`), type `YearlyReportResponse` … trong `api/types.ts`.
- Đầu trang: chọn năm (nút Năm trước / Năm sau + `<select>`, mặc định năm nay).
- Thẻ số liệu (component `Stat` tách ra `src/components/Stat.tsx`, lưới riêng `.stat-grid-5`): Doanh thu đã thu, Còn nợ,
  Chi phí, Lãi / lỗ, Lấp đầy TB.
- Biểu đồ (HTML/CSS như `RevenueChart`, mỗi biểu đồ một trục, chú giải, tooltip, bảng số liệu trong `<details>`):
  1. Doanh thu 12 tháng — dùng lại `RevenueChart` (Đã thu + Còn nợ chồng), nhãn ngắn `T1…T12`.
  2. Chi phí và lãi / lỗ — `MonthBarChart` cột nhóm, có đường 0, lỗ là cột đi xuống. Màu mới `--chart-expense`
     (#6a4ce2 / tối #9887ef) và `--chart-profit` (#0a8a6e / tối #14a88a), đã qua validator dataviz (sáng trên #fcfcfd,
     tối trên #202934: CVD ΔE 21.5 / 14.9, thường 27.9 / 23.3, đều ≥ 3:1).
  3. Lấp đầy theo tháng — `MonthBarChart` một chuỗi (`--primary`), trục 0–100%.
- Bảng theo phòng: sắp theo Đã thu (bấm tiêu đề đổi chiều), mã phòng là `RoomLink`; điện thoại thành thẻ (`table-responsive`).
- Xuất CSV: `bao-cao-thang-YYYY.csv` (bảng tháng) và `bao-cao-phong-YYYY.csv` (bảng phòng), hàm thuần trong `lib/exports.ts`.
- Hàm thuần `src/lib/reports.ts` (nhãn tháng, sắp xếp phòng, dữ liệu biểu đồ) có test.
