// Trang Nạp biên bản cũ: các ô thông tin của mỗi biên bản không đè lên nhau ở mọi bề rộng.
import { test, expect, miniTemplate, openAs, seededSim, USERS } from './helpers.js';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

for (const theme of ['co_dien', 'tem', 'mem']) {
  test(`nạp biên bản cũ: các ô không đè nhau (${theme})`, async ({ page }) => {
    const sim = seededSim();
    sim.insert('CauHinh', [{ khoa: 'giao_dien', gia_tri: theme }]);
    await openAs(page, sim, 'ntn', '#/nap-bien-ban');
    await expect(page.locator('[data-notice]')).toHaveText('');
    await page.locator('input[data-pick][accept]').setInputFiles({ name: 'BBTN cu.docx', mimeType: DOCX, buffer: miniTemplate() });
    const grid = page.locator('.nb-grid');
    await expect(grid).toBeVisible();
    for (const width of [1440, 1100, 900, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const over = await grid.evaluate((g) => {
        const r = [...g.querySelectorAll('select, input')].map((x) => x.getBoundingClientRect());
        const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const right = g.getBoundingClientRect().right;
        return r.filter((a, i) => a.right > right + 1 || r.some((b, j) => j > i && hit(a, b))).length;
      });
      expect(over, `bề rộng ${width}`).toBe(0);
      if (process.env.THU) await grid.locator('..').screenshot({ path: `${process.env.THU}/nb-${process.env.LAN}-${theme}-${width}.png` });
    }
  });
}

const ROWS = [['1', 'S500-E2E-01', 'HIEU-A', 'KIEU/600', '2010', '', 'Bình thường', '>100.000', '>100.000', '100/30/5', 'Đạt'],
  ['2', 'S500-E2E-02', 'HIEU-B', 'KIEU-UA', '2022', '7287-31', 'Bình thường', '>100.000', '>100.000', '100/30/5', 'Đạt'],
  ['3', 'B220-E2E-03', 'HIEU-C', '', '', '', 'Nứt thân', '>100.000', '50.000', '100/30/5', 'Không đạt']];
/** PDF biên bản sào giả: hai trang, bảng kẻ ô có tiêu đề gộp, chữ chìm chéo trang như bản tải từ D-Office. */
async function polePdf(browser) {
  const page = await (await browser.newContext()).newPage();
  const mark = '<div style="position:absolute;left:0;top:90mm;font-size:20px;color:#bbb;white-space:nowrap;transform:rotate(-45deg)">MAY\\NGUOITAI (Người Tải) 01/01/2026 00:00 MAY\\NGUOITAI (Người Tải) 01/01/2026</div>';
  await page.setContent(`<style>body{font:13px serif;margin:0}table{border-collapse:collapse;width:100%}td{border:1px solid #000;padding:3px}section{position:relative;height:250mm}</style>
    <section style="break-after:page">${mark}<p>BIÊN BẢN KIỂM ĐỊNH SÀO CÁCH ĐIỆN</p><p>(Insulating stick test report)</p><p>Đơn vị quản lý dụng cụ (Tool management Unit): Đội QLVH ĐZ Lâm Hà</p>
    <p>Ngày kiểm định (Date): 15/12/2025.</p><p>Số: 20/BBKĐ-SCTNĐ3</p></section>
    <section>${mark}<table><tr><td rowspan=2>Stt<br>(No)</td><td rowspan=2>Số chế<br>tạo/Mã hiệu</td><td rowspan=2>Hiệu</td><td rowspan=2>Kiểu</td><td rowspan=2>Năm sản xuất</td><td rowspan=2>Số seri</td><td rowspan=2>Kiểm tra<br>bên ngoài</td><td colspan=2>Điện trở cách điện</td><td rowspan=2>Điện áp/Thời gian</td><td rowspan=2>Kết luận</td></tr>
    <tr><td>Trước (Before)</td><td>Sau (After)</td></tr>${ROWS.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></section>`);
  const pdf = await page.pdf({ format: 'A4', margin: { top: '15mm', bottom: '15mm', left: '15mm', right: '15mm' } });
  await page.context().close();
  return pdf;
}

test('đọc bảng dụng cụ trong PDF và bổ sung vào biên bản cũ đã nạp 0 dụng cụ', async ({ page, browser }) => {
  const sim = seededSim();
  sim.insert('BienBan', [{ id: 'BB-CU', so_bb: '20/BBKĐ-SCTNĐ3', loai_bb: 'BBKD_SAO', don_vi_ql: 'ĐZLH', ngay_tn: '2025-12-15', trang_thai: 'ban_hanh', file_pdf: 'https://drive.example.com/cu', nguon: 'nap_pdf' }]);
  const pdf = { name: '09BIEN~2.PDF', mimeType: 'application/pdf', buffer: await polePdf(browser) };
  const before = { bb: sim.rows('BienBan').length, dc: sim.rows('DungCu').length };
  await openAs(page, sim, 'kdv', '#/nap-bien-ban');
  await expect(page.locator('[data-notice]')).toHaveText('');
  await page.locator('input[data-pick][accept]').setInputFiles(pdf);
  const box = page.locator('.nb-entry');
  await expect(box).toContainText('3 dụng cụ: 0 đã có, 3 dụng cụ mới');
  await expect(box).toContainText('Trùng số văn bản 20/BBKĐ-SCTNĐ3');
  await expect(box.locator('[name="action"]')).toHaveValue('replace');
  await expect(box.locator('[name="action"] option[value="new"]')).toHaveCount(0);
  await box.locator('[name="action"]').selectOption('add');
  await expect(box).toContainText('Sẽ thêm 3 dụng cụ còn thiếu');
  await page.getByRole('button', { name: 'Nạp 1 biên bản' }).click();
  await expect(box).toContainText('Đã bổ sung 3 dụng cụ vào biên bản đã có, 3 dụng cụ mới.');

  expect(sim.rows('BienBan')).toHaveLength(before.bb);
  expect(sim.rows('DungCu')).toHaveLength(before.dc + 3);
  const tool = (ma) => sim.rows('DungCu').find((t) => t.ma_hieu === ma);
  expect(tool('S500-E2E-02')).toMatchObject({ don_vi_ql: 'ĐZLH', loai: 'SAO_CD', hieu: 'HIEU-B', kieu: 'KIEU-UA', so_seri: '7287-31', trang_thai: 'dang_dung', nam_sx: 2022 });
  expect(new Date(tool('S500-E2E-02').ngay_tn_gan_nhat).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })).toBe('2025-12-15');
  expect(tool('B220-E2E-03')).toMatchObject({ loai: 'SAO_TD', trang_thai: 'khong_dat' });
  const kq = sim.rows('KetQua').filter((k) => k.bien_ban_id === 'BB-CU');
  expect(kq.map((k) => k.id)).toEqual(['BB-CU-001', 'BB-CU-002', 'BB-CU-003']);
  expect(kq[2]).toMatchObject({ ket_qua: 'khong_dat', nguyen_nhan: 'Nứt thân', r_sau: '50.000', dien_ap_thoi_gian: '100/30/5' });

  // Nạp lại lần nữa: đã đủ, không thêm trùng.
  await page.getByRole('button', { name: 'Chọn lại' }).click();
  await page.locator('input[data-pick][accept]').setInputFiles(pdf);
  await expect(box).toContainText('3 dụng cụ: 3 đã có');
  await expect(box.locator('[name="action"]')).toHaveValue('replace');
  await expect(box.locator('[name="action"] option[value="add"]')).toHaveCount(0);
  // Gọi thẳng máy chủ cũng không thêm trùng, và không sửa được biên bản lập trong app.
  const items = kq.map((k) => ({ dung_cu_id: k.dung_cu_id, ket_qua: 'dat' }));
  expect(sim.call('bienban.import', { mode: 'add', id: 'BB-CU', items }, USERS.kdv).ok).toBe(false);
  sim.insert('BienBan', [{ id: 'BB-APP', loai_bb: 'BBKD_SAO', don_vi_ql: 'ĐZLH', ngay_tn: '2025-12-15', trang_thai: 'ban_hanh', nguon: 'app' }]);
  expect(sim.call('bienban.import', { mode: 'add', id: 'BB-APP', items }, USERS.kdv).ok).toBe(false);
  expect(sim.call('bienban.import', { mode: 'add', id: 'BB-CU', items }, USERS.ntn).ok).toBe(false);
});

const bbSao = (id, x = {}) => ({ id, so_bb: '20/BBKĐ-SCTNĐ3', loai_bb: 'BBKD_SAO', don_vi_ql: 'ĐZLH', ngay_tn: '2025-12-15', ngay_ban_hanh: '2026-01-07', trang_thai: 'ban_hanh', file_pdf: `https://drive.example.com/${id}`, nguon: 'nap_pdf', ...x });
const day = (v) => new Date(v).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

test('trùng số văn bản: thay thế biên bản đã có, xóa luôn bản nạp trùng', async ({ page, browser }) => {
  const sim = seededSim();
  const sao = (id, ma) => ({ id, don_vi_ql: 'ĐZLH', ma_hieu: ma, loai: 'SAO_CD', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2025-12-15', ngay_tn_tiep: '2026-12-15' });
  sim.insert('DungCu', [sao('DC-S1', 'S500-E2E-01'), sao('DC-S2', 'S500-E2E-02'), sao('DC-S9', 'S500-E2E-09')]);
  sim.insert('BienBan', [bbSao('BB-DU', { nguon: 'pdf' }), bbSao('BB-RONG')]);
  const kq = (n, dc) => ({ id: `BB-DU-00${n}`, bien_ban_id: 'BB-DU', dung_cu_id: dc, ket_qua: 'dat', dien_ap_thoi_gian: '10/3' });
  sim.insert('KetQua', [kq(1, 'DC-S1'), kq(2, 'DC-S2'), kq(3, 'DC-S9')]);
  const pdf = { name: 'da ky.pdf', mimeType: 'application/pdf', buffer: await polePdf(browser) };
  await openAs(page, sim, 'kdv', '#/nap-bien-ban');
  await expect(page.locator('.nb-dup-note')).toContainText('Có 1 biên bản trùng số văn bản');
  await page.locator('input[data-pick][accept]').setInputFiles(pdf);
  const box = page.locator('.nb-entry');
  await expect(box).toContainText('Trùng số văn bản 20/BBKĐ-SCTNĐ3, đang có 2 bản');
  await expect(box).toContainText('1 dụng cụ của biên bản đã có không thấy trong file');
  await expect(box.locator('[name="action"]')).toHaveValue('skip');
  await box.locator('[name="action"]').selectOption('replace');
  await page.getByRole('button', { name: 'Nạp 1 biên bản' }).click();
  await expect(box).toContainText('Đã thay thế biên bản đã có: 3 dụng cụ, 1 dụng cụ mới. Đã xóa 1 bản trùng.');

  expect(sim.rows('BienBan').filter((b) => b.don_vi_ql === 'ĐZLH').map((b) => b.id)).toEqual(['BB-DU']);
  expect(sim.rows('BienBan')[0].file_pdf).not.toContain('example.com/BB-DU');
  const rows = sim.rows('KetQua');
  expect(rows.map((k) => [k.id, k.ket_qua])).toEqual([['BB-DU-001', 'dat'], ['BB-DU-002', 'dat'], ['BB-DU-003', 'khong_dat']]);
  const dc = (id) => sim.rows('DungCu').find((d) => d.id === id);
  expect(day(dc('DC-S1').ngay_tn_gan_nhat)).toBe('2025-12-15');
  expect(dc('DC-S9')).toMatchObject({ trang_thai: 'chua_tn', ngay_tn_gan_nhat: '', ngay_tn_tiep: '' });
  const log = sim.rows('NhatKy').map((l) => `${l.hanh_dong} ${l.doi_tuong} ${l.chi_tiet}`).join('\n');
  expect(log).toContain('https://drive.example.com/BB-DU');
  expect(log).toMatch(/bienban\.dontrung BB-RONG .*https:\/\/drive\.example\.com\/BB-RONG/);

  // Máy chủ: không tạo biên bản thứ hai, không gắn số đã dùng, giữ dụng cụ đã có giấy chứng nhận.
  const meta = { don_vi_ql: 'ĐZLH', loai_bb: 'BBKD_SAO', ngay_tn: '2025-12-15', so_bb: '20/BBKĐ-SCTNĐ3' };
  expect(sim.call('bienban.import', { mode: 'new', meta, items: [] }, USERS.kdv).error.message).toContain('đã có ở một biên bản khác');
  expect(sim.call('bienban.import', { mode: 'new', meta: { ...meta, ngay_tn: '2026-12-15' }, items: [] }, USERS.kdv).ok).toBe(true);
  sim.insert('BienBan', [bbSao('BB-APP', { so_bb: '', ngay_ban_hanh: '', nguon: 'app' })]);
  expect(sim.call('bienban.signed', { id: 'BB-APP', so_bb: '20/BBKĐ-SCTNĐ3', ngay_ban_hanh: '2026-01-07' }, USERS.kdv).ok).toBe(false);
  sim.insert('GiayCN', [{ id: 'CN-1', dung_cu_id: 'DC-S1', bien_ban_id: 'BB-DU' }]);
  expect(sim.call('bienban.import', { mode: 'replace', id: 'BB-DU', meta, items: [{ dung_cu_id: 'DC-S2', ket_qua: 'dat' }] }, USERS.kdv).error.message).toContain('S500-E2E-01 đã có giấy chứng nhận');
  expect(sim.call('bienban.import', { mode: 'replace', id: 'BB-DU', meta, items: [] }, USERS.ntn).ok).toBe(false);
  expect(sim.rows('KetQua')).toHaveLength(3);
});

test('bản đã ký của BBKĐ lập trong phần mềm: nhận số, ngày, PDF và giữ kết quả', async () => {
  const sim = seededSim();
  sim.insert('BienBan', [bbSao('BB-APP', { so_bb: '', ngay_ban_hanh: '2025-12-28', nguon: 'app' })]);
  sim.insert('KetQua', [{ id: 'BB-APP-001', bien_ban_id: 'BB-APP', dung_cu_id: 'DC-E2E-06', ket_qua: 'dat', r_sau: '99' }]);
  const meta = { ngay_tn: '2025-12-15', so_bb: '20/BBKĐ-SCTNĐ3', ngay_ban_hanh: '2026-01-07' };
  const r = sim.call('bienban.import', { mode: 'replace', id: 'BB-APP', meta, items: [{ dung_cu_id: '', ma_hieu: 'S1-X-1', loai: 'SAO_CD', ket_qua: 'khong_dat' }], files: { pdf: { name: 'x.pdf', base64: Buffer.from('%PDF-1.4 thu').toString('base64') } } }, USERS.kdv);
  expect(r.data).toMatchObject({ mode: 'replace', giu_ket_qua: true, so_dc: 1, dc_moi: 0 });
  const b = sim.rows('BienBan').find((x) => x.id === 'BB-APP');
  expect([b.so_bb, day(b.ngay_ban_hanh)]).toEqual(['20/BBKĐ-SCTNĐ3', '2026-01-07']);
  expect(b.file_pdf).toContain('/file/d/');
  expect(sim.rows('KetQua')).toEqual([expect.objectContaining({ id: 'BB-APP-001', ket_qua: 'dat', r_sau: '99' })]);
  expect(sim.call('bienban.import', { mode: 'replace', id: 'BB-APP', meta: { ...meta, ngay_tn: '2025-12-14' }, items: [] }, USERS.kdv).ok).toBe(false);
});

for (const [theme, width] of [['co_dien', 1280], ['tem', 390], ['mem', 390]]) {
  test(`Quản trị dọn biên bản trùng số (${theme}, ${width})`, async ({ page }) => {
    const sim = seededSim();
    sim.insert('CauHinh', [{ khoa: 'giao_dien', gia_tri: theme }]);
    sim.insert('BienBan', [bbSao('BB-DU', { nguon: 'pdf', file_pdf: '' }), bbSao('BB-R1'), bbSao('BB-R2'), bbSao('BB-LECH', { ngay_tn: '2025-10-01' })]);
    sim.insert('KetQua', [{ id: 'BB-DU-001', bien_ban_id: 'BB-DU', dung_cu_id: 'DC-E2E-06', ket_qua: 'dat', dien_ap_thoi_gian: '10/3' }]);
    await page.setViewportSize({ width, height: 850 });
    await openAs(page, sim, 'admin', '#/ban-hanh');
    await page.getByRole('link', { name: 'Dọn 3 biên bản trùng số' }).click();
    const dup = page.locator('.nb-dup');
    await expect(dup).toContainText('3 biên bản trùng số văn bản');
    await dup.locator('summary').click();
    await expect(dup.locator('input[value="BB-LECH"]')).not.toBeChecked();
    if (process.env.THU) await page.screenshot({ path: `${process.env.THU}/dup-${theme}.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await dup.getByRole('button', { name: 'Xóa 2 bản trùng đã chọn' }).click();
    expect(sim.rows('BienBan')).toHaveLength(4);
    await dup.getByRole('button', { name: 'Xóa 2 bản', exact: true }).click();
    await expect(page.locator('[data-notice]')).toHaveText('Đã xóa 2 biên bản trùng số.');
    expect(sim.rows('BienBan').map((b) => b.id)).toEqual(['BB-DU', 'BB-LECH']);
    expect(sim.rows('BienBan')[0].file_pdf).toContain('example.com/BB-R');
    expect(sim.rows('KetQua')[0].dien_ap_thoi_gian).toBe('10/3');
    await expect(dup).toContainText('1 biên bản trùng số văn bản');
    // Máy chủ không xóa biên bản có dụng cụ, và chỉ Quản trị được dọn.
    expect(sim.call('bienban.dontrung', { ids: ['BB-DU'] }, USERS.admin).ok).toBe(false);
    expect(sim.call('bienban.dontrung', { ids: ['BB-LECH'] }, USERS.kdv).ok).toBe(false);
  });
}
