import { escapeHtml } from '../util/html.js';

const STATUS = { dang_dung: 'Đang sử dụng', chua_tn: 'Chưa thí nghiệm', khong_dat: 'Không đạt', hu_hong: 'Hư hỏng', da_huy: 'Đã hủy' };
const DAY = 86400000;
const CHANGE_LABEL = { cap_moi: 'Cấp mới', hu_hong: 'Hư hỏng', dieu_chuyen: 'Điều chuyển', huy: 'Hủy', khoi_phuc: 'Đưa lại sử dụng' };
const BB_LABEL = { BBTN_GUB: 'BBTN găng, ủng, bút', BBTN_THAM: 'BBTN thảm', BBTN_GHE: 'BBTN ghế', BBTN_DAY: 'BBTN dây an toàn', BBKD_SAO: 'BBKĐ sào' };
/** Ngày hôm nay theo giờ máy người dùng (Việt Nam), dạng yyyy-MM-dd. */
export const localToday = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fmtDate = (iso) => {
  if (!iso) return '';
  const match = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
};
export const normalizeText = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
const dueDays = (iso, today) => iso ? Math.round((Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY) : null;
export function filterTools(tools = [], filters = {}, today = localToday()) {
  const q = normalizeText(filters.q || filters.search || '');
  return tools.filter((t) => {
    if (t.trang_thai === 'da_huy' && !filters.showCanceled) return false;
    if (q && ![t.ma_hieu, t.vi_tri, t.hieu, t.so_seri].some((v) => normalizeText(v).includes(q))) return false;
    if (filters.donVi && t.don_vi_ql !== filters.donVi) return false;
    if (filters.loai && t.loai !== filters.loai) return false;
    if (filters.trangThai && t.trang_thai !== filters.trangThai) return false;
    const days = dueDays(t.ngay_tn_tiep, today);
    if (filters.due === 'qua_han' && !(t.trang_thai !== 'da_huy' && days < 0)) return false;
    if (filters.due === 'sap_han' && !(t.trang_thai !== 'da_huy' && days >= 0 && days <= 30)) return false;
    if (filters.summary && filters.summary !== 'tong' && filters.summary !== 'sap_han' && filters.summary !== 'qua_han' && t.trang_thai !== filters.summary) return false;
    if (filters.summary === 'qua_han' && !(t.trang_thai !== 'da_huy' && days < 0)) return false;
    if (filters.summary === 'sap_han' && !(t.trang_thai !== 'da_huy' && days >= 0 && days <= 30)) return false;
    return true;
  });
}
export function summarize(tools = [], today = localToday()) {
  const out = { tong: tools.length, dang_dung: 0, chua_tn: 0, khong_dat: 0, hu_hong: 0, da_huy: 0, qua_han: 0, sap_han: 0 };
  tools.forEach((t) => { if (t.trang_thai in out) out[t.trang_thai]++; const d = dueDays(t.ngay_tn_tiep, today); if (t.trang_thai !== 'da_huy' && d < 0) out.qua_han++; if (t.trang_thai !== 'da_huy' && d >= 0 && d <= 30) out.sap_han++; });
  return out;
}
export function sortTools(tools = [], key = '', dir = 'asc', names = {}) {
  const field = key || 'don_vi_ql'; const sign = dir === 'desc' ? -1 : 1;
  return [...tools].sort((a, b) => {
    const av = field === 'don_vi_ql' ? names.units?.[a.don_vi_ql] || a.don_vi_ql : field === 'loai' ? names.types?.[a.loai] || a.loai : a[field];
    const bv = field === 'don_vi_ql' ? names.units?.[b.don_vi_ql] || b.don_vi_ql : field === 'loai' ? names.types?.[b.loai] || b.loai : b[field];
    return String(av ?? '').localeCompare(String(bv ?? ''), 'vi', { numeric: true }) * sign;
  });
}
export function statusLabel(code) { return STATUS[code] || String(code || ''); }
const statusClass = (s) => s === 'dang_dung' ? 'pass' : ['khong_dat', 'da_huy'].includes(s) ? 'fail' : 'warn';
export function renderToolRows(tools = [], danhMuc = {}) {
  const units = Object.fromEntries((danhMuc.donViQl || []).map((x) => [x.ma, x.ten]));
  const types = Object.fromEntries((danhMuc.loaiDc || []).map((x) => [x.ma, x.ten]));
  return tools.map((t) => `<tr data-tool-id="${escapeHtml(t.id)}" tabindex="0"><td>${escapeHtml(t.ma_hieu)}</td><td>${escapeHtml(types[t.loai] || t.loai)}</td><td>${escapeHtml(units[t.don_vi_ql] || t.don_vi_ql)}</td><td>${escapeHtml(t.vi_tri)}</td><td>${fmtDate(t.ngay_tn_gan_nhat)}</td><td>${fmtDate(t.ngay_tn_tiep)}${dueDays(t.ngay_tn_tiep, localToday()) < 0 ? ' <strong>Quá hạn</strong>' : ''}</td><td><span class="tool-status tool-${statusClass(t.trang_thai)}">${escapeHtml(statusLabel(t.trang_thai))}</span></td></tr>`).join('');
}
export function actionsFor(tool, perms = []) { if (!tool || tool.trang_thai === 'da_huy') return []; const a = []; if (perms.includes('dungcu.write')) a.push('sua'); if (perms.includes('biendong.write')) { a.push('hu_hong', 'dieu_chuyen', 'huy'); if (tool.trang_thai === 'hu_hong') a.push('khoi_phuc'); } return a; }

const esc = escapeHtml;
function detailMarkup(detail, danhMuc, user) {
  const t = detail.dungCu || {}; const types = Object.fromEntries((danhMuc.loaiDc || []).map(x => [x.ma, x.ten])); const units = Object.fromEntries([...(danhMuc.donViQlTatCa || []), ...(danhMuc.donViQl || [])].map(x => [x.ma, x.ten]));
  const link = (value) => String(value || '').startsWith('https://') ? `<a href="${esc(value)}" target="_blank" rel="noopener">Mở PDF</a>` : esc(value || '');
  const results = (detail.ketQua || []).map((r) => `<article><h3>${fmtDate(r.bien_ban?.ngay_tn)} · ${esc(r.bien_ban?.so_bb || 'Chưa có số')}</h3><p>${esc(BB_LABEL[r.bien_ban?.loai_bb] || r.bien_ban?.loai_bb)} · <strong>${r.ket_qua === 'dat' ? 'Đạt' : 'Không đạt'}</strong> ${esc(r.nguyen_nhan || '')} ${link(r.bien_ban?.file_pdf)}</p><p>${[['Kiểm tra ngoài',r.kiem_tra_ngoai],['R trước',r.r_truoc],['R sau',r.r_sau],['Điện áp/thời gian',r.dien_ap_thoi_gian],['Dòng rò',r.dong_ro]].filter(x=>x[1] != null && x[1] !== '').map(x=>`${esc(x[0])}: ${esc(x[1])}`).join(' · ')}</p></article>`).join('') || '<p class="muted">Chưa có kết quả thí nghiệm.</p>';
  const certs = (detail.giayCn || []).map(x => `<li>${esc(x.so_giay)} · hiệu lực đến ${fmtDate(x.hieu_luc_den)} ${link(x.file_pdf || x.file_docx)}</li>`).join('');
  const changes = (detail.bienDong || []).map(x => `<li>${fmtDate(x.ngay)} · ${esc(CHANGE_LABEL[x.loai] || x.loai)} · ${esc(units[x.tu_don_vi] || x.tu_don_vi || '')} → ${esc(units[x.den_don_vi] || x.den_don_vi || '')} ${esc(x.ghi_chu || '')}</li>`).join('');
  const actions = actionsFor(t, user.perms || []);
  return `<h2>${esc(t.ma_hieu)}</h2><button class="btn btn-secondary" type="button" data-action="close">Đóng</button><dl class="tool-detail-dl">${[['Đơn vị',units[t.don_vi_ql]||t.don_vi_ql],['Vị trí',t.vi_tri],['Loại',types[t.loai]||t.loai],['Cấp kV',t.cap_kv],['Hiệu',t.hieu],['Kiểu',t.kieu],['Năm sản xuất',t.nam_sx],['Số seri',t.so_seri],['Trạng thái',statusLabel(t.trang_thai)]].filter(([,v])=>v!==''&&v!=null).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><h3>Lịch sử thí nghiệm</h3>${results}${certs ? `<h3>Giấy chứng nhận</h3><ul>${certs}</ul>` : ''}<h3>Biến động</h3><ul>${changes || '<li>Chưa có biến động.</li>'}</ul><div class="tool-actions">${actions.map(a=>`<button class="btn btn-secondary" type="button" data-action="${a}">${({sua:'Sửa thông tin',hu_hong:'Báo hư hỏng',dieu_chuyen:'Điều chuyển',huy:'Hủy dụng cụ',khoi_phuc:'Đưa lại sử dụng'})[a]}</button>`).join('')}</div><div data-detail-form></div>`;
}
const today = () => localToday();
export function render(el, params = {}, { user = {}, call } = {}) {
  const state = { tools: [], danhMuc: {}, filters: { donVi: params.donVi || '' }, detail: null, visible: 100, sort: '', dir: 'asc', notice: '', editing: null, removeAfterClose: false };
  const renderList = () => {
    const filtered = filterTools(state.tools, state.filters, today()); const names = { units: Object.fromEntries((state.danhMuc.donViQl||[]).map(x=>[x.ma,x.ten])), types: Object.fromEntries((state.danhMuc.loaiDc||[]).map(x=>[x.ma,x.ten])) };
    const sorted = sortTools(filtered, state.sort || 'don_vi_ql', state.dir, names); const s = summarize(filtered, today());
    el.innerHTML = `<section class="page tool-page"><h1>Dụng cụ an toàn</h1><p role="status" class="tool-notice">${esc(state.notice)}</p><div class="tool-summary">${[['tong','Tổng số'],['dang_dung','Đang sử dụng'],['chua_tn','Chưa thí nghiệm'],['khong_dat','Không đạt'],['hu_hong','Hư hỏng'],['da_huy','Đã hủy'],['qua_han','Quá hạn thí nghiệm'],['sap_han','Đến hạn trong 30 ngày']].map(([k,l])=>`<button type="button" data-summary="${k}" aria-pressed="${state.filters.summary===k}"><span>${l}</span><strong>${s[k]}</strong></button>`).join('')}</div><div class="tool-filters"><label>Tìm kiếm<input name="q" type="search" value="${esc(state.filters.q||'')}"></label><label>Đơn vị<select name="donVi"><option value="">Tất cả đơn vị</option>${(state.danhMuc.donViQl||[]).map(x=>`<option value="${esc(x.ma)}"${state.filters.donVi===x.ma?' selected':''}>${esc(x.ten)} (${esc(x.truc_thuoc||'')})</option>`).join('')}</select></label><label>Loại<select name="loai"><option value="">Tất cả loại</option>${(state.danhMuc.loaiDc||[]).map(x=>`<option value="${esc(x.ma)}"${state.filters.loai===x.ma?' selected':''}>${esc(x.ten)}</option>`).join('')}</select></label><label>Trạng thái<select name="trangThai"><option value="">Tất cả trạng thái</option>${Object.entries(STATUS).map(([k,v])=>`<option value="${k}"${state.filters.trangThai===k?' selected':''}>${v}</option>`).join('')}</select></label><label class="tool-check"><input type="checkbox" name="showCanceled"${state.filters.showCanceled?' checked':''}> Hiện cả dụng cụ đã hủy</label></div>${(user.perms||[]).includes('dungcu.write')?'<button class="btn btn-primary" data-action="add" type="button">Thêm dụng cụ</button>':''}<div data-tool-form></div><div class="admin-table-wrap"><table class="admin-table tool-table"><thead><tr><th>Mã hiệu <button data-sort="ma_hieu" type="button">↕</button></th><th>Loại</th><th>Đơn vị</th><th>Vị trí</th><th>Lần TN gần nhất</th><th>Hạn TN tiếp <button data-sort="ngay_tn_tiep" type="button">↕</button></th><th>Trạng thái</th></tr></thead><tbody>${renderToolRows(sorted.slice(0,state.visible),state.danhMuc)||'<tr><td colspan="7">Không có dụng cụ phù hợp.</td></tr>'}</tbody></table></div>${sorted.length>state.visible?'<button class="btn btn-secondary" data-action="more" type="button">Xem thêm 100</button>':''}<aside class="tool-detail" data-detail${state.detail?' data-open="true"':''} tabindex="-1" aria-label="Chi tiết dụng cụ">${state.detail?detailMarkup(state.detail,state.danhMuc,user):''}</aside></section>`;
  };
  const load = async () => { el.innerHTML='<section class="page"><h1>Dụng cụ an toàn</h1><p role="status">Đang tải…</p></section>'; try { const [d,l]=await Promise.all([call('danhmuc.get'),call('dungcu.list')]); state.danhMuc=d||{};state.tools=l||[]; renderList(); } catch(e) { el.innerHTML=`<section class="page"><h1>Dụng cụ an toàn</h1><p role="alert">${esc(e?.message||'Không tải được dữ liệu.')}</p><button class="btn btn-primary" data-action="retry">Thử lại</button></section>`; } };
  const open = async (id) => { try { state.detail=await call('dungcu.detail',{id}); renderList(); el.querySelector('[data-detail]')?.focus(); } catch(e) { state.notice=e?.message||'Không tải được chi tiết.';renderList(); } };
  el.addEventListener('click', async (e) => { const row=e.target.closest('[data-tool-id]'); if(row){await open(row.dataset.toolId);return;} const b=e.target.closest('[data-action],[data-summary],[data-sort]');if(!b)return;
    if(b.dataset.summary){state.filters.summary=state.filters.summary===b.dataset.summary?'':b.dataset.summary;renderList();return;}
    if(b.dataset.sort){state.dir=state.sort===b.dataset.sort&&state.dir==='asc'?'desc':'asc';state.sort=b.dataset.sort;renderList();return;}
    if(b.dataset.action==='retry'){load();return;} if(b.dataset.action==='more'){state.visible+=100;renderList();return;} if(b.dataset.action==='close'){if(state.removeAfterClose&&state.detail?.dungCu)state.tools=state.tools.filter(x=>x.id!==state.detail.dungCu.id);state.removeAfterClose=false;state.detail=null;renderList();return;}
    if(b.dataset.action==='add'||b.dataset.action==='sua'){state.editing=b.dataset.action==='sua'?state.detail?.dungCu:null; showToolForm();return;}
    if(['hu_hong','dieu_chuyen','huy','khoi_phuc'].includes(b.dataset.action)){showChangeForm(b.dataset.action);return;}
  });
  const showChangeForm=(action)=>{const c=el.querySelector('[data-detail-form]');if(!c)return;const units=state.danhMuc.donViQlTatCa||[];c.innerHTML=`<form class="admin-form" data-form="change"><h3>${action==='dieu_chuyen'?'Điều chuyển':action==='huy'?'Hủy dụng cụ':action==='hu_hong'?'Báo hư hỏng':'Đưa lại sử dụng'}</h3><label>Ngày<input type="date" name="ngay" value="${today()}" max="${today()}" required></label>${action==='dieu_chuyen'?`<label>Đơn vị nhận<select name="den_don_vi" required><option value="">Chọn đơn vị</option>${units.filter(x=>x.ma!==state.detail.dungCu.don_vi_ql).map(x=>`<option value="${esc(x.ma)}">${esc(x.ten)}</option>`).join('')}</select></label>`:''}<label>Ghi chú${['hu_hong','huy'].includes(action)?' (bắt buộc)':''}<textarea name="ghi_chu"${['hu_hong','huy'].includes(action)?' required':''}></textarea></label>${action==='huy'?'<label class="admin-check"><input name="xac_nhan" type="checkbox" required> Tôi xác nhận hủy dụng cụ này</label>':''}<div role="alert"></div><button class="btn btn-primary" type="submit">Lưu</button><button class="btn btn-secondary" type="button" data-action="cancel-form">Hủy</button><input type="hidden" name="loai" value="${action}"></form>`;};
  const showToolForm=()=>{const c=state.detail?el.querySelector('[data-detail-form]'):el.querySelector('[data-tool-form]');if(!c)return;const t=state.editing||{};const edit=!!state.editing; c.innerHTML=`<form class="admin-form" data-form="tool"><h2>${edit?'Sửa dụng cụ':'Thêm dụng cụ'}</h2>${edit?`<p>Đơn vị: ${esc((state.danhMuc.donViQl||[]).find(x=>x.ma===t.don_vi_ql)?.ten||t.don_vi_ql)}</p>`:`<label>Đơn vị<select required name="don_vi_ql">${(state.danhMuc.donViQl||[]).map(x=>`<option value="${esc(x.ma)}">${esc(x.ten)}</option>`).join('')}</select></label>`}<label>Loại<select name="loai">${(state.danhMuc.loaiDc||[]).map(x=>`<option value="${esc(x.ma)}"${t.loai===x.ma?' selected':''}>${esc(x.ten)}</option>`).join('')}</select></label>${[['ma_hieu','Mã hiệu'],['vi_tri','Vị trí'],['cap_kv','Cấp điện áp (kV)'],['hieu','Hiệu'],['kieu','Kiểu'],['nam_sx','Năm SX'],['so_seri','Số seri']].map(([n,l])=>`<label>${l}<input name="${n}" value="${esc(t[n]||'')}"${n==='ma_hieu'?' required':''}></label>`).join('')}<label>Ghi chú<textarea name="ghi_chu"></textarea></label><div role="alert"></div><button class="btn btn-primary" type="submit">Lưu</button><button class="btn btn-secondary" type="button" data-action="cancel-form">Hủy</button><input type="hidden" name="id" value="${esc(t.id||'')}"></form>`;};
  el.addEventListener('keydown',e=>{const row=e.target.closest?.('[data-tool-id]');if(row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open(row.dataset.toolId);return;}if(e.key==='Escape'&&state.detail){if(state.removeAfterClose&&state.detail?.dungCu)state.tools=state.tools.filter(x=>x.id!==state.detail.dungCu.id);state.removeAfterClose=false;state.detail=null;renderList();}});
  el.addEventListener('change',e=>{if(e.target.matches('.tool-filters [name]')){state.filters[e.target.name]=e.target.type==='checkbox'?e.target.checked:e.target.value;if(e.target.name==='donVi'){history.replaceState(null,'',`#/thiet-bi${e.target.value?`/${encodeURIComponent(e.target.value)}`:''}`);}state.visible=100;renderList();}});
  el.addEventListener('input',e=>{if(e.target.name==='q'){state.filters.q=e.target.value;renderList();const input=el.querySelector('[name="q"]');input?.focus();input?.setSelectionRange(input.value.length,input.value.length);}});
  el.addEventListener('click',e=>{if(e.target.closest('[data-action="cancel-form"]')){e.preventDefault();e.target.closest('form')?.remove();}});
  el.addEventListener('submit',async e=>{const form=e.target;if(!form.matches('[data-form]'))return;e.preventDefault();const alert=form.querySelector('[role="alert"]'),submit=form.querySelector('[type="submit"]');submit.disabled=true;alert.textContent='';const d=new FormData(form);try{if(form.dataset.form==='change'){const loai=d.get('loai'),payload={dung_cu_id:state.detail.dungCu.id,loai,ngay:d.get('ngay'),ghi_chu:String(d.get('ghi_chu')||'').trim()};if(loai==='dieu_chuyen')payload.den_don_vi=d.get('den_don_vi');if(loai==='huy'&&!d.has('xac_nhan'))throw new Error('Hãy xác nhận hủy dụng cụ.');state.detail=await call('biendong.save',payload);const unit=(state.danhMuc.donViQlTatCa||[]).find(x=>x.ma===payload.den_don_vi);state.notice=loai==='dieu_chuyen'?`Đã ghi điều chuyển sang ${unit?.ten||payload.den_don_vi}.`:'Đã ghi biến động.';state.removeAfterClose=loai==='dieu_chuyen'&&user.scope!=='*'&&Array.isArray(user.scope)&&!user.scope.includes(payload.den_don_vi);}else{const payload={};for(const k of ['don_vi_ql','vi_tri','ma_hieu','loai','cap_kv','hieu','kieu','nam_sx','so_seri','ghi_chu'])if(d.has(k))payload[k]=String(d.get(k)||'').trim();if(d.get('id'))payload.id=d.get('id');state.detail=await call('dungcu.save',payload);if(!payload.id)state.tools.push(state.detail.dungCu);}state.tools=state.tools.map(x=>x.id===state.detail.dungCu?.id?state.detail.dungCu:x);if(state.detail?.dungCu)state.detail={...state.detail,dungCu:{...state.detail.dungCu,don_vi_ql:state.detail.dungCu.don_vi_ql||state.detail.dungCu.don_vi}};renderList();}catch(err){alert.textContent=err?.message||'Không lưu được.';submit.disabled=false;}});
  load();
}
