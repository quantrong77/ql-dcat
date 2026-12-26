// Tra cứu tiêu chuẩn theo loại dụng cụ. Mọi người xem, mở file; Quản trị nạp, sửa, xóa.
import { escapeHtml as esc } from '../util/html.js';
import { fmtDate } from './thietbi.js';
import { base64ToBytes, bytesToBase64 } from '../docgen/index.js';
import { pageSkeleton } from '../components/skeleton.js';

const PDF = 'application/pdf';
const MAX_BYTES = 15 * 1024 * 1024;

export function fileSize(n = 0) {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Lọc theo loại và từ khóa (tên, số hiệu, ghi chú, tên file), không phân biệt dấu. */
export function filterStandards(list = [], loai = '', q = '') {
  const words = norm(q).split(/\s+/).filter(Boolean);
  return list.filter((s) => (!loai || (s.loai || []).includes(loai))
    && words.every((w) => norm(`${s.ten} ${s.so_hieu} ${s.ghi_chu} ${s.file_ten}`).includes(w)));
}

/** Nhóm theo loại dụng cụ theo thứ tự danh mục; một tiêu chuẩn có thể nằm ở nhiều nhóm. */
export function groupByLoai(list = [], loaiDc = []) {
  return loaiDc.map((l) => ({ loai: l, items: list.filter((s) => (s.loai || []).includes(l.ma)) }));
}

function itemMarkup(s, dm, isAdmin) {
  const isPdf = s.mime === PDF;
  const types = (s.loai || []).map((ma) => (dm.loaiDc || []).find((l) => l.ma === ma)?.ten || ma);
  return `<li class="tc-item">
    <span class="tc-kind tc-kind-${isPdf ? 'pdf' : 'docx'}" aria-hidden="true">${isPdf ? 'PDF' : 'DOCX'}</span>
    <div class="tc-body">
      <strong class="tc-name">${esc(s.ten)}</strong>
      ${s.so_hieu ? `<span class="tc-code">${esc(s.so_hieu)}</span>` : ''}
      ${s.ghi_chu ? `<p class="tc-note">${esc(s.ghi_chu)}</p>` : ''}
      <span class="tc-meta">Áp dụng: ${esc(types.join(', '))} · ${esc(fileSize(s.kich_thuoc))}${s.ngay_nap ? ` · nạp ${fmtDate(String(s.ngay_nap).slice(0, 10))}` : ''}</span>
    </div>
    <div class="tc-actions">
      <button class="btn btn-primary" type="button" data-act="open" data-id="${esc(s.id)}">${isPdf ? 'Mở' : 'Tải về'}</button>
      ${isAdmin ? `<button class="btn btn-secondary" type="button" data-act="edit" data-id="${esc(s.id)}">Sửa</button>
      <button class="btn btn-secondary bb-danger" type="button" data-act="delete" data-id="${esc(s.id)}">Xóa</button>` : ''}
    </div>
  </li>`;
}

function formMarkup(state) {
  const s = state.editing || {};
  const editing = Boolean(s.id);
  const chosen = new Set(editing ? s.loai : state.loai ? [state.loai] : []);
  return `<form class="admin-form tc-form" data-form="tc">
    <h2>${editing ? 'Sửa tiêu chuẩn' : 'Nạp tiêu chuẩn'}</h2>
    <label>File tiêu chuẩn (.pdf hoặc .docx, tối đa 15 MB)<input type="file" name="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"${editing ? '' : ' required'}>
      ${editing ? `<span class="muted">Đang dùng: ${esc(s.file_ten)}. Chọn file khác nếu muốn thay.</span>` : ''}</label>
    <label>Tên tiêu chuẩn<input name="ten" required maxlength="200" value="${esc(s.ten || '')}"></label>
    <label>Số hiệu (nếu có)<input name="so_hieu" maxlength="80" placeholder="Ví dụ: TCVN 8084:2009" value="${esc(s.so_hieu || '')}"></label>
    <fieldset class="tc-loai"><legend>Áp dụng cho loại dụng cụ</legend>
      ${(state.dm.loaiDc || []).map((l) => `<label class="admin-check"><input type="checkbox" name="loai" value="${esc(l.ma)}"${chosen.has(l.ma) ? ' checked' : ''}> ${esc(l.ten)}</label>`).join('')}
    </fieldset>
    <label>Ghi chú<textarea name="ghi_chu" maxlength="500" placeholder="Phạm vi áp dụng, mục cần chú ý…">${esc(s.ghi_chu || '')}</textarea></label>
    <div role="alert"></div>
    <div class="admin-form-actions"><button class="btn btn-primary" type="submit">${editing ? 'Lưu' : 'Nạp tiêu chuẩn'}</button><button class="btn btn-secondary" type="button" data-act="cancel">Hủy</button></div>
  </form>`;
}

export function pageMarkup(state, isAdmin) {
  const loaiDc = state.dm.loaiDc || [];
  const shown = filterStandards(state.list, state.loai, state.q);
  const chip = (ma, label, n) => `<button type="button" class="tc-chip" data-loai="${esc(ma)}" aria-pressed="${state.loai === ma}">${esc(label)}<span>${n}</span></button>`;
  const groups = groupByLoai(shown, state.loai ? loaiDc.filter((l) => l.ma === state.loai) : loaiDc).filter((g) => state.loai || g.items.length);
  const body = !state.list.length
    ? `<p class="tc-empty">Chưa có tiêu chuẩn nào.${isAdmin ? ' Bấm <strong>Nạp tiêu chuẩn</strong> để thêm file PDF hoặc DOCX.' : ' Liên hệ Quản trị để được bổ sung.'}</p>`
    : !groups.length || groups.every((g) => !g.items.length)
      ? `<p class="tc-empty">Không có tiêu chuẩn phù hợp${state.q ? ` với "${esc(state.q)}"` : ''}.</p>`
      : groups.map((g) => `<section class="tc-group" aria-labelledby="tc-${esc(g.loai.ma)}">
          <h2 id="tc-${esc(g.loai.ma)}">${esc(g.loai.ten)} <span class="muted">· ${g.items.length} tiêu chuẩn</span></h2>
          ${g.items.length ? `<ul class="tc-list">${g.items.map((s) => itemMarkup(s, state.dm, isAdmin)).join('')}</ul>` : '<p class="tc-empty">Chưa có tiêu chuẩn cho loại này.</p>'}
        </section>`).join('');
  return `<section class="page tc-page">
    <h1>Tra cứu tiêu chuẩn</h1>
    <p class="tc-lead">Tiêu chuẩn, quy trình thí nghiệm và kiểm định áp dụng cho từng loại dụng cụ.</p>
    <p role="status" class="tool-notice" data-notice>${esc(state.notice)}</p>
    <div class="tc-tools">
      <label class="tc-search">Tìm theo tên, số hiệu<input type="search" name="q" value="${esc(state.q)}" placeholder="Ví dụ: găng, TCVN 8084"></label>
      ${isAdmin ? '<button class="btn btn-primary" type="button" data-act="new">Nạp tiêu chuẩn</button>' : ''}
    </div>
    <div class="tc-chips" role="group" aria-label="Lọc theo loại dụng cụ">
      ${chip('', 'Tất cả loại', state.list.length)}${loaiDc.map((l) => chip(l.ma, l.ten, state.list.filter((s) => (s.loai || []).includes(l.ma)).length)).join('')}
    </div>
    <div data-tc-form>${state.formOpen ? formMarkup(state) : ''}</div>
    ${body}
  </section>`;
}

const readFile = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(new Uint8Array(r.result));
  r.onerror = () => reject(new Error('Không đọc được file.'));
  r.readAsArrayBuffer(file);
});

export function render(el, params = {}, { user = {}, call } = {}) {
  const isAdmin = (user.perms || []).includes('admin');
  const state = { list: [], dm: {}, loai: params.loai || '', q: '', notice: '', formOpen: false, editing: null, busy: false };
  const files = new Map();
  const paint = () => {
    const focus = document.activeElement?.name === 'q' ? document.activeElement.selectionStart : null;
    el.innerHTML = pageMarkup(state, isAdmin);
    if (focus !== null) { const q = el.querySelector('[name="q"]'); q.focus(); q.setSelectionRange(focus, focus); }
  };
  const setNotice = (t) => { state.notice = t; const n = el.querySelector('[data-notice]'); if (n) n.textContent = t; };

  const load = async () => {
    el.innerHTML = pageSkeleton('Tra cứu tiêu chuẩn', 'cards', 'Đang tải tiêu chuẩn…', 5);
    try {
      const [dm, list] = await Promise.all([call('danhmuc.get'), call('tieuchuan.list')]);
      state.dm = dm || {};
      state.list = list || [];
      paint();
    } catch (e) {
      el.innerHTML = `<section class="page"><h1>Tra cứu tiêu chuẩn</h1><p role="alert">${esc(e?.message || 'Không tải được danh sách tiêu chuẩn.')}</p><button class="btn btn-primary" type="button" data-act="retry">Thử lại</button></section>`;
    }
  };

  const openFile = async (s, btn) => {
    // Mở cửa sổ ngay khi bấm để trình duyệt không chặn, rồi đổ file vào sau.
    const win = s.mime === PDF ? window.open('', '_blank') : null;
    if (win) win.document.title = s.ten;
    btn.disabled = true;
    setNotice(`Đang tải ${s.file_ten}…`);
    try {
      if (!files.has(s.id)) files.set(s.id, await call('tieuchuan.file', { id: s.id }));
      const f = files.get(s.id);
      const url = URL.createObjectURL(new Blob([base64ToBytes(f.base64)], { type: f.mime }));
      if (win) win.location.href = url;
      else {
        const a = document.createElement('a');
        a.href = url; a.download = f.file_ten; document.body.appendChild(a); a.click(); a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setNotice('');
    } catch (e) {
      win?.close();
      setNotice(e?.message || 'Không mở được file tiêu chuẩn.');
    } finally { if (btn.isConnected) btn.disabled = false; }
  };

  el.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-loai]');
    if (chip) { state.loai = chip.dataset.loai; paint(); return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const s = state.list.find((x) => x.id === b.dataset.id);
    if (b.dataset.act === 'retry') { load(); return; }
    if (b.dataset.act === 'open' && s) { openFile(s, b); return; }
    if (b.dataset.act === 'new') { state.formOpen = true; state.editing = null; paint(); el.querySelector('[data-form="tc"] input')?.focus(); return; }
    if (b.dataset.act === 'edit' && s) { state.formOpen = true; state.editing = s; paint(); el.querySelector('[data-form="tc"]')?.scrollIntoView({ block: 'start' }); return; }
    if (b.dataset.act === 'cancel') { state.formOpen = false; state.editing = null; paint(); return; }
    if (b.dataset.act === 'delete' && s) {
      if (!confirm(`Xóa tiêu chuẩn "${s.ten}"? File trên Drive được chuyển vào thùng rác.`)) return;
      b.disabled = true;
      call('tieuchuan.delete', { id: s.id }).then((list) => { state.list = list || []; state.notice = `Đã xóa ${s.ten}.`; paint(); })
        .catch((err) => { b.disabled = false; setNotice(err?.message || 'Không xóa được tiêu chuẩn.'); });
    }
  });
  el.addEventListener('input', (e) => {
    if (e.target.name === 'q') { state.q = e.target.value; paint(); }
  });
  el.addEventListener('change', (e) => {
    const f = e.target;
    if (f.name !== 'file' || !f.files?.[0]) return;
    const ten = f.form.querySelector('[name="ten"]');
    if (ten && !ten.value.trim()) ten.value = f.files[0].name.replace(/\.(pdf|docx)$/i, '').replace(/[_]+/g, ' ').trim();
  });
  el.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!form.matches('[data-form="tc"]')) return;
    e.preventDefault();
    if (state.busy) return;
    const alertEl = form.querySelector('[role="alert"]');
    const fd = new FormData(form);
    const file = form.querySelector('[name="file"]').files?.[0];
    const payload = {
      id: state.editing?.id || undefined, ten: String(fd.get('ten') || '').trim(), so_hieu: String(fd.get('so_hieu') || '').trim(),
      loai: fd.getAll('loai').map(String), ghi_chu: String(fd.get('ghi_chu') || '').trim()
    };
    if (!payload.loai.length) { alertEl.textContent = 'Chọn ít nhất một loại dụng cụ áp dụng.'; return; }
    if (file) {
      if (!/\.(pdf|docx)$/i.test(file.name)) { alertEl.textContent = 'Chỉ nhận file .pdf hoặc .docx.'; return; }
      if (file.size > MAX_BYTES) { alertEl.textContent = 'File lớn hơn 15 MB.'; return; }
    }
    const btn = form.querySelector('[type="submit"]');
    state.busy = true; btn.disabled = true; alertEl.textContent = file ? 'Đang tải file lên…' : 'Đang lưu…';
    try {
      if (file) { payload.file_ten = file.name; payload.base64 = bytesToBase64(await readFile(file)); }
      state.list = (await call('tieuchuan.save', payload)) || [];
      if (payload.id) files.delete(payload.id);
      state.notice = `Đã lưu ${payload.ten}.`;
      state.formOpen = false; state.editing = null;
      paint();
    } catch (err) {
      alertEl.textContent = err?.message || 'Không lưu được tiêu chuẩn.';
      btn.disabled = false;
    } finally { state.busy = false; }
  });
  load();
}
