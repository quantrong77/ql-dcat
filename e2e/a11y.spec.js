// Rà trợ năng tự động (axe-core, chuẩn WCAG 2.1 AA) trên các trang chính, dữ liệu giả.
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import { reviewSim } from './radoima.data.js';
import { openAs, pickUnit, seededSim } from './helpers.js';

const PAGES = [
  ['admin', '#/', 'Tổng quan'],
  ['admin', '#/thiet-bi', 'Thiết bị'],
  ['admin', '#/ra-doi-ma', 'Rà dụng cụ nghi đổi mã'],
  ['admin', '#/ke-hoach', 'Kế hoạch'],
  ['admin', '#/ban-hanh', 'Ban hành'],
  ['admin', '#/giay-cn', 'Giấy chứng nhận'],
  ['admin', '#/cap-giay', 'Cấp giấy chứng nhận'],
  ['admin', '#/tieu-chuan', 'Tiêu chuẩn'],
  ['admin', '#/quan-tri', 'Quản trị'],
  ['admin', '#/gioi-thieu', 'Giới thiệu'],
  ['admin', '#/huong-dan', 'Hướng dẫn sử dụng'],
  ['ntn', '#/hien-truong', 'Hiện trường']
];

// Nút Google (#gsi-button) do Google vẽ, không sửa được.
const scan = (page) => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('#gsi-button').analyze();
const report = (r) => r.violations.filter((v) => ['serious', 'critical'].includes(v.impact))
  .map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);

for (const theme of ['co_dien', 'tem', 'mem']) {
  test(`các trang chính không có lỗi trợ năng nghiêm trọng (giao diện ${theme})`, async ({ page }) => {
    const sim = reviewSim();
    sim.call('cauhinh.save', { gia_tri: { giao_dien: theme } });
    const found = [];
    let who = '';
    for (const [user, hash, name] of PAGES) {
      if (user !== who) { await openAs(page, sim, user, hash); who = user; } else { await page.goto('/' + hash); }
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      // Nội dung hướng dẫn có chữ "Đang tải", nên trang này chờ bài viết hiện ra.
      if (hash === '#/huong-dan') await expect(page.locator('.gd-doc h1')).toBeVisible({ timeout: 10_000 });
      else await expect(page.locator('#page-content')).not.toContainText('Đang tải', { timeout: 10_000 });
      await page.waitForTimeout(300);
      found.push(...report(await scan(page)).map((x) => `${name}: ${x}`));
    }
    expect(found).toEqual([]);
  });
}

test('màn đăng nhập không có lỗi trợ năng nghiêm trọng', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.auth-card')).toBeVisible();
  expect(report(await scan(page))).toEqual([]);
});

test('màn nhập thẻ trên điện thoại không có lỗi trợ năng nghiêm trọng', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sim = seededSim();
  await openAs(page, sim, 'ntn', '#/hien-truong');
  await page.getByRole('button', { name: 'Lập biên bản mới' }).click();
  await pickUnit(page.locator('[data-form="new"]'), 'krong', 'ĐZKN');
  await page.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await expect(page.locator('[data-entry]')).toBeVisible();
  const found = report(await scan(page));
  await page.getByRole('button', { name: 'Điền nhanh cho các dụng cụ chưa nhập' }).click();
  found.push(...report(await scan(page)));
  await page.locator('.ent-sheet').getByRole('button', { name: 'Hủy' }).click();
  await page.getByRole('button', { name: 'Không đạt', exact: true }).click();
  found.push(...report(await scan(page)));
  expect(found).toEqual([]);
});

test('giao diện điện thoại không có lỗi trợ năng nghiêm trọng', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sim = seededSim();
  const found = [];
  await openAs(page, sim, 'admin', '#/');
  for (const [hash, name] of [['#/', 'Tổng quan'], ['#/thiet-bi', 'Thiết bị'], ['#/ke-hoach', 'Kế hoạch'], ['#/ban-hanh', 'Ban hành'], ['#/giay-cn', 'Giấy chứng nhận'], ['#/quan-tri', 'Quản trị'], ['#/them', 'Thêm']]) {
    await page.goto('/' + hash);
    await expect(page.locator('#page-content')).not.toContainText('Đang tải', { timeout: 10_000 });
    await page.waitForTimeout(300);
    found.push(...report(await scan(page)).map((x) => `${name}: ${x}`));
    if (await page.locator('.mf-btn').count()) {
      await page.locator('.mf-btn').click();
      found.push(...report(await scan(page)).map((x) => `${name} (bảng lọc): ${x}`));
      await page.keyboard.press('Escape');
    }
  }
  await page.goto('/#/');
  await page.locator('.viz-fold summary').first().click();
  found.push(...report(await scan(page)).map((x) => `Tổng quan (mở biểu đồ): ${x}`));
  expect(found).toEqual([]);
});

test('trang đăng ký tài khoản và danh sách yêu cầu không có lỗi trợ năng nghiêm trọng', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'moi@example.com');
  await expect(page.getByRole('button', { name: 'Gửi yêu cầu đăng ký' })).toBeVisible();
  await page.getByLabel(/Người thí nghiệm/).check();
  const found = report(await scan(page)).map((x) => `Đăng ký: ${x}`);
  await page.getByLabel('Họ tên').fill('Người Mới');
  await page.getByLabel('Đơn vị thí nghiệm').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }).click();
  await expect(page.getByRole('heading', { name: 'Đã gửi yêu cầu, đang chờ duyệt' })).toBeVisible();
  found.push(...report(await scan(page)).map((x) => `Chờ duyệt: ${x}`));
  const ctx = await page.context().browser().newContext();
  const admin = await ctx.newPage();
  await openAs(admin, sim, 'admin', '#/quan-tri');
  await expect(admin.getByRole('button', { name: 'Duyệt và phân quyền' })).toBeVisible();
  found.push(...report(await scan(admin)).map((x) => `Yêu cầu: ${x}`));
  await ctx.close();
  expect(found).toEqual([]);
});

test('đăng ký từng dụng cụ, khung hướng dẫn, màn nhập: không lỗi trợ năng, cuộn được bằng bàn phím', async ({ page }) => {
  const sim = seededSim();
  const y = new Date().getFullYear() + 1;
  sim.call('dot.save', { ten: 'Đợt thử', tu_ngay: `${y}-06-01`, den_ngay: `${y}-06-20`, han_dang_ky: `${y}-05-15`, trang_thai: 'mo' });
  const dot_id = sim.rows('DotTN')[0].id;
  sim.call('dangkydc.add', { dot_id, don_vi_ql: 'ĐZLH', item: { loai: 'GANG', ma_hieu: 'G26.5-E2E-01' } });
  const found = [];
  const check = async (name) => { await page.waitForTimeout(300); found.push(...report(await scan(page)).map((x) => `${name}: ${x}`)); };

  // Điện thoại: bảng Tổng đăng ký rộng hơn màn hình, bên trong chỉ có chữ.
  await page.setViewportSize({ width: 390, height: 844 });
  await openAs(page, sim, 'admin', '#/ke-hoach');
  await page.getByRole('tab', { name: /Đợt/ }).click();
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  const total = page.getByRole('group', { name: 'Bảng Tổng đăng ký' });
  await expect(total).toHaveAttribute('tabindex', '0');
  // Phím bấm đúng lúc trang vẽ lại thì mất: bấm lại tới khi bảng cuộn.
  await expect(async () => {
    await total.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => total.evaluate((e) => e.scrollLeft), { timeout: 1000 }).toBeGreaterThan(0);
  }).toPass({ timeout: 10_000 });
  await check('Đăng ký (điện thoại)');
  // Màn hình rộng: bảng vừa khung thì không thêm điểm dừng Tab.
  await total.evaluate((e) => e.blur());
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.getByRole('group', { name: 'Bảng Tổng đăng ký' })).toHaveCount(0);
  await check('Đăng ký');

  // Khung hướng dẫn cuộn được bằng phím.
  await page.locator('.tb-help').click();
  await page.locator('.tb-pop a[data-guide]').first().click();
  const body = page.locator('.gd-dlg-body');
  await expect(body).toHaveAttribute('tabindex', '0');
  await body.focus();
  await page.keyboard.press('PageDown');
  await expect.poll(() => body.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  await check('Khung hướng dẫn');
  await page.keyboard.press('Escape');

  // Đang có biên bản nháp: nhãn nút Đang nhập và các thẻ dụng cụ khớp chữ hiển thị.
  await page.goto('/#/ban-hanh');
  await page.getByRole('button', { name: 'Lập biên bản mới' }).click();
  const nf = page.locator('[data-form="new"]');
  await nf.getByLabel('Loại biên bản').selectOption('BBTN_GUB');
  await pickUnit(nf, 'lam ha', 'ĐZLH');
  await nf.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await expect(page.getByRole('button', { name: 'Đang nhập 1 biên bản nháp' })).toBeVisible();
  await check('Biên bản nháp');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: /^Mở dụng cụ 2 / })).toBeVisible();
  await check('Nhập kết quả (điện thoại)');
  expect(found).toEqual([]);
});

for (const theme of ['co_dien', 'tem', 'mem']) {
  test(`đổi mã hiệu và gộp dụng cụ trùng: không lỗi trợ năng, không tràn ngang (giao diện ${theme})`, async ({ page }) => {
    const sim = seededSim();
    sim.call('cauhinh.save', { gia_tri: { giao_dien: theme } });
    sim.insert('DungCu', [{ id: 'DC-SERI', don_vi_ql: 'ĐZLH', ma_hieu: 'G26.5-E2E-09', loai: 'GANG', cap_kv: 35, trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-10-01', ngay_tn_tiep: '2099-04-01' }]);
    const found = [];
    await openAs(page, sim, 'ntn', '#/thiet-bi/%C4%90ZLH/DC-E2E-01');
    for (const [size, w, h] of [['may', 1280, 1400], ['dt', 390, 1500]]) {
      await page.setViewportSize({ width: w, height: h });
      const panel = page.locator('[data-detail]');
      await panel.getByRole('button', { name: 'Đổi mã hiệu' }).click();
      found.push(...report(await scan(page)).map((x) => `${size} đổi mã: ${x}`));
      if (process.env.GOP_SHOT) await page.screenshot({ path: `${process.env.GOP_SHOT}-${theme}-${size}-ma.png` });
      await panel.getByRole('button', { name: 'Gộp dụng cụ trùng' }).click();
      await panel.getByLabel(/^Dụng cụ trùng với/).selectOption('DC-SERI');
      await expect(panel.locator('.gop-warn')).toContainText('Cấp điện áp khác nhau');
      found.push(...report(await scan(page)).map((x) => `${size} gộp: ${x}`));
      expect(await panel.evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(true);
      await panel.evaluate((n) => { n.scrollTop = n.scrollHeight; });
      if (process.env.GOP_SHOT) await page.screenshot({ path: `${process.env.GOP_SHOT}-${theme}-${size}-gop.png` });
    }
    expect(found).toEqual([]);
  });
}
