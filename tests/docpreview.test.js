// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openDocPreview } from '../src/components/docpreview.js';
import { draftAsBb } from '../src/pages/banhanh.js';

const flush = () => new Promise((r) => setTimeout(r, 0));
const $ = (s) => document.querySelector(s);
beforeEach(() => { document.body.innerHTML = ''; });

describe('xem trước biên bản', () => {
  it('hiện trang, cho phóng to và tải đúng bản đang xem', async () => {
    const download = vi.fn(async () => {});
    const draw = vi.fn(async (pdf, box) => { box.innerHTML = '<canvas></canvas><canvas></canvas>'; return 2; });
    const p = openDocPreview({ title: 'Xem trước', note: 'chưa lưu', make: async () => ({ pdf: new Uint8Array([1]), download }), draw });
    expect($('[data-dp-status]').textContent).toContain('Đang tạo bản xem trước');
    expect($('[data-dp-docx]').disabled).toBe(true);
    await p;
    expect($('#dp-title').textContent).toBe('Xem trước (2 trang)');
    expect($('[data-dp-status]').hidden).toBe(true);
    $('[data-dp-zoom]').click();
    expect($('[data-dp-pages]').classList.contains('dp-zoom')).toBe(true);
    $('[data-dp-docx]').click();
    await flush();
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('lỗi thì hiện lý do; đóng giữa chừng thì bỏ kết quả về muộn', async () => {
    await openDocPreview({ title: 'X', make: async () => { throw new Error('Chưa có mẫu.'); } });
    expect($('[data-dp-status]').getAttribute('role')).toBe('alert');
    expect($('[data-dp-status]').textContent).toBe('Chưa có mẫu.');
    let done;
    const draw = vi.fn();
    const p = openDocPreview({ title: 'X', make: () => new Promise((r) => { done = r; }), draw });
    $('[data-dp-close]').click();
    done({ pdf: new Uint8Array() });
    await p;
    expect(draw).not.toHaveBeenCalled();
  });

  it('lấy dữ liệu đang nhập, kể cả dụng cụ mới thêm chưa lưu', () => {
    const bb = { bienBan: { id: 'B1', loai_bb: 'BBKD_SAO', ket_luan: 'cũ' }, items: [], donVi: { ten: 'Đội A' } };
    const draft = { ngay_tn: '2026-12-28', ket_luan: ' mới ', items: [{ dung_cu_id: 'D1', ma_hieu: 'S-1', dien_ap_thoi_gian: '10/3', ket_qua: 'dat' }] };
    const out = draftAsBb(bb, draft, [{ id: 'D1', ma_hieu: 'S-1', nam_sx: '2020', kieu: 'K' }]);
    expect(out.bienBan).toMatchObject({ id: 'B1', loai_bb: 'BBKD_SAO', ket_luan: 'mới', ngay_tn: '2026-12-28' });
    expect(out.items[0]).toMatchObject({ ma_hieu: 'S-1', nam_sx: '2020', kieu: 'K', dien_ap_thoi_gian: '10/3', ket_qua: 'dat' });
    expect(out.donVi.ten).toBe('Đội A');
    expect(bb.bienBan.ket_luan).toBe('cũ');
  });
});
