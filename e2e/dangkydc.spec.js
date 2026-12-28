// Đăng ký theo từng dụng cụ bằng file Excel: tải mẫu, Quản trị nạp file (xem trước, báo lỗi theo dòng), tính lại số lượng, xuất danh sách.
import PizZip from 'pizzip';
import { test, expect, openAs, seededSim, USERS } from './helpers.js';
import { xlsxBytes } from '../src/report/xlsx.js';

const stubSave = async (page) => page.addInitScript(() => {
  window.__saved = [];
  window.showSaveFilePicker = async (o) => ({
    name: o.suggestedName,
    createWritable: async () => ({ write: async (b) => { window.__saved.push({ name: o.suggestedName, bytes: Array.from(new Uint8Array(b)) }); }, close: async () => {} })
  });
});
const HEAD = ['STT', 'Đơn vị quản lý', 'Loại dụng cụ', 'Mã dụng cụ', 'Tên dụng cụ', 'Hiệu - kiểu', 'Năm sản xuất', 'Số chế tạo', 'Ngày đăng ký', 'Ghi chú'];
const file = (rows) => ({ name: 'dang_ky.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(xlsxBytes([{ name: 'Đăng ký', rows: [['TIÊU ĐỀ'], [], [], HEAD, ...rows], headerRows: 0 }])) });

test('Quản trị nạp file đăng ký theo dụng cụ, đơn vị nạp được cho đơn vị mình', async ({ page, browser }) => {
  const sim = seededSim();
  const y = new Date().getFullYear() + 1;
  expect(sim.call('dot.save', { ten: `Đợt X.${y}`, tu_ngay: `${y}-06-01`, den_ngay: `${y}-06-20`, han_dang_ky: `${y}-05-15`, trang_thai: 'mo' }, USERS.admin).ok).toBe(true);
  const dot = sim.rows('DotTN')[0];
  const lamHa = sim.rows('DonViQL').find((u) => u.ma === 'ĐZLH').ten;

  await stubSave(page);
  await openAs(page, sim, 'admin', '#/ke-hoach');
  await page.getByRole('tab', { name: 'Đợt thí nghiệm và đăng ký' }).click();
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Danh sách dụng cụ đăng ký' })).toBeVisible();

  // Tải mẫu.
  await page.getByRole('button', { name: 'Tải mẫu đăng ký' }).click();
  await expect.poll(() => page.evaluate(() => window.__saved.length)).toBe(1);
  const tpl = await page.evaluate(() => window.__saved[0]);
  expect(tpl.name).toMatch(/^Mau_dang_ky_Dot_X_\d+\.xlsx$/);
  const tplSheet = new PizZip(Buffer.from(tpl.bytes)).file('xl/worksheets/sheet2.xml').asText();
  expect(tplSheet).toContain(lamHa);

  // File có lỗi: xem trước báo lỗi theo dòng, không có nút nạp.
  await page.locator('[data-dkdc-file]').setInputFiles(file([[1, 'Không có', 'GANG', 'X-1'], [2, lamHa, 'GANG', '']]));
  const pv = page.locator('.kh-dkdc-preview');
  await expect(pv).toContainText('2 dòng có lỗi');
  await expect(pv).toContainText('Dòng 5: đơn vị "Không có" không có trong danh mục.');
  await expect(pv).toContainText('Dòng 6: thiếu mã dụng cụ.');
  await expect(pv.getByRole('button', { name: /^Nạp/ })).toHaveCount(0);
  expect(sim.rows('DangKyDC')).toHaveLength(0);

  // File đúng: một dụng cụ đã có (cập nhật), hai dụng cụ mới.
  await page.locator('[data-dkdc-file]').setInputFiles(file([
    [1, lamHa, 'Găng cách điện', 'g26.5-e2e-01', 'Găng 26.5kV', 'Salisbury - E011B', 2022, 'S-77', '03/05/' + y, ''],
    [2, lamHa, 'GANG', 'G-MOI-01', '', '', '', '', '', 'Mới mua'],
    [3, 'ĐZKN', 'UNG', 'U-MOI-02']
  ]));
  await expect(pv).toContainText('3 dụng cụ hợp lệ, trong đó 2 dụng cụ mới sẽ thêm vào Thiết bị, 1 dụng cụ đã có được cập nhật thông tin');
  await pv.getByRole('button', { name: 'Nạp 3 dụng cụ vào đợt' }).click();
  await expect(page.locator('[data-notice]')).toHaveText('Đã nạp 3 dụng cụ đăng ký: thêm mới 2, cập nhật 1.');
  await expect(page.locator('.kh-dkdc')).toContainText('3 dụng cụ đã đăng ký theo danh sách');

  const dc = sim.rows('DungCu');
  expect(dc.find((t) => t.id === 'DC-E2E-01')).toMatchObject({ ten: 'Găng 26.5kV', hieu: 'Salisbury', kieu: 'E011B', so_seri: 'S-77' });
  expect(dc.find((t) => t.ma_hieu === 'G-MOI-01')).toMatchObject({ don_vi_ql: 'ĐZLH', loai: 'GANG', trang_thai: 'chua_tn' });
  expect(dc.find((t) => t.ma_hieu === 'U-MOI-02')).toMatchObject({ don_vi_ql: 'ĐZKN', loai: 'UNG' });
  expect(sim.rows('DangKyDC').filter((r) => r.dot_id === dot.id)).toHaveLength(3);
  const dk = sim.rows('DangKy').filter((r) => r.dot_id === dot.id);
  expect(dk.find((r) => r.don_vi_ql === 'ĐZLH' && r.loai === 'GANG')).toMatchObject({ so_luong: 2 });
  expect(dk.find((r) => r.don_vi_ql === 'ĐZKN' && r.loai === 'UNG')).toMatchObject({ so_luong: 1 });
  await expect(page.locator('[data-form="dangky"][data-unit="ĐZLH"]').getByLabel('Găng cách điện: số lượng thí nghiệm')).toHaveValue('2');

  // Xuất danh sách.
  await page.getByRole('button', { name: 'Xuất Excel danh sách' }).click();
  await expect.poll(() => page.evaluate(() => window.__saved.length)).toBe(2);
  const out = await page.evaluate(() => window.__saved[1]);
  expect(out.name).toMatch(/^Dang_ky_Dot_X_\d+\.xlsx$/);
  const s1 = new PizZip(Buffer.from(out.bytes)).file('xl/worksheets/sheet1.xml').asText();
  ['G-MOI-01', 'U-MOI-02', 'Găng 26.5kV', 'Salisbury - E011B', 'Tổng hợp theo loại dụng cụ'].forEach((t) => expect(s1).toContain(t));

  // Thiết bị hiện tên dụng cụ.
  await page.evaluate(() => { location.hash = '#/thiet-bi/%C4%90ZLH/DC-E2E-01'; });
  await expect(page.locator('.tool-detail-head + *, .tool-detail').getByText('Găng 26.5kV').first()).toBeVisible();

  // Đơn vị: tải mẫu và nạp file cho đơn vị mình, không nạp được cho đơn vị khác.
  const ql = await (await browser.newContext()).newPage();
  await openAs(ql, sim, 'ql', '#/ke-hoach');
  await ql.getByRole('tab', { name: 'Đợt thí nghiệm và đăng ký' }).click();
  await ql.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(ql.getByRole('button', { name: 'Tải mẫu đăng ký' })).toBeVisible();
  await expect(ql.getByRole('button', { name: 'Nạp file đăng ký' })).toBeVisible();
  await expect(ql.locator('.kh-dkdc')).toContainText('2 dụng cụ đã đăng ký theo danh sách');
  const other = sim.call('dangky.import', { dot_id: dot.id, rows: [{ dong: 5, don_vi_ql: 'ĐZKN', loai: 'UNG', ma_hieu: 'U-X' }], dry_run: true }, USERS.ql);
  expect(other.data.errors).toEqual(['Dòng 5: đơn vị "ĐZKN" ngoài phạm vi của bạn.']);
  await ql.close();
});
