// Chụp ảnh màn hình cho Hướng dẫn sử dụng (docs/img) bằng DỮ LIỆU GIẢ. Chạy: npm run shots
import { reviewSim } from './radoima.data.js';
import { test, expect, miniTemplate, openAs, pickUnit, seededSim, USERS, searchUnit } from './helpers.js';

const OUT = 'docs/img';

/** Thêm dữ liệu giả cho ảnh: biên bản đã ban hành, kết quả, đợt thí nghiệm. */
function richSim() {
  const sim = seededSim();
  const y = new Date().getFullYear();
  const tools = [];
  const units = ['ĐZLH', 'ĐZKN', 'TBADL'];
  const kinds = [['GANG', 'G26.5'], ['UNG', 'U26.5'], ['BUT', 'B220']];
  units.forEach((u, ui) => kinds.forEach(([loai, p]) => {
    for (let i = 1; i <= 4 + ui; i++) tools.push({ id: `DC-S-${u}-${loai}-${i}`, don_vi_ql: u, vi_tri: 'Kho', ma_hieu: `${p}-${u.slice(-2)}-${String(i).padStart(2, '0')}`, loai, cap_kv: 26.5, hieu: 'HIEU-THU', trang_thai: 'dang_dung', ngay_tn_gan_nhat: `${y}-06-0${ui + 3}`, ngay_tn_tiep: `${y}-12-0${ui + 3}` });
  }));
  tools[2].trang_thai = 'khong_dat'; tools[9].trang_thai = 'khong_dat'; tools[20].trang_thai = 'khong_dat'; tools[15].trang_thai = 'hu_hong';
  sim.insert('DungCu', tools);
  units.forEach((u, ui) => {
    const id = `BB-S-${u}`;
    sim.insert('BienBan', [{ id, so_bb: `${100 + ui}/BBTN-THU`, loai_bb: 'BBTN_GUB', don_vi_ql: u, ngay_tn: `${y}-06-0${ui + 3}`, ngay_ban_hanh: `${y}-06-1${ui}`, trang_thai: 'ban_hanh', ly_do: 'Thí nghiệm định kỳ', nguoi_lap: 'Người Thí Nghiệm', nguon: 'app', file_pdf: 'https://drive.example.com/file/d/thu/view' }]);
    sim.insert('KetQua', tools.filter((t) => t.don_vi_ql === u && t.trang_thai !== 'hu_hong').map((t, i) => ({ id: `${id}-${i}`, bien_ban_id: id, dung_cu_id: t.id, kiem_tra_ngoai: 'Bình thường', ket_qua: t.trang_thai === 'khong_dat' ? 'khong_dat' : 'dat', nguyen_nhan: t.trang_thai === 'khong_dat' ? (i % 2 ? 'Phóng điện ở 10kV' : 'Dòng rò > 9mA') : '' })));
  });
  sim.insert('BienDong', [{ id: 'BD-S-1', dung_cu_id: tools[15].id, loai: 'hu_hong', tu_don_vi: tools[15].don_vi_ql, den_don_vi: tools[15].don_vi_ql, ngay: `${y}-08-02`, ghi_chu: 'Rách cổ ủng', nguoi_ghi: USERS.ntn }]);
  sim.insert('DotTN', [{ id: 'DOT-S-1', ten: `Đợt 1.${y + 1}`, tu_ngay: `${y + 1}-06-01`, den_ngay: `${y + 1}-06-20`, han_dang_ky: `${y + 1}-05-15`, trang_thai: 'mo' }]);
  // Đợt đang diễn ra (quanh hôm nay) để thanh giá treo mũ có đủ trạng thái: đã ban hành, đang nhập, chưa có.
  const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  sim.insert('DotTN', [{ id: 'DOT-S-0', ten: 'Đợt thí nghiệm hiện tại', tu_ngay: day(-20), den_ngay: day(40), han_dang_ky: day(-25), trang_thai: 'mo' }]);
  sim.insert('BienBan', [
    { id: 'BB-S-DOT-KN', so_bb: '120/BBTN-THU', loai_bb: 'BBTN_GUB', don_vi_ql: 'ĐZKN', ngay_tn: day(-6), ngay_ban_hanh: day(-4), trang_thai: 'ban_hanh', ly_do: 'Thí nghiệm định kỳ', nguoi_lap: 'Người Thí Nghiệm', nguon: 'app' },
    { id: 'BB-S-DOT-DL', loai_bb: 'BBTN_GUB', don_vi_ql: 'TBADL', ngay_tn: day(-1), trang_thai: 'nhap', ly_do: 'Thí nghiệm định kỳ', nguoi_lap: 'Kiểm Định Viên', nguon: 'app', updated_at: new Date(Date.now() - 26 * 3600000).toISOString() }
  ]);
  sim.insert('KetQua', tools.filter((t) => t.don_vi_ql === 'TBADL').slice(0, 10).map((t, i) => ({ id: `BB-S-DOT-DL-${i}`, bien_ban_id: 'BB-S-DOT-DL', dung_cu_id: t.id, ket_qua: i < 6 ? 'dat' : '' })));
  return sim;
}

const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });

test('ảnh hướng dẫn', async ({ browser }) => {
  test.setTimeout(120_000);
  const sim = richSim();
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 }, locale: 'vi-VN', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.showSaveFilePicker = undefined; });

  await openAs(page, sim, null);
  await expect(page.getByRole('heading', { name: 'Quản lý, đăng ký thí nghiệm định kỳ DCAT' })).toBeVisible();
  await shot(page, '01-dang-nhap');
  await page.close();

  const reg = await ctx.newPage();
  await openAs(reg, sim, 'nguoimoi@example.com');
  await reg.getByLabel('Họ tên').fill('Nguyễn Văn Mới');
  await reg.getByLabel(/Người quản lý DCAT/).check();
  await searchUnit(reg, 'lam ha', 'ĐZLH', 'Đơn vị quản lý');
  await reg.getByLabel(/Điện thoại/).fill('0909 000 111');
  await shot(reg, '33-dang-ky-tai-khoan');
  await reg.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }).click();
  await expect(reg.getByRole('heading', { name: 'Đã gửi yêu cầu, đang chờ duyệt' })).toBeVisible();
  await shot(reg, '34-dang-ky-cho-duyet');
  await reg.close();

  const admin = await ctx.newPage();
  await openAs(admin, sim, 'admin', '#/');
  await expect(admin.locator('.kpi-row')).toBeVisible();
  await admin.waitForTimeout(300);
  await shot(admin, '02-tong-quan');
  await admin.locator('[data-fig="nguyen-nhan"]').scrollIntoViewIfNeeded();
  await admin.screenshot({ path: `${OUT}/03-tong-quan-bieu-do.png`, clip: { x: 0, y: 0, width: 1360, height: 860 } });
  const prog = admin.locator('[data-fig="tien-do"]');
  await prog.locator('select[name="kyTn"]').selectOption({ label: `Năm ${new Date().getFullYear()}` });
  await admin.locator('[data-fig="tien-do"] details summary').click();
  await admin.locator('[data-fig="tien-do"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await admin.locator('[data-fig="tien-do"]').screenshot({ path: `${OUT}/32-tong-quan-tien-do.png` });

  await admin.goto('/#/thiet-bi');
  await expect(admin.getByRole('cell', { name: 'G26.5-LH-01' })).toBeVisible();
  await shot(admin, '04-thiet-bi');
  await admin.getByRole('cell', { name: 'G26.5-LH-01' }).click();
  await expect(admin.getByRole('heading', { name: 'G26.5-LH-01' })).toBeVisible();
  await admin.waitForTimeout(300);
  await shot(admin, '05-thiet-bi-chi-tiet');

  // Tủ dụng cụ của một đơn vị, rồi mở chi tiết một dụng cụ trong tủ.
  await admin.goto('/#/thiet-bi/' + encodeURIComponent('ĐZLH'));
  await expect(admin.locator('.cab')).toBeVisible();
  await admin.waitForTimeout(300);
  await admin.locator('.cab').scrollIntoViewIfNeeded();
  await admin.locator('.cab').screenshot({ path: `${OUT}/24-thiet-bi-tu.png` });
  await admin.locator('.cab-tool', { hasText: 'G26.5-LH-01' }).click();
  await expect(admin.locator('.cab-hero')).toBeVisible();
  await admin.waitForTimeout(400);
  await shot(admin, '25-thiet-bi-tu-chi-tiet');

  await admin.goto('/#/ke-hoach');
  await expect(admin.locator('.kh-count')).toBeVisible();
  await shot(admin, '06-ke-hoach-den-han');
  await admin.getByRole('tab', { name: 'Đợt thí nghiệm và đăng ký' }).click();
  await admin.getByRole('button', { name: 'Đăng ký' }).first().click();
  await admin.waitForTimeout(300);
  await shot(admin, '07-ke-hoach-dang-ky');

  await admin.goto('/#/quan-tri');
  await admin.getByRole('tab', { name: 'Mẫu biên bản' }).click();
  await admin.locator('[data-upload="BBTN_GUB"]').setInputFiles({ name: 'mau-gub.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: miniTemplate() });
  await expect(admin.getByText(/Đã nạp mau-gub.docx/)).toBeVisible();
  await shot(admin, '08-quan-tri-mau');
  await admin.getByRole('tab', { name: 'Người dùng' }).click();
  await shot(admin, '09-quan-tri-nguoi-dung');
  await admin.locator('.req-box').screenshot({ path: `${OUT}/35-quan-tri-yeu-cau.png` });
  await admin.getByRole('tab', { name: 'Nhắc hạn' }).click();
  await admin.waitForTimeout(500);
  await shot(admin, '10-quan-tri-nhac-han');
  await admin.getByRole('tab', { name: 'Phân công thí nghiệm' }).click();
  await expect(admin.locator('.asg-table')).toBeVisible();
  await shot(admin, '26-quan-tri-phan-cong');
  await admin.goto('/#/gioi-thieu');
  await expect(admin.locator('.about-feat li')).toHaveCount(7);
  await admin.screenshot({ path: `${OUT}/27-gioi-thieu.png`, fullPage: true });

  // Tra cứu tiêu chuẩn: Quản trị nạp qua giao diện (file PDF giả), rồi xem theo loại.
  const fakePdf = (t) => ({ name: `${t}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from(`%PDF-1.4 ${t}`) });
  await admin.goto('/#/tieu-chuan');
  await expect(admin.getByText('Chưa có tiêu chuẩn nào.')).toBeVisible();
  const addStandard = async (file, ten, soHieu, loai, note = '') => {
    await admin.getByRole('button', { name: 'Nạp tiêu chuẩn' }).first().click();
    const form = admin.locator('[data-form="tc"]');
    await form.locator('[name="file"]').setInputFiles(fakePdf(file));
    await form.locator('[name="ten"]').fill(ten);
    await form.locator('[name="so_hieu"]').fill(soHieu);
    for (const l of loai) await form.getByLabel(l, { exact: true }).check();
    if (note) await form.locator('[name="ghi_chu"]').fill(note);
    return form;
  };
  await addStandard('gang-ung', 'Găng và ủng cách điện, yêu cầu kỹ thuật', 'TCVN 8084:2009', ['Găng cách điện', 'Ủng cách điện'], 'Thử điện áp xoay chiều, đo dòng rò.');
  await admin.waitForTimeout(200);
  await shot(admin, '22-tieu-chuan-nap');
  await admin.locator('[data-form="tc"]').getByRole('button', { name: 'Nạp tiêu chuẩn' }).click();
  await expect(admin.getByText('Đã lưu Găng và ủng cách điện, yêu cầu kỹ thuật.')).toBeVisible();
  await (await addStandard('sao', 'Sào cách điện, quy trình kiểm định', 'QT-KĐ-01', ['Sào cách điện'])).getByRole('button', { name: 'Nạp tiêu chuẩn' }).click();
  await expect(admin.locator('.tc-item')).toHaveCount(3);
  await admin.evaluate(() => window.scrollTo(0, 0));
  await shot(admin, '21-tieu-chuan');

  await admin.goto('/#/quan-tri');
  await admin.getByRole('tab', { name: 'Chu kỳ thí nghiệm' }).click();
  await expect(admin.locator('.ck-table')).toBeVisible();
  await admin.getByLabel('Chu kỳ Găng cách điện (tháng)').fill('12');
  await admin.waitForTimeout(200);
  await shot(admin, '23-quan-tri-chu-ky');
  await admin.close();

  const ntn = await ctx.newPage();
  await openAs(ntn, sim, 'ntn', '#/ban-hanh');
  await expect(ntn.getByRole('button', { name: 'Lập biên bản mới' })).toBeVisible();
  await ntn.getByRole('button', { name: 'Lập biên bản mới' }).click();
  await ntn.locator('[data-form="new"]').getByRole('combobox', { name: 'Đơn vị quản lý' }).fill('lam');
  await shot(ntn, '11-ban-hanh-lap-moi');
  await ntn.locator('[data-form="new"] [role="option"]').first().click();
  await ntn.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await expect(ntn.locator('[data-tally]')).toBeVisible();
  await ntn.getByRole('button', { name: 'Đánh dấu tất cả Đạt' }).click();
  await ntn.locator('select[name="ket_qua"]').nth(1).selectOption('khong_dat');
  await ntn.locator('input[name="nguyen_nhan"]').nth(1).fill('Phóng điện ở 10kV');
  await ntn.getByRole('button', { name: 'Có dụng cụ không đạt' }).click();
  await ntn.evaluate(() => { document.activeElement?.blur(); document.querySelectorAll('.admin-table-wrap').forEach((w) => { w.scrollLeft = 0; }); });
  await ntn.locator('.bb-items-sec h2').evaluate((h) => h.scrollIntoView({ block: 'start' }));
  await shot(ntn, '12-ban-hanh-nhap-ket-qua');
  await ntn.getByRole('button', { name: 'Lưu nháp' }).click();
  await ntn.getByRole('button', { name: 'Hoàn tất, trình ký…' }).click();
  await ntn.locator('[data-form="issue"]').scrollIntoViewIfNeeded();
  await shot(ntn, '13-ban-hanh-hoan-tat');
  await ntn.locator('[data-form="issue"]').getByRole('button', { name: 'Hoàn tất' }).click();
  await expect(ntn.getByRole('heading', { name: 'Chờ ký trên D-Office' })).toBeVisible({ timeout: 20_000 });
  await ntn.evaluate(() => window.scrollTo(0, 0));
  await shot(ntn, '14-ban-hanh-cho-ky');
  await ntn.goto('/#/nap-bien-ban');
  await ntn.waitForTimeout(500);
  await shot(ntn, '15-nap-bien-ban-cu');
  await ntn.close();

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'vi-VN', reducedMotion: 'reduce' });
  const m = await phone.newPage();
  await openAs(m, sim, 'ntn', '#/hien-truong');
  await expect(m.getByRole('heading', { name: 'Nhập kết quả hiện trường' })).toBeVisible();
  await m.getByRole('button', { name: 'Lập biên bản mới' }).click();
  await pickUnit(m.locator('[data-form="new"]'), 'krong', 'ĐZKN');
  await m.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await expect(m.locator('[data-entry]')).toBeVisible();
  await m.getByRole('textbox', { name: /R trước/ }).fill('6,2');
  await m.getByRole('textbox', { name: /R sau/ }).fill('6,1');
  await m.getByRole('textbox', { name: /Dòng rò/ }).fill('1,8');
  await m.screenshot({ path: `${OUT}/16-hien-truong-dien-thoai.png` });
  await m.getByRole('group', { name: /^Kết quả/ }).getByRole('button', { name: 'Không đạt' }).click();
  await m.getByRole('button', { name: 'Dòng rò vượt mức' }).click();
  await m.screenshot({ path: `${OUT}/28-hien-truong-khong-dat.png` });
  await m.getByRole('button', { name: 'Đạt', exact: true }).click();
  await m.locator('.ent-actions').getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(m.getByText('Đã lưu nháp.')).toBeVisible();
  await m.getByRole('link', { name: 'Về danh sách biên bản' }).click();
  await m.evaluate(() => window.scrollTo(0, 0));
  await m.getByRole('button', { name: /^Tài khoản/ }).click();
  await expect(m.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
  await m.waitForTimeout(200);
  await m.screenshot({ path: `${OUT}/20-dien-thoai-tai-khoan.png` });
  // Giao diện riêng cho điện thoại: danh sách dụng cụ gọn, bảng lọc, mục Thêm.
  await m.keyboard.press('Escape');
  await m.goto('/#/thiet-bi');
  await expect(m.locator('[data-tool-id]').first()).toBeVisible();
  await m.waitForTimeout(200);
  await m.screenshot({ path: `${OUT}/29-dien-thoai-thiet-bi.png` });
  await m.getByRole('button', { name: /^Lọc/ }).click();
  await expect(m.getByRole('group', { name: 'Lọc dụng cụ' })).toBeVisible();
  await m.screenshot({ path: `${OUT}/30-dien-thoai-bo-loc.png` });
  await m.keyboard.press('Escape');
  await m.goto('/#/them');
  await expect(m.locator('.more-list')).toBeVisible();
  await m.screenshot({ path: `${OUT}/31-dien-thoai-them.png` });

  const ql = await ctx.newPage();
  const bb = sim.rows('BienBan').find((b) => b.trang_thai === 'nhap' && b.don_vi_ql === 'ĐZKN');
  await openAs(ql, sim, 'ql2', `#/ban-hanh/${encodeURIComponent(bb.id)}`);
  await expect(ql.getByLabel('Nội dung đề xuất')).toBeVisible();
  await ql.getByLabel('Nội dung đề xuất').fill('Găng G26.5-KN-01 đã điều chuyển, đề nghị bỏ khỏi biên bản.');
  await ql.locator('.bb-dexuat').scrollIntoViewIfNeeded();
  await shot(ql, '17-de-xuat-hieu-chinh');
  await ql.close();

  // Thanh header: biên bản đang nhập và hướng dẫn sử dụng.
  const kdv = await ctx.newPage();
  await openAs(kdv, sim, 'kdv', '#/');
  await expect(kdv.locator('.rack-unit').first()).toBeVisible();
  await expect(kdv.locator('[data-tb-count]')).toBeVisible();
  await kdv.getByRole('button', { name: /^Đang nhập/ }).click();
  await expect(kdv.locator('.tb-draft').first()).toBeVisible();
  await shot(kdv, '18-header-dang-nhap');
  await kdv.getByRole('button', { name: 'Hướng dẫn sử dụng' }).click();
  await shot(kdv, '19-header-huong-dan');

  // Rà dụng cụ nghi đổi mã (dữ liệu riêng: một mã cũ quá hạn và mã mới cùng số seri).
  const ra = await ctx.newPage();
  await openAs(ra, reviewSim(), 'ntn', '#/ra-doi-ma');
  await expect(ra.locator('.ra-item').first()).toBeVisible();
  await shot(ra, '39-ra-doi-ma');
  await ra.close();

  // Quản trị → Giao diện; chọn Tem kiểm định rồi chụp Tổng quan theo giao diện này (chụp cuối để các ảnh trên giữ giao diện Cổ điển).
  const gd = await ctx.newPage();
  await openAs(gd, sim, 'admin', '#/quan-tri');
  await gd.getByRole('tab', { name: 'Giao diện' }).click();
  await expect(gd.locator('.gd-opt').first()).toBeVisible();
  await gd.locator('[data-theme-panel]').screenshot({ path: `${OUT}/36-quan-tri-giao-dien.png` });
  await gd.getByText('Tem kiểm định', { exact: true }).click();
  await gd.getByRole('button', { name: 'Lưu giao diện' }).click();
  await expect(gd.locator('html')).toHaveAttribute('data-theme', 'tem');
  await gd.goto('/#/');
  await expect(gd.locator('.kpi-row.tags')).toBeVisible();
  await gd.waitForTimeout(300);
  await shot(gd, '37-tong-quan-tem-kiem-dinh');

  await gd.goto('/#/quan-tri');
  await gd.getByRole('tab', { name: 'Giao diện' }).click();
  await gd.getByText('Nổi mềm', { exact: true }).click();
  await gd.getByRole('button', { name: 'Lưu giao diện' }).click();
  await expect(gd.locator('html')).toHaveAttribute('data-theme', 'mem');
  await gd.goto('/#/');
  await expect(gd.locator('.dash-alert')).toBeVisible();
  await expect(gd.locator('.kpi-row')).toBeVisible();
  await gd.waitForTimeout(300);
  await shot(gd, '38-tong-quan-noi-mem');
});
