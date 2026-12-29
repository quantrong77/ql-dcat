// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { inRange, parseDateInput } from '../src/components/dateinput.js';

describe('date range input', () => {
  it('reads the ways people type a Vietnamese date', () => {
    ['5/3/2026', '05/03/2026', '5-3-26', '05.03.2026', '05032026', '050326', '2026-03-05', ' 5 / 3 / 2026 ', '5/3', '0503'].forEach((t) => expect([t, parseDateInput(t, 2026)]).toEqual([t, '2026-03-05']));
    expect(parseDateInput('  ')).toBe('');
    expect(parseDateInput('29/02/2028')).toBe('2028-02-29');
  });
  it('rejects text that is not a real date', () => {
    ['31/02/2026', '29/2/2026', '13/13/2026', '0/1/2026', '5/3/0026', '5/3/202', '3/2026', 'abc', '5'].forEach((t) => expect([t, parseDateInput(t, 2026)]).toEqual([t, null]));
  });
  it('leaves rows without a date out of any range', () => {
    expect([inRange('', {}), inRange('', { den_ngay: '2026-01-01' }), inRange('2026-01-01T07:00:00', { den_ngay: '2026-01-01' })]).toEqual([true, false, true]);
  });
});
