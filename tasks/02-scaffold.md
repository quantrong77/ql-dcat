# Task 02 — Khung dự án (giao cho Codex)

Làm việc CHỈ trong thư mục `webapp/` (thư mục hiện tại). Không đọc/ghi ngoài thư mục này.
Không chạy `git init`, không push, không cài gói global.

## Mục tiêu
Dựng khung 3 lớp cho webapp Quản lý dụng cụ an toàn (QL DCAT):
- Lớp 1: SPA tĩnh, Vite + JavaScript thuần (ES modules, KHÔNG framework), build ra `dist/` cho GitHub Pages.
- Lớp 2: Google Apps Script Web App trong `backend/` (file `.js`, cú pháp V8, KHÔNG dùng import/export).
- Lớp 3: Google Sheets + Drive (chỉ định nghĩa schema, chưa có dữ liệu).

## Yêu cầu chi tiết

### Frontend
- `package.json`: scripts `dev`, `build`, `preview`, `test` (vitest run). devDependencies: `vite`, `vitest`, `jsdom`. Không thêm thư viện khác.
- `vite.config.js`: `base: './'`; vitest environment `jsdom`.
- `index.html`: `lang="vi"`, font Google "Be Vietnam Pro" (400,500,600,700) và "Barlow Condensed" (500,600,700), `<div id="app">`.
- `src/config.js`: export `API_URL` và `GOOGLE_CLIENT_ID`, đọc từ `import.meta.env.VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID` (mặc định chuỗi rỗng). Thêm `.env.example`.
- `src/router.js`: hash router. Hàm thuần `parseRoute(hash)` trả `{ name, params }` cho các route:
  `#/` → dashboard, `#/thiet-bi` → thietbi, `#/thiet-bi/:donVi` → thietbi {donVi},
  `#/ke-hoach` → kehoach, `#/ban-hanh` → banhanh, `#/ban-hanh/:id` → banhanh {id},
  `#/hien-truong` → hientruong, `#/tra-cuu/:id` → tracuu {id}, còn lại → notfound.
- `src/api.js`: hàm `call(action, payload)` gửi `fetch(API_URL, { method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({ action, payload, idToken }) })`. `idToken` lấy từ `getIdToken()` trong `src/auth.js` (stub trả `null`). Trả `data` khi `{ok:true,data}`, ném `ApiError(code,message)` khi `{ok:false,error:{code,message}}`.
- `src/styles/tokens.css`: biến CSS (bảng màu theo Site Test Report PTC3):
  `--brand-900:#0b3c7a; --brand-800:#0d4a92; --brand-700:#0b5cad; --brand-200:#b9d2ee; --brand-100:#e3eefa; --brand-50:#f2f6fb;`
  `--spark:#f29200; --spark-strong:#d97e00; --spark-bg:#fff1dc; --ink:#10243d; --ink-2:#2c3f55; --muted:#4f6072;`
  `--bg:#f3f6fa; --panel:#fff; --line:#d3dce6; --line-soft:#e5ebf2; --line-strong:#b8c4d1;`
  `--pass:#17773f; --pass-bg:#e2f3e9; --fail:#b8261c; --fail-bg:#fde6e3; --warn:#8f5d00; --warn-bg:#fcf0d2; --warn-fill:#e8a317;`
  `--font-ui:'Be Vietnam Pro',sans-serif; --font-code:'Barlow Condensed',sans-serif;`
- `src/styles/app.css`: layout shell — sidebar nền trắng (`--panel`, viền phải `--line`) rộng 232px bên trái, khối logo trên cùng nền `--brand-900` có viền dưới 3px `--spark`; mục đang chọn nền `--brand-100`, chữ `--brand-700`, vạch trái 3px `--spark`, nội dung bên phải; dưới 760px sidebar thành thanh điều hướng dưới đáy (bottom tab bar). Nút tối thiểu cao 44px, focus-visible rõ ràng, `prefers-reduced-motion` tắt transition.
- `src/components/nav.js`: render menu: Tổng quan, Thiết bị, Kế hoạch, Ban hành, Hiện trường; logo là SVG mũ bảo hộ (copy đúng đoạn SVG dưới đây), đánh dấu `aria-current="page"` cho mục đang mở.
  ```html
  <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#f29200"/><path d="M8 23a10 10 0 0 1 20 0z" fill="#fff"/><path d="M16 13.5h4v9.5h-4z" fill="#fff1dc"/><rect x="5" y="23" width="26" height="4" rx="2" fill="#fff"/></svg>
  ```
- `src/pages/*.js`: mỗi trang export `render(el, params)` — hiện tại chỉ hiển thị tiêu đề tiếng Việt (Tổng quan, Thống kê thiết bị, Kế hoạch, Ban hành biên bản, Nhập kết quả hiện trường, Tra cứu biên bản, Không tìm thấy trang) và một đoạn "Đang xây dựng".
- `src/main.js`: gắn router + nav, render trang theo hash, lắng nghe `hashchange`. Trang dashboard gọi `call('ping')` và hiển thị kết quả hoặc thông báo lỗi kết nối bằng tiếng Việt (không chặn render nếu `API_URL` rỗng: hiển thị "Chưa cấu hình máy chủ").

### Backend (Apps Script, thư mục `backend/`)
- `appsscript.json`: timeZone `Asia/Ho_Chi_Minh`, runtimeVersion `V8`, webapp `{ executeAs: "USER_DEPLOYING", access: "ANYONE_ANONYMOUS" }`, oauthScopes: spreadsheets, drive, script.external_request, script.send_mail, userinfo.email.
- `Code.js`: `doPost(e)` parse JSON body, định tuyến qua bảng `ROUTES = { ping: handlePing }`, luôn trả `ContentService` JSON `{ok:true,data}` hoặc `{ok:false,error:{code,message}}` (mã lỗi: BAD_REQUEST, UNKNOWN_ACTION, INTERNAL). `doGet(e)` trả `{ok:true,data:{service:'ql-dcat',version}}`. `handlePing` trả `{pong:true, time: ISO string}`.
- `Schema.js`: hằng `SCHEMA` = object tên sheet → mảng tên cột (snake_case không dấu) cho các bảng:
  `Users(email, ho_ten, roles, don_vi_tn, active, created_at)`,
  `DonViQL(ma, ten, ten_viet_tat, truc_thuoc, emails, active)`,
  `DonViTN(ma, ten, active)`,
  `PhanCong(don_vi_tn, don_vi_ql)`,
  `LoaiDC(ma, ten, chu_ky_thang, mau_bien_ban, active)`,
  `DungCu(id, don_vi_ql, vi_tri, ma_hieu, loai, cap_kv, hieu, kieu, nam_sx, so_seri, trang_thai, ngay_tn_gan_nhat, ngay_tn_tiep, created_at, updated_at)`,
  `DotTN(id, ten, tu_ngay, den_ngay, han_dang_ky, trang_thai)`,
  `DangKy(id, dot_id, don_vi_ql, loai, so_luong, bo_sung, huy, nguoi_dk, ngay_dk)`,
  `BienBan(id, so_bb, loai_bb, don_vi_ql, dot_id, ngay_tn, ngay_ban_hanh, trang_thai, nhiet_do, do_am, ly_do, nguoi_lap, file_docx, file_pdf, nguon)`,
  `KetQua(id, bien_ban_id, dung_cu_id, kiem_tra_ngoai, r_truoc, r_sau, dien_ap_thoi_gian, dong_ro, ket_qua, nguyen_nhan)`,
  `GiayCN(id, dung_cu_id, bien_ban_id, so_giay, hieu_luc_den, file_docx, file_pdf)`,
  `BienDong(id, dung_cu_id, loai, tu_don_vi, den_don_vi, ngay, ghi_chu, nguoi_ghi)`,
  `DeXuat(id, bien_ban_id, nguoi_de_xuat, noi_dung, trang_thai, tra_loi, ngay)`,
  `Template(id, loai_bb, ten, file_id, active, ngay_nap)`,
  `CauHinh(khoa, gia_tri)`,
  `NhatKy(thoi_gian, email, hanh_dong, doi_tuong, chi_tiet)`.
  Hàm `setupSchema()` (chạy tay trong trình soạn Apps Script): mở spreadsheet theo `PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')`, tạo sheet thiếu, ghi hàng tiêu đề, đóng băng hàng 1; không xóa dữ liệu có sẵn.
- `Db.js`: helper `dbAll(sheet)` → mảng object theo tiêu đề; `dbInsert(sheet, obj)`; `dbUpdate(sheet, idField, id, patch)`; `dbFind(sheet, pred)`. Dùng `SCHEMA` để kiểm tra tên cột, ném lỗi nếu cột lạ.
- `.claspignore`, `.clasp.json.example` (`{"scriptId":"<SCRIPT_ID>","rootDir":"."}`).
- Cuối mỗi file backend có khối để test bằng Node:
  `if (typeof module !== 'undefined') module.exports = { ... };`

### Kiểm thử
- `tests/router.test.js`: phủ mọi route ở trên + notfound.
- `tests/api.test.js`: mock `fetch`, kiểm tra body gửi đi, xử lý `ok:false` → `ApiError`.
- `tests/backend-schema.test.js`: `require('../backend/Schema.js')`, kiểm tra mỗi bảng có cột, không trùng tên cột, mọi tên cột khớp `/^[a-z][a-z0-9_]*$/`.

### Khác
- `.github/workflows/deploy.yml`: on push `main` → node 20, `npm ci`, `npm test`, `npm run build` (env VITE_API_URL, VITE_GOOGLE_CLIENT_ID từ `vars`), deploy `dist` bằng `actions/upload-pages-artifact` + `actions/deploy-pages`.
- `.gitignore`: node_modules, dist, .env, .clasp.json.
- `README.md` tiếng Việt: kiến trúc, cách chạy dev/test/build, cách tạo Spreadsheet + Script Properties `SPREADSHEET_ID`, `DRIVE_ROOT_ID`, `GOOGLE_CLIENT_ID`, cách deploy clasp.

## Nghiệm thu
1. `npm install` rồi `npm test` xanh.
2. `npm run build` thành công.
3. Không có file ngoài `webapp/`.
Khi xong, in tóm tắt danh sách file đã tạo.
