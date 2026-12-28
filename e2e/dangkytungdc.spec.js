// Đăng ký từng dụng cụ ngay trên phần mềm: Người quản lý DCAT chọn dụng cụ đã có hoặc thêm dụng cụ mới cho đơn vị mình.
import { test, expect, openAs, seededSim, USERS } from './helpers.js';

test('Người quản lý DCAT thêm, bỏ dụng cụ trong đăng ký của đơn vị mình', async ({ page }) => {
  const sim = seededSim();
  const y = new Date().getFullYear() + 1;
  expect(sim.call('dot.save', { ten: `Đợt Y.${y}`, tu_ngay: `${y}-06-01`, den_ngay: `${y}-06-20`, han_dang_ky: `${y}-05-15`, trang_thai: 'mo' }, USERS.admin).ok).toBe(true);
  const dot = sim.rows('DotTN')[0];
  const lamHa = sim.rows('DonViQL').find((u) => u.ma === 'ĐZLH').ten;

  await openAs(page, sim, 'ql', '#/ke-hoach');
  await page.getByRole('tab', { name: 'Đợt thí nghiệm và đăng ký' }).click();
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  const card = page.getByRole('region', { name: lamHa });
  await expect(card).toContainText('Chưa có dụng cụ nào trong danh sách.');

  // Dụng cụ đã có: gõ mã (không phân biệt hoa thường) thì điền sẵn loại.
  await card.getByRole('button', { name: 'Thêm dụng cụ vào đăng ký' }).click();
  const form = card.locator('[data-form="dkt"]');
  await expect(form.getByLabel('Mã dụng cụ')).toBeFocused();
  await expect(form.locator('[data-dkt-hint]')).toContainText('dụng cụ');
  await form.getByLabel('Mã dụng cụ').fill('g26.5-e2e-02');
  await expect(form.getByLabel('Loại')).toHaveValue('GANG');
  await expect(form.locator('[data-dkt-hint]')).toHaveText('Dụng cụ đã có trong Thiết bị: thông tin được điền sẵn, sửa nếu cần.');
  await form.getByRole('button', { name: 'Thêm vào đăng ký' }).click();
  await expect(page.locator('[data-notice]')).toHaveText(`Đã thêm G26.5-E2E-02 vào đăng ký của ${lamHa}.`);

  // Dụng cụ mới: thêm luôn vào Thiết bị. Biểu mẫu vẫn mở để nhập tiếp, giữ loại vừa chọn.
  await expect(form.getByLabel('Loại')).toHaveValue('GANG');
  await form.getByLabel('Mã dụng cụ').fill('G-MOI-QL');
  await expect(form.locator('[data-dkt-hint]')).toHaveText('Dụng cụ mới: lưu xong sẽ có trong Thiết bị, trạng thái Chưa thí nghiệm.');
  await form.getByLabel('Tên dụng cụ').fill('Găng mới mua');
  await form.getByLabel('Hiệu - kiểu').fill('Salisbury - E011B');
  await form.getByRole('button', { name: 'Thêm vào đăng ký' }).click();
  await expect(page.locator('[data-notice]')).toHaveText(`Đã thêm G-MOI-QL vào đăng ký của ${lamHa}. Dụng cụ mới đã có trong Thiết bị.`);
  expect(sim.rows('DungCu').find((t) => t.ma_hieu === 'G-MOI-QL')).toMatchObject({ don_vi_ql: 'ĐZLH', loai: 'GANG', ten: 'Găng mới mua', hieu: 'Salisbury', kieu: 'E011B', trang_thai: 'chua_tn' });
  expect(sim.rows('BienDong').find((r) => r.loai === 'cap_moi' && r.ghi_chu === `Đăng ký thí nghiệm Đợt Y.${y}`)).toBeTruthy();

  // Số lượng găng theo danh sách, không sửa tay được.
  const qty = card.getByLabel('Găng cách điện: số lượng thí nghiệm');
  await expect(qty).toHaveValue('2');
  await expect(qty).toHaveAttribute('readonly', '');
  expect(sim.rows('DangKy').find((r) => r.dot_id === dot.id && r.loai === 'GANG')).toMatchObject({ don_vi_ql: 'ĐZLH', so_luong: 2 });
  await expect(card.locator('.kh-dkt h4').first()).toHaveText('Dụng cụ đăng ký (2)');

  // Trùng mã trong danh sách: báo lỗi ngay trên biểu mẫu.
  await form.getByLabel('Mã dụng cụ').fill('g-moi-ql');
  await form.getByRole('button', { name: 'Thêm vào đăng ký' }).click();
  await expect(form.getByRole('alert')).toHaveText('Mã G-MOI-QL đã có trong danh sách đăng ký của đợt.');

  // Bỏ khỏi đăng ký: dụng cụ vẫn ở Thiết bị, số lượng tính lại.
  await card.getByRole('button', { name: 'Bỏ G26.5-E2E-02 khỏi đăng ký' }).click();
  await expect(page.locator('[data-notice]')).toHaveText(`Đã bỏ G26.5-E2E-02 khỏi đăng ký của ${lamHa}.`);
  await expect(card.getByLabel('Găng cách điện: số lượng thí nghiệm')).toHaveValue('1');
  expect(sim.rows('DangKyDC').map((r) => r.ma_hieu)).toEqual(['G-MOI-QL']);
  expect(sim.rows('DungCu').some((t) => t.id === 'DC-E2E-02')).toBe(true);

  // Phạm vi: không đăng ký được cho đơn vị khác; Quản trị đăng ký được mọi đơn vị.
  const item = { loai: 'UNG', ma_hieu: 'U-KN-MOI' };
  expect(sim.call('dangkydc.add', { dot_id: dot.id, don_vi_ql: 'ĐZKN', item }, USERS.ql).ok).toBe(false);
  expect(sim.call('dangkydc.add', { dot_id: dot.id, don_vi_ql: 'ĐZKN', item }, USERS.admin).ok).toBe(true);

  // Đợt khóa đăng ký: đơn vị không thêm được nữa.
  expect(sim.call('dot.save', { ...dot, trang_thai: 'dong' }, USERS.admin).ok).toBe(true);
  const closed = sim.call('dangkydc.add', { dot_id: dot.id, don_vi_ql: 'ĐZLH', item: { loai: 'UNG', ma_hieu: 'U-LH-MOI' } }, USERS.ql);
  expect(closed.ok).toBe(false);
});

test('Người quản lý DCAT thêm và sửa dụng cụ của đơn vị mình ở trang Thiết bị', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'ql', '#/thiet-bi');
  await page.getByRole('button', { name: 'Thêm dụng cụ' }).click();
  const form = page.locator('[data-form="tool"]');
  await expect(form.locator('select[name="don_vi_ql"] option')).toHaveCount(1);
  await form.getByLabel('Loại').selectOption('UNG');
  await form.getByLabel('Mã hiệu').fill('U-QL-01');
  await form.getByRole('button', { name: 'Lưu' }).click();
  await expect.poll(() => sim.rows('DungCu').find((t) => t.ma_hieu === 'U-QL-01')?.don_vi_ql).toBe('ĐZLH');
  await expect(page.getByRole('button', { name: 'Sửa thông tin' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Báo hư hỏng' })).toHaveCount(0);
  expect(sim.call('dungcu.save', { don_vi_ql: 'ĐZKN', loai: 'UNG', ma_hieu: 'U-QL-02' }, USERS.ql).ok).toBe(false);
});
