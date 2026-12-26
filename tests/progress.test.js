import { describe, expect, it } from 'vitest';
import { addMonths, periodProgress, progressPeriods } from '../src/report/stats.js';
import { progressMarkup } from '../src/pages/dashboard.js';

const r = (id, ngay, kq = 'dat') => ({ dung_cu_id: id, ngay, ket_qua: kq, bien_ban_id: `${id}-${ngay}` });
const cycles = { GANG: 6, SAO: 12, THAM: 24, GHE: 36 };
const tools = [
  { id: 'g1', loai: 'GANG' }, { id: 'g2', loai: 'GANG' },
  { id: 's1', loai: 'SAO' }, { id: 't1', loai: 'THAM' }, { id: 'c1', loai: 'GHE' }
];

describe('addMonths', () => {
  it('cộng tháng, lùi ngày cuối tháng', () => {
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28');
    expect(addMonths('2025-08-15', 6)).toBe('2026-02-15');
    expect(addMonths('2024-03-01', 36)).toBe('2027-03-01');
  });
});

describe('periodProgress theo chu kỳ', () => {
  const results = [
    r('g1', '2025-02-10'), r('g1', '2025-08-10'), r('g2', '2025-02-10'),
    r('s1', '2025-03-01'), r('t1', '2025-03-01'), r('c1', '2024-03-01'),
    r('g1', '2026-02-01'), r('g2', '2026-02-01', 'khong_dat')
  ];
  it('năm 2026: găng 2 phải TN; sào 1; thảm (24 tháng, hạn 03/2027) không; ghế (36 tháng, hạn 03/2027) không', () => {
    const p = periodProgress(tools, results, [], cycles, { tu: '2026-01-01', den: '2026-12-31' });
    const by = Object.fromEntries(p.rows.map((x) => [x.loai, x]));
    expect(by.GANG).toMatchObject({ phai: 2, da: 2, dat: 1, khong_dat: 1, con_lai: 0, luot: 2 });
    expect(by.SAO).toMatchObject({ phai: 1, da: 0, con_lai: 1 });
    expect(by.THAM).toBeUndefined();
    expect(by.GHE).toBeUndefined();
    expect(p.total).toMatchObject({ phai: 3, da: 2 });
  });
  it('năm 2025: găng g1 đếm một lần, 2 lượt; ghế không đến hạn', () => {
    const p = periodProgress(tools, results, [], cycles, { tu: '2025-01-01', den: '2025-12-31' });
    const by = Object.fromEntries(p.rows.map((x) => [x.loai, x]));
    expect(by.GANG).toMatchObject({ phai: 2, da: 2, luot: 3 });
    expect(by.GHE).toBeUndefined();
    expect(by.THAM).toMatchObject({ phai: 1, da: 1 });
  });
  it('đợt nửa năm: găng thí nghiệm 08/2025 không phải làm lại trong đợt 1/2026 nếu hạn sau đợt', () => {
    const p = periodProgress([tools[0]], [r('g1', '2025-08-10')], [], cycles, { tu: '2026-01-05', den: '2026-02-05' });
    expect(p.rows).toEqual([]);
    const p2 = periodProgress([tools[0]], [r('g1', '2025-08-10')], [], cycles, { tu: '2026-01-05', den: '2026-03-30' });
    expect(p2.total).toMatchObject({ phai: 1, con_lai: 1 });
  });
  it('dụng cụ hư hỏng trước kỳ không tính phải thí nghiệm', () => {
    const p = periodProgress([tools[2]], [r('s1', '2025-03-01')], [{ dung_cu_id: 's1', ngay: '2025-10-01' }], cycles, { tu: '2026-01-01', den: '2026-12-31' });
    expect(p.total.phai).toBe(0);
  });
});

describe('progressPeriods', () => {
  const dots = [
    { id: 'D1', ten: 'Đợt 1/2026', tu_ngay: '2026-01-05', den_ngay: '2026-03-31' },
    { id: 'D2', ten: 'Đợt 2/2026', tu_ngay: '2026-07-01', den_ngay: '2026-09-30' }
  ];
  it('đợt trước, năm sau; mặc định đợt đang diễn ra hoặc gần nhất', () => {
    const p = progressPeriods(dots, ['2025'], '2026-08-01');
    expect(p.list.map((x) => x.key)).toEqual(['dot:D2', 'dot:D1', 'nam:2026', 'nam:2025']);
    expect(p.def).toBe('dot:D2');
    expect(progressPeriods(dots, [], '2026-05-01').def).toBe('dot:D1');
    expect(progressPeriods([], ['2025'], '2027-02-01').def).toBe('nam:2027');
  });
  it('vẽ khung có ô chọn kỳ theo đợt và theo năm', () => {
    const periods = progressPeriods(dots, ['2025'], '2026-08-01');
    const prog = periodProgress(tools, [r('g1', '2026-07-10')], [], cycles, periods.list[0]);
    const html = progressMarkup(prog, periods, 'dot:D2', { loaiDc: [{ ma: 'GANG', ten: 'Găng cách điện', chu_ky_thang: 6 }] });
    expect(html).toContain('name="kyTn"');
    expect(html).toContain('<optgroup label="Theo đợt">');
    expect(html).toContain('Đợt 2/2026 (01/07/2026 – 30/09/2026)');
    expect(html).toContain('Găng cách điện (6 tháng)');
  });
});
