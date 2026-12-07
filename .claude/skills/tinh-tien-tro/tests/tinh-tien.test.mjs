// Test trường hợp biên cho scripts/tinh-tien.mjs (chạy như CLI qua child_process).
// Chạy: node --test .claude/skills/tinh-tien-tro/tests/
//
// Đơn giá lấy từ don-gia.json tại thời điểm viết test:
//   điện 3.500 đ/kWh, nước 20.000 đ/m³, phí cố định = Internet 100.000 + Rác 30.000 = 130.000 đ.
// Mọi số tiền kỳ vọng bên dưới được tính tay theo các đơn giá này.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../scripts/tinh-tien.mjs', import.meta.url));
const HEADER = 'phong,nguoi_thue,tien_phong,dien_cu,dien_moi,nuoc_cu,nuoc_moi';

/**
 * Ghi CSV vào thư mục tạm, chạy script, trả về kết quả. Thư mục tạm bị xoá khi test kết thúc.
 * - csv: nội dung file (string) hoặc null để không tạo file.
 * - args: hàm ({ csvPath, outDir }) => mảng tham số, nếu muốn tự dựng tham số.
 */
function chay(t, csv, { thang = '2026-11', args } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'tinh-tien-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const csvPath = join(dir, 'chi-so.csv');
  const outDir = join(dir, 'hoa-don');
  if (csv !== null) writeFileSync(csvPath, csv, 'utf8');
  const argv = args ? args({ csvPath, outDir }) : [csvPath, thang, outDir];
  const r = spawnSync(process.execPath, [SCRIPT, ...argv], { encoding: 'utf8', cwd: dir });
  return {
    code: r.status,
    stdout: r.stdout,
    stderr: r.stderr,
    dir,
    outDir,
    files: () => (existsSync(outDir) ? readdirSync(outDir).sort() : []),
    read: (name) => readFileSync(join(outDir, name), 'utf8'),
  };
}

const csv = (...rows) => [HEADER, ...rows].join('\n') + '\n';
/** Lấy dòng bảng trong hoá đơn bắt đầu bằng "| <khoản> |". */
const dong = (md, khoan) => md.split(/\r?\n/).find((l) => l.startsWith(`| ${khoan} |`));
const tongHoaDon = (md) => md.match(/\*\*TỔNG CỘNG\*\* \| \| \| \| \| \*\*(.+?)\*\*/)?.[1];

/** Kiểm tra chung cho mọi trường hợp lỗi dữ liệu: exit 1, không tạo thư mục / file nào, không có stack trace. */
function assertLoiDuLieu(r) {
  assert.equal(r.code, 1, `exit code phải là 1. stderr:\n${r.stderr}`);
  assert.equal(existsSync(r.outDir), false, 'không được tạo thư mục xuất khi dữ liệu lỗi');
  assert.equal(r.stdout, '', 'không được in bảng tổng hợp khi dữ liệu lỗi');
  assert.doesNotMatch(r.stderr, /\n\s+at /, 'không được lộ stack trace cho người dùng');
}

// ---------------------------------------------------------------------------
describe('tính tiền đúng (exit 0)', () => {
  test('một phòng cơ bản: số tiền từng khoản và tổng', (t) => {
    // Điện: 1325 - 1200 = 125 kWh × 3.500 = 437.500
    // Nước: 352 - 340 = 12 m³ × 20.000 = 240.000
    // Tổng: 2.500.000 + 437.500 + 240.000 + 130.000 = 3.307.500
    const r = chay(t, csv('P101,Nguyễn Văn A,2500000,1200,1325,340,352'));
    assert.equal(r.code, 0, r.stderr);
    assert.deepEqual(r.files(), ['P101.md']);
    const md = r.read('P101.md');
    assert.match(md, /^# HOÁ ĐƠN TIỀN TRỌ THÁNG 11\/2026$/m);
    assert.match(md, /^\*\*Phòng:\*\* P101$/m);
    assert.match(md, /^\*\*Người thuê:\*\* Nguyễn Văn A$/m);
    assert.match(md, /^\*\*Ngày lập:\*\* \d{2}\/\d{2}\/\d{4}$/m);
    assert.equal(dong(md, 'Tiền phòng'), '| Tiền phòng | | | | | 2.500.000 đ |');
    assert.equal(dong(md, 'Điện (kWh)'), '| Điện (kWh) | 1.200 | 1.325 | 125 | 3.500 đ | 437.500 đ |');
    assert.equal(dong(md, 'Nước (m³)'), '| Nước (m³) | 340 | 352 | 12 | 20.000 đ | 240.000 đ |');
    assert.equal(dong(md, 'Internet'), '| Internet | | | | | 100.000 đ |');
    assert.equal(dong(md, 'Rác, vệ sinh'), '| Rác, vệ sinh | | | | | 30.000 đ |');
    assert.equal(tongHoaDon(md), '3.307.500 đ');
    assert.doesNotMatch(md, /\{\{|\}\}/, 'không còn placeholder chưa điền');
    assert.match(r.stdout, /^\| P101 \| 125 \| 12 \| 3\.307\.500 đ \| .*P101\.md \|$/m);
    assert.match(r.stdout, /Tổng thu tháng 2026-11: 3\.307\.500 đ \(1 phòng\)/);
  });

  test('tiêu thụ bằng 0 (mới = cũ): chỉ còn tiền phòng + phí cố định', (t) => {
    // Điện 500 - 500 = 0 → 0 đ; nước 100 - 100 = 0 → 0 đ
    // Tổng: 3.000.000 + 0 + 0 + 130.000 = 3.130.000
    const r = chay(t, csv('P102,B,3000000,500,500,100,100'));
    assert.equal(r.code, 0, r.stderr);
    const md = r.read('P102.md');
    assert.equal(dong(md, 'Điện (kWh)'), '| Điện (kWh) | 500 | 500 | 0 | 3.500 đ | 0 đ |');
    assert.equal(dong(md, 'Nước (m³)'), '| Nước (m³) | 100 | 100 | 0 | 20.000 đ | 0 đ |');
    assert.equal(tongHoaDon(md), '3.130.000 đ');
  });

  test('tất cả bằng 0 (phòng miễn phí, công tơ mới): tổng = phí cố định', (t) => {
    // 0 + 0×3.500 + 0×20.000 + 130.000 = 130.000
    const r = chay(t, csv('P000,,0,0,0,0,0'));
    assert.equal(r.code, 0, r.stderr);
    assert.equal(tongHoaDon(r.read('P000.md')), '130.000 đ');
  });

  test('nhiều phòng: tổng thu tháng là tổng các hoá đơn', (t) => {
    // P101: 3.307.500 (như test cơ bản)
    // P102: 3.000.000 + 0 + 0 + 130.000 = 3.130.000
    // P103: 1.800.000 + (2010-2000=10)×3.500=35.000 + (51-50=1)×20.000=20.000 + 130.000 = 1.985.000
    // Tổng: 3.307.500 + 3.130.000 + 1.985.000 = 8.422.500
    const r = chay(t, csv(
      'P101,Nguyễn Văn A,2500000,1200,1325,340,352',
      'P102,Trần Thị B,3000000,500,500,100,100',
      'P103,Lê C,1800000,2000,2010,50,51',
    ));
    assert.equal(r.code, 0, r.stderr);
    assert.deepEqual(r.files(), ['P101.md', 'P102.md', 'P103.md']);
    assert.equal(tongHoaDon(r.read('P103.md')), '1.985.000 đ');
    assert.match(r.stdout, /Tổng thu tháng 2026-11: 8\.422\.500 đ \(3 phòng\)/);
  });

  test('số lớn nhưng vẫn an toàn: định dạng nghìn đúng', (t) => {
    // Điện: 1.000.000 - 0 = 1.000.000 kWh × 3.500 = 3.500.000.000
    // Nước: 100.000 m³ × 20.000 = 2.000.000.000
    // Tổng: 1.000.000.000 + 3.500.000.000 + 2.000.000.000 + 130.000 = 6.500.130.000
    const r = chay(t, csv('P999,X,1000000000,0,1000000,0,100000'));
    assert.equal(r.code, 0, r.stderr);
    const md = r.read('P999.md');
    assert.equal(dong(md, 'Điện (kWh)'), '| Điện (kWh) | 0 | 1.000.000 | 1.000.000 | 3.500 đ | 3.500.000.000 đ |');
    assert.equal(dong(md, 'Nước (m³)'), '| Nước (m³) | 0 | 100.000 | 100.000 | 20.000 đ | 2.000.000.000 đ |');
    assert.equal(tongHoaDon(md), '6.500.130.000 đ');
  });

  test('khoảng trắng thừa quanh ô và tên cột được bỏ qua', (t) => {
    // Giống test cơ bản → 3.307.500
    const r = chay(t,
      ' phong , nguoi_thue ,tien_phong, dien_cu,dien_moi ,nuoc_cu,nuoc_moi\n' +
      '  P101 ,  Nguyễn Văn A  , 2500000 ,1200 , 1325,340,352  \n');
    assert.equal(r.code, 0, r.stderr);
    assert.deepEqual(r.files(), ['P101.md']);
    const md = r.read('P101.md');
    assert.match(md, /^\*\*Người thuê:\*\* Nguyễn Văn A$/m);
    assert.equal(tongHoaDon(md), '3.307.500 đ');
  });

  test('file có BOM UTF-8 và xuống dòng CRLF (Excel trên Windows)', (t) => {
    // Giống test cơ bản → 3.307.500
    const r = chay(t, '\uFEFF' + HEADER + '\r\nP101,Nguyễn Văn A,2500000,1200,1325,340,352\r\n');
    assert.equal(r.code, 0, r.stderr);
    const md = r.read('P101.md');
    assert.match(md, /^\*\*Người thuê:\*\* Nguyễn Văn A$/m, 'không được dính \\r vào tên');
    assert.equal(tongHoaDon(md), '3.307.500 đ');
  });

  test('đảo thứ tự cột: đọc theo header, không theo vị trí', (t) => {
    // nuoc_moi,nuoc_cu,dien_moi,dien_cu,tien_phong,nguoi_thue,phong
    // Điện 1325-1200=125 → 437.500; nước 352-340=12 → 240.000; tổng 3.307.500
    const r = chay(t, 'nuoc_moi,nuoc_cu,dien_moi,dien_cu,tien_phong,nguoi_thue,phong\n352,340,1325,1200,2500000,Nguyễn Văn A,P101\n');
    assert.equal(r.code, 0, r.stderr);
    assert.equal(tongHoaDon(r.read('P101.md')), '3.307.500 đ');
  });

  test('thừa cột ở header (ghi_chu) thì bỏ qua cột đó', (t) => {
    // 2.000.000 + (110-100=10)×3.500=35.000 + (22-20=2)×20.000=40.000 + 130.000 = 2.205.000
    const r = chay(t, HEADER + ',ghi_chu\nP201,D,2000000,100,110,20,22,đã thu cọc\n');
    assert.equal(r.code, 0, r.stderr);
    assert.equal(tongHoaDon(r.read('P201.md')), '2.205.000 đ');
  });

  test('dòng trống (kể cả chỉ có khoảng trắng) giữa và cuối file bị bỏ qua', (t) => {
    // P1: 1.000.000 + 1×3.500 + 0 + 130.000 = 1.133.500
    // P2: 1.000.000 + 0 + 1×20.000 + 130.000 = 1.150.000; tổng 2.283.500
    const r = chay(t, HEADER + '\n\n   \nP1,,1000000,0,1,0,0\n\n\t\nP2,,1000000,0,0,0,1\n\n\n');
    assert.equal(r.code, 0, r.stderr);
    assert.deepEqual(r.files(), ['P1.md', 'P2.md']);
    assert.match(r.stdout, /Tổng thu tháng 2026-11: 2\.283\.500 đ \(2 phòng\)/);
  });

  test('số có số 0 ở đầu (0100) được hiểu là số thập phân 100', (t) => {
    // Điện 0110 - 0100 = 10 kWh × 3.500 = 35.000; nước 0; 500.000 + 35.000 + 130.000 = 665.000
    const r = chay(t, csv('P1,,0500000,0100,0110,007,007'));
    assert.equal(r.code, 0, r.stderr);
    const md = r.read('P1.md');
    assert.equal(dong(md, 'Điện (kWh)'), '| Điện (kWh) | 100 | 110 | 10 | 3.500 đ | 35.000 đ |');
    assert.equal(tongHoaDon(md), '665.000 đ');
  });

  test('người thuê để trống → "(chưa ghi)"', (t) => {
    // 1.000.000 + 0 + 0 + 130.000 = 1.130.000
    const r = chay(t, csv('P1,,1000000,5,5,5,5'));
    assert.equal(r.code, 0, r.stderr);
    const md = r.read('P1.md');
    assert.match(md, /^\*\*Người thuê:\*\* \(chưa ghi\)$/m);
    assert.equal(tongHoaDon(md), '1.130.000 đ');
  });

  test('tên có dấu tiếng Việt (tổ hợp đủ thanh) giữ nguyên UTF-8', (t) => {
    const ten = 'Đặng Thị Ánh Tuyết Ữ Ỹ ỗ';
    const r = chay(t, csv(`P1,${ten},1000000,5,5,5,5`));
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.read('P1.md'), new RegExp(`^\\*\\*Người thuê:\\*\\* ${ten}$`, 'm'));
  });

  test('tên người thuê chứa {{tong}}, $& và | được in nguyên văn, không làm sai tổng', (t) => {
    // 1.000.000 + (3-1=2)×3.500=7.000 + 0 + 130.000 = 1.137.000
    const ten = '{{tong}} $& $1 a|b {{khong_co}}';
    const r = chay(t, csv(`P1,${ten},1000000,1,3,0,0`));
    assert.equal(r.code, 0, r.stderr);
    const md = r.read('P1.md');
    assert.ok(md.includes(`**Người thuê:** ${ten}\n`), `dòng người thuê bị biến đổi:\n${md}`);
    assert.equal(tongHoaDon(md), '1.137.000 đ');
  });

  test('tên phòng chứa ../ và \\ không thoát ra ngoài thư mục xuất', (t) => {
    // Mỗi phòng: 1.000.000 + 0 + 0 + 130.000 = 1.130.000
    const r = chay(t, csv('../../evil,,1000000,0,0,0,0', '..\\..\\evil2,,1000000,0,0,0,0', '..,,1000000,0,0,0,0'));
    assert.equal(r.code, 0, r.stderr);
    // '/' và '\' bị thay bằng '-': "../../evil" → "..-..-evil.md", "..\..\evil2" → "..-..-evil2.md", ".." → "...md"
    // (sắp xếp theo mã ký tự: '-' 0x2D đứng trước '.' 0x2E)
    assert.deepEqual(r.files(), ['..-..-evil.md', '..-..-evil2.md', '...md']);
    // Thư mục tạm chỉ được chứa file CSV và thư mục xuất
    assert.deepEqual(readdirSync(r.dir).sort(), ['chi-so.csv', 'hoa-don']);
    assert.equal(tongHoaDon(r.read('..-..-evil.md')), '1.130.000 đ');
    assert.match(r.read('..-..-evil.md'), /^\*\*Phòng:\*\* \.\.\/\.\.\/evil$/m);
  });

  test('tháng 01 và 12 hiển thị MM/YYYY', (t) => {
    const r1 = chay(t, csv('P1,,1,0,0,0,0'), { thang: '2027-01' });
    assert.equal(r1.code, 0, r1.stderr);
    assert.match(r1.read('P1.md'), /^# HOÁ ĐƠN TIỀN TRỌ THÁNG 01\/2027$/m);
    const r2 = chay(t, csv('P1,,1,0,0,0,0'), { thang: '2026-12' });
    assert.equal(r2.code, 0, r2.stderr);
    assert.match(r2.read('P1.md'), /^# HOÁ ĐƠN TIỀN TRỌ THÁNG 12\/2026$/m);
    // 1 + 0 + 0 + 130.000 = 130.001
    assert.equal(tongHoaDon(r2.read('P1.md')), '130.001 đ');
  });
});

// ---------------------------------------------------------------------------
describe('dữ liệu lỗi → exit 1, không tạo file nào', () => {
  const caLoi = [
    ['số thập phân', 'P1,,1000000,1200,1325.5,340,352', /"dien_moi" phải là số nguyên không âm, đang là "1325\.5"/],
    ['có dấu chấm nghìn', 'P1,,2.500.000,1200,1325,340,352', /"tien_phong" phải là số nguyên không âm, đang là "2\.500\.000"/],
    ['số âm', 'P1,,1000000,-5,10,340,352', /"dien_cu" phải là số nguyên không âm, đang là "-5"/],
    ['ô trống', 'P1,,1000000,1200,,340,352', /"dien_moi" phải là số nguyên không âm, đang là ""/],
    ['ô chỉ có khoảng trắng', 'P1,,   ,1200,1325,340,352', /"tien_phong" phải là số nguyên không âm, đang là ""/],
    ['số kiểu 1e6', 'P1,,1e6,1200,1325,340,352', /"tien_phong" phải là số nguyên không âm, đang là "1e6"/],
    ['dấu + ở đầu', 'P1,,+1000,1200,1325,340,352', /"tien_phong" phải là số nguyên không âm, đang là "\+1000"/],
    ['điện mới < cũ', 'P1,,1000000,1325,1200,340,352', /chỉ số điện mới \(1200\) nhỏ hơn cũ \(1325\)/],
    ['nước mới < cũ', 'P1,,1000000,1200,1325,352,340', /chỉ số nước mới \(340\) nhỏ hơn cũ \(352\)/],
    ['thiếu số phòng', ',A,1000000,1200,1325,340,352', /Dòng 2 \(phòng \?\): thiếu số phòng/],
    ['dòng thiếu ô (ít cột hơn header)', 'P1,A,1000000,1200', /"nuoc_cu" phải là số nguyên không âm, đang là ""/],
    ['tên người thuê có dấu phẩy làm lệch cột', 'P1,Nguyễn, Văn A,1000000,1200,1325,340,352', /"tien_phong" phải là số nguyên không âm, đang là "Văn A"/],
  ];
  for (const [ten, row, thongBao] of caLoi) {
    test(ten, (t) => {
      const r = chay(t, csv(row));
      assertLoiDuLieu(r);
      assert.match(r.stderr, /KHÔNG tạo hoá đơn/);
      assert.match(r.stderr, thongBao);
    });
  }

  test('một dòng lỗi thì các phòng hợp lệ khác cũng không được xuất', (t) => {
    const r = chay(t, csv('P101,A,2500000,1200,1325,340,352', 'P102,B,abc,0,0,0,0', 'P103,C,1,0,0,0,0'));
    assertLoiDuLieu(r);
    assert.match(r.stderr, /Dòng 3 \(phòng P102\): "tien_phong"/);
  });

  test('gom đủ mọi lỗi và báo đúng số lượng', (t) => {
    // P1: dien_moi sai (1) ; P2: nước mới < cũ (1) ; P1 lặp (1) → 3 lỗi
    const r = chay(t, csv('P1,,1,0,x,0,0', 'P2,,1,0,0,9,8', 'P1,,1,0,0,0,0'));
    assertLoiDuLieu(r);
    assert.match(r.stderr, /dữ liệu có 3 lỗi/);
    assert.match(r.stderr, /Dòng 4 \(phòng P1\): phòng bị lặp/);
  });

  test('phòng trùng (khác khoảng trắng vẫn tính là trùng)', (t) => {
    const r = chay(t, csv('P101,A,1,0,0,0,0', '  P101  ,B,1,0,0,0,0'));
    assertLoiDuLieu(r);
    assert.match(r.stderr, /Dòng 3 \(phòng P101\): phòng bị lặp/);
  });

  test('thiếu cột bắt buộc', (t) => {
    const r = chay(t, 'phong,nguoi_thue,tien_phong,dien_cu,dien_moi\nP1,,1,0,0\n');
    assertLoiDuLieu(r);
    assert.match(r.stderr, /File CSV thiếu cột: nuoc_cu, nuoc_moi/);
  });

  test('tên cột sai hoa/thường (Phong) coi như thiếu cột', (t) => {
    const r = chay(t, 'Phong,nguoi_thue,tien_phong,dien_cu,dien_moi,nuoc_cu,nuoc_moi\nP1,,1,0,0,0,0\n');
    assertLoiDuLieu(r);
    assert.match(r.stderr, /File CSV thiếu cột: phong$/m);
  });

  test('file chỉ có header', (t) => {
    const r = chay(t, HEADER + '\r\n\r\n');
    assertLoiDuLieu(r);
    assert.match(r.stderr, /File CSV không có dòng dữ liệu nào/);
  });

  test('file rỗng', (t) => {
    const r = chay(t, '');
    assertLoiDuLieu(r);
    assert.match(r.stderr, /File CSV thiếu cột: phong, nguoi_thue, tien_phong, dien_cu, dien_moi, nuoc_cu, nuoc_moi/);
  });
});

// ---------------------------------------------------------------------------
describe('sai tham số → exit 2', () => {
  const caThang = ['2026-13', '2026-1', '2026-00', '26-11', '2026-11-01', '2026/11', ' 2026-11', ''];
  for (const thang of caThang) {
    test(`tháng không hợp lệ: ${JSON.stringify(thang)}`, (t) => {
      const r = chay(t, csv('P1,,1,0,0,0,0'), { thang });
      assert.equal(r.code, 2, r.stderr);
      assert.match(r.stderr, /Cách dùng:/);
      assert.equal(existsSync(r.outDir), false);
    });
  }

  test('không có tham số nào', (t) => {
    const r = chay(t, null, { args: () => [] });
    assert.equal(r.code, 2);
    assert.match(r.stderr, /Cách dùng:/);
  });

  test('thiếu thư mục xuất', (t) => {
    const r = chay(t, csv('P1,,1,0,0,0,0'), { args: ({ csvPath }) => [csvPath, '2026-11'] });
    assert.equal(r.code, 2);
    assert.match(r.stderr, /Cách dùng:/);
  });

  test('thiếu tháng (chỉ có file)', (t) => {
    const r = chay(t, csv('P1,,1,0,0,0,0'), { args: ({ csvPath }) => [csvPath] });
    assert.equal(r.code, 2);
  });

  // Nhận định: đường dẫn CSV không tồn tại là "sai tham số" theo quy ước exit code ở đầu script.
  test('file CSV không tồn tại → exit 2, báo lỗi gọn (không stack trace)', (t) => {
    const r = chay(t, null);
    assert.equal(r.code, 2, `thực tế exit ${r.code}, stderr:\n${r.stderr}`);
    assert.doesNotMatch(r.stderr, /\n\s+at /, 'không được lộ stack trace');
    assert.equal(existsSync(r.outDir), false);
  });
});

// ---------------------------------------------------------------------------
describe('toàn vẹn số học và file xuất (các test có thể lộ bug)', () => {
  test('chỉ số vượt Number.MAX_SAFE_INTEGER: phải từ chối, không được tính sai âm thầm', (t) => {
    // dien_cu = 9007199254740992 (2^53), dien_moi = 9007199254740993 (2^53 + 1)
    // Đúng: dùng 1 kWh × 3.500 = 3.500 đ. Nhưng Number(2^53 + 1) === 2^53 nên script sẽ ra 0 kWh.
    const r = chay(t, csv('P1,,0,9007199254740992,9007199254740993,0,0'));
    if (r.code === 0) {
      // Nếu script chấp nhận thì kết quả phải chính xác: 0 + 3.500 + 0 + 130.000 = 133.500
      const md = r.read('P1.md');
      assert.equal(tongHoaDon(md), '133.500 đ', 'tính sai do mất chính xác số lớn (lẽ ra phải báo lỗi exit 1)');
    } else {
      assertLoiDuLieu(r);
    }
  });

  test('tổng tiền vượt Number.MAX_SAFE_INTEGER: phải từ chối hoặc tính chính xác', (t) => {
    // tien_phong = 9.007.199.254.740.991 (= MAX_SAFE_INTEGER), tiêu thụ 0
    // Tổng đúng (BigInt): 9007199254740991 + 130000 = 9.007.199.254.870.991
    const r = chay(t, csv('P1,,9007199254740991,0,0,0,0'));
    if (r.code === 0) {
      assert.equal(tongHoaDon(r.read('P1.md')), '9.007.199.254.870.991 đ', 'tổng bị làm tròn do vượt MAX_SAFE_INTEGER');
    } else {
      assertLoiDuLieu(r);
    }
  });

  test('hai phòng khác tên nhưng trùng tên file (P/1 và P:1) không được ghi đè nhau', (t) => {
    // P/1: 1.000.000 + 0 + 0 + 130.000 = 1.130.000 ; P:1: 2.000.000 + 130.000 = 2.130.000
    // Cả hai đều thành "P-1.md" sau khi thay ký tự cấm.
    const r = chay(t, csv('P/1,A,1000000,0,0,0,0', 'P:1,B,2000000,0,0,0,0'));
    if (r.code === 0) {
      const files = r.files();
      assert.equal(files.length, 2, `2 phòng nhưng chỉ có ${files.length} file: ${files.join(', ')} → một hoá đơn bị ghi đè`);
    } else {
      assertLoiDuLieu(r);
      assert.match(r.stderr, /P\/1|P:1/);
    }
  });

  test('hai phòng chỉ khác hoa/thường (P101 và p101) không được ghi đè nhau trên ổ không phân biệt hoa thường', (t) => {
    // P101: 1.000.000 + 130.000 = 1.130.000 ; p101: 2.000.000 + 130.000 = 2.130.000
    const r = chay(t, csv('P101,A,1000000,0,0,0,0', 'p101,B,2000000,0,0,0,0'));
    if (r.code === 0) {
      const files = r.files();
      assert.equal(files.length, 2, `2 phòng nhưng chỉ có ${files.length} file: ${files.join(', ')} → một hoá đơn bị ghi đè`);
      const noiDung = files.map((f) => tongHoaDon(r.read(f))).sort();
      assert.deepEqual(noiDung, ['1.130.000 đ', '2.130.000 đ']);
    } else {
      assertLoiDuLieu(r);
    }
  });

  test('tên phòng quá dài (300 ký tự): lỗi ghi file không được để lại hoá đơn dở dang', (t) => {
    // Phòng đầu hợp lệ, phòng thứ hai có tên file vượt giới hạn 255 ký tự của hệ điều hành.
    const r = chay(t, csv('P101,A,1000000,0,0,0,0', `${'A'.repeat(300)},B,1000000,0,0,0,0`));
    assertLoiDuLieu(r);
  });

  test('tên phòng có ký tự điều khiển (\\x01): lỗi ghi file không được để lại hoá đơn dở dang', (t) => {
    const r = chay(t, csv('P101,A,1000000,0,0,0,0', 'P\x01,B,1000000,0,0,0,0'));
    if (r.code === 0) {
      // Nếu hệ điều hành cho phép tên file này (Linux), phải có đủ 2 hoá đơn.
      assert.equal(r.files().length, 2);
    } else {
      assertLoiDuLieu(r);
    }
  });

  test('số dòng trong thông báo lỗi phải là số dòng thật trong file (có dòng trống phía trên)', (t) => {
    // Dòng 1: header, dòng 2: trống, dòng 3: P1 hợp lệ, dòng 4: trống, dòng 5: P2 lỗi
    const r = chay(t, HEADER + '\n\nP1,,1,0,0,0,0\n\nP2,,abc,0,0,0,0\n');
    assertLoiDuLieu(r);
    assert.match(r.stderr, /Dòng 5 \(phòng P2\)/, `thực tế: ${r.stderr}`);
  });

  test('dòng thừa ô so với header (tên có dấu phẩy ở cột cuối) không được cắt mất dữ liệu âm thầm', (t) => {
    // nguoi_thue là cột cuối, tên "Nguyễn, Văn A" có dấu phẩy → dòng có 8 ô, header 7 cột.
    // Script hiện tại lấy nguoi_thue = "Nguyễn" và bỏ " Văn A" mà không báo gì.
    const r = chay(t, 'phong,tien_phong,dien_cu,dien_moi,nuoc_cu,nuoc_moi,nguoi_thue\nP1,1000000,0,0,0,0,Nguyễn, Văn A\n');
    if (r.code === 0) {
      assert.match(r.read('P1.md'), /^\*\*Người thuê:\*\* Nguyễn, Văn A$/m, 'tên người thuê bị cắt cụt');
    } else {
      assertLoiDuLieu(r);
    }
  });

  test('tên phòng chứa | không được làm vỡ bảng tổng hợp markdown ở stdout', (t) => {
    // 1.000.000 + 130.000 = 1.130.000
    const r = chay(t, csv('P|1,A,1000000,0,0,0,0'));
    assert.equal(r.code, 0, r.stderr);
    assert.equal(tongHoaDon(r.read('P-1.md')), '1.130.000 đ');
    const row = r.stdout.split(/\r?\n/).find((l) => l.includes('1.130.000 đ'));
    // Đếm ô theo dấu | chưa được escape: bảng có 5 cột → 6 dấu |
    const soVachKhongEscape = (row.match(/(?<!\\)\|/g) ?? []).length;
    assert.equal(soVachKhongEscape, 6, `dòng bảng bị vỡ: ${row}`);
  });
});
