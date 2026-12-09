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
console.log(`\n${n} nhóm kiểm thử đạt.`);
