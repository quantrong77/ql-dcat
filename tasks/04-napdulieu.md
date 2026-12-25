# Task 04 — Tab "Nạp dữ liệu" trong trang Quản trị (giao cho Codex)

Làm việc CHỈ trong `webapp/`. Không sửa `backend/`, `src/auth.js`, `src/api.js`, `src/main.js`, `src/session.js`.
Không git commit/push. Chỉ sửa/tạo: `src/pages/quantri.js`, `src/pages/napdulieu.js` (mới), CSS bổ sung cuối `src/styles/app.css`, `tests/napdulieu.test.js` (mới). Không phá test hiện có (`npx vitest run` phải đạt hết).

## Bối cảnh
- `src/pages/quantri.js` đã có 2 tab (Người dùng, Phân công thí nghiệm) dùng `role="tab"`/`role="tabpanel"`, `state.tab`, event delegation. Thêm tab thứ ba **Nạp dữ liệu** (`data-tab="import"`) theo đúng mẫu đó.
- Viết logic và markup của tab trong file mới `src/pages/napdulieu.js`; `quantri.js` chỉ gọi vào.
- **Bắt buộc** dùng `escapeHtml` từ `../util/html.js` cho MỌI giá trị từ file, máy chủ hoặc thông báo lỗi chèn vào HTML.
- Dùng biến CSS trong `src/styles/tokens.css`, class sẵn có `.btn .btn-primary .btn-secondary .muted .admin-table .admin-table-wrap`. Nút/ô nhập cao tối thiểu 44px. Tiếng Việt, viết hoa chữ đầu câu, không viết HOA toàn bộ nhãn.

## Định dạng file nạp (do `scripts/migrate_excel.py` sinh)
```json
{ "version": 1, "nguon": "bang thong ke....xlsx", "tao_luc": "2026-12-25T17:00:00",
  "tables": { "DungCu": [ {...} ], "BienBan": [...], "KetQua": [...], "GiayCN": [...] },
  "expected": { "bang": {"DungCu":397,"BienBan":31,"KetQua":380,"GiayCN":82},
                "loai": {"GANG":117, ...}, "don_vi": {"ĐZLH":49, ...},
                "ket_qua": {"dat":340,"khong_dat":40,"chua_tn":17} },
  "warnings": ["Dòng 126: chuẩn hóa mã hiệu ...", ...] }
```

## API (đã có ở máy chủ)
- `admin.import` payload `{ nguon, tables }` → `{ ket_qua: { DungCu:{them,cap_nhat,tong}, BienBan:{...}, KetQua:{...}, GiayCN:{...} }, thong_ke: <cùng dạng expected> }`. Lỗi `VALIDATION` có message cần hiển thị. Nạp theo id nên nạp lại cùng file là an toàn (chỉ cập nhật).
- `admin.stats` → thống kê hiện có trên hệ thống (cùng dạng `expected`).
- `danhmuc.get` (đã tải sẵn trong `state.danhMuc`) có `donViQl:[{ma,ten}]`, `loaiDc:[{ma,ten}]` để đổi mã sang tên.

## Giao diện tab Nạp dữ liệu
1. Đoạn mô tả ngắn: "Nạp dụng cụ, biên bản, kết quả và giấy chứng nhận từ file JSON tạo bởi script chuyển đổi Excel. Nạp lại cùng file chỉ cập nhật, không tạo trùng."
2. `<input type="file" accept=".json,application/json">` có `<label>` "Chọn file dữ liệu". Đọc bằng `file.text()`.
3. Sau khi chọn file hợp lệ: hiện tóm tắt — tên nguồn, thời điểm tạo, bảng số dòng mỗi bảng (Dụng cụ / Biên bản / Kết quả thí nghiệm / Giấy chứng nhận), và danh sách cảnh báo (`<details>` có `<summary>` "N cảnh báo khi chuyển đổi", trống thì không hiện). Nút "Nạp lên hệ thống" (`data-action="import-run"`).
4. File lỗi (không phải JSON, thiếu `tables`, `tables` không phải object, bảng không phải mảng): hiện lỗi trong `role="alert"`, không hiện nút nạp.
5. Bấm nạp: vô hiệu nút, chữ "Đang nạp…", gọi `admin.import`. Thành công → câu kết quả kiểu "Đã nạp: Dụng cụ thêm 397, cập nhật 0; Biên bản thêm 31, cập nhật 0; …" trong `role="status"`, rồi **bảng đối soát**.
6. Nút "Xem thống kê hệ thống" (`data-action="import-stats"`) luôn có (kể cả khi chưa chọn file) → gọi `admin.stats` và hiện bảng đối soát (nếu có file thì so với `expected`, không thì chỉ cột hệ thống).
7. **Bảng đối soát**: cột Mục | Theo file | Trên hệ thống | Khớp. Các nhóm dòng: Số dòng mỗi bảng; Theo loại dụng cụ (tên loại từ danh mục, không có thì hiện mã); Theo kết quả (Đạt / Không đạt / Chưa thí nghiệm); Theo đơn vị quản lý (tên đơn vị). Cột Khớp hiển thị "✓ Khớp" (màu `--pass`) hoặc "✗ Lệch" (màu `--fail`) — không chỉ dựa vào màu. Dòng tổng kết phía trên bảng: "Tất cả N mục khớp." hoặc "Có M mục lệch." Khi không có file: bỏ cột Theo file và Khớp.
   Lưu ý: "Trên hệ thống" là toàn bộ dữ liệu trên hệ thống, nên nếu trước đó đã có dữ liệu khác thì có thể lệch — đó là đúng.

## Hàm thuần cần export từ `src/pages/napdulieu.js` (để test)
- `parseImportFile(text)` → `{ ok:true, data }` hoặc `{ ok:false, error:'<câu tiếng Việt>' }`.
- `importSummary(ketQua)` → câu ở bước 5 (bảng theo thứ tự DungCu, BienBan, KetQua, GiayCN, bỏ bảng không có).
- `compareStats(expected, actual, danhMuc)` → `[{ nhom, muc, file, heThong, khop }]`; mục có ở một bên mà bên kia không có thì coi bên kia là 0. Khi `expected` null → `file` và `khop` là null.
- `renderImportPanel(state)` → chuỗi HTML của tab (state gồm file đã đọc, kết quả, so sánh, lỗi).
- Export thêm hàm gắn sự kiện, ví dụ `bindImportPanel(el, state, call, rerender)`, để `quantri.js` gọi.

## Test (`tests/napdulieu.test.js`, vitest + jsdom)
- `parseImportFile`: JSON hỏng; thiếu tables; bảng không phải mảng; file hợp lệ.
- `importSummary`, `compareStats` (khớp, lệch, mục thiếu một bên, expected null, đổi mã sang tên).
- `renderImportPanel` escape tên nguồn/cảnh báo chứa `<script>`.
- Luồng: render trang Quản trị với `call` giả, bấm tab Nạp dữ liệu, giả lập chọn file (gán `files` bằng `Object.defineProperty` và phát sự kiện `change`), bấm "Nạp lên hệ thống" → `call` nhận `('admin.import', { nguon, tables })`, hiển thị câu kết quả và "Tất cả … mục khớp."
