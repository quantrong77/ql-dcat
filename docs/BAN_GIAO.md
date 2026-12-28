# Tài liệu bàn giao và vận hành QL DCAT

Tài liệu dành cho người quản trị kỹ thuật tiếp nhận phần mềm: kiến trúc, cấu hình, cách triển khai, kiểm thử và các việc vận hành định kỳ.

Tài liệu không ghi ID hay email thật. Các giá trị trong `<...>` lấy từ cấu hình thực tế đang dùng.

## 1. Kiến trúc

| Lớp | Thành phần | Nơi lưu mã |
|---|---|---|
| Giao diện | Ứng dụng web tĩnh (Vite, JavaScript thuần), chạy trên GitHub Pages | `src/`, `index.html` |
| Nghiệp vụ / API | Google Apps Script Web App, một điểm vào `doPost` nhận `{action, payload, idToken}` | `backend/` |
| Dữ liệu | Google Sheet (các bảng trong `backend/Schema.js`) và thư mục Google Drive | Tài khoản Google của đơn vị |

Cách hoạt động:

- **Đăng nhập**: Google Identity Services cấp ID token trên trình duyệt. Mỗi lời gọi API gửi kèm token này. Backend kiểm tra token với Google (`tokeninfo`): đúng `aud` là Client ID, email đã xác thực, tài khoản có trong bảng `Users` và đang hoạt động.
- **Phân quyền**: quyền kiểm tra ở backend theo bậc vai trò (`backend/Permissions.js`) và phạm vi đơn vị. Giao diện chỉ ẩn hoặc hiện nút, không phải lớp bảo vệ.
- **Tạo văn bản**:
  - DOCX tạo trên trình duyệt từ mẫu có trường `{{...}}` (`src/docgen/`).
  - PDF do backend chuyển đổi qua Google Drive.
  - Báo cáo Excel tạo trên trình duyệt (`src/report/xlsx.js`).
  - Đọc biên bản cũ DOCX/PDF trên trình duyệt (`src/import/`).
- **Ghi dữ liệu**:
  - Mọi thao tác ghi đi qua `LockService` để tránh hai người ghi đè nhau.
  - Chuỗi bắt đầu bằng `= + - @` được thêm dấu `'` để Sheets không coi là công thức.
  - Thao tác quan trọng được ghi vào bảng `NhatKy`.

## 2. Tài khoản và quyền truy cập

- **Tài khoản chủ**: Apps Script, Google Sheet dữ liệu và thư mục Drive gốc thuộc cùng một tài khoản Google của đơn vị. Web App chạy dưới quyền tài khoản này (`executeAs: USER_DEPLOYING`) và cho phép mọi người gọi (`ANYONE_ANONYMOUS`). Việc chặn truy cập do backend kiểm tra ID token.
- **Không chia sẻ dữ liệu trực tiếp**: không cần chia sẻ Sheet hay thư mục Drive cho người dùng. Người dùng chỉ làm việc qua phần mềm.
- **Google Cloud**: dự án chứa OAuth Client ID loại Web application.
  - *Authorized JavaScript origins* phải có địa chỉ GitHub Pages (`https://<tài khoản>.github.io`).
  - Khi chạy thử trên máy, thêm `http://localhost:5173`.
- **GitHub**: repository chứa mã nguồn. Pages lấy bản build từ GitHub Actions.

Danh sách người dùng và vai trò quản lý trong phần mềm (Quản trị → Người dùng). Admin đầu tiên được tạo bởi `setupProject()` từ `ADMIN_EMAIL`.

## 3. Cấu hình

### 3.1. Script Properties (Apps Script → Project Settings)

| Khóa | Giá trị |
|---|---|
| `SPREADSHEET_ID` | ID Google Sheet dữ liệu |
| `DRIVE_ROOT_ID` | ID thư mục Drive gốc chứa biên bản |
| `GOOGLE_CLIENT_ID` | OAuth Client ID (phải trùng với biến build `VITE_GOOGLE_CLIENT_ID`) |

`setupProject()` ghi các khóa này từ `backend/Local.js`, tạo các bảng còn thiếu và nạp danh mục gốc (đơn vị, loại dụng cụ, admin đầu tiên).

- Mẫu của file là `backend/Local.example.js`.
- Hàm chạy lại được nhiều lần, không xóa dữ liệu có sẵn.
- `Local.js` chứa ID thật nên **không commit** (đã có trong `.gitignore`).

### 3.2. Thư mục Drive (tự tạo dưới thư mục gốc)

| Thư mục | Nội dung |
|---|---|
| `Bien ban/<năm>/...` | DOCX, PDF biên bản ban hành trên phần mềm, PDF đã ký, giấy CN |
| `Bien ban cu/<năm>` | Biên bản cũ nạp vào |
| `Mau bien ban` | Các mẫu DOCX đã nạp |
| `Tieu chuan` | Tiêu chuẩn (PDF, DOCX) Quản trị nạp ở trang Tiêu chuẩn; thông tin và loại dụng cụ áp dụng ở sheet `TieuChuan` (tự tạo khi dùng lần đầu) |
| `_tam` | File tạm khi chuyển DOCX sang PDF (tự chuyển vào thùng rác) |

### 3.3. Biến GitHub (Settings → Secrets and variables → Actions → Variables)

| Biến | Giá trị |
|---|---|
| `VITE_API_URL` | URL Web App, dạng `https://script.google.com/macros/s/<deployment id>/exec` |
| `VITE_GOOGLE_CLIENT_ID` | OAuth Client ID |

Khi chạy trên máy, chép `.env.example` thành `.env` và điền hai giá trị trên. `.env` không commit.

## 4. Triển khai

### 4.1. Backend (Apps Script)

Từ thư mục `webapp`, sau khi `npx clasp login` bằng tài khoản chủ:

```sh
npx clasp push --force
npx clasp create-version "<mô tả>"
npx clasp update-deployment <deployment id> -V <số phiên bản> -d "<mô tả>"
```

Một số lưu ý:

- **Giữ nguyên deployment ID**: dùng `update-deployment` thay vì tạo deployment mới, để URL API không đổi và không phải build lại giao diện.
- **File mới trong `backend/`** phải được thêm vào cả `.claspignore` và `backend/.claspignore` (dạng `!TenFile.js`).
- **Kiểm tra sau khi triển khai**: gửi `{"action":"ping"}` tới URL Web App. Kết quả có `version` bằng `API_VERSION` trong `backend/Code.js`.
- **Không lưu file có BOM**: Apps Script báo lỗi cú pháp với BOM. Windows PowerShell 5.1 thêm BOM khi ghi UTF-8, nên lưu file bằng trình soạn thảo ở dạng UTF-8 không BOM.

### 4.2. Giao diện (GitHub Pages)

Mỗi lần push lên nhánh `main`, workflow `.github/workflows/deploy.yml` chạy:

1. `npm ci`
2. `npm test` (kiểm thử đơn vị)
3. Cài Chromium, rồi `npm run e2e` (kiểm thử đầu cuối)
4. Build với hai biến GitHub
5. Đưa lên Pages

Nếu một bước kiểm thử lỗi thì không triển khai. Bản đang chạy vẫn giữ nguyên.

Bản build có Content-Security-Policy (`vite.config.js`). Chỉ cho phép script từ chính trang và Google Identity Services, và chỉ gọi tới URL API cùng Google. Nếu đổi nơi đặt API hay thêm thư viện tải từ ngoài, phải sửa `cspFor()`.

### 4.3. Quay lại bản trước

- **Backend**: `npx clasp update-deployment <deployment id> -V <phiên bản cũ>`.
- **Cột mới trên Google Sheets**: phiên bản mới có thể thêm cột vào bảng. Từ 1.37.1, máy chủ bỏ qua cột nó không biết nên quay lại được ngay. Quay về **1.36.0 trở về trước** thì phải xóa cột `trang_thai` ở bảng `GiayCN` trước (chép bảng ra bản dự phòng rồi mới xóa: mất trạng thái Đang soạn, không mất số giấy), sau đó bấm Đồng bộ danh mục hoặc chờ 10 phút cho hết bộ nhớ tạm. Bỏ qua bước này thì trang Ban hành và chi tiết dụng cụ báo lỗi.
- **Giao diện**: `git revert` commit lỗi rồi push, hoặc chạy lại workflow của commit cũ trong tab Actions.

## 5. Việc cần làm khi bàn giao

1. **Trigger nhắc hạn**: trong Apps Script, mở Trình kích hoạt (Triggers) và thêm trigger cho hàm `sendDueReminders`, loại theo thời gian, hằng ngày, khung 7–8 giờ.
2. **Email đơn vị**: nhập "Email nhận cảnh báo" cho từng đơn vị (Quản trị → Danh mục → Đơn vị quản lý). Bật công tắc ở Quản trị → Nhắc hạn khi sẵn sàng.
3. **Đăng nhập thật**: đăng nhập trên trang GitHub Pages bằng tài khoản thật sau mỗi lần đổi CSP hoặc Client ID. Mở công cụ nhà phát triển (F12) → Console, kiểm tra không có lỗi "Content Security Policy".
4. **Thử luồng thật**:
   - nạp một biên bản cũ;
   - lập một biên bản nháp, hoàn tất, nạp PDF đã ký;
   - xóa biên bản thử nếu cần (biên bản nháp xóa được bằng **Xóa nháp**).
5. **Người dùng thật**: thêm người dùng, phân công thí nghiệm cho từng đội.

## 6. Vận hành định kỳ

- **Sao lưu**: mỗi tháng tạo bản sao Google Sheet dữ liệu (File → Tạo bản sao). Thư mục Drive có lịch sử phiên bản của Google; nếu cần giữ lâu, sao chép thư mục `Bien ban` sang nơi lưu trữ khác.
- **Hạn mức email**: Apps Script giới hạn số email mỗi ngày (khoảng 100 với tài khoản thường, 1.500 với Google Workspace). Số còn lại hiện ở Quản trị → Nhắc hạn.
- **Nhật ký**: bảng `NhatKy` ghi người, thời điểm, thao tác. Dùng khi cần tra lại ai đã sửa gì. Lỗi của trigger xem ở Apps Script → Executions.
- **Mẫu biên bản**: khi đổi mẫu, nạp DOCX mới qua Quản trị → Mẫu biên bản. Mẫu phải giữ các trường `{{...}}` bắt buộc. Công cụ `scripts/templatize_docx.py` chèn trường vào mẫu gốc.
- **Chu kỳ thí nghiệm**: sửa ở Danh mục → Loại dụng cụ. Hạn của dụng cụ được tính lại theo chu kỳ mới ở lần ban hành kế tiếp.

## 7. Kiểm thử

```sh
npm test        # kiểm thử đơn vị (vitest), gồm cả backend chạy trong Node
npm run e2e     # kiểm thử đầu cuối (Playwright) trên bản build có CSP, máy tính và điện thoại
npm run shots   # chụp lại ảnh cho hướng dẫn sử dụng vào docs/img
```

Lần đầu chạy Playwright: `npx playwright install chromium`.

Kiểm thử đầu cuối không gọi Google thật. `e2e/gas-sim.cjs` chạy chính mã `backend/*.js` trong Node, với Sheet, Drive, email giả lập trong bộ nhớ, và token giả. Nhờ đó kiểm thử chạy được trên CI mà không cần tài khoản.

Các nhóm kiểm thử chính:

| File | Nội dung |
|---|---|
| `e2e/access.spec.js` | Đăng nhập, tài khoản chưa đăng ký, token giả sai `aud`, phạm vi đơn vị |
| `e2e/bienban.spec.js` | Luồng biên bản đầy đủ: mẫu, nháp, kết quả, đề xuất, hoàn tất, nạp PDF đã ký, thống kê |
| `e2e/quanly.spec.js` | Thêm dụng cụ, hư hỏng, đợt và đăng ký, lọc và xuất Excel |
| `e2e/mobile.spec.js` | Trang Hiện trường trên điện thoại (màn nhập dạng thẻ); giao diện điện thoại: thanh dưới 5 mục, mục Thêm, chip tình trạng, bảng lọc, danh sách dòng gọn; không tràn ngang |
| `e2e/a11y.spec.js` | Rà trợ năng tự động bằng axe-core (WCAG 2.1 AA): các trang chính, màn đăng nhập, màn nhập thẻ trên điện thoại, các trang ở giao diện điện thoại (kể cả bảng lọc đang mở); lỗi mức nghiêm trọng làm test hỏng. Nút Google đăng nhập do Google vẽ nên được loại trừ |
| `e2e/security.spec.js` | Chèn công thức, XSS, quyền API, dữ liệu sai dạng, lộ thông tin lỗi |

## 8. Bảo mật

Đã kiểm tra ở giai đoạn 11:

- Mọi API ghi và đọc theo đơn vị đều kiểm tra quyền và phạm vi ở backend.
- Token sai `aud`, hết hạn, email chưa xác thực đều bị từ chối.
- Dữ liệu nhập được hiển thị qua hàm thoát HTML. Kiểm thử XSS chạy trên mọi trang.
- Dữ liệu ghi vào Sheet không thể thành công thức. Kiểm thử bao trùm mọi bảng, kể cả `Users` và `NhatKy`.
- Lỗi nội bộ chỉ trả "Đã xảy ra lỗi nội bộ.", không lộ chi tiết.
- CSP chặn script lạ. Referrer chỉ gửi nguồn trang.
- Lịch sử git không chứa ID thật, email thật hay dữ liệu biên bản.
- `npm audit`: thư viện chạy trên trang 0 lỗ hổng. Lỗ hổng mức trung bình chỉ nằm ở công cụ phát triển (vitest, esbuild), không vào bản build.

Quy tắc khi sửa mã:

- Không commit `backend/Local.js`, `.clasp.json`, `.env`, dữ liệu biên bản, file Excel hay JSON chuyển đổi.
- Trước khi push, tìm trong `git diff --cached` các ID, email và tên người thật.
- Dữ liệu trong kiểm thử và ảnh hướng dẫn chỉ dùng tên giả, email `@example.com`.

## 9. Giới hạn đã biết

- Apps Script trả lời chậm hơn máy chủ riêng (thường 1–3 giây mỗi yêu cầu). Để bớt chờ, giao diện gộp các lệnh phát ra cùng lúc thành một yêu cầu `batch` (`src/api.js`), máy chủ đọc mỗi sheet một lần mỗi yêu cầu. Từ 1.28.0, máy chủ nhớ tạm cả các bảng lớn (DungCu, BienBan, KetQua, GiayCN, DangKy, DangKyDC, BienDong, DeXuat, TieuChuan, Template) trong CacheService 10 phút, danh mục và người dùng 3 phút (`DB_CACHED_` trong `backend/Db.js`); bảng lớn được chia mẩu 30 000 ký tự. Ghi qua phần mềm thì xóa ngay; sửa tay trên Google Sheets thì bấm Đồng bộ danh mục (Quản trị → Phân công thí nghiệm) để thấy ngay. Thao tác chuyển PDF có thể tới 10 giây. Từ 1.26.0, trang nhớ dữ liệu đã đọc trong tab trình duyệt (`src/shared.js`): mở lại một trang trong 30 giây thì không gọi máy chủ; trong 10 phút thì hiện ngay bản đã nhớ và tải lại ngầm, dữ liệu khác thì tự vẽ lại (hoặc hiện nút "Cập nhật" nếu người dùng đang thao tác). Mọi thao tác ghi xóa toàn bộ bản nhớ. Lúc rảnh sau đăng nhập và khi rê chuột vào menu, `src/prefetch.js` tải trước dữ liệu các trang; thêm lệnh đọc mới cho một trang thì cập nhật `ROUTE_DATA` và danh sách `READS`/`PASS` trong `src/shared.js` (lệnh không có trong hai danh sách được coi là ghi).
- Bản tạm: các sheet Users, PhanCong, DonViQL, DonViTN, LoaiDC, CauHinh, DotTN được giữ 3 phút trong CacheService (`backend/Db.js`). Sửa qua phần mềm thì thấy ngay; **sửa tay trên Google Sheets** thì tối đa 3 phút mới có hiệu lực, hoặc vào Quản trị bấm Đồng bộ danh mục để xóa bản tạm ngay. Trình duyệt giữ danh mục 5 phút và thông tin tài khoản 10 phút (đăng xuất để xóa).
- Một lần chạy Apps Script tối đa 6 phút. Nạp dữ liệu rất lớn nên chia nhiều file.
- Đọc số, ngày từ PDF đã ký dựa vào vị trí ô ký của D-Office. Nếu D-Office đổi bố cục, phải nhập tay và cập nhật bộ đọc (`src/import/`).
- Hộp thoại chọn thư mục lưu chỉ có trên Chrome và Edge. Trình duyệt khác tải về thư mục Tải xuống.
- Thống kê "không đạt" tính cả những dòng ghi "Không Đạt" viết hoa, nên có thể lớn hơn file Excel cũ (ví dụ 40 so với 37 ở dữ liệu 15/06).

## 10. Cấu trúc mã nguồn

| Đường dẫn | Nội dung |
|---|---|
| `src/pages/` | Các trang: dashboard, thietbi, kehoach, banhanh (cả Hiện trường; trên điện thoại màn nhập dạng thẻ ở `entry.js`), gioithieu, napbienban, tieuchuan (tra cứu tiêu chuẩn), quantri, danhmuc, chuky (chu kỳ thí nghiệm, tính lại hạn), maubienban, nhachan, napdulieu, tracuu |
| `src/docgen/` | Điền mẫu DOCX, giấy CN, QR, lưu file |
| `src/import/` | Đọc biên bản cũ DOCX/PDF |
| `src/report/` | Thống kê, biểu đồ, thanh giá treo mũ (`rack.js`), xuất Excel |
| `src/components/` | Menu chính (`nav.js`: menu trái ở giao diện Cổ điển, tab ngang trong header xanh ở giao diện Tem kiểm định; điện thoại là thanh dưới), icon 3D hoặc tròn phẳng theo giao diện (`icons3d.js`, màu theo biến `--st-*` trong `tokens.css`), giao diện thứ hai "Tem kiểm định" (`src/styles/tem.css`, `src/theme.js`, giao diện thứ ba "Nổi mềm" (`src/styles/mem.css`), chọn ở `src/pages/giaodien.js`, mô tả trong `DESIGN.md`), nút về đầu trang (`backtotop.js`), thanh header (`topbar.js`): ngữ cảnh trang, trạng thái lưu, biên bản đang nhập, hướng dẫn, tài khoản; tủ dụng cụ trang Thiết bị (`cabinet.js`) và hình vẽ dụng cụ (`toolicons.js`, vẽ mới, không dùng ảnh có bản quyền); câu khẩu hiệu chạy dưới header (`slogan.js`); chân trang Công ty Truyền tải điện 3 và phiên bản (`footer.js`, trang Giới thiệu là `src/pages/gioithieu.js`, route `#/gioi-thieu`); giao diện riêng cho điện thoại ≤ 760px (`mobile.js`: bảng lọc trượt từ dưới lên, dòng gọn, vẽ lại khi đổi cỡ màn hình; mục Thêm là `src/pages/them.js`, route `#/them`); ảnh công nhân điện ở màn đăng nhập là `src/assets/cong-nhan.jpg` (ảnh do đơn vị cung cấp, đã cắt bỏ chữ) |
| `src/shared.js` | Nhớ dữ liệu đọc (30 giây dùng ngay, 10 phút dùng rồi tải lại ngầm), xóa khi có thao tác ghi hoặc đăng xuất |
| `src/prefetch.js` | Tải trước dữ liệu trang lúc rảnh và khi rê chuột/chạm vào menu |
| `src/report/dangky.js` | File Excel đăng ký theo dụng cụ: mẫu trống (danh sách chọn từ Danh mục), đọc file đã điền (theo tên cột), xuất danh sách đợt. Máy chủ: `dangky.import`, `dangkydc.add`, `dangkydc.remove` trong `backend/Plan.js`, bảng `DangKyDC` |
| `backend/Code.js` | Điểm vào, bảng định tuyến `getRoutes_()`, `API_VERSION` |
| `backend/Auth.js`, `Permissions.js` | Xác thực token, vai trò, phạm vi |
| `backend/Db.js`, `Schema.js` | Đọc ghi Sheet, định nghĩa bảng |
| `backend/Catalog.js`, `Issue.js`, `Plan.js`, `OldBB.js`, `Report.js`, `Docs.js`, `Admin.js`, `Import.js`, `Standard.js`, `Account.js` | Nghiệp vụ theo nhóm (`Account.js`: đăng ký tài khoản, bảng `YeuCauTK`, thao tác `taikhoan.*` chỉ cần token Google, `yeucau.*` cho Quản trị, duyệt = lưu người dùng; `Standard.js`: tiêu chuẩn; `loaidc.save` với `ap_dung_lai` tính lại hạn TN tiếp trong `Catalog.js`) |
| `scripts/` | Công cụ chuyển dữ liệu Excel/PDF cũ, chèn trường vào mẫu DOCX |
| `tests/`, `e2e/` | Kiểm thử đơn vị và đầu cuối |
| `docs/` | Hướng dẫn sử dụng, tài liệu này, ảnh minh họa. Hướng dẫn hiển thị ngay trong app ở trang `#/huong-dan` (`src/pages/huongdan.js`, khung xem nhanh trong `src/components/guide.js`): nội dung đọc từ `docs/HUONG_DAN_SU_DUNG.md` và ảnh `docs/img` lúc build, nên sửa file .md rồi build lại là app cập nhật. Đổi tên mục thì sửa `PAGE_HELP` trong `topbar.js` (bài kiểm tra `tests/markdown.test.js` báo nếu mục không còn) |
