// Giấy chứng nhận kiểm định sào: chọn từng BBKĐ đã có số để cấp, trạng thái giấy, ghi số, cấp lại, xóa.
import PizZip from 'pizzip';
import { test, expect, miniTemplate, openAs, seededSim, USERS } from './helpers.js';

function gcnTemplate() {
  const zip = new PizZip(miniTemplate());
  const xml = zip.file('word/document.xml').asText();
  zip.file('word/document.xml', xml.replace(/<w:body>.*<\/w:body>/s, '<w:body><w:p><w:r><w:t>GIAY {{so_giay}} {{ma_hieu}} {{so_bb}} {{hieu_luc_den}}</w:t></w:r></w:p></w:body>'));
  return zip.generate({ type: 'base64' });
}

function simWithReports(theme) {
  const sim = seededSim('2026-12-28');
  if (theme) sim.insert('CauHinh', [{ khoa: 'giao_dien', gia_tri: theme }]);
  expect(sim.call('template.upload', { loai_bb: 'GCN_SAO', ten: 'gcn.docx', base64: gcnTemplate() }).ok).toBe(true);
  const sao = (n) => ({ id: `DC-S${n}`, don_vi_ql: 'ĐZLH', ma_hieu: `S220-E2E-0${n}`, loai: 'SAO_CD', trang_thai: 'dang_dung' });
  sim.insert('DungCu', [1, 2, 3, 4].map(sao));
  const bb = (id, so, ngay) => ({ id, so_bb: so, loai_bb: 'BBKD_SAO', don_vi_ql: 'ĐZLH', ngay_tn: ngay, ngay_ban_hanh: ngay, trang_thai: 'ban_hanh', file_pdf: `https://drive.example.com/${id}`, nguon: 'pdf' });
  sim.insert('BienBan', [bb('BB-1', '101/BBTN-X', '2026-12-10'), bb('BB-2', '102/BBTN-X', '2026-12-11'), bb('BB-3', '103/BBTN-X', '2025-12-15'), bb('BB-4', '', '2026-12-12')]);
  const kq = (b, n, k = 'dat') => ({ id: `${b}-00${n}`, bien_ban_id: b, dung_cu_id: `DC-S${n}`, ket_qua: k });
  sim.insert('KetQua', [kq('BB-1', 1), kq('BB-1', 2), kq('BB-1', 3, 'khong_dat'), kq('BB-2', 3), kq('BB-2', 4), kq('BB-3', 1), kq('BB-4', 1)]);
  sim.insert('GiayCN', [{ id: 'CN-CU', dung_cu_id: 'DC-S1', bien_ban_id: 'BB-1', hieu_luc_den: '2027-12-10' }]);
  return sim;
}

const PDF = Buffer.from('%PDF-1.4 giay thu').toString('base64');
const code = (r) => (r.ok ? 'OK' : r.error.code);
const noOverflow = async (page, width) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

for (const [theme, width] of [['co_dien', 1280], ['tem', 390], ['mem', 390], ['mem', 1280]]) {
  test(`chọn BBKĐ rồi cấp giấy, theo dõi trạng thái (${theme}, ${width})`, async ({ page }) => {
    const sim = simWithReports(theme);
    const shot = async (n) => { if (process.env.THU) await page.screenshot({ path: `${process.env.THU}/cn-${theme}-${width}-${n}.png`, fullPage: true }); };
    await page.setViewportSize({ width, height: 850 });
    await openAs(page, sim, 'kdv', '#/ban-hanh');
    await page.getByRole('link', { name: 'Cấp giấy chứng nhận: 3 BBKĐ còn thiếu giấy' }).click();
    // Không chọn sẵn biên bản nào; biên bản chưa có số không nằm trong danh sách.
    await expect(page.getByRole('button', { name: 'Chọn BBKĐ để cấp giấy' })).toBeDisabled();
    await expect(page.locator('input[name="cap_giay"]')).toHaveCount(3);
    await expect(page.locator('input[name="cap_giay"]:checked')).toHaveCount(0);
    await expect(page.locator('.cg-table')).toContainText('Giấy cấp ra đã hết hiệu lực (15/12/2026)');
    await expect(page.locator('.gcn-page')).toContainText('1 BBKĐ chưa có số');
    await page.getByLabel('102/BBTN-X', { exact: true }).check();
    await shot('chon');
    await noOverflow(page, width);
    await page.getByRole('button', { name: 'Cấp 2 giấy cho 1 BBKĐ đã chọn' }).click();
    await expect(page.locator('.tool-notice')).toHaveText('Đã tạo 2/2 giấy chứng nhận, đang ở trạng thái Đang soạn.');
    const made = sim.rows('GiayCN').filter((g) => g.id !== 'CN-CU');
    expect(made.map((g) => `${g.bien_ban_id} ${g.dung_cu_id} ${g.trang_thai}`).sort()).toEqual(['BB-2 DC-S3 soan', 'BB-2 DC-S4 soan']);
    expect(made.every((g) => g.file_pdf && g.file_docx)).toBe(true);
    const row = page.locator('.cg-table tr', { hasText: '102/BBTN-X' });
    await expect(row).toContainText('2 đang soạn');
    await row.getByRole('button', { name: /sang chờ số/ }).click();
    await expect(page.locator('.tool-notice')).toHaveText('Đã chuyển 2 giấy sang chờ số.');
    await expect(row).toContainText('2 chờ số');
    await shot('cho-so');
    await noOverflow(page, width);
    // Danh sách giấy của biên bản, mở một giấy, ghi số.
    await row.getByRole('link', { name: 'Xem giấy của biên bản 102/BBTN-X' }).click();
    await expect(page.getByRole('searchbox')).toHaveValue('102/BBTN-X');
    await shot('ds');
    await noOverflow(page, width);
    await page.getByRole('link', { name: /S220-E2E-03/ }).click();
    // Chờ trang giấy mở: ô tìm kiếm của danh sách cũng có chữ "số giấy".
    await expect(page.getByRole('heading', { name: 'Giấy chứng nhận sào S220-E2E-03' })).toBeVisible();
    await page.getByLabel('Số giấy', { exact: true }).fill('77/GCN-X');
    await shot('chi-tiet');
    await noOverflow(page, width);
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.locator('.tool-notice')).toHaveText('Đã lưu.');
    await expect(page.locator('.gcn-dl')).toContainText('Đã cấp');
    await expect(page.getByText('Chỉ Quản trị được cấp lại hoặc xóa.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Xóa giấy' })).toHaveCount(0);
  });
}

test('nạp PDF đã ký, đổi hiệu lực, cảnh báo trùng số, cấp lại, xóa rồi cấp lại được', async ({ page }) => {
  const sim = simWithReports();
  sim.insert('GiayCN', [{ id: 'CN-2', dung_cu_id: 'DC-S2', bien_ban_id: 'BB-1', hieu_luc_den: '2027-12-10', so_giay: '50/GCN-X' }]);
  await openAs(page, sim, 'admin', '#/giay-cn/CN-CU');
  const row = () => sim.rows('GiayCN').find((g) => g.id === 'CN-CU');
  const dialogs = [];
  let accept = false;
  page.on('dialog', (d) => { dialogs.push(d.message()); return accept ? d.accept() : d.dismiss(); });
  await expect(page.locator('.gcn-dl')).toContainText('Chờ số');
  // PDF không đọc được số: báo nhập tay, không mất file đã chọn.
  await page.locator('[data-signed-file]').setInputFiles({ name: 'da-ky.pdf', mimeType: 'application/pdf', buffer: Buffer.from(PDF, 'base64') });
  await expect(page.locator('[data-pdf-info]')).toContainText('không thấy số, nhập tay');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.locator('.gcn-form [role="alert"]')).toHaveText('Nhập số giấy trên bản đã ký.');
  await page.getByLabel('Số giấy', { exact: true }).fill('50/GCN-X');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  expect(dialogs[0]).toContain('đã ghi cho giấy của sào S220-E2E-02');
  expect(row().so_giay).toBeFalsy();
  await page.getByLabel('Số giấy', { exact: true }).fill('51/GCN-X');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã lưu.');
  expect(row()).toMatchObject({ so_giay: '51/GCN-X' });
  const signed = row().file_pdf;
  expect(signed).toBeTruthy();
  await page.getByLabel('Hiệu lực đến').fill('2027-11-30');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.locator('.tool-notice')).toContainText('Ngày hiệu lực in trên file cũ chưa đổi');
  // Cấp lại: hủy hộp hỏi thì không đổi gì; đồng ý thì có file mới, bỏ số, về đang soạn.
  await page.getByRole('button', { name: 'Cấp lại giấy' }).click();
  expect(row().so_giay).toBe('51/GCN-X');
  accept = true;
  await page.getByRole('button', { name: 'Cấp lại giấy' }).click();
  await expect(page.locator('.tool-notice')).toContainText('Đã cấp lại giấy');
  expect(row()).toMatchObject({ so_giay: '', trang_thai: 'soan' });
  expect(row().file_pdf).not.toBe(signed);
  await expect(page.locator('.gcn-dl')).toContainText('30/11/2027');
  await page.getByRole('button', { name: /chuyển sang chờ số/ }).click();
  await page.getByRole('button', { name: 'Chuyển về đang soạn' }).click();
  await expect(page.locator('.tool-notice')).toHaveText('Giấy đã về trạng thái đang soạn.');
  await page.getByRole('button', { name: 'Xóa giấy' }).click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã xóa giấy chứng nhận của sào S220-E2E-01.');
  expect(sim.rows('GiayCN').map((g) => g.id)).toEqual(['CN-2']);
  expect(sim.rows('NhatKy').map((l) => l.hanh_dong)).toEqual(expect.arrayContaining(['giaycn.save', 'giaycn.reissue', 'giaycn.trangthai', 'giaycn.delete']));
  await page.getByRole('link', { name: 'Cấp giấy theo BBKĐ' }).click();
  await expect(page.locator('.cg-table tr', { hasText: '101/BBTN-X' })).toContainText('1 chưa cấp');
});

test('bấm Dừng thì ngừng sau giấy đang làm', async ({ page }) => {
  const sim = simWithReports();
  await openAs(page, sim, 'kdv', '#/cap-giay');
  let release; const gate = new Promise((r) => { release = r; });
  await page.route('https://api.e2e.test/exec**', async (route) => {
    if ((route.request().postData() || '').includes('giaycn.issue')) await gate;
    await route.fallback();
  });
  await page.getByLabel('101/BBTN-X', { exact: true }).check();
  await page.getByLabel('102/BBTN-X', { exact: true }).check();
  await page.getByRole('button', { name: 'Cấp 3 giấy cho 2 BBKĐ đã chọn' }).click();
  await expect(page.locator('.tool-notice')).toContainText('Đang cấp giấy 1/3');
  await page.getByRole('button', { name: 'Dừng' }).click();
  release();
  await expect(page.locator('.tool-notice')).toContainText('Đã dừng. Đã tạo 1/3 giấy chứng nhận');
  expect(sim.rows('GiayCN')).toHaveLength(2);
  await expect(page.getByRole('button', { name: /^Cấp 2 giấy/ })).toBeVisible();
});

test('quyền và phạm vi: người thí nghiệm, người quản lý chỉ xem; giấy đã có số chỉ Quản trị xóa, cấp lại', async ({ page }) => {
  const sim = simWithReports();
  sim.insert('GiayCN', [{ id: 'CN-SO', dung_cu_id: 'DC-S2', bien_ban_id: 'BB-1', hieu_luc_den: '2027-12-10', so_giay: '50/GCN-X' }]);
  const save = { id: 'CN-CU', so_giay: '1/G', hieu_luc_den: '2027-12-10' };
  for (const who of [USERS.ntn, USERS.ql]) {
    expect(code(sim.call('giaycn.issue', { bien_ban_id: 'BB-2', dung_cu_id: 'DC-S4' }, who))).toBe('FORBIDDEN');
    expect(code(sim.call('giaycn.save', save, who))).toBe('FORBIDDEN');
    expect(code(sim.call('giaycn.trangthai', { ids: ['CN-CU'], trang_thai: 'soan' }, who))).toBe('FORBIDDEN');
    expect(code(sim.call('giaycn.reissue', { id: 'CN-CU' }, who))).toBe('FORBIDDEN');
    expect(code(sim.call('giaycn.delete', { id: 'CN-CU' }, who))).toBe('FORBIDDEN');
  }
  expect(sim.call('giaycn.list', {}, USERS.ql).data).toHaveLength(2);
  expect(sim.call('giaycn.list', {}, USERS.ql2).data).toHaveLength(0);
  expect(code(sim.call('giaycn.delete', { id: 'CN-SO' }, USERS.kdv))).toBe('FORBIDDEN');
  expect(code(sim.call('giaycn.reissue', { id: 'CN-SO', hieu_luc_den: '2027-12-10' }, USERS.kdv))).toBe('FORBIDDEN');
  expect(code(sim.call('giaycn.trangthai', { ids: ['CN-SO'], trang_thai: 'soan' }, USERS.kdv))).toBe('VALIDATION');
  expect(code(sim.call('giaycn.save', { ...save, id: 'CN-SO', so_giay: '' }, USERS.kdv))).toBe('VALIDATION');
  expect(code(sim.call('giaycn.save', { ...save, hieu_luc_den: '2026-12-10' }, USERS.kdv))).toBe('VALIDATION');
  expect(code(sim.call('giaycn.save', { ...save, base64: 'SGVsbG8=' }, USERS.kdv))).toBe('VALIDATION');
  for (const id of ['', null, 'KHONG-CO']) expect(code(sim.call('giaycn.delete', { id }, USERS.kdv))).toBe('VALIDATION');
  expect(code(sim.call('giaycn.delete', null, USERS.kdv))).toBe('VALIDATION');
  // Số giống ngày tháng hoặc công thức vẫn lưu đúng chữ.
  expect(code(sim.call('giaycn.save', { ...save, so_giay: '10/3' }, USERS.kdv))).toBe('OK');
  expect(sim.call('giaycn.list', {}, USERS.kdv).data.find((g) => g.id === 'CN-CU')).toMatchObject({ so_giay: '10/3', trang_thai: 'da_cap', hieu_luc_den: '2027-12-10' });
  expect(code(sim.call('giaycn.delete', { id: 'CN-SO' }, USERS.admin))).toBe('OK');
  await openAs(page, sim, 'ql', '#/cap-giay');
  await expect(page.getByRole('link', { name: 'S220-E2E-01' })).toBeVisible();
  await expect(page.locator('.gcn-tabs')).toHaveCount(0);
  await page.getByRole('link', { name: 'S220-E2E-01' }).click();
  await expect(page.locator('.gcn-dl')).toContainText('10/3');
  await expect(page.locator('.gcn-page form, .gcn-page button')).toHaveCount(0);
});

test('bảng giấy chứng nhận cũ chưa có cột trạng thái: tự thêm cột, giữ nguyên dữ liệu, giấy chưa có số là chờ số', () => {
  const sim = simWithReports();
  const sheet = sim.ss.getSheetByName('GiayCN');
  expect(sheet.data[0].at(-1)).toBe('trang_thai');
  sheet.data = sheet.data.map((r) => r.slice(0, 7));
  sim.ctx.dbInvalidate_();
  const before = structuredClone(sheet.data);
  expect(sim.call('giaycn.list').data.map((g) => [g.id, g.trang_thai])).toEqual([['CN-CU', 'cho_so']]);
  expect(sim.call('giaycn.list').ok).toBe(true);
  expect(sheet.data[0].filter((h) => h === 'trang_thai')).toHaveLength(1);
  expect(sheet.data.map((r) => r.slice(0, 7))).toEqual(before);
});
