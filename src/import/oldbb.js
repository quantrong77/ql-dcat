// Đọc biên bản cũ (DOCX/PDF) trên trình duyệt: thông tin chung + bảng kết quả.
// Cùng quy tắc với scripts/parse_bienban_pdf.py (GĐ 4). Hàm thuần, có test; không gọi máy chủ.

import { byOldCode } from '../util/toolcode.js';
export const SECTION_LOAI = [['GĂNG', 'GANG'], ['ỦNG', 'UNG'], ['BÚT', 'BUT'], ['THẢM', 'THAM'], ['GHẾ', 'GHE'],
  ['SÀO THỬ', 'SAO_TD'], ['SÀO', 'SAO_CD'], ['DÂY', 'DAY_AT'], ['KHÓA CHỐNG NGÃ', 'KHOA_CN'], ['HỘP CHỐNG RƠI', 'HOP_CR']];
const ROMAN = new Set(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']);

/** Bỏ ký tự vùng riêng của font, gộp khoảng trắng. */
export const clean = (v) => String(v ?? '').replace(/[\ue000-\uf8ff]/g, '').replace(/\s+/g, ' ').trim();
/** Mã bị xuống dòng sau dấu gạch trong ô hẹp: "KIEU- A" là "KIEU-A"; "A - B" giữ nguyên. */
const WRAP = /(\S)-\s+/g;
export const normMa = (v) => clean(v).replace(/\s*-\s*/g, '-');
/** 'G1.0-X-04 (cũ G5-X-04)' → ['G1.0-X-04', 'G5-X-04']. */
export function splitOldCode(ma) {
  const m = /^(.*?)\s*\(\s*(?:mã\s*)?cũ\s*:?\s*([^)]+)\)?$/i.exec(ma);
  return m && m[1] ? [m[1], m[2].trim()] : [ma, ''];
}
const up = (s) => clean(s).toUpperCase();

export function loaiFromText(text) {
  const u = up(text);
  const hit = SECTION_LOAI.find(([k]) => u.includes(k));
  return hit ? hit[1] : null;
}

export function loaiFromCode(ma, titleLoai) {
  if (titleLoai === 'SAO_CD' || titleLoai === 'SAO_TD') return /^B\d/i.test(ma) ? 'SAO_TD' : 'SAO_CD';
  if (titleLoai) return titleLoai;
  const token = ma.split(' ').pop().toUpperCase();
  if (/^[SB]\d{3}-/.test(token)) return token[0] === 'B' ? 'SAO_TD' : 'SAO_CD';
  if (token.startsWith('BT')) return 'BUT';
  return { G: 'GANG', U: 'UNG', T: 'THAM' }[token[0]] || null;
}

const CODE_RE = /^(?:(\S+)\s+)?([A-ZĐ]+)\s*([\d.]*)\s*-\s*\S+?\s*-\s*(\d+)$/;
/** Khóa so mã bỏ phần mã đơn vị: hãng|ký hiệu|cấp|số thứ tự (G1 = G1.0, Đ = D). */
export function codeKey(ma) {
  const m = CODE_RE.exec(up(ma).replace(/Đ/g, 'D'));
  if (!m) return null;
  const cap = m[3].includes('.') ? m[3].replace(/0+$/, '').replace(/\.$/, '') : m[3];
  return { hang: m[1] || '', rest: `${m[2]}|${cap}|${Number(m[4])}`, cap };
}

export function toNumber(s) {
  const t = clean(s).replace(',', '.').replace(/\s*kV$/i, '');
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return clean(s);
}

export function resultCode(s) {
  const t = clean(s);
  if (!t) return ['', ''];
  const m = /không\s*đạt/i.exec(t);
  if (m) return ['khong_dat', t.slice(0, m.index).replace(/^[\s,.-]+|[\s,.-]+$/g, '')];
  return ['dat', ''];
}

/** dd/mm/yyyy → yyyy-mm-dd. */
export function parseVnDate(s) {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || '');
  if (!m) return '';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCMonth() !== mo - 1) return '';
  return t.toISOString().slice(0, 10);
}

/** Ngày đầu tên file: 2026.12.11 hoặc 20261211. */
export function fileDate(name) {
  const m = /^(?:\d+_)?(\d{4})\.?(\d{2})\.?(\d{2})/.exec(String(name || ''));
  return m ? parseVnDate(`${m[3]}/${m[2]}/${m[1]}`) : '';
}

export function columnMap(headerRows) {
  const cols = {};
  headerRows.forEach((row) => row.forEach((cell, i) => {
    const c = clean(cell).toLowerCase();
    if (!c) return;
    if (c.includes('mã hiệu')) cols.ma = i;
    else if (c.startsWith('hiệu')) cols.hieu = i;
    else if (c.startsWith('kiểu')) cols.kieu = i;
    else if (c.startsWith('năm')) cols.nam_sx = i;
    else if (c.startsWith('số seri')) cols.so_seri = i;
    else if (c.startsWith('cấp điện áp')) cols.cap_kv = i;
    else if (c.includes('bên ngoài')) cols.ngoai = i;
    else if (c.startsWith('trước')) cols.r_truoc = i;
    else if (c.startsWith('sau')) cols.r_sau = i;
    else if (c.startsWith('điện áp')) cols.dien_ap = i;
    else if (c.includes('dòng điện rò')) cols.dong_ro = i;
    else if (c.startsWith('kết quả') || c.startsWith('kết luận')) cols.kq = i;
  }));
  return cols;
}

/**
 * Đọc nội dung biên bản đã tách thành chữ: text (các đoạn, xuống dòng) và tables (mảng bảng → dòng → ô).
 * Trả { title, loai_bb, unitCode, unitName, so_bb, ngay_tn, lan_sau, nhiet_do, do_am, ly_do, nguoi_lap, rows }.
 */
export function parseBienBan({ text = '', tables = [] }, fileName = '') {
  const flat = text.replace(/\s+/g, ' ');
  let title = /BIÊN BẢN (?:THÍ NGHIỆM|THỬ NGHIỆM|KIỂM ĐỊNH)\s+([^()\n]+)/.exec(text)?.[1] || /BIÊN BẢN (?:THÍ NGHIỆM|THỬ NGHIỆM|KIỂM ĐỊNH)\s+([^()]+)/.exec(flat)?.[1] || '';
  title = clean(title);
  const isSao = title.toUpperCase().includes('SÀO');
  const titleLoai = isSao ? 'SAO_CD' : (/GĂNG|ỦNG|BÚT/.test(title.toUpperCase()) ? null : loaiFromText(title));
  const nn = /Nơi nhận:\s*-?\s*([^;\n]+);\s*-?\s*([^;\n]+);/.exec(text);
  const name = /(?:Project\)|Unit\)):\s*([^\n]+)/.exec(text);
  const so = /Số:\s*(\d+\s*\/\s*BB[\wĐ]+-[\wĐ-]+)/.exec(text);
  let ngay = parseVnDate(/Ngày (?:thí nghiệm|kiểm định) \(Date\):\s*([\d/]+)/.exec(flat)?.[1]);
  const lanSau = parseVnDate(/lần sau \(Date\):\s*([\d/]+)/.exec(flat)?.[1]);
  const temp = /\(Temp\.\)\s*=\s*(\d+?)(?:0\s*C|\s*°\s*C)/.exec(flat);
  const hum = /Humidity\)\s*=\s*(\d+)\s*%/.exec(flat);
  const lyDo = /((?:Thí nghiệm |Kiểm định )?[Đđ]ịnh kỳ[^.()]{0,40}?)(?:\.|\s+Ngày|\s+Điều kiện|\s*$)/.exec(flat);
  const nguoi = /(?:Người thí nghiệm|Kiểm định viên)\s*\n(?:\s*\n)*\s*([^\n]+?)\s*\n/.exec(text);

  const rows = [];
  let cols = {};
  let section = null;
  let last = 0;
  const warn = [];
  tables.forEach((t) => {
    const header = t.slice(0, 3).filter((r) => /Mã hiệu|Trước/.test(r.map(clean).join(' ')));
    if (header.length) cols = columnMap(header);
    if (!('ma' in cols)) return;
    t.forEach((r) => {
      const cells = r.map(clean);
      if (header.includes(r) || !cells.some(Boolean)) return;
      if (ROMAN.has(cells[0].replace(/\.$/, ''))) { last = 0; section = loaiFromText(cells.slice(1).join(' ')) || section; return; }
      const [ma, maTruoc] = splitOldCode(normMa(cells[cols.ma] || ''));
      const stt = Number(/^(\d+)\.?$/.exec(cells[0] || '0')?.[1] ?? NaN);
      if (!/\d/.test(ma) || Number.isNaN(stt)) return;
      const get = (k) => (k in cols && cols[k] < cells.length ? cells[cols[k]] : '');
      // Bảng mô tả trong mẫu cũng có cột số thứ tự: dòng không có kết quả và không có số đo thì không phải dụng cụ.
      if (!['kq', 'ngoai', 'r_truoc', 'r_sau', 'dien_ap', 'dong_ro'].some((k) => get(k))) return;
      if (stt > last + 1) warn.push(`Số thứ tự trong biên bản nhảy từ ${last} sang ${stt} (${ma}): xem có thiếu dụng cụ không.`);
      last = stt || last;
      let [kq, nguyenNhan] = resultCode(get('kq'));
      if (kq === 'khong_dat' && !nguyenNhan && !['', 'Bình thường'].includes(get('ngoai'))) nguyenNhan = get('ngoai');
      const ck = codeKey(ma);
      const loai = section && !isSao ? section : loaiFromCode(ma, titleLoai);
      if (!loai) warn.push(`Không xác định được loại của ${ma}.`);
      rows.push({
        ma_hieu: ma, ma_truoc: maTruoc, loai: loai || '',
        hieu: get('hieu').replace(WRAP, '$1-') || (ma.includes(' ') ? ma.split(' ')[0] : ''), kieu: get('kieu').replace(WRAP, '$1-'),
        nam_sx: get('nam_sx') ? toNumber(get('nam_sx')) : '', so_seri: get('so_seri').replace(/-\s+/g, '-'),
        cap_kv: get('cap_kv') ? toNumber(get('cap_kv')) : (ck && ck.cap ? toNumber(ck.cap) : ''),
        kiem_tra_ngoai: get('ngoai'), r_truoc: get('r_truoc'), r_sau: get('r_sau'), dien_ap_thoi_gian: get('dien_ap'),
        dong_ro: get('dong_ro') ? toNumber(get('dong_ro')) : '', ket_qua: kq, nguyen_nhan: nguyenNhan
      });
    });
  });
  const fd = fileDate(fileName);
  if (ngay && fd && ngay.slice(0, 4) !== fd.slice(0, 4)) {
    warn.push(`Ngày trong biên bản ${ngay} lệch năm với tên file, dùng ${fd}.`);
    ngay = fd;
  }
  if (!ngay && fd) { ngay = fd; warn.push('Không thấy ngày thí nghiệm trong biên bản, lấy theo tên file.'); }
  const loaiBb = isSao ? 'BBKD_SAO' : ({ THAM: 'BBTN_THAM', GHE: 'BBTN_GHE', DAY_AT: 'BBTN_DAY', KHOA_CN: 'BBTN_DAY', HOP_CR: 'BBTN_DAY' })[rows[0]?.loai || titleLoai] || 'BBTN_GUB';
  return {
    title, loai_bb: loaiBb,
    unitCode: nn ? clean(nn[2]).replace(/^-\s*/, '') : '', unitName: name ? clean(name[1]) : '',
    so_bb: so && !so[1].startsWith('0000') ? so[1].replace(/\s+/g, '') : '',
    ngay_tn: ngay, lan_sau: lanSau, nhiet_do: temp ? Number(temp[1]) : '', do_am: hum ? Number(hum[1]) : '',
    ly_do: lyDo ? clean(lyDo[1]).replace(/\.$/, '') : '', nguoi_lap: nguoi ? clean(nguoi[1]) : '',
    rows, warnings: warn
  };
}

/* ---------- Tách chữ từ DOCX (word/document.xml) ---------- */

function paraText(p) {
  let s = '';
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c.nodeType !== 1) continue;
      const tag = c.nodeName;
      if (tag === 'w:t') s += c.textContent;
      else if (tag === 'w:tab') s += ' ';
      else if (tag === 'w:br' || tag === 'w:cr') s += '\n';
      else if (tag !== 'w:pPr' && tag !== 'w:rPr' && tag !== 'w:del' && tag !== 'w:instrText') walk(c);
    }
  };
  walk(p);
  return s;
}

const kids = (n, tag) => [...n.childNodes].filter((c) => c.nodeType === 1 && c.nodeName === tag);

/** XML của document.xml → { text, tables }. parser: một DOMParser (trình duyệt hoặc jsdom). */
export function docxContent(xml, parser) {
  const doc = parser.parseFromString(xml, 'application/xml');
  const text = [...doc.getElementsByTagName('w:p')].map(paraText).join('\n');
  const tables = [...doc.getElementsByTagName('w:tbl')].map((tbl) => kids(tbl, 'w:tr').map((tr) => {
    const out = [];
    kids(tr, 'w:tc').forEach((tc) => {
      const pr = kids(tc, 'w:tcPr')[0];
      const span = Number(pr && kids(pr, 'w:gridSpan')[0]?.getAttribute('w:val')) || 1;
      out.push(kids(tc, 'w:p').map(paraText).join('\n'));
      for (let i = 1; i < span; i++) out.push('');
    });
    return out;
  }));
  return { text, tables };
}

/* ---------- Ghép đơn vị, dụng cụ ---------- */

const squash = (s) => up(s).replace(/[\s.,]/g, '');
/** Khóa so tên đơn vị, bỏ khác biệt giữa tên cũ và mới: Tổ/Đội đầu tên, "Sửa chữa", "thí nghiệm điện" = "TNĐ". */
export const unitKey = (s) => squash(s).replace(/^(TỔ|ĐỘI)/, '').replace(/SỬACHỮA/g, '').replace(/THÍNGHIỆMĐIỆN/g, 'TNĐ');

/** Mã đơn vị từ dòng "Nơi nhận" (mục 2) hoặc tên đơn vị (so theo unitKey, nhận cả tên cũ). Không nhận ra: ''. */
export function resolveUnit(parsed, units = []) {
  const code = parsed.unitCode;
  const byCode = units.find((u) => u.ma === code || u.ten_viet_tat === code);
  if (byCode) return byCode.ma;
  const n = unitKey(parsed.unitName);
  if (!n) return '';
  const hit = units.find((u) => unitKey(u.ten) === n || (u.ten_cu && unitKey(u.ten_cu) === n));
  return hit ? hit.ma : '';
}

/**
 * Ghép dòng biên bản với dụng cụ đã có trong đơn vị: đúng mã (không phân biệt hoa thường), mã cũ đã đổi, hoặc cùng khóa mã
 * (codeKey) và cùng loại nếu chỉ có một ứng viên. Trả các dòng kèm dung_cu_id ('' = tạo mới) và cách ghép.
 */
export function matchTools(rows, unit, tools = []) {
  const mine = tools.filter((t) => t.don_vi_ql === unit && t.trang_thai !== 'da_huy');
  const claimed = new Set();
  const codes = new Set(rows.map((r) => r.ma_hieu.toUpperCase()));
  return rows.map((r) => {
    let t = mine.find((x) => x.ma_hieu.toUpperCase() === r.ma_hieu.toUpperCase() && !claimed.has(x.id));
    let how = t ? 'ma' : '';
    if (!t) {
      // Biên bản còn ghi mã cũ của dụng cụ đã đổi mã.
      const old = byOldCode(mine, unit, r.ma_hieu, r.loai);
      if (old && !claimed.has(old.id) && !codes.has(old.ma_hieu.toUpperCase())) { t = old; how = 'ma_cu'; }
    }
    if (!t && r.ma_truoc) {
      // Biên bản ghi "mã mới (cũ mã cũ)" mà danh sách thiết bị còn mang mã cũ.
      const prev = mine.find((x) => x.ma_hieu.toUpperCase() === r.ma_truoc.toUpperCase() && !claimed.has(x.id)) || byOldCode(mine, unit, r.ma_truoc, r.loai);
      if (prev && !claimed.has(prev.id) && !codes.has(prev.ma_hieu.toUpperCase())) { t = prev; how = 'gan_giong'; }
    }
    if (!t) {
      const k = codeKey(r.ma_hieu);
      const cands = k ? mine.filter((x) => {
        const kx = codeKey(x.ma_hieu);
        return x.loai === r.loai && !claimed.has(x.id) && kx && kx.rest === k.rest && (!k.hang || !kx.hang || kx.hang === k.hang);
      }) : [];
      if (cands.length === 1) { t = cands[0]; how = 'gan_giong'; }
    }
    if (t) claimed.add(t.id);
    return { ...r, dung_cu_id: t ? t.id : '', ghep: t ? how : 'moi', ma_cu: t && how !== 'ma' ? t.ma_hieu : '' };
  });
}

/** Biên bản đã có cùng đơn vị, cùng loại, cùng ngày thí nghiệm (có thể nhiều: vd găng mới và găng định kỳ cùng ngày). */
export function existingCandidates(meta, list = []) {
  return list.filter((b) => b.don_vi_ql === meta.don_vi_ql && b.loai_bb === meta.loai_bb && b.ngay_tn === meta.ngay_tn);
}

/** Số văn bản đủ dạng 20/BBTN-…, bỏ khoảng trắng, chữ hoa; chưa có số thì ''. */
export const soVb = (v) => { const s = String(v ?? '').replace(/\s+/g, '').toUpperCase(); return /^\d+\/\S/.test(s) ? s : ''; };

/** Cùng một văn bản (giống cungSo ở máy chủ): D-Office đánh lại số mỗi năm nên phải cùng năm ban hành. */
export function sameNumber(a, b) {
  const so = soVb(a.so_bb);
  if (!so || so !== soVb(b.so_bb)) return false;
  if (a.ngay_ban_hanh && b.ngay_ban_hanh) return a.ngay_ban_hanh.slice(0, 4) === b.ngay_ban_hanh.slice(0, 4);
  return Math.abs(Date.parse(a.ngay_tn) - Date.parse(b.ngay_tn)) <= 120 * 86400000;
}

/**
 * Các số văn bản bị trùng: [{ so, giu, bo, khac }]. giu: biên bản có nhiều dụng cụ nhất; bo: bản nạp từ file chưa có dụng cụ
 * (xóa không mất dữ liệu); khac: bản còn lại, người dùng tự đối chiếu. Mỗi dòng bo có lech = true khi khác đơn vị, loại hoặc ngày.
 */
export function duplicateGroups(list = []) {
  const left = list.filter((b) => soVb(b.so_bb) && b.trang_thai === 'ban_hanh').sort((a, b) => (Number(b.so_dc) || 0) - (Number(a.so_dc) || 0));
  const out = [];
  while (left.length) {
    const giu = left.shift();
    const same = left.filter((b) => sameNumber(giu, b));
    if (!same.length) continue;
    same.forEach((b) => left.splice(left.indexOf(b), 1));
    const empty = (b) => /^nap_/.test(b.nguon || '') && !Number(b.so_dc) && Number(giu.so_dc) > 0;
    out.push({
      so: soVb(giu.so_bb), giu, khac: same.filter((b) => !empty(b)),
      bo: same.filter(empty).map((b) => ({ ...b, lech: ['don_vi_ql', 'loai_bb', 'ngay_tn'].some((k) => b[k] !== giu[k]) }))
    });
  }
  return out;
}

/**
 * Chọn biên bản đã có trùng với file đang nạp. Trùng số văn bản thì lấy ngay (ưu tiên cùng ngày, rồi nhiều dụng cụ hơn);
 * không thì tìm theo ngày, bỏ qua biên bản mang số khác. Nhiều ứng viên thì lấy biên bản có nhiều dụng cụ trùng nhất
 * (items: { id biên bản: [dung_cu_id] }); không trùng dụng cụ nào thì coi là biên bản mới.
 */
export function findExisting(meta, list = [], rows = [], items = {}) {
  const byNo = list.filter((b) => b.don_vi_ql === meta.don_vi_ql && b.loai_bb === meta.loai_bb && sameNumber(meta, b))
    .sort((a, b) => (b.ngay_tn === meta.ngay_tn) - (a.ngay_tn === meta.ngay_tn) || (Number(b.so_dc) || 0) - (Number(a.so_dc) || 0));
  if (byNo.length) return byNo[0];
  const cands = existingCandidates(meta, list).filter((b) => !soVb(meta.so_bb) || !soVb(b.so_bb));
  if (cands.length <= 1) return cands[0] || null;
  const ids = new Set(rows.map((r) => r.dung_cu_id).filter(Boolean));
  let best = null; let score = 0;
  cands.forEach((c) => {
    const n = (items[c.id] || []).filter((id) => ids.has(id)).length;
    if (n > score) { best = c; score = n; }
  });
  return best;
}

/** Ghép DOCX và PDF cùng tên (bỏ đuôi) thành một biên bản. */
export function pairFiles(files) {
  const map = new Map();
  files.forEach((f) => {
    const m = /^(.*)\.(docx|pdf)$/i.exec(f.name);
    if (!m) return;
    const key = clean(m[1]).toLowerCase();
    const e = map.get(key) || { key, name: m[1] };
    e[m[2].toLowerCase()] = f;
    map.set(key, e);
  });
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}
