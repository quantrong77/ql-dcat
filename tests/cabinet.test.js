// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { cabinetGroups, cabinetMarkup, detailHero, docKind, toolState } from '../src/components/cabinet.js';
import { iconKind, toolIcon } from '../src/components/toolicons.js';

const today = '2026-12-26';
const dm = { loaiDc: [
  { ma: 'GANG', ten: 'Găng cách điện', chu_ky_thang: 6, mau_bien_ban: 'BBTN_GUB' },
  { ma: 'SAO_CD', ten: 'Sào cách điện', chu_ky_thang: 12, mau_bien_ban: 'BBKD_SAO' },
  { ma: 'KHOA_CN', ten: 'Khóa chống ngã', chu_ky_thang: 6, mau_bien_ban: 'BBTN_DAY' }
] };
const tool = (x) => ({ id: 'DC-1', ma_hieu: 'G-01', loai: 'GANG', cap_kv: '26.5', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-09-01', ngay_tn_tiep: '2027-03-01', ...x });

describe('toolState', () => {
  it.each([
    [{}, 'ok'], [{ ngay_tn_tiep: '2027-01-10' }, 'soon'], [{ ngay_tn_tiep: '2026-12-01' }, 'over'],
    [{ trang_thai: 'khong_dat' }, 'bad'], [{ trang_thai: 'hu_hong' }, 'broken'], [{ trang_thai: 'chua_tn', ngay_tn_tiep: '' }, 'new'], [{ trang_thai: 'da_huy' }, 'off']
  ])('%j → %s', (x, key) => expect(toolState(tool(x), today).key).toBe(key));
  it('counts days to the due date', () => expect(toolState(tool({ ngay_tn_tiep: '2026-12-20' }), today).days).toBe(-6));
});

describe('icons and documents', () => {
  it('picks the drawing from the type and glove voltage', () => {
    expect(iconKind(tool())).toBe('GANG');
    expect(iconKind(tool({ cap_kv: '1' }))).toBe('GANG_HT');
    expect(iconKind({ loai: 'SAO_CD' })).toBe('SAO');
    expect(iconKind({ loai: 'SAO_TD' })).toBe('SAO_TD');
    expect(iconKind({ loai: 'DAY_AT' })).toBe('DAY');
    expect(iconKind({ loai: 'KHOA_CN' })).toBe('KHOA');
    expect(iconKind({ loai: 'HOP_CR' })).toBe('HOP');
    expect(iconKind({ loai: 'LA' })).toBe('GANG');
  });
  it('gives each drawing its own gradient ids', () => {
    const a = toolIcon('GANG'); const b = toolIcon('GANG');
    const id = (s) => s.match(/id="([^"]+)"/)[1];
    expect(id(a)).not.toBe(id(b));
    expect(a).toContain(`url(#${id(a)})`);
  });
  it('labels BBKĐ for pole templates, BBTN otherwise, none before the first test', () => {
    expect(docKind(tool(), dm.loaiDc[0])).toBe('BBTN');
    expect(docKind(tool({ loai: 'SAO_CD' }), dm.loaiDc[1])).toBe('BBKĐ');
    expect(docKind(tool({ ngay_tn_gan_nhat: '' }), dm.loaiDc[0])).toBe('');
  });
});

describe('cabinetMarkup', () => {
  const tools = [tool(), tool({ id: 'DC-2', ma_hieu: 'S-01', loai: 'SAO_CD' }), tool({ id: 'DC-3', ma_hieu: '<b>x</b>', loai: 'KHOA_CN' })];
  it('mỗi loại một kệ theo thứ tự danh mục, sào vào khoang cao, đếm theo tình trạng', () => {
    const more = [...tools, tool({ id: 'DC-4', ma_hieu: 'G-10', ngay_tn_tiep: '2026-12-01' }), tool({ id: 'DC-5', ma_hieu: 'G-02', trang_thai: 'khong_dat' }), tool({ id: 'DC-6', ma_hieu: 'X-1', loai: 'LA' })];
    const g = cabinetGroups(more, dm.loaiDc, today);
    expect(g.tall.map((x) => [x.ten, x.items.map((i) => i.t.id)])).toEqual([['Sào cách điện', ['DC-2']]]);
    expect(g.shelves.map((s) => s.ten)).toEqual(['Găng cách điện', 'Khóa chống ngã', 'LA']);
    const gang = g.shelves[0];
    expect(gang.items.map((i) => i.t.ma_hieu)).toEqual(['G-01', 'G-02', 'G-10']);
    expect(gang.counts).toEqual({ ok: 1, bad: 1, over: 1 });
    const el = document.createElement('div');
    el.innerHTML = cabinetMarkup(more, dm, { unitName: 'A', today });
    const head = el.querySelector('.cab-shelf .cab-shelf-head');
    expect(head.querySelector('.cab-shelf-name').textContent).toBe('Găng cách điện');
    expect(head.querySelector('.cab-n').textContent).toBe('3 cái');
    expect(head.querySelector('.cab-cnts').getAttribute('aria-label')).toBe('1 còn hạn, 1 quá hạn, 1 không đạt');
    expect(el.querySelectorAll('.cab-shelf:not(.cab-tall-bay)')).toHaveLength(3);
  });
  it('renders clickable tools with status, code and report badge, escaping text', () => {
    const el = document.createElement('div');
    el.innerHTML = cabinetMarkup(tools, dm, { unitName: 'Đơn vị A', selected: 'DC-1', today });
    expect(el.querySelectorAll('button[data-tool-id]')).toHaveLength(3);
    expect(el.querySelector('[data-tool-id="DC-1"]').getAttribute('aria-current')).toBe('true');
    expect(el.querySelector('[data-tool-id="DC-2"] .cab-doc').textContent).toBe('BBKĐ');
    expect(el.querySelector('b')).toBeNull();
    expect(el.textContent).toContain('Tủ dụng cụ an toàn · Đơn vị A');
    expect(cabinetMarkup([], dm, { today })).toContain('Không có dụng cụ phù hợp');
  });
  it('shows due date, days left and cycle in the detail hero', () => {
    const html = detailHero(tool({ ngay_tn_tiep: '2027-01-10' }), dm.loaiDc[0], today);
    expect(html).toContain('10/01/2027');
    expect(html).toContain('Còn 15 ngày · chu kỳ 6 tháng');
    expect(detailHero(tool({ ngay_tn_tiep: '2026-12-01' }), dm.loaiDc[0], today)).toContain('Quá hạn 25 ngày');
  });
});
