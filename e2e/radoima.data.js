// Dữ liệu giả cho màn hình rà đổi mã: R-CU-07 quá hạn, đã đổi thành R-MOI-07 (cùng số seri).
import { seededSim } from './helpers.js';

export function reviewSim() {
  const sim = seededSim();
  // Ngày theo giờ Việt Nam như trình duyệt kiểm thử, không phụ thuộc múi giờ của máy chạy.
  const day = (n) => new Date(Date.now() + 7 * 3600000 + n * 86400000).toISOString().slice(0, 10);
  const row = (id, ma, truoc, tiep, extra) => ({ id, don_vi_ql: 'ĐZLH', vi_tri: 'Kho thử', ma_hieu: ma, loai: 'THAM', cap_kv: 22, hieu: 'HIEU-THU', trang_thai: 'dang_dung', ngay_tn_gan_nhat: truoc, ngay_tn_tiep: tiep, ...extra });
  sim.insert('DungCu', [
    row('RA-CU', 'R-CU-07', day(-756), day(-26), { so_seri: '10/3', nam_sx: '11-2019' }),
    row('RA-MOI', 'R-MOI-07', day(-60), day(670), { so_seri: '10/3', nam_sx: '11-2019' }),
    row('RA-KHAC', 'R-MOI-08', day(-60), day(670), { nam_sx: '12-2020' }),
    // Từng nằm chung biên bản với mã cũ nên chắc chắn là dụng cụ khác.
    row('RA-CHUNG', 'R-CHUNG-07', day(-60), day(670)),
    row('RA-SERI', 'R-SERI-07', day(-60), day(670), { so_seri: 'KHAC-99' })
  ]);
  const bb = (id, so, ngay) => ({ id, so_bb: so, loai_bb: 'BBTN_THAM', don_vi_ql: 'ĐZLH', ngay_tn: ngay, trang_thai: 'ban_hanh' });
  sim.insert('BienBan', [bb('BB-RA-1', '1/BBTN', day(-756)), bb('BB-RA-2', '2/BBTN', day(-60))]);
  const kq = (id, b, dc) => ({ id, bien_ban_id: b, dung_cu_id: dc, dien_ap_thoi_gian: '10/3', ket_qua: 'dat' });
  sim.insert('KetQua', [kq('K1', 'BB-RA-1', 'RA-CU'), kq('K2', 'BB-RA-1', 'RA-CHUNG'), kq('K3', 'BB-RA-2', 'RA-MOI'), kq('K4', 'BB-RA-2', 'RA-KHAC'), kq('K5', 'BB-RA-2', 'RA-CHUNG'), kq('K6', 'BB-RA-2', 'RA-SERI')]);
  return sim;
}
