// Cấp giấy chứng nhận kiểm định sào theo từng BBKĐ đã có số (trang Giấy chứng nhận, mục Cấp giấy) và trạng thái giấy.
import { escapeHtml as esc } from '../util/html.js';
import { fmtDate, localToday } from './thietbi.js';
import { addMonths } from '../docgen/bienban.js';
import { bytesToBase64, certValidUntil, generateGiayCnDocx, polesNeedingCert } from '../docgen/index.js';

const isUrl = (s) => String(s || '').startsWith('https://');
const MAX_FAILS = 3;

/** Trạng thái giấy: [tên, lớp màu nhãn, chấm màu trên điện thoại]. */
export const CERT_STATUS = { soan: ['Đang soạn', 'warn', 'soon'], cho_so: ['Chờ số', 'info', 'new'], da_cap: ['Đã cấp', 'pass', 'ok'] };
/** Có số là đã cấp; giấy có từ trước mà chưa ghi trạng thái thì coi là chờ số (giống máy chủ). */
export const certStatus = (g = {}) => (String(g.so_giay || '').trim() ? 'da_cap' : g.trang_thai === 'soan' ? 'soan' : 'cho_so');

/**
 * BBKĐ sào đã có số, mới nhất trước, kèm giấy theo trạng thái: { ...biên bản, giay: { soan, cho_so, da_cap }, ly_do }.
 * ly_do: điều cần lưu ý trước khi cấp (giấy cấp ra đã hết hiệu lực, hoặc chưa có PDF để mã QR mở).
 */
export function certReports(list = [], certs = [], loaiDc = [], today = localToday()) {
  const by = new Map();
  certs.forEach((g) => { if (!by.has(g.bien_ban_id)) by.set(g.bien_ban_id, { soan: [], cho_so: [], da_cap: [] }); by.get(g.bien_ban_id)[certStatus(g)].push(g); });
  const miss = new Map(certCandidates(list, loaiDc, today).map((b) => [b.id, b]));
  return list.filter((b) => b.loai_bb === 'BBKD_SAO' && b.trang_thai === 'ban_hanh' && String(b.so_bb || '').trim() && (miss.has(b.id) || by.has(b.id)))
    .map((b) => ({ ...(miss.get(b.id) || { ...b, ly_do: '' }), giay: by.get(b.id) || { soan: [], cho_so: [], da_cap: [] } }))
    .sort((a, b) => (a.ngay_tn < b.ngay_tn ? 1 : -1));
}

/** BBKĐ sào đã có số còn sào đạt chưa có giấy. */
export function certCandidates(list = [], loaiDc = [], today = localToday()) {
  const months = Math.max(0, ...loaiDc.filter((l) => l.mau_bien_ban === 'BBKD_SAO' || /^SAO_/.test(l.ma)).map((l) => Number(l.chu_ky_thang) || 0)) || 12;
  return list.filter((b) => b.loai_bb === 'BBKD_SAO' && b.trang_thai === 'ban_hanh' && String(b.so_bb || '').trim() && Number(b.thieu_giay) > 0).map((b) => {
    const han = addMonths(b.ngay_tn, months);
    const lyDo = [han <= today ? `Giấy cấp ra đã hết hiệu lực (${fmtDate(han)})` : '', isUrl(b.file_pdf) ? '' : 'Chưa có PDF biên bản để mã QR mở'].filter(Boolean).join('. ');
    return { ...b, ly_do: lyDo };
  }).sort((a, b) => (a.ngay_tn < b.ngay_tn ? 1 : -1));
}

const badge = (key, n) => `<span class="tool-status tool-${CERT_STATUS[key][1]}">${n} ${CERT_STATUS[key][0].toLowerCase()}</span>`;

/**
 * Danh sách BBKĐ đã có số để chọn rồi cấp. bulk: { pick: Set(id), all, busy, stop }; all = hiện cả biên bản đã đủ giấy.
 */
export function capGiayMarkup(reports, bulk, unitName, waiting = 0) {
  const need = reports.filter((b) => Number(b.thieu_giay) > 0);
  const rows = bulk.all ? reports : reports.filter((b) => Number(b.thieu_giay) > 0 || b.giay.soan.length || b.giay.cho_so.length);
  const chosen = need.filter((b) => bulk.pick.has(b.id));
  const n = chosen.reduce((s, b) => s + Number(b.thieu_giay), 0);
  const dis = bulk.busy ? ' disabled' : '';
  return `<p class="bb-lead">Chọn biên bản kiểm định đã có số rồi bấm cấp. Mỗi sào đạt có một giấy riêng, mã QR trên giấy mở PDF của biên bản.</p>
    <ol class="cg-steps"><li><strong>Đang soạn</strong>: phần mềm đã tạo file, chưa đưa lên D-Office.</li><li><strong>Chờ số</strong>: đã ban hành trên D-Office, chờ ghi số.</li><li><strong>Đã cấp</strong>: đã có số.</li></ol>
    ${waiting ? `<p>${waiting} BBKĐ chưa có số nên chưa cấp giấy được. <a href="#/ban-hanh">Nạp bản đã ký ở trang Ban hành</a></p>` : ''}
    <label class="tool-check"><input type="checkbox" name="hien_het"${bulk.all ? ' checked' : ''}${dis}> Hiện cả biên bản đã cấp đủ giấy</label>
    <div class="admin-table-wrap"><table class="admin-table cg-table"><thead><tr><th>Biên bản kiểm định</th><th>Đơn vị, ngày thí nghiệm</th><th>Giấy chứng nhận</th></tr></thead><tbody>
    ${rows.map((b) => {
    const thieu = Number(b.thieu_giay) || 0;
    const g = b.giay;
    return `<tr><td>${thieu ? `<label class="nb-dup-pick"><input type="checkbox" name="cap_giay" value="${esc(b.id)}"${bulk.pick.has(b.id) ? ' checked' : ''}${dis}> ${esc(b.so_bb)}</label>` : `<strong>${esc(b.so_bb)}</strong>`}</td>
      <td>${esc(unitName(b.don_vi_ql))}, ${fmtDate(b.ngay_tn)}${isUrl(b.file_pdf) ? ` <a href="${esc(b.file_pdf)}" target="_blank" rel="noopener">Mở PDF</a>` : ''}${b.ly_do ? `<br><strong>${esc(b.ly_do)}.</strong>` : ''}</td>
      <td><div class="cg-state">${thieu ? `<span class="tool-status cg-none">${thieu} chưa cấp</span>` : ''}${Object.keys(CERT_STATUS).filter((k) => g[k].length).map((k) => badge(k, g[k].length)).join('')}
        ${g.soan.length ? `<button class="btn btn-secondary btn-sm" type="button" data-act="cg-sent" data-id="${esc(b.id)}" aria-label="Chuyển ${g.soan.length} giấy của biên bản ${esc(b.so_bb)} sang chờ số"${dis}>Chuyển sang chờ số</button>` : ''}
        ${g.soan.length + g.cho_so.length + g.da_cap.length ? `<a href="#/giay-cn" data-show-bb="${esc(b.id)}" data-so="${esc(b.so_bb)}" aria-label="Xem giấy của biên bản ${esc(b.so_bb)}">Xem giấy</a>` : ''}</div></td></tr>`;
  }).join('') || '<tr><td colspan="3">Mọi BBKĐ đã có số đều đã cấp đủ giấy.</td></tr>'}</tbody></table></div>
    <div class="nb-dup-act cg-act">${bulk.busy
    ? `<button class="btn btn-secondary" type="button" data-act="cg-stop"${bulk.stop ? ' disabled' : ''}>${bulk.stop ? 'Đang dừng…' : 'Dừng'}</button><span>Giữ trang này mở đến khi xong.</span>`
    : `<button class="btn btn-primary" type="button" data-act="cg-run"${n ? '' : ' disabled'}>${n ? `Cấp ${n} giấy cho ${chosen.length} BBKĐ đã chọn` : 'Chọn BBKĐ để cấp giấy'}</button>`}</div>`;
}

/**
 * Cấp giấy lần lượt cho từng sào của các biên bản. Lỗi ở một sào thì ghi lại rồi làm tiếp; 3 lỗi liền nhau thì dừng
 * (mất mạng, hết phiên đăng nhập). stopped(): người dùng bấm Dừng hoặc rời trang.
 */
export async function runCapGiay(reports, { call, progress, stopped }) {
  const total = reports.reduce((s, b) => s + Number(b.thieu_giay), 0);
  const out = { done: 0, total, errors: [], stopped: false };
  const tpl = await call('template.get', { loai_bb: 'GCN_SAO' });
  let fails = 0;
  const failed = (name, e) => { out.errors.push(`${name}: ${e?.message || 'không cấp được'}`); fails += 1; };
  for (const b of reports) {
    if (stopped() || fails >= MAX_FAILS) break;
    let bb;
    try { bb = await call('bienban.get', { id: b.id }); } catch (e) { failed(b.so_bb, e); continue; }
    for (const item of polesNeedingCert(bb)) {
      if (stopped() || fails >= MAX_FAILS) break;
      progress(`Đang cấp giấy ${out.done + out.errors.length + 1}/${total}: ${item.ma_hieu} (${b.so_bb})…`);
      try {
        const giay = { hieu_luc_den: certValidUntil(bb, item) };
        const bytes = await generateGiayCnDocx(bb, item, giay, tpl);
        await call('giaycn.issue', { bien_ban_id: b.id, dung_cu_id: item.dung_cu_id, ...giay, base64: bytesToBase64(bytes) });
        out.done += 1; fails = 0;
      } catch (e) { failed(item.ma_hieu, e); }
    }
  }
  out.stopped = stopped() || fails >= MAX_FAILS;
  return out;
}

export function capGiayNotice(r) {
  const err = r.errors.length ? ` Lỗi ${r.errors.length}: ${r.errors.slice(0, 3).join('; ')}${r.errors.length > 3 ? '…' : ''}.` : '';
  return `${r.stopped ? 'Đã dừng. ' : ''}Đã tạo ${r.done}/${r.total} giấy chứng nhận${r.done ? ', đang ở trạng thái Đang soạn' : ''}.${err}`;
}
