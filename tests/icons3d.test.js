// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ensureIconDefs, NAV_KEYS, navIcon, STATUS_KEYS, statusChip, statusIcon } from '../src/components/icons3d.js';
import { renderNav } from '../src/components/nav.js';
import { toolState } from '../src/components/cabinet.js';
import { renderToolRows } from '../src/pages/thietbi.js';

describe('icon 3D', () => {
  it('có icon cho mọi mục menu và mọi tình trạng', () => {
    NAV_KEYS.forEach((k) => expect(navIcon(k)).toContain('viewBox="0 0 48 48"'));
    STATUS_KEYS.forEach((k) => expect(statusIcon(k)).toContain(`url(#s-${k})`));
    expect(navIcon('khong-co')).toBe('');
    expect(statusIcon('khong-co')).toBe('');
  });
  it('gắn bộ gradient vào trang đúng một lần', () => {
    ensureIconDefs(document); ensureIconDefs(document);
    expect(document.querySelectorAll('#i3d-defs')).toHaveLength(1);
    expect(document.querySelector('#s-over')).not.toBeNull();
  });
  it('menu có icon cạnh chữ', () => {
    const el = document.createElement('div');
    el.innerHTML = renderNav('thietbi', { perms: ['admin'] });
    const links = el.querySelectorAll('.nav a');
    expect(links).toHaveLength(8);
    links.forEach((a) => expect(a.querySelector('svg.nav-ico')).not.toBeNull());
    expect(el.querySelector('[aria-current="page"]').textContent).toBe('Thiết bị');
  });
  it('nhãn tình trạng mang lớp màu theo khóa', () => {
    expect(statusChip('over', 'Quá hạn thí nghiệm')).toContain('st-chip st-over');
  });
});

describe('màu tình trạng thống nhất', () => {
  const today = '2026-12-26';
  it('xét theo thứ tự: hủy, hư hỏng, không đạt, chưa TN, quá hạn, sắp đến hạn, còn hạn', () => {
    expect(toolState({ trang_thai: 'khong_dat', ngay_tn_tiep: '2026-01-01' }, today).key).toBe('bad');
    expect(toolState({ trang_thai: 'hu_hong' }, today).key).toBe('broken');
    expect(toolState({ trang_thai: 'dang_dung', ngay_tn_tiep: '2026-12-02' }, today)).toMatchObject({ key: 'over', label: 'Quá hạn thí nghiệm' });
    expect(toolState({ trang_thai: 'dang_dung', ngay_tn_tiep: '2027-01-25' }, today).key).toBe('soon');
    expect(toolState({ trang_thai: 'dang_dung', ngay_tn_tiep: '2027-01-26' }, today)).toMatchObject({ key: 'ok', label: 'Đang sử dụng' });
  });
  it('bảng thiết bị hiện nhãn tình trạng có icon', () => {
    const html = renderToolRows([{ id: '1', ma_hieu: 'G-1', loai: 'GANG', trang_thai: 'dang_dung', ngay_tn_tiep: '2000-01-01' }], {});
    expect(html).toContain('st-chip st-over');
    expect(html).toContain('quá');
  });
});
