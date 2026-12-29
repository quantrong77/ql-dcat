// Giấy chứng nhận kiểm định sào (CNKĐ): tìm, xem; Kiểm định viên ghi số, hiệu lực, nạp PDF đã ký, cấp lại, xóa.
// Mục Cấp giấy (#/cap-giay): chọn từng BBKĐ đã có số rồi cấp, đánh dấu đã đưa lên D-Office.
import { unitOptions } from '../components/unitselect.js';
import { escapeHtml as esc } from '../util/html.js';
import { fmtDate, localToday, normalizeText } from './thietbi.js';
import { capGiayMarkup, capGiayNotice, CERT_STATUS, certReports, certStatus, runCapGiay } from './capgiay.js';
import { readSignedPdf } from '../docgen/signed.js';
import { bytesToBase64, certValidUntil, generateGiayCnDocx } from '../docgen/index.js';
import { skeleton } from '../components/skeleton.js';
import { bindRange, hasRange, inRange, rangeFields, rangeNote, rangeNoteMarkup, repaintAround } from '../components/dateinput.js';
import { activeCount, compactRow, filterButton, filterSheet, isCompact, onCompactChange } from '../components/mobile.js';

const TITLE = 'Giấy chứng nhận kiểm định sào';
const MAX_PDF = 15 * 1024 * 1024;
const isUrl = (s) => String(s || '').startsWith('https://');
const has = (user, perm) => (user?.perms || []).includes(perm);

export const CERT_STATES = { soan: 'Đang soạn', cho_so: 'Chờ số', da_cap: 'Đã cấp', het_han: 'Hết hiệu lực', thieu_file: 'Chưa có file trên Drive' };
const expired = (g, today) => Boolean(g.hieu_luc_den) && g.hieu_luc_den < today;
const hasFile = (g) => isUrl(g.file_pdf) || isUrl(g.file_docx);

/** Khoảng ngày tính theo: [giá trị, tên, cách gọi trong câu tóm tắt]. */
const RANGE_BY = [['', 'Ngày ban hành BBKĐ', 'theo BBKĐ ban hành'], ['ngay_tn', 'Ngày thí nghiệm', 'của sào thí nghiệm'], ['hieu_luc_den', 'Hiệu lực đến', 'hết hiệu lực']];
const rangeDate = (g, f) => (f.theo_ngay ? g[f.theo_ngay] : g.so_bb ? g.ngay_ban_hanh : '');

/** Lọc theo biên bản (đúng mã), tình trạng, đơn vị và từ khóa (mã sào, số giấy, số biên bản; không phân biệt dấu). */
export function filterCerts(list = [], f = {}, today = localToday()) {
  const words = normalizeText(f.q || '').split(/\s+/).filter(Boolean);
  const is = CERT_STATUS[f.tinh_trang] ? (g) => certStatus(g) === f.tinh_trang : { het_han: (g) => expired(g, today), thieu_file: (g) => !hasFile(g) }[f.tinh_trang];
  return list.filter((g) => (!f.bien_ban_id || g.bien_ban_id === f.bien_ban_id) && (!is || is(g)) && (!f.don_vi_ql || g.don_vi_ql === f.don_vi_ql) && inRange(rangeDate(g, f), f)
    && words.every((w) => normalizeText(`${g.ma_hieu} ${g.so_giay} ${g.so_bb}`).includes(w)));
}

/** Việc người dùng làm được với giấy: chỉ trong đơn vị của biên bản (g.sua); giấy đã có số chỉ Quản trị cấp lại, xóa. */
export function certRights(g, user) {
  const write = has(user, 'cnkd.write') && g.sua !== false;
  return { write, redo: write && (!g.so_giay || has(user, 'admin')) };
}

const unitName = (dm, ma) => (dm.donViQl || []).find((u) => u.ma === ma)?.ten || ma || '';
const badge = (cls, text) => `<span class="tool-status tool-${cls}">${esc(text)}</span>`;
const stateBadge = (g) => { const [text, cls] = CERT_STATUS[certStatus(g)]; return badge(cls, text); };
const validBadge = (g, today) => (expired(g, today) ? '<strong class="gcn-over">Hết hiệu lực</strong>' : '');
const link = (url, text) => (isUrl(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : '');
const hrefOf = (g) => `#/giay-cn/${encodeURIComponent(g.id)}`;

/** Hai mục của trang; người chỉ xem không có mục Cấp giấy. */
const tabs = (user, cap) => (has(user, 'cnkd.write') ? `<nav class="gcn-tabs" aria-label="Giấy chứng nhận">${[['#/cap-giay', 'Cấp giấy theo BBKĐ', cap], ['#/giay-cn', 'Danh sách giấy', !cap]]
  .map(([href, text, on]) => `<a href="${href}"${on ? ' aria-current="page"' : ''}>${text}</a>`).join('')}</nav>` : '');
const head = (state, user, cap) => `<p><a href="#/ban-hanh">← Ban hành biên bản</a></p><h1>${TITLE}</h1>${tabs(user, cap)}
    <p role="status" class="tool-notice" data-notice>${esc(state.notice)}</p>`;

/** Phần thay đổi theo bộ lọc. Ô tìm kiếm nằm ngoài: vẽ lại ô đang gõ sẽ làm hỏng chữ có dấu trên bộ gõ ghép chữ. */
function resultsMarkup(state, today) {
  const rows = filterCerts(state.list, state.filters, today);
  const shown = rows.slice(0, state.visible);
  const sel = (name, label, options) => `<label>${label}<select name="${name}"><option value="">Tất cả</option>${options.map(([v, t]) => `<option value="${esc(v)}"${state.filters[name] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const units = [...new Set(state.list.map((g) => g.don_vi_ql))].filter(Boolean).map((ma) => ({ ma, ten: unitName(state.dm, ma), truc_thuoc: (state.dm.donViQl || []).find((u) => u.ma === ma)?.truc_thuoc || '' })).sort((a, b) => a.truc_thuoc.localeCompare(b.truc_thuoc, 'vi') || a.ten.localeCompare(b.ten, 'vi'));
  const empty = state.list.length ? 'Không có giấy phù hợp.' : 'Chưa có giấy chứng nhận nào.';
  const table = `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Mã hiệu sào</th><th>Trạng thái</th><th>Số giấy</th><th>Hiệu lực đến</th><th>Biên bản kiểm định</th><th>Đơn vị</th><th>File</th></tr></thead><tbody>
    ${shown.map((g) => `<tr><td><a href="${hrefOf(g)}"><strong>${esc(g.ma_hieu || g.dung_cu_id)}</strong></a></td>
      <td>${stateBadge(g)}</td>
      <td>${esc(g.so_giay || '—')}</td>
      <td>${fmtDate(g.hieu_luc_den)} ${validBadge(g, today)}</td>
      <td>${esc(g.so_bb || 'Chưa có số')}, ${fmtDate(g.ngay_tn)}</td>
      <td>${esc(unitName(state.dm, g.don_vi_ql))}</td>
      <td>${link(g.file_pdf, 'PDF') || link(g.file_docx, 'DOCX') || 'Chưa có'}</td></tr>`).join('') || `<tr><td colspan="7">${empty}</td></tr>`}</tbody></table></div>`;
  const phone = shown.length ? `<div class="m-list">${shown.map((g) => {
    const over = expired(g, today);
    return compactRow({ tag: 'a', attrs: `href="${hrefOf(g)}"`, state: over ? 'over' : CERT_STATUS[certStatus(g)][2], title: g.ma_hieu || g.dung_cu_id,
      sub: [g.so_giay ? `Số ${g.so_giay}` : '', unitName(state.dm, g.don_vi_ql)].filter(Boolean).join(', '),
      top: over ? 'Hết hiệu lực' : CERT_STATUS[certStatus(g)][0], bottom: fmtDate(g.hieu_luc_den) });
  }).join('')}</div>` : `<p class="m-empty">${empty}</p>`;
  const only = state.filters.bien_ban_id ? `<p class="gcn-only">Chỉ hiện giấy của biên bản <strong>${esc(state.filters.so_bb || '')}</strong> <button class="btn btn-secondary btn-sm" type="button" data-act="all-bb">Hiện mọi biên bản</button></p>` : '';
  return `${only}<div class="tool-filters bb-filters gcn-filters"><p class="bb-count" aria-hidden="true">${rows.length} giấy</p>${filterButton(activeCount(state.filters, ['tinh_trang', 'don_vi_ql']) + (hasRange(state.filters) ? 1 : 0))}${filterSheet(
    sel('tinh_trang', 'Trạng thái', Object.entries(CERT_STATES)) + `<label>Đơn vị<select name="don_vi_ql" data-units><option value="">Tất cả đơn vị</option>${unitOptions(units, state.filters.don_vi_ql)}</select></label>` + rangeFields(state.filters, RANGE_BY), { title: 'Lọc giấy chứng nhận', result: `Xem ${rows.length} giấy` })}</div>
    ${rangeNoteMarkup(rangeNote(state.filters, `${rows.length} giấy ${(RANGE_BY.find((r) => r[0] === (state.filters.theo_ngay || '')) || RANGE_BY[0])[2]}`)) || `<p class="gcn-total">${rows.length} giấy chứng nhận</p>`}
    ${isCompact() ? phone : table}
    ${rows.length > state.visible ? '<button class="btn btn-secondary" type="button" data-act="more">Xem thêm 50</button>' : ''}`;
}

function listMarkup(state, user, today) {
  return `${head(state, user, false)}
    <p class="bb-lead">Mỗi sào đạt trong biên bản kiểm định có một giấy. Bấm mã hiệu để xem${has(user, 'cnkd.write') ? ', đổi trạng thái, ghi số, nạp bản đã ký, cấp lại hoặc xóa' : ' giấy'}.</p>
    <label class="tc-search gcn-search">Tìm mã sào, số giấy, số biên bản<input type="search" name="q" value="${esc(state.filters.q || '')}"></label>
    <div data-results>${resultsMarkup(state, today)}</div>`;
}

function detailMarkup(state, user, today) {
  const g = state.cert;
  if (!g) return `<p><a href="#/giay-cn">← Danh sách giấy chứng nhận</a></p><h1>Không tìm thấy giấy chứng nhận</h1><p>Giấy đã bị xóa hoặc ngoài phạm vi của bạn.</p>`;
  const can = certRights(g, user);
  const d = state.draft;
  const files = [link(g.file_pdf, certStatus(g) === 'soan' ? 'Mở PDF để trình ký' : 'Mở PDF'), link(g.file_docx, 'Mở DOCX')].filter(Boolean).join(' · ');
  const st = certStatus(g);
  const rows = [
    ['Trạng thái', stateBadge(g)],
    ['Số giấy', esc(g.so_giay || 'Chưa có')],
    ['Hiệu lực đến', `${fmtDate(g.hieu_luc_den)} ${validBadge(g, today)}`],
    ['Biên bản kiểm định', `${g.sua === false ? esc(g.so_bb || 'Chưa có số') : `<a href="#/ban-hanh/${encodeURIComponent(g.bien_ban_id)}">${esc(g.so_bb || 'Chưa có số')}</a>`}, thí nghiệm ${fmtDate(g.ngay_tn)}`],
    ['Đơn vị', esc(unitName(state.dm, g.don_vi_ql))],
    ['File', files || 'Chưa có file trên Drive']
  ];
  const move = can.write && st !== 'da_cap' ? `<div class="bb-signed-tools"><button class="btn ${st === 'soan' ? 'btn-primary' : 'btn-secondary'}" type="button" data-act="state" data-v="${st === 'soan' ? 'cho_so' : 'soan'}">${st === 'soan' ? 'Đã ban hành trên D-Office, chuyển sang chờ số' : 'Chuyển về đang soạn'}</button></div>` : '';
  const form = can.write ? `<form class="admin-form gcn-form" data-form="gcn"><h2>Số giấy, hiệu lực và bản đã ký</h2>
      <p>Số do D-Office cấp khi ký. Nạp PDF đã ký để phần mềm đọc số, hoặc nhập tay.</p>
      <div class="gcn-pdf"><label class="btn btn-secondary bb-upload">${d.base64 ? 'Chọn PDF khác' : 'Nạp PDF đã ký'}<input type="file" accept="application/pdf,.pdf" data-signed-file class="tpl-file"></label>
        <span data-pdf-info>${esc(d.info)}</span></div>
      <label>Số giấy<input name="so_giay" maxlength="60" value="${esc(d.so_giay)}" autocomplete="off"></label>
      <label>Hiệu lực đến<input type="date" name="hieu_luc_den" required value="${esc(d.hieu_luc_den)}"></label>
      <div role="alert"></div>
      <div class="admin-form-actions"><button class="btn btn-primary" type="submit">Lưu</button><button class="btn btn-secondary" type="button" data-act="undo">Bỏ thay đổi</button></div></form>`
    : has(user, 'cnkd.write') ? `<p>Biên bản của giấy này thuộc ${esc(unitName(state.dm, g.don_vi_ql))}, ngoài phạm vi của bạn, nên chỉ xem được.</p>` : '';
  const redo = !can.write ? '' : `<section class="gcn-redo"><h2>Cấp lại hoặc xóa</h2>
      ${can.redo ? `<p>Cấp lại: tạo file mới theo thông tin sào, biên bản và mẫu hiện tại${g.so_giay ? '. Số đang có bị bỏ vì giấy mới phải ký lại' : ', rồi trình ký'}. Xóa: sào này trở lại chưa có giấy. File cũ vẫn còn trên Drive.</p>
      <div class="bb-signed-tools"><button class="btn btn-secondary" type="button" data-act="reissue">Cấp lại giấy</button>
        <button class="btn btn-secondary bb-danger" type="button" data-act="delete">Xóa giấy</button></div>`
    : '<p>Giấy đã có số. Chỉ Quản trị được cấp lại hoặc xóa.</p>'}</section>`;
  return `<p><a href="#/giay-cn">← Danh sách giấy chứng nhận</a></p><h1>Giấy chứng nhận sào ${esc(g.ma_hieu || g.dung_cu_id)}</h1>
    <p role="status" class="tool-notice" data-notice>${esc(state.notice)}</p>
    <dl class="tool-detail-dl gcn-dl">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>${move}${form}${redo}`;
}

/** Đã nhập mà chưa lưu? */
const changed = (d, g) => Boolean(d.base64) || d.so_giay.trim() !== (g.so_giay || '') || d.hieu_luc_den !== (g.hieu_luc_den || '');
const draftOf = (g) => ({ so_giay: g?.so_giay || '', hieu_luc_den: g?.hieu_luc_den || '', base64: '', info: '' });

// Giữ bộ lọc khi mở một giấy rồi quay lại; thông báo sau khi xóa hiện ở trang danh sách.
let kept = {};
let flash = '';

export function render(el, params = {}, { user = {}, call } = {}) {
  const today = localToday();
  const state = { list: [], dm: {}, bbs: [], bulk: { pick: new Set(), all: false, busy: false, stop: false }, filters: { ...kept }, visible: 50, notice: params.id ? '' : flash, cert: null, draft: draftOf(null), busy: false };
  if (!params.id) flash = '';
  const wrap = (inner) => `<section class="page bb-page gcn-page">${inner}</section>`;
  const page = (inner) => { el.innerHTML = wrap(inner); };
  const cap = Boolean(params.cap) && has(user, 'cnkd.write');
  const capMarkup = () => head(state, user, true) + capGiayMarkup(certReports(state.bbs, state.list, state.dm.loaiDc, today), state.bulk, (ma) => unitName(state.dm, ma),
    state.bbs.filter((b) => b.loai_bb === 'BBKD_SAO' && b.trang_thai === 'ban_hanh' && !b.so_bb).length);
  const paint = () => page(cap ? capMarkup() : params.id ? detailMarkup(state, user, today) : listMarkup(state, user, today));
  const setNotice = (t) => { state.notice = t; const n = el.querySelector('[data-notice]'); if (n) n.textContent = t; };
  /** Chạy một thao tác, khóa nút trong lúc chờ. Lỗi hiện ở ô lỗi của form (nếu có) hoặc dòng thông báo. */
  const run = async (btn, fn, box) => {
    if (state.busy) return;
    state.busy = true;
    if (btn) btn.disabled = true;
    if (box) box.textContent = '';
    try { await fn(); } catch (e) {
      const text = e?.message || 'Đã xảy ra lỗi.';
      if (box?.isConnected) { setNotice(''); box.textContent = text; } else setNotice(text);
    } finally {
      state.busy = false;
      if (btn?.isConnected) btn.disabled = false;
    }
  };
  const showNotice = () => el.querySelector('[data-notice]')?.scrollIntoView?.({ block: 'center' });

  const load = async () => {
    const title = params.id ? 'Giấy chứng nhận' : TITLE;
    page(`<h1>${title}</h1>${skeleton('table', 'Đang tải giấy chứng nhận…', 5)}`);
    try {
      const [dm, list, bbs] = await Promise.all([call('danhmuc.get'), call('giaycn.list'), cap ? call('bienban.list') : []]);
      state.dm = dm || {};
      state.list = list || [];
      state.bbs = bbs || [];
      if (state.filters.don_vi_ql && !state.list.some((g) => g.don_vi_ql === state.filters.don_vi_ql)) state.filters.don_vi_ql = '';
      state.cert = state.list.find((g) => g.id === params.id) || null;
      state.draft = draftOf(state.cert);
      paint();
    } catch (e) {
      page(`<h1>${title}</h1><p role="alert">${esc(e?.message || 'Không tải được dữ liệu.')}</p><button class="btn btn-primary" type="button" data-act="retry">Thử lại</button>`);
    }
  };
  const reload = async (notice) => { await load(); setNotice(notice); showNotice(); };

  const issue = () => run(null, async () => {
    const { bulk } = state;
    const todo = certReports(state.bbs, state.list, state.dm.loaiDc, today).filter((b) => bulk.pick.has(b.id) && Number(b.thieu_giay) > 0);
    bulk.busy = true; bulk.stop = false;
    state.notice = 'Đang tải mẫu giấy chứng nhận…'; paint();
    let text;
    try {
      const r = await runCapGiay(todo, { call, progress: setNotice, stopped: () => bulk.stop || !el.isConnected });
      text = capGiayNotice(r);
      [state.list, state.bbs] = await Promise.all([call('giaycn.list'), call('bienban.list')]);
      if (r.done === r.total) bulk.pick.clear();
    } catch (err) { text = err?.message || 'Không cấp được giấy.'; }
    bulk.busy = false;
    if (!el.isConnected) return;
    state.notice = text; paint(); showNotice();
  });

  el.addEventListener('click', (e) => {
    const show = e.target.closest('[data-show-bb]');
    if (show) { kept = { bien_ban_id: show.dataset.showBb, so_bb: show.dataset.so }; return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const g = state.cert;
    if (act === 'retry') { load(); return; }
    if (act === 'more') { state.visible += 50; paint(); return; }
    if (act === 'all-bb') { delete state.filters.bien_ban_id; delete state.filters.so_bb; kept = { ...state.filters }; state.visible = 50; paint(); el.querySelector('[name="q"]')?.focus(); return; }
    if (act === 'undo') { state.draft = draftOf(g); state.notice = ''; paint(); return; }
    if ((act === 'reissue' || act === 'state') && changed(state.draft, g)) {
      setNotice('Có thay đổi chưa lưu ở số giấy, hiệu lực hoặc bản đã ký. Bấm Lưu hoặc Bỏ thay đổi trước.');
      showNotice();
      return;
    }
    if (act === 'cg-run') { issue(); return; }
    if (act === 'cg-stop') { state.bulk.stop = true; b.disabled = true; b.textContent = 'Đang dừng…'; return; }
    if (act === 'cg-sent') {
      const ids = state.list.filter((x) => x.bien_ban_id === b.dataset.id && certStatus(x) === 'soan').map((x) => x.id);
      run(b, async () => {
        await call('giaycn.trangthai', { ids, trang_thai: 'cho_so' });
        await reload(`Đã chuyển ${ids.length} giấy sang chờ số.`);
      });
      return;
    }
    if (act === 'state') {
      run(b, async () => {
        await call('giaycn.trangthai', { ids: [g.id], trang_thai: b.dataset.v });
        await reload(b.dataset.v === 'cho_so' ? 'Giấy đang chờ số. Có số thì ghi vào ô Số giấy hoặc nạp PDF đã ký.' : 'Giấy đã về trạng thái đang soạn.');
      });
      return;
    }
    if (act === 'reissue') {
      if (!confirm(`Cấp lại giấy của sào ${g.ma_hieu}?${g.so_giay ? ` Số ${g.so_giay} sẽ bị bỏ và giấy mới phải ký lại.` : ' File hiện tại được thay bằng file mới.'}`)) return;
      run(b, async () => {
        setNotice('Đang tạo giấy mới…');
        const [bb, tpl] = await Promise.all([call('bienban.get', { id: g.bien_ban_id }), call('template.get', { loai_bb: 'GCN_SAO' })]);
        const item = (bb.items || []).find((i) => i.dung_cu_id === g.dung_cu_id && i.ket_qua === 'dat');
        if (!item) throw new Error('Sào này không đạt hoặc không còn trong biên bản, không cấp lại được.');
        const giay = { hieu_luc_den: g.hieu_luc_den || certValidUntil(bb, item) };
        const bytes = await generateGiayCnDocx(bb, item, giay, tpl);
        await call('giaycn.reissue', { id: g.id, ...giay, base64: bytesToBase64(bytes) });
        await reload('Đã cấp lại giấy, đang ở trạng thái Đang soạn. Đưa file mới lên D-Office để ký.');
      });
      return;
    }
    if (act === 'delete') {
      if (!confirm(`Xóa giấy chứng nhận ${g.so_giay ? `số ${g.so_giay} ` : ''}của sào ${g.ma_hieu}? Sào sẽ trở lại chưa có giấy.`)) return;
      run(b, async () => {
        await call('giaycn.delete', { id: g.id });
        flash = `Đã xóa giấy chứng nhận của sào ${g.ma_hieu}.`;
        location.hash = '#/giay-cn';
      });
    }
  });

  bindRange(el, (patch) => { Object.assign(state.filters, patch); kept = { ...state.filters }; state.visible = 50; repaintAround(el, wrap(listMarkup(state, user, today))); });

  el.addEventListener('input', (e) => {
    const t = e.target;
    if (t.name === 'q') {
      state.filters.q = t.value; kept = { ...state.filters }; state.visible = 50;
      el.querySelector('[data-results]').innerHTML = resultsMarkup(state, today);
      return;
    }
    if (t.closest('[data-form="gcn"]') && t.name in state.draft) state.draft[t.name] = t.value;
  });

  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'cap_giay' || t.name === 'hien_het') {
      const { bulk } = state;
      if (t.name === 'hien_het') bulk.all = t.checked; else if (t.checked) bulk.pick.add(t.value); else bulk.pick.delete(t.value);
      paint();
      el.querySelector(t.name === 'hien_het' ? '[name="hien_het"]' : `[name="cap_giay"][value="${CSS.escape(t.value)}"]`)?.focus();
      return;
    }
    if (t.matches('.gcn-filters select')) { state.filters[t.name] = t.value; kept = { ...state.filters }; state.visible = 50; paint(); return; }
    if (t.matches('[data-signed-file]') && t.files?.[0]) {
      const file = t.files[0];
      run(null, async () => {
        if (file.size > MAX_PDF) throw new Error('File PDF lớn hơn 15 MB.');
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (String.fromCharCode(...bytes.slice(0, 4)) !== '%PDF') throw new Error('File này không phải PDF.');
        setNotice(`Đang đọc ${file.name}…`);
        let r = {};
        try { r = await readSignedPdf(bytes.slice()); } catch { /* không đọc được chữ trong ô ký: người dùng nhập tay */ }
        state.draft.base64 = bytesToBase64(bytes);
        if (r.so) state.draft.so_giay = r.so;
        state.draft.info = `${file.name}: ${r.so ? `đọc được số ${r.so}${r.ngay ? `, ký ngày ${fmtDate(r.ngay)}` : ''}` : 'không thấy số, nhập tay'}${r.signed ? '' : '. Không thấy chữ ký số'}. Bấm Lưu để ghi.`;
        state.notice = '';
        paint();
        el.querySelector('[name="so_giay"]')?.focus();
      });
    }
  });

  el.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-form="gcn"]')) return;
    e.preventDefault();
    const { cert: g, draft: d } = state;
    const so = d.so_giay.trim();
    run(e.submitter, async () => {
      const payload = { id: g.id, so_giay: so, hieu_luc_den: d.hieu_luc_den, ...(d.base64 ? { base64: d.base64 } : {}) };
      try { await call('giaycn.save', payload); } catch (err) {
        if (err?.code !== 'TRUNG_SO') throw err;
        if (!confirm(`${err.message} Vẫn lưu số này?`)) return;
        await call('giaycn.save', { ...payload, trung_ok: true });
      }
      const stale = d.hieu_luc_den !== g.hieu_luc_den && !d.base64 && hasFile(g);
      await reload(`Đã lưu.${stale ? ' Ngày hiệu lực in trên file cũ chưa đổi: cần file mới thì bấm Cấp lại giấy.' : ''}`);
    }, e.target.querySelector('[role="alert"]'));
  });

  onCompactChange(el, () => { if (!params.id && !cap && state.list.length) paint(); });
  el.addEventListener('mf-clear', () => { state.filters = { q: state.filters.q }; kept = { ...state.filters }; state.visible = 50; paint(); });
  load();
}
