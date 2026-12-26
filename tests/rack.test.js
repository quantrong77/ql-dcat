import { describe, expect, it } from 'vitest';
import { currentPeriod, rackData, rackMarkup, splitUnit } from '../src/report/rack.js';

const DOTS = [
  { id: 'D1', ten: 'Đợt 1/2026', tu_ngay: '2026-05-01', den_ngay: '2026-06-30' },
  { id: 'D2', ten: 'Đợt 2/2026', tu_ngay: '2026-12-01', den_ngay: '2027-01-31' }
];
const UNITS = [
  { ma: 'ĐZLH', ten: 'Đội QLVH ĐZ Lâm Hà', truc_thuoc: 'TTĐLĐ' },
  { ma: 'TBADL', ten: 'Tổ QLVH TBA 500kV Di Linh', truc_thuoc: 'TTĐLĐ' },
  { ma: 'TTLĐHT', ten: 'Tổ TTLĐ Hàm Tân', truc_thuoc: 'TTĐLĐ' },
  { ma: 'MOI', ten: 'Tổ TTLĐ Bảo Lộc', truc_thuoc: 'TTĐLĐ' },
  { ma: 'ĐZPR', ten: 'Đội QLVH ĐZ Phan Rang', truc_thuoc: 'TTĐKH' }
];
const tool = (u, trang_thai = 'dang_dung') => ({ don_vi_ql: u, trang_thai });
const short = (u) => u.ten.replace(/^(Tổ|Đội)\s+(QLVH\s+)?/i, '');

describe('rack', () => {
  it('picks the running round, else the last started one, else the year', () => {
    expect(currentPeriod(DOTS, '2026-12-26')).toMatchObject({ ten: 'Đợt 2/2026', dangDien: true });
    expect(currentPeriod(DOTS, '2026-08-01')).toMatchObject({ ten: 'Đợt 1/2026', dangDien: false });
    expect(currentPeriod([], '2026-08-01')).toMatchObject({ ten: 'Năm 2026', tu: '2026-01-01', den: '2026-12-31', dot: false });
  });

  it('splits unit names into kind and place', () => {
    expect(splitUnit('ĐZ Lâm Hà')).toEqual({ kind: 'ĐZ', place: 'Lâm Hà' });
    expect(splitUnit('TBA 500kV Di Linh')).toEqual({ kind: 'TBA 500', place: 'Di Linh' });
    expect(splitUnit('TTLĐ Hàm Tân')).toEqual({ kind: 'TTLĐ', place: 'Hàm Tân' });
    expect(splitUnit('Sửa chữa, thí nghiệm điện Lâm Đồng')).toEqual({ kind: 'SCTNĐ', place: 'Lâm Đồng' });
    expect(splitUnit('Kho chung')).toEqual({ kind: '', place: 'Kho chung' });
  });

  it('marks each unit by its reports in the round and flags overdue tools', () => {
    const period = currentPeriod(DOTS, '2026-12-26');
    const rack = rackData({
      units: UNITS, period, shortName: short,
      tools: [tool('ĐZLH'), tool('ĐZLH'), tool('ĐZLH', 'da_huy'), tool('TBADL'), tool('TTLĐHT'), tool('ĐZPR')],
      bienBan: [
        { don_vi_ql: 'ĐZLH', trang_thai: 'ban_hanh', ngay_tn: '2026-12-05' },
        { don_vi_ql: 'ĐZLH', trang_thai: 'nhap', ngay_tn: '2026-12-20' },
        { don_vi_ql: 'TBADL', trang_thai: 'ban_hanh', ngay_tn: '2026-12-10' },
        { don_vi_ql: 'TTLĐHT', trang_thai: 'ban_hanh', ngay_tn: '2026-06-10' },
        { don_vi_ql: 'TTLĐHT', trang_thai: 'nhap', ngay_tn: '2026-06-10' }
      ],
      dueRows: [{ don_vi_ql: 'TTLĐHT', muc: 'qua_han' }, { don_vi_ql: 'ĐZPR', muc: 'gap' }]
    });
    expect(rack.groups.map((g) => [g.name, g.units.length, g.done])).toEqual([['Truyền tải điện Lâm Đồng', 3, 1], ['Truyền tải điện Khánh Hòa', 1, 0]]);
    const [lh, dl, ht] = rack.groups[0].units;
    expect(lh).toMatchObject({ state: 'draft', n: 2, kind: 'ĐZ', place: 'Lâm Hà', bbDone: 1, bbDraft: 1 });
    expect(dl).toMatchObject({ state: 'done', kind: 'TBA 500' });
    expect(ht).toMatchObject({ state: 'none', late: 1 });
    expect(rack.total).toEqual({ done: 1, draft: 1, none: 2, late: 1, units: 4 });

    const html = rackMarkup(rack);
    expect(html).toContain('Tiến độ Đợt 2/2026 theo đơn vị');
    expect(html).toContain('01/12/2026 – 31/01/2027');
    expect(html).toContain('href="#/thiet-bi/%C4%90ZLH"');
    expect(html).toContain('1/3 đã ban hành');
    expect(html).toContain('Tổ TTLĐ Hàm Tân: 1 dụng cụ, chưa có biên bản, 1 dụng cụ quá hạn thí nghiệm');
    expect(html).toContain('Xem bảng số liệu');
  });

  it('explains an empty rack', () => {
    const html = rackMarkup(rackData({ units: UNITS, period: currentPeriod([], '2026-03-01') }));
    expect(html).toContain('Tiến độ thí nghiệm năm 2026 theo đơn vị');
    expect(html).toContain('Chưa có đơn vị nào');
  });
});
