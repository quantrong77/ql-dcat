// Luồng chính: nạp mẫu → lập biên bản → nhập kết quả → đề xuất hiệu chỉnh → hoàn tất → nạp số D-Office → thống kê.
import { test, expect, miniTemplate, openAs, seededSim, USERS } from './helpers.js';

const MINI_PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');

test('lập, ban hành biên bản găng ủng bút từ đầu đến cuối', async ({ browser }) => {
  const sim = seededSim();

  // 1. Quản trị nạp mẫu BBTN găng, ủng, bút.
  const admin = await (await browser.newContext()).newPage();
  await openAs(admin, sim, 'admin', '#/quan-tri');
  await admin.getByRole('tab', { name: 'Mẫu biên bản' }).click();
  await admin.locator('[data-upload="BBTN_GUB"]').setInputFiles({ name: 'mau-gub.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: miniTemplate() });
  await expect(admin.getByText(/Đã nạp mau-gub.docx/)).toBeVisible();
  expect(sim.rows('Template').filter((t) => t.loai_bb === 'BBTN_GUB' && t.active === true)).toHaveLength(1);
  await admin.close();

  // 2. Người thí nghiệm lập nháp cho ĐZ Lâm Hà, đưa sẵn dụng cụ găng/ủng/bút của đơn vị.
  const ntn = await (await browser.newContext()).newPage();
  await openAs(ntn, sim, 'ntn', '#/ban-hanh');
  await ntn.getByRole('button', { name: 'Lập biên bản mới' }).click();
  const nf = ntn.locator('[data-form="new"]');
  await nf.getByLabel('Loại biên bản').selectOption('BBTN_GUB');
  // Đơn vị quản lý: một ô vừa tìm vừa chọn. Chưa chọn thì không tạo được nháp.
  const unit = nf.getByRole('combobox', { name: 'Đơn vị quản lý' });
  await nf.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await expect(nf.locator('.ucb-count')).toHaveText('Chọn đơn vị quản lý.');
  await expect(unit).toBeFocused();
  await expect(nf.getByRole('listbox', { name: 'Đơn vị quản lý' }).getByRole('option')).toHaveCount(2);
  // Gõ không dấu để lọc, mũi tên xuống và Enter để chọn.
  await unit.fill('lam ha');
  await expect(nf.locator('.ucb-count')).toHaveText('1/2 đơn vị khớp');
  await unit.press('ArrowDown');
  await unit.press('Enter');
  await expect(unit).toHaveValue(/Lâm Hà/);
  await expect(nf.locator('input[name="don_vi_ql"]')).toHaveValue('ĐZLH');
  await expect(nf.getByRole('listbox')).toBeHidden();
  await nf.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await expect(ntn.getByText('4 dụng cụ · 0 đạt · 0 không đạt · 4 chưa nhập')).toBeVisible();
  const bbId = decodeURIComponent(new URL(ntn.url()).hash.split('/').pop());

  // Nhập kết quả: tất cả đạt, riêng một găng không đạt có nguyên nhân.
  await ntn.getByRole('button', { name: 'Đánh dấu tất cả Đạt' }).click();
  await ntn.getByLabel('Kết quả G26.5-E2E-02').selectOption('khong_dat');
  await ntn.locator('tr', { hasText: 'G26.5-E2E-02' }).getByLabel('Nguyên nhân').fill('Phóng điện ở 10kV');
  await expect(ntn.getByText('4 dụng cụ · 3 đạt · 1 không đạt · 0 chưa nhập')).toBeVisible();
  // Header báo trạng thái lưu và đếm biên bản đang nhập.
  await expect(ntn.locator('[data-tb-save]')).toHaveText('Có thay đổi chưa lưu');
  await ntn.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(ntn.getByText('Đã lưu nháp.')).toBeVisible();
  await expect(ntn.locator('[data-tb-save]')).toHaveText(/^Đã lưu \d{2}:\d{2}$/);
  await expect(ntn.locator('[data-tb-count]')).toHaveText('1');

  // 3. Người quản lý DCAT của đơn vị xem nháp và gửi đề xuất hiệu chỉnh.
  const ql = await (await browser.newContext()).newPage();
  await openAs(ql, sim, 'ql', `#/ban-hanh/${encodeURIComponent(bbId)}`);
  await expect(ql.getByLabel('Kết quả G26.5-E2E-02')).toHaveCount(0); // chỉ xem, không sửa được
  await ql.getByLabel('Nội dung đề xuất').fill('Đề nghị ghi rõ điện áp phóng điện.');
  await ql.getByRole('button', { name: 'Gửi đề xuất' }).click();
  await expect(ql.getByText('Đã gửi đề xuất.')).toBeVisible();
  // Người quản lý đơn vị khác không mở được biên bản này.
  expect(sim.call('bienban.get', { id: bbId }, USERS.ql2).ok).toBe(false);
  await ql.close();

  // 4. Người thí nghiệm trả lời đề xuất rồi hoàn tất.
  await ntn.reload();
  const reply = ntn.locator('[data-form="reply"]');
  await reply.getByLabel('Trả lời').fill('Đã ghi 10kV.');
  await reply.getByRole('button', { name: 'Đã sửa' }).click();
  await expect(ntn.getByText('Đã trả lời đề xuất.')).toBeVisible();
  await ntn.getByRole('button', { name: 'Hoàn tất, trình ký…' }).click();
  await ntn.locator('[data-form="issue"]').getByRole('button', { name: 'Hoàn tất' }).click();
  await expect(ntn.getByRole('heading', { name: 'Chờ ký trên D-Office' })).toBeVisible({ timeout: 20_000 });

  const bb = sim.rows('BienBan').find((b) => b.id === bbId);
  expect(bb.trang_thai).toBe('ban_hanh');
  expect(bb.file_docx).toMatch(/^https:\/\/drive\.example\.com\//);
  expect(bb.file_pdf).toMatch(/^https:\/\/drive\.example\.com\//);
  const tools = Object.fromEntries(sim.rows('DungCu').map((t) => [t.ma_hieu, t]));
  expect(tools['G26.5-E2E-01'].trang_thai).toBe('dang_dung');
  expect(tools['G26.5-E2E-02'].trang_thai).toBe('khong_dat');
  expect(tools['B-E2E-01'].trang_thai).toBe('dang_dung');
  expect(sim.drive.files().filter((f) => f.name.includes(bbId)).map((f) => f.name.split(".").pop()).sort()).toEqual(["docx", "pdf"]);

  // 5. Ký xong trên D-Office: nạp PDF đã ký, nhập số và ngày (PDF thử không có ô ký nên nhập tay).
  await ntn.locator('[data-signed-file]').setInputFiles({ name: 'da-ky.pdf', mimeType: 'application/pdf', buffer: MINI_PDF });
  const sf = ntn.locator('[data-form="signed"]');
  await sf.getByLabel('Số biên bản').fill('999/BBTN-E2E');
  await sf.getByLabel('Ngày ban hành').fill(await ntn.getByLabel('Ngày thí nghiệm').inputValue());
  await sf.getByRole('button', { name: /Lưu số, ngày/ }).click();
  await expect(ntn.getByRole('heading', { name: 'Đã ban hành' })).toBeVisible();
  expect(sim.rows('BienBan').find((b) => b.id === bbId).so_bb).toBe('999/BBTN-E2E');

  // 6. Tổng quan cập nhật theo biên bản vừa ban hành.
  await ntn.goto('/#/');
  await expect(ntn.locator('.kpi-fail .kpi-value')).toHaveText('1');
  await expect(ntn.locator('[data-fig="nguyen-nhan"]')).toContainText('Phóng điện');
  await ntn.close();
});
