// Dựng lại bảng trong PDF từ đường kẻ và tọa độ chữ (pdf.js), trả về cùng dạng với docxContent: bảng → dòng → ô.
// Ô gộp: chữ nằm ở ô đầu, các ô còn lại để trống. PDF chụp/scan không có lớp chữ thì không đọc được.

const TOL = 3; // điểm PDF: hai đường kẻ cách nhau ít hơn mức này coi là một
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** Đường kẻ ngang (h: y, a..b theo x) và dọc (v: x, a..b theo y) được vẽ trên trang. base: ma trận về hệ tọa độ màn hình. */
export function rulings(opList, OPS, base) {
  const h = []; const v = [];
  let m = base; const stack = []; let path = [];
  const line = (p, q) => {
    const dx = Math.abs(p[0] - q[0]); const dy = Math.abs(p[1] - q[1]);
    if (dy <= 1 && dx > 1) h.push({ at: (p[1] + q[1]) / 2, a: Math.min(p[0], q[0]), b: Math.max(p[0], q[0]) });
    else if (dx <= 1 && dy > 1) v.push({ at: (p[0] + q[0]) / 2, a: Math.min(p[1], q[1]), b: Math.max(p[1], q[1]) });
  };
  const paint = (stroked) => {
    path.forEach((s) => {
      if (s.length === 2) { if (stroked) line(s[0], s[1]); return; }
      const [x0, y0, x1, y1] = s;
      const w = x1 - x0; const t = y1 - y0;
      // Word vẽ đường kẻ bằng hình chữ nhật tô rất mảnh.
      if (t <= TOL && w > t) h.push({ at: (y0 + y1) / 2, a: x0, b: x1 });
      else if (w <= TOL && t > w) v.push({ at: (x0 + x1) / 2, a: y0, b: y1 });
      else if (stroked) { line([x0, y0], [x1, y0]); line([x0, y1], [x1, y1]); line([x0, y0], [x0, y1]); line([x1, y0], [x1, y1]); }
    });
    path = [];
  };
  const box = (x, y, w, t) => {
    const p = at(m, x, y); const q = at(m, x + w, y + t);
    path.push([Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]);
  };
  const strokes = new Set([OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
  const fills = new Set([OPS.fill, OPS.eoFill]);
  opList.fnArray.forEach((fn, i) => {
    const args = opList.argsArray[i];
    if (fn === OPS.save) stack.push(m);
    else if (fn === OPS.restore) m = stack.pop() || base;
    else if (fn === OPS.transform) m = mul(m, args);
    else if (fn === OPS.paintFormXObjectBegin) { stack.push(m); if (args[0]) m = mul(m, args[0]); } else if (fn === OPS.paintFormXObjectEnd) m = stack.pop() || base;
    else if (fn === OPS.constructPath) {
      const [ops, c] = args;
      let k = 0; let cur = null; let first = null; let poly = [];
      // Đường khép kín bốn cạnh (hình chữ nhật vẽ bằng moveTo/lineTo) coi như hình chữ nhật.
      const end = () => {
        const xs = poly.map((p) => p[0]); const ys = poly.map((p) => p[1]);
        const thin = poly.length >= 4 && Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) <= TOL;
        if (thin) path.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
        else for (let j = 1; j < poly.length; j++) path.push([poly[j - 1], poly[j]]);
        poly = [];
      };
      ops.forEach((op) => {
        if (op === OPS.rectangle) { end(); box(c[k], c[k + 1], c[k + 2], c[k + 3]); k += 4; } else if (op === OPS.moveTo) { end(); cur = at(m, c[k], c[k + 1]); first = cur; poly = [cur]; k += 2; } else if (op === OPS.lineTo) { cur = at(m, c[k], c[k + 1]); poly.push(cur); k += 2; } else if (op === OPS.closePath) { if (first) poly.push(first); } else if (op === OPS.curveTo) { end(); k += 6; } else if (op === OPS.curveTo2 || op === OPS.curveTo3) { end(); k += 4; }
      });
      end();
    } else if (strokes.has(fn)) paint(true);
    else if (fills.has(fn)) paint(false);
    else if (fn === OPS.endPath) path = [];
  });
  return { h, v };
}

const cluster = (vals) => {
  const out = [];
  [...vals].sort((a, b) => a - b).forEach((x) => {
    const g = out[out.length - 1];
    if (g && x - g.last <= TOL) { g.sum += x; g.n += 1; g.last = x; } else out.push({ sum: x, n: 1, last: x });
  });
  return out.map((g) => g.sum / g.n);
};

/** Chia đường kẻ thành các nhóm cắt nhau: mỗi nhóm là một bảng. */
function groups({ h, v }) {
  const all = [...h.map((s) => ({ ...s, d: 'h' })), ...v.map((s) => ({ ...s, d: 'v' }))];
  const up = all.map((_, i) => i);
  const root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  all.forEach((s, i) => {
    for (let j = i + 1; j < all.length; j++) {
      const t = all[j];
      const hit = s.d === t.d
        ? Math.abs(s.at - t.at) <= TOL && s.a <= t.b + TOL && t.a <= s.b + TOL
        : s.at >= t.a - TOL && s.at <= t.b + TOL && t.at >= s.a - TOL && t.at <= s.b + TOL;
      if (hit) up[root(i)] = root(j);
    }
  });
  const by = new Map();
  all.forEach((s, i) => { const r = root(i); if (!by.has(r)) by.set(r, { h: [], v: [] }); by.get(r)[s.d].push(s); });
  return [...by.values()].filter((g) => g.h.length > 1 && g.v.length > 1);
}

/** Ghép các mẩu chữ trong một ô: theo dòng rồi theo chiều ngang, chèn khoảng trắng khi hở. */
export function joinText(items) {
  const lines = [];
  [...items].sort((a, b) => a.y - b.y).forEach((t) => {
    const l = lines[lines.length - 1];
    if (l && Math.abs(t.y - l.y) <= Math.max(2, t.size * 0.4)) l.items.push(t); else lines.push({ y: t.y, items: [t] });
  });
  return lines.map((l) => {
    let s = ''; let end = null;
    l.items.sort((a, b) => a.x - b.x).forEach((t) => {
      if (end !== null && t.x - end > t.size * 0.15 && !/\s$/.test(s) && !/^\s/.test(t.str)) s += ' ';
      s += t.str; end = Math.max(end ?? -Infinity, t.x + t.w);
    });
    return s;
  }).join('\n');
}

/** pdf.js gộp chữ của hai ô sát nhau thành một mẩu ("KIEU 2022"): tách lại ở khoảng trắng gần đường kẻ dọc nhất. */
function splitAtWalls(t, walls) {
  const y = t.y - t.size * 0.3;
  const at = walls.filter((s) => s.a <= y && s.b >= y && s.at - t.x > t.size * 0.4 && t.x + t.w - s.at > t.size * 0.4).map((s) => s.at).sort((a, b) => a - b)[0];
  if (at === undefined) return [t];
  const unit = t.w / t.str.length;
  let best = -1; let gap = t.size * 1.5;
  [...t.str].forEach((ch, i) => { const d = Math.abs(t.x + (i + 0.5) * unit - at); if (ch === ' ' && d < gap) { best = i; gap = d; } });
  if (best < 1 || best === t.str.length - 1) return [t];
  const right = { ...t, str: t.str.slice(best + 1), x: at + 0.1, w: t.x + t.w - at - 0.1 };
  return [{ ...t, str: t.str.slice(0, best), w: at - 0.1 - t.x }, ...splitAtWalls(right, walls)];
}

/** Bảng từ đường kẻ và chữ. texts: [{ str, x, y (đường chân chữ), w, size }] cùng hệ tọa độ với đường kẻ, y hướng xuống. */
export function buildTables(lines, texts) {
  return groups(lines).map((g) => {
    const xs = cluster(g.v.map((s) => s.at)); const ys = cluster(g.h.map((s) => s.at));
    const nc = xs.length - 1; const nr = ys.length - 1;
    if (nc < 1 || nr < 1) return null;
    const wall = (list, pos, mid) => list.some((s) => Math.abs(s.at - pos) <= TOL && s.a <= mid && s.b >= mid);
    const up = Array.from({ length: nr * nc }, (_, i) => i);
    const root = (i) => { while (up[i] !== i) i = up[i]; return i; };
    const join = (a, b) => { const [p, q] = [root(a), root(b)]; if (p !== q) up[Math.max(p, q)] = Math.min(p, q); };
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      if (c + 1 < nc && !wall(g.v, xs[c + 1], (ys[r] + ys[r + 1]) / 2)) join(r * nc + c, r * nc + c + 1);
      if (r + 1 < nr && !wall(g.h, ys[r + 1], (xs[c] + xs[c + 1]) / 2)) join(r * nc + c, (r + 1) * nc + c);
    }
    const cells = new Map();
    const band = (arr, p) => { for (let i = 0; i + 1 < arr.length; i++) if (p >= arr[i] && p < arr[i + 1]) return i; return -1; };
    texts.flatMap((t) => splitAtWalls(t, g.v)).forEach((t) => {
      const c = band(xs, t.x + t.w / 2); const r = band(ys, t.y - t.size * 0.3);
      if (r < 0 || c < 0) return;
      const k = root(r * nc + c);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(t);
    });
    const rows = Array.from({ length: nr }, (_, r) => Array.from({ length: nc }, (__, c) => (cells.has(r * nc + c) ? joinText(cells.get(r * nc + c)) : '')));
    return { top: ys[0], rows };
  }).filter(Boolean).sort((a, b) => a.top - b.top).map((t) => t.rows);
}

/** Chữ nằm ngang của một trang. Bỏ chữ nghiêng: D-Office in chìm tên người tải và giờ tải chéo trang, lẫn vào ô bảng. */
export async function pageTexts(page) {
  const vp = page.getViewport({ scale: 1 });
  const { items } = await page.getTextContent();
  return items.filter((t) => t.str && t.str.trim()).map((t) => {
    const m = mul(vp.transform, t.transform);
    const size = Math.hypot(m[2], m[3]) || t.height || 10;
    return { str: t.str, x: m[4], y: m[5], w: t.width, size, slanted: Math.abs(m[1]) > size * 0.1 || m[0] < 0 };
  }).filter((t) => !t.slanted);
}

/** Mọi bảng của một trang pdf.js. */
export async function pageTables(pdfjs, page, texts) {
  const vp = page.getViewport({ scale: 1 });
  return buildTables(rulings(await page.getOperatorList(), pdfjs.OPS, vp.transform), texts || await pageTexts(page));
}
