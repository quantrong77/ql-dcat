---
name: verify
description: Kiểm chứng thay đổi của webapp QL DCAT (giao diện Vite, backend Apps Script) bằng cách chạy thật trên dữ liệu giả. Dùng trước khi báo xong, commit hoặc triển khai mọi thay đổi về hành vi.
---

Chạy trong thư mục có `package.json` này, bằng Bash. Chỉ dùng dữ liệu giả: không gọi API thật, không ghi vào Google Sheets thật.

## 1. Kiểm thử tự động (khoảng 1 phút)

Chạy song song trong một lệnh:

```sh
npx vitest run 2>&1 | tail -6 &
npx playwright test --project=desktop --project=mobile --fully-parallel --workers=4 2>&1 | tr -d '\000' | grep -vE "WebServer|^ +ok" | tail -40 &
wait
```

Đạt khi cả hai in `passed` và không có dòng `failed`. Mã thoát của lệnh này không cho biết kết quả vì có ống dẫn: phải đọc chữ in ra.

- Playwright tự build và mở cổng 5181. Mỗi lúc chỉ chạy một lệnh Playwright; báo cổng bận thì tìm phiên đang chạy, không tự tắt tiến trình không phải của mình.
- Chỉ sửa một phần thì trong lúc làm chạy riêng, ví dụ `npx vitest run tests/thietbi.test.js`; trước khi báo xong vẫn chạy đủ.

## 2. Đi thử luồng vừa sửa

Kiểm thử có sẵn không thay cho bước này.

1. Chép `.claude/skills/verify/thu.spec.mau.js` thành `e2e/thu.spec.js`, sửa phần LUỒNG theo thay đổi. Mẫu chạy đủ 3 giao diện (Cổ điển, Tem kiểm định, Nổi mềm) ở 1440px và 390px.
2. Chạy: `npx playwright test thu.spec.js --project=desktop --fully-parallel --workers=4 2>&1 | tr -d '\000' | grep -v WebServer`
3. Mở ảnh `test-results/thu-*.png` bằng Read và nhìn: chữ bị cắt, tràn, đè nhau, nút khó thấy.
4. Đọc lại dữ liệu đã ghi bằng `sim.rows('<Sheet>')`.
5. Luồng đáng giữ thì chuyển thành kiểm thử trong file spec phù hợp. Xóa `e2e/thu.spec.js`.

## 3. Cố làm hỏng

Chọn những mục liên quan tới thay đổi:

- **Chữ giống ngày**: `10/3`, `7.8`, `11-2019`. Sheets đổi thành ngày nếu ghi không qua `cell_`. Ghi rồi đọc lại, kể cả các dòng cũ không liên quan trong cùng sheet (`dbReplaceWhere`, `dbUpsertMany` ghi lại cả bảng).
- **Quyền và phạm vi**: gọi thẳng `sim.call(action, payload, USERS.ql)` với đơn vị khác. Backend phải từ chối; ẩn nút chưa đủ.
- **Đơn vị**: "Tất cả đơn vị", đã chọn một đơn vị, người dùng chỉ có một đơn vị.
- **Mã hiệu**: trùng khác hoa thường, mã cũ đã đổi, dụng cụ đã hủy nhường mã.
- Ô trống, chữ có dấu, `=1+1`, `<img src=x onerror=alert(1)>`, gõ liên tiếp trong ô tìm kiếm, bấm Lưu hai lần.

## 4. Chỗ hay quên

- Lệnh API mới: khai báo quyền trong `backend/Code.js`, thêm vào `tests/backend-dispatch.test.js`; lệnh chỉ đọc thì thêm vào `READS` hoặc `PASS` trong `src/shared.js`.
- File backend mới: thêm vào cả `.claspignore` và `backend/.claspignore`, nếu không sẽ không được đẩy lên.
- Phiên bản: `package.json` và `API_VERSION` trong `backend/Code.js` phải giống nhau.
- Đổi cách dùng: sửa `docs/HUONG_DAN_SU_DUNG.md`. Màn hình trong hướng dẫn thay đổi thì chạy `npm run shots`, xem lại và chỉ giữ ảnh liên quan.

## 5. Dữ liệu riêng tư (repo công khai)

Sau `git add`, lệnh sau phải in `0`:

```sh
git diff --cached -- . ':!package-lock.json' | grep '^+' | grep -cE "AKfycb[A-Za-z0-9_-]{20}|[0-9]{10,}-[a-z0-9]{20,}\.apps\.googleusercontent|/(d|folders)/[A-Za-z0-9_-]{25}|[\"'= ]1[A-Za-z0-9_-]{32}([A-Za-z0-9_-]{11})?([\"' ]|$)|[A-Za-z0-9._%+-]+@gmail\.com"
```

Khác 0 thì xem từng dòng; chỉ chấp nhận ID giả trong kiểm thử. Lệnh không nhận ra tên người và số biên bản thật: tự đọc diff để tìm. Không in ID thật hay địa chỉ API ra màn hình.

## 6. Không kiểm được ở đây

Bản giả lập `e2e/gas-sim.cjs` chỉ bắt chước một phần Google. Những việc sau phải ghi "chưa kiểm" và nhờ người dùng xem trên app thật:

- đăng nhập Google thật, gửi email, trigger nhắc hạn;
- chuyển PDF bằng Google Drive, mẫu DOCX thật, PDF ký trên D-Office;
- tốc độ thật, giới hạn thời gian của Apps Script, định dạng ô trong sheet thật.

Lỗi thật mà bản giả lập không bắt được thì sửa cả bản giả lập để lần sau kiểm thử thấy lỗi.

## 7. Báo cáo

Nêu: đã chạy gì, số kiểm thử đạt hoặc hỏng, luồng đã đi thử, ảnh đã xem, phần chưa kiểm. Hỏi người dùng trước khi push hoặc triển khai: push lên `main` là đăng ngay trang web.
