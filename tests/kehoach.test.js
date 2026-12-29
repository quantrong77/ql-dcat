// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { countBands, dangKyRows, daysText, filterDue, findTool, groupByUnit, nextDotName, pickableTools, render, totals } from '../src/pages/kehoach.js';

const dm = {
  donViQl: [{ ma: 'U1', ten: 'Đội A' }, { ma: 'U2', ten: 'Đội B' }],
  loaiDc: [{ ma: 'GANG', ten: 'Găng cách điện', chu_ky_thang: 6 }, { ma: 'SAO', ten: 'Sào cách điện', chu_ky_thang: 12 }]
};
const rows = [
  { id: 'D', don_vi_ql: 'U2', ma_hieu: 'G-09', loai: 'GANG', ngay_tn_tiep: '', con_ngay: null, muc: 'chua_co' },
  { id: 'A', don_vi_ql: 'U1', ma_hieu: 'G-01', loai: 'GANG', ngay_tn_gan_nhat: '2026-06-04', ngay_tn_tiep: '2026-12-04', chu_ky_thang: 6, con_ngay: -21, muc: 'qua_han' },
  { id: 'G', don_vi_ql: 'U2', ma_hieu: 'G-12', loai: 'GANG', ngay_tn_tiep: '2027-01-10', con_ngay: 16, muc: 'gap' },
  { id: 'C', don_vi_ql: 'U1', ma_hieu: 'S-01', loai: 'SAO', ngay_tn_tiep: '2027-06-04', con_ngay: 161, muc: 'con' }
];
const due = { today: '2026-12-25', canh_bao_ngay: 30, rows };
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('plan helpers', () => {
  it('describes days left', () => {
    expect([daysText(-3), daysText(0), daysText(5), daysText(null)]).toEqual(['Quá 3 ngày', 'Đến hạn hôm nay', 'Còn 5 ngày', 'Chưa có ngày']);
  });
  it('filters by band, unit, type, date and accent-free text', () => {
    expect(filterDue(rows, { muc: 'gap' }).map((r) => r.id)).toEqual(['G']);
    expect(filterDue(rows, { donVi: 'U1', loai: 'SAO' }).map((r) => r.id)).toEqual(['C']);
    expect(filterDue(rows, { den_ngay: '2027-01-31' }).map((r) => r.id)).toEqual(['D', 'A', 'G']);
    expect(filterDue(rows, { tu_ngay: '2027-01-01', den_ngay: '2027-01-31' }).map((r) => r.id)).toEqual(['G']);
    expect(filterDue(rows, { q: 'sao cach' }, dm).map((r) => r.id)).toEqual(['C']);
    expect(filterDue(rows, { q: 'doi b' }, dm).map((r) => r.id)).toEqual(['D', 'G']);
    expect(countBands(rows)).toEqual({ qua_han: 1, gap: 1, con: 1, chua_co: 1 });
  });
  it('groups by unit with the earliest due first', () => {
    const g = groupByUnit(rows.filter((r) => r.ngay_tn_tiep));
    expect(g.map((x) => [x.don_vi_ql, x.som_nhat, x.con_ngay])).toEqual([['U1', '2026-12-04', -21], ['U2', '2027-01-10', 16]]);
    expect(groupByUnit(rows).map((x) => [x.don_vi_ql, x.undated])).toEqual([['U1', 0], ['U2', 1]]);
    expect(groupByUnit([rows[0], rows[3]]).map((x) => x.don_vi_ql)).toEqual(['U2', 'U1']);
  });
  it('prefills quantities from suggestions until the unit registers', () => {
    const dk = { goiY: { 'U1|GANG': 3 }, dangKy: [] };
    expect(dangKyRows(dk, 'U1', dm.loaiDc).map((r) => [r.loai, r.goi_y, r.so_luong])).toEqual([['GANG', 3, 3], ['SAO', 0, 0]]);
    dk.dangKy = [{ don_vi_ql: 'U1', loai: 'SAO', so_luong: 2, bo_sung: 1, huy: 0, ghi_chu: 'x' }];
    expect(dangKyRows(dk, 'U1', dm.loaiDc).map((r) => [r.loai, r.so_luong, r.bo_sung])).toEqual([['GANG', 0, 0], ['SAO', 2, 1]]);
  });
  it('types with listed tools count the list, others keep the suggestion until the unit registers', () => {
    const dk = { goiY: { 'U1|GANG': 3, 'U1|SAO': 5 }, dangKy: [{ don_vi_ql: 'U1', loai: 'GANG', so_luong: 1 }], dangKyDc: [{ don_vi_ql: 'U1', loai: 'GANG', ma_hieu: 'G-1' }, { don_vi_ql: 'U2', loai: 'GANG', ma_hieu: 'G-1' }] };
    expect(dangKyRows(dk, 'U1', dm.loaiDc).map((r) => [r.loai, r.so_luong, r.theo_ds])).toEqual([['GANG', 1, 1], ['SAO', 5, 0]]);
  });
  it('lists pickable tools of the unit and matches codes case-insensitively', () => {
    const tools = [{ don_vi_ql: 'U1', ma_hieu: 'G-10', trang_thai: 'dang_dung' }, { don_vi_ql: 'U1', ma_hieu: 'G-2', trang_thai: 'chua_tn' }, { don_vi_ql: 'U1', ma_hieu: 'G-3', trang_thai: 'da_huy' }, { don_vi_ql: 'U1', ma_hieu: 'G-4' }, { don_vi_ql: 'U2', ma_hieu: 'G-5' }];
    const dk = { dangKyDc: [{ don_vi_ql: 'U1', ma_hieu: 'g-4' }] };
    expect(pickableTools(tools, dk, 'U1').map((t) => t.ma_hieu)).toEqual(['G-2', 'G-10']);
    expect(findTool(tools, 'U1', ' g-10 ')?.ma_hieu).toBe('G-10');
    expect(findTool(tools, 'U1', 'G-3')).toBeNull();
    expect(findTool(tools, 'U1', 'G-5')).toBeNull();
    expect(findTool(tools, 'U1', '')).toBeNull();
  });
  it('totals registrations per type', () => {
    expect(totals([{ don_vi_ql: 'U1', loai: 'GANG', so_luong: 2, bo_sung: 1, huy: 0 }, { don_vi_ql: 'U2', loai: 'GANG', so_luong: '3', bo_sung: 0, huy: 1 }]))
      .toEqual([{ loai: 'GANG', so_luong: 5, bo_sung: 1, huy: 1, don_vi: 2 }]);
  });
  it('names the next round in the year', () => {
    expect(nextDotName([{ tu_ngay: '2027-01-05' }, { tu_ngay: '2026-06-01' }], '2027-07-01')).toBe('Đợt 2.2027');
  });
});

describe('plan page', () => {
  let el;
  beforeEach(() => { el = document.createElement('div'); document.body.replaceChildren(el); });

  it('shows due tools grouped by unit and filters by band', async () => {
    const call = vi.fn(async (a) => (a === 'danhmuc.get' ? dm : due));
    render(el, {}, { user: { perms: ['read'] }, call });
    await flush(); await flush();
    expect(el.querySelectorAll('.kh-unit h3')[0].textContent).toBe('Đội A');
    expect(el.querySelectorAll('.kh-unit-meta')[1].textContent).toContain('1 chưa có ngày thí nghiệm');
    expect(el.textContent).toContain('Quá 21 ngày');
    el.querySelector('[data-muc="qua_han"]').click();
    expect([...el.querySelectorAll('.kh-row')].map((r) => r.querySelector('td').textContent)).toEqual(['G-01']);
    expect(el.querySelector('.kh-count').textContent).toBe('1 dụng cụ ở 1 đơn vị.');
  });

  it('creates a round and registers quantities for a unit', async () => {
    let dots = [];
    let dk = null;
    const call = vi.fn(async (a, p) => {
      if (a === 'danhmuc.get') return { ...dm, donViQl: [dm.donViQl[0]] };
      if (a === 'kehoach.due') return due;
      if (a === 'dot.list') return dots;
      if (a === 'dot.save') { dots = [{ ...p, id: 'DOT-1', so_don_vi_dk: 0 }]; return dots; }
      if (a === 'dangky.get') return (dk = { dot: dots[0], mo: true, dangKy: [], goiY: { 'U1|GANG': 2 } });
      if (a === 'dangky.save') return { ...dk, dangKy: p.rows.map((r) => ({ ...r, don_vi_ql: p.don_vi_ql, nguoi_dk: 'NTN', ngay_dk: '2026-12-25' })) };
      throw new Error(a);
    });
    render(el, {}, { user: { perms: ['read', 'dangky.write', 'bbtn.write'] }, call });
    await flush(); await flush();
    el.querySelector('[data-tab="dots"]').click();
    await flush(); await flush();
    expect(el.textContent).toContain('Chưa có đợt thí nghiệm.');
    el.querySelector('[data-act="dot-add"]').click();
    const f = el.querySelector('[data-form="dot"]');
    const set = (n, v) => { const i = f.querySelector(`[name="${n}"]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
    set('tu_ngay', '2027-01-05'); set('den_ngay', '2027-02-28'); set('han_dang_ky', '2026-12-31');
    expect(f.querySelector('[name="ten"]').value).toBe('Đợt 1.2027');
    f.requestSubmit();
    await flush(); await flush();
    expect(call).toHaveBeenCalledWith('dot.save', { id: '', ten: 'Đợt 1.2027', tu_ngay: '2027-01-05', den_ngay: '2027-02-28', han_dang_ky: '2026-12-31', trang_thai: 'mo' });
    expect(el.textContent).toContain('Đã lưu Đợt 1.2027.');
    el.querySelector('[data-act="dk-open"]').click();
    await flush(); await flush();
    const form = el.querySelector('[data-form="dangky"][data-unit="U1"]');
    expect(form.querySelector('tr[data-loai="GANG"] [name="so_luong"]').value).toBe('2');
    form.querySelector('tr[data-loai="SAO"] [name="huy"]').value = '1';
    form.requestSubmit();
    await flush(); await flush();
    const saved = call.mock.calls.find(([a]) => a === 'dangky.save')[1];
    expect(saved).toEqual({ dot_id: 'DOT-1', don_vi_ql: 'U1', rows: [
      { loai: 'GANG', so_luong: 2, bo_sung: 0, huy: 0, ghi_chu: '' },
      { loai: 'SAO', so_luong: 0, bo_sung: 0, huy: 1, ghi_chu: '' }
    ] });
    expect(el.textContent).toContain('Đã lưu đăng ký của Đội A.');
    expect(el.textContent).toContain('Đã đăng ký: NTN, 25/12/2026');
  });

  it('locks registration after the deadline', async () => {
    const dot = { id: 'D1', ten: 'Đợt 1.2027', tu_ngay: '2027-01-05', den_ngay: '2027-02-28', han_dang_ky: '2026-12-01', trang_thai: 'mo', so_don_vi_dk: 0 };
    const call = vi.fn(async (a) => ({ 'danhmuc.get': dm, 'kehoach.due': due, 'dot.list': [dot], 'dangky.get': { dot, mo: false, dangKy: [], goiY: {} } })[a]);
    render(el, {}, { user: { perms: ['read', 'dangky.write'] }, call });
    await flush(); await flush();
    el.querySelector('[data-tab="dots"]').click();
    await flush(); await flush();
    expect(el.querySelector('[data-act="dot-add"]')).toBeNull();
    el.querySelector('[data-act="dk-open"]').click();
    await flush(); await flush();
    expect(el.textContent).toContain('Đợt đã hết hạn hoặc đã khóa đăng ký.');
    expect(el.querySelector('[data-form="dangky"] button[type="submit"]')).toBeNull();
    expect(el.querySelector('[data-form="dangky"] input').disabled).toBe(true);
  });
});

describe('dashboard alert', async () => {
  const { alertMarkup } = await import('../src/pages/dashboard.js');
  it('lists overdue and nearly due tools', () => {
    const html = alertMarkup(due, dm);
    expect(html).toContain('1 dụng cụ quá hạn');
    expect(html).toContain('1 dụng cụ đến hạn trong 30 ngày');
    expect(html).toMatch(/<a href="#\/thiet-bi\/[^"]+\/[^"]*">G-01<\/a><span>Đội A · hạn 04\/12\/2026<\/span>/);
    expect(html).toContain('st-chip st-over');
    expect(html).toContain('Quá 21 ngày');
    expect(html).not.toContain('S-01');
  });
  it('says when nothing is due', () => {
    expect(alertMarkup({ ...due, rows: [rows[3]] }, dm)).toContain('Không có dụng cụ quá hạn');
  });
});

describe('reminder admin', async () => {
  const { bindReminders } = await import('../src/pages/nhachan.js');
  it('previews and sends today’s reminders', async () => {
    const el = document.createElement('div'); document.body.replaceChildren(el);
    const call = vi.fn(async (a, p) => {
      if (a === 'cauhinh.get') return { gia_tri: { canh_bao_ngay: '30', app_url: '' } };
      if (a === 'remind.run' && !p.send) return { today: '2026-12-25', quota: 100, list: [{ ten: 'Đội A', to: ['a@example.com'], subject: '[TN định kỳ DCAT] Đội A: 1 dụng cụ quá hạn' }] };
      if (a === 'remind.run') return { sent: 1 };
      throw new Error(a);
    });
    vi.stubGlobal('confirm', () => true);
    bindReminders(el, call);
    await flush();
    el.querySelector('[data-remind="preview"]').click();
    await flush(); await flush();
    expect(el.textContent).toContain('[TN định kỳ DCAT] Đội A: 1 dụng cụ quá hạn');
    el.querySelector('[data-remind="send"]').click();
    await flush(); await flush();
    expect(call).toHaveBeenCalledWith('remind.run', { send: true });
    expect(el.textContent).toContain('Đã gửi 1 email.');
  });
  it('turns reminder emails off', async () => {
    const el = document.createElement('div'); document.body.replaceChildren(el);
    let cfg = { canh_bao_ngay: '30', app_url: '', nhac_email: '' };
    const call = vi.fn(async (a, p) => {
      if (a === 'cauhinh.get') return { gia_tri: cfg };
      if (a === 'cauhinh.save') { cfg = { ...cfg, ...p.gia_tri }; return { gia_tri: cfg }; }
      if (a === 'remind.run') return { today: '2026-12-25', quota: 100, list: [{ ten: 'Đội A', to: ['a@example.com'], subject: 'x' }] };
      throw new Error(a);
    });
    bindReminders(el, call);
    await flush();
    const box = el.querySelector('[name=nhac_email]');
    expect(box.checked).toBe(true);
    box.checked = false;
    el.querySelector('[data-form="remind-cfg"]').requestSubmit();
    await flush(); await flush();
    expect(call.mock.calls.find(([a]) => a === 'cauhinh.save')[1].gia_tri.nhac_email).toBe('tat');
    expect(el.textContent).toContain('Email nhắc hạn đang tắt');
    expect(el.textContent).toContain('Đã lưu. Email nhắc hạn đã tắt.');
    el.querySelector('[data-remind="preview"]').click();
    await flush(); await flush();
    expect(el.querySelector('[data-remind="send"]')).toBeNull();
  });
});
