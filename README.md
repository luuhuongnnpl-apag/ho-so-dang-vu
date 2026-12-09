# PHÚC NGUYÊN · HỒ SƠ ĐẢNG VỤ — Chi bộ Khoa Luật (2025-2027)

Web quản lý văn bản đảng của Chi bộ: **nhận văn bản mới** (kéo thả, tự đọc số ký hiệu, ngày, loại, cơ quan, trích yếu, gợi ý mục lưu rồi lưu thẳng vào đúng thư mục Drive), **tra cứu toàn văn** (gõ không dấu được), **theo dõi việc cần triển khai** theo hạn, **xuất Sổ công văn đến/đi** ra Excel.

- Tệp gốc ở nguyên Google Drive của `luuhuong.dhnv@gmail.com` (thư mục `HỒ SƠ ĐẢNG VỤ 2025-2027`). Web không chép tệp đi đâu.
- Firebase (dự án riêng) giữ: danh sách tài khoản, thông tin tra cứu của từng văn bản, chữ trích từ văn bản để tìm toàn văn, việc cần triển khai.
- Mục **5. Sổ văn bản mật** và **6. Sổ ghi bảo vệ chính trị nội bộ**: không đồng bộ, không lưu, bị chặn cả ở luật Firestore.

## Phân quyền

| Cấp | Xem các mục | Ghi chú |
|---|---|---|
| Quản trị viên | Tất cả (trừ 5, 6) | `luuhuong.dhnv@gmail.com`, `luuhuong.nnpl@gmail.com` là quản trị viên gốc |
| Chi ủy | Tất cả (trừ 5, 6) | |
| Đảng viên | 9, 10, 12, 14, 15, 16 | + mục cấp thêm từng người (vd 11) |

Ô "Được nhập văn bản" cho phép một tài khoản dùng trang Nhận văn bản (người đó còn cần quyền **sửa** thư mục trên Drive).
Đổi bảng quyền: sửa `CATEGORIES` trong `js/config.js` **và** hàm `canCat` trong `firestore.rules` cho khớp.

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
3. **Tài khoản**: thêm Gmail từng đồng chí, chọn cấp. Sau đó bấm **Cấp quyền xem trên Drive theo danh sách** để mỗi người mở được tệp (chỉ xem, đúng các mục theo cấp, không bao giờ cấp thư mục gốc hay mục 5, 6, không gửi thư báo). Khi bớt người, gỡ quyền của họ trực tiếp trên Drive.

## Nhận văn bản mới

Nhận văn bản mới → kéo thả tệp (PDF, Word, Excel, ảnh, bản scan) → web điền sẵn thông tin và mục lưu gợi ý → kiểm tra, sửa nếu cần → (tùy chọn) đánh dấu **Cần triển khai** kèm việc phải làm, hạn, người phụ trách → **Lưu vào hồ sơ**.

- Văn bản đến: mặc định vào `3. SỔ CÔNG VĂN ĐẾN/<tháng.năm>`, tự cấp **số đến** theo năm.
- Văn bản đi: mặc định vào `4. SỔ CÔNG VĂN ĐI/<năm>`.
- Tên tệp chuẩn: `ngày_số-ký-hiệu_Loại Trích yếu.đuôi` (bỏ chọn nếu muốn giữ tên cũ).
- Bản scan, ảnh, Word `.doc` cũ: web nhờ Google Drive nhận dạng chữ tiếng Việt (tạo bản tạm rồi xóa ngay). Không đọc được thì nhập tay.
- Thông tin tự nhận diện chỉ là gợi ý — **luôn kiểm tra trước khi lưu**.

### Tự phân loại: cần triển khai hay để biết

Đọc xong chữ, web chấm điểm theo từ khóa và hiện khung **Tự phân loại** kèm căn cứ và những câu giao việc trích từ văn bản:

- Cộng điểm: "Chi bộ cần thực hiện", "đề nghị/yêu cầu các chi bộ", "các chi bộ tổ chức/triển khai/báo cáo…", "báo cáo/gửi về Đảng ủy, Văn phòng Đảng ủy, Ban…", "tổ chức thực hiện", "triển khai", có thời hạn ("trước ngày…", "chậm nhất ngày…", "hạn nộp…"), giấy mời/triệu tập; loại Kế hoạch, Hướng dẫn, Chỉ thị, Công văn, Giấy mời.
- Trừ điểm: "để biết", "thông báo kết quả", bản tin; loại Thông báo, Báo cáo.
- Từ **3 điểm** trở lên → **Cần triển khai**: tự tích ô triển khai, điền sẵn việc phải làm, hạn (mốc sớm nhất), người phụ trách **Quản trị viên**, ghi chú nơi gửi báo cáo. Bấm **Lưu vào hồ sơ** là việc vào mục "Việc cần triển khai".
- Dưới 3 điểm → **Để biết**: không tạo việc, văn bản mang nhãn "Để biết" (lọc được bằng "Triển khai → Chỉ để biết").
- Người nhập luôn sửa được trước khi lưu; web ghi lại gợi ý của máy và kết quả người xác nhận.
- Sửa từ khóa/điểm: `PL_RULES`, `PL_LOAI`, `PL_NGUONG` trong `js/parse.js`. Người phụ trách mặc định và số ngày nhắc: `NGUOI_PHU_TRACH`, `NHAC_HAN_NGAY` trong `js/config.js`.

**Nhắc hạn:** khi đăng nhập, web báo số việc quá hạn và đến hạn trong 3 ngày; trang chủ có khung "Nhắc hạn", số việc ở danh mục chuyển đỏ, bảng việc tô màu.

Mỗi lần kết nối Drive có hiệu lực khoảng 1 giờ; hết hạn thì bấm "Kết nối Drive" lại.

## Thư mục mới trên Drive

Nếu tạo thêm thư mục cấp 1 trong `HỒ SƠ ĐẢNG VỤ 2025-2027`, thêm một dòng vào `CATEGORIES` (`js/config.js`) với `id` thư mục, số mục và cấp được xem; sửa `canCat` trong `firestore.rules` nếu đảng viên được xem. Khi đồng bộ, thư mục chưa khai báo sẽ được báo và bỏ qua.

## Cấu trúc mã

| Tệp | Nội dung |
|---|---|
| `index.html`, `css/style.css` | Giao diện (theo kiểu Phúc Nguyên Digital) |
| `js/config.js` | Cấu hình Firebase, thư mục Drive, danh mục, phân quyền |
| `js/app.js` | Ứng dụng: đăng nhập, danh mục, tìm kiếm, nhận văn bản, việc triển khai, quản trị |
| `js/parse.js` | Nhận diện số ký hiệu, ngày, loại, cơ quan, trích yếu; gợi ý mục; tìm kiếm không dấu |
| `js/extract.js` | Đọc chữ PDF/Word/Excel ngay trên máy |
| `js/drive.js` | Gọi Google Drive API |
| `firestore.rules` | Luật bảo vệ dữ liệu (dán vào Firebase) |
| `tests/parse.test.js` | Kiểm thử bộ nhận diện: `node tests/parse.test.js` |
