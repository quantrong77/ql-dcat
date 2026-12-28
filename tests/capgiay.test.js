import { describe, expect, it, vi } from 'vitest';
import { capGiayNotice, certCandidates, certReports, certStatus, runCapGiay } from '../src/pages/capgiay.js';
import { certRights, filterCerts, sameNumber } from '../src/pages/giaycn.js';

const bb = (id, x = {}) => ({ id, so_bb: `${id}/BBTN-X`, loai_bb: 'BBKD_SAO', trang_thai: 'ban_hanh', ngay_tn: '2026-12-10', thieu_giay: 2, file_pdf: 'https://drive.example.com/x', ...x });
const loai = [{ ma: 'SAO_CD', chu_ky_thang: 12 }, { ma: 'GANG', chu_ky_thang: 6 }];

describe('cấp giấy chứng nhận hàng loạt', () => {
  it('chỉ lấy BBKĐ đã có số còn thiếu giấy; lưu ý giấy hết hiệu lực hay thiếu PDF', () => {
    const r = certCandidates([bb('1'), bb('2', { so_bb: '' }), bb('3', { thieu_giay: 0 }), bb('4', { loai_bb: 'BBTN_GUB' }), bb('5', { trang_thai: 'nhap' }),
      bb('6', { ngay_tn: '2025-12-15' }), bb('7', { file_pdf: '', ngay_tn: '2026-12-01' })], loai, '2026-12-28');
    expect(r.map((x) => [x.id, Boolean(x.ly_do)])).toEqual([['1', false], ['7', true], ['6', true]]);
    expect(r[2].ly_do).toBe('Giấy cấp ra đã hết hiệu lực (15/12/2026)');
    expect(r[1].ly_do).toMatch(/Chưa có PDF/);
  });
  it('dừng sau 3 lỗi liền nhau và báo lỗi', async () => {
    const call = vi.fn(async (a) => { if (a === 'template.get') return { base64: '' }; throw new Error('Mất kết nối'); });
    const r = await runCapGiay(['1', '2', '3', '4', '5'].map((i) => bb(i)), { call, progress: () => {}, stopped: () => false });
    expect(call).toHaveBeenCalledTimes(4);
    expect(r).toMatchObject({ done: 0, total: 10, stopped: true });
    expect(capGiayNotice(r)).toContain('Đã dừng. Đã tạo 0/10 giấy chứng nhận. Lỗi 3: 1/BBTN-X: Mất kết nối');
  });
});

describe('trạng thái và quản lý giấy', () => {
  const g = (id, x = {}) => ({ id, bien_ban_id: '1', ma_hieu: `S220-0${id}`, so_giay: '', trang_thai: '', hieu_luc_den: '2027-01-01', ngay_ban_hanh: '2026-12-10', don_vi_ql: 'U1', file_pdf: 'https://drive.example.com/x', ...x });
  it('đang soạn, chờ số, đã cấp; giấy cũ chưa có số là chờ số', () => {
    const cases = [[{ so_giay: '5/GCN', trang_thai: 'soan' }, 'da_cap'], [{ so_giay: '', trang_thai: 'soan' }, 'soan'], [{ so_giay: '', trang_thai: 'cho_so' }, 'cho_so'], [{}, 'cho_so']];
    cases.forEach(([x, want]) => { expect(certStatus(x)).toBe(want); });
  });
  it('gom giấy theo BBKĐ đã có số', () => {
    const r = certReports([bb('1'), bb('2', { thieu_giay: 0 }), bb('3', { so_bb: '' })], [g('1', { trang_thai: 'soan' }), g('2', { so_giay: '9/X' })], loai, '2026-12-28');
    expect(r.map((x) => [x.id, x.giay.soan.length, x.giay.cho_so.length, x.giay.da_cap.length])).toEqual([['1', 1, 0, 1]]);
  });
  it('lọc, tìm trùng số cùng năm, quyền với giấy đã có số', () => {
    const list = [g('1', { trang_thai: 'soan' }), g('2', { so_giay: '7/GCN-X' }), g('3', { hieu_luc_den: '2026-01-01', file_pdf: 'ten file cu' })];
    const ids = (f) => filterCerts(list, f, '2026-12-28').map((x) => x.id);
    expect([ids({ tinh_trang: 'soan' }), ids({ tinh_trang: 'da_cap' }), ids({ tinh_trang: 'het_han' }), ids({ tinh_trang: 'thieu_file' }), ids({ q: '7/gcn' }), ids({ don_vi_ql: 'U2' })])
      .toEqual([['1'], ['2'], ['3'], ['3'], ['2'], []]);
    expect(sameNumber(list, list[0], '7 / gcn-x').map((x) => x.id)).toEqual(['2']);
    expect(sameNumber(list, g('9', { ngay_ban_hanh: '2025-12-01' }), '7/GCN-X')).toEqual([]);
    const kdv = { perms: ['cnkd.write'] };
    expect(certRights(list[0], kdv)).toEqual({ write: true, redo: true });
    expect(certRights(list[1], kdv)).toEqual({ write: true, redo: false });
    expect(certRights(list[1], { perms: ['cnkd.write', 'admin'] }).redo).toBe(true);
  });
});
