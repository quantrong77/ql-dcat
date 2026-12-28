import { describe, expect, it, vi } from 'vitest';
import { capGiayNotice, certCandidates, runCapGiay } from '../src/pages/capgiay.js';

const bb = (id, x = {}) => ({ id, so_bb: `${id}/BBTN-X`, loai_bb: 'BBKD_SAO', trang_thai: 'ban_hanh', ngay_tn: '2026-12-10', thieu_giay: 2, file_pdf: 'https://drive.example.com/x', ...x });
const loai = [{ ma: 'SAO_CD', chu_ky_thang: 12 }, { ma: 'GANG', chu_ky_thang: 6 }];

describe('cấp giấy chứng nhận hàng loạt', () => {
  it('chỉ lấy BBKĐ đã có số còn thiếu giấy; không chọn sẵn giấy hết hiệu lực hay thiếu PDF', () => {
    const r = certCandidates([bb('1'), bb('2', { so_bb: '' }), bb('3', { thieu_giay: 0 }), bb('4', { loai_bb: 'BBTN_GUB' }), bb('5', { trang_thai: 'nhap' }),
      bb('6', { ngay_tn: '2025-12-15' }), bb('7', { file_pdf: '', ngay_tn: '2026-12-01' })], loai, '2026-12-28');
    expect(r.map((x) => [x.id, x.chon])).toEqual([['1', true], ['7', false], ['6', false]]);
    expect(r[2].ly_do).toBe('Giấy cấp ra đã hết hiệu lực (15/12/2026)');
    expect(r[1].ly_do).toMatch(/Chưa có PDF/);
  });
  it('dừng sau 3 lỗi liền nhau và báo lỗi', async () => {
    const call = vi.fn(async (a) => { if (a === 'template.get') return { base64: '' }; throw new Error('Mất kết nối'); });
    const r = await runCapGiay(['1', '2', '3', '4', '5'].map((i) => bb(i)), { call, progress: () => {}, stopped: () => false });
    expect(call).toHaveBeenCalledTimes(4);
    expect(r).toMatchObject({ done: 0, total: 10, stopped: true });
    expect(capGiayNotice(r)).toContain('Đã dừng. Đã cấp 0/10 giấy chứng nhận. Lỗi 3: 1/BBTN-X: Mất kết nối');
  });
});
