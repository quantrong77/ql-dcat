import { describe, expect, it } from 'vitest';
import { parseNgayText, parseSoText } from '../src/docgen/signed.js';

describe('D-Office stamp text', () => {
  it('reads the number', () => {
    expect(parseSoText('Số: 1853/BBTN-SCTNĐ3')).toBe('1853/BBTN-SCTNĐ3');
    expect(parseSoText('Số:  2117 / BBTN-SCTNĐ3-CA')).toBe('2117/BBTN-SCTNĐ3-CA');
    expect(parseSoText('Số:      /BBTN-SCTNĐ3')).toBe('');
  });
  it('reads the date', () => {
    expect(parseNgayText('Khánh Hòa, ngày 14 tháng 12 năm 2026')).toBe('2026-12-14');
    expect(parseNgayText('ngày 5 tháng 1 năm 2027')).toBe('2027-01-05');
    expect(parseNgayText('14/12/2026')).toBe('2026-12-14');
    expect(parseNgayText('ngày tháng 12 năm 2026')).toBe('');
    expect(parseNgayText('ngày 40 tháng 13 năm 2026')).toBe('');
  });
});
