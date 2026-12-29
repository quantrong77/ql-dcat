// Trên điện thoại: người thí nghiệm mở trang Hiện trường, lập nháp, nhập kết quả, lưu.
import { test, expect, openAs, pickUnit, seededSim, searchUnit } from './helpers.js';

test('bấm nút phải chờ máy chủ: nút xoay, đầu màn hình báo Đang lưu rồi Đã xong', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'ntn', '#/hien-truong');
  await page.getByRole('button', { name: 'Lập biên bản mới' }).click();
  const nf = page.locator('[data-form="new"]');
  await pickUnit(nf, 'krong', 'ĐZKN');
  await nf.getByRole('button', { name: 'Tạo bản nháp' }).click();
  const save = page.getByRole('button', { name: 'Lưu nháp' });
  await expect(save).toBeVisible();
  const pill = page.locator('.busy-pill');
  await expect(pill).toHaveText('');
  await page.route('https://api.e2e.test/**', async (r) => { await new Promise((k) => setTimeout(k, 1200)); await r.fallback(); });
  await save.click();
  await expect(save).toHaveAttribute('aria-busy', 'true');
  await expect(pill).toHaveText('Đang lưu…');
  await expect(pill).toBeInViewport({ ratio: 1 });
  await expect(pill).toHaveText('Đã xong');
  await expect(pill).toHaveText('');
});

test('nhập kết quả hiện trường (điện thoại và màn hình rộng, không tràn ngang)', async ({ page }) => {
  const sim = seededSim();
  sim.insert('MucThu', [{ loai: 'GANG', cap_kv: '26.5', dien_ap_thoi_gian: '10/3', dong_ro_max: '9', ghi_chu: '' }]);
  await openAs(page, sim, 'ntn', '#/hien-truong');
  await expect(page.getByRole('heading', { name: 'Nhập kết quả hiện trường' })).toBeVisible();
  await page.getByRole('button', { name: 'Lập biên bản mới' }).click();
  const nf = page.locator('[data-form="new"]');
  await pickUnit(nf, 'krong', 'ĐZKN');
  await nf.getByRole('button', { name: 'Tạo bản nháp' }).click();
  const phone = page.viewportSize().width <= 760;
  if (phone) {
    // Giao diện thẻ: header gọn, không có thanh menu dưới và thanh khẩu hiệu.
    await expect(page.locator('[data-ent-done]')).toHaveText('0/1');
    await expect(page.locator('.sidebar')).toBeHidden();
    await expect(page.locator('.tb-mq')).toBeHidden();
    await expect(page.getByRole('textbox', { name: /R trước/ })).toHaveAttribute('inputmode', 'decimal');
    await page.getByRole('textbox', { name: /R trước/ }).fill('6,2');
    await expect(page.getByRole('textbox', { name: /Điện áp/ })).toHaveValue('10/3');
    // Dòng rò vượt mức: rời ô thì tự chọn Không đạt và ghi nguyên nhân; sửa lại trong mức thì Đạt.
    const leak = page.getByRole('textbox', { name: /Dòng rò/ });
    await expect(leak).toHaveAttribute('placeholder', '≤ 9 mA');
    await leak.fill('9,5');
    await leak.blur();
    await expect(page.getByRole('group', { name: 'Kết quả G26.5-KN-01' }).getByRole('button', { name: 'Không đạt' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('textarea[name="nguyen_nhan"]')).toHaveValue('Dòng rò 9,5 mA vượt mức 9 mA');
    await page.getByRole('textbox', { name: /Dòng rò/ }).fill('4,1');
    await page.getByRole('textbox', { name: /Dòng rò/ }).blur();
    await expect(page.locator('[data-ent-done]')).toHaveText('1/1');
    await expect(page.locator('.ent-actions').getByRole('button', { name: 'Hoàn tất, trình ký' })).toBeVisible();
    await page.locator('.ent-actions').getByRole('button', { name: 'Lưu nháp' }).click();
    await expect(page.getByText('Đã lưu nháp.')).toBeVisible();
    await expect(page.locator('[data-ent-save]')).toHaveText(/^Đã lưu/);
  } else {
    // Màn hình rộng: bảng như cũ.
    await expect(page.getByText('1 dụng cụ · 0 đạt · 0 không đạt · 1 chưa nhập')).toBeVisible();
    await page.locator('input[data-i="0"][name="r_truoc"]').fill('6,2');
    await page.locator('input[data-i="0"][name="dong_ro"]').fill('4,1');
    await expect(page.getByLabel('Kết quả G26.5-KN-01')).toHaveValue('dat');
    await page.getByRole('button', { name: 'Lưu nháp' }).click();
    await expect(page.getByText('Đã lưu nháp.')).toBeVisible();
    await expect(page.locator('[data-tb-save]')).toHaveText(/^Đã lưu/);
  }
  // Không có thanh cuộn ngang trên điện thoại.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  // Về danh sách (điện thoại): header đầy đủ hiện lại, nút tài khoản bấm được.
  if (phone) {
    await page.getByRole('link', { name: 'Về danh sách biên bản' }).click();
    await expect(page.locator('.sidebar')).toBeVisible();
  }
  await page.getByRole('button', { name: /^Tài khoản/ }).click();
  await expect(page.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
  await page.keyboard.press('Escape');
  const kq = sim.rows('KetQua');
  expect(kq).toHaveLength(1);
  expect(kq[0]).toMatchObject({ dung_cu_id: 'DC-E2E-05', ket_qua: 'dat', r_truoc: '6,2', dong_ro: '4,1', dien_ap_thoi_gian: '10/3', nguyen_nhan: '' });
});

test('điện thoại: thanh dưới 5 mục, trang Thêm, bảng lọc dụng cụ', async ({ page }) => {
  const sim = seededSim('2026-12-20');
  await openAs(page, sim, 'admin', '#/thiet-bi');
  const phone = page.viewportSize().width <= 760;
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  if (!phone) {
    // Màn hình rộng: menu trái đủ 7 mục, không có mục Thêm, không có nút Lọc.
    await expect(nav.getByRole('link', { name: 'Ban hành' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Thêm' })).toBeHidden();
    await expect(page.locator('.mf-btn')).toBeHidden();
    await expect(page.getByRole('columnheader', { name: /Mã hiệu/ })).toBeVisible();
    return;
  }
  await expect(nav.getByRole('link')).toHaveCount(5);
  await expect(page.locator('.tb-mq')).toBeHidden();
  await expect(page.locator('.app-foot')).toBeHidden();
  // Danh sách dòng gọn thay cho bảng; chip "Quá hạn" lọc ngay.
  await expect(page.locator('table.tool-table')).toHaveCount(0);
  await expect(page.locator('[data-tool-id]')).toHaveCount(6);
  await page.getByRole('button', { name: /^Quá hạn/ }).click();
  await expect(page.locator('[data-tool-id]')).toHaveCount(3);
  await page.getByRole('button', { name: /^Quá hạn/ }).click();
  // Bảng lọc trượt từ dưới lên.
  await page.getByRole('button', { name: /^Lọc/ }).click();
  const sheet = page.getByRole('group', { name: 'Lọc dụng cụ' });
  await expect(sheet).toBeVisible();
  await searchUnit(sheet, 'krong no', 'ĐZKN');
  await expect(sheet.getByRole('button', { name: 'Xem 2 dụng cụ' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Xem 2 dụng cụ' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('.mf-badge')).toHaveText('1');
  await page.getByRole('button', { name: 'Danh sách' }).click();
  await expect(page.locator('[data-tool-id]')).toHaveCount(2);
  await page.locator('[data-tool-id]').first().click();
  await expect(page.locator('[data-detail]')).toBeVisible();
  await page.getByRole('button', { name: 'Đóng chi tiết' }).click();
  // Mục Thêm: các trang còn lại, đăng xuất.
  await nav.getByRole('link', { name: 'Thêm' }).click();
  await expect(page.getByRole('link', { name: /Ban hành biên bản/ })).toBeVisible();
  await expect(page.locator('.more-foot')).toContainText('Công ty Truyền tải điện 3');
  await page.getByRole('link', { name: /Tiêu chuẩn/ }).click();
  await expect(nav.getByRole('link', { name: 'Thêm' })).toHaveClass(/nav-in/);
  // Tổng quan: khung tiến độ nhiều đơn vị không làm trang tràn ngang (nhãn ẩn nằm trong vùng cuộn).
  await page.goto('/#/');
  await page.locator('.rack-unit').first().waitFor();
  await page.evaluate(() => {
    const ul = document.querySelector('.rack-units');
    for (let i = 0; i < 12; i++) ul.append(ul.firstElementChild.cloneNode(true));
    document.querySelector('.rack-bus').style.setProperty('--cols', '14');
  });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
