// Mô phỏng Apps Script trong Node cho kiểm thử E2E: nạp đúng mã backend/*.js vào một vm,
// thay SpreadsheetApp/DriveApp/... bằng bản giả trong bộ nhớ. Không đụng dữ liệu hay tài khoản thật.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const BACKEND = path.join(__dirname, '..', 'backend');
const CLIENT_ID = 'e2e-client.apps.googleusercontent.com';

/** Token giả dạng JWT (frontend chỉ giải mã phần payload để xem hạn). */
function fakeToken(email, name = '') {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${b64({ alg: 'none' })}.${b64({ email, name, exp, aud: CLIENT_ID, iss: 'https://accounts.google.com', email_verified: true })}.e2e`;
}

/** Bản giả của một sheet: mảng 2 chiều, lưu chuỗi có dấu ' ở đầu như Sheets (bỏ dấu). */
const FORMULAS = [];
class Sheet {
  constructor(name) { this.name = name; this.data = []; }
  store(v) {
    // Như Sheets: chuỗi có dấu ' là chữ; chuỗi "=..." không có dấu ' bị hiểu là công thức (ghi lại để test bắt).
    if (typeof v === 'string' && /^[=+@]/.test(v)) FORMULAS.push(`${this.name}: ${v}`);
    // "10/3", "11-2019" không có dấu ' thì Sheets đổi thành ngày.
    const d = typeof v === 'string' && /^(\d{1,2})[/-](\d{1,2}|(?:19|20)\d{2})$/.exec(v);
    if (d) return d[2].length === 4 ? new Date(Number(d[2]), Number(d[1]) - 1, 1) : new Date(2026, Number(d[2]) - 1, Number(d[1]));
    return typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v instanceof Date ? new Date(v.getTime()) : v;
  }
  width() { return this.data.reduce((m, r) => Math.max(m, r.length), 0); }
  getLastRow() {
    for (let i = this.data.length - 1; i >= 0; i--) if (this.data[i].some((v) => v !== '' && v !== null && v !== undefined)) return i + 1;
    return 0;
  }
  getLastColumn() { return this.width(); }
  getDataRange() { return this.getRange(1, 1, Math.max(this.getLastRow(), 1), Math.max(this.width(), 1)); }
  getRange(r, c, nr = 1, nc = 1) {
    const sh = this;
    const cell = (i, j) => { const v = sh.data[i]?.[j]; return v === undefined || v === null ? '' : v instanceof Date ? new Date(v.getTime()) : v; };
    const put = (i, j, v) => { while (sh.data.length <= i) sh.data.push([]); const row = sh.data[i]; while (row.length <= j) row.push(''); row[j] = sh.store(v); };
    return {
      getValues() {
        if (!sh.getLastRow() && r === 1 && nr === 1) return sh.data.length ? [Array.from({ length: nc }, (_, j) => cell(0, j))] : [];
        return Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => cell(r - 1 + i, c - 1 + j)));
      },
      setValues(vals) {
        if (vals.length !== nr || vals.some((row) => row.length !== nc)) throw new Error(`Kích thước setValues sai ở ${sh.name}`);
        vals.forEach((row, i) => row.forEach((v, j) => put(r - 1 + i, c - 1 + j, v)));
        return this;
      },
      setValue(v) { put(r - 1, c - 1, v); return this; },
      clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (sh.data[r - 1 + i]) sh.data[r - 1 + i][c - 1 + j] = ''; return this; },
      setNumberFormat() { return this; }
    };
  }
  appendRow(row) { const at = this.getLastRow(); this.data.splice(at, this.data.length - at); this.data.push(row.map((v) => this.store(v))); return this; }
  setFrozenRows() { return this; }
  rows() {
    const [head, ...body] = this.data;
    return body.filter((r) => r.some((v) => v !== '' && v !== null)).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
  }
}

class Spreadsheet {
  constructor(id) { this.id = id; this.sheets = new Map(); this.tz = 'Etc/GMT'; }
  getId() { return this.id; }
  getSheetByName(n) { return this.sheets.get(n) || null; }
  insertSheet(n) { const s = new Sheet(n); this.sheets.set(n, s); return s; }
  getSpreadsheetTimeZone() { return this.tz; }
  setSpreadsheetTimeZone(t) { this.tz = t; }
}

/** Drive giả: thư mục và file trong bộ nhớ. */
class Drive {
  constructor() { this.items = new Map(); this.seq = 0; }
  newId(p) { this.seq += 1; return `${p}-e2e-${this.seq}`; }
  folder(name, id = this.newId('fld')) {
    const drive = this;
    const f = {
      kind: 'folder', id, name, children: [],
      getId: () => id, getName: () => name, getUrl: () => `https://drive.example.com/drive/folders/${id}`,
      getFoldersByName(n) { return iter(f.children.map((c) => drive.items.get(c)).filter((x) => x.kind === 'folder' && x.name === n)); },
      getFiles() { return iter(f.children.map((c) => drive.items.get(c)).filter((x) => x.kind === 'file' && !x.trashed)); },
      createFolder(n) { const c = drive.folder(n); f.children.push(c.id); return c; },
      createFile(blob) {
        const fid = drive.newId('file');
        const file = {
          kind: 'file', id: fid, name: blob.getName(), mime: blob.getContentType(), bytes: blob.getBytes(), trashed: false,
          getId: () => fid, getName: () => file.name, getUrl: () => `https://drive.example.com/file/d/${fid}/view`,
          getBlob: () => newBlob(file.bytes, file.mime, file.name), setTrashed(t) { file.trashed = !!t; return file; }
        };
        drive.items.set(fid, file);
        f.children.push(fid);
        return file;
      }
    };
    this.items.set(id, f);
    return f;
  }
  get(id) { const x = this.items.get(id); if (!x) throw new Error('Không tìm thấy mục Drive ' + id); return x; }
  files() { return [...this.items.values()].filter((x) => x.kind === 'file' && !x.trashed); }
}
const iter = (arr) => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
const toSigned = (buf) => Array.from(buf, (b) => (b > 127 ? b - 256 : b));
const toBuf = (bytes) => Buffer.from(Array.from(bytes || [], (b) => b & 255));
function newBlob(data, mime = 'application/octet-stream', name = '') {
  const bytes = typeof data === 'string' ? toSigned(Buffer.from(data, 'utf8')) : Array.from(data || []);
  let n = name;
  return { getBytes: () => bytes.slice(), getContentType: () => mime, getName: () => n, setName(x) { n = x; return this; }, getDataAsString: () => toBuf(bytes).toString('utf8') };
}

const MINI_PDF = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF';

/** Tạo một backend mới (dữ liệu trống + danh mục mẫu). */
function createSim({ adminEmail = 'admin@example.com', today } = {}) {
  FORMULAS.length = 0;
  const ss = new Spreadsheet('ss-e2e');
  const drive = new Drive();
  drive.folder('QL DCAT e2e', 'root-e2e');
  const props = new Map();
  const cache = new Map();
  const mails = [];
  const logs = [];
  const response = (code, text, bytes) => ({
    getResponseCode: () => code, getContentText: () => text,
    getBlob: () => newBlob(bytes || toSigned(Buffer.from(text)), 'application/pdf')
  });
  const RealDate = Date;
  const ctx = {
    console: { log: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push('ERR ' + a.join(' ')), warn: (...a) => logs.push(a.join(' ')) },
    LOCAL_CONFIG: { SPREADSHEET_ID: ss.id, DRIVE_ROOT_ID: 'root-e2e', ADMIN_EMAIL: adminEmail, GOOGLE_CLIENT_ID: CLIENT_ID },
    SpreadsheetApp: { openById: (id) => { if (id !== ss.id) throw new Error('Sheet lạ'); return ss; }, getActive: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => { props.set(k, String(v)); }, deleteProperty: (k) => props.delete(k) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, getAll: (ks) => Object.fromEntries(ks.filter((k) => cache.has(k)).map((k) => [k, cache.get(k)])), put: (k, v) => { cache.set(k, v); }, putAll: (o) => Object.entries(o).forEach(([k, v]) => cache.set(k, v)), remove: (k) => cache.delete(k), removeAll: (ks) => ks.forEach((k) => cache.delete(k)) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    DriveApp: { getFolderById: (id) => drive.get(id), getFileById: (id) => drive.get(id) },
    ScriptApp: { getOAuthToken: () => 'e2e-oauth' },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: (o) => { mails.push(o); } },
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; }, getContent: () => t }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (alg, s) => toSigned(crypto.createHash(alg).update(String(s)).digest()),
      base64Encode: (b) => toBuf(typeof b === 'string' ? toSigned(Buffer.from(b)) : b).toString('base64'),
      base64EncodeWebSafe: (b) => toBuf(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64Decode: (s) => { if (!/^[A-Za-z0-9+/=\s_-]*$/.test(s)) throw new Error('base64 sai'); return toSigned(Buffer.from(s, 'base64')); },
      newBlob, getUuid: () => crypto.randomUUID(),
      formatDate: (d, tz, fmt) => { const t = new RealDate(d.getTime() + 7 * 3600e3).toISOString(); return fmt === 'yyyy-MM-dd' ? t.slice(0, 10) : t; },
      sleep() {}
    },
    UrlFetchApp: {
      fetch(url) {
        if (url.startsWith('https://oauth2.googleapis.com/tokeninfo')) {
          const tok = decodeURIComponent(url.split('id_token=')[1] || '');
          try { return response(200, Buffer.from(tok.split('.')[1], 'base64url').toString()); } catch { return response(400, '{}'); }
        }
        if (url.includes('/upload/drive/v3/files')) {
          const f = drive.get('root-e2e').createFile(newBlob([], 'application/vnd.google-apps.document', '_tmp'));
          return response(200, JSON.stringify({ id: f.getId() }));
        }
        if (url.includes('/export?mimeType=application/pdf')) return response(200, MINI_PDF);
        return response(404, 'not found');
      }
    }
  };
  if (today) {
    // Cố định "hôm nay" để kế hoạch, nhắc hạn ổn định.
    const fixed = new RealDate(`${today}T03:00:00Z`).getTime();
    ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } static [Symbol.hasInstance](x) { return x instanceof RealDate; } };
  }
  vm.createContext(ctx);
  const files = fs.readdirSync(BACKEND).filter((f) => f.endsWith('.js') && !/^Local/.test(f)).sort();
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(BACKEND, f), 'utf8'), ctx, { filename: f });
  vm.runInContext('setupProject()', ctx);

  const sheet = (n) => ss.getSheetByName(n);
  return {
    ctx, ss, drive, mails, logs, CLIENT_ID, formulas: FORMULAS,
    /** Xử lý một yêu cầu POST như doPost của Apps Script, trả chuỗi JSON. */
    post(body) { return ctx.doPost({ postData: { contents: body } }).getContent(); },
    call(action, payload, email = adminEmail) { return JSON.parse(this.post(JSON.stringify({ action, payload, idToken: fakeToken(email) }))); },
    rows: (n) => sheet(n).rows(),
    /** Ghi thẳng dòng vào sheet (chuẩn bị dữ liệu cho kịch bản). */
    insert(n, rows) { for (const r of rows) ctx.dbInsert(n, Object.fromEntries(Object.entries(r).map(([k, v]) => [k, ctx.toCellValue_(k, v)]))); }
  };
}

module.exports = { createSim, fakeToken, CLIENT_ID };
