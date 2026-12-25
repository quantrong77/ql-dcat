import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import seedJson from '../seed/don_vi.json';
const require = createRequire(import.meta.url);
const { SEED } = require('../backend/Seed.js');

describe('seed data', () => {
  it('backend/Seed.js is regenerated from seed/don_vi.json', () => {
    expect(SEED).toEqual(seedJson);
  });
  it('has 24 management units with unique abbreviations', () => {
    const abbr = SEED.don_vi_ql.map((d) => d.ten_viet_tat);
    expect(abbr).toHaveLength(24);
    expect(new Set(abbr).size).toBe(24);
  });
  it('applies the approved unit renames', () => {
    const names = SEED.don_vi_ql.map((d) => d.ten);
    expect(names.some((n) => n.startsWith('Tổ QLVH ĐZ'))).toBe(false);
    expect(names).toContain('Đội Sửa chữa, thí nghiệm điện Lâm Đồng');
    expect(names).toContain('Tổ QLVH TBA 500kV Đắk Nông');
  });
  it('uses the configured test cycles', () => {
    const cycle = Object.fromEntries(SEED.loai_dc.map((l) => [l.ma, l.chu_ky_thang]));
    expect(cycle).toMatchObject({ SAO_CD: 12, GANG: 6, UNG: 6, BUT: 6, DAY_AT: 6, THAM: 24, GHE: 36 });
  });
});
