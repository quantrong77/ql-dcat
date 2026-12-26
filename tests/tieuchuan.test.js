// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fileSize, filterStandards, groupByLoai, pageMarkup, render } from '../src/pages/tieuchuan.js';
import { bindCycles, cycleMarkup } from '../src/pages/chuky.js';
import { parseRoute } from '../src/router.js';
import { renderNav } from '../src/components/nav.js';

const dm = { loaiDc: [{ ma: 'GANG', ten: 'Găng cách điện' }, { ma: 'SAO', ten: 'Sào cách điện' }] };
const list = [
  { id: 'TC-1', ten: 'Găng cách điện, yêu cầu kỹ thuật', so_hieu: 'TCVN 8084:2009', loai: ['GANG'], mime: 'application/pdf', file_ten: 'g.pdf', kich_thuoc: 2048, ngay_nap: '2026-12-01T03:00:00Z' },
  { id: 'TC-2', ten: 'Quy trình kiểm định sào', so_hieu: '', loai: ['SAO', 'GANG'], mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', file_ten: 's.docx', kich_thuoc: 3 * 1024 * 1024 }
];
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('tieuchuan helpers', () => {
  it('formats file sizes', () => {
    expect(fileSize(2048)).toBe('2 KB');
    expect(fileSize(3 * 1024 * 1024)).toBe('3,0 MB');
  });
  it('filters by type and accent-insensitive words', () => {
    expect(filterStandards(list, 'SAO').map((s) => s.id)).toEqual(['TC-2']);
    expect(filterStandards(list, '', 'gang 8084').map((s) => s.id)).toEqual(['TC-1']);
    expect(filterStandards(list, '', 'kiem dinh').map((s) => s.id)).toEqual(['TC-2']);
  });
  it('groups by type in catalog order; a standard can appear under several types', () => {
    expect(groupByLoai(list, dm.loaiDc).map((g) => [g.loai.ma, g.items.length])).toEqual([['GANG', 2], ['SAO', 1]]);
  });
  it('routes #/tieu-chuan and #/tieu-chuan/<LOAI>, menu shows it to everyone', () => {
    expect(parseRoute('#/tieu-chuan')).toEqual({ name: 'tieuchuan', params: {} });
    expect(parseRoute('#/tieu-chuan/GANG')).toEqual({ name: 'tieuchuan', params: { loai: 'GANG' } });
    expect(renderNav('dashboard', { perms: ['read'] })).toContain('#/tieu-chuan');
  });
});

describe('tieuchuan page', () => {
  it('shows admin tools only to admins and an empty-state hint', () => {
    const state = { list, dm, loai: '', q: '', notice: '', formOpen: false };
    expect(pageMarkup(state, true)).toContain('data-act="delete"');
    expect(pageMarkup(state, false)).not.toContain('data-act="delete"');
    expect(pageMarkup(state, false)).not.toContain('Nạp tiêu chuẩn</button>');
    expect(pageMarkup({ ...state, list: [] }, false)).toContain('Liên hệ Quản trị');
  });

  it('loads, filters by chip, and opens a PDF in a new tab', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const call = vi.fn(async (action) => ({
      'danhmuc.get': dm, 'tieuchuan.list': list,
      'tieuchuan.file': { id: 'TC-1', file_ten: 'g.pdf', mime: 'application/pdf', base64: btoa('%PDF') }
    })[action]);
    const win = { document: {}, location: {}, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(win);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    render(el, { loai: 'SAO' }, { user: { perms: ['read'] }, call });
    await tick(); await tick();
    expect(el.querySelector('[data-loai="SAO"]').getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelectorAll('.tc-item')).toHaveLength(1);
    el.querySelector('[data-loai=""]').click();
    expect(el.querySelectorAll('.tc-item')).toHaveLength(3);
    el.querySelector('[data-act="open"][data-id="TC-1"]').click();
    await tick(); await tick();
    expect(window.open).toHaveBeenCalled();
    expect(call).toHaveBeenCalledWith('tieuchuan.file', { id: 'TC-1' });
    expect(win.location.href).toBe('blob:x');
    el.remove();
  });
});

describe('chu ky page', () => {
  const loaiDc = [{ ma: 'GANG', ten: 'Găng', chu_ky_thang: 6, mau_bien_ban: 'BBTN_GUB', active: true, so_dc: 4 }];
  it('lists cycles with tool counts', () => {
    const html = cycleMarkup(loaiDc);
    expect(html).toContain('value="6"');
    expect(html).toContain('<td>4</td>');
    expect(html).toContain('name="ap_dung_lai" checked');
  });
  it('saves a changed cycle with ap_dung_lai and reports how many tools changed', async () => {
    const el = document.createElement('div');
    const call = vi.fn(async (action, p) => (action === 'danhmuc.all' ? { loaiDc } : { loaiDc: [{ ...loaiDc[0], chu_ky_thang: p.chu_ky_thang }], cap_nhat_han: 3 }));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    bindCycles(el, call);
    await tick();
    const input = el.querySelector('[name="chu_ky"]');
    input.value = '12';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const btn = el.querySelector('[data-ck-save]');
    expect(btn.disabled).toBe(false);
    btn.click();
    await tick();
    expect(call).toHaveBeenLastCalledWith('loaidc.save', { ma: 'GANG', ten: 'Găng', chu_ky_thang: 12, mau_bien_ban: 'BBTN_GUB', active: true, ap_dung_lai: true });
    expect(el.querySelector('[data-ck-notice]').textContent).toBe('Đã đổi chu kỳ Găng thành 12 tháng, tính lại hạn cho 3 dụng cụ.');
  });
});
