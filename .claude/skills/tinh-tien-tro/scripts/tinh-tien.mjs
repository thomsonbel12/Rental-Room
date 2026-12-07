// Tính tiền trọ từ file chỉ số điện nước và xuất hoá đơn mỗi phòng theo mẫu.
// Cách dùng: node tinh-tien.mjs <file-chi-so.csv> <YYYY-MM> <thu-muc-xuat>
// Exit code: 0 = thành công, 1 = dữ liệu lỗi (không tạo file nào), 2 = sai tham số.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const COT_BAT_BUOC = ['phong', 'nguoi_thue', 'tien_phong', 'dien_cu', 'dien_moi', 'nuoc_cu', 'nuoc_moi'];
const COT_SO = ['tien_phong', 'dien_cu', 'dien_moi', 'nuoc_cu', 'nuoc_moi'];

const [csvPath, thang, outDir] = process.argv.slice(2);
if (!csvPath || !/^\d{4}-(0[1-9]|1[0-2])$/.test(thang ?? '') || !outDir) {
  console.error('Cách dùng: node tinh-tien.mjs <file-chi-so.csv> <YYYY-MM> <thu-muc-xuat>');
  process.exit(2);
}

const donGia = JSON.parse(readFileSync(join(SKILL_DIR, 'don-gia.json'), 'utf8'));
const mau = readFileSync(join(SKILL_DIR, 'mau-hoa-don.md'), 'utf8');
const so = (n) => n.toLocaleString('vi-VN');
const vnd = (n) => `${so(n)} đ`;

// --- Đọc và kiểm tra CSV: gom hết lỗi rồi báo một lần, không tạo hoá đơn nào nếu có lỗi ---
const dongs = readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
const header = (dongs[0] ?? '').split(',').map((s) => s.trim());
const thieuCot = COT_BAT_BUOC.filter((c) => !header.includes(c));
if (thieuCot.length) {
  console.error(`File CSV thiếu cột: ${thieuCot.join(', ')}`);
  process.exit(1);
}

const loi = [];
const daGap = new Set();
const phongs = dongs.slice(1).map((line, i) => {
  const cells = line.split(',').map((s) => s.trim());
  const r = Object.fromEntries(header.map((h, j) => [h, cells[j] ?? '']));
  const viTri = `Dòng ${i + 2} (phòng ${r.phong || '?'})`;
  if (!r.phong) loi.push(`${viTri}: thiếu số phòng`);
  else if (daGap.has(r.phong)) loi.push(`${viTri}: phòng bị lặp`);
  daGap.add(r.phong);
  for (const c of COT_SO) {
    if (/^\d+$/.test(r[c])) r[c] = Number(r[c]);
    else loi.push(`${viTri}: "${c}" phải là số nguyên không âm, đang là "${r[c]}"`);
  }
  const laSo = (...vals) => vals.every((v) => typeof v === 'number');
  if (laSo(r.dien_cu, r.dien_moi) && r.dien_moi < r.dien_cu) loi.push(`${viTri}: chỉ số điện mới (${r.dien_moi}) nhỏ hơn cũ (${r.dien_cu})`);
  if (laSo(r.nuoc_cu, r.nuoc_moi) && r.nuoc_moi < r.nuoc_cu) loi.push(`${viTri}: chỉ số nước mới (${r.nuoc_moi}) nhỏ hơn cũ (${r.nuoc_cu})`);
  return r;
});
if (!phongs.length) loi.push('File CSV không có dòng dữ liệu nào');
if (loi.length) {
  console.error(`KHÔNG tạo hoá đơn vì dữ liệu có ${loi.length} lỗi:\n- ${loi.join('\n- ')}`);
  process.exit(1);
}

// --- Tính tiền và điền mẫu ---
const homNay = new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const tongPhiCoDinh = donGia.phi_co_dinh.reduce((s, p) => s + p.so_tien, 0);
const dongPhiCoDinh = donGia.phi_co_dinh.map((p) => `| ${p.ten} | | | | | ${vnd(p.so_tien)} |`).join('\n');

const dienMau = (values) =>
  mau.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Mẫu hoá đơn có placeholder lạ: {{${key}}}`);
    return values[key];
  });

mkdirSync(outDir, { recursive: true });
const tongHop = [];
for (const r of phongs) {
  const dienDung = r.dien_moi - r.dien_cu;
  const nuocDung = r.nuoc_moi - r.nuoc_cu;
  const tienDien = dienDung * donGia.dien_moi_kwh;
  const tienNuoc = nuocDung * donGia.nuoc_moi_m3;
  const tong = r.tien_phong + tienDien + tienNuoc + tongPhiCoDinh;

  const file = join(outDir, `${r.phong.replace(/[\\/:*?"<>|]/g, '-')}.md`);
  writeFileSync(file, dienMau({
    thang: `${thang.slice(5)}/${thang.slice(0, 4)}`,
    phong: r.phong,
    nguoi_thue: r.nguoi_thue || '(chưa ghi)',
    ngay_lap: homNay,
    tien_phong: vnd(r.tien_phong),
    dien_cu: so(r.dien_cu), dien_moi: so(r.dien_moi), dien_dung: so(dienDung),
    gia_dien: vnd(donGia.dien_moi_kwh), tien_dien: vnd(tienDien),
    nuoc_cu: so(r.nuoc_cu), nuoc_moi: so(r.nuoc_moi), nuoc_dung: so(nuocDung),
    gia_nuoc: vnd(donGia.nuoc_moi_m3), tien_nuoc: vnd(tienNuoc),
    dong_phi_co_dinh: dongPhiCoDinh,
    tong: vnd(tong),
  }));
  tongHop.push({ phong: r.phong, dienDung, nuocDung, tong, file });
}

// --- In bảng tổng hợp ra stdout để Claude báo lại cho người dùng ---
console.log(`| Phòng | Điện (kWh) | Nước (m³) | Tổng tiền | File |`);
console.log(`|---|--:|--:|--:|---|`);
for (const t of tongHop) console.log(`| ${t.phong} | ${so(t.dienDung)} | ${so(t.nuocDung)} | ${vnd(t.tong)} | ${t.file} |`);
console.log(`\nTổng thu tháng ${thang}: ${vnd(tongHop.reduce((s, t) => s + t.tong, 0))} (${tongHop.length} phòng)`);
