# Task 05 — Trang Thiết bị và tab Danh mục (giao cho Codex)

Làm việc CHỈ trong `webapp/`. Không sửa `backend/`, `src/auth.js`, `src/api.js`, `src/main.js`, `src/session.js`, `src/router.js`.
Không git commit/push. Chỉ sửa/tạo: `src/pages/thietbi.js`, `src/pages/danhmuc.js` (mới), `src/pages/quantri.js` (chỉ thêm tab), CSS bổ sung cuối `src/styles/app.css`, `tests/thietbi.test.js`, `tests/danhmuc.test.js` (mới). `npx vitest run` phải đạt hết, kể cả test cũ.

## Quy tắc chung
- Trang được gọi `render(el, params, { user, call })`. `user.perms` là mảng quyền (vd `['read','dungcu.write','biendong.write']`), `user.scope` là `'*'` hoặc mảng mã đơn vị. `call(action, payload)` trả Promise dữ liệu hoặc ném `ApiError { code, message }` (message tiếng Việt, hiển thị được).
- **Bắt buộc** `escapeHtml` (`../util/html.js`) cho MỌI giá trị từ máy chủ hoặc người dùng chèn vào HTML, kể cả trong thuộc tính.
- Theo phong cách `src/pages/quantri.js` và `src/pages/napdulieu.js`: hàm thuần export để test, event delegation trên `el`, vùng `role="status"`/`role="alert"`.
- Biến CSS trong `src/styles/tokens.css`; class có sẵn `.btn .btn-primary .btn-secondary .muted .admin-table .admin-table-wrap .admin-form`. Nút/ô nhập cao ≥ 44px. Tiếng Việt, viết hoa chữ đầu câu, không viết HOA toàn bộ nhãn. Mã hiệu và con số dùng font `var(--font-num)` nếu biến này có trong tokens.css (xem file), không thì bỏ qua.
- **Phải dùng tốt trên điện thoại (360px)**: bảng chuyển thành danh sách thẻ dưới 720px (hoặc bảng cuộn ngang có cột mã hiệu cố định — chọn một, ưu tiên thẻ); form một cột.
- Ngày từ máy chủ dạng `yyyy-MM-dd`; hiển thị `dd/MM/yyyy`. Hàm thuần `fmtDate(iso)`.

## API (đã có ở máy chủ)
- `danhmuc.get` → `{ donViQl:[{ma,ten,ten_viet_tat,truc_thuoc}] (trong phạm vi), donViQlTatCa:[{ma,ten}] (mọi đơn vị, để chọn đơn vị nhận điều chuyển), donViTn:[{ma,ten}], loaiDc:[{ma,ten,chu_ky_thang}], roles:[...] }`
- `dungcu.list` → mảng dụng cụ trong phạm vi: `{ id, don_vi_ql, vi_tri, ma_hieu, loai, cap_kv, hieu, kieu, nam_sx, so_seri, trang_thai, ngay_tn_gan_nhat, ngay_tn_tiep, created_at, updated_at }`. `trang_thai` ∈ `chua_tn` (Chưa thí nghiệm), `dang_dung` (Đang sử dụng), `khong_dat` (Không đạt), `hu_hong` (Hư hỏng), `da_huy` (Đã hủy). Khoảng 600 dòng.
- `dungcu.detail` `{ id }` → `{ dungCu, ketQua:[{ ket_qua:'dat'|'khong_dat', kiem_tra_ngoai, r_truoc, r_sau, dien_ap_thoi_gian, dong_ro, nguyen_nhan, bien_ban:{ id, so_bb, loai_bb, ngay_tn, trang_thai, file_pdf } }] (mới nhất trước), bienDong:[{ loai, tu_don_vi, den_don_vi, ngay, ghi_chu, nguoi_ghi }], giayCn:[{ so_giay, hieu_luc_den, file_docx, file_pdf }] }`. `file_pdf` có thể là link `https://…` (mở tab mới, `rel="noopener"`) hoặc chỉ là tên file (hiển thị tên, không làm link). Chỉ tạo link khi giá trị bắt đầu bằng `https://`.
- `dungcu.save` (cần quyền `dungcu.write`) payload `{ id?, don_vi_ql (chỉ khi thêm mới), vi_tri, ma_hieu, loai, cap_kv, hieu, kieu, nam_sx, so_seri, ghi_chu? }` → giống `dungcu.detail` của dụng cụ vừa lưu. Thêm mới tự ghi biến động "Cấp mới". Lỗi `VALIDATION` có message.
- `biendong.save` (cần `biendong.write`) payload `{ dung_cu_id, loai, ngay (yyyy-MM-dd), den_don_vi?, ghi_chu }` → giống `dungcu.detail`. `loai` ∈ `hu_hong` (Báo hư hỏng — bắt buộc ghi chú lý do), `dieu_chuyen` (Điều chuyển — chọn đơn vị nhận từ `donViQlTatCa`, khác đơn vị hiện tại), `huy` (Hủy — bắt buộc lý do), `khoi_phuc` (Đưa lại sử dụng — chỉ hiện khi trạng thái là `hu_hong`). Dụng cụ `da_huy` không có thao tác nào.
- `biendong.list` → `[{ id, dung_cu_id, ma_hieu, loai_dc, loai, tu_don_vi, den_don_vi, ngay, ghi_chu, nguoi_ghi }]` mới nhất trước.
- (ADMIN) `danhmuc.all` → `{ donViQl:[{ma,ten,ten_viet_tat,truc_thuoc,emails,active}], donViTn:[{ma,ten,active}], loaiDc:[{ma,ten,chu_ky_thang,mau_bien_ban,active}], mauBienBan:[...], trucThuoc:['TTĐLĐ','TTĐKH'] }`
- (ADMIN) `donviql.save` `{ ma, isNew?, ten, truc_thuoc, emails, active }`, `donvitn.save` `{ ma, isNew?, ten, active }`, `loaidc.save` `{ ma, isNew?, ten, chu_ky_thang, mau_bien_ban, active }` → đều trả lại kết quả như `danhmuc.all`. Khi thêm mới gửi `isNew: true` (máy chủ báo lỗi nếu mã đã có). Mã không sửa được khi đã tạo.

## A. Trang Thiết bị (`src/pages/thietbi.js`, route `#/thiet-bi` và `#/thiet-bi/<mã đơn vị>`)
Giữ `export function render(...)`; không cần `perm` (mọi người đăng nhập đều xem được).

1. Tiêu đề "Dụng cụ an toàn". Tải song song `danhmuc.get` và `dungcu.list`; "Đang tải…"; lỗi + nút "Thử lại".
2. **Thanh tổng hợp** theo bộ lọc hiện tại: tổng số, và số theo từng trạng thái (Đang sử dụng / Chưa thí nghiệm / Không đạt / Hư hỏng / Đã hủy), thêm "Quá hạn thí nghiệm" = dụng cụ không phải `da_huy` có `ngay_tn_tiep` < hôm nay, và "Đến hạn trong 30 ngày". Bấm vào một mục thì lọc theo mục đó (bấm lại bỏ lọc).
3. **Bộ lọc**: ô tìm (mã hiệu, vị trí, hiệu, số seri — không phân biệt hoa thường và dấu: so sánh sau khi `normalize('NFD')` bỏ dấu, đổi đ→d), chọn đơn vị (tên, nhóm theo `truc_thuoc`; mặc định `params.donVi` nếu có), chọn loại, chọn trạng thái. Mặc định ẩn `da_huy` (có ô "Hiện cả dụng cụ đã hủy"). Đổi đơn vị thì cập nhật hash `#/thiet-bi/<mã>` (dùng `encodeURIComponent`) bằng `history.replaceState` để không tải lại trang.
4. **Danh sách**: cột Mã hiệu, Loại (tên), Đơn vị (tên), Vị trí, Lần TN gần nhất, Hạn TN tiếp, Trạng thái (nhãn có màu: pass/fail/warn — kèm chữ, không chỉ màu). Hạn quá thì hiện chữ "Quá hạn" cạnh ngày. Sắp xếp mặc định: đơn vị, loại, mã hiệu; bấm tiêu đề cột Mã hiệu / Hạn TN tiếp để đổi chiều. Hiện 100 dòng đầu + nút "Xem thêm 100".
5. Bấm một dòng → **khung chi tiết** (panel bên phải trên màn rộng, toàn màn trên điện thoại; có nút "Đóng", phím Esc đóng, focus chuyển vào panel): gọi `dungcu.detail`.
   - Thông tin dụng cụ (bảng định nghĩa `<dl>`).
   - "Lịch sử thí nghiệm": mỗi kết quả: ngày, số BB (hoặc "Chưa có số"), loại BB, kết quả Đạt/Không đạt (+ nguyên nhân), các chỉ số có giá trị, link PDF nếu là https.
   - "Giấy chứng nhận" (nếu có), "Biến động".
   - Nếu có quyền `dungcu.write`: nút "Sửa thông tin". Nếu có `biendong.write` và chưa hủy: nút "Báo hư hỏng", "Điều chuyển", "Hủy dụng cụ", và "Đưa lại sử dụng" (chỉ khi `hu_hong`). Mỗi nút mở form nhỏ trong panel: ngày (`type=date`, mặc định hôm nay, `max` hôm nay), đơn vị nhận (chỉ điều chuyển), ghi chú (`textarea`; ghi "bắt buộc" cho hư hỏng/hủy). Nút "Hủy dụng cụ" yêu cầu xác nhận trong form (ô tick "Tôi xác nhận hủy dụng cụ này") trước khi gửi. Lưu xong: cập nhật panel bằng dữ liệu trả về, cập nhật dòng trong danh sách (đơn vị/trạng thái), thông báo `role="status"` vd "Đã ghi điều chuyển sang Đội QLVH ĐZ Lâm Hà.". Nếu điều chuyển ra ngoài phạm vi của người dùng (scope không phải `'*'` và đơn vị nhận không nằm trong scope) thì bỏ dòng khỏi danh sách sau khi đóng panel.
6. Nút "Thêm dụng cụ" (chỉ khi có `dungcu.write`) → form: Đơn vị (chỉ các đơn vị trong `donViQl`), Loại, Mã hiệu (bắt buộc), Vị trí, Cấp điện áp (kV), Hiệu, Kiểu, Năm SX, Số seri, Ghi chú. Sửa dùng cùng form (không có ô Đơn vị; hiện đơn vị dạng chữ). Lỗi `VALIDATION` hiện trong `role="alert"` trên nút Lưu; nút bị vô hiệu khi đang gửi.
7. Không có quyền ghi thì không hiện nút ghi nào.

Hàm thuần export (test được): `fmtDate`, `normalizeText`, `filterTools(tools, filters, today)`, `summarize(tools, today)` → `{ tong, dang_dung, chua_tn, khong_dat, hu_hong, da_huy, qua_han, sap_han }`, `sortTools(tools, key, dir, names)`, `statusLabel(code)`, `renderToolRows(...)`, `actionsFor(tool, perms)` → mảng mã thao tác được phép.

## B. Tab "Danh mục" trong Quản trị (`src/pages/danhmuc.js`, gọi từ `quantri.js`)
Thêm tab thứ tư `data-tab="catalog"` "Danh mục" theo đúng mẫu tab hiện có (như tab Nạp dữ liệu dùng `napdulieu.js`). Khi mở tab lần đầu gọi `danhmuc.all`.
- Ba khối: **Đơn vị quản lý** (bảng: Mã, Tên, Trực thuộc (Truyền tải điện Lâm Đồng / Khánh Hòa), Email nhận cảnh báo, Trạng thái, nút Sửa), **Đơn vị thí nghiệm** (Mã, Tên, Trạng thái, Sửa), **Loại dụng cụ** (Mã, Tên, Chu kỳ (tháng), Mẫu biên bản, Trạng thái, Sửa). Mỗi khối có nút "Thêm …".
- Form: thêm mới thì nhập Mã; sửa thì Mã chỉ đọc. Ô "Đang sử dụng" (checkbox active). Email: `textarea`, gợi ý "Mỗi email cách nhau bằng dấu phẩy hoặc xuống dòng." Mẫu biên bản: `<select>` từ `mauBienBan` với nhãn: BBTN_GUB "BBTN găng, ủng, bút", BBTN_THAM "BBTN thảm", BBTN_GHE "BBTN ghế", BBTN_DAY "BBTN dây an toàn, hộp chống rơi", BBKD_SAO "BBKĐ sào". Chu kỳ: `type=number min=1 max=120`.
- Lưu: gọi action tương ứng, vẽ lại từ kết quả trả về, thông báo "Đã lưu …". Lỗi hiện `role="alert"`. Ghi chú dưới khối đơn vị quản lý: "Đơn vị mới được tự giao cho đội thí nghiệm theo đơn vị trực thuộc; chỉnh ở tab Phân công thí nghiệm."
- Không xóa: chỉ tắt "Đang sử dụng".

## Test
- `tests/thietbi.test.js`: `fmtDate`, `normalizeText` ('Đội QLVH' → 'doi qlvh'), `filterTools` (tìm không dấu, đơn vị, loại, trạng thái, ẩn đã hủy, quá hạn/sắp hạn), `summarize`, `sortTools`, `actionsFor` (QLDCAT không có thao tác; NTN có sửa + biến động; `hu_hong` có khoi_phuc; `da_huy` không có gì), escape `<script>` trong mã hiệu; luồng: render với `call` giả → bấm dòng → panel gọi `dungcu.detail` → bấm "Điều chuyển" → chọn đơn vị → Lưu → `call('biendong.save', {dung_cu_id, loai:'dieu_chuyen', den_don_vi, ngay, ghi_chu})` và thông báo hiện. Link PDF chỉ tạo khi https (giá trị `javascript:alert(1)` không thành link).
- `tests/danhmuc.test.js`: render bảng, thêm đơn vị gửi `isNew:true`, sửa không cho đổi mã, lỗi VALIDATION hiển thị, escape.
