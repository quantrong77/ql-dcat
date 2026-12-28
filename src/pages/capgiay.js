// Cấp giấy chứng nhận kiểm định sào hàng loạt cho nhiều BBKĐ đã có số (trang Ban hành).
import { escapeHtml as esc } from '../util/html.js';
import { fmtDate, localToday } from './thietbi.js';
import { addMonths } from '../docgen/bienban.js';
import { bytesToBase64, certValidUntil, generateGiayCnDocx, polesNeedingCert } from '../docgen/index.js';

const isUrl = (s) => String(s || '').startsWith('https://');
const MAX_FAILS = 3;

/**
 * BBKĐ sào đã có số còn sào đạt chưa có giấy, mới nhất trước. chon: chọn sẵn được;
 * ly_do: vì sao không chọn sẵn (giấy cấp ra đã hết hiệu lực, hoặc chưa có PDF để mã QR mở).
 */
export function certCandidates(list = [], loaiDc = [], today = localToday()) {
  const months = Math.max(0, ...loaiDc.filter((l) => l.mau_bien_ban === 'BBKD_SAO' || /^SAO_/.test(l.ma)).map((l) => Number(l.chu_ky_thang) || 0)) || 12;
  return list.filter((b) => b.loai_bb === 'BBKD_SAO' && b.trang_thai === 'ban_hanh' && String(b.so_bb || '').trim() && Number(b.thieu_giay) > 0).map((b) => {
    const han = addMonths(b.ngay_tn, months);
    const lyDo = [han <= today ? `Giấy cấp ra đã hết hiệu lực (${fmtDate(han)})` : '', isUrl(b.file_pdf) ? '' : 'Chưa có PDF biên bản để mã QR mở'].filter(Boolean).join('. ');
    return { ...b, chon: !lyDo, ly_do: lyDo };
  }).sort((a, b) => (a.ngay_tn < b.ngay_tn ? 1 : -1));
}

export function capGiayMarkup(rows, bulk, unitName) {
  const n = rows.filter((b) => bulk.pick.has(b.id)).reduce((s, b) => s + Number(b.thieu_giay), 0);
  const dis = bulk.busy ? ' disabled' : '';
  return `<section class="nb-dup cg-panel" aria-labelledby="cg-h"><h2 id="cg-h" tabindex="-1">Cấp giấy chứng nhận hàng loạt</h2>
    <p>Mỗi sào đạt chưa có giấy được cấp một giấy, lưu DOCX và PDF vào Drive để trình ký. Mã QR trên giấy mở PDF của biên bản: mở thử để chắc đó là bản đã ký. Giữ trang này mở đến khi xong; bị ngắt thì bấm cấp lại, giấy đã cấp không bị trùng.</p>
    <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Số biên bản</th><th>Đơn vị, ngày thí nghiệm</th><th>Giấy cần cấp</th></tr></thead><tbody>
    ${rows.map((b) => `<tr><td><label class="nb-dup-pick"><input type="checkbox" name="cap_giay" value="${esc(b.id)}"${bulk.pick.has(b.id) ? ' checked' : ''}${dis}> ${esc(b.so_bb)}</label></td>
      <td>${esc(unitName(b.don_vi_ql))}, ${fmtDate(b.ngay_tn)}${isUrl(b.file_pdf) ? ` <a href="${esc(b.file_pdf)}" target="_blank" rel="noopener">Mở PDF</a>` : ''}${b.ly_do ? `<br><strong>${esc(b.ly_do)}.</strong>` : ''}</td>
      <td>${Number(b.thieu_giay)}</td></tr>`).join('')}</tbody></table></div>
    <div class="nb-dup-act">${bulk.busy
    ? `<button class="btn btn-secondary" type="button" data-act="cg-stop"${bulk.stop ? ' disabled' : ''}>${bulk.stop ? 'Đang dừng…' : 'Dừng'}</button>`
    : `<button class="btn btn-primary" type="button" data-act="cg-run"${n ? '' : ' disabled'}>Cấp ${n} giấy chứng nhận</button><button class="btn btn-secondary" type="button" data-act="cg-close">Đóng</button>`}</div></section>`;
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
  return `${r.stopped ? 'Đã dừng. ' : ''}Đã cấp ${r.done}/${r.total} giấy chứng nhận.${err}`;
}
