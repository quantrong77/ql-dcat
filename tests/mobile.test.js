import { describe, expect, it, vi } from 'vitest';
import { activeCount, closeFilterSheet, compactRow, filterButton, filterSheet, initFilterSheet, onCompactChange } from '../src/components/mobile.js';
import { renderToolList } from '../src/pages/thietbi.js';
import { moreItems, themMarkup } from '../src/pages/them.js';
import { foldFigures } from '../src/pages/dashboard.js';

const DM = { donViQl: [{ ma: 'U1', ten: 'Đội Một' }, { ma: 'U2', ten: 'Đội Hai' }], loaiDc: [{ ma: 'GANG', ten: 'Găng cách điện' }] };
const tool = (id, unit, extra = {}) => ({ id, don_vi_ql: unit, ma_hieu: `G-${id}`, loai: 'GANG', cap_kv: 26.5, trang_thai: 'dang_dung', ngay_tn_tiep: '2027-01-10', ...extra });

describe('bảng lọc điện thoại', () => {
  it('đếm bộ lọc đang chọn, bỏ giá trị rỗng', () => {
    expect(activeCount({ donVi: 'U1', loai: '', showCanceled: false, trangThai: 'chua_tn' }, ['donVi', 'loai', 'showCanceled', 'trangThai'])).toBe(2);
    expect(filterButton(2)).toContain('aria-label="2 bộ lọc đang chọn"');
    expect(filterButton(0)).not.toContain('mf-badge');
  });
  it('mở, đóng bằng nút, Escape; xóa lọc phát sự kiện', () => {
    document.body.innerHTML = `<div id="root">${filterButton(0)}${filterSheet('<select name="donVi"><option>a</option></select>', { title: 'Lọc', result: 'Xem 3 dụng cụ' })}</div>`;
    initFilterSheet(document);
    const btn = document.querySelector('[data-mf-open]');
    btn.click();
    expect(document.body.classList.contains('mf-open')).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement.name).toBe('donVi');
    const onClear = vi.fn();
    document.getElementById('root').addEventListener('mf-clear', onClear);
    document.querySelector('[data-mf-clear]').click();
    expect(onClear).toHaveBeenCalledOnce();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.body.classList.contains('mf-open')).toBe(false);
    btn.click();
    document.querySelector('.mf-foot [data-mf-close]').click();
    expect(document.body.classList.contains('mf-open')).toBe(false);
    expect(document.querySelector('.mf-foot .btn-primary').textContent).toBe('Xem 3 dụng cụ');
    closeFilterSheet(document);
  });
  it('dòng gọn thoát ký tự HTML', () => {
    const html = compactRow({ title: '<b>x</b>', sub: 'a & b', state: 'over', top: 'Quá 2 ngày', bottom: 'Hạn 01/01/2027', attrs: 'data-tool-id="1"' });
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('st-dot-over');
    expect(html.startsWith('<button type="button" class="m-row" data-tool-id="1">')).toBe(true);
  });
  it('gỡ lắng nghe đổi cỡ màn hình khi trang đã bị thay', () => {
    const listeners = [];
    const mq = { matches: true, addEventListener: (t, f) => listeners.push(f), removeEventListener: vi.fn() };
    const el = document.createElement('div');
    document.body.append(el);
    const fn = vi.fn();
    onCompactChange(el, fn, { matchMedia: () => mq });
    listeners[0]();
    expect(fn).toHaveBeenCalledWith(true);
    el.remove();
    listeners[0]();
    expect(fn).toHaveBeenCalledOnce();
    expect(mq.removeEventListener).toHaveBeenCalled();
  });
});

describe('danh sách dụng cụ gọn', () => {
  it('nhóm theo đơn vị, ghi tình trạng và hạn', () => {
    const el = document.createElement('div');
    el.innerHTML = renderToolList([tool('1', 'U1', { ngay_tn_tiep: '2026-12-01' }), tool('2', 'U1'), tool('3', 'U2', { trang_thai: 'chua_tn', ngay_tn_tiep: '' })], DM, { today: '2026-12-20' });
    const groups = el.querySelectorAll('.m-group');
    expect(groups).toHaveLength(2);
    expect(groups[0].querySelector('h2').textContent).toBe('Đội Một2 dụng cụ');
    const rows = el.querySelectorAll('[data-tool-id]');
    expect(rows[0].textContent).toContain('Găng cách điện · 26,5 kV');
    expect(rows[0].querySelector('.m-side b').textContent).toBe('Quá 19 ngày');
    expect(rows[1].querySelector('.m-side b').textContent).toBe('Còn 21 ngày');
    expect(rows[2].querySelector('.m-side').textContent).toBe('Chưa TNChưa có ngày');
  });
  it('không nhóm thì ghi đơn vị trong dòng; rỗng thì báo', () => {
    const el = document.createElement('div');
    el.innerHTML = renderToolList([tool('1', 'U2')], DM, { group: false, today: '2026-12-20' });
    expect(el.querySelector('.m-group')).toBeNull();
    expect(el.textContent).toContain('Đội Hai');
    expect(renderToolList([], DM)).toContain('Không có dụng cụ phù hợp.');
  });
});

describe('trang Thêm', () => {
  it('chỉ admin thấy Quản trị; có đăng xuất, công ty, phiên bản', () => {
    expect(moreItems({ perms: ['admin'] }).map((i) => i.title)).toContain('Quản trị');
    expect(moreItems({ perms: [] }).map((i) => i.title)).not.toContain('Quản trị');
    const html = themMarkup({ ho_ten: 'Người Thử', email: 'a@example.com', roles: ['ADMIN'], perms: [] }, 2026);
    expect(html).toContain('data-signout');
    expect(html).toContain('© 2026 Công ty Truyền tải điện 3');
    expect(html).toContain('Phiên bản');
    expect(html).toContain('#/ban-hanh');
  });
});

describe('Tổng quan trên điện thoại', () => {
  it('gập từng biểu đồ, tiêu đề lên dòng tóm tắt', () => {
    const el = document.createElement('div');
    el.innerHTML = '<div class="viz-grid"><section class="viz-card"><h2>Biểu đồ A</h2><p>x</p></section><section class="viz-card"><h2>Biểu đồ B</h2></section></div>';
    foldFigures(el);
    const folds = el.querySelectorAll('details.viz-fold');
    expect(folds).toHaveLength(2);
    expect(folds[0].open).toBe(false);
    expect(folds[0].querySelector('summary').textContent).toBe('Biểu đồ A');
    expect(folds[0].querySelector('.viz-card p').textContent).toBe('x');
  });
});

describe('Quản trị trên điện thoại', async () => {
  const { renderUsersTable } = await import('../src/pages/quantri.js');
  it('mỗi người dùng một dòng gọn, chạm để sửa', () => {
    const el = document.createElement('div');
    el.innerHTML = renderUsersTable([{ email: 'a@example.com', ho_ten: 'Người A', roles: ['NTN'], active: true }, { email: 'b@example.com', ho_ten: 'Người B', roles: [], active: false }], {}, {}, true);
    const rows = el.querySelectorAll('button.u-row[data-action="edit-user"]');
    expect(rows).toHaveLength(2);
    expect(rows[1].dataset.index).toBe('1');
    expect(rows[0].textContent).toContain('Sửa người dùng Người A');
    expect(rows[1].textContent).toContain('Đã khóa');
    expect(el.querySelector('table')).toBeNull();
  });
});

describe('Ban hành trên điện thoại', async () => {
  const { mobileList } = await import('../src/pages/banhanh.js');
  it('mỗi biên bản một dòng, mở bằng liên kết', () => {
    const el = document.createElement('div');
    el.innerHTML = mobileList({ visible: 50, danhMuc: DM }, [
      { id: 'BB1', loai_bb: 'BBTN_GUB', don_vi_ql: 'U1', ngay_tn: '2026-12-20', trang_thai: 'nhap', so_dc: 3 },
      { id: 'BB2', loai_bb: 'BBTN_GUB', don_vi_ql: 'U2', ngay_tn: '2026-12-01', trang_thai: 'ban_hanh', so_bb: '12/BB', so_dc: 2, khong_dat: 1 }
    ]);
    const rows = el.querySelectorAll('a.m-row');
    expect(rows[0].getAttribute('href')).toBe('#/ban-hanh/BB1');
    expect(rows[0].textContent).toContain('Nháp');
    expect(rows[1].querySelector('strong').textContent).toBe('12/BB');
    expect(rows[1].textContent).toContain('2 dụng cụ, 1 không đạt');
    expect(rows[1].querySelector('.m-dot').className).toContain('st-dot-bad');
    expect(mobileList({ visible: 50, danhMuc: DM }, [])).toContain('Không có biên bản phù hợp.');
  });
});

describe('Lập biên bản mới: tìm đơn vị quản lý', async () => {
  const { filterUnits, unitOptions } = await import('../src/pages/banhanh.js');
  const units = [{ ma: 'ĐZLH', ten: 'Đội QLVH ĐZ Lâm Hà', truc_thuoc: 'TTĐ Lâm Đồng' }, { ma: 'ĐZKN', ten: 'Đội QLVH ĐZ Krông Nô', truc_thuoc: 'TTĐ Lâm Đồng' }, { ma: 'TBA1', ten: 'Tổ TBA 220kV Nha Trang', truc_thuoc: 'TTĐ Khánh Hòa' }];
  it('tìm không dấu theo tên, mã, khối', () => {
    expect(filterUnits(units, 'lam ha').map((u) => u.ma)).toEqual(['ĐZLH']);
    expect(filterUnits(units, 'khanh hoa').map((u) => u.ma)).toEqual(['TBA1']);
    expect(filterUnits(units, 'dz')).toHaveLength(2);
    expect(filterUnits(units, '')).toHaveLength(3);
  });
  it('một đơn vị khớp thì chọn sẵn; giữ lựa chọn còn khớp; báo khi không khớp', () => {
    const el = document.createElement('select');
    el.innerHTML = unitOptions(units, 'krong');
    expect(el.value).toBe('ĐZKN');
    el.innerHTML = unitOptions(units, 'đz', 'ĐZLH');
    expect(el.value).toBe('ĐZLH');
    expect(el.options).toHaveLength(3);
    el.innerHTML = unitOptions(units, 'xyz');
    expect(el.options[0].textContent).toBe('Không có đơn vị khớp');
  });
});
