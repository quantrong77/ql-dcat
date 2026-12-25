# Task 03 — Trang Quản trị (giao cho Codex)

Làm việc CHỈ trong `webapp/`. Không sửa `backend/`, `src/auth.js`, `src/api.js`, `src/main.js`, `src/session.js`.
Không git commit/push. Chỉ sửa/tạo: `src/pages/quantri.js`, CSS bổ sung cuối `src/styles/app.css`, `tests/quantri.test.js`.

## Bối cảnh
- `src/pages/quantri.js` hiện là stub. Giữ `export const perm = 'admin';`.
- Trang được gọi: `render(el, params, { user, call })`. `call(action, payload)` trả Promise dữ liệu hoặc ném `ApiError {code, message}` (message tiếng Việt, hiển thị được cho người dùng).
- **Bắt buộc** dùng `escapeHtml` từ `../util/html.js` cho MỌI giá trị từ máy chủ hoặc người dùng chèn vào template HTML (tên, email, mã đơn vị, thông báo lỗi). Không dùng `innerHTML` với chuỗi chưa escape.
- Dùng biến CSS trong `src/styles/tokens.css`; class có sẵn: `.btn .btn-primary .btn-secondary .btn-link .muted`. Nút/ô nhập cao tối thiểu 44px. Giao diện tiếng Việt, câu viết hoa chữ đầu (sentence case), không viết HOA toàn bộ nhãn.

## API (đã có ở máy chủ)
- `danhmuc.get` → `{ donViQl:[{ma,ten,ten_viet_tat,truc_thuoc}], donViTn:[{ma,ten}], loaiDc:[...], roles:[{ma,ten}] }`
- `users.list` → `[{ email, ho_ten, roles:['ADMIN'|'KDV'|'NTN'|'QLDCAT'], don_vi_tn, don_vi_ql, active }]`
- `users.save` payload `{ email, ho_ten, roles:[...], don_vi_tn, don_vi_ql, active }` → danh sách users mới (upsert theo email). Lỗi `VALIDATION` có message cần hiển thị.
- `phancong.list` → `[{ don_vi_tn, don_vi_ql }]`
- `phancong.save` payload `{ don_vi_tn, don_vi_ql:[mã...] }` → danh sách phân công mới (thay toàn bộ cho đơn vị TN đó).
- `admin.sync` → `{ DonViQL, DonViTN, LoaiDC, Users, PhanCong }` số bản ghi mới thêm.

## Giao diện
Tiêu đề `<h1>Quản trị</h1>`, 2 tab (nút có `role="tab"`, `aria-selected`, vùng `role="tabpanel"`): **Người dùng**, **Phân công thí nghiệm**.

### Tab Người dùng
- Bảng `<table>` (bọc `div` có `overflow-x:auto`): Email, Họ tên, Vai trò (tên tiếng Việt từ `roles`), Đơn vị TN (tên), Đơn vị QL (tên), Trạng thái (Hoạt động/Đã khóa), nút "Sửa".
- Nút "Thêm người dùng" mở form (cùng form cho Sửa; khi sửa, ô email chỉ đọc).
- Form: Email (`type=email`, bắt buộc), Họ tên, Vai trò (4 checkbox, có `<label>`), Đơn vị thí nghiệm (`<select>` có lựa chọn trống), Đơn vị quản lý (`<select>` có lựa chọn trống), checkbox "Đang hoạt động". Nút "Lưu người dùng" và "Hủy".
- Gợi ý dưới vai trò: "Kiểm định viên và Người thí nghiệm cần đơn vị thí nghiệm. Người quản lý DCAT cần đơn vị quản lý."
- Khi lưu: vô hiệu nút trong lúc chờ, lỗi hiển thị trong vùng `role="alert"` ngay trên nút; thành công → đóng form, vẽ lại bảng, thông báo `role="status"` "Đã lưu người dùng <email>."

### Tab Phân công thí nghiệm
- Mỗi đơn vị TN là một khối: tiêu đề tên đơn vị TN; danh sách checkbox các đơn vị QL, nhóm theo `truc_thuoc` (tiêu đề nhóm: "TTĐLĐ" → "Truyền tải điện Lâm Đồng", "TTĐKH" → "Truyền tải điện Khánh Hòa"), đã tick theo `phancong.list`; hiển thị "Đang phụ trách N đơn vị"; nút "Lưu phân công".
- Cuối tab: khối "Đồng bộ danh mục" mô tả "Tạo bảng còn thiếu và nạp danh mục gốc. Không ghi đè dữ liệu có sẵn." + nút "Đồng bộ danh mục" → gọi `admin.sync`, hiển thị kết quả dạng câu: "Đã thêm 0 đơn vị quản lý, 0 đơn vị thí nghiệm, 0 loại dụng cụ, 22 phân công."

### Trạng thái tải/lỗi
- Trong lúc tải: "Đang tải…" (`role="status"`). Lỗi tải: thông báo + nút "Thử lại".

## Cách code
- Tách hàm thuần, export để test: `renderUsersTable(users, danhMuc)` → chuỗi HTML; `groupUnits(donViQl)` → `[{ key, label, units }]`; `syncSummary(result)` → câu tiếng Việt ở trên; `formToPayload(formEl)` → payload `users.save`.
- `render` dùng event delegation trên `el`.

## Kiểm thử (`tests/quantri.test.js`, vitest + jsdom)
1. `renderUsersTable` escape HTML trong tên/email (`<img src=x onerror=1>` không xuất hiện thô).
2. `groupUnits` nhóm đúng và giữ thứ tự.
3. `syncSummary` ra đúng câu.
4. `formToPayload` đọc đúng checkbox vai trò và `active`.
5. `render` với `call` giả (vi.fn trả dữ liệu mẫu): bảng có đủ dòng; bấm "Thêm người dùng", điền, bấm "Lưu người dùng" → `call` được gọi với `users.save` và payload đúng; khi `call` ném `ApiError('VALIDATION','Email không hợp lệ.')` thì thông báo hiện trong `role="alert"`.

## Nghiệm thu
`npm test` xanh (mọi test cũ vẫn xanh), `npm run build` thành công. In tóm tắt file đã sửa.
