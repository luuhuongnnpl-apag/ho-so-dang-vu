/* Quản lý đảng viên, kiểm tra – giám sát và thống kê tự động (chỉ Quản trị viên, Chi ủy). */
(function () {
  'use strict';
  var A; // cầu nối tới app.js (PNApp)
  var Q = { dv: {}, kt: {} };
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
  function load() {
    Q.dv = {}; Q.kt = {};
    return Promise.all([
      A.db.collection('dangvien').get().then(function (qs) { qs.forEach(function (s) { var d = s.data(); d.id = s.id; Q.dv[s.id] = d; }); }),
      A.db.collection('ktgs').get().then(function (qs) { qs.forEach(function (s) { var d = s.data(); d.id = s.id; Q.kt[s.id] = d; }); })
    ]);
  }
  function saveDV(d) {
    var data = Object.assign({}, d); delete data.id; data.updatedAt = A.ts(); data.updatedBy = A.email();
    return A.db.collection('dangvien').doc(d.id).set(data, { merge: true }).then(function () { Q.dv[d.id] = Object.assign(Q.dv[d.id] || {}, d); });
  }
  function saveKT(d) {
    var data = Object.assign({}, d); delete data.id; data.updatedAt = A.ts(); data.updatedBy = A.email();
    return A.db.collection('ktgs').doc(d.id).set(data, { merge: true }).then(function () { Q.kt[d.id] = Object.assign(Q.kt[d.id] || {}, d); });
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
      A.box('Cảnh báo và dữ liệu cần xác nhận (' + warn.length + (nWarn ? ', trong đó ' + nWarn + ' về thời hạn' : '') + ')', warnHtml) +
      A.box('Số liệu dán vào báo cáo', '<textarea id="tkText" class="report" rows="9" readonly>' + esc(reportText(D, y, s, cv, kt)) + '</textarea><div class="page-tools"><button class="hl" id="tkCopy">Sao chép</button></div>');
    $('tkNgay').addEventListener('change', function () { Q.ngay = this.value || today(); pageThongKe(); });
    $('tkNam').addEventListener('change', function () { Q.namKT = this.value; pageThongKe(); });
    $('tkCopy').addEventListener('click', function () { var t = $('tkText'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(function () { A.status('Đã sao chép.'); }, function () { document.execCommand('copy'); }); });
    $('tkXuat').addEventListener('click', exportExcel);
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
    var tbl = '<table class="tbl"><thead><tr><th>TT</th><th>Họ và tên</th><th>GT</th><th>Năm sinh</th><th>Vào Đảng</th><th>Chính thức</th><th>Chức vụ</th><th>KT/GS nhiệm kỳ</th><th></th></tr></thead><tbody>' +
      rows.map(function (d, i) {
        var st = d.daChuyenDi ? '<span class="st-chip off">Chuyển đi ' + esc(vn(d.ngayChuyenDi)) + '</span>' : isDuBi(d, T) ? '<span class="st-chip mid">Dự bị</span>' : '';
        return '<tr><td>' + (i + 1) + '</td><td><a href="#" data-dv="' + esc(d.id) + '"><b>' + esc(d.hoTen) + '</b></a> ' + st + (d.canXacNhan ? ' <span class="st-chip mid" title="' + esc(d.canXacNhan) + '">cần xác nhận</span>' : '') + '</td><td>' + esc(d.gioiTinh || '') + '</td><td>' + esc(d.namSinh || '') + '</td><td>' + esc(vn(d.ngayVao)) + '</td><td>' + esc(vn(d.ngayCT)) + '</td><td>' + esc([d.chucVuCB, d.chucVuCM].filter(Boolean).join('; ')) + '</td><td>' + esc((cv.covered[d.id] || []).join(', ')) + '</td><td><button class="sbtn" data-dv="' + esc(d.id) + '">Sửa</button></td></tr>';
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
  function editDV(d) {
    var isNew = !d; d = d || { gioiTinh: '' };
    var dlg = A.dlg(), el = dlg.firstElementChild;
    var fld = function (k, label, type, extra) { return '<label class="fld' + (extra || '') + '"><span>' + label + '</span><input ' + (type ? 'type="' + type + '" ' : '') + 'id="dv_' + k + '" value="' + esc(d[k] == null ? '' : d[k]) + '"></label>'; };
    el.innerHTML = '<h3>' + (isNew ? 'Thêm đảng viên' : esc(d.hoTen)) + '</h3><div class="grid2">' +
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
    $('main').innerHTML = A.box('Kiểm tra, giám sát đảng viên',
      '<div class="filters"><label>Năm <select id="ktF"><option value="tat">Tất cả</option>' + Object.keys(years).sort().reverse().map(function (n) { return '<option>' + n + '</option>'; }).join('') + '</select></label><span class="sp"></span>' +
      '<button class="sbtn primary" id="ktAdd">+ Thêm đợt</button><button class="sbtn" id="dvImp">Nhập từ Excel</button><button class="sbtn" id="dvExp">Xuất Excel</button><input type="file" id="impFile" accept=".xlsx" hidden></div>' +
      (rows.length ? tbl : '<p class="empty">Chưa có dữ liệu.</p>'));
    $('ktF').value = y;
    $('ktF').addEventListener('change', function () { Q.namKTGS = this.value; pageKTGS(); });
    $('ktAdd').addEventListener('click', function () { editKT(null); });
    bindImpExp();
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
      XL.writeFile(wb, 'So dang vien va KTGS ' + today() + '.xlsx');
    }).catch(function (e) { A.status(e.message, true); });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-dv]'); if (a) { e.preventDefault(); editDV(Q.dv[a.dataset.dv]); return; }
    var k = e.target.closest('[data-kt]'); if (k) { e.preventDefault(); editKT(Q.kt[k.dataset.kt]); }
  });

  window.PNQL = {
    init: function (bridge) { A = bridge; },
    load: load,
    page: function (name) { ({ thongke: pageThongKe, dangvien: pageDangVien, ktgs: pageKTGS })[name](); },
    openWarnings: function () { return checks().filter(function (w) { return w[0] === 'Quá hạn' || w[0] === 'Sắp đến hạn'; }).length; },
    _t: { toISO: toISO, toMonth: toMonth, yearsBetween: yearsBetween, present: present, isDuBi: isDuBi, stats: stats, coverage: coverage, checks: checks, Q: Q }
  };
})();
