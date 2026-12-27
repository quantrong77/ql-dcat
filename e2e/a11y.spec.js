// Rà trợ năng tự động (axe-core, chuẩn WCAG 2.1 AA) trên các trang chính, dữ liệu giả.
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import { openAs, seededSim } from './helpers.js';

const PAGES = [
  ['admin', '#/', 'Tổng quan'],
  ['admin', '#/thiet-bi', 'Thiết bị'],
  ['admin', '#/ke-hoach', 'Kế hoạch'],
  ['admin', '#/ban-hanh', 'Ban hành'],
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

for (const theme of ['co_dien', 'tem']) {
  test(`các trang chính không có lỗi trợ năng nghiêm trọng (giao diện ${theme})`, async ({ page }) => {
    const sim = seededSim();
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
  await page.locator('[data-form="new"]').getByLabel('Đơn vị quản lý').selectOption('ĐZKN');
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
  for (const [hash, name] of [['#/', 'Tổng quan'], ['#/thiet-bi', 'Thiết bị'], ['#/ke-hoach', 'Kế hoạch'], ['#/ban-hanh', 'Ban hành'], ['#/quan-tri', 'Quản trị'], ['#/them', 'Thêm']]) {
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
