// Trang Ban hành: cấp giấy chứng nhận hàng loạt cho các BBKĐ sào đã có số.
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

for (const [theme, width] of [['co_dien', 1280], ['tem', 390], ['mem', 390]]) {
  test(`cấp giấy chứng nhận hàng loạt (${theme}, ${width})`, async ({ page }) => {
    const sim = simWithReports(theme);
    await page.setViewportSize({ width, height: 850 });
    await openAs(page, sim, 'kdv', '#/ban-hanh');
    await page.getByRole('button', { name: 'Cấp giấy chứng nhận cho 3 BBKĐ đã có số' }).click();
    const panel = page.locator('.cg-panel');
    await expect(panel.locator('input[value="BB-3"]')).not.toBeChecked();
    await expect(panel).toContainText('Giấy cấp ra đã hết hiệu lực (15/12/2026)');
    if (process.env.THU) await page.screenshot({ path: `${process.env.THU}/cg-${theme}.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await panel.getByRole('button', { name: 'Cấp 3 giấy chứng nhận' }).click();
    await expect(page.locator('.tool-notice')).toHaveText('Đã cấp 3/3 giấy chứng nhận.');
    const cn = sim.rows('GiayCN');
    expect(cn.map((g) => `${g.bien_ban_id} ${g.dung_cu_id}`).sort()).toEqual(['BB-1 DC-S1', 'BB-1 DC-S2', 'BB-2 DC-S3', 'BB-2 DC-S4']);
    expect(cn.filter((g) => g.id !== 'CN-CU').every((g) => g.file_pdf && g.file_docx)).toBe(true);
    await expect(page.getByRole('button', { name: 'Cấp giấy chứng nhận cho 1 BBKĐ đã có số' })).toBeVisible();
  });
}

test('bấm Dừng thì ngừng sau giấy đang làm; người thí nghiệm không có nút cấp giấy', async ({ page, browser }) => {
  const sim = simWithReports();
  const calls = await openAs(page, sim, 'kdv', '#/ban-hanh');
  let release; const gate = new Promise((r) => { release = r; });
  await page.route('https://api.e2e.test/exec**', async (route) => {
    if ((route.request().postData() || '').includes('giaycn.issue')) await gate;
    await route.fallback();
  });
  await page.getByRole('button', { name: 'Cấp giấy chứng nhận cho 3 BBKĐ đã có số' }).click();
  await page.getByRole('button', { name: 'Cấp 3 giấy chứng nhận' }).click();
  await expect(page.locator('.tool-notice')).toContainText('Đang cấp giấy 1/3');
  await page.getByRole('button', { name: 'Dừng' }).click();
  release();
  await expect(page.locator('.tool-notice')).toHaveText('Đã dừng. Đã cấp 1/3 giấy chứng nhận.');
  expect(sim.rows('GiayCN')).toHaveLength(2);
  await expect(page.getByRole('button', { name: 'Cấp 2 giấy chứng nhận' })).toBeVisible();
  expect(calls.length).toBeGreaterThan(0);
  const p2 = await (await browser.newContext()).newPage();
  await openAs(p2, sim, 'ntn', '#/ban-hanh');
  await expect(p2.getByRole('button', { name: 'Lập biên bản mới' })).toBeVisible();
  await expect(p2.getByRole('button', { name: /Cấp giấy chứng nhận/ })).toHaveCount(0);
  expect(sim.call('giaycn.issue', { bien_ban_id: 'BB-2', dung_cu_id: 'DC-S4' }, USERS.ntn).ok).toBe(false);
  await p2.context().close();
});
