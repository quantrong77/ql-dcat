// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addReason, entrySummary, missingReason, nextTodo, quickCols, quickFill, reasonChips } from '../src/pages/entry.js';

vi.mock('../src/docgen/index.js', async (importOriginal) => ({ ...(await importOriginal()), pickSaveTarget: vi.fn(async () => null) }));
const { render } = await import('../src/pages/banhanh.js');

describe('nhập kết quả trên điện thoại: hàm thuần', () => {
  it('tìm dụng cụ chưa nhập tiếp theo, vòng lại từ đầu', () => {
    const items = [{ ket_qua: '' }, { ket_qua: 'dat' }, { ket_qua: '' }];
    expect(nextTodo(items, -1)).toBe(0);
    expect(nextTodo(items, 0)).toBe(2);
    expect(nextTodo(items, 2)).toBe(0);
    expect(nextTodo([{ ket_qua: 'dat' }], 0)).toBe(-1);
  });
  it('tóm tắt số đo và gợi ý nguyên nhân theo cột', () => {
    const cols = ['kiem_tra_ngoai', 'r_truoc', 'r_sau', 'dong_ro'];
    expect(entrySummary({ r_truoc: '6,2', r_sau: '6,1', dong_ro: '1,8' }, cols)).toBe('R 6,2/6,1 MΩ · rò 1,8 mA');
    expect(entrySummary({ kiem_tra_ngoai: 'Bình thường' }, ['kiem_tra_ngoai'])).toBe('Bình thường');
    expect(reasonChips(['kiem_tra_ngoai'])).toEqual(['Hư hỏng bên ngoài']);
    expect(reasonChips(cols)).toContain('Dòng rò vượt mức');
    expect(quickCols(['kiem_tra_ngoai', 'r_truoc', 'dien_ap_thoi_gian'])).toEqual(['kiem_tra_ngoai', 'dien_ap_thoi_gian']);
  });
  it('thêm nguyên nhân không lặp', () => {
    expect(addReason('', 'A')).toBe('A');
    expect(addReason('A', 'B')).toBe('A; B');
    expect(addReason('A; B', 'A')).toBe('A; B');
  });
  it('điền nhanh chỉ vào ô trống của dụng cụ chưa nhập', () => {
    const items = [{ ket_qua: 'dat', dien_ap_thoi_gian: '' }, { ket_qua: '', dien_ap_thoi_gian: '10 kV' }, { ket_qua: '', dien_ap_thoi_gian: '' }];
    expect(quickFill(items, { dien_ap_thoi_gian: '9 kV / 1 phút' }, true)).toBe(2);
    expect(items.map((i) => i.dien_ap_thoi_gian)).toEqual(['', '10 kV', '9 kV / 1 phút']);
    expect(items.map((i) => i.ket_qua)).toEqual(['dat', 'dat', 'dat']);
  });
  it('phát hiện không đạt chưa có nguyên nhân', () => {
    expect(missingReason([{ ket_qua: 'dat' }, { ket_qua: 'khong_dat', nguyen_nhan: ' ' }])).toBe(1);
    expect(missingReason([{ ket_qua: 'khong_dat', nguyen_nhan: 'Rách' }])).toBe(-1);
  });
});

const flush = () => new Promise((r) => setTimeout(r, 0));
const loaiDc = [{ ma: 'GANG', ten: 'Găng cách điện', mau_bien_ban: 'BBTN_GUB', chu_ky_thang: 6 }];
const item = (id, ma, extra = {}) => ({ dung_cu_id: id, ma_hieu: ma, loai: 'GANG', kiem_tra_ngoai: 'Bình thường', r_truoc: '', r_sau: '', dien_ap_thoi_gian: '', dong_ro: '', ket_qua: '', nguyen_nhan: '', ...extra });
const bb = () => ({
  bienBan: { id: 'BB-9', loai_bb: 'BBTN_GUB', don_vi_ql: 'U1', ngay_tn: '2026-12-26', trang_thai: 'nhap', ly_do: 'Định kỳ' },
  items: [item('D1', 'G-1'), item('D2', 'G-2'), item('D3', 'G-3')],
  donVi: { ma: 'U1' }, loaiMap: {}, cauHinh: {}, deXuat: [], giayCn: []
});

describe('màn nhập thẻ trên điện thoại', () => {
  let el;
  let saved;
  const call = vi.fn(async (action, p) => {
    if (action === 'danhmuc.get') return { donViQl: [{ ma: 'U1', ten: 'Đội Một' }], loaiDc };
    if (action === 'bienban.list') return [];
    if (action === 'bienban.get') return bb();
    if (action === 'bienban.save') { saved = p; return { ...bb(), items: p.items.map((x, k) => ({ ...bb().items[k], ...x })) }; }
    throw new Error('unexpected ' + action);
  });
  beforeEach(() => {
    window.matchMedia = vi.fn((q) => ({ matches: q.includes('max-width'), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    el = document.createElement('div'); document.body.append(el); call.mockClear(); saved = null;
  });
  afterEach(() => { delete window.matchMedia; document.body.replaceChildren(); document.body.className = ''; });

  it('thẻ, Đạt tự chuyển, Không đạt bắt nguyên nhân, điền nhanh, hoàn tất', async () => {
    render(el, { id: 'BB-9' }, { user: { perms: ['read', 'bbtn.write'] }, call });
    await flush(); await flush();
    expect(document.body.classList.contains('entry-mode')).toBe(true);
    expect(el.querySelector('.bb-items')).toBeNull();
    expect(el.querySelector('[data-ent-done]').textContent).toBe('0/3');
    const active = () => el.querySelector('.ent-active');
    expect(active().dataset.card).toBe('0');
    expect(active().querySelector('input[name="r_truoc"]').getAttribute('inputmode')).toBe('decimal');
    // Đạt → sang dụng cụ 2
    active().querySelector('[data-act="kq"][data-v="dat"]').click();
    expect(active().dataset.card).toBe('1');
    expect(el.querySelector('[data-card="0"] .st-chip').textContent).toBe('Đạt');
    expect(el.querySelector('[data-ent-save]').textContent).toBe('Chưa lưu');
    // Không đạt → hiện nguyên nhân, nút Tiếp, chặn khi chưa ghi
    active().querySelector('[data-v="khong_dat"]').click();
    expect(active().classList.contains('ent-bad')).toBe(true);
    expect(active().querySelector('textarea[name="nguyen_nhan"]')).not.toBeNull();
    el.querySelector('[data-act="next"]').click();
    expect(el.textContent).toContain('Ghi nguyên nhân không đạt');
    active().querySelector('[data-act="reason"]').click();
    expect(active().querySelector('textarea').value).toBe('Dòng rò vượt mức');
    el.querySelector('[data-act="next"]').click();
    expect(active().dataset.card).toBe('2');
    // Lọc Không đạt
    el.querySelector('[data-act="filter"][data-v="fail"]').click();
    expect(el.querySelectorAll('.ent-card')).toHaveLength(2);
    el.querySelector('[data-act="filter"][data-v="all"]').click();
    // Điền nhanh + đánh dấu Đạt
    el.querySelector('[data-act="sheet"]').click();
    el.querySelector('.ent-sheet input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(el.querySelector('.ent-sheet')).toBeNull();
    el.querySelector('[data-act="sheet"]').click();
    expect(el.querySelector('.ent-sheet h2').textContent).toBe('Điền nhanh cho 1 dụng cụ chưa nhập');
    el.querySelector('[data-quick="dien_ap_thoi_gian"]').value = '9 kV / 1 phút';
    el.querySelector('[data-quick-pass]').checked = true;
    el.querySelector('[data-act="sheet-fill"]').click();
    expect(el.textContent).toContain('Đã điền nhanh cho 1 dụng cụ.');
    expect(el.querySelector('[data-ent-done]').textContent).toBe('3/3');
    const finish = el.querySelector('.ent-actions [data-act="issue-open"]');
    expect(finish.textContent).toContain('Hoàn tất, trình ký');
    el.querySelector('.ent-actions [data-act="save"]').click();
    await flush(); await flush();
    expect(saved.items.map((x) => x.ket_qua)).toEqual(['dat', 'khong_dat', 'dat']);
    expect(saved.items[1].nguyen_nhan).toBe('Dòng rò vượt mức');
    expect(saved.items[2].dien_ap_thoi_gian).toBe('9 kV / 1 phút');
    expect(el.textContent).toContain('Đã lưu nháp.');
  });

  it('màn rộng giữ bảng như cũ', async () => {
    window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    render(el, { id: 'BB-9' }, { user: { perms: ['read', 'bbtn.write'] }, call });
    await flush(); await flush();
    expect(el.querySelector('.bb-items')).not.toBeNull();
    expect(el.querySelector('[data-entry]')).toBeNull();
    expect(document.body.classList.contains('entry-mode')).toBe(false);
  });
});
