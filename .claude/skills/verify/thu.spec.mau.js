// Mẫu đi thử một luồng: chép thành e2e/thu.spec.js, sửa phần LUỒNG, chạy, xem ảnh, rồi xóa e2e/thu.spec.js.
import { test, expect, openAs, seededSim } from './helpers.js';

const SIZES = { rong: { width: 1440, height: 900 }, dt: { width: 390, height: 844 } };
const THEMES = ['co_dien', 'tem', 'mem'];

for (const theme of THEMES) for (const [size, viewport] of Object.entries(SIZES)) {
  test(`thử ${theme} ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const sim = seededSim();
    sim.insert('CauHinh', [{ khoa: 'giao_dien', gia_tri: theme }]);

    // LUỒNG: vai trò (admin, kdv, ntn, ql = ĐZLH, ql2 = ĐZKN), trang, thao tác, kết quả mong đợi.
    await openAs(page, sim, 'ntn', '#/thiet-bi/%C4%90ZKN');
    await page.getByRole('button', { name: 'Thêm dụng cụ' }).click();
    const form = page.locator('[data-form="tool"]');
    await expect(form.locator('[name="don_vi_ql"]')).toHaveValue('ĐZKN');
    await form.getByLabel('Loại').selectOption('UNG');
    await form.getByLabel('Mã hiệu').fill('10/3');
    await page.screenshot({ path: `test-results/thu-${theme}-${size}.png` });
    await form.getByRole('button', { name: 'Lưu' }).click();
    // Đọc lại dữ liệu đã ghi, không chỉ nhìn màn hình.
    await expect.poll(() => sim.rows('DungCu').find((t) => t.don_vi_ql === 'ĐZKN' && t.loai === 'UNG')?.ma_hieu).toBe('10/3');

    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
