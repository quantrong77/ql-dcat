import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { capFromCode, DEFAULT_MUC_THU, defaultDienAp, judgeLeak, ketLuanMismatch, ketLuanOptions, leakHint, mucFor, nextTestDate, rulesOf, toNum } from '../src/report/mucthu.js';
import { applyLeak, newItem } from '../src/pages/banhanh.js';

const require = createRequire(import.meta.url);
globalThis.SCHEMA = require('../backend/Schema.js').SCHEMA;
const { validateMucThu } = require('../backend/Catalog.js');

const RULES = [
  { loai: 'GANG', cap_kv: '1', dien_ap_thoi_gian: '5/3', dong_ro_max: '6' },
  { loai: 'GANG', cap_kv: '26.5', dien_ap_thoi_gian: '10/3', dong_ro_max: '9' },
  { loai: 'UNG', cap_kv: '', dien_ap_thoi_gian: '20/3', dong_ro_max: '' }
];

describe('mức thử', () => {
  it('mặc định: găng 1kV 5/3, găng 26,5kV 10/3, ủng và thảm 20/3', () => {
    expect(defaultDienAp(DEFAULT_MUC_THU, { loai: 'GANG', cap_kv: 1 })).toBe('5/3');
    expect(defaultDienAp(DEFAULT_MUC_THU, { loai: 'GANG', cap_kv: '26,5' })).toBe('10/3');
    expect(defaultDienAp(DEFAULT_MUC_THU, { loai: 'UNG', cap_kv: 26.5 })).toBe('20/3');
    expect(defaultDienAp(DEFAULT_MUC_THU, { loai: 'THAM', cap_kv: '' })).toBe('20/3');
    expect(defaultDienAp(DEFAULT_MUC_THU, { loai: 'BUT', cap_kv: 500 })).toBe('');
    expect(rulesOf({})).toBe(DEFAULT_MUC_THU);
    expect(rulesOf({ mucThu: RULES })).toBe(RULES);
  });
  it('ô cấp điện áp trống thì điền sẵn theo cấp ghi trên mã; có cấp điện áp thì ưu tiên cấp điện áp', () => {
    const da = (loai, ma_hieu, cap_kv = '') => newItem({ id: 'x', loai, ma_hieu, cap_kv }, DEFAULT_MUC_THU).dien_ap_thoi_gian;
    expect(['G1', 'G1-01', 'G1.0-THU-01', 'YOTSUGI G1.0-THU-01', 'g1,0-02'].map((m) => da('GANG', m))).toEqual(Array(5).fill('5/3'));
    expect(['G26.5-01', 'NOVAX G26.5-THU-06', 'G26,5-02'].map((m) => da('GANG', m))).toEqual(Array(3).fill('10/3'));
    expect(['U26.5-01', 'YOTSUGI U26.5-THU-01'].map((m) => da('UNG', m))).toEqual(['20/3', '20/3']);
    expect(da('GANG', 'G26.5-01', 1)).toBe('5/3');
    expect(da('GANG', 'G1-01', 22)).toBe(''); // cấp chưa có mức: không đoán sang cấp khác
    expect(da('GANG', 'G-01', 1)).toBe('5/3');
    expect(da('GANG', 'G12', 26.5)).toBe('10/3');
    expect(da('GANG', 'G-01')).toBe('');
    expect(capFromCode('BUT', 'SEW B220-01')).toBe('');
    expect(capFromCode('GANG', 'U26.5-01')).toBe('');
    expect(leakHint({ loai: 'GANG', ma_hieu: 'G1-01', cap_kv: '' }, RULES)).toBe('≤ 6 mA');
  });
  it('khớp đúng cấp kV trước, không có thì dòng để trống cấp kV', () => {
    expect(mucFor(RULES, 'GANG', '26.5').dong_ro_max).toBe('9');
    expect(mucFor(RULES, 'GANG', 22)).toBeNull();
    expect(mucFor(RULES, 'UNG', 26.5).dien_ap_thoi_gian).toBe('20/3');
    expect(toNum('6,2')).toBe(6.2);
    expect(Number.isNaN(toNum('abc'))).toBe(true);
  });
  it('dòng rò ≤ mức: Đạt; vượt mức: Không đạt kèm nguyên nhân; chưa có mức hoặc không phải số: không tự đánh giá', () => {
    const g = { loai: 'GANG', cap_kv: 26.5, kiem_tra_ngoai: 'Bình thường', nguyen_nhan: '' };
    expect(judgeLeak({ ...g, dong_ro: '8,9' }, RULES)).toMatchObject({ ket_qua: 'dat', nguyen_nhan: '' });
    expect(judgeLeak({ ...g, dong_ro: '9' }, RULES).ket_qua).toBe('dat');
    expect(judgeLeak({ ...g, dong_ro: '9.4' }, RULES)).toMatchObject({ ket_qua: 'khong_dat', nguyen_nhan: 'Dòng rò 9.4 mA vượt mức 9 mA' });
    expect(judgeLeak({ ...g, dong_ro: '12', nguyen_nhan: 'Rách ngón' }, RULES).nguyen_nhan).toBe('Rách ngón');
    expect(judgeLeak({ ...g, dong_ro: '' }, RULES)).toBeNull();
    expect(judgeLeak({ ...g, dong_ro: 'x' }, RULES)).toBeNull();
    expect(judgeLeak({ loai: 'UNG', cap_kv: 26.5, dong_ro: '5' }, RULES)).toBeNull();
    // Kiểm tra bên ngoài không bình thường: không tự chuyển sang Đạt.
    expect(judgeLeak({ ...g, kiem_tra_ngoai: 'Thủng', dong_ro: '2' }, RULES)).toBeNull();
    expect(leakHint({ loai: 'GANG', cap_kv: 1 }, RULES)).toBe('≤ 6 mA');
    expect(leakHint({ loai: 'UNG' }, RULES)).toBe('');
  });
  it('sửa lại dòng rò về mức đạt thì bỏ nguyên nhân tự ghi', () => {
    const it0 = { loai: 'GANG', cap_kv: 1, kiem_tra_ngoai: 'Bình thường', dong_ro: '7', ket_qua: '', nguyen_nhan: '' };
    expect(applyLeak(it0, RULES)).toBe(true);
    expect(it0).toMatchObject({ ket_qua: 'khong_dat', nguyen_nhan: 'Dòng rò 7 mA vượt mức 6 mA' });
    it0.dong_ro = '4';
    expect(applyLeak(it0, RULES)).toBe(true);
    expect(it0).toMatchObject({ ket_qua: 'dat', nguyen_nhan: '' });
    expect(applyLeak(it0, RULES)).toBe(false);
  });
  it('dụng cụ mới thêm vào biên bản có sẵn điện áp/thời gian', () => {
    expect(newItem({ id: 'D1', ma_hieu: 'G-1', loai: 'GANG', cap_kv: 1 }, RULES).dien_ap_thoi_gian).toBe('5/3');
    expect(newItem({ id: 'D2', ma_hieu: 'B-1', loai: 'BUT', cap_kv: 500 }, RULES).dien_ap_thoi_gian).toBe('');
  });
});

describe('ngày thí nghiệm lần sau và kết luận', () => {
  const loaiDc = [{ ma: 'GANG', ten: 'Găng', chu_ky_thang: 6 }, { ma: 'UNG', ten: 'Ủng', chu_ky_thang: 6 }, { ma: 'THAM', ten: 'Thảm', chu_ky_thang: 24 }];
  it('ngày thí nghiệm + chu kỳ; loại khác chu kỳ lấy chu kỳ ngắn nhất và báo', () => {
    expect(nextTestDate('2026-12-09', [{ loai: 'GANG' }, { loai: 'UNG' }], loaiDc)).toEqual({ date: '2027-06-09', months: 6, mixed: [] });
    const m = nextTestDate('2026-08-31', [{ loai: 'GANG' }, { loai: 'THAM' }], loaiDc);
    expect(m.date).toBe('2027-02-28');
    expect(m.mixed.map((x) => x.months)).toEqual([6, 24]);
    expect(nextTestDate('', [{ loai: 'GANG' }], loaiDc).date).toBe('');
    expect(nextTestDate('2026-12-09', [], loaiDc).date).toBe('');
  });
  it('kết luận soạn sẵn và cảnh báo kết luận ghi đạt khi có dụng cụ không đạt', () => {
    expect(ketLuanOptions('BBTN_GUB')[0][1]).toBe('Các dụng cụ an toàn đạt yêu cầu kỹ thuật./.');
    expect(ketLuanOptions('BBTN_GHE')[0][1]).toBe('Các ghế cách điện đạt yêu cầu kỹ thuật./.');
    const items = [{ ket_qua: 'dat' }, { ket_qua: 'khong_dat' }];
    expect(ketLuanOptions('BBTN_GUB', items)[1][1]).toBe('Có 1/2 dụng cụ không đạt yêu cầu kỹ thuật, không được sử dụng./.');
    expect(ketLuanMismatch('Các dụng cụ an toàn đạt yêu cầu kỹ thuật./.', items)).toBe(true);
    expect(ketLuanMismatch('Có 1/2 dụng cụ không đạt yêu cầu kỹ thuật', items)).toBe(false);
    expect(ketLuanMismatch('Các dụng cụ an toàn đạt yêu cầu kỹ thuật./.', [{ ket_qua: 'dat' }])).toBe(false);
    expect(ketLuanMismatch('', items)).toBe(false);
  });
});

describe('backend validateMucThu', () => {
  const loai = ['GANG', 'UNG', 'THAM'];
  it('chuẩn hóa số, bỏ dòng trống', () => {
    const [err, rows] = validateMucThu([{ loai: 'GANG', cap_kv: '26,5', dien_ap_thoi_gian: '10/3', dong_ro_max: '9,0' }, {}], loai);
    expect(err).toEqual([]);
    expect(rows).toEqual([{ loai: 'GANG', cap_kv: '26.5', dien_ap_thoi_gian: '10/3', dong_ro_max: '9', ghi_chu: '' }]);
  });
  it('báo lỗi loại sai, số sai, trùng loại và cấp', () => {
    const [err] = validateMucThu([
      { loai: 'XX', dien_ap_thoi_gian: '1/1' },
      { loai: 'GANG', cap_kv: 'abc' },
      { loai: 'UNG', dong_ro_max: '-1' },
      { loai: 'THAM', cap_kv: '' }, { loai: 'THAM', cap_kv: '' }
    ], loai);
    expect(err.join(' | ')).toMatch(/Dòng 1: chọn loại/);
    expect(err.join(' | ')).toMatch(/Dòng 2: cấp điện áp/);
    expect(err.join(' | ')).toMatch(/Dòng 3: dòng rò tối đa/);
    expect(err.join(' | ')).toMatch(/Dòng 5: trùng loại/);
    expect(validateMucThu('x', loai)[0]).toEqual(['Thiếu bảng mức thử.']);
  });
});
