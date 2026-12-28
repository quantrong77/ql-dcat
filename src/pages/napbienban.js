// Nạp biên bản cũ (DOCX/PDF): đọc trên trình duyệt, xem trước, rồi tạo biên bản hoặc gắn file vào biên bản đã có.
import { escapeHtml as esc } from '../util/html.js';
import { fmtDate } from './thietbi.js';
import { BB_TYPES } from './banhanh.js';
import { bytesToBase64 } from '../docgen/index.js';
import { docxContent, existingCandidates, duplicateGroups, findExisting, matchTools, pairFiles, parseBienBan, resolveUnit, sameNumber, soVb } from '../import/oldbb.js';

export const perm = 'bbtn.write';
const ACTION = { new: 'Nạp mới', replace: 'Thay thế biên bản đã có', add: 'Bổ sung dụng cụ vào biên bản đã có', attach: 'Chỉ gắn file vào biên bản đã có', skip: 'Bỏ qua' };
const KQ = { dat: 'Đạt', khong_dat: 'Không đạt', '': 'Chưa có' };
const GHEP = { ma: 'Đã có', ma_cu: 'Mã cũ, nay là', gan_giong: 'Ghép mã gần giống', moi: 'Dụng cụ mới' };
const has = (user, p) => (user.perms || []).includes(p);
const isUrl = (s) => String(s || '').startsWith('https://');

/** File nào cần gửi khi gắn vào biên bản đã có: DOCX nếu chưa có, PDF nếu chưa có link Drive. */
export function attachFiles(entry) {
  const ex = entry.existing || {};
  return { docx: Boolean(entry.docx && !ex.file_docx), pdf: Boolean(entry.pdf && !isUrl(ex.file_pdf)) };
}

/** Dòng trong file chưa có trong biên bản đã có (entry.known: mã dụng cụ của biên bản đó). */
export function missingRows(entry) {
  const known = new Set(entry.known || []);
  return (entry.rows || []).filter((r) => !r.dung_cu_id || !known.has(r.dung_cu_id));
}
/** Biên bản lập trong app đã đủ dữ liệu và đã khóa: chỉ bổ sung cho biên bản cũ nạp từ file. */
const canAdd = (entry) => Boolean(entry.existing && entry.existing.trang_thai !== 'nhap' && entry.existing.nguon !== 'app' && missingRows(entry).length);

const isApp = (entry) => entry.existing?.nguon === 'app';
const canReplace = (entry) => Boolean(entry.existing && entry.existing.trang_thai === 'ban_hanh');
/** Số dụng cụ của biên bản đã có mà file không có: thay thế sẽ bỏ chúng khỏi biên bản. File không có bảng thì giữ kết quả cũ. */
export function droppedCount(entry) {
  if (!(entry.rows || []).length) return 0;
  const inFile = new Set(entry.rows.map((r) => r.dung_cu_id).filter(Boolean));
  return (entry.known || []).filter((id) => !inFile.has(id)).length;
}
/** Dòng sẽ ghi: biên bản lập trong app giữ kết quả đã khóa. */
const rowsToSend = (entry) => (entry.action === 'add' ? missingRows(entry) : entry.action === 'replace' && isApp(entry) ? [] : entry.rows);

/** Lỗi chặn nạp một biên bản (rỗng = nạp được). */
export function entryErrors(entry, user) {
  if (entry.action === 'skip') return [];
  if (entry.action === 'attach') {
    const f = attachFiles(entry);
    return f.docx || f.pdf ? [] : ['Biên bản đã có đủ file.'];
  }
  const m = entry.meta;
  const e = [];
  const rows = rowsToSend(entry);
  if (entry.action === 'new' && (entry.sameNo || []).length) e.push(`Số ${soVb(m.so_bb)} đã có trong hệ thống, không nạp thành biên bản thứ hai.`);
  if (!m.don_vi_ql) e.push('Chọn đơn vị.');
  if (!m.loai_bb) e.push('Chọn loại biên bản.');
  else if (!has(user, m.loai_bb === 'BBKD_SAO' ? 'bbkd.write' : 'bbtn.write')) e.push('Chỉ kiểm định viên nạp biên bản kiểm định sào.');
  if (!m.ngay_tn) e.push('Nhập ngày thí nghiệm.');
  const noLoai = rows.filter((r) => !r.dung_cu_id && !r.loai).length;
  if (noLoai) e.push(`${noLoai} dụng cụ mới chưa có loại.`);
  return e;
}

/** Hướng xử lý mặc định. */
export function defaultAction(entry) {
  if (entry.existing) {
    // Trùng số, hoặc bản đã ký của biên bản lập trong app đang chờ số: thay thế. Có chỗ không khớp thì để người dùng quyết định.
    const signedApp = isApp(entry) && !soVb(entry.existing.so_bb) && soVb(entry.meta?.so_bb);
    if (canReplace(entry) && ((entry.sameNo || []).some((b) => b.id === entry.existing.id) || signedApp)) {
      const off = droppedCount(entry) || entry.existing.ngay_tn !== entry.meta.ngay_tn || (isApp(entry) && missingRows(entry).length);
      return off ? 'skip' : 'replace';
    }
    // Lần trước nạp chỉ có file, chưa có dụng cụ nào: bổ sung luôn.
    if (!Number(entry.existing.so_dc) && canAdd(entry)) return 'add';
    const f = attachFiles(entry);
    return f.docx || f.pdf ? 'attach' : 'skip';
  }
  // Chỉ có PDF (không có kết quả) mà đã có biên bản cùng ngày: người dùng chọn biên bản để gắn, không tự tạo trùng.
  if (!entry.rows.length && (entry.cands || []).length) return 'skip';
  if ((entry.sameNo || []).length) return 'skip';
  return entry.rows.length || entry.pdf ? 'new' : 'skip';
}

/** Gói dữ liệu gửi máy chủ (chưa có nội dung file). */
export function importPayload(entry) {
  if (entry.action === 'attach') return { mode: 'attach', id: entry.existing.id, meta: { so_bb: entry.meta.so_bb, ngay_ban_hanh: entry.meta.ngay_ban_hanh } };
  const old = entry.action === 'add' || entry.action === 'replace';
  return {
    ...(old ? { mode: entry.action, id: entry.existing.id } : { mode: 'new' }), meta: { ...entry.meta },
    items: rowsToSend(entry).map((r) => ({
      dung_cu_id: r.dung_cu_id, ma_hieu: r.ma_hieu, loai: r.loai, cap_kv: r.cap_kv, hieu: r.hieu, kieu: r.kieu, nam_sx: r.nam_sx, so_seri: r.so_seri,
      kiem_tra_ngoai: r.kiem_tra_ngoai, r_truoc: r.r_truoc, r_sau: r.r_sau, dien_ap_thoi_gian: r.dien_ap_thoi_gian, dong_ro: r.dong_ro,
      ket_qua: r.ket_qua, nguyen_nhan: r.nguyen_nhan
    }))
  };
}

const readBytes = async (file) => new Uint8Array(await file.arrayBuffer());

/** Đọc một cặp file (DOCX và/hoặc PDF) thành thông tin biên bản. readers: { docxText, pdfContent, signed } để test thay được. */
export async function readEntry(pair, readers) {
  const out = { key: pair.key, name: pair.name, docx: pair.docx || null, pdf: pair.pdf || null, warnings: [] };
  let parsed = null;
  if (pair.docx) {
    try { parsed = parseBienBan(await readers.docxText(await readBytes(pair.docx)), pair.docx.name); } catch (e) { out.warnings.push(`Không đọc được DOCX: ${e?.message || e}`); }
  }
  let signed = null;
  if (pair.pdf) {
    const bytes = await readBytes(pair.pdf);
    try { signed = await readers.signed(bytes.slice()); } catch { /* PDF không có ô ký D-Office */ }
    if (!parsed) {
      try {
        const content = await readers.pdfContent(bytes.slice());
        parsed = parseBienBan(content, pair.pdf.name);
        if (!content.text.trim()) out.warnings.push('PDF là bản chụp (scan), không có chữ để đọc. Dùng file DOCX, hoặc PDF tải từ D-Office.');
        else if (!parsed.rows.length) out.warnings.push('Không thấy bảng kết quả trong PDF: chỉ lưu file và thông tin chung.');
      } catch (e) { out.warnings.push(`Không đọc được PDF: ${e?.message || e}`); }
    }
  }
  parsed = parsed || parseBienBan({ text: '', tables: [] }, pair.name);
  out.parsed = parsed;
  out.warnings.push(...parsed.warnings);
  out.meta = {
    don_vi_ql: '', loai_bb: parsed.loai_bb, ngay_tn: parsed.ngay_tn, so_bb: signed?.so || parsed.so_bb,
    ngay_ban_hanh: signed?.ngay || '', nhiet_do: parsed.nhiet_do, do_am: parsed.do_am, ly_do: parsed.ly_do, nguoi_lap: parsed.nguoi_lap
  };
  return out;
}

/** Ghép đơn vị, dụng cụ, biên bản đã có (gọi lại khi người dùng đổi đơn vị/loại/ngày). */
export function linkEntry(entry, data, items = {}, keepAction = false) {
  if (!entry.meta.don_vi_ql) entry.meta.don_vi_ql = resolveUnit(entry.parsed, data.units);
  entry.rows = entry.meta.don_vi_ql ? matchTools(entry.parsed.rows, entry.meta.don_vi_ql, data.tools) : entry.parsed.rows.map((r) => ({ ...r, dung_cu_id: '', ghep: 'moi', ma_cu: '' }));
  entry.cands = entry.meta.don_vi_ql ? existingCandidates(entry.meta, data.list) : [];
  entry.sameNo = data.list.filter((b) => sameNumber(entry.meta, b));
  entry.existing = entry.meta.don_vi_ql ? findExisting(entry.meta, data.list, entry.rows, items) : null;
  entry.known = entry.existing ? items[entry.existing.id] || [] : [];
  if (!keepAction || (entry.action === 'attach' && !entry.existing) || (entry.action === 'replace' && !canReplace(entry)) || (entry.action === 'new' && entry.sameNo.length) || (entry.action === 'add' && !canAdd(entry))) entry.action = defaultAction(entry);
  return entry;
}

/* ---------- Giao diện ---------- */

/** Các số văn bản bị trùng trong hệ thống: Quản trị chọn và xóa bản nạp trùng chưa có dụng cụ. */
function dupMarkup(state, user) {
  const groups = duplicateGroups(state.list);
  if (!groups.length) return '';
  const n = groups.reduce((s, g) => s + g.bo.length + g.khac.length, 0);
  if (!has(user, 'admin')) return `<p class="nb-dup-note">Có ${n} biên bản trùng số văn bản. Quản trị dọn tại trang này.</p>`;
  const unit = (ma) => (state.dm.donViQl || []).find((u) => u.ma === ma)?.ten || ma;
  const link = (b) => (isUrl(b.file_pdf) ? ` <a href="${esc(b.file_pdf)}" target="_blank" rel="noopener">Mở PDF</a>` : '');
  const picked = state.dupPick;
  const rows = groups.flatMap((g) => [
    ...g.bo.map((b) => `<tr${b.lech ? ' class="nb-dup-off"' : ''}><td><label class="nb-dup-pick"><input type="checkbox" name="dup" value="${esc(b.id)}"${picked.has(b.id) ? ' checked' : ''}${state.busy ? ' disabled' : ''}> ${esc(g.so)}</label></td>
      <td>${esc(unit(b.don_vi_ql))}, ${fmtDate(b.ngay_tn)}${link(b)}${b.lech ? '<br><strong>Khác đơn vị, loại hoặc ngày thí nghiệm: có thể bị ghi nhầm số. Mở biên bản, nạp lại đúng PDF đã ký.</strong>' : ''}<br><a href="#/ban-hanh/${encodeURIComponent(b.id)}">Mở biên bản</a></td>
      <td>${esc(unit(g.giu.don_vi_ql))}, ${fmtDate(g.giu.ngay_tn)}, <strong>${Number(g.giu.so_dc)} dụng cụ</strong>${link(g.giu)}</td></tr>`),
    ...g.khac.map((b) => `<tr class="nb-dup-off"><td>${esc(g.so)}</td><td>${esc(unit(b.don_vi_ql))}, ${fmtDate(b.ngay_tn)}, ${Number(b.so_dc) || 0} dụng cụ<br><strong>Không tự xóa được, cần đối chiếu.</strong> <a href="#/ban-hanh/${encodeURIComponent(b.id)}">Mở biên bản</a></td>
      <td>${esc(unit(g.giu.don_vi_ql))}, ${fmtDate(g.giu.ngay_tn)}, <strong>${Number(g.giu.so_dc) || 0} dụng cụ</strong>${link(g.giu)}</td></tr>`)
  ]).join('');
  const dis = picked.size && !state.busy ? '' : ' disabled';
  return `<section class="nb-dup" aria-labelledby="nb-dup-h"><h2 id="nb-dup-h">${n} biên bản trùng số văn bản</h2>
    <p>Bản được chọn chưa có dụng cụ nào, cùng số đã có biên bản đầy đủ. Xóa không làm mất kết quả thí nghiệm; file PDF vẫn còn trên Drive và link được ghi vào nhật ký.</p>
    <details${state.dupOpen ? ' open' : ''} data-dup-list><summary>Xem danh sách</summary><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Số văn bản</th><th>Bản trùng</th><th>Bản giữ lại</th></tr></thead><tbody>${rows}</tbody></table></div></details>
    <div class="nb-dup-act">${state.dupAsk ? `<strong>Xóa ${picked.size} bản trùng?</strong>
      <button class="btn btn-primary" type="button" data-act="dup-yes"${dis}>Xóa ${picked.size} bản</button><button class="btn btn-secondary" type="button" data-act="dup-no"${state.busy ? ' disabled' : ''}>Không xóa</button>`
    : `<button class="btn btn-secondary" type="button" data-act="dup-ask"${dis}>Xóa ${picked.size} bản trùng đã chọn</button>`}</div></section>`;
}

/** Cảnh báo trùng số văn bản và những chỗ file không khớp biên bản đã có. */
function dupWarning(e, dm) {
  const ex = e.existing;
  if (e.status === 'xong') return '';
  const out = [];
  const same = e.sameNo || [];
  if (same.length) {
    const other = !ex || !same.some((b) => b.id === ex.id) ? same[0] : null;
    out.push(`<strong>Trùng số văn bản ${esc(soVb(e.meta.so_bb))}</strong>${same.length > 1 ? `, đang có ${same.length} bản` : ''}. ${other
      ? `Số này thuộc biên bản khác: ${esc((dm.donViQl || []).find((u) => u.ma === other.don_vi_ql)?.ten || other.don_vi_ql)}, ${esc(BB_TYPES[other.loai_bb] || other.loai_bb)}, ${fmtDate(other.ngay_tn)}. Kiểm tra lại đơn vị, loại và số.` : ''}`);
  }
  if (ex && (same.length || isApp(e)) && canReplace(e)) {
    const drop = droppedCount(e);
    if (ex.ngay_tn !== e.meta.ngay_tn) out.push('Ngày thí nghiệm trong file khác biên bản đã có. Kiểm tra trước khi chọn Thay thế.');
    if (isApp(e) && (drop || (e.rows.length && missingRows(e).length))) out.push('Dụng cụ trong file không khớp biên bản đã lập trong phần mềm. Kiểm tra có đúng biên bản không.');
    else if (drop) out.push(`${drop} dụng cụ của biên bản đã có không thấy trong file; chọn Thay thế sẽ bỏ chúng khỏi biên bản.`);
  }
  return out.length ? `<div class="nb-dup-warn" role="note">${out.map((x) => `<p>${x}</p>`).join('')}</div>` : '';
}

function entryMarkup(e, i, state, user) {
  const dm = state.dm;
  const n = { moi: 0, gan_giong: 0, ma_cu: 0, ma: 0 };
  e.rows.forEach((r) => { n[r.ghep]++; });
  const errs = entryErrors(e, user);
  const unitOpts = (dm.donViQl || []).map((u) => `<option value="${esc(u.ma)}"${e.meta.don_vi_ql === u.ma ? ' selected' : ''}>${esc(u.ten)}</option>`).join('');
  const st = e.status === 'xong' ? `<span class="nb-ok">${esc(e.message)}</span>` : e.status === 'loi' ? `<span class="nb-err">${esc(e.message)}</span>` : e.status === 'dang' ? 'Đang nạp…' : '';
  const files = [e.docx ? 'DOCX' : '', e.pdf ? 'PDF' : ''].filter(Boolean).join(' + ');
  const ex = e.existing;
  const lock = e.status === 'xong' || state.busy ? ' disabled' : '';
  return `<article class="nb-entry nb-${e.action}${errs.length ? ' nb-bad' : ''}" data-i="${i}">
    <header><strong>${esc(e.name)}</strong> <span class="muted">${files}</span></header>
    <div class="nb-grid">
      <label>Đơn vị<select name="don_vi_ql"${lock}><option value="">Chọn đơn vị…</option>${unitOpts}</select></label>
      <label>Loại biên bản<select name="loai_bb"${lock}>${Object.entries(BB_TYPES).map(([k, v]) => `<option value="${k}"${e.meta.loai_bb === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <label>Ngày thí nghiệm<input type="date" name="ngay_tn" value="${esc(e.meta.ngay_tn)}"${lock}></label>
      <label>Số biên bản<input name="so_bb" maxlength="60" value="${esc(e.meta.so_bb)}" placeholder="Chưa có"${lock}></label>
      <label>Xử lý<select name="action"${lock}>${Object.entries(ACTION).filter(([k]) => (k === 'attach' ? ex : k === 'replace' ? canReplace(e) : k === 'new' ? !e.sameNo?.length : k === 'add' ? canAdd(e) : true)).map(([k, v]) => `<option value="${k}"${e.action === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      ${(e.cands || []).length > 1 || (!ex && (e.cands || []).length) ? `<label>Gắn vào biên bản<select name="target"${lock}><option value="">Chọn biên bản…</option>${e.cands.map((c) => `<option value="${esc(c.id)}"${ex && ex.id === c.id ? ' selected' : ''}>${fmtDate(c.ngay_tn)}${c.so_bb ? ` số ${esc(c.so_bb)}` : ''}, ${Number(c.so_dc) || 0} dụng cụ</option>`).join('')}</select></label>` : ''}
    </div>
    <p class="nb-sum">${e.rows.length} dụng cụ: ${n.ma} đã có${n.ma_cu ? `, ${n.ma_cu} nhận theo mã cũ` : ''}${n.gan_giong ? `, ${n.gan_giong} ghép mã gần giống` : ''}${n.moi ? `, <strong>${n.moi} dụng cụ mới</strong>` : ''}.
      ${!ex && (e.cands || []).length ? `<strong>Có ${e.cands.length} biên bản cùng đơn vị, cùng ngày</strong>: chọn biên bản để gắn file, hoặc chọn "Nạp mới" nếu đây là biên bản khác.` : ''}
      ${ex ? `Đã có biên bản ${fmtDate(ex.ngay_tn)}${ex.so_bb ? ` số ${esc(ex.so_bb)}` : ''} (${Number(ex.so_dc) || 0} dụng cụ${Number(ex.so_dc) !== e.rows.length && e.rows.length ? `, <strong>khác số dòng trong file</strong>` : ''}).` : ((e.cands || []).length ? '' : 'Chưa có trong hệ thống.')}</p>
    ${e.action === 'add' ? `<p class="nb-sum">Sẽ thêm <strong>${missingRows(e).length} dụng cụ</strong> còn thiếu vào biên bản này. Kết quả đã có không đổi.</p>` : ''}
    ${dupWarning(e, dm)}
    ${e.action === 'replace' ? `<p class="nb-sum">${isApp(e) ? 'Biên bản lập trong phần mềm: cập nhật số, ngày ban hành và PDF đã ký, giữ nguyên kết quả đã nhập.'
    : e.rows.length ? `Kết quả, số, ngày và file của biên bản đã có được thay bằng nội dung file này (${e.rows.length} dụng cụ).` : 'File không có bảng kết quả: thay số, ngày và file, giữ nguyên kết quả đã có.'}</p>` : ''}
    ${e.action === 'new' && ex ? '<p class="nb-err">Nạp mới sẽ tạo thêm một biên bản trùng với biên bản đã có.</p>' : ''}
    ${e.warnings.length ? `<ul class="nb-warn">${e.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    ${errs.length ? `<p class="nb-err">${errs.map(esc).join(' ')}</p>` : ''}
    ${e.rows.length ? `<details><summary>Xem ${e.rows.length} dòng kết quả</summary><div class="admin-table-wrap"><table class="admin-table nb-rows"><thead><tr><th>Mã hiệu</th><th>Loại</th><th>Kết quả</th><th>Ghép</th></tr></thead><tbody>
      ${e.rows.map((r, j) => `<tr><td>${esc(r.ma_hieu)}</td><td>${!r.dung_cu_id && (e.action === 'new' || e.action === 'add' || (e.action === 'replace' && !isApp(e))) ? `<select name="row_loai" data-j="${j}"${lock}><option value="">Chọn loại…</option>${(dm.loaiDc || []).map((l) => `<option value="${esc(l.ma)}"${r.loai === l.ma ? ' selected' : ''}>${esc(l.ten)}</option>`).join('')}</select>` : esc((dm.loaiDc || []).find((l) => l.ma === r.loai)?.ten || r.loai)}</td>
        <td>${esc(KQ[r.ket_qua] ?? r.ket_qua)}${r.nguyen_nhan ? `: ${esc(r.nguyen_nhan)}` : ''}</td><td>${esc(GHEP[r.ghep])}${r.ma_cu ? (r.ghep === 'ma_cu' ? ` ${esc(r.ma_cu)}` : ` (${esc(r.ma_cu)})`) : ''}</td></tr>`).join('')}
      </tbody></table></div></details>` : ''}
    <p class="nb-status" role="status">${st}</p></article>`;
}

export function render(el, params = {}, { user = {}, call } = {}, readers = null) {
  const state = { dm: {}, tools: [], list: [], entries: [], items: {}, reading: '', busy: false, notice: '', dupPick: new Set(), dupAsk: false, dupOpen: false };
  /** Chọn sẵn các bản trùng khớp hoàn toàn đơn vị, loại, ngày; bản lệch để người dùng tự quyết. */
  const pickDups = () => { state.dupAsk = false; state.dupPick = new Set(duplicateGroups(state.list).flatMap((g) => g.bo.filter((b) => !b.lech).map((b) => b.id))); };
  const data = () => ({ units: state.dm.donViQl || [], tools: state.tools, list: state.list });
  const paint = () => {
    const todo = state.entries.filter((e) => e.action !== 'skip' && e.status !== 'xong');
    const ready = todo.filter((e) => !entryErrors(e, user).length);
    el.innerHTML = `<section class="page nb-page"><p><a href="#/ban-hanh">← Ban hành</a></p><h1>Nạp biên bản cũ</h1>
      <p class="bb-lead">Chọn file DOCX hoặc PDF của các biên bản đã ban hành. DOCX và PDF cùng tên được ghép thành một biên bản: kết quả đọc từ DOCX, số và ngày ban hành đọc từ PDF đã ký trên D-Office. Chỉ có PDF thì đọc bảng kết quả ngay trong PDF. Số văn bản đã có trong hệ thống thì thay thế biên bản đã có, không tạo thêm. File được lưu vào Drive, thư mục "Bien ban cu".</p>
      ${dupMarkup(state, user)}
      <div class="nb-pick">
        <label class="btn btn-primary bb-upload">Chọn file<input type="file" multiple accept=".docx,.pdf" data-pick class="tpl-file"></label>
        <label class="btn btn-secondary bb-upload">Chọn cả thư mục<input type="file" webkitdirectory data-pick class="tpl-file"></label>
      </div>
      <p role="status" class="tool-notice" data-notice>${esc(state.reading || state.notice)}</p>
      ${state.entries.length ? `<div class="nb-actions"><button class="btn btn-primary" type="button" data-act="import"${ready.length && !state.busy ? '' : ' disabled'}>Nạp ${ready.length} biên bản</button>
        <span class="muted">${state.entries.length} biên bản đọc được · ${todo.length - ready.length ? `${todo.length - ready.length} cần sửa thông tin · ` : ''}${state.entries.filter((e) => e.action === 'skip').length} bỏ qua</span>
        <button class="btn btn-secondary" type="button" data-act="clear"${state.busy ? ' disabled' : ''}>Chọn lại</button></div>` : ''}
      <div class="nb-list">${state.entries.map((e, i) => entryMarkup(e, i, state, user)).join('')}</div></section>`;
  };
  const setNotice = (t) => { state.reading = t; const n = el.querySelector('[data-notice]'); if (n) n.textContent = t; };

  const itemsFor = async (entry) => {
    const near = [...new Set([...existingCandidates(entry.meta, state.list), ...(entry.existing ? [entry.existing] : [])])];
    if (!entry.rows.length && near.length < 2) return;
    const need = near.filter((b) => !state.items[b.id] && Number(b.so_dc) !== 0);
    await Promise.all(need.map(async ({ id }) => {
      const bb = await call('bienban.get', { id });
      state.items[id] = (bb?.items || []).map((x) => x.dung_cu_id);
    }));
  };
  const relink = async (entry, keep = true) => { linkEntry(entry, data(), state.items, keep); await itemsFor(entry); linkEntry(entry, data(), state.items, keep); };

  const getReaders = async () => {
    if (readers) return readers;
    const [{ default: PizZip }, pdf, signed] = await Promise.all([import('pizzip'), import('../import/oldbb-pdf.js'), import('../docgen/signed.js')]);
    readers = {
      docxText: async (bytes) => docxContent(new PizZip(bytes).file('word/document.xml').asText(), new DOMParser()),
      pdfContent: (bytes) => pdf.readPdfContent(bytes),
      signed: (bytes) => signed.readSignedPdf(bytes)
    };
    return readers;
  };

  el.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.name === 'dup') { if (t.checked) state.dupPick.add(t.value); else state.dupPick.delete(t.value); state.dupAsk = false; paint(); el.querySelector(`[name="dup"][value="${CSS.escape(t.value)}"]`)?.focus(); return; }
    if (t.matches('[data-pick]')) {
      const pairs = pairFiles([...t.files]);
      t.value = '';
      if (!pairs.length) { state.notice = 'Không có file DOCX hoặc PDF.'; paint(); return; }
      state.busy = true; state.notice = ''; state.entries = [];
      try {
        const r = await getReaders();
        for (const [k, pair] of pairs.entries()) {
          setNotice(`Đang đọc ${k + 1}/${pairs.length}: ${pair.name}`);
          const entry = await readEntry(pair, r);
          await relink(entry, false);
          state.entries.push(entry);
        }
        state.notice = `Đã đọc ${pairs.length} biên bản. Kiểm tra từng biên bản rồi bấm Nạp.`;
      } catch (e) { state.notice = e?.message || 'Không đọc được file.'; }
      state.reading = ''; state.busy = false; paint();
      return;
    }
    const box = t.closest('[data-i]');
    if (!box) return;
    const entry = state.entries[Number(box.dataset.i)];
    if (t.name === 'action') entry.action = t.value;
    else if (t.name === 'target') { entry.existing = entry.cands.find((c) => c.id === t.value) || null; entry.known = state.items[entry.existing?.id] || []; entry.action = defaultAction(entry); if (entry.existing && entry.action === 'skip') entry.action = 'attach'; }
    else if (t.name === 'row_loai') entry.parsed.rows[Number(t.dataset.j)].loai = entry.rows[Number(t.dataset.j)].loai = t.value;
    else if (['don_vi_ql', 'loai_bb', 'ngay_tn', 'so_bb'].includes(t.name)) {
      entry.meta[t.name] = t.value.trim();
      try { await relink(entry, true); } catch (e) { state.notice = e?.message || ''; }
    }
    paint();
  });

  el.addEventListener('toggle', (ev) => { if (ev.target.matches?.('[data-dup-list]')) state.dupOpen = ev.target.open; }, true);

  el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b || state.busy) return;
    if (b.dataset.act === 'dup-ask' || b.dataset.act === 'dup-no') { state.dupAsk = b.dataset.act === 'dup-ask'; paint(); el.querySelector(`[data-act="${state.dupAsk ? 'dup-no' : 'dup-ask'}"]`)?.focus(); return; }
    if (b.dataset.act === 'dup-yes') {
      state.busy = true; paint(); setNotice('Đang xóa bản trùng…');
      try {
        const r = await call('bienban.dontrung', { ids: [...state.dupPick] });
        state.notice = `Đã xóa ${r.da_xoa} biên bản trùng số.`;
        state.list = await call('bienban.list');
      } catch (e) { state.notice = e?.message || 'Không xóa được bản trùng.'; }
      state.reading = ''; state.busy = false; pickDups();
      for (const e of state.entries) if (e.status !== 'xong') linkEntry(e, data(), state.items);
      paint();
      return;
    }
    if (b.dataset.act === 'clear') { state.entries = []; state.notice = ''; paint(); return; }
    if (b.dataset.act !== 'import') return;
    const todo = state.entries.filter((e) => e.action !== 'skip' && e.status !== 'xong' && !entryErrors(e, user).length);
    state.busy = true; paint();
    let ok = 0;
    for (const [k, e] of todo.entries()) {
      e.status = 'dang'; setNotice(`Đang nạp ${k + 1}/${todo.length}: ${e.name}`);
      try {
        const payload = importPayload(e);
        const want = e.action === 'replace' ? { docx: Boolean(e.docx && !isApp(e)), pdf: Boolean(e.pdf) } : e.action !== 'new' ? attachFiles(e) : { docx: Boolean(e.docx), pdf: Boolean(e.pdf) };
        payload.files = {};
        for (const kind of ['docx', 'pdf']) if (want[kind]) payload.files[kind] = { name: e[kind].name, base64: bytesToBase64(await readBytes(e[kind])) };
        const r = await call('bienban.import', payload);
        e.status = 'xong'; ok++;
        e.message = r.mode === 'attach' ? 'Đã gắn file vào biên bản đã có.' : r.mode === 'replace' ? `Đã thay thế biên bản đã có${r.giu_ket_qua ? ', giữ nguyên kết quả' : `: ${r.so_dc} dụng cụ`}${r.dc_moi ? `, ${r.dc_moi} dụng cụ mới` : ''}${r.don_trung ? `. Đã xóa ${r.don_trung} bản trùng` : ''}.` : r.mode === 'add' ? `Đã bổ sung ${r.so_dc} dụng cụ vào biên bản đã có${r.dc_moi ? `, ${r.dc_moi} dụng cụ mới` : ''}.` : `Đã nạp: ${r.so_dc} dụng cụ${r.dc_moi ? `, ${r.dc_moi} dụng cụ mới` : ''}.`;
        e.resultId = r.id;
      } catch (err) { e.status = 'loi'; e.message = err?.message || 'Không nạp được.'; }
    }
    state.items = {};
    try { [state.list, state.tools] = await Promise.all([call('bienban.list'), call('dungcu.list')]); pickDups(); } catch { /* giữ dữ liệu cũ */ }
    state.busy = false; state.reading = '';
    state.notice = `Đã nạp ${ok}/${todo.length} biên bản.${ok < todo.length ? ' Xem lỗi ở từng biên bản.' : ''}`;
    paint();
  });

  paint();
  setNotice('Đang tải dữ liệu…');
  Promise.all([call('danhmuc.get'), call('dungcu.list'), call('bienban.list')]).then(([dm, tools, list]) => {
    Object.assign(state, { dm, tools, list }); pickDups(); state.reading = ''; paint();
  }).catch((e) => { state.reading = ''; state.notice = e?.message || 'Không tải được dữ liệu.'; paint(); });
}
