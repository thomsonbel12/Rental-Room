# Người ở theo hợp đồng, chuyển giao, trả cọc, xe và giao diện tiếng Việt — thiết kế

Ngày: 2026-12-08 · Nhánh: `fe-innovation` · Thay một phần B6 (người ở cùng) và B7a (một biển số / người).

## Vì sao

Chủ trọ dùng app hằng ngày, và trang Hợp đồng hiện không theo kịp thực tế:

- Người ở trong phòng thay đổi giữa chừng hợp đồng: có người dọn vào sau, có người dọn đi. Hiện người ở cùng chỉ chọn được lúc tạo hợp đồng và không có ngày vào / ngày đi.
- Khi người đứng tên dọn đi mà phòng vẫn còn người, hợp đồng phải **chuyển giao** cho người ở lại (thực tế ở phòng trọ).
- Khi kết thúc hợp đồng, chủ trọ cần ghi đã **trả cọc** chưa, trả cho ai.
- Một người có thể có **nhiều xe**, mỗi xe có **phí gửi riêng** cần thu trên hoá đơn.
- Giao diện: cột số lệch tiêu đề, chữ (nhãn trạng thái, ngày, tiền) xuống hàng làm vỡ bảng, lịch ngày / tháng hiện tiếng Anh ("mm/dd/yyyy").

## Mục tiêu

1. **Giao diện**: cột số căn phải cả tiêu đề lẫn ô; nhãn, ngày, tiền không xuống hàng; mọi ô ngày / tháng (11 chỗ) hiển thị và chọn bằng tiếng Việt, kiểu `dd/mm/yyyy`.
2. **Người ở**: mỗi người trong hợp đồng (kể cả người đứng tên) có vai trò, ngày vào, ngày đi; thêm người ở cùng bất cứ lúc nào qua popup; ghi người dọn đi; xem lịch sử.
3. **Chuyển giao**: người đứng tên dọn đi → chọn người đang ở trong phòng nhận hợp đồng; giữ nguyên hợp đồng, cọc, giá.
4. **Trả cọc**: với hợp đồng đã kết thúc, đánh dấu "Đã trả cọc", người nhận và ngày trả.
5. **Xe**: người thuê có nhiều xe (loại, biển số, phí/tháng); phí xe cộng vào hoá đơn của phòng mà chủ xe ở trong tháng đó.

## Không làm (non-goals)

- Không tính tiền lẻ theo ngày (tiền phòng, phí xe đều tính tròn tháng — giống hiện tại).
- Không ghi số tiền cọc trả lại, không trừ khấu hao / nợ vào cọc (người dùng: "chỉ cần đánh trạng thái là trả cọc và trả cho ai").
- Không bảng giá phí xe theo loại (người dùng chọn: **phí riêng cho từng xe**).
- Không tách hợp đồng / tạo hợp đồng mới khi chuyển giao (người dùng: B tiếp nhận luôn khoản cọc, A và B tự tính với nhau).

## Điều không được xảy ra (anti-goals)

- Một người "đang ở" hai phòng cùng lúc (đứng tên hay ở cùng đều tính).
- Hợp đồng còn hiệu lực mà không có người đứng tên đang ở.
- Đổi người ở / xe / phí làm thay đổi hoá đơn **đã lập** (hoá đơn là bản chụp, như hiện nay).
- Tạm tính ở Chi tiết phòng lệch với hoá đơn thật (phí xe phải đi cùng một nguồn).
- Ô ngày nhận / gửi sai định dạng: API vẫn dùng `YYYY-MM-DD` / `YYYY-MM`; chỉ phần hiển thị là `dd/mm/yyyy`.

## Ràng buộc

- Theo `CLAUDE.md` (gốc, `backend/`, `frontend/`): tiền `long`/số nguyên VND; DTO là record; lỗi nghiệp vụ trả `{ message }` tiếng Việt; đổi DTO thì đổi type FE cùng thay đổi; migration mới (V14+), không sửa migration cũ; test trước (TDD); `npm test`, `npm run build`, `npm run lint`, `./mvnw test` phải xanh.
- `BillingCalculator` vẫn là nơi duy nhất tính tiền; `src/lib/estimate.ts` cùng công thức.
- Dependency mới được người dùng đồng ý: `react-day-picker` + `date-fns` (locale `vi`). Không thêm thư viện khác.

## Các cách đã cân nhắc

**Lịch tiếng Việt** — (A, đã chọn) `react-day-picker` + `date-fns/locale/vi`: lịch chuẩn, điều hướng bàn phím sẵn, ít code tự giữ; ô chọn *tháng* tự làm. (B) Tự viết lưới lịch: không thêm thư viện nhưng tự lo bàn phím / trình đọc màn hình — chỗ dễ sai nhất. (C) Giữ `<input type="date">`: không thể ép tiếng Việt (trình duyệt theo ngôn ngữ giao diện của nó dù `lang="vi"`) — loại.

**Lưu người ở** — (A, đã chọn) một bảng **thành viên hợp đồng** cho mọi người (vai trò, ngày vào, ngày đi); `contract.tenant_id` giữ người đứng tên **hiện tại** cho truy vấn / hoá đơn đơn giản. (B) Giữ `contract_occupant` + bảng lịch sử chuyển giao riêng: ít đổi dữ liệu nhưng lịch sử nằm hai nơi và người đứng tên không có ngày vào / đi.

**Phí xe** — người dùng chọn **phí riêng từng xe** (thay vì bảng giá theo loại ở Cài đặt).

**Chuyển giao** — người dùng chọn **giữ nguyên hợp đồng, B tiếp nhận cọc** (thay vì đóng hợp đồng cũ + mở hợp đồng mới).

## Thiết kế đã quyết

Làm theo **3 đợt**, mỗi đợt dùng được ngay và có test riêng: (1) giao diện, (2) người ở / chuyển giao / trả cọc, (3) xe và phí xe.

### Đợt 1 — Giao diện

- **Căn cột**: cột số (tiền, chỉ số) căn phải ở **cả** `th` và `td` — trong `DataTable` (meta `className: 'num'` áp cho cả header) và các bảng thường (thêm `num` vào `th` tương ứng).
- **Không xuống hàng**: `.badge`, ngày, tiền (`.num`) có `white-space: nowrap`; ô hành động (ngày kết thúc + nút) không gãy dòng; `select` không cắt chữ gợi ý (rộng tối thiểu đủ "-- Chọn người thuê --"). Bảng rộng thì cuộn ngang trong `.table-wrap` như hiện tại.
- **Ô ngày** `DateInput` (thay mọi `<input type="date">`): ô gõ `dd/mm/yyyy` + nút mở lịch (`react-day-picker`, `locale={vi}`, tuần bắt đầu thứ Hai); hỗ trợ `min`, `max`, `required`, nhãn qua `<label>`; giá trị ra / vào là `'YYYY-MM-DD'` hoặc `''`. Gõ sai ngày → báo "Ngày không hợp lệ (dd/mm/yyyy)".
- **Ô tháng** `MonthInput` (thay mọi `<input type="month">`): hiển thị "Tháng 11/2026"; popup gồm năm (‹ ›) và 12 nút "Th 1"… "Th 12"; giá trị `'YYYY-MM'`.
- Hai component dùng chung một popup / popover nhỏ (đóng bằng Escape, bấm ra ngoài, trả focus về nút mở).

### Đợt 2 — Người ở, chuyển giao, trả cọc

**Dữ liệu**
- Bảng mới `contract_member(id, contract_id, tenant_id, role HOLDER|OCCUPANT, move_in_date, move_out_date NULL)`. Migration chuyển dữ liệu: mỗi hợp đồng có một dòng HOLDER (ngày vào = `start_date`, ngày đi = `end_date`), mỗi dòng `contract_occupant` thành OCCUPANT (ngày vào = `start_date`, ngày đi = `end_date`); sau đó bỏ `contract_occupant`.
- `contract` thêm `deposit_refunded_to` (tenant, NULL) và `deposit_refunded_date` (NULL). `contract.tenant_id` = người đứng tên hiện tại.
- "Đang ở" = dòng thành viên có `move_out_date` NULL của hợp đồng ACTIVE.

**Quy tắc**
- Tạo hợp đồng: người đứng tên + người ở cùng (chọn qua popup) đều vào với ngày vào = ngày bắt đầu. Không ai được "đang ở" hợp đồng ACTIVE khác (409, tên + phòng). Luật này nay áp cho **cả người đứng tên** — thay ruling B6 cũ (người đứng tên thuê nhiều phòng): theo anti-goal "một người không ở hai phòng".
- Thêm người ở cùng (hợp đồng ACTIVE): chọn người + ngày vào (≥ ngày bắt đầu hợp đồng, ≤ hôm nay). Cùng luật "không đang ở nơi khác".
- Người ở cùng dọn đi: ngày đi (≥ ngày vào, ≤ hôm nay). Không xoá dòng.
- Người đứng tên **không** "dọn đi" trực tiếp: phải **Chuyển giao** (chọn một người đang ở cùng + ngày) → dòng HOLDER cũ có ngày đi, người nhận đổi vai trò thành HOLDER (giữ ngày vào gốc), `contract.tenant_id` đổi sang người nhận. Không còn ai ở cùng → app gợi ý kết thúc hợp đồng.
- Kết thúc hợp đồng: mọi thành viên đang ở nhận ngày đi = ngày kết thúc.
- **Không chồng ngày** *(mình quyết)*: khi tạo hợp đồng hoặc thêm người, ngày vào phải ≥ ngày đi gần nhất của người đó ở **mọi** hợp đồng khác (và ở chính hợp đồng này nếu quay lại). Không thì 400 "<TÊN> dọn khỏi phòng <P> ngày dd/mm/yyyy, ngày vào phải từ ngày đó trở đi". Nhờ vậy, khoảng thời gian ở của một người không chồng lên nhau (chỉ có thể chạm nhau đúng một ngày).
- Quay lại sau khi dọn đi *(mình quyết)*: tạo dòng thành viên mới; dòng cũ giữ nguyên.
- **Hoàn tác** (người dùng chọn): chỉ thay đổi người ở **gần nhất** của một hợp đồng ACTIVE mới hoàn tác được:
  - thêm người → xoá dòng đó;
  - dọn đi → bỏ ngày đi, nhưng người đó không được đang ở nơi khác (409);
  - chuyển giao → người đứng tên cũ bỏ ngày đi và làm HOLDER lại, người nhận về OCCUPANT, `contract.tenant_id` về người cũ.

  Không có chức năng sửa ngày tuỳ ý. Thao tác lúc tạo hợp đồng không hoàn tác được: muốn bỏ thì xoá hợp đồng như hiện nay. Hoàn tác không đổi hoá đơn đã lập. Cách biết "thay đổi gần nhất" (vd một bảng nhật ký nhỏ) do người làm chọn.
- Dữ liệu cũ *(mình quyết)*: nếu một người đang đứng tên nhiều hợp đồng ACTIVE (ruling B6 cũ cho phép), migration giữ nguyên, không báo lỗi. Luật mới chỉ chặn thao tác mới. App là dữ liệu học tập, nên không làm luồng dọn dẹp.
- Trả cọc: chỉ cho hợp đồng ENDED; chọn người nhận trong các thành viên từng ở hợp đồng đó + ngày (mặc định hôm nay). Có thể bỏ đánh dấu nếu ghi nhầm.
- Hoá đơn lập sau chuyển giao ghi tên người đứng tên hiện tại; hoá đơn cũ giữ tên cũ (đã là bản chụp).

**Giao diện**
- Popup **Chọn người ở cùng** (dùng ở form Tạo hợp đồng và khi Thêm người ở): ô tìm theo tên / số điện thoại, danh sách ô tick; chỉ hiện người không đang ở hợp đồng ACTIVE nào và không phải người đứng tên. Danh sách "đang ở" lấy từ backend, **không** phụ thuộc bộ lọc trạng thái của trang.
- Chi tiết phòng: thẻ **Người ở** của hợp đồng hiện tại — bảng (tên, vai trò, ngày vào, ngày đi) gồm cả lịch sử; nút Thêm người ở, Dọn đi (từng người ở cùng), Chuyển giao, và **Hoàn tác** (ghi rõ đang hoàn tác việc gì, vd "Hoàn tác: Nguyễn B dọn đi 05/12/2026"; có bước xác nhận).
- Trang Hợp đồng: cột "Người ở cùng" hiện người **đang** ở cùng; hợp đồng đã kết thúc có nhãn "Chưa trả cọc" / "Đã trả cọc — <tên>, dd/mm/yyyy" và nút **Trả cọc** (popup chọn người + ngày).

### Đợt 3 — Xe và phí xe

- Bảng `vehicle(id, tenant_id, type MOTORBIKE|BICYCLE|CAR|OTHER, plate NULL, monthly_fee ≥ 0, note NULL)`. Migration chuyển `tenant.license_plate` có giá trị thành một xe MOTORBIKE phí 0, rồi bỏ cột `license_plate` (B7a) khỏi DB, DTO, type FE và bảng Người thuê.
- Quản lý xe ở trang Người thuê: mỗi người một nút "Xe (n)" mở popup danh sách xe (thêm / sửa / xoá; loại, biển số, phí/tháng bằng `MoneyInput`, ghi chú). Bảng Người thuê có cột "Xe" tóm tắt (vd "2 xe").
- **Tính phí**: mỗi xe chỉ thu **một lần mỗi tháng**, ở **phòng của đầu tháng** (người dùng chọn).
  - Với mỗi người, xét các lần ở **giao** tháng P: ngày vào ≤ cuối tháng, và ngày đi trống hoặc ≥ ngày 1.
  - Chọn lần có **ngày vào sớm nhất**. Nhờ luật "không chồng ngày", đó là phòng người đó đang ở ngày 1, hoặc phòng đầu tiên họ dọn vào nếu họ đến giữa tháng.
  - Hoá đơn tháng P của phòng đó cộng một dòng cho mỗi xe của người đó. Phòng khác không thu.
  - Nếu ngày vào sớm nhất trùng nhau: chọn lần ở có ngày đi trống hoặc muộn hơn. Ngày đi là ngày cuối còn tính (giống tiền phòng): người chuyển từ P101 sang P102 đúng ngày 1 thì tháng đó vẫn tính ở P101 (đã chốt với người dùng 2026-12-08); từ tháng sau mới ở P102. Dòng hoá đơn kiểu `FIXED_FEE`, mô tả vd "Gửi xe máy 59X1-123.45" (xe không biển: "Gửi xe đạp"). Thứ tự: phí chung → phí riêng phòng → phí xe. Xe phí 0 không tạo dòng.
- Tạm tính: backend trả danh sách phí xe của phòng theo tháng (endpoint riêng, cùng hàm backend dùng khi lập hoá đơn) → `estimateBill` nhận thêm danh sách này; không tự tính lại ở FE.
- Xoá xe / đổi phí không ảnh hưởng hoá đơn đã lập.

## Để người làm tự quyết

- Tên endpoint, tên DTO / component cụ thể; cấu trúc file (theo quy ước package theo tính năng).
- Cách làm popup (div `role="dialog"` + quản lý focus, hoặc `<dialog>`), miễn chạy được trong jsdom để test.
- Kiểu gõ trong `DateInput` (tự chèn dấu `/` hay không), miễn chấp nhận `dd/mm/yyyy`.
- Có tách `MonthInput` thành popup riêng hay dùng lại khung với `DateInput`.
- Thứ tự task trong từng đợt, cách chia commit.
