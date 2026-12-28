# QL DCAT

Webapp quản lý, đăng ký thí nghiệm định kỳ dụng cụ an toàn: Vite + JavaScript thuần (GitHub Pages), backend Google Apps Script, dữ liệu trên Google Sheets/Drive. Trả lời người dùng và viết chữ trên giao diện bằng tiếng Việt.

## Bắt buộc

- **Repo công khai.** Không commit ID Drive/Sheet/script/deployment/client, email và tên người thật, biên bản, Excel, JSON chuyển đổi, `backend/Local.js`, `.clasp.json`, `.env*`. Kiểm thử, ảnh và bản mẫu chỉ dùng dữ liệu giả (`@example.com`). Tìm trong diff trước khi commit (skill `verify`, mục 5). Không in URL API hay ID thật ra màn hình.
- **Hỏi trước khi push `main` hoặc triển khai backend**, mỗi lần một lần hỏi: push `main` là đăng ngay trang web. Cả hai cùng đổi thì triển khai backend trước.
- **Dữ liệu thật chỉ đọc.** Không sửa, xóa trên Google Sheets/Drive thật nếu người dùng chưa đồng ý việc cụ thể đó.
- **Không tự đặt ra số kỹ thuật**: giới hạn dòng rò, điện áp thử, chu kỳ. Quản trị nhập theo tiêu chuẩn, chưa có thì để trống.
- Chạy skill `verify` trước khi báo xong mọi thay đổi về hành vi.

## Đọc khi cần

- `PRODUCT.md`: người dùng, thuật ngữ, nguyên tắc. Đọc trước khi thêm hoặc đổi chức năng.
- `DESIGN.md`: màu, chữ, ba giao diện. Đọc trước khi sửa giao diện.
- `docs/BAN_GIAO.md`: mục 4 triển khai và quay lại bản cũ, mục 8 bảo mật, mục 9 bộ nhớ tạm và giới hạn.
- `docs/HUONG_DAN_SU_DUNG.md`: hiện ngay trong app. Đổi cách dùng thì sửa file này.

## Bẫy đã gặp

- Ghi chữ vào Sheets phải qua `cell_` (thêm dấu `'`), nếu không `10/3` thành ngày và `=…` thành công thức. `dbReplaceWhere` và `dbUpsertMany` ghi lại cả bảng, nên lỗi lan sang dòng không liên quan.
- Quyền và phạm vi đơn vị kiểm ở backend; giao diện chỉ ẩn nút.
- Lệnh API chỉ đọc phải có trong `READS` hoặc `PASS` (`src/shared.js`); thiếu thì mỗi lần gọi xóa hết bộ nhớ tạm.
- File backend mới phải thêm vào cả `.claspignore` và `backend/.claspignore`, nếu không sẽ bị bỏ qua khi đẩy lên.
- Bảng mới có cột mã đơn vị phải thêm vào `UNIT_REFS` (`backend/Catalog.js`).
- Dụng cụ được phép đổi mã hiệu: chỗ nào tìm theo mã phải nhận cả mã cũ, chỗ nào sửa thông tin dụng cụ phải ghi `BienDong`.
- Biên bản và giấy chứng nhận do D-Office cấp số khi ký; app không tự đánh số.
- Luật trong `tem.css`, `mem.css` phải bắt đầu bằng `[data-theme="…"]`. Màn hình mới cần cả dạng điện thoại (≤ 760px).
- Lưu file UTF-8 không BOM; nhiều file dùng CRLF, giữ nguyên kiểu xuống dòng.
- Tăng phiên bản ở cả `package.json` và `API_VERSION` (`backend/Code.js`).
