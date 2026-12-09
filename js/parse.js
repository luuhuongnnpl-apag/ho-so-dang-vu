/* Nhận diện thông tin văn bản từ chữ đọc được — chỉ là GỢI Ý, người nhập luôn xác nhận lại.
   Không phụ thuộc trình duyệt để chạy thử được bằng Node (tests/parse.test.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PNParse = factory();
})(this, function () {
  'use strict';

  // Chữ viết tắt tên loại trong ký hiệu văn bản (sửa/bổ sung tại đây nếu gặp loại mới)
  var ABBR = {
    NQ: 'Nghị quyết', 'QĐ': 'Quyết định', 'QĐI': 'Quy định', QC: 'Quy chế', CT: 'Chỉ thị', KL: 'Kết luận',
    HD: 'Hướng dẫn', KH: 'Kế hoạch', BC: 'Báo cáo', TB: 'Thông báo', TTR: 'Tờ trình', CTR: 'Chương trình',
    'ĐA': 'Đề án', PA: 'Phương án', CV: 'Công văn', GM: 'Giấy mời', GGT: 'Giấy giới thiệu', BB: 'Biên bản',
    TTRI: 'Thông tri', DS: 'Danh sách'
  };
  // Tên loại có thể đứng thành dòng tiêu đề riêng (viết hoa)
  var TITLES = ['NGHỊ QUYẾT', 'QUYẾT ĐỊNH', 'QUY ĐỊNH', 'QUY CHẾ', 'CHỈ THỊ', 'KẾT LUẬN', 'HƯỚNG DẪN', 'KẾ HOẠCH',
    'BÁO CÁO', 'THÔNG BÁO', 'TỜ TRÌNH', 'CHƯƠNG TRÌNH', 'ĐỀ ÁN', 'PHƯƠNG ÁN', 'GIẤY MỜI', 'GIẤY GIỚI THIỆU',
    'BIÊN BẢN', 'DANH SÁCH', 'THÔNG TRI', 'ĐỀ CƯƠNG', 'CÔNG VĂN'];
  var LOAI_LIST = ['Nghị quyết', 'Quyết định', 'Quy định', 'Quy chế', 'Chỉ thị', 'Kết luận', 'Hướng dẫn', 'Kế hoạch',
    'Báo cáo', 'Thông báo', 'Tờ trình', 'Chương trình', 'Đề án', 'Phương án', 'Công văn', 'Giấy mời',
    'Giấy giới thiệu', 'Biên bản', 'Danh sách', 'Thông tri', 'Đề cương', 'Bảng tổng hợp', 'Khác'];

  function fold(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  }
  function cap(s) { s = String(s || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  /** Ký hiệu: kiểu văn bản Đảng "45-KH/ĐU" hoặc kiểu hành chính "123/QĐ-HVHC". */
  function findKyHieu(text) {
    var head = String(text || '').slice(0, 4000);
    var reDang = /(?:^|[^\d\w])(\d{1,5})\s*[-–]\s*([A-ZĐ][A-Za-zĐđ]{0,4})\s*\/\s*([A-ZĐ][A-ZĐ0-9]{0,14}(?:\s*[-–.]\s*[A-ZĐ0-9]{1,14}){0,3})/;
    var reHC = /(?:^|[^\d\w])(\d{1,5})\s*\/\s*(?:(\d{4})\s*\/\s*)?([A-ZĐ][A-Za-zĐđ]{0,4})\s*[-–]\s*([A-ZĐ][A-ZĐ0-9]{0,14}(?:\s*[-–]\s*[A-ZĐ0-9]{1,14}){0,3})/;
    // Ưu tiên chuỗi đứng sau chữ "Số"
    var so = head.match(/S[ốô]\s*[:.]?\s*([^\n]{3,60})/);
    var cands = so ? [so[1], head] : [head];
    for (var i = 0; i < cands.length; i++) {
      var m = cands[i].match(reDang);
      if (m) {
        var t = m[2].toUpperCase(), coQuan = m[3].replace(/\s+/g, '').replace(/–/g, '-');
        return { so: m[1], loaiVT: t, coQuanVT: coQuan, kyHieu: m[1] + '-' + m[2] + '/' + coQuan, kieu: 'dang' };
      }
      m = cands[i].match(reHC);
      if (m) {
        var t2 = m[3].toUpperCase(), cq = m[4].replace(/\s+/g, '').replace(/–/g, '-');
        return { so: m[1], loaiVT: t2, coQuanVT: cq, kyHieu: m[1] + '/' + (m[2] ? m[2] + '/' : '') + m[3] + '-' + cq, kieu: 'hanhchinh' };
      }
    }
    return null;
  }

  /** Ngày ban hành: "ngày 05 tháng 12 năm 2026" hoặc "05/12/2026". */
  function findNgay(text) {
    var head = String(text || '').slice(0, 5000);
    var m = head.match(/ng[àa]y\s+(\d{1,2})\s+th[áa]ng\s+(\d{1,2})\s+n[ăa]m\s+(\d{4})/i);
    if (!m) m = head.match(/(?:^|[^\d])(\d{1,2})\s*[\/.-]\s*(\d{1,2})\s*[\/.-]\s*(20\d{2})(?!\d)/);
    if (!m) return '';
    var d = +m[1], mo = +m[2], y = +m[3];
    if (d < 1 || d > 31 || mo < 1 || mo > 12 || y < 1990 || y > 2100) return '';
    return y + '-' + pad(mo) + '-' + pad(d);
  }

  function lines(text) {
    return String(text || '').split(/\r?\n/).map(clean).filter(Boolean);
  }
  function isUpperLine(l) { return l === l.toUpperCase() && /[A-ZÀ-Ỹ]/.test(l); }

  /** Loại văn bản + trích yếu từ dòng tiêu đề. */
  function findTieuDe(text) {
    var ls = lines(String(text || '').slice(0, 6000));
    for (var i = 0; i < ls.length && i < 60; i++) {
      var l = ls[i];
      if (!isUpperLine(l)) continue;
      for (var k = 0; k < TITLES.length; k++) {
        var T = TITLES[k];
        if (l === T || l.indexOf(T + ' ') === 0) {
          var rest = clean(l.slice(T.length)), trich = rest ? cap(rest) : '';
          // trích yếu thường ở 1–3 dòng ngay sau
          for (var j = i + 1; j < ls.length && j <= i + 3; j++) {
            var n = ls[j];
            if (/^[-–_*.=\s]+$/.test(n) || /^(c[ăa]n c[ứu]|k[íi]nh g[ửu]i|th[ựu]c hi[ệe]n|ph[ầa]n)/i.test(fold(n)) || n.length > 220) break;
            if (/^S[ốô]\s*[:.]/.test(n) || /ng[àa]y\s+\d/i.test(n) || /^[^:]{1,25}:/.test(n)) break;
            trich = clean(trich + ' ' + n);
            if (trich.length > 160) break;
          }
          trich = trich.replace(/^[,:;\- ]+/, '');
          return { loai: cap(T), trichYeu: trich.charAt(0).toUpperCase() + trich.slice(1) };
        }
      }
    }
    // Công văn: "V/v ..."
    var vv = String(text || '').slice(0, 4000).match(/V\s*\/\s*v[:.]?\s*([^\n]{3,200})/i);
    if (vv) return { loai: 'Công văn', trichYeu: clean(vv[1]) };
    return null;
  }

  /** Cơ quan ban hành: dòng viết hoa đầu tiên có tên tổ chức Đảng/cơ quan. */
  function findCoQuan(text) {
    var ls = lines(String(text || '').slice(0, 1500));
    var re = /^(BAN CHẤP HÀNH|ĐẢNG ỦY|ĐẢNG BỘ|CHI BỘ|CHI ỦY|BAN |VĂN PHÒNG|ỦY BAN KIỂM TRA|HỌC VIỆN|BỘ |THÀNH ỦY|TỈNH ỦY|QUẬN ỦY|HUYỆN ỦY|ĐOÀN|CÔNG ĐOÀN|HỘI )/;
    var out = [];
    for (var i = 0; i < ls.length && i < 12; i++) {
      var l = ls[i].replace(/\*+/g, '').trim();
      if (/^ĐẢNG CỘNG SẢN VIỆT NAM|^CỘNG HÒA|^CỘNG HOÀ|^Độc lập/i.test(l)) continue;
      if (isUpperLine(l) && re.test(l)) {
        out.push(l);
        // dòng tiếp theo viết hoa thường là cấp dưới (vd "ĐẢNG ỦY HỌC VIỆN..." / "CHI BỘ KHOA LUẬT")
        var n = ls[i + 1];
        if (n && isUpperLine(n) && !/^ĐẢNG CỘNG SẢN|^CỘNG H|^S[ốô]/.test(n) && n.length < 80 && !TITLES.some(function (T) { return n.indexOf(T) === 0; })) out.push(n);
        break;
      }
    }
    return out.join(' – ');
  }

  /** Gợi ý mục lưu theo nội dung (số mục trong CATEGORIES). */
  function suggestCat(info, text) {
    var t = fold((info.loai || '') + ' ' + (info.trichYeu || '') + ' ' + String(text || '').slice(0, 3000));
    var ty = fold((info.loai || '') + ' ' + (info.trichYeu || ''));
    var lo = fold(info.loai || '');
    var chuDe = [];
    var rules = [
      [8, /kiem tra|giam sat|ky luat dang/],
      [9, /sinh hoat chuyen de|chuyen de|hoc tap va lam theo/],
      [10, /chuong trinh cong tac/],
      [11, /dang phi|thu,? chi|tai chinh dang|quyet toan/],
      [12, /chuong trinh hanh dong/],
      [13, /tong ket|kiem diem,? danh gia|danh gia,? xep loai|xep loai chat luong/],
      [15, /^huong dan/],
      [16, /chinh luan|bao ve nen tang tu tuong/]
    ];
    rules.forEach(function (r) {
      var src = r[0] === 15 ? lo : (r[0] === 9 || r[0] === 13 || r[0] === 10 || r[0] === 12 ? ty || t : t);
      if (r[1].test(src) && chuDe.indexOf(r[0]) < 0) chuDe.push(r[0]);
    });
    var cat;
    if (/bien ban/.test(lo) && /chi uy/.test(t)) cat = 1;
    else if (/bien ban/.test(lo)) cat = 2;
    else if (info.huong === 'di') cat = 4;
    else cat = 3; // văn bản đến mặc định vào Sổ công văn đến
    return { cat: cat, chuDe: chuDe };
  }

  /** Phân tích đầy đủ. fileName dùng khi chữ trong tệp không có. */
  function analyze(text, fileName, ownUnitRe) {
    var src = String(text || '');
    var nameText = String(fileName || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ');
    var kh = findKyHieu(src) || findKyHieu(nameText.replace(/(\d+)-([A-ZĐ][A-Za-zĐđ]{0,4})-([A-ZĐ]{2,})/, '$1-$2/$3'));
    var td = findTieuDe(src);
    var info = {
      kyHieu: kh ? kh.kyHieu : '',
      soVB: kh ? kh.so : '',
      ngay: findNgay(src) || findNgay(nameText),
      coQuan: findCoQuan(src),
      loai: '',
      trichYeu: td ? td.trichYeu : ''
    };
    if (kh && ABBR[kh.loaiVT]) info.loai = ABBR[kh.loaiVT];
    if (!info.loai && td) info.loai = td.loai;
    if (!info.loai) {
      var fn = fold(nameText);
      for (var i = 0; i < LOAI_LIST.length; i++) if (fn.indexOf(fold(LOAI_LIST[i])) === 0) { info.loai = LOAI_LIST[i]; break; }
    }
    if (!info.coQuan && kh) info.coQuan = kh.coQuanVT;
    if (!info.trichYeu) info.trichYeu = clean(nameText);
    var own = ownUnitRe || /CHI BỘ KHOA LUẬT/;
    info.huong = own.test(src.slice(0, 600)) ? 'di' : 'den';
    var sg = suggestCat(info, src);
    info.cat = sg.cat; info.chuDe = sg.chuDe;
    return info;
  }

  /* ===== Phân loại: văn bản CẦN TRIỂN KHAI hay chỉ ĐỂ BIẾT =====
     Chấm điểm theo từ khóa (sửa/bổ sung trong PL_RULES). Đủ ngưỡng → "Cần triển khai". Chỉ là gợi ý, người nhập xác nhận. */
  var PL_NGUONG = 3;
  var PL_RULES = [
    // [điểm, mẫu (chữ không dấu, viết thường), lý do hiển thị]
    [3, /chi bo can (thuc hien|trien khai|to chuc)/, 'Chi bộ cần thực hiện'],
    [3, /(de nghi|yeu cau|giao) (cac |moi )?(dong chi bi thu |cap uy |)?(chi bo|dang bo bo phan)/, 'Đề nghị/yêu cầu các chi bộ'],
    [3, /cac chi bo (truc thuoc )?(can |co trach nhiem |chu dong |khan truong |nghiem tuc )?(to chuc |trien khai |thuc hien |quan triet |xay dung |bao cao |gui |hoan thanh |dang ky |cu )/, 'Giao việc cho các chi bộ'],
    [3, /(bao cao|gui|nop)( ket qua| ve| danh sach| ban| ho so)?[^.;\n]{0,60}? ve (dang uy|van phong dang uy|ban to chuc|ban tuyen giao|uy ban kiem tra|ban thuong vu|thuong truc dang uy|chi uy)/, 'Báo cáo/gửi về cấp ủy'],
    [2, /to chuc thuc hien|trien khai thuc hien|thuc hien nghiem tuc|quan triet,? trien khai/, 'Tổ chức thực hiện'],
    [1, /trien khai/, 'Có từ "triển khai"'],
    [1, /kinh gui:?\s*(cac )?chi bo|noi nhan:?[^]{0,80}cac chi bo/, 'Gửi tới các chi bộ'],
    [2, /kinh moi|trieu tap|de nghi (cac )?dong chi (tham du|du hop|co mat)/, 'Mời/triệu tập dự họp'],
    [-2, /(gui|de) (de )?biet|de nam (duoc|thong tin)|de theo doi|thong bao ket qua|ban tin/, 'Ghi "để biết"/thông báo kết quả']
  ];
  var PL_LOAI = { 'Kế hoạch': 1, 'Hướng dẫn': 1, 'Chỉ thị': 1, 'Công văn': 1, 'Giấy mời': 2, 'Thông báo': -1, 'Báo cáo': -1 };

  /** Hạn: "trước ngày 20/12/2026", "chậm nhất ngày 20 tháng 12", "hạn cuối 20/12"... Trả 'YYYY-MM-DD' hoặc ''. */
  function findHan(text, ngayVB) {
    var f = fold(text).replace(/\s+/g, ' ');
    var re = /(truoc ngay|cham nhat (la |vao |trong |truoc )?(ngay )?|han (cuoi|chot|nop)?:? ?(la |vao )?(ngay )?|thoi han:? ?(ngay )?|truoc|den het ngay|trong ngay)\s*(\d{1,2})\s*(?:[\/.-]\s*(\d{1,2})(?:\s*[\/.-]\s*(\d{4}))?|thang (\d{1,2})(?:,? nam (\d{4}))?)/g;
    var m, out = [], baseY = ngayVB ? +ngayVB.slice(0, 4) : new Date().getFullYear();
    while ((m = re.exec(f))) {
      var d = +m[8], mo = +(m[9] || m[11]), y = +(m[10] || m[12] || 0);
      if (!mo || d < 1 || d > 31 || mo < 1 || mo > 12) continue;
      if (!y) { y = baseY; if (ngayVB && (y + '-' + pad(mo) + '-' + pad(d)) < ngayVB) y++; }
      if (y < 2000 || y > 2100) continue;
      out.push(y + '-' + pad(mo) + '-' + pad(d));
    }
    if (!out.length) return '';
    // nhiều mốc → lấy mốc sớm nhất không trước ngày văn bản
    out.sort();
    for (var i = 0; i < out.length; i++) if (!ngayVB || out[i] >= ngayVB) return out[i];
    return out[out.length - 1];
  }

  /** Câu nêu việc phải làm (giữ nguyên chữ có dấu của văn bản). */
  function findViec(text) {
    var body = String(text || '').replace(/\r/g, '');
    var noi = body.search(/\n\s*N[ơo]i nh[ậa]n\s*:/i); if (noi > 200) body = body.slice(0, noi);
    var sents = body.replace(/\n(?![-–+•]|\d+[.)]|[a-zđ]\))/g, ' ').replace(/([.;:])\s+/g, '$1\n').split(/\n/).map(clean).filter(function (s) { return s.length > 15; });
    var re = /de nghi|yeu cau|chi bo can|cac chi bo (truc thuoc )?(can |co trach nhiem |chu dong )?(to chuc|trien khai|thuc hien|quan triet|xay dung|bao cao|gui|hoan thanh|dang ky|cu)|bao cao[^.]{0,60} ve|gui ve|truoc ngay|cham nhat/;
    var hits = [];
    for (var i = 0; i < sents.length && hits.length < 3; i++) {
      var s = sents[i], fs = fold(s);
      if (/^(can cu|kinh gui|noi nhan)/.test(fs)) continue;
      if (re.test(fs)) hits.push(s.length > 240 ? s.slice(0, 240).replace(/\s+\S*$/, '') + '…' : s);
    }
    return hits;
  }

  /** Nơi nhận báo cáo/kết quả: "… về Văn phòng Đảng ủy". */
  function findNoiGui(text) {
    var m = String(text || '').match(/(?:b[áa]o c[áa]o|g[ửu]i|n[ộo]p)[^.;\n]{0,60}?\sv[ềe]\s+((?:V[ăa]n ph[òo]ng|Ban|[ĐD][ảa]ng [ủu]y|[ỦU]y ban|Th[ưu][ờo]ng tr[ựu]c|Chi [ủu]y)[^.;,\n(]{0,60})/);
    return m ? clean(m[1]).replace(/\s+(tr[ưu][ớo]c|ch[ậa]m nh[ấa]t|tr[ưu]a|trong|qua|theo)\b.*$/i, '') : '';
  }

  /** Kết quả: { kq: 'trienkhai'|'debiet'|'chuaro', diem, lyDo[], han, viec, cau[], noiGui, ghiChu } */
  function classify(text, info) {
    info = info || {};
    var src = String(text || '');
    if (src.replace(/\s+/g, '').length < 40) {
      return { kq: 'chuaro', diem: 0, lyDo: ['Chưa đọc được chữ trong văn bản'], han: '', viec: '', cau: [], noiGui: '', ghiChu: '' };
    }
    var f = fold(src).replace(/\s+/g, ' '), diem = 0, lyDo = [];
    PL_RULES.forEach(function (r) { if (r[1].test(f)) { diem += r[0]; lyDo.push(r[2] + (r[0] > 0 ? ' (+' : ' (') + r[0] + ')'); } });
    var lw = PL_LOAI[info.loai];
    if (lw) { diem += lw; lyDo.push('Loại: ' + info.loai + (lw > 0 ? ' (+' : ' (') + lw + ')'); }
    var han = findHan(src, info.ngay);
    if (!han && info.loai === 'Giấy mời') { // ngày họp trong giấy mời = hạn
      var mi = fold(src).replace(/\s+/g, ' ').search(/kinh moi|trieu tap/);
      if (mi >= 0) { var hn = findNgay(fold(src).replace(/\s+/g, ' ').slice(mi)); if (hn && (!info.ngay || hn >= info.ngay)) han = hn; }
    }
    if (han) { diem += 3; lyDo.push('Có thời hạn (+3)'); }
    var cau = findViec(src), noiGui = findNoiGui(src);
    var kq = diem >= PL_NGUONG ? 'trienkhai' : 'debiet';
    var viec = '';
    if (kq === 'trienkhai') {
      viec = cau.length ? cau[0] : 'Triển khai ' + ((info.loai ? info.loai.toLowerCase() + ' ' : '') + (info.trichYeu || '')).trim();
      if (viec.length > 200) viec = viec.slice(0, 200).replace(/\s+\S*$/, '') + '…';
    }
    var ghi = kq === 'trienkhai'
      ? 'Tự phân loại: CẦN TRIỂN KHAI' + (han ? ' · hạn ' + han.split('-').reverse().join('/') : ' · chưa thấy hạn') + (noiGui ? ' · gửi/báo cáo về ' + noiGui : '')
      : 'Tự phân loại: ĐỂ BIẾT (không thấy yêu cầu Chi bộ thực hiện)';
    return { kq: kq, diem: diem, lyDo: lyDo, han: han, viec: viec, cau: cau, noiGui: noiGui, ghiChu: ghi };
  }

  /** Tên tệp chuẩn: 2026-12-05_45-KH-ĐU_Trích yếu.pdf */
  function standardName(info, ext) {
    var parts = [];
    if (info.ngay) parts.push(info.ngay);
    if (info.kyHieu) parts.push(info.kyHieu.replace(/\//g, '-'));
    var ty = clean((info.loai && fold(info.trichYeu).indexOf(fold(info.loai)) !== 0 ? info.loai + ' ' : '') + (info.trichYeu || ''));
    if (ty) parts.push(ty.length > 110 ? ty.slice(0, 110).replace(/\s+\S*$/, '') : ty);
    var base = parts.join('_').replace(/[\\\/:*?"<>|#%{}~&]/g, '-').replace(/\s+/g, ' ').trim() || 'Van ban';
    return (base + (ext ? '.' + ext.replace(/^\./, '') : '')).normalize('NFC');
  }

  /** Tìm kiếm: mọi từ khóa (không dấu) đều phải có; "cụm trong ngoặc kép" tìm nguyên cụm. Trả điểm, 0 = không khớp. */
  function makeQuery(q) {
    var phrases = [], rest = String(q || '').replace(/"([^"]+)"/g, function (_, p) { phrases.push(fold(p).trim()); return ' '; });
    var words = fold(rest).split(/[^a-z0-9\/\-]+/).filter(function (w) { return w.length > 0; });
    return { terms: phrases.concat(words) };
  }
  function score(query, title, meta, body) {
    if (!query.terms.length) return 0;
    var T = fold(title), M = fold(meta), B = body ? fold(body) : '';
    var s = 0;
    for (var i = 0; i < query.terms.length; i++) {
      var w = query.terms[i];
      if (T.indexOf(w) >= 0) s += 10;
      else if (M.indexOf(w) >= 0) s += 5;
      else if (B && B.indexOf(w) >= 0) s += 1;
      else return 0;
    }
    return s;
  }
  /** Đoạn trích quanh từ khóa đầu tiên tìm thấy trong nội dung. */
  function snippet(query, body, len) {
    len = len || 180;
    if (!body) return '';
    var F = fold(body), at = -1;
    for (var i = 0; i < query.terms.length && at < 0; i++) at = F.indexOf(query.terms[i]);
    if (at < 0) return '';
    var st = Math.max(0, at - Math.floor(len / 3));
    return (st > 0 ? '…' : '') + clean(body.slice(st, st + len)) + '…';
  }

  return {
    ABBR: ABBR, LOAI_LIST: LOAI_LIST, fold: fold, findKyHieu: findKyHieu, findNgay: findNgay,
    findTieuDe: findTieuDe, findCoQuan: findCoQuan, suggestCat: suggestCat, analyze: analyze,
    standardName: standardName, makeQuery: makeQuery, score: score, snippet: snippet,
    classify: classify, findHan: findHan, findViec: findViec, findNoiGui: findNoiGui, PL_RULES: PL_RULES, PL_NGUONG: PL_NGUONG
  };
});
