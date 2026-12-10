# PHÚC NGUYÊN · HỒ SƠ ĐẢNG VỤ — Chi bộ Khoa Luật (2025-2027)

Web quản lý văn bản đảng của Chi bộ: **nhận văn bản mới** (kéo thả, tự đọc số ký hiệu, ngày, loại, cơ quan, trích yếu, gợi ý mục lưu rồi lưu thẳng vào đúng thư mục Drive), **tra cứu toàn văn** (gõ không dấu được), **theo dõi việc cần triển khai** theo hạn, **xuất Sổ công văn đến/đi** ra Excel.

- Tệp gốc ở nguyên Google Drive của `luuhuong.dhnv@gmail.com` (thư mục `HỒ SƠ ĐẢNG VỤ 2025-2027`). Web không chép tệp đi đâu.
- Firebase (dự án riêng) giữ: danh sách tài khoản, thông tin tra cứu của từng văn bản, chữ trích từ văn bản để tìm toàn văn, việc cần triển khai.
- Mục **5. Sổ văn bản mật** và **6. Sổ ghi bảo vệ chính trị nội bộ**: không đồng bộ, không lưu, bị chặn cả ở luật Firestore.

## Phân quyền

Web là công cụ quản lý: chỉ **Quản trị viên** (`luuhuong.dhnv@gmail.com`, `luuhuong.nnpl@gmail.com` và người được thêm) và **Chi ủy** đăng nhập. Đảng viên không có tài khoản.
Cả hai cấp xem mọi mục (trừ 5, 6), Sổ đảng viên, Kiểm tra – giám sát, Thống kê. Chỉ Quản trị viên vào trang Quản trị; ô "Được nhập văn bản" cho phép Chi ủy dùng trang Nhận văn bản.

## Quản lý đảng viên và thống kê tự động

- **Sổ đảng viên**: họ tên, giới tính, năm sinh, ngày vào Đảng, ngày chính thức, chuyển đến/chuyển đi, chức vụ, người theo dõi (dự bị). Không lưu số CCCD.
- **Kiểm tra, giám sát**: mỗi đợt một dòng (năm, loại, đảng viên, nội dung, tổ, tháng, tình trạng, kết quả, văn bản liên quan trong kho).
- **Thống kê đảng viên**: số liệu tại bất kỳ ngày nào (tổng số, chính thức/dự bị, giới tính, tuổi đời, tuổi Đảng), tiến độ KTGS theo năm, tỷ lệ bao phủ KTGS nhiệm kỳ và danh sách chưa được KT/GS, cảnh báo (dự bị đến hạn 12 tháng, đợt quá tháng, dữ liệu cần xác nhận), đoạn số liệu dán vào báo cáo, xuất Excel.
- **Nhập/xuất Excel**: tệp có hai trang tính `DangVien` và `KiemTraGiamSat` (lấy mẫu bằng nút Xuất Excel). Nhập lại cùng "Mã" sẽ cập nhật, không tạo trùng.
- Dữ liệu đảng viên chỉ nằm trong Firestore, **không đưa lên GitHub**.
- **Kiểm tra, giám sát → Theo từng đảng viên**: ma trận đảng viên × năm, tình trạng nhiệm kỳ (đã / có kế hoạch / chưa), số lần tham gia tổ KT/GS.
- **Hội nghị, tập huấn**: điểm danh từng người (có mặt / vắng + lý do / không thuộc diện), tỷ lệ tham dự, số lần tham gia của từng đảng viên.
- **Số liệu kê khai theo kỳ** (tháng, quý, năm, nhiệm kỳ, tùy chọn): biến động đảng viên (đầu kỳ, kết nạp, chuyển đến, chuyển đi, cuối kỳ, chính thức/dự bị), KTGS trong kỳ và danh sách chưa được KT/GS, đi nước ngoài – nhân thân, đảng phí; đoạn văn dán báo cáo, xuất Excel.
- **Sổ đảng phí**: mức đóng, đánh dấu nộp theo tháng, nộp cấp trên, phần trích lại theo tỷ lệ cài đặt (điền theo văn bản hướng dẫn hiện hành), chi phần trích lại, số dư; đọc bảng thu từ Excel thành phiếu nháp; lưới tình hình nộp cả năm; xuất Excel.
- **Đi nước ngoài, nhân thân** (chỉ Quản trị viên): chuyến đi (nước, mục đích, thời gian, đã báo cáo Chi bộ), số nhân thân ở nước ngoài. Chi tiết vẫn lưu ở mục 6 trên Drive.
- **Xác nhận thông tin**: sổ theo dõi đề nghị xác nhận (ngày nhận, ngày trả, văn bản).
- **Phiếu nháp từ văn bản** (nút "Đọc số liệu" trong thông tin văn bản): web đọc biên bản (có mặt/vắng), kế hoạch/báo cáo KTGS (người, tháng), quyết định (kết nạp, công nhận chính thức, chuyển sinh hoạt, cử đi nước ngoài) → đề xuất; chỉ mục được chọn và bấm lưu mới vào sổ.
- Tài khoản **Phụ trách đảng phí**: chỉ vào được Sổ đảng phí.

**Sau mỗi lần cập nhật web có thêm sổ mới, dán lại `firestore.rules` vào Firebase → Firestore → Rules → Publish.**

## Cài đặt (một lần, khoảng 20 phút) — làm bằng tài khoản `luuhuong.dhnv@gmail.com`

1. **Tạo dự án Firebase riêng**: vào https://console.firebase.google.com → *Add project* → đặt tên (vd `pn-ho-so-dang-vu`) → có thể tắt Google Analytics → *Create*.
2. **Lấy cấu hình web**: trong dự án → biểu tượng `</>` (*Add app → Web*) → đặt tên → *Register*. Sao chép các giá trị trong khối `firebaseConfig` dán vào `FIREBASE` trong `js/config.js`.
   (Các giá trị này được phép công khai; dữ liệu được bảo vệ bằng luật Firestore ở bước 4.)
3. **Bật đăng nhập Google**: *Build → Authentication → Get started → Sign-in method → Google → Enable* → *Save*.
   Rồi *Settings → Authorized domains → Add domain* → `luuhuongnnpl-apag.github.io`.
4. **Tạo cơ sở dữ liệu**: *Build → Firestore Database → Create database* → chọn vùng `asia-southeast1` → chế độ *production*.
   Vào thẻ *Rules*, xóa hết, dán toàn bộ nội dung tệp `firestore.rules` → *Publish*.
5. **Bật Google Drive API** cho dự án: mở https://console.cloud.google.com/apis/library/drive.googleapis.com (chọn đúng dự án vừa tạo ở góc trên) → *Enable*.
6. **Màn hình xin quyền Google** (*APIs & Services → OAuth consent screen*, hoặc *Google Auth Platform* ở giao diện mới): chọn *External*, điền tên ứng dụng và email, rồi chuyển trạng thái sang **In production** (nếu để *Testing*, chỉ những Gmail được thêm làm *test user* mới đăng nhập được).
   Vì web xin quyền Drive mà ứng dụng chưa được Google thẩm định, lần đầu bấm "Kết nối Drive" Google sẽ cảnh báo: bấm *Nâng cao / Advanced* → *Đi tới … (không an toàn)* → cho phép. Chỉ người nhập văn bản gặp bước này; đảng viên chỉ đăng nhập thì không.
7. Đẩy `js/config.js` đã điền lên GitHub (GitHub Pages của repo đã bật sẵn). Mở https://luuhuongnnpl-apag.github.io/ho-so-dang-vu/.

## Dùng lần đầu

1. Đăng nhập bằng `luuhuong.dhnv@gmail.com` → **Quản trị** → **Đồng bộ từ Drive** (nạp toàn bộ văn bản đang có, chỉ đọc, không sửa/xóa gì trên Drive).
2. **Đọc nội dung các văn bản chưa đọc** để tìm được toàn văn. Đánh dấu "kèm nhận dạng chữ bản scan" nếu muốn đọc cả bản scan (chậm hơn).
3. **Tài khoản** (nếu cần): thêm Gmail các đồng chí Chi ủy, rồi bấm **Cấp quyền xem trên Drive theo danh sách** (chỉ xem, không bao giờ cấp thư mục gốc hay mục 5, 6).
4. **Sổ đảng viên → Nhập từ Excel**: nạp tệp dữ liệu ban đầu; xử lý các dòng "Cần xác nhận" ở trang Thống kê.

## Nhận văn bản mới

Nhận văn bản mới → kéo thả tệp (PDF, Word, Excel, ảnh, bản scan) → web điền sẵn thông tin và mục lưu gợi ý → kiểm tra, sửa nếu cần → (tùy chọn) đánh dấu **Cần triển khai** kèm việc phải làm, hạn, người phụ trách → **Lưu vào hồ sơ**.

- Văn bản đến: mặc định vào `3. SỔ CÔNG VĂN ĐẾN/<tháng.năm>`, tự cấp **số đến** theo năm.
- Văn bản đi: mặc định vào `4. SỔ CÔNG VĂN ĐI/<năm>`.
- Tên tệp chuẩn: `ngày_số-ký-hiệu_Loại Trích yếu.đuôi` (bỏ chọn nếu muốn giữ tên cũ).
- Bản scan, ảnh, Word `.doc` cũ: web nhờ Google Drive nhận dạng chữ tiếng Việt (tạo bản tạm rồi xóa ngay). Không đọc được thì nhập tay.
- Thông tin tự nhận diện chỉ là gợi ý — **luôn kiểm tra trước khi lưu**.

Mỗi lần kết nối Drive có hiệu lực khoảng 1 giờ; hết hạn thì bấm "Kết nối Drive" lại.

## Thư mục mới trên Drive

Nếu tạo thêm thư mục cấp 1 trong `HỒ SƠ ĐẢNG VỤ 2025-2027`, thêm một dòng vào `CATEGORIES` (`js/config.js`) với `id` thư mục, số mục và cấp được xem; sửa `canCat` trong `firestore.rules` nếu đảng viên được xem. Khi đồng bộ, thư mục chưa khai báo sẽ được báo và bỏ qua.

## Cấu trúc mã

| Tệp | Nội dung |
|---|---|
| `index.html`, `css/style.css` | Giao diện (theo kiểu Phúc Nguyên Digital) |
| `js/config.js` | Cấu hình Firebase, thư mục Drive, danh mục, phân quyền |
| `js/app.js` | Ứng dụng: đăng nhập, danh mục, tìm kiếm, nhận văn bản, việc triển khai, quản trị |
| `js/quanly.js` | Sổ đảng viên, kiểm tra – giám sát, hội nghị – tập huấn, thống kê, nhập/xuất Excel |
| `js/kekhai.js` | Số liệu kê khai theo kỳ, sổ đảng phí, đi nước ngoài – nhân thân, xác nhận thông tin, phiếu nháp từ văn bản |
| `js/parse.js` | Nhận diện số ký hiệu, ngày, loại, cơ quan, trích yếu; gợi ý mục; tìm kiếm không dấu |
| `js/extract.js` | Đọc chữ PDF/Word/Excel ngay trên máy |
| `js/drive.js` | Gọi Google Drive API |
| `firestore.rules` | Luật bảo vệ dữ liệu (dán vào Firebase) |
| `tests/parse.test.js` | Kiểm thử bộ nhận diện: `node tests/parse.test.js` |
