import { describe, expect, it, vi } from 'vitest';
import { bindTemplates, missingTags, renderTemplates } from '../src/pages/maubienban.js';

const list = {
  loai: { BBTN_GUB: 'BBTN găng, ủng, bút', BBKD_SAO: 'BBKĐ sào' },
  mau: [
    { id: 'T2', loai_bb: 'BBTN_GUB', ten: 'gub-moi.docx', active: true, ngay_nap: '2026-12-25' },
    { id: 'T1', loai_bb: 'BBTN_GUB', ten: 'gub-cu.docx', active: false, ngay_nap: '2026-12-20' }
  ]
};
const cauHinh = { nhan: { ky_truong: 'Đội trưởng ký' }, gia_tri: { ky_truong: 'B' } };
const bienBan = [{ id: 'BB1', ngay_tn: '2026-12-09', loai_bb: 'BBTN_GUB', don_vi_ql: 'TBADL', file_pdf: 'https://drive/x' }];

describe('missingTags', () => {
  it('lists required fields absent from a template', () => {
    expect(missingTags('BBTN_GUB', ['so_bb', 'don_vi_ten', 'ngay_tn', 'gang', 'ung', 'stt', 'ket_qua'])).toEqual(['but']);
    expect(missingTags('XX', [])).toEqual([]);
  });
});

describe('renderTemplates', () => {
  it('shows active and old templates, signers and the issued report link', () => {
    const html = renderTemplates({ list, cauHinh, bienBan, chon: 'BB1' });
    expect(html).toContain('gub-moi.docx');
    expect(html).toContain('Mẫu cũ (1)');
    expect(html).toContain('Chưa nạp');
    expect(html).toContain('name="ky_truong" value="B"');
    expect(html).toContain('href="https://drive/x"');
  });
  it('escapes file names', () => {
    const html = renderTemplates({ list: { loai: list.loai, mau: [{ ...list.mau[0], ten: '<b>x</b>.docx' }] }, cauHinh, bienBan: [] });
    expect(html).not.toContain('<b>x</b>');
  });
});

describe('bindTemplates', () => {
  it('loads data and saves signers', async () => {
    const call = vi.fn(async (action) => ({ 'template.list': list, 'cauhinh.get': cauHinh, 'bienban.list': bienBan, 'cauhinh.save': cauHinh })[action]);
    const el = document.createElement('div');
    bindTemplates(el, call);
    await vi.waitFor(() => expect(el.querySelector('[data-form="cauhinh"]')).not.toBeNull());
    el.querySelector('[name="ky_truong"]').value = 'C';
    el.querySelector('[data-form="cauhinh"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(call).toHaveBeenCalledWith('cauhinh.save', { gia_tri: { ky_truong: 'C' } }));
  });
});
