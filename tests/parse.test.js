// Chạy: node tests/parse.test.js
const P = require('../js/parse.js');
const assert = require('assert');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓', name); };

const vb1 = `ĐẢNG BỘ HỌC VIỆN HÀNH CHÍNH
VÀ QUẢN TRỊ CÔNG
ĐẢNG ỦY
*
Số 45-KH/ĐU
ĐẢNG CỘNG SẢN VIỆT NAM
Hà Nội, ngày 05 tháng 12 năm 2026
KẾ HOẠCH
tổ chức kiểm điểm, đánh giá, xếp loại chất lượng
tổ chức đảng và đảng viên năm 2026
-----
Căn cứ Quy định ...`;
t('Văn bản Đảng: ký hiệu, ngày, loại, trích yếu, mục', () => {
  const r = P.analyze(vb1, 'scan001.pdf');
  assert.strictEqual(r.kyHieu, '45-KH/ĐU');
  assert.strictEqual(r.ngay, '2026-12-05');
  assert.strictEqual(r.loai, 'Kế hoạch');
  assert.ok(/^Tổ chức kiểm điểm, đánh giá, xếp loại chất lượng tổ chức đảng và đảng viên năm 2026$/.test(r.trichYeu), r.trichYeu);
  assert.ok(/ĐẢNG BỘ HỌC VIỆN/.test(r.coQuan), r.coQuan);
  assert.strictEqual(r.huong, 'den'); assert.strictEqual(r.cat, 3);
  assert.deepStrictEqual(r.chuDe, [13]);
});

const vb2 = `ĐẢNG ỦY HỌC VIỆN
CHI BỘ KHOA LUẬT
Số: 12-BC/CB
ĐẢNG CỘNG SẢN VIỆT NAM
Hà Nội, ngày 3 tháng 11 năm 2026
BÁO CÁO
Kết quả thực hiện nhiệm vụ tháng 10/2026`;
t('Văn bản đi của Chi bộ → mục 4', () => {
  const r = P.analyze(vb2, 'x.docx');
  assert.strictEqual(r.kyHieu, '12-BC/CB'); assert.strictEqual(r.loai, 'Báo cáo');
  assert.strictEqual(r.huong, 'di'); assert.strictEqual(r.cat, 4); assert.strictEqual(r.ngay, '2026-11-03');
});

t('Văn bản hành chính 123/QĐ-HVHC', () => {
  const r = P.analyze('HỌC VIỆN HÀNH CHÍNH VÀ QUẢN TRỊ CÔNG\nSố: 123/QĐ-HVHCQTC\nQUYẾT ĐỊNH\nVề việc thành lập Hội đồng', 'a.pdf');
  assert.strictEqual(r.kyHieu, '123/QĐ-HVHCQTC'); assert.strictEqual(r.loai, 'Quyết định');
});

t('Công văn V/v', () => {
  const r = P.analyze('ĐẢNG ỦY KHỐI\nSố 1234-CV/ĐUK\nV/v triển khai học tập Nghị quyết\nKính gửi: ...', 'b.pdf');
  assert.strictEqual(r.loai, 'Công văn'); assert.strictEqual(r.trichYeu, 'triển khai học tập Nghị quyết');
});

t('Biên bản họp chi ủy → mục 1; QĐi → Quy định', () => {
  assert.strictEqual(P.analyze('CHI BỘ KHOA LUẬT\nBIÊN BẢN\nHọp Chi ủy tháng 11', 'c.docx').cat, 1);
  assert.strictEqual(P.analyze('Số 294-QĐi/TW', '').loai, 'Quy định');
});

t('Không có chữ: dùng tên tệp', () => {
  const r = P.analyze('', 'Kế hoạch Sinh hoạt chuyên đề năm 2026.docx');
  assert.strictEqual(r.loai, 'Kế hoạch'); assert.ok(r.trichYeu.length > 0); assert.ok(r.chuDe.includes(9));
});

t('Tên tệp chuẩn', () => {
  const nm = P.standardName({ ngay: '2026-12-05', kyHieu: '45-KH/ĐU', loai: 'Kế hoạch', trichYeu: 'Tổ chức kiểm điểm' }, 'pdf');
  assert.strictEqual(nm, '2026-12-05_45-KH-ĐU_Kế hoạch Tổ chức kiểm điểm.pdf');
});

t('Tìm không dấu, cụm từ, chấm điểm', () => {
  const q = P.makeQuery('kiem diem "xep loai"');
  assert.ok(P.score(q, 'Kế hoạch kiểm điểm', '', 'đánh giá, xếp loại chất lượng') > 0);
  assert.strictEqual(P.score(q, 'Kế hoạch kiểm điểm', '', 'không liên quan'), 0);
  assert.ok(P.snippet(q, 'abc kiểm điểm def').includes('kiểm điểm'));
  assert.ok(P.score(P.makeQuery('45-kh/đu'), 'x', '45-KH/ĐU', '') > 0);
});

/* ===== Phân loại cần triển khai / để biết ===== */
const kh = `ĐẢNG BỘ HỌC VIỆN HÀNH CHÍNH
VÀ QUẢN TRỊ CÔNG
Số 52-KH/ĐU
Hà Nội, ngày 05 tháng 12 năm 2026
KẾ HOẠCH
tổ chức kiểm điểm, đánh giá, xếp loại năm 2026
Căn cứ Quy định số 124-QĐ/TW ...
III. TỔ CHỨC THỰC HIỆN
1. Các chi bộ trực thuộc tổ chức kiểm điểm tập thể và cá nhân, hoàn thành trước ngày 20/12/2026.
2. Chi bộ báo cáo kết quả về Văn phòng Đảng ủy trước ngày 25 tháng 12 năm 2026.
Nơi nhận:
- Các chi bộ trực thuộc,
- Lưu VP.`;
t('Kế hoạch giao việc → Cần triển khai, hạn sớm nhất, nơi báo cáo', () => {
  const info = P.analyze(kh, 'a.pdf');
  const r = P.classify(kh, info);
  assert.strictEqual(r.kq, 'trienkhai', JSON.stringify(r));
  assert.strictEqual(r.han, '2026-12-20');
  assert.ok(/Văn phòng Đảng ủy/.test(r.noiGui), r.noiGui);
  assert.ok(/Các chi bộ trực thuộc tổ chức kiểm điểm/.test(r.viec), r.viec);
  assert.ok(/CẦN TRIỂN KHAI · hạn 20\/12\/2026/.test(r.ghiChu), r.ghiChu);
});

const cv = `ĐẢNG ỦY HỌC VIỆN
Số 310-CV/ĐU
V/v đăng ký nhu cầu học lý luận chính trị
Kính gửi: Các chi bộ trực thuộc
Để chuẩn bị mở lớp, Đảng ủy đề nghị các chi bộ rà soát, lập danh sách đảng viên có nhu cầu, gửi về Ban Tổ chức chậm nhất ngày 15/01.`;
t('Công văn đề nghị, hạn không ghi năm → năm sau ngày văn bản', () => {
  const r = P.classify(cv, { loai: 'Công văn', ngay: '2026-12-08' });
  assert.strictEqual(r.kq, 'trienkhai');
  assert.strictEqual(r.han, '2027-01-15');
  assert.ok(/^Ban Tổ chức/.test(r.noiGui), r.noiGui);
  assert.ok(/đề nghị các chi bộ rà soát/.test(r.viec), r.viec);
});

const tb = `ĐẢNG ỦY HỌC VIỆN
Số 88-TB/ĐU
THÔNG BÁO
kết quả Hội nghị Ban Chấp hành Đảng bộ lần thứ 12
Ngày 01/12/2026, Ban Chấp hành Đảng bộ đã họp, thống nhất thông qua báo cáo tình hình năm 2026.
Đảng ủy thông báo kết quả để các đồng chí đảng viên được biết.
Nơi nhận: - Các chi bộ (để biết), - Lưu VP.`;
t('Thông báo kết quả → Để biết', () => {
  const r = P.classify(tb, { loai: 'Thông báo', ngay: '2026-12-02' });
  assert.strictEqual(r.kq, 'debiet', JSON.stringify(r));
  assert.strictEqual(r.viec, '');
  assert.ok(/ĐỂ BIẾT/.test(r.ghiChu));
});

t('Giấy mời → Cần triển khai, hạn = ngày họp', () => {
  const gm = 'GIẤY MỜI\nĐảng ủy trân trọng kính mời đồng chí Bí thư chi bộ dự Hội nghị quán triệt Nghị quyết vào 8h00 ngày 15/12/2026 tại Hội trường A. Đề nghị các đồng chí tham dự đầy đủ.';
  const r = P.classify(gm, { loai: 'Giấy mời', ngay: '2026-12-09' });
  assert.strictEqual(r.kq, 'trienkhai'); assert.strictEqual(r.han, '2026-12-15');
});

t('Không có chữ → chưa rõ', () => {
  assert.strictEqual(P.classify('', {}).kq, 'chuaro');
});

t('Mẫu hạn khác: "chậm nhất vào ngày 3 tháng 1 năm 2027", "hạn nộp: 10/12"', () => {
  assert.strictEqual(P.findHan('gửi chậm nhất vào ngày 3 tháng 1 năm 2027', '2026-12-01'), '2027-01-03');
  assert.strictEqual(P.findHan('Hạn nộp: 10/12', '2026-12-01'), '2026-12-10');
  assert.strictEqual(P.findHan('ngày 05/12/2026 Đảng ủy họp', '2026-12-01'), '');
});
console.log(`\n${n} nhóm kiểm thử đạt.`);
