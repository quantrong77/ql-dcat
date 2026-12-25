// Dựng dữ liệu điền vào mẫu biên bản ({{...}}) từ bản ghi BienBan + KetQua + DungCu.
// Tên trường khớp với scripts/templatize_docx.py.

export const LA_MA = ['I', 'II', 'III', 'IV', 'V', 'VI'];

// Mẫu có nhiều mục: [khóa vòng lặp, các mã LoaiDC thuộc mục]
export const SECTIONS = {
  BBTN_GUB: [['gang', ['GANG']], ['ung', ['UNG']], ['but', ['BUT']]],
  BBTN_DAY: [['day', ['DAY_AT']], ['khoa', ['KHOA_CN']], ['hop', ['HOP_CR']]]
};

const BINH_THUONG = new Set(['', '-', 'bình thường', 'binh thuong', 'tốt', 'đạt']);

export function fmtVnDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

export function addMonths(iso, months) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m || !months) return '';
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1 + Number(months);
  const d = Number(m[3]);
  const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  const dt = new Date(Date.UTC(y, mo, Math.min(d, last)));
  return dt.toISOString().slice(0, 10);
}

function txt(v) {
  return v === null || v === undefined ? '' : String(v).trim();
}

// Giá trị chung của cả biên bản: chỉ điền khi mọi dụng cụ giống nhau, khác nhau thì để trống
// (chi tiết đã có ở bảng kết quả).
export function commonValue(values) {
  const set = new Set(values.map(txt));
  return set.size === 1 ? [...set][0] : '';
}

export function fmtCapKv(v) {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || !Number.isFinite(n)) return txt(v);
  return Number.isInteger(n) && n < 10 ? n.toFixed(1) : String(n);
}

export function tenMa(hieu, maHieu) {
  const h = txt(hieu);
  const m = txt(maHieu);
  if (!h || m.toLowerCase().startsWith(h.toLowerCase())) return m;
  return `${h} ${m}`;
}

function passLabel(ok, bilingual) {
  if (bilingual) return ok ? 'Đạt/Pass' : 'Không đạt/Fail';
  return ok ? 'Đạt' : 'Không đạt';
}

export function rowData(item, stt) {
  const ok = item.ket_qua === 'dat';
  return {
    stt: String(stt),
    ma_hieu: txt(item.ma_hieu),
    ten_ma: tenMa(item.hieu, item.ma_hieu),
    hieu: txt(item.hieu),
    kieu: txt(item.kieu),
    nam_sx: txt(item.nam_sx),
    so_seri: txt(item.so_seri),
    nuoc_sx: txt(item.nuoc_sx),
    cap_kv: fmtCapKv(item.cap_kv),
    kiem_tra_ngoai: txt(item.kiem_tra_ngoai),
    r_truoc: txt(item.r_truoc),
    r_sau: txt(item.r_sau),
    dien_ap: txt(item.dien_ap_thoi_gian),
    dong_ro: txt(item.dong_ro),
    ket_qua: item.ket_qua ? passLabel(ok, false) : ''
  };
}

/**
 * @param {object} p
 * @param {object} p.bienBan  bản ghi BienBan
 * @param {object[]} p.items  KetQua đã ghép thông tin DungCu (ma_hieu, loai, hieu, ...)
 * @param {object} [p.donVi]  DonViQL của biên bản
 * @param {object} [p.loaiMap] ma -> LoaiDC (để lấy chu kỳ)
 * @param {object} [p.cauHinh] khóa -> giá trị (ky_truong, ky_lanh_dao, ky_hieu_bb)
 */
export function buildBienBanData({ bienBan, items, donVi = {}, loaiMap = {}, cauHinh = {} }) {
  const bb = bienBan || {};
  const loaiBb = bb.loai_bb;
  const list = [...(items || [])]; // giữ thứ tự như biên bản
  const allPass = list.length > 0 && list.every((i) => i.ket_qua === 'dat');
  const visualOk = list.every((i) => BINH_THUONG.has(txt(i.kiem_tra_ngoai).toLowerCase()));
  const bilingual = loaiBb === 'BBTN_DAY';

  const nexts = list.map((i) => txt(i.ngay_tn_tiep)).filter(Boolean).sort();
  let ngaySau = nexts[0] || '';
  if (!ngaySau) {
    const chuKy = list.map((i) => Number(loaiMap[i.loai]?.chu_ky_thang) || 0).filter(Boolean);
    ngaySau = chuKy.length ? addMonths(bb.ngay_tn, Math.min(...chuKy)) : '';
  }

  const fails = list.filter((i) => i.ket_qua && i.ket_qua !== 'dat');
  const ghiChu = txt(bb.ghi_chu) || fails
    .map((i) => `${txt(i.ma_hieu)}: ${txt(i.nguyen_nhan) || txt(i.kiem_tra_ngoai) || 'không đạt'}`)
    .join('; ');
  const vat = loaiBb === 'BBKD_SAO' ? 'Các sào cách điện' : 'Các dụng cụ an toàn';
  const ketLuan = txt(bb.ket_luan) || (allPass
    ? `${vat} đạt yêu cầu kỹ thuật./.`
    : `Có ${fails.length}/${list.length} dụng cụ không đạt yêu cầu kỹ thuật, không được sử dụng./.`);

  const kyIso = txt(bb.ngay_ban_hanh);
  const km = /^(\d{4})-(\d{2})-(\d{2})/.exec(kyIso);
  const year = km ? km[1] : (txt(bb.ngay_tn).slice(0, 4) || String(new Date().getFullYear()));

  const data = {
    so_bb: txt(bb.so_bb) || `      /${cauHinh.ky_hieu_bb || 'BBTN-SCTNĐ3'}`,
    don_vi_ten: txt(donVi.ten) || txt(bb.don_vi_ql),
    ly_do: txt(bb.ly_do),
    ngay_tn: fmtVnDate(bb.ngay_tn),
    ngay_tn_sau: fmtVnDate(ngaySau),
    nhiet_do: txt(bb.nhiet_do),
    do_am: txt(bb.do_am),
    dg_1: passLabel(visualOk, bilingual),
    dg_2: passLabel(allPass, bilingual),
    dg_3: passLabel(allPass, bilingual),
    ghi_chu: ghiChu,
    ket_luan: ketLuan,
    ky_ngay: km ? String(Number(km[3])) : '     ',
    ky_thang: km ? String(Number(km[2])) : '     ',
    ky_nam: year,
    nguoi_tn: txt(bb.nguoi_lap),
    truong: txt(bb.truong) || txt(cauHinh.ky_truong),
    lanh_dao: txt(bb.lanh_dao) || txt(cauHinh.ky_lanh_dao),
    noi_nhan_1: txt(donVi.truc_thuoc),
    noi_nhan_2: txt(donVi.ten_viet_tat) || txt(donVi.ma),
    hang_sx: commonValue(list.map((i) => i.hieu)),
    kieu_loai: commonValue(list.map((i) => i.kieu)),
    nam_sx: commonValue(list.map((i) => i.nam_sx)),
    dien_ap_dm: commonValue(list.map((i) => i.cap_kv))
  };

  const sections = SECTIONS[loaiBb];
  if (sections) {
    let n = 0;
    for (const [key, loais] of sections) {
      const rows = list.filter((i) => loais.includes(i.loai)).map((i, k) => rowData(i, k + 1));
      data[key] = rows;
      data['sec_' + key] = rows.length ? [{ la_ma: LA_MA[n++] }] : [];
    }
    const known = new Set(sections.flatMap(([, l]) => l));
    data.khac = list.filter((i) => !known.has(i.loai)).map((i) => txt(i.ma_hieu));
  } else {
    data.rows = list.map((i, k) => rowData(i, k + 1));
  }
  return data;
}

/** Dữ liệu cho một Giấy chứng nhận kiểm định (một sào đạt). */
export function buildGiayCnData({ bienBan, item, donVi = {}, loaiMap = {}, cauHinh = {}, giay = {}, linkBb = '' }) {
  const bb = bienBan || {};
  const loai = loaiMap[item.loai] || {};
  const km = /^(\d{4})-(\d{2})-(\d{2})/.exec(txt(bb.ngay_ban_hanh));
  return {
    so_giay: txt(giay.so_giay) || '      ',
    loai_ten: txt(loai.ten) || txt(item.loai),
    kieu: txt(item.kieu),
    ma_hieu: txt(item.ma_hieu),
    hieu: txt(item.hieu),
    nam_sx: txt(item.nam_sx),
    cap_kv: txt(item.cap_kv),
    vi_tri: txt(item.vi_tri) || txt(donVi.ten),
    don_vi_ten: txt(donVi.ten),
    so_bb: txt(bb.so_bb),
    ngay_bb: fmtVnDate(bb.ngay_ban_hanh || bb.ngay_tn),
    hieu_luc_den: fmtVnDate(giay.hieu_luc_den || item.ngay_tn_tiep),
    link_bb: linkBb,
    nguoi_tn: txt(bb.nguoi_lap),
    lanh_dao: txt(bb.lanh_dao) || txt(cauHinh.ky_lanh_dao),
    noi_nhan_1: txt(donVi.truc_thuoc),
    noi_nhan_2: txt(donVi.ten_viet_tat) || txt(donVi.ma),
    ky_ngay: km ? String(Number(km[3])) : '     ',
    ky_thang: km ? String(Number(km[2])) : '     ',
    ky_nam: km ? km[1] : (txt(bb.ngay_tn).slice(0, 4) || String(new Date().getFullYear()))
  };
}
