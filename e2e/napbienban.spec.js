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
  await expect(box.locator('[name="action"]')).toHaveValue('add');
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
  await expect(box.locator('[name="action"]')).toHaveValue('skip');
  await expect(box.locator('[name="action"] option[value="add"]')).toHaveCount(0);
  // Gọi thẳng máy chủ cũng không thêm trùng, và không sửa được biên bản lập trong app.
  const items = kq.map((k) => ({ dung_cu_id: k.dung_cu_id, ket_qua: 'dat' }));
  expect(sim.call('bienban.import', { mode: 'add', id: 'BB-CU', items }, USERS.kdv).ok).toBe(false);
  sim.insert('BienBan', [{ id: 'BB-APP', loai_bb: 'BBKD_SAO', don_vi_ql: 'ĐZLH', ngay_tn: '2025-12-15', trang_thai: 'ban_hanh', nguon: 'app' }]);
  expect(sim.call('bienban.import', { mode: 'add', id: 'BB-APP', items }, USERS.kdv).ok).toBe(false);
  expect(sim.call('bienban.import', { mode: 'add', id: 'BB-CU', items }, USERS.ntn).ok).toBe(false);
});
