/* Quản lý đảng viên, kiểm tra – giám sát và thống kê tự động (chỉ Quản trị viên, Chi ủy). */
(function () {
  'use strict';
  var A; // cầu nối tới app.js (PNApp)
  var Q = { dv: {}, kt: {}, hd: {} };
  var NK = { tu: 2025, den: 2027 }; // nhiệm kỳ 2025-2027 (năm)
  var LOAI = { kiemtra: 'Kiểm tra', giamsat: 'Giám sát' };
  var TT = { kehoach: 'Theo kế hoạch', dangthuchien: 'Đang thực hiện', hoanthanh: 'Hoàn thành' };

  function esc(s) { return A.esc(s); }
  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { return A.today(); }
  function vn(iso) { return A.vnDate(iso); }
  function vnMonth(ym) { var m = String(ym || '').match(/^(\d{4})-(\d{2})/); return m ? +m[2] + '/' + m[1] : ''; }
  function list(o) { return Object.keys(o).map(function (k) { return o[k]; }); }
  function byName(a, b) {
    var x = (a.hoTen || '').trim().split(/\s+/), y = (b.hoTen || '').trim().split(/\s+/);
    return (x[x.length - 1] || '').localeCompare(y[y.length - 1] || '', 'vi') || (a.hoTen || '').localeCompare(b.hoTen || '', 'vi');
  }
  function slug(s) { return A.fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'; }
  function yearsBetween(a, b) { // số năm tròn từ ngày a tới ngày b (ISO)
    if (!a || !b) return null;
    var y = +b.slice(0, 4) - +a.slice(0, 4);
    if (b.slice(5) < a.slice(5)) y--;
    return y;
  }
  function addMonths(iso, n) {
    var d = new Date(iso + 'T00:00:00'); d.setMonth(d.getMonth() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /* ---------- Trạng thái theo ngày ---------- */
  function joinDate(d) { return d.ngayChuyenDen || d.ngayVao || ''; }
  function leftBy(d, D) { return !!(d.daChuyenDi && (!d.ngayChuyenDi || d.ngayChuyenDi <= D)); }
  function present(d, D) { var j = joinDate(d); return !!j && j <= D && !leftBy(d, D); }
  function isDuBi(d, D) { return present(d, D) && (!d.ngayCT || d.ngayCT > D); }
  function members(D) { return list(Q.dv).filter(function (d) { return present(d, D); }).sort(byName); }

  /* ---------- Tải dữ liệu ---------- */
  var REG = {}, LOADERS = [];
  function load(role) {
    Q.dv = {}; Q.kt = {}; Q.hd = {}; Q.role = role;
    var extra = LOADERS.map(function (f) { return f(role); });
    if (role === 'dangphi') return Promise.all([A.db.collection('dangvien').get().then(function (qs) { qs.forEach(function (s) { var d = s.data(); d.id = s.id; Q.dv[s.id] = d; }); })].concat(extra));
    return Promise.all(extra.concat([
      A.db.collection('hoatdong').get().then(function (qs) { qs.forEach(function (s) { var d = s.data(); d.id = s.id; Q.hd[s.id] = d; }); }),
      A.db.collection('dangvien').get().then(function (qs) { qs.forEach(function (s) { var d = s.data(); d.id = s.id; Q.dv[s.id] = d; }); }),
      A.db.collection('ktgs').get().then(function (qs) { qs.forEach(function (s) { var d = s.data(); d.id = s.id; Q.kt[s.id] = d; }); })
    ]));
  }
  function saveDV(d) {
    var data = Object.assign({}, d); delete data.id; data.updatedAt = A.ts(); data.updatedBy = A.email();
    return A.db.collection('dangvien').doc(d.id).set(data, { merge: true }).then(function () { Q.dv[d.id] = Object.assign(Q.dv[d.id] || {}, d); });
  }
  function saveKT(d) {
    var data = Object.assign({}, d); delete data.id; data.updatedAt = A.ts(); data.updatedBy = A.email();
    return A.db.collection('ktgs').doc(d.id).set(data, { merge: true }).then(function () { Q.kt[d.id] = Object.assign(Q.kt[d.id] || {}, d); });
  }
  function teamNames(k) { return String(k.to || '').split(/[,;]+/).map(function (x) { return A.fold(x).trim(); }).filter(Boolean); }
  function inTeam(k, d) { return teamNames(k).indexOf(A.fold(d.hoTen).trim()) >= 0; }
  var TT_NGAN = { kehoach: 'theo KH', dangthuchien: 'đang làm', hoanthanh: 'xong' };
  /** Theo dõi KT/GS của một đảng viên: {nam: [nhãn]}, số lần tham gia tổ, tình trạng nhiệm kỳ. */
  function ktOf(d) {
    var by = {}, team = 0, done = false, plan = false;
    list(Q.kt).forEach(function (k) {
      if (k.dvId === d.id) {
        (by[k.nam] = by[k.nam] || []).push({ txt: LOAI[k.loai] + (k.thang ? ' ' + vnMonth(k.thang) : '') + ' (' + TT_NGAN[k.trangThai || 'kehoach'] + ')', done: k.trangThai === 'hoanthanh', id: k.id });
        if (+k.nam >= NK.tu && +k.nam <= NK.den) { if (k.trangThai === 'hoanthanh') done = true; else plan = true; }
      }
      if (inTeam(k, d)) team++;
    });
    return { by: by, team: team, st: done ? 'da' : plan ? 'kh' : 'chua' };
  }
  function hdOf(d, nam) {
    var r = { coMat: 0, vang: 0, byLoai: {} };
    list(Q.hd).forEach(function (h) {
      if (nam && String(h.ngay || '').slice(0, 4) !== String(nam)) return;
      var st = (h.tg || {})[d.id];
      if (st === 'co') { r.coMat++; r.byLoai[h.loai] = (r.byLoai[h.loai] || 0) + 1; } else if (st === 'vang') r.vang++;
    });
    return r;
  }
  function dvName(k) { return k.dvId && Q.dv[k.dvId] ? Q.dv[k.dvId].hoTen : (k.dvTen || '(chưa gắn)'); }

  /* ---------- Kiểm tra chất lượng dữ liệu & cảnh báo ---------- */
  function checks() {
    var out = [], T = today(), thang = T.slice(0, 7), miss = { gt: [], ns: [] };
    list(Q.dv).sort(byName).forEach(function (d) {
      var who = d.hoTen;
      if (!d.daChuyenDi && !d.gioiTinh) miss.gt.push(who);
      if (!d.daChuyenDi && !d.namSinh) miss.ns.push(who);
      if (d.canXacNhan) { out.push(['Cần xác nhận', who, d.canXacNhan]); return; }
      if (d.ngayVao && d.ngayCT) {
        if (d.ngayCT <= d.ngayVao) out.push(['Ngày tháng', who, 'Ngày chính thức (' + vn(d.ngayCT) + ') không sau ngày vào Đảng (' + vn(d.ngayVao) + ').']);
        else if (d.ngayCT < addMonths(d.ngayVao, 11)) out.push(['Ngày tháng', who, 'Ngày chính thức chỉ cách ngày vào Đảng ' + Math.round((new Date(d.ngayCT) - new Date(d.ngayVao)) / 864e5) + ' ngày — kiểm tra nhầm ngày/tháng.']);
      }
      if (!d.daChuyenDi && !d.ngayVao && !d.ngayChuyenDen) out.push(['Thiếu thông tin', who, 'Chưa có ngày vào Đảng.']);
      if (d.daChuyenDi && !d.ngayChuyenDi) out.push(['Thiếu thông tin', who, 'Đã chuyển đi nhưng chưa có ngày chuyển — số liệu "tại ngày" trước đó có thể thiếu.']);
      if (present(d, T) && !d.ngayCT && d.ngayVao) {
        var han = addMonths(d.ngayVao, 12);
        if (han <= addMonths(T, 2)) out.push([han < T ? 'Quá hạn' : 'Sắp đến hạn', who, 'Đảng viên dự bị: tròn 12 tháng ngày ' + vn(han) + ' — chuẩn bị hồ sơ xét chuyển chính thức.']);
      }
    });
    list(Q.kt).forEach(function (k) {
      var who = LOAI[k.loai] + ' ' + dvName(k) + ' (' + (vnMonth(k.thang) || k.nam) + ')';
      if (k.canXacNhan) { out.push(['Cần xác nhận', who, k.canXacNhan]); return; }
      if (k.thang && String(k.nam) !== k.thang.slice(0, 4)) out.push(['Ngày tháng', who, 'Tháng thực hiện không thuộc năm ' + k.nam + '.']);
      if (k.trangThai !== 'hoanthanh' && k.thang && k.thang < thang) out.push(['Quá hạn', who, 'Đã qua tháng thực hiện nhưng chưa ghi hoàn thành.']);
      if (!k.dvId) out.push(['Thiếu thông tin', who, 'Đối tượng không có trong Sổ đảng viên (có thể đã chuyển đi) — không tính vào tỷ lệ bao phủ.']);
    });
    if (miss.gt.length) out.push(['Thiếu thông tin', miss.gt.length + ' đảng viên', 'Chưa có giới tính: ' + miss.gt.join(', ') + '.']);
    if (miss.ns.length) out.push(['Thiếu thông tin', miss.ns.length + ' đảng viên', 'Chưa có năm sinh: ' + miss.ns.join(', ') + '.']);
    var order = { 'Quá hạn': 0, 'Sắp đến hạn': 1, 'Cần xác nhận': 2, 'Ngày tháng': 3, 'Thiếu thông tin': 4 };
    return out.sort(function (a, b) { return order[a[0]] - order[b[0]]; });
  }

  /* ---------- Tính số liệu ---------- */
  function stats(D) {
    var m = members(D), y = +D.slice(0, 4);
    var s = { tong: m.length, ct: 0, db: 0, nam: 0, nu: 0, chuaGT: 0, tuoiDoi: [], tuoiDang: [], m: m };
    m.forEach(function (d) {
      if (isDuBi(d, D)) s.db++; else s.ct++;
      if (d.gioiTinh === 'Nam') s.nam++; else if (d.gioiTinh === 'Nữ') s.nu++; else s.chuaGT++;
      if (d.namSinh) s.tuoiDoi.push(y - d.namSinh);
      var td = yearsBetween(d.ngayVao, D); if (td != null) s.tuoiDang.push(td);
    });
    return s;
  }
  function coverage(D) {
    var covered = {}, m = members(D), ym = D.slice(0, 7);
    list(Q.kt).forEach(function (k) { if (k.dvId && +k.nam >= NK.tu && +k.nam <= NK.den && k.trangThai === 'hoanthanh' && (k.thang ? k.thang <= ym : +k.nam < +D.slice(0, 4))) covered[k.dvId] = (covered[k.dvId] || []).concat(LOAI[k.loai] + ' ' + k.nam); });
    var planned = {};
    list(Q.kt).forEach(function (k) { if (k.dvId && !covered[k.dvId] && (k.trangThai !== 'hoanthanh' || (k.thang && k.thang > ym))) planned[k.dvId] = LOAI[k.loai] + ' ' + (vnMonth(k.thang) || k.nam); });
    var done = m.filter(function (d) { return covered[d.id]; });
    return { m: m, done: done, chua: m.filter(function (d) { return !covered[d.id]; }), covered: covered, planned: planned };
  }
  function groups(arr, edges, labels) {
    var g = labels.map(function () { return 0; });
    arr.forEach(function (v) { for (var i = 0; i < edges.length; i++) if (v < edges[i]) { g[i]++; return; } g[edges.length]++; });
    return g;
  }
  function bars(title, labels, vals) {
    var max = Math.max.apply(null, vals.concat([1]));
    return '<div class="bars"><h4>' + esc(title) + '</h4>' + labels.map(function (l, i) {
      return '<div class="bar-row"><span class="bl">' + esc(l) + '</span><span class="bt"><span class="bf" style="width:' + (vals[i] / max * 100) + '%"></span></span><span class="bv">' + vals[i] + '</span></div>';
    }).join('') + '</div>';
  }
  function avg(a) { return a.length ? (a.reduce(function (x, y) { return x + y; }, 0) / a.length).toFixed(1).replace('.', ',') : '—'; }
  function pct(a, b) { return b ? (a / b * 100).toFixed(1).replace('.', ',') + '%' : '—'; }
  function n2(n) { return n < 10 ? '0' + n : String(n); }

  /* ================= Trang Thống kê ================= */
  function pageThongKe() {
    A.crumbs(['Thống kê đảng viên']);
    var D = Q.ngay || today(), y = +(Q.namKT || D.slice(0, 4));
    var s = stats(D), cv = coverage(D);
    var kt = list(Q.kt).filter(function (k) { return +k.nam === y; });
    var cnt = function (loai, tt) { return kt.filter(function (k) { return k.loai === loai && (!tt || k.trangThai === tt); }).length; };
    var warn = checks();
    var nWarn = warn.filter(function (w) { return w[0] === 'Quá hạn' || w[0] === 'Sắp đến hạn'; }).length;
    var head = '<div class="filters"><label>Số liệu tại ngày <input type="date" id="tkNgay" value="' + D + '"></label>' +
      '<label>Năm kiểm tra, giám sát <select id="tkNam">' + [NK.tu, NK.tu + 1, NK.den].map(function (n) { return '<option' + (n === y ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label><span class="sp"></span>' +
      '<button class="sbtn" id="tkXuat">Xuất Excel</button></div>';
    var cards = '<div class="kpis">' +
      kpi('Đảng viên', s.tong, s.ct + ' chính thức · ' + s.db + ' dự bị') +
      kpi('Giới tính', s.nam + ' nam · ' + s.nu + ' nữ', s.chuaGT ? s.chuaGT + ' chưa ghi' : '') +
      kpi('Tuổi đời bình quân', avg(s.tuoiDoi), s.tuoiDoi.length < s.tong ? 'thiếu ' + (s.tong - s.tuoiDoi.length) + ' năm sinh' : '') +
      kpi('Tuổi Đảng bình quân', avg(s.tuoiDang), '') +
      kpi('KT/GS năm ' + y, cnt('kiemtra', 'hoanthanh') + cnt('giamsat', 'hoanthanh') + '/' + kt.length, 'hoàn thành / kế hoạch') +
      kpi('Bao phủ KT/GS nhiệm kỳ', pct(cv.done.length, cv.m.length), cv.done.length + '/' + cv.m.length + ' đảng viên', cv.chua.length ? 'warn' : 'ok') +
      '</div>';
    var chart = '<div class="grid2">' +
      bars('Tuổi đời', ['Dưới 30', '30 – 39', '40 – 49', '50 – 59', 'Từ 60'], groups(s.tuoiDoi, [30, 40, 50, 60], [0, 0, 0, 0, 0])) +
      bars('Tuổi Đảng', ['Dưới 5 năm', '5 – 9 năm', '10 – 19 năm', 'Từ 20 năm'], groups(s.tuoiDang, [5, 10, 20], [0, 0, 0, 0])) + '</div>';
    var ktTbl = '<table class="tbl"><thead><tr><th></th><th>Kế hoạch</th><th>Hoàn thành</th><th>Chưa xong</th></tr></thead><tbody>' +
      ['kiemtra', 'giamsat'].map(function (l) { var a = cnt(l), b = cnt(l, 'hoanthanh'); return '<tr><td>' + LOAI[l] + '</td><td>' + a + '</td><td>' + b + '</td><td' + (a - b ? ' class="red"' : '') + '>' + (a - b) + '</td></tr>'; }).join('') + '</tbody></table>';
    var chua = cv.chua.length ? '<p class="hint">Chưa được kiểm tra hoặc giám sát (hoàn thành) trong nhiệm kỳ ' + NK.tu + '–' + NK.den + ':</p><ul class="plain">' +
      cv.chua.map(function (d) { return '<li><b>' + esc(d.hoTen) + '</b>' + (cv.planned[d.id] ? ' — đã có trong kế hoạch: ' + esc(cv.planned[d.id]) : ' — <span class="red">chưa có trong kế hoạch</span>') + '</li>'; }).join('') + '</ul>' : '<p class="okline">100% đảng viên đã được kiểm tra hoặc giám sát trong nhiệm kỳ.</p>';
    var warnHtml = warn.length ? '<table class="tbl"><thead><tr><th>Loại</th><th>Đối tượng</th><th>Nội dung</th></tr></thead><tbody>' + warn.map(function (w) {
      return '<tr' + (w[0] === 'Quá hạn' ? ' class="late"' : '') + '><td>' + esc(w[0]) + '</td><td>' + esc(w[1]) + '</td><td>' + esc(w[2]) + '</td></tr>';
    }).join('') + '</tbody></table>' : '<p class="okline">Không có cảnh báo.</p>';
    $('main').innerHTML = A.box('Thống kê đảng viên', head + cards + chart) +
      A.box('Kiểm tra, giám sát năm ' + y, ktTbl + '<h4 class="sub-h">Bao phủ nhiệm kỳ</h4>' + chua, '<div class="page-tools"><button data-go="ktgs">Mở sổ kiểm tra, giám sát</button></div>') +
      A.box('Hội nghị, tập huấn năm ' + y, hdBox(y), '<div class="page-tools"><button data-go="hoatdong">Mở sổ hội nghị, tập huấn</button></div>') +
      A.box('Cảnh báo và dữ liệu cần xác nhận (' + warn.length + (nWarn ? ', trong đó ' + nWarn + ' về thời hạn' : '') + ')', warnHtml) +
      A.box('Số liệu dán vào báo cáo', '<textarea id="tkText" class="report" rows="9" readonly>' + esc(reportText(D, y, s, cv, kt)) + '</textarea><div class="page-tools"><button class="hl" id="tkCopy">Sao chép</button></div>');
    $('tkNgay').addEventListener('change', function () { Q.ngay = this.value || today(); pageThongKe(); });
    $('tkNam').addEventListener('change', function () { Q.namKT = this.value; pageThongKe(); });
    $('tkCopy').addEventListener('click', function () { var t = $('tkText'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(function () { A.status('Đã sao chép.'); }, function () { document.execCommand('copy'); }); });
    $('tkXuat').addEventListener('click', exportExcel);
  }
  function hdBox(y) {
    var sm = hdSummary(y);
    if (!sm.hs.length) return '<p class="hint">Chưa ghi hội nghị, tập huấn nào trong năm ' + y + '.</p>';
    return '<div class="kpis">' + kpi('Số hội nghị, tập huấn', sm.hs.length, Object.keys(sm.byLoai).map(function (l) { return sm.byLoai[l] + ' ' + l.toLowerCase(); }).join(' · ')) + kpi('Tỷ lệ tham dự bình quân', pct(sm.co, sm.all), sm.co + '/' + sm.all + ' lượt') + kpi('Lượt vắng', sm.all - sm.co, '', sm.all - sm.co ? 'warn' : 'ok') + '</div>';
  }
  function kpi(l, v, sub, cls) { return '<div class="kpi' + (cls ? ' ' + cls : '') + '"><span class="kl">' + esc(l) + '</span><b class="kv2">' + esc(v) + '</b><span class="ks">' + esc(sub || '') + '</span></div>'; }
  function reportText(D, y, s, cv, kt) {
    var t = [];
    t.push('Tính đến ngày ' + vn(D) + ', Chi bộ có ' + n2(s.tong) + ' đảng viên (' + n2(s.ct) + ' đảng viên chính thức' + (s.db ? ', ' + n2(s.db) + ' đảng viên dự bị' : '') + ')' +
      (s.chuaGT ? '.' : '; trong đó ' + n2(s.nam) + ' đảng viên nam, ' + n2(s.nu) + ' đảng viên nữ.'));
    var k = function (l) { return kt.filter(function (x) { return x.loai === l; }); };
    var line = function (l) {
      var a = k(l), done = a.filter(function (x) { return x.trangThai === 'hoanthanh'; });
      return LOAI[l].toLowerCase() + ' ' + n2(a.length) + ' đảng viên' + (a.length ? ' (' + a.map(function (x) { return 'đ/c ' + dvName(x); }).join(', ') + ')' : '') + ', đã hoàn thành ' + n2(done.length);
    };
    t.push('Năm ' + y + ', Chi bộ ' + line('kiemtra') + '; ' + line('giamsat') + '.');
    var vp = kt.filter(function (x) { return /vi phạm/i.test(x.ketQua || '') && !/không (phát hiện )?(có )?vi phạm|không vi phạm/i.test(x.ketQua || ''); });
    if (kt.length && kt.every(function (x) { return x.trangThai === 'hoanthanh'; }) && !vp.length) t.push('Qua kiểm tra, giám sát, các đảng viên đều không có vi phạm (theo kết quả đã ghi).');
    var sm = hdSummary(y);
    if (sm.hs.length) t.push('Năm ' + y + ', Chi bộ tổ chức, cử đảng viên tham gia ' + n2(sm.hs.length) + ' hội nghị, lớp tập huấn (' + Object.keys(sm.byLoai).map(function (l) { return n2(sm.byLoai[l]) + ' ' + l.toLowerCase(); }).join(', ') + '); tỷ lệ đảng viên tham dự bình quân đạt ' + pct(sm.co, sm.all) + '.');
    t.push('Trong nhiệm kỳ ' + NK.tu + '–' + NK.den + ', đã có ' + n2(cv.done.length) + '/' + n2(cv.m.length) + ' đảng viên được kiểm tra hoặc giám sát (' + pct(cv.done.length, cv.m.length) + ').');
    return t.join('\n');
  }

  /* ================= Sổ đảng viên ================= */
  function pageDangVien() {
    A.crumbs(['Sổ đảng viên']);
    var f = Q.fDV || 'hien';
    var T = today();
    var rows = list(Q.dv).filter(function (d) { return f === 'tat' || (f === 'hien' ? present(d, T) : d.daChuyenDi); }).sort(byName);
    var cv = coverage(T);
    var tbl = '<table class="tbl"><thead><tr><th>TT</th><th>Họ và tên</th><th>GT</th><th>Năm sinh</th><th>Vào Đảng</th><th>Chính thức</th><th>Chức vụ</th><th>KT/GS nhiệm kỳ</th><th>HN, TH năm ' + T.slice(0, 4) + '</th><th></th></tr></thead><tbody>' +
      rows.map(function (d, i) {
        var hd = hdOf(d, T.slice(0, 4));
        var st = d.daChuyenDi ? '<span class="st-chip off">Chuyển đi ' + esc(vn(d.ngayChuyenDi)) + '</span>' : isDuBi(d, T) ? '<span class="st-chip mid">Dự bị</span>' : '';
        return '<tr><td>' + (i + 1) + '</td><td><a href="#" data-dv="' + esc(d.id) + '"><b>' + esc(d.hoTen) + '</b></a> ' + st + (d.canXacNhan ? ' <span class="st-chip mid" title="' + esc(d.canXacNhan) + '">cần xác nhận</span>' : '') + '</td><td>' + esc(d.gioiTinh || '') + '</td><td>' + esc(d.namSinh || '') + '</td><td>' + esc(vn(d.ngayVao)) + '</td><td>' + esc(vn(d.ngayCT)) + '</td><td>' + esc([d.chucVuCB, d.chucVuCM].filter(Boolean).join('; ')) + '</td><td>' + esc((cv.covered[d.id] || []).join(', ')) + '</td><td>' + hd.coMat + (hd.vang ? ' <span class="muted">(vắng ' + hd.vang + ')</span>' : '') + '</td><td><button class="sbtn" data-dv="' + esc(d.id) + '">Sửa</button></td></tr>';
      }).join('') + '</tbody></table>';
    $('main').innerHTML = A.box('Sổ đảng viên',
      '<div class="filters"><label>Hiển thị <select id="dvF"><option value="hien">Đang sinh hoạt</option><option value="di">Đã chuyển đi</option><option value="tat">Tất cả</option></select></label><span class="sp"></span>' +
      '<button class="sbtn primary" id="dvAdd">+ Thêm đảng viên</button><button class="sbtn" id="dvImp">Nhập từ Excel</button><button class="sbtn" id="dvExp">Xuất Excel</button><input type="file" id="impFile" accept=".xlsx" hidden></div>' +
      (rows.length ? tbl : '<p class="empty">Chưa có dữ liệu. Bấm "Nhập từ Excel" để nạp tệp dữ liệu ban đầu.</p>'));
    $('dvF').value = f;
    $('dvF').addEventListener('change', function () { Q.fDV = this.value; pageDangVien(); });
    $('dvAdd').addEventListener('click', function () { editDV(null); });
    bindImpExp();
  }
  function bindImpExp() {
    $('dvExp') && $('dvExp').addEventListener('click', exportExcel);
    $('dvImp').addEventListener('click', function () { $('impFile').click(); });
    $('impFile').addEventListener('change', function () { var f = this.files[0]; this.value = ''; if (f) importExcel(f); });
  }
  function editDV(d, pre) {
    var isNew = !d; d = d || pre || { gioiTinh: '' };
    var dlg = A.dlg(), el = dlg.firstElementChild;
    var fld = function (k, label, type, extra) { return '<label class="fld' + (extra || '') + '"><span>' + label + '</span><input ' + (type ? 'type="' + type + '" ' : '') + 'id="dv_' + k + '" value="' + esc(d[k] == null ? '' : d[k]) + '"></label>'; };
    var prof = '';
    if (!isNew) {
      var ko = ktOf(d), yrs = Object.keys(ko.by).sort(), hds = list(Q.hd).filter(function (h) { return (h.tg || {})[d.id]; }).sort(function (a, b) { return String(b.ngay).localeCompare(String(a.ngay)); });
      prof = '<dl class="kv"><dt>Kiểm tra, giám sát</dt><dd>' + (yrs.length ? yrs.map(function (y) { return y + ': ' + ko.by[y].map(function (x) { return esc(x.txt); }).join('; '); }).join('<br>') : '<span class="red">Chưa có</span>') + '</dd>' +
        '<dt>Tham gia tổ KT/GS</dt><dd>' + ko.team + ' lần</dd>' +
        '<dt>Hội nghị, tập huấn</dt><dd>' + (hds.length ? hds.slice(0, 8).map(function (h) { var st = h.tg[d.id]; return esc(vn(h.ngay)) + ' – ' + esc(h.ten) + (st === 'vang' ? ' <span class="red">(vắng' + (h.lyDo && h.lyDo[d.id] ? ': ' + esc(h.lyDo[d.id]) : '') + ')</span>' : ''); }).join('<br>') + (hds.length > 8 ? '<br>… và ' + (hds.length - 8) + ' lượt khác' : '') : 'Chưa có') + '</dd></dl>';
    }
    el.innerHTML = '<h3>' + (isNew ? 'Thêm đảng viên' : esc(d.hoTen)) + '</h3>' + prof + '<div class="grid2">' +
      fld('hoTen', 'Họ và tên', '', ' wide') +
      '<label class="fld"><span>Giới tính</span><select id="dv_gioiTinh"><option value=""></option><option>Nam</option><option>Nữ</option></select></label>' +
      fld('namSinh', 'Năm sinh', 'number') + fld('ngayVao', 'Ngày vào Đảng', 'date') + fld('ngayCT', 'Ngày chính thức (để trống nếu dự bị)', 'date') +
      fld('ngayChuyenDen', 'Ngày chuyển đến Chi bộ (nếu có)', 'date') +
      '<label class="fld chk inline"><input type="checkbox" id="dv_daChuyenDi"' + (d.daChuyenDi ? ' checked' : '') + '> Đã chuyển sinh hoạt đi</label>' + fld('ngayChuyenDi', 'Ngày chuyển đi', 'date') +
      fld('chucVuCB', 'Chức vụ trong Chi bộ') + fld('chucVuCM', 'Chức vụ chuyên môn') + fld('nguoiTheoDoi', 'Đảng viên được phân công theo dõi (dự bị)') +
      fld('ghiChu', 'Ghi chú', '', ' wide') + fld('canXacNhan', 'Điểm cần xác nhận (xóa khi đã kiểm tra)', '', ' wide') +
      '</div><p class="err" id="dvErr"></p><div class="dlg-act"><button class="btn" id="dvX">Đóng</button><button class="btn primary" id="dvOk">Lưu</button></div>';
    $('dv_gioiTinh').value = d.gioiTinh || '';
    $('dvX').addEventListener('click', function () { dlg.close(); });
    $('dvOk').addEventListener('click', function () {
      var v = function (k) { return $('dv_' + k).value.trim(); };
      var nd = { hoTen: v('hoTen'), gioiTinh: v('gioiTinh'), namSinh: v('namSinh') ? +v('namSinh') : null, ngayVao: v('ngayVao'), ngayCT: v('ngayCT'),
        ngayChuyenDen: v('ngayChuyenDen'), daChuyenDi: $('dv_daChuyenDi').checked, ngayChuyenDi: v('ngayChuyenDi'), chucVuCB: v('chucVuCB'),
        chucVuCM: v('chucVuCM'), nguoiTheoDoi: v('nguoiTheoDoi'), ghiChu: v('ghiChu'), canXacNhan: v('canXacNhan') };
      if (!nd.hoTen) { $('dvErr').textContent = 'Nhập họ tên.'; return; }
      if (isNew && Q.dv[slug(nd.hoTen)] && !confirm('Đã có "' + Q.dv[slug(nd.hoTen)].hoTen + '" trong sổ. Vẫn thêm người mới trùng tên?')) return;
      if (nd.namSinh && (nd.namSinh < 1930 || nd.namSinh > 2010)) { $('dvErr').textContent = 'Năm sinh không hợp lệ.'; return; }
      nd.id = d.id || slug(nd.hoTen);
      if (isNew && Q.dv[nd.id]) nd.id += '-' + Date.now().toString(36);
      this.disabled = true;
      saveDV(nd).then(function () { dlg.close(); A.route(); }, function (e) { $('dvErr').textContent = e.message; $('dvOk').disabled = false; });
    });
    dlg.showModal();
  }

  /* ================= Sổ kiểm tra, giám sát ================= */
  function pageKTGS() {
    A.crumbs(['Kiểm tra, giám sát']);
    if (Q.ktView === 'dv') return pageKTGSdv();
    var y = Q.namKTGS || 'tat';
    var rows = list(Q.kt).filter(function (k) { return y === 'tat' || String(k.nam) === y; })
      .sort(function (a, b) { return String(b.nam).localeCompare(String(a.nam)) || (a.loai < b.loai ? -1 : a.loai > b.loai ? 1 : 0) || String(a.thang || '').localeCompare(String(b.thang || '')); });
    var tbl = '<table class="tbl"><thead><tr><th>Năm</th><th>Loại</th><th>Đảng viên</th><th>Nội dung</th><th>Tổ KT/GS</th><th>Tháng</th><th>Tình trạng</th><th>Kết quả</th><th></th></tr></thead><tbody>' +
      rows.map(function (k) {
        var late = k.trangThai !== 'hoanthanh' && k.thang && k.thang < today().slice(0, 7);
        var chip = k.trangThai === 'hoanthanh' ? 'on' : late ? 'off' : 'mid';
        return '<tr' + (late ? ' class="late"' : '') + '><td>' + esc(k.nam) + '</td><td>' + LOAI[k.loai] + '</td><td><b>' + esc(dvName(k)) + '</b>' + (k.canXacNhan ? ' <span class="st-chip mid" title="' + esc(k.canXacNhan) + '">cần xác nhận</span>' : '') + '</td><td class="small">' + esc(k.noiDung || '') + '</td><td>' + esc(k.to || '') + '</td><td>' + esc(vnMonth(k.thang)) + '</td><td><span class="st-chip ' + chip + '">' + TT[k.trangThai || 'kehoach'] + '</span></td><td class="small">' + esc(k.ketQua || '') + '</td><td><button class="sbtn" data-kt="' + esc(k.id) + '">Sửa</button></td></tr>';
      }).join('') + '</tbody></table>';
    var years = {}; list(Q.kt).forEach(function (k) { years[k.nam] = 1; });
    $('main').innerHTML = viewTabs() + A.box('Kiểm tra, giám sát đảng viên',
      '<div class="filters"><label>Năm <select id="ktF"><option value="tat">Tất cả</option>' + Object.keys(years).sort().reverse().map(function (n) { return '<option>' + n + '</option>'; }).join('') + '</select></label><span class="sp"></span>' +
      '<button class="sbtn primary" id="ktAdd">+ Thêm đợt</button><button class="sbtn" id="dvImp">Nhập từ Excel</button><button class="sbtn" id="dvExp">Xuất Excel</button><input type="file" id="impFile" accept=".xlsx" hidden></div>' +
      (rows.length ? tbl : '<p class="empty">Chưa có dữ liệu.</p>'));
    bindTabs(); $('ktF').value = y;
    $('ktF').addEventListener('change', function () { Q.namKTGS = this.value; pageKTGS(); });
    $('ktAdd').addEventListener('click', function () { editKT(null); });
    bindImpExp();
  }
  function viewTabs() {
    return '<div class="view-tg tabs"><button data-kv="dot" class="' + (Q.ktView !== 'dv' ? 'on' : '') + '">Theo đợt</button><button data-kv="dv" class="' + (Q.ktView === 'dv' ? 'on' : '') + '">Theo từng đảng viên</button></div>';
  }
  function bindTabs() { document.querySelectorAll('[data-kv]').forEach(function (b) { b.addEventListener('click', function () { Q.ktView = b.dataset.kv; pageKTGS(); }); }); }
  function pageKTGSdv() {
    var T = today(), f = Q.fKT || 'tat', yrs = [];
    for (var y = NK.tu; y <= NK.den; y++) yrs.push(y);
    var m = members(T), rows = m.map(function (d) { return [d, ktOf(d)]; });
    var n = { da: 0, kh: 0, chua: 0 }; rows.forEach(function (r) { n[r[1].st]++; });
    var shown = rows.filter(function (r) { return f === 'tat' || r[1].st === f; });
    var lbl = { da: '<span class="st-chip on">Đã KT/GS</span>', kh: '<span class="st-chip mid">Có trong kế hoạch</span>', chua: '<span class="st-chip off">Chưa</span>' };
    var tbl = '<table class="tbl"><thead><tr><th>TT</th><th>Họ và tên</th>' + yrs.map(function (y) { return '<th>' + y + '</th>'; }).join('') + '<th>Nhiệm kỳ</th><th>Tham gia tổ KT/GS</th></tr></thead><tbody>' +
      shown.map(function (r, i) {
        var d = r[0], o = r[1];
        return '<tr' + (o.st === 'chua' ? ' class="late"' : '') + '><td>' + (i + 1) + '</td><td><a href="#" data-dv="' + esc(d.id) + '"><b>' + esc(d.hoTen) + '</b></a></td>' +
          yrs.map(function (y) { return '<td class="small">' + (o.by[y] || []).map(function (x) { return '<a href="#" data-kt="' + esc(x.id) + '">' + esc(x.txt) + '</a>'; }).join('<br>') + '</td>'; }).join('') +
          '<td>' + lbl[o.st] + '</td><td>' + (o.team || '') + '</td></tr>';
      }).join('') + '</tbody></table>';
    $('main').innerHTML = viewTabs() + A.box('Theo dõi kiểm tra, giám sát từng đảng viên (nhiệm kỳ ' + NK.tu + '–' + NK.den + ')',
      '<div class="kpis">' + kpi('Đã được KT/GS', n.da + '/' + m.length, pct(n.da, m.length), 'ok') + kpi('Có trong kế hoạch', n.kh, 'chưa hoàn thành') + kpi('Chưa được KT/GS', n.chua, 'chưa có trong kế hoạch', n.chua ? 'warn' : 'ok') + '</div>' +
      '<div class="filters"><label>Hiển thị <select id="ktDvF"><option value="tat">Tất cả</option><option value="chua">Chưa KT/GS, chưa có kế hoạch</option><option value="kh">Có trong kế hoạch</option><option value="da">Đã KT/GS</option></select></label><span class="sp"></span><button class="sbtn primary" id="ktAdd">+ Thêm đợt</button></div>' + tbl +
      '<p class="hint">"Tham gia tổ KT/GS": số lần đồng chí có tên trong tổ kiểm tra, giám sát. Bấm vào đợt để sửa.</p>');
    bindTabs(); $('ktDvF').value = f;
    $('ktDvF').addEventListener('change', function () { Q.fKT = this.value; pageKTGS(); });
    $('ktAdd').addEventListener('click', function () { editKT(null); });
  }

  /* ================= Hội nghị, tập huấn ================= */
  var LOAI_HD = ['Hội nghị', 'Tập huấn, bồi dưỡng', 'Học tập, quán triệt nghị quyết', 'Sinh hoạt chuyên đề', 'Khác'];
  var CAP_HD = ['Chi bộ', 'Đảng ủy Học viện', 'Cấp trên', 'Khác'];
  function hdYear(h) { return String(h.ngay || '').slice(0, 4); }
  function hdRate(h) { var tg = h.tg || {}, co = 0, all = 0; Object.keys(tg).forEach(function (k) { if (tg[k] === 'co' || tg[k] === 'vang') { all++; if (tg[k] === 'co') co++; } }); return { co: co, all: all }; }
  function hdSummary(y) {
    var hs = list(Q.hd).filter(function (h) { return hdYear(h) === String(y); }), byLoai = {}, co = 0, all = 0;
    hs.forEach(function (h) { byLoai[h.loai] = (byLoai[h.loai] || 0) + 1; var r = hdRate(h); co += r.co; all += r.all; });
    return { hs: hs, byLoai: byLoai, co: co, all: all };
  }
  function pageHoatDong() {
    A.crumbs(['Hội nghị, tập huấn']);
    var y = Q.namHD || today().slice(0, 4), sm = hdSummary(y), T = today();
    var years = {}; years[today().slice(0, 4)] = 1; list(Q.hd).forEach(function (h) { if (hdYear(h)) years[hdYear(h)] = 1; });
    var evs = sm.hs.sort(function (a, b) { return String(b.ngay).localeCompare(String(a.ngay)); });
    var evTbl = evs.length ? '<table class="tbl"><thead><tr><th>Ngày</th><th>Tên hội nghị, lớp tập huấn</th><th>Loại</th><th>Cấp tổ chức</th><th>Có mặt</th><th>Vắng</th><th></th></tr></thead><tbody>' + evs.map(function (h) {
      var r = hdRate(h), vang = Object.keys(h.tg || {}).filter(function (k) { return h.tg[k] === 'vang'; }).map(function (k) { return (Q.dv[k] ? Q.dv[k].hoTen : k) + (h.lyDo && h.lyDo[k] ? ' (' + h.lyDo[k] + ')' : ''); });
      return '<tr><td>' + esc(vn(h.ngay)) + '</td><td><b>' + esc(h.ten) + '</b>' + (h.diaDiem ? '<br><span class="muted">' + esc(h.diaDiem) + '</span>' : '') + '</td><td>' + esc(h.loai) + '</td><td>' + esc(h.cap || '') + '</td><td>' + r.co + '/' + r.all + '</td><td class="small">' + esc(vang.join('; ')) + '</td><td><button class="sbtn" data-hd="' + esc(h.id) + '">Sửa</button></td></tr>';
    }).join('') + '</tbody></table>' : '<p class="empty">Chưa có hội nghị, tập huấn nào trong năm ' + esc(y) + '.</p>';
    var loais = LOAI_HD.filter(function (l) { return sm.byLoai[l]; }).concat(Object.keys(sm.byLoai).filter(function (l) { return LOAI_HD.indexOf(l) < 0; }));
    var m = members(T);
    var dvTbl = '<table class="tbl"><thead><tr><th>TT</th><th>Họ và tên</th>' + loais.map(function (l) { return '<th>' + esc(l) + '</th>'; }).join('') + '<th>Tổng có mặt</th><th>Vắng</th></tr></thead><tbody>' +
      m.map(function (d, i) { var r = hdOf(d, y); return '<tr' + (r.vang ? ' class="late"' : '') + '><td>' + (i + 1) + '</td><td><a href="#" data-dv="' + esc(d.id) + '">' + esc(d.hoTen) + '</a></td>' + loais.map(function (l) { return '<td>' + (r.byLoai[l] || '') + '</td>'; }).join('') + '<td><b>' + r.coMat + '</b></td><td>' + (r.vang || '') + '</td></tr>'; }).join('') + '</tbody></table>';
    $('main').innerHTML = A.box('Hội nghị, tập huấn',
      '<div class="filters"><label>Năm <select id="hdF">' + Object.keys(years).sort().reverse().map(function (n) { return '<option' + (n === String(y) ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label><span class="sp"></span><button class="sbtn primary" id="hdAdd">+ Thêm hội nghị, tập huấn</button><button class="sbtn" id="dvExp">Xuất Excel</button></div>' +
      '<div class="kpis">' + kpi('Số hội nghị, tập huấn', sm.hs.length, loais.map(function (l) { return sm.byLoai[l] + ' ' + l.toLowerCase(); }).join(' · ')) + kpi('Tỷ lệ tham dự bình quân', pct(sm.co, sm.all), sm.co + '/' + sm.all + ' lượt') + kpi('Lượt vắng', sm.all - sm.co, '', sm.all - sm.co ? 'warn' : 'ok') + '</div>' + evTbl) +
      A.box('Tham gia của từng đảng viên năm ' + y, dvTbl);
    $('hdF').addEventListener('change', function () { Q.namHD = this.value; pageHoatDong(); });
    $('hdAdd').addEventListener('click', function () { editHD(null); });
    $('dvExp').addEventListener('click', exportExcel);
  }
  function editHD(h, pre) {
    var isNew = !h; h = h || Object.assign({ ngay: today(), loai: LOAI_HD[0], cap: CAP_HD[0], tg: {}, lyDo: {} }, pre || {});
    var dlg = A.dlg(), el = dlg.firstElementChild;
    var docs = A.docs().slice().sort(function (a, b) { return String(b.ngay || b.modified || '').localeCompare(String(a.ngay || a.modified || '')); }).slice(0, 300);
    el.innerHTML = '<h3>' + (isNew ? 'Thêm hội nghị, tập huấn' : 'Sửa: ' + esc(h.ten)) + '</h3><div class="grid2">' +
      '<label class="fld wide"><span>Tên hội nghị, lớp tập huấn</span><input id="hd_ten" value="' + esc(h.ten || '') + '"></label>' +
      '<label class="fld"><span>Ngày</span><input type="date" id="hd_ngay" value="' + esc(h.ngay || '') + '"></label>' +
      '<label class="fld"><span>Loại</span><input list="dlHD" id="hd_loai" value="' + esc(h.loai || '') + '"><datalist id="dlHD">' + LOAI_HD.map(function (l) { return '<option value="' + esc(l) + '">'; }).join('') + '</datalist></label>' +
      '<label class="fld"><span>Cấp tổ chức</span><input list="dlCap" id="hd_cap" value="' + esc(h.cap || '') + '"><datalist id="dlCap">' + CAP_HD.map(function (l) { return '<option value="' + esc(l) + '">'; }).join('') + '</datalist></label>' +
      '<label class="fld"><span>Địa điểm, hình thức</span><input id="hd_diaDiem" value="' + esc(h.diaDiem || '') + '"></label>' +
      '<label class="fld wide"><span>Văn bản liên quan (giấy mời, kế hoạch… trong kho)</span><select id="hd_vbId"><option value=""></option>' + docs.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === h.vbId ? ' selected' : '') + '>' + esc(((d.kyHieu ? d.kyHieu + ' – ' : '') + (d.trichYeu || d.name)).slice(0, 100)) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld wide"><span>Ghi chú</span><input id="hd_ghiChu" value="' + esc(h.ghiChu || '') + '"></label></div>' +
      '<div class="fs"><div class="att-head"><b>Điểm danh</b> <span class="hint">— mặc định tất cả có mặt; tập huấn chỉ cử một số đồng chí thì chọn "Không thuộc diện" cho người còn lại.</span>' +
      '<span class="att-all">Đặt tất cả: <button type="button" class="sbtn" data-all="co">Có mặt</button><button type="button" class="sbtn" data-all="khong">Không thuộc diện</button></span></div><div id="hdAtt" class="att"></div></div>' +
      '<p class="err" id="hdErr"></p><div class="dlg-act">' + (isNew ? '' : '<button class="btn" id="hdDel">Xóa</button>') + '<button class="btn" id="hdX">Đóng</button><button class="btn primary" id="hdOk">Lưu</button></div>';
    function drawAtt() {
      var D = $('hd_ngay').value || today();
      var ids = members(D).map(function (d) { return d.id; });
      Object.keys(h.tg || {}).forEach(function (k) { if (ids.indexOf(k) < 0 && Q.dv[k]) ids.push(k); });
      $('hdAtt').innerHTML = ids.map(function (k) {
        var st = (h.tg || {})[k] || (isNew ? 'co' : 'khong');
        return '<div class="att-row" data-id="' + esc(k) + '"><span class="an">' + esc(Q.dv[k].hoTen) + '</span><select><option value="co"' + (st === 'co' ? ' selected' : '') + '>Có mặt</option><option value="vang"' + (st === 'vang' ? ' selected' : '') + '>Vắng</option><option value="khong"' + (st === 'khong' ? ' selected' : '') + '>Không thuộc diện</option></select>' +
          '<input placeholder="Lý do vắng" value="' + esc((h.lyDo || {})[k] || '') + '"' + (st === 'vang' ? '' : ' hidden') + '></div>';
      }).join('');
      $('hdAtt').querySelectorAll('select').forEach(function (sel) { sel.addEventListener('change', function () { sel.nextElementSibling.hidden = sel.value !== 'vang'; }); });
    }
    function readAtt() { var tg = {}, ly = {}; $('hdAtt').querySelectorAll('.att-row').forEach(function (r) { var v = r.querySelector('select').value; if (v !== 'khong') tg[r.dataset.id] = v; var l = r.querySelector('input').value.trim(); if (v === 'vang' && l) ly[r.dataset.id] = l; }); return { tg: tg, lyDo: ly }; }
    drawAtt();
    $('hd_ngay').addEventListener('change', function () { h.tg = readAtt().tg; drawAtt(); });
    el.querySelectorAll('[data-all]').forEach(function (b) { b.addEventListener('click', function () { $('hdAtt').querySelectorAll('select').forEach(function (s) { s.value = b.dataset.all; s.nextElementSibling.hidden = true; }); }); });
    $('hdX').addEventListener('click', function () { dlg.close(); });
    var del = $('hdDel');
    if (del) del.addEventListener('click', function () {
      if (!confirm('Xóa hội nghị, tập huấn này?')) return;
      A.db.collection('hoatdong').doc(h.id).delete().then(function () { delete Q.hd[h.id]; dlg.close(); A.route(); }, function (e) { $('hdErr').textContent = e.message; });
    });
    $('hdOk').addEventListener('click', function () {
      var v = function (n) { return $('hd_' + n).value.trim(); }, att = readAtt();
      var nd = { ten: v('ten'), ngay: v('ngay'), loai: v('loai'), cap: v('cap'), diaDiem: v('diaDiem'), vbId: v('vbId'), ghiChu: v('ghiChu'), tg: att.tg, lyDo: att.lyDo };
      if (!nd.ten || !nd.ngay) { $('hdErr').textContent = 'Nhập tên và ngày.'; return; }
      nd.id = h.id || (nd.ngay + '-' + slug(nd.ten)).slice(0, 80);
      var data = Object.assign({}, nd); delete data.id; data.updatedAt = A.ts(); data.updatedBy = A.email();
      this.disabled = true;
      // ghi đè cả bản ghi để danh sách điểm danh không bị trộn với lần trước
      A.db.collection('hoatdong').doc(nd.id).set(data).then(function () { Q.hd[nd.id] = nd; dlg.close(); A.route(); }, function (e) { $('hdErr').textContent = e.message; $('hdOk').disabled = false; });
    });
    dlg.showModal();
  }

  function editKT(k) {
    var isNew = !k; k = k || { nam: new Date().getFullYear(), loai: 'kiemtra', trangThai: 'kehoach' };
    var dlg = A.dlg(), el = dlg.firstElementChild;
    var opts = list(Q.dv).sort(byName).map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === k.dvId ? ' selected' : '') + '>' + esc(d.hoTen) + (d.daChuyenDi ? ' (đã chuyển đi)' : '') + '</option>'; }).join('');
    var linkOpts = function (sel) {
      return '<option value=""></option>' + A.docs().filter(function (d) { return d.cat === 8 || /kiem tra|giam sat/.test(A.fold(d.trichYeu + ' ' + d.name)); })
        .map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === sel ? ' selected' : '') + '>' + esc((d.kyHieu ? d.kyHieu + ' – ' : '') + (d.trichYeu || d.name)).slice(0, 90) + '</option>'; }).join('');
    };
    el.innerHTML = '<h3>' + (isNew ? 'Thêm đợt kiểm tra, giám sát' : 'Sửa đợt ' + LOAI[k.loai].toLowerCase()) + '</h3><div class="grid2">' +
      '<label class="fld"><span>Năm</span><input type="number" id="kt_nam" value="' + esc(k.nam) + '"></label>' +
      '<label class="fld"><span>Loại</span><select id="kt_loai"><option value="kiemtra">Kiểm tra</option><option value="giamsat">Giám sát</option></select></label>' +
      '<label class="fld"><span>Đảng viên</span><select id="kt_dvId"><option value="">— ghi tên ở ô bên —</option>' + opts + '</select></label>' +
      '<label class="fld"><span>(hoặc tên, nếu không có trong sổ)</span><input id="kt_dvTen" value="' + esc(k.dvTen || '') + '"></label>' +
      '<label class="fld wide"><span>Nội dung</span><textarea rows="3" id="kt_noiDung">' + esc(k.noiDung || '') + '</textarea></label>' +
      '<label class="fld"><span>Tổ kiểm tra/giám sát</span><input id="kt_to" value="' + esc(k.to || '') + '"></label>' +
      '<label class="fld"><span>Tháng thực hiện</span><input type="month" id="kt_thang" value="' + esc(k.thang || '') + '"></label>' +
      '<label class="fld"><span>Tình trạng</span><select id="kt_trangThai"><option value="kehoach">Theo kế hoạch</option><option value="dangthuchien">Đang thực hiện</option><option value="hoanthanh">Hoàn thành</option></select></label>' +
      '<label class="fld"><span>Kết quả</span><input id="kt_ketQua" value="' + esc(k.ketQua || '') + '"></label>' +
      '<label class="fld"><span>Văn bản kế hoạch (trong kho)</span><select id="kt_vbKH">' + linkOpts(k.vbKH) + '</select></label>' +
      '<label class="fld"><span>Văn bản kết luận/báo cáo</span><select id="kt_vbKL">' + linkOpts(k.vbKL) + '</select></label>' +
      '<label class="fld wide"><span>Nguồn số liệu / ghi chú</span><input id="kt_nguon" value="' + esc(k.nguon || '') + '"></label>' +
      '<label class="fld wide"><span>Điểm cần xác nhận (xóa khi đã kiểm tra)</span><input id="kt_canXacNhan" value="' + esc(k.canXacNhan || '') + '"></label>' +
      '</div><p class="err" id="ktErr"></p><div class="dlg-act">' + (isNew ? '' : '<button class="btn" id="ktDel">Xóa đợt</button>') + '<button class="btn" id="ktX">Đóng</button><button class="btn primary" id="ktOk">Lưu</button></div>';
    $('kt_loai').value = k.loai; $('kt_trangThai').value = k.trangThai || 'kehoach';
    $('ktX').addEventListener('click', function () { dlg.close(); });
    var del = $('ktDel');
    if (del) del.addEventListener('click', function () {
      if (!confirm('Xóa đợt này?')) return;
      A.db.collection('ktgs').doc(k.id).delete().then(function () { delete Q.kt[k.id]; dlg.close(); A.route(); }, function (e) { $('ktErr').textContent = e.message; });
    });
    $('ktOk').addEventListener('click', function () {
      var v = function (n) { return $('kt_' + n).value.trim(); };
      var nd = { nam: +v('nam'), loai: v('loai'), dvId: v('dvId'), dvTen: v('dvId') ? '' : v('dvTen'), noiDung: v('noiDung'), to: v('to'), thang: v('thang'),
        trangThai: v('trangThai'), ketQua: v('ketQua'), vbKH: v('vbKH'), vbKL: v('vbKL'), nguon: v('nguon'), canXacNhan: v('canXacNhan') };
      if (!nd.nam || nd.nam < 2000) { $('ktErr').textContent = 'Năm không hợp lệ.'; return; }
      if (!nd.dvId && !nd.dvTen) { $('ktErr').textContent = 'Chọn đảng viên hoặc ghi tên.'; return; }
      nd.id = k.id || (nd.nam + '-' + nd.loai + '-' + slug(nd.dvId || nd.dvTen));
      this.disabled = true;
      saveKT(nd).then(function () { dlg.close(); A.route(); }, function (e) { $('ktErr').textContent = e.message; $('ktOk').disabled = false; });
    });
    dlg.showModal();
  }

  /* ================= Nhập / xuất Excel ================= */
  var DV_COLS = [['id', 'Mã'], ['hoTen', 'Họ và tên'], ['gioiTinh', 'Giới tính'], ['namSinh', 'Năm sinh'], ['ngayVao', 'Ngày vào Đảng'], ['ngayCT', 'Ngày chính thức'],
    ['ngayChuyenDen', 'Ngày chuyển đến'], ['daChuyenDi', 'Đã chuyển đi'], ['ngayChuyenDi', 'Ngày chuyển đi'], ['chucVuCB', 'Chức vụ Chi bộ'], ['chucVuCM', 'Chức vụ chuyên môn'],
    ['nguoiTheoDoi', 'Người theo dõi (dự bị)'], ['ghiChu', 'Ghi chú'], ['canXacNhan', 'Cần xác nhận']];
  var KT_COLS = [['id', 'Mã'], ['nam', 'Năm'], ['loai', 'Loại'], ['dvId', 'Mã đảng viên'], ['dvTen', 'Họ tên (nếu không có mã)'], ['noiDung', 'Nội dung'], ['to', 'Tổ KT/GS'],
    ['thang', 'Tháng (yyyy-mm)'], ['trangThai', 'Tình trạng'], ['ketQua', 'Kết quả'], ['nguon', 'Nguồn'], ['canXacNhan', 'Cần xác nhận']];
  function toISO(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate());
    var s = String(v).trim(), m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/))) return m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]);
    return '';
  }
  function toMonth(v) {
    if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1);
    var s = String(v || '').trim(), m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})/))) return m[1] + '-' + pad(+m[2]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{4})$/))) return m[2] + '-' + pad(+m[1]);
    return '';
  }
  var LOAI_IN = { 'kiem tra': 'kiemtra', kiemtra: 'kiemtra', 'giam sat': 'giamsat', giamsat: 'giamsat' };
  var TT_IN = { 'theo ke hoach': 'kehoach', kehoach: 'kehoach', 'ke hoach': 'kehoach', 'dang thuc hien': 'dangthuchien', dangthuchien: 'dangthuchien', 'hoan thanh': 'hoanthanh', hoanthanh: 'hoanthanh' };
  function importExcel(file) {
    A.status('Đang đọc tệp…');
    A.xlsx().then(function (XL) {
      return file.arrayBuffer().then(function (buf) {
        var wb = XL.read(buf, { type: 'array', cellDates: true });
        var sh = function (name) { var n = wb.SheetNames.filter(function (x) { return A.fold(x).replace(/\s/g, '') === name; })[0]; return n ? XL.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) : null; };
        var dv = sh('dangvien'), kt = sh('kiemtragiamsat');
        if (!dv && !kt) throw new Error('Tệp phải có trang tính "DangVien" và/hoặc "KiemTraGiamSat" (dùng nút Xuất Excel để lấy mẫu).');
        var ops = [], nd = 0, nk = 0, errs = [];
        var map = function (rows, cols) {
          var head = rows[0].map(function (h) { return A.fold(String(h)).trim(); });
          var idx = cols.map(function (c) { return head.indexOf(A.fold(c[1]).trim()); });
          return rows.slice(1).filter(function (r) { return r.some(function (x) { return x !== ''; }); }).map(function (r) { var o = {}; cols.forEach(function (c, i) { o[c[0]] = idx[i] >= 0 ? r[idx[i]] : ''; }); return o; });
        };
        if (dv) map(dv, DV_COLS).forEach(function (o, i) {
          if (!String(o.hoTen).trim()) return;
          var d = { hoTen: String(o.hoTen).trim(), gioiTinh: /^n[uữ]/i.test(o.gioiTinh) ? 'Nữ' : /^nam/i.test(o.gioiTinh) ? 'Nam' : '', namSinh: +String(o.namSinh).slice(0, 4) || null,
            ngayVao: toISO(o.ngayVao), ngayCT: toISO(o.ngayCT), ngayChuyenDen: toISO(o.ngayChuyenDen), daChuyenDi: /^(x|c[oó]|1|true)$/i.test(String(o.daChuyenDi).trim()) || !!toISO(o.ngayChuyenDi),
            ngayChuyenDi: toISO(o.ngayChuyenDi), chucVuCB: String(o.chucVuCB || ''), chucVuCM: String(o.chucVuCM || ''), nguoiTheoDoi: String(o.nguoiTheoDoi || ''), ghiChu: String(o.ghiChu || ''), canXacNhan: String(o.canXacNhan || '') };
          d.id = String(o.id).trim() || slug(d.hoTen);
          if ((o.ngayVao && !d.ngayVao) || (o.ngayCT && !d.ngayCT)) errs.push('DangVien dòng ' + (i + 2) + ': không đọc được ngày, ghi theo dạng dd/mm/yyyy.');
          ops.push(saveDV(d)); nd++;
        });
        if (kt) map(kt, KT_COLS).forEach(function (o, i) {
          var loai = LOAI_IN[A.fold(o.loai).trim()], tt = TT_IN[A.fold(o.trangThai).trim()] || 'kehoach';
          if (!loai || !+o.nam) { if (o.loai || o.nam) errs.push('KiemTraGiamSat dòng ' + (i + 2) + ': thiếu năm hoặc loại.'); return; }
          var k = { nam: +o.nam, loai: loai, dvId: String(o.dvId || '').trim(), dvTen: String(o.dvTen || '').trim(), noiDung: String(o.noiDung || ''), to: String(o.to || ''),
            thang: toMonth(o.thang), trangThai: tt, ketQua: String(o.ketQua || ''), nguon: String(o.nguon || ''), canXacNhan: String(o.canXacNhan || '') };
          k.id = String(o.id).trim() || (k.nam + '-' + loai + '-' + slug(k.dvId || k.dvTen));
          ops.push(saveKT(k)); nk++;
        });
        return Promise.all(ops).then(function () {
          A.status('Đã nhập ' + nd + ' đảng viên, ' + nk + ' đợt kiểm tra, giám sát.' + (errs.length ? ' Lưu ý: ' + errs.join(' ') : ''), !!errs.length);
          A.route();
        });
      });
    }).catch(function (e) { A.status('Không nhập được: ' + e.message, true); });
  }
  function exportExcel() {
    A.xlsx().then(function (XL) {
      var dv = [DV_COLS.map(function (c) { return c[1]; })].concat(list(Q.dv).sort(byName).map(function (d) {
        return DV_COLS.map(function (c) { var v = d[c[0]]; if (c[0] === 'daChuyenDi') return v ? 'x' : ''; if (/^ngay/.test(c[0])) return vn(v); return v == null ? '' : v; });
      }));
      var kt = [KT_COLS.map(function (c) { return c[1]; })].concat(list(Q.kt).sort(function (a, b) { return String(a.nam).localeCompare(String(b.nam)) || String(a.thang).localeCompare(String(b.thang)); }).map(function (k) {
        return KT_COLS.map(function (c) { var v = k[c[0]]; if (c[0] === 'loai') return LOAI[v]; if (c[0] === 'trangThai') return TT[v || 'kehoach']; return v == null ? '' : v; });
      }));
      var wb = XL.utils.book_new();
      var w1 = XL.utils.aoa_to_sheet(dv); w1['!cols'] = DV_COLS.map(function (c) { return { wch: c[0] === 'hoTen' ? 26 : /ghiChu|canXacNhan/.test(c[0]) ? 40 : 14 }; });
      var w2 = XL.utils.aoa_to_sheet(kt); w2['!cols'] = KT_COLS.map(function (c) { return { wch: /noiDung|ketQua|canXacNhan|nguon/.test(c[0]) ? 45 : 14 }; });
      XL.utils.book_append_sheet(wb, w1, 'DangVien'); XL.utils.book_append_sheet(wb, w2, 'KiemTraGiamSat');
      var hs = list(Q.hd).sort(function (a, b) { return String(a.ngay).localeCompare(String(b.ngay)); });
      if (hs.length) {
        var ds = list(Q.dv).filter(function (d) { return hs.some(function (h) { return (h.tg || {})[d.id]; }); }).sort(byName);
        var mx = [['Ngày', 'Tên', 'Loại', 'Cấp tổ chức', 'Có mặt', 'Vắng'].concat(ds.map(function (d) { return d.hoTen; }))].concat(hs.map(function (h) {
          var r = hdRate(h); return [vn(h.ngay), h.ten, h.loai, h.cap || '', r.co, r.all - r.co].concat(ds.map(function (d) { var st = (h.tg || {})[d.id]; return st === 'co' ? 'x' : st === 'vang' ? 'vắng' + (h.lyDo && h.lyDo[d.id] ? ': ' + h.lyDo[d.id] : '') : ''; }));
        }));
        var w3 = XL.utils.aoa_to_sheet(mx); w3['!cols'] = [{ wch: 11 }, { wch: 45 }, { wch: 18 }, { wch: 14 }, { wch: 8 }, { wch: 6 }].concat(ds.map(function () { return { wch: 12 }; }));
        XL.utils.book_append_sheet(wb, w3, 'HoiNghiTapHuan');
      }
      var T0 = today(), ktds = members(T0).map(function (d) { var o = ktOf(d); return [d.hoTen].concat([NK.tu, NK.tu + 1, NK.den].map(function (y) { return (o.by[y] || []).map(function (x) { return x.txt; }).join('; '); })).concat([{ da: 'Đã KT/GS', kh: 'Có trong kế hoạch', chua: 'Chưa' }[o.st], o.team]); });
      var w4 = XL.utils.aoa_to_sheet([['Họ và tên', String(NK.tu), String(NK.tu + 1), String(NK.den), 'Nhiệm kỳ', 'Tham gia tổ KT/GS']].concat(ktds));
      w4['!cols'] = [{ wch: 26 }, { wch: 30 }, { wch: 30 }, { wch: 30 }, { wch: 18 }, { wch: 10 }];
      XL.utils.book_append_sheet(wb, w4, 'TheoDoiKTGS');
      XL.writeFile(wb, 'So dang vien va KTGS ' + today() + '.xlsx');
    }).catch(function (e) { A.status(e.message, true); });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-dv]'); if (a) { e.preventDefault(); editDV(Q.dv[a.dataset.dv]); return; }
    var k = e.target.closest('[data-kt]'); if (k) { e.preventDefault(); editKT(Q.kt[k.dataset.kt]); return; }
    var h = e.target.closest('[data-hd]'); if (h) { e.preventDefault(); editHD(Q.hd[h.dataset.hd]); }
  });

  window.PNQL = {
    init: function (bridge) { A = bridge; },
    load: load,
    page: function (name) { (REG[name] || { thongke: pageThongKe, dangvien: pageDangVien, ktgs: pageKTGS, hoatdong: pageHoatDong }[name])(); },
    register: function (name, fn) { REG[name] = fn; },
    addLoader: function (f) { LOADERS.push(f); },
    core: function () {
      return { Q: Q, A: A, NK: NK, LOAI: LOAI, TT: TT, members: members, present: present, isDuBi: isDuBi, byName: byName, list: list, vn: vn, vnMonth: vnMonth,
        esc: esc, kpi: kpi, pct: pct, n2: n2, slug: slug, saveDV: saveDV, saveKT: saveKT, editDV: editDV, editHD: editHD, editKT: editKT, dvName: dvName, toISO: toISO, addMonths: addMonths, coverage: coverage };
    },
    openWarnings: function () { return checks().filter(function (w) { return w[0] === 'Quá hạn' || w[0] === 'Sắp đến hạn'; }).length; },
    _t: { ktOf: ktOf, hdOf: hdOf, toISO: toISO, toMonth: toMonth, yearsBetween: yearsBetween, present: present, isDuBi: isDuBi, stats: stats, coverage: coverage, checks: checks, Q: Q }
  };
})();
