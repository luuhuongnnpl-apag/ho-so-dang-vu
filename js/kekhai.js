/* Số liệu kê khai theo kỳ, Sổ đảng phí, Đi nước ngoài – nhân thân, Xác nhận thông tin, Phiếu nháp đọc từ văn bản. */
(function () {
  'use strict';
  var QL = window.PNQL; if (!QL) return;
  var C, Q, A, esc, vn; // gán khi dùng (sau khi app.js khởi tạo)
  var K = { dp: {}, caidat: { tyLe: null, muc: {}, soDuDau: 0, ngaySoDuDau: '' }, chi: {}, nn: {}, nt: {}, xn: {} };
  var MUCDICH = ['Công tác', 'Du lịch', 'Học tập, bồi dưỡng', 'Thăm thân', 'Khác'];
  function $(id) { return document.getElementById(id); }
  function core() { C = QL.core(); Q = C.Q; A = C.A; esc = C.esc; vn = C.vn; return C; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { return A.today(); }
  function money(n) { return (Math.round(+n || 0)).toLocaleString('vi-VN') + ' đ'; }
  function num(v) { return +String(v == null ? '' : v).replace(/[^\d-]/g, '') || 0; }
  function lastDay(ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return ym + '-' + pad(new Date(y, m, 0).getDate()); }
  function prevDay(iso) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function inR(iso, a, b) { return !!iso && iso >= a && iso <= b; }
  function role() { return Q.role; }
  function ts() { return A.ts(); }
  function put(col, id, data, merge) {
    var d = Object.assign({}, data); delete d.id; d.updatedAt = ts(); d.updatedBy = A.email();
    return A.db.collection(col).doc(id).set(d, merge ? { merge: true } : undefined);
  }
  function fold(s) { return A.fold(s); }

  /* ---------- Tải dữ liệu theo vai trò ---------- */
  QL.addLoader(function (r) {
    core();
    K.dp = {}; K.chi = {}; K.nn = {}; K.nt = {}; K.xn = {}; K.caidat = { tyLe: null, muc: {}, soDuDau: 0, ngaySoDuDau: '' };
    var get = function (col, into) { return A.db.collection(col).get().then(function (qs) { qs.forEach(function (s) { var d = s.data(); d.id = s.id; into[s.id] = d; }); }); };
    var jobs = [get('dangphi', K.dp).then(function () { if (K.dp.caidat) { K.caidat = Object.assign(K.caidat, K.dp.caidat); delete K.dp.caidat; } }), get('chitieu', K.chi)];
    if (r === 'admin' || r === 'chiuy') jobs.push(get('xacnhan', K.xn));
    if (r === 'admin') jobs.push(get('nuocngoai', K.nn), get('nhanthan', K.nt));
    return Promise.all(jobs);
  });

  /* ---------- Kỳ báo cáo ---------- */
  function presets() {
    var t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7), q = Math.floor((m - 1) / 3);
    return [
      ['Tháng này', t.slice(0, 7) + '-01', lastDay(t.slice(0, 7))],
      ['Quý này', y + '-' + pad(q * 3 + 1) + '-01', lastDay(y + '-' + pad(q * 3 + 3))],
      ['Năm nay', y + '-01-01', y + '-12-31'],
      ['Năm trước', (y - 1) + '-01-01', (y - 1) + '-12-31'],
      ['Nhiệm kỳ ' + C.NK.tu + '–' + C.NK.den, C.NK.tu + '-01-01', C.NK.den + '-12-31']
    ];
  }
  function periodBar(id) {
    var p = K.ky || presets()[2];
    return '<div class="filters" id="' + id + '"><label>Từ ngày <input type="date" data-k="tu" value="' + p[1] + '"></label><label>đến ngày <input type="date" data-k="den" value="' + p[2] + '"></label>' +
      '<span class="chips">' + presets().map(function (x, i) { return '<button type="button" class="sbtn" data-pre="' + i + '">' + esc(x[0]) + '</button>'; }).join('') + '</span></div>';
  }
  function bindPeriod(id, redraw) {
    var bar = $(id);
    bar.querySelectorAll('[data-pre]').forEach(function (b) { b.addEventListener('click', function () { K.ky = presets()[+b.dataset.pre]; redraw(); }); });
    bar.querySelectorAll('input').forEach(function (i) { i.addEventListener('change', function () {
      var tu = bar.querySelector('[data-k=tu]').value, den = bar.querySelector('[data-k=den]').value;
      if (tu && den && tu <= den) { K.ky = ['Tùy chọn', tu, den]; redraw(); }
    }); });
  }

  /* ---------- Tính số liệu kỳ ---------- */
  function bienDong(a, b) {
    var all = C.list(Q.dv), dau = C.members(prevDay(a)), cuoi = C.members(b);
    var pick = function (f) { return all.filter(f).sort(C.byName); };
    var ketNap = pick(function (d) { return !d.ngayChuyenDen && inR(d.ngayVao, a, b); });
    var den = pick(function (d) { return inR(d.ngayChuyenDen, a, b); });
    var di = pick(function (d) { return d.daChuyenDi && inR(d.ngayChuyenDi, a, b); });
    var diKhongNgay = pick(function (d) { return d.daChuyenDi && !d.ngayChuyenDi; });
    var ct = pick(function (d) { return inR(d.ngayCT, a, b) && C.present(d, d.ngayCT); });
    var db = cuoi.filter(function (d) { return C.isDuBi(d, b); });
    return { dau: dau, cuoi: cuoi, ketNap: ketNap, den: den, di: di, diKhongNgay: diKhongNgay, ct: ct, db: db, khop: dau.length + ketNap.length + den.length - di.length === cuoi.length };
  }
  function ktgsKy(a, b) {
    var ya = a.slice(0, 7), yb = b.slice(0, 7);
    var rs = C.list(Q.kt).filter(function (k) { return k.thang ? (k.thang >= ya && k.thang <= yb) : (+k.nam >= +a.slice(0, 4) && +k.nam <= +b.slice(0, 4)); });
    var m = C.members(b), done = {}, plan = {};
    rs.forEach(function (k) { if (!k.dvId) return; if (k.trangThai === 'hoanthanh') (done[k.dvId] = done[k.dvId] || []).push(C.LOAI[k.loai]); else plan[k.dvId] = 1; });
    var kt = rs.filter(function (k) { return k.loai === 'kiemtra'; }), gs = rs.filter(function (k) { return k.loai === 'giamsat'; });
    var hx = function (l) { return l.filter(function (k) { return k.trangThai === 'hoanthanh'; }).length; };
    return { rs: rs, m: m, daList: m.filter(function (d) { return done[d.id]; }), chua: m.filter(function (d) { return !done[d.id]; }), plan: plan,
      kt: kt.length, ktXong: hx(kt), gs: gs.length, gsXong: hx(gs) };
  }
  function nuocNgoaiKy(a, b) {
    var ts = C.list(K.nn).filter(function (t) { return inR(t.tuNgay, a, b); }), by = {}, ppl = {};
    ts.forEach(function (t) { by[t.mucDich || 'Khác'] = (by[t.mucDich || 'Khác'] || 0) + 1; ppl[t.dvId] = 1; });
    var nt = C.members(b).filter(function (d) { return K.nt[d.id] && +K.nt[d.id].soNguoi > 0; });
    return { ts: ts, by: by, nguoi: Object.keys(ppl).length, nt: nt };
  }
  function dangPhiKy(a, b) {
    var ya = a.slice(0, 7), yb = b.slice(0, 7), tyLe = K.caidat.tyLe, thu = 0, nopCT = 0, coNopCT = true, months = [];
    C.list(K.dp).filter(function (m) { return m.thang >= ya && m.thang <= yb; }).sort(function (x, y) { return x.thang < y.thang ? -1 : 1; }).forEach(function (m) {
      var t = 0; Object.keys(m.nop || {}).forEach(function (k) { t += num(m.nop[k].soTien); });
      thu += t; months.push(m.thang);
      if (m.nopCapTren && m.nopCapTren.soTien !== '' && m.nopCapTren.soTien != null) nopCT += num(m.nopCapTren.soTien); else coNopCT = false;
    });
    var trich = tyLe != null && tyLe !== '' ? Math.round(thu * +tyLe / 100) : null;
    var chi = C.list(K.chi).filter(function (c) { return inR(c.ngay, a, b); }).reduce(function (s, c) { return s + num(c.soTien); }, 0);
    return { thu: thu, trich: trich, nopCT: coNopCT ? nopCT : null, chi: chi, soDu: soDu(b), months: months };
  }
  function soDu(b) { // số dư phần trích lại tính đến ngày b
    if (K.caidat.tyLe == null || K.caidat.tyLe === '') return null;
    var from = K.caidat.ngaySoDuDau || '0000-00-00', yb = b.slice(0, 7), trich = 0;
    C.list(K.dp).forEach(function (m) { if (m.thang >= from.slice(0, 7) && m.thang <= yb) { var t = 0; Object.keys(m.nop || {}).forEach(function (k) { t += num(m.nop[k].soTien); }); trich += Math.round(t * +K.caidat.tyLe / 100); } });
    var chi = C.list(K.chi).filter(function (c) { return c.ngay >= from && c.ngay <= b; }).reduce(function (s, c) { return s + num(c.soTien); }, 0);
    return num(K.caidat.soDuDau) + trich - chi;
  }
  function names(l) { return l.map(function (d) { return d.hoTen; }).join(', '); }

  /* ================= Trang Số liệu kê khai ================= */
  function pageKeKhai() {
    core(); A.crumbs(['Số liệu kê khai theo kỳ']);
    var p = K.ky || presets()[2], a = p[1], b = p[2];
    var bd = bienDong(a, b), kg = ktgsKy(a, b), dp = dangPhiKy(a, b), nn = role() === 'admin' ? nuocNgoaiKy(a, b) : null;
    var li = function (label, l) { return '<tr><td>' + label + '</td><td><b>' + C.n2(l.length) + '</b></td><td class="small">' + esc(names(l)) + '</td></tr>'; };
    var bdHtml = '<table class="tbl"><tbody>' +
      '<tr><td>Đầu kỳ (' + esc(vn(prevDay(a))) + ')</td><td><b>' + C.n2(bd.dau.length) + '</b></td><td></td></tr>' +
      li('Kết nạp trong kỳ', bd.ketNap) + li('Chuyển đến', bd.den) + li('Chuyển đi', bd.di) + li('Công nhận chính thức', bd.ct) +
      '<tr><td>Cuối kỳ (' + esc(vn(b)) + ')</td><td><b>' + C.n2(bd.cuoi.length) + '</b></td><td>' + C.n2(bd.cuoi.length - bd.db.length) + ' chính thức · ' + C.n2(bd.db.length) + ' dự bị' + (bd.db.length ? ' (' + esc(names(bd.db)) + ')' : '') + '</td></tr></tbody></table>' +
      (bd.khop ? '' : '<p class="hint warn">Đầu kỳ + kết nạp + chuyển đến − chuyển đi chưa khớp cuối kỳ: kiểm tra ngày tháng trong Sổ đảng viên.</p>') +
      (bd.diKhongNgay.length ? '<p class="hint warn">Chưa có ngày chuyển đi (không tính vào bảng trên): ' + esc(names(bd.diKhongNgay)) + '.</p>' : '');
    var kgHtml = '<div class="kpis">' + C.kpi('Kiểm tra', kg.ktXong + '/' + kg.kt, 'hoàn thành / kế hoạch') + C.kpi('Giám sát', kg.gsXong + '/' + kg.gs, 'hoàn thành / kế hoạch') +
      C.kpi('Đã được KT/GS trong kỳ', kg.daList.length + '/' + kg.m.length, C.pct(kg.daList.length, kg.m.length), kg.chua.length ? 'warn' : 'ok') + '</div>' +
      (kg.chua.length ? '<p class="hint">Chưa được kiểm tra hoặc giám sát trong kỳ (' + kg.chua.length + '):</p><p>' + kg.chua.map(function (d) { return esc(d.hoTen) + (kg.plan[d.id] ? ' <span class="st-chip mid">có kế hoạch</span>' : ''); }).join(', ') + '</p>' : '');
    var nnHtml = nn ? '<div class="kpis">' + C.kpi('Lượt đi nước ngoài', nn.ts.length, Object.keys(nn.by).map(function (k) { return nn.by[k] + ' ' + k.toLowerCase(); }).join(' · ')) + C.kpi('Số đồng chí đi', nn.nguoi, '') + C.kpi('Có nhân thân ở nước ngoài', nn.nt.length, names(nn.nt)) + '</div>'
      : '<p class="hint">Chỉ Quản trị viên xem phần này.</p>';
    var dpHtml = '<div class="kpis">' + C.kpi('Đã thu', money(dp.thu), dp.months.length + ' tháng có số liệu') +
      C.kpi('Trích lại Chi bộ', dp.trich == null ? '—' : money(dp.trich), dp.trich == null ? 'chưa cài tỷ lệ trích lại' : 'tỷ lệ ' + K.caidat.tyLe + '%') +
      C.kpi('Đã nộp cấp trên', dp.nopCT == null ? '—' : money(dp.nopCT), dp.nopCT == null ? 'có tháng chưa ghi' : '') +
      C.kpi('Đã chi (phần trích lại)', money(dp.chi), '') + C.kpi('Số dư đến cuối kỳ', dp.soDu == null ? '—' : money(dp.soDu), '', dp.soDu != null && dp.soDu < 0 ? 'warn' : '') + '</div>';
    var text = reportKy(a, b, bd, kg, dp, nn);
    $('main').innerHTML = A.box('Số liệu kê khai theo kỳ', periodBar('kyBar') + '<p class="hint">Kỳ: <b>' + esc(vn(a)) + ' – ' + esc(vn(b)) + '</b></p>') +
      A.box('1. Đảng viên trong kỳ', bdHtml) + A.box('2. Kiểm tra, giám sát trong kỳ', kgHtml, '<div class="page-tools"><button data-go="ktgs">Mở sổ kiểm tra, giám sát</button></div>') +
      A.box('3. Nhân thân, đi nước ngoài', nnHtml, role() === 'admin' ? '<div class="page-tools"><button data-go="nuocngoai">Mở sổ</button></div>' : '') +
      A.box('4. Đảng phí', dpHtml, '<div class="page-tools"><button data-go="dangphi">Mở sổ đảng phí</button></div>') +
      A.box('Đoạn số liệu dán vào báo cáo', '<textarea id="kkText" class="report" rows="10" readonly>' + esc(text) + '</textarea><div class="page-tools"><button class="hl" id="kkCopy">Sao chép</button><button id="kkXuat">Xuất Excel</button></div>');
    bindPeriod('kyBar', pageKeKhai);
    $('kkCopy').addEventListener('click', function () { var t = $('kkText'); t.select(); if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(function () { A.status('Đã sao chép.'); }); else document.execCommand('copy'); });
    $('kkXuat').addEventListener('click', function () { exportKy(a, b, bd, kg, dp, nn); });
  }
  function reportKy(a, b, bd, kg, dp, nn) {
    var n2 = C.n2, t = [];
    t.push('Từ ngày ' + vn(a) + ' đến ngày ' + vn(b) + ':');
    t.push('- Đảng viên: đầu kỳ ' + n2(bd.dau.length) + ' đồng chí; kết nạp ' + n2(bd.ketNap.length) + (bd.ketNap.length ? ' (' + names(bd.ketNap) + ')' : '') +
      '; chuyển đến ' + n2(bd.den.length) + (bd.den.length ? ' (' + names(bd.den) + ')' : '') + '; chuyển đi ' + n2(bd.di.length) + (bd.di.length ? ' (' + names(bd.di) + ')' : '') +
      '; cuối kỳ ' + n2(bd.cuoi.length) + ' đồng chí (' + n2(bd.cuoi.length - bd.db.length) + ' chính thức' + (bd.db.length ? ', ' + n2(bd.db.length) + ' dự bị' : '') + ').');
    t.push('- Kiểm tra, giám sát: kiểm tra ' + n2(kg.kt) + ' đảng viên (hoàn thành ' + n2(kg.ktXong) + '), giám sát ' + n2(kg.gs) + ' đảng viên (hoàn thành ' + n2(kg.gsXong) + '); ' +
      n2(kg.daList.length) + '/' + n2(kg.m.length) + ' đảng viên đã được kiểm tra hoặc giám sát' + (kg.chua.length ? '; chưa được kiểm tra, giám sát: ' + names(kg.chua) : '') + '.');
    if (nn) t.push('- Đi nước ngoài: ' + n2(nn.ts.length) + ' lượt, ' + n2(nn.nguoi) + ' đồng chí' + (nn.ts.length ? ' (' + Object.keys(nn.by).map(function (k) { return n2(nn.by[k]) + ' ' + k.toLowerCase(); }).join(', ') + ')' : '') + '; ' + n2(nn.nt.length) + ' đồng chí có nhân thân ở nước ngoài.');
    t.push('- Đảng phí: đã thu ' + money(dp.thu) + (dp.trich != null ? '; trích lại Chi bộ ' + money(dp.trich) : '') + (dp.nopCT != null ? '; đã nộp cấp trên ' + money(dp.nopCT) : '') + '; đã chi ' + money(dp.chi) + (dp.soDu != null ? '; số dư ' + money(dp.soDu) : '') + '.');
    return t.join('\n');
  }
  function exportKy(a, b, bd, kg, dp, nn) {
    A.xlsx().then(function (XL) {
      var wb = XL.utils.book_new(), add = function (name, rows, w) { var ws = XL.utils.aoa_to_sheet(rows); ws['!cols'] = w.map(function (x) { return { wch: x }; }); XL.utils.book_append_sheet(wb, ws, name); };
      add('BienDong', [['Kỳ', vn(a) + ' – ' + vn(b)], ['Đầu kỳ', bd.dau.length], ['Kết nạp', bd.ketNap.length, names(bd.ketNap)], ['Chuyển đến', bd.den.length, names(bd.den)], ['Chuyển đi', bd.di.length, names(bd.di)],
        ['Công nhận chính thức', bd.ct.length, names(bd.ct)], ['Cuối kỳ', bd.cuoi.length], ['Chính thức', bd.cuoi.length - bd.db.length], ['Dự bị', bd.db.length, names(bd.db)]], [24, 10, 70]);
      add('KTGS', [['Năm', 'Loại', 'Đảng viên', 'Tháng', 'Tình trạng', 'Kết quả']].concat(kg.rs.map(function (k) { return [k.nam, C.LOAI[k.loai], C.dvName(k), C.vnMonth(k.thang), C.TT[k.trangThai || 'kehoach'], k.ketQua || '']; }))
        .concat([[], ['Chưa được KT/GS trong kỳ', kg.chua.length, names(kg.chua)]]), [8, 10, 26, 10, 16, 40]);
      if (nn) add('NuocNgoai', [['Đảng viên', 'Nước', 'Mục đích', 'Từ ngày', 'Đến ngày']].concat(nn.ts.map(function (t) { return [Q.dv[t.dvId] ? Q.dv[t.dvId].hoTen : '', t.nuoc, t.mucDich, vn(t.tuNgay), vn(t.denNgay)]; })), [26, 16, 16, 12, 12]);
      add('DangPhi', [['Đã thu', dp.thu], ['Trích lại', dp.trich == null ? '' : dp.trich], ['Đã nộp cấp trên', dp.nopCT == null ? '' : dp.nopCT], ['Đã chi', dp.chi], ['Số dư', dp.soDu == null ? '' : dp.soDu]], [20, 16]);
      XL.writeFile(wb, 'So lieu ke khai ' + a + ' den ' + b + '.xlsx');
    }).catch(function (e) { A.status(e.message, true); });
  }

  /* ================= Sổ đảng phí ================= */
  function monthDoc(ym) { return K.dp[ym] || { id: ym, thang: ym, nop: {}, nopCapTren: {} }; }
  function pageDangPhi() {
    core(); A.crumbs(['Sổ đảng phí']);
    var ym = K.thang || today().slice(0, 7), y = ym.slice(0, 4), md = monthDoc(ym), m = C.members(lastDay(ym)), tyLe = K.caidat.tyLe;
    var rows = m.map(function (d, i) {
      var n = (md.nop || {})[d.id], muc = K.caidat.muc[d.id] || '';
      return '<tr data-id="' + esc(d.id) + '"><td>' + (i + 1) + '</td><td>' + esc(d.hoTen) + '</td><td><input class="ip money" data-f="muc" value="' + esc(muc) + '"></td>' +
        '<td><input type="checkbox" data-f="ok"' + (n ? ' checked' : '') + '></td><td><input class="ip money" data-f="soTien" value="' + esc(n ? n.soTien : '') + '"></td><td><input type="date" class="ip" data-f="ngay" value="' + esc(n ? n.ngay || '' : '') + '"></td></tr>';
    }).join('');
    var thu = 0; Object.keys(md.nop || {}).forEach(function (k) { thu += num(md.nop[k].soTien); });
    var chua = m.filter(function (d) { return !(md.nop || {})[d.id]; });
    // lưới năm
    var months = []; for (var i = 1; i <= 12; i++) { var k = y + '-' + pad(i); if (k <= today().slice(0, 7)) months.push(k); }
    var grid = '<table class="tbl grid"><thead><tr><th>Họ và tên</th>' + months.map(function (k) { return '<th>T' + +k.slice(5) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      C.members(today()).map(function (d) { return '<tr><td>' + esc(d.hoTen) + '</td>' + months.map(function (k) { var ok = K.dp[k] && (K.dp[k].nop || {})[d.id]; var inM = C.present(d, lastDay(k)); return '<td class="' + (!inM ? '' : ok ? 'ok' : 'no') + '">' + (!inM ? '' : ok ? '✓' : '·') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    var chiY = C.list(K.chi).filter(function (c) { return String(c.ngay).slice(0, 4) === y; }).sort(function (a, b) { return a.ngay < b.ngay ? -1 : 1; });
    var chiTbl = '<table class="tbl"><thead><tr><th>Ngày</th><th>Nội dung chi</th><th>Số tiền</th><th>Chứng từ</th><th></th></tr></thead><tbody>' + chiY.map(function (c) {
      return '<tr><td>' + esc(vn(c.ngay)) + '</td><td>' + esc(c.noiDung) + '</td><td>' + money(c.soTien) + '</td><td class="small">' + esc(c.chungTu || '') + '</td><td><button class="sbtn" data-chi="' + esc(c.id) + '">Sửa</button></td></tr>';
    }).join('') + '</tbody></table>';
    var sd = soDu(today());
    $('main').innerHTML = A.box('Sổ đảng phí',
      '<div class="filters"><label>Tháng <input type="month" id="dpThang" value="' + ym + '"></label><span class="sp"></span><button class="sbtn" id="dpCaiDat">Cài đặt (tỷ lệ trích lại, số dư đầu)</button><button class="sbtn" id="dpImp">Đọc bảng thu từ Excel</button><button class="sbtn" id="dpXuat">Xuất Excel năm ' + y + '</button><input type="file" id="dpFile" accept=".xlsx,.xls" hidden></div>' +
      '<div class="kpis">' + C.kpi('Đã thu tháng ' + +ym.slice(5) + '/' + y, money(thu), (m.length - chua.length) + '/' + m.length + ' đồng chí') +
      C.kpi('Trích lại Chi bộ', tyLe == null || tyLe === '' ? '—' : money(Math.round(thu * tyLe / 100)), tyLe == null || tyLe === '' ? 'chưa cài tỷ lệ' : tyLe + '%') +
      C.kpi('Số dư phần trích lại (hôm nay)', sd == null ? '—' : money(sd), '', sd != null && sd < 0 ? 'warn' : '') + '</div>' +
      (chua.length && ym <= today().slice(0, 7) ? '<p class="hint warn">Chưa nộp tháng này (' + chua.length + '): ' + esc(names(chua)) + '</p>' : '') +
      '<div id="dpImpMsg"></div><table class="tbl" id="dpTbl"><thead><tr><th>TT</th><th>Họ và tên</th><th>Mức đóng/tháng</th><th>Đã nộp</th><th>Số tiền</th><th>Ngày nộp</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="grid2 dpfoot"><label class="fld"><span>Ngày nộp cấp trên</span><input type="date" id="dpNgayCT" value="' + esc((md.nopCapTren || {}).ngay || '') + '"></label><label class="fld"><span>Số tiền nộp cấp trên</span><input id="dpTienCT" class="money" value="' + esc((md.nopCapTren || {}).soTien == null ? '' : md.nopCapTren.soTien) + '"></label>' +
      '<label class="fld wide"><span>Ghi chú tháng</span><input id="dpGhiChu" value="' + esc(md.ghiChu || '') + '"></label></div>' +
      '<p class="err" id="dpErr"></p><div class="page-tools"><button id="dpAll">Đánh dấu tất cả đã nộp (theo mức đóng)</button><button class="hl" id="dpSave">Lưu tháng ' + +ym.slice(5) + '/' + y + '</button></div>') +
      A.box('Tình hình nộp năm ' + y, grid) +
      A.box('Chi phần trích lại năm ' + y, (chiY.length ? chiTbl : '<p class="empty">Chưa có khoản chi.</p>'), '<div class="page-tools"><button class="hl" id="chiAdd">+ Thêm khoản chi</button></div>');
    $('dpThang').addEventListener('change', function () { if (this.value) { K.thang = this.value; pageDangPhi(); } });
    $('dpAll').addEventListener('click', function () { $('dpTbl').querySelectorAll('tbody tr').forEach(function (tr) { var g = function (f) { return tr.querySelector('[data-f=' + f + ']'); }; g('ok').checked = true; if (!g('soTien').value) g('soTien').value = g('muc').value; if (!g('ngay').value) g('ngay').value = today(); }); });
    $('dpTbl').addEventListener('change', function (e) { var tr = e.target.closest('tr'); if (e.target.dataset.f === 'ok' && e.target.checked) { var g = function (f) { return tr.querySelector('[data-f=' + f + ']'); }; if (!g('soTien').value) g('soTien').value = g('muc').value; if (!g('ngay').value) g('ngay').value = today(); } });
    $('dpSave').addEventListener('click', function () {
      var nop = {}, muc = Object.assign({}, K.caidat.muc), btn = this;
      $('dpTbl').querySelectorAll('tbody tr').forEach(function (tr) {
        var g = function (f) { return tr.querySelector('[data-f=' + f + ']'); }, id = tr.dataset.id;
        if (g('muc').value.trim()) muc[id] = num(g('muc').value); else delete muc[id];
        if (g('ok').checked) nop[id] = { soTien: num(g('soTien').value), ngay: g('ngay').value || '' };
      });
      var doc = { thang: ym, nop: nop, nopCapTren: { ngay: $('dpNgayCT').value, soTien: $('dpTienCT').value.trim() === '' ? null : num($('dpTienCT').value) }, ghiChu: $('dpGhiChu').value.trim() };
      btn.disabled = true;
      Promise.all([put('dangphi', ym, doc), put('dangphi', 'caidat', Object.assign({}, K.caidat, { muc: muc }))]).then(function () {
        K.dp[ym] = Object.assign({ id: ym }, doc); K.caidat.muc = muc; A.status('Đã lưu đảng phí tháng ' + +ym.slice(5) + '/' + y + '.'); pageDangPhi();
      }, function (e) { $('dpErr').textContent = e.message; btn.disabled = false; });
    });
    $('dpCaiDat').addEventListener('click', caiDatDP);
    $('dpImp').addEventListener('click', function () { $('dpFile').click(); });
    $('dpFile').addEventListener('change', function () { var f = this.files[0]; this.value = ''; if (f) importDP(f); });
    $('dpXuat').addEventListener('click', function () { exportDP(y); });
    $('chiAdd').addEventListener('click', function () { editChi(null); });
  }
  function caiDatDP() {
    var dlg = A.dlg(), el = dlg.firstElementChild, c = K.caidat;
    el.innerHTML = '<h3>Cài đặt đảng phí</h3><p class="hint">Tỷ lệ phần đảng phí Chi bộ được trích giữ lại: điền theo văn bản hướng dẫn hiện hành của cấp trên.</p><div class="grid2">' +
      '<label class="fld"><span>Tỷ lệ trích lại Chi bộ (%)</span><input type="number" step="0.1" id="cdTyLe" value="' + esc(c.tyLe == null ? '' : c.tyLe) + '"></label>' +
      '<label class="fld"><span>Văn bản căn cứ</span><input id="cdCanCu" value="' + esc(c.canCu || '') + '"></label>' +
      '<label class="fld"><span>Số dư đầu (đồng)</span><input id="cdSoDu" class="money" value="' + esc(c.soDuDau || '') + '"></label>' +
      '<label class="fld"><span>Tính từ ngày</span><input type="date" id="cdNgay" value="' + esc(c.ngaySoDuDau || '') + '"></label></div>' +
      '<p class="err" id="cdErr"></p><div class="dlg-act"><button class="btn" id="cdX">Đóng</button><button class="btn primary" id="cdOk">Lưu</button></div>';
    $('cdX').addEventListener('click', function () { dlg.close(); });
    $('cdOk').addEventListener('click', function () {
      var t = $('cdTyLe').value.trim(), nd = Object.assign({}, c, { tyLe: t === '' ? null : +t, canCu: $('cdCanCu').value.trim(), soDuDau: num($('cdSoDu').value), ngaySoDuDau: $('cdNgay').value });
      if (nd.tyLe != null && (nd.tyLe < 0 || nd.tyLe > 100)) { $('cdErr').textContent = 'Tỷ lệ từ 0 đến 100.'; return; }
      put('dangphi', 'caidat', nd).then(function () { K.caidat = nd; dlg.close(); pageDangPhi(); }, function (e) { $('cdErr').textContent = e.message; });
    });
    dlg.showModal();
  }
  function editChi(c) {
    var isNew = !c; c = c || { ngay: today() };
    var dlg = A.dlg(), el = dlg.firstElementChild;
    el.innerHTML = '<h3>' + (isNew ? 'Thêm khoản chi' : 'Sửa khoản chi') + '</h3><div class="grid2">' +
      '<label class="fld"><span>Ngày</span><input type="date" id="ch_ngay" value="' + esc(c.ngay || '') + '"></label><label class="fld"><span>Số tiền (đồng)</span><input id="ch_soTien" class="money" value="' + esc(c.soTien || '') + '"></label>' +
      '<label class="fld wide"><span>Nội dung chi</span><input id="ch_noiDung" value="' + esc(c.noiDung || '') + '"></label><label class="fld wide"><span>Chứng từ (số phiếu, hóa đơn…)</span><input id="ch_chungTu" value="' + esc(c.chungTu || '') + '"></label></div>' +
      '<p class="err" id="chErr"></p><div class="dlg-act">' + (isNew ? '' : '<button class="btn" id="chDel">Xóa</button>') + '<button class="btn" id="chX">Đóng</button><button class="btn primary" id="chOk">Lưu</button></div>';
    $('chX').addEventListener('click', function () { dlg.close(); });
    if ($('chDel')) $('chDel').addEventListener('click', function () { if (!confirm('Xóa khoản chi này?')) return; A.db.collection('chitieu').doc(c.id).delete().then(function () { delete K.chi[c.id]; dlg.close(); pageDangPhi(); }); });
    $('chOk').addEventListener('click', function () {
      var nd = { ngay: $('ch_ngay').value, soTien: num($('ch_soTien').value), noiDung: $('ch_noiDung').value.trim(), chungTu: $('ch_chungTu').value.trim() };
      if (!nd.ngay || !nd.soTien || !nd.noiDung) { $('chErr').textContent = 'Nhập ngày, số tiền, nội dung.'; return; }
      var id = c.id || nd.ngay + '-' + Date.now().toString(36);
      put('chitieu', id, nd).then(function () { K.chi[id] = Object.assign({ id: id }, nd); dlg.close(); pageDangPhi(); }, function (e) { $('chErr').textContent = e.message; });
    });
    dlg.showModal();
  }
  /** Đọc bảng thu đảng phí (Excel): tìm cột họ tên và cột số tiền, khớp tên với sổ → điền vào bảng (chưa lưu). */
  function importDP(file) {
    A.xlsx().then(function (XL) { return file.arrayBuffer().then(function (buf) {
      var wb = XL.read(buf, { type: 'array' }), rows = XL.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      var hi = -1, nc = -1, mc = -1;
      for (var i = 0; i < Math.min(rows.length, 15) && hi < 0; i++) rows[i].forEach(function (c, j) { var f = fold(c); if (nc < 0 && /ho( va)? ten|ho ten/.test(f)) { hi = i; nc = j; } });
      if (hi < 0) throw new Error('Không thấy cột "Họ và tên" trong 15 dòng đầu.');
      rows[hi].forEach(function (c, j) { var f = fold(c); if (mc < 0 && j !== nc && /(so tien|dang phi|thanh tien|muc dong|tien)/.test(f)) mc = j; });
      if (mc < 0) for (var r = hi + 1; r < rows.length && mc < 0; r++) rows[r].forEach(function (c, j) { if (mc < 0 && j > nc && num(c) >= 1000) mc = j; });
      if (mc < 0) throw new Error('Không thấy cột số tiền.');
      var byName = {}; C.list(Q.dv).forEach(function (d) { byName[fold(d.hoTen).trim()] = d.id; });
      var hit = 0, miss = [];
      rows.slice(hi + 1).forEach(function (r) {
        var nm = String(r[nc] || '').trim(); if (!nm) return;
        var id = byName[fold(nm).replace(/\s+/g, ' ').trim()], tien = num(r[mc]);
        if (!id) { if (tien) miss.push(nm); return; }
        var tr = $('dpTbl').querySelector('tr[data-id="' + id + '"]'); if (!tr || !tien) return;
        tr.querySelector('[data-f=ok]').checked = true; tr.querySelector('[data-f=soTien]').value = tien; if (!tr.querySelector('[data-f=ngay]').value) tr.querySelector('[data-f=ngay]').value = today();
        tr.classList.add('draft'); hit++;
      });
      $('dpImpMsg').innerHTML = '<p class="hint warn">Phiếu nháp: đã điền ' + hit + ' dòng từ tệp "' + esc(file.name) + '" (tô vàng). Kiểm tra rồi bấm <b>Lưu tháng</b>.' + (miss.length ? ' Không khớp tên trong sổ: ' + esc(miss.join(', ')) + '.' : '') + '</p>';
    }); }).catch(function (e) { A.status('Không đọc được bảng thu: ' + e.message, true); });
  }
  function exportDP(y) {
    A.xlsx().then(function (XL) {
      var months = []; for (var i = 1; i <= 12; i++) months.push(y + '-' + pad(i));
      var ds = C.list(Q.dv).filter(function (d) { return months.some(function (k) { return C.present(d, lastDay(k)); }); }).sort(C.byName);
      var head = ['Họ và tên', 'Mức đóng'].concat(months.map(function (k) { return 'T' + +k.slice(5); })).concat(['Cộng']);
      var rows = ds.map(function (d) { var s = 0; return [d.hoTen, K.caidat.muc[d.id] || ''].concat(months.map(function (k) { var n = K.dp[k] && (K.dp[k].nop || {})[d.id]; if (n) s += num(n.soTien); return n ? num(n.soTien) : ''; })).concat([s]); });
      var tot = ['Cộng', ''].concat(months.map(function (k) { var t = 0; if (K.dp[k]) Object.keys(K.dp[k].nop || {}).forEach(function (x) { t += num(K.dp[k].nop[x].soTien); }); return t; }));
      tot.push(tot.slice(2).reduce(function (a, b) { return a + b; }, 0));
      var wb = XL.utils.book_new(), w1 = XL.utils.aoa_to_sheet([head].concat(rows).concat([tot]));
      w1['!cols'] = [{ wch: 26 }, { wch: 11 }].concat(months.map(function () { return { wch: 9 }; })).concat([{ wch: 11 }]);
      XL.utils.book_append_sheet(wb, w1, 'Thu ' + y);
      var chi = C.list(K.chi).filter(function (c) { return String(c.ngay).slice(0, 4) === y; }).sort(function (a, b) { return a.ngay < b.ngay ? -1 : 1; });
      var w2 = XL.utils.aoa_to_sheet([['Ngày', 'Nội dung', 'Số tiền', 'Chứng từ']].concat(chi.map(function (c) { return [vn(c.ngay), c.noiDung, num(c.soTien), c.chungTu || '']; })));
      w2['!cols'] = [{ wch: 12 }, { wch: 45 }, { wch: 12 }, { wch: 24 }];
      XL.utils.book_append_sheet(wb, w2, 'Chi ' + y);
      XL.writeFile(wb, 'So dang phi ' + y + '.xlsx');
    }).catch(function (e) { A.status(e.message, true); });
  }

  /* ================= Đi nước ngoài, nhân thân (chỉ Quản trị viên) ================= */
  function pageNuocNgoai() {
    core(); A.crumbs(['Đi nước ngoài, nhân thân']);
    if (role() !== 'admin') { $('main').innerHTML = '<p class="empty">Chỉ Quản trị viên.</p>'; return; }
    var y = K.namNN || today().slice(0, 4), nn = nuocNgoaiKy(y + '-01-01', y + '-12-31');
    var years = {}; years[today().slice(0, 4)] = 1; C.list(K.nn).forEach(function (t) { if (t.tuNgay) years[t.tuNgay.slice(0, 4)] = 1; });
    var trips = nn.ts.sort(function (a, b) { return a.tuNgay < b.tuNgay ? -1 : 1; });
    var tTbl = trips.length ? '<table class="tbl"><thead><tr><th>Đảng viên</th><th>Nước</th><th>Mục đích</th><th>Từ ngày</th><th>Đến ngày</th><th>Đã báo cáo Chi bộ</th><th></th></tr></thead><tbody>' + trips.map(function (t) {
      return '<tr><td>' + esc(Q.dv[t.dvId] ? Q.dv[t.dvId].hoTen : '?') + '</td><td>' + esc(t.nuoc) + '</td><td>' + esc(t.mucDich) + '</td><td>' + esc(vn(t.tuNgay)) + '</td><td>' + esc(vn(t.denNgay)) + '</td><td>' + (t.baoCao ? '✓' : '<span class="red">chưa</span>') + '</td><td><button class="sbtn" data-nn="' + esc(t.id) + '">Sửa</button></td></tr>';
    }).join('') + '</tbody></table>' : '<p class="empty">Chưa có chuyến đi nào trong năm ' + esc(y) + '.</p>';
    var m = C.members(today());
    var ntTbl = '<table class="tbl"><thead><tr><th>TT</th><th>Họ và tên</th><th>Số nhân thân ở nước ngoài</th><th>Nước</th><th>Cập nhật</th><th></th></tr></thead><tbody>' + m.map(function (d, i) {
      var x = K.nt[d.id] || {};
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(d.hoTen) + '</td><td>' + (x.soNguoi ? '<b>' + esc(x.soNguoi) + '</b>' : (x.capNhat ? '0' : '<span class="muted">chưa khai</span>')) + '</td><td>' + esc(x.nuoc || '') + '</td><td>' + esc(vn(x.capNhat)) + '</td><td><button class="sbtn" data-nt="' + esc(d.id) + '">Sửa</button></td></tr>';
    }).join('') + '</tbody></table>';
    var chuaKhai = m.filter(function (d) { return !(K.nt[d.id] && K.nt[d.id].capNhat); });
    $('main').innerHTML = A.box('Đi nước ngoài năm ' + y,
      '<div class="filters"><label>Năm <select id="nnF">' + Object.keys(years).sort().reverse().map(function (n) { return '<option' + (n === String(y) ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label><span class="sp"></span><button class="sbtn primary" id="nnAdd">+ Thêm chuyến đi</button></div>' +
      '<div class="kpis">' + C.kpi('Lượt đi', nn.ts.length, Object.keys(nn.by).map(function (k) { return nn.by[k] + ' ' + k.toLowerCase(); }).join(' · ')) + C.kpi('Số đồng chí đi', nn.nguoi, '') + C.kpi('Chưa báo cáo Chi bộ', nn.ts.filter(function (t) { return !t.baoCao; }).length, '', nn.ts.some(function (t) { return !t.baoCao; }) ? 'warn' : 'ok') + '</div>' + tTbl) +
      A.box('Nhân thân ở nước ngoài', '<div class="kpis">' + C.kpi('Có nhân thân ở nước ngoài', nn.nt.length + '/' + m.length, names(nn.nt)) + C.kpi('Chưa khai', chuaKhai.length, '', chuaKhai.length ? 'warn' : 'ok') + '</div>' + ntTbl) +
      '<p class="hint">Thông tin chi tiết lưu theo hồ sơ bảo vệ chính trị nội bộ trên Drive (mục 6); web chỉ giữ thông tin tối thiểu để thống kê, chỉ Quản trị viên xem.</p>';
    $('nnF').addEventListener('change', function () { K.namNN = this.value; pageNuocNgoai(); });
    $('nnAdd').addEventListener('click', function () { editNN(null); });
  }
  function dvOptions(sel) { return C.list(Q.dv).sort(C.byName).map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === sel ? ' selected' : '') + '>' + esc(d.hoTen) + (d.daChuyenDi ? ' (đã chuyển đi)' : '') + '</option>'; }).join(''); }
  function docOptions(sel) { return '<option value=""></option>' + A.docs().slice().sort(function (a, b) { return String(b.ngay || '').localeCompare(String(a.ngay || '')); }).slice(0, 300).map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === sel ? ' selected' : '') + '>' + esc(((d.kyHieu ? d.kyHieu + ' – ' : '') + (d.trichYeu || d.name)).slice(0, 100)) + '</option>'; }).join(''); }
  function editNN(t, pre) {
    var isNew = !t; t = t || pre || { mucDich: 'Công tác' };
    var dlg = A.dlg(), el = dlg.firstElementChild;
    el.innerHTML = '<h3>' + (isNew ? 'Thêm chuyến đi nước ngoài' : 'Sửa chuyến đi') + '</h3><div class="grid2">' +
      '<label class="fld"><span>Đảng viên</span><select id="nn_dvId"><option value=""></option>' + dvOptions(t.dvId) + '</select></label>' +
      '<label class="fld"><span>Nước</span><input id="nn_nuoc" value="' + esc(t.nuoc || '') + '"></label>' +
      '<label class="fld"><span>Mục đích</span><select id="nn_mucDich">' + MUCDICH.map(function (m) { return '<option' + (m === t.mucDich ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld chk inline"><input type="checkbox" id="nn_baoCao"' + (t.baoCao ? ' checked' : '') + '> Đã báo cáo Chi bộ</label>' +
      '<label class="fld"><span>Từ ngày</span><input type="date" id="nn_tuNgay" value="' + esc(t.tuNgay || '') + '"></label><label class="fld"><span>Đến ngày</span><input type="date" id="nn_denNgay" value="' + esc(t.denNgay || '') + '"></label>' +
      '<label class="fld wide"><span>Văn bản (quyết định cử đi, đơn…) trong kho</span><select id="nn_vbId">' + docOptions(t.vbId) + '</select></label></div>' +
      '<p class="err" id="nnErr"></p><div class="dlg-act">' + (isNew ? '' : '<button class="btn" id="nnDel">Xóa</button>') + '<button class="btn" id="nnX">Đóng</button><button class="btn primary" id="nnOk">Lưu</button></div>';
    $('nnX').addEventListener('click', function () { dlg.close(); });
    if ($('nnDel')) $('nnDel').addEventListener('click', function () { if (!confirm('Xóa chuyến đi này?')) return; A.db.collection('nuocngoai').doc(t.id).delete().then(function () { delete K.nn[t.id]; dlg.close(); A.route(); }); });
    $('nnOk').addEventListener('click', function () {
      var v = function (n) { return $('nn_' + n).value.trim(); };
      var nd = { dvId: v('dvId'), nuoc: v('nuoc'), mucDich: v('mucDich'), tuNgay: v('tuNgay'), denNgay: v('denNgay'), vbId: v('vbId'), baoCao: $('nn_baoCao').checked };
      if (!nd.dvId || !nd.nuoc || !nd.tuNgay) { $('nnErr').textContent = 'Chọn đảng viên, nhập nước và ngày đi.'; return; }
      if (nd.denNgay && nd.denNgay < nd.tuNgay) { $('nnErr').textContent = 'Ngày về trước ngày đi.'; return; }
      var id = t.id || nd.tuNgay + '-' + nd.dvId;
      put('nuocngoai', id, nd).then(function () { K.nn[id] = Object.assign({ id: id }, nd); dlg.close(); A.route(); }, function (e) { $('nnErr').textContent = e.message; });
    });
    dlg.showModal();
  }
  function editNT(id) {
    var x = K.nt[id] || {}, dlg = A.dlg(), el = dlg.firstElementChild;
    el.innerHTML = '<h3>Nhân thân ở nước ngoài — ' + esc(Q.dv[id].hoTen) + '</h3><div class="grid2">' +
      '<label class="fld"><span>Số nhân thân ở nước ngoài (0 nếu không có)</span><input type="number" min="0" id="nt_so" value="' + esc(x.soNguoi == null ? '' : x.soNguoi) + '"></label>' +
      '<label class="fld"><span>Nước</span><input id="nt_nuoc" value="' + esc(x.nuoc || '') + '"></label>' +
      '<label class="fld"><span>Ngày cập nhật (theo bản khai)</span><input type="date" id="nt_ngay" value="' + esc(x.capNhat || today()) + '"></label></div>' +
      '<p class="err" id="ntErr"></p><div class="dlg-act"><button class="btn" id="ntX">Đóng</button><button class="btn primary" id="ntOk">Lưu</button></div>';
    $('ntX').addEventListener('click', function () { dlg.close(); });
    $('ntOk').addEventListener('click', function () {
      var so = $('nt_so').value.trim(); if (so === '') { $('ntErr').textContent = 'Nhập số (0 nếu không có).'; return; }
      var nd = { soNguoi: +so, nuoc: $('nt_nuoc').value.trim(), capNhat: $('nt_ngay').value };
      put('nhanthan', id, nd).then(function () { K.nt[id] = nd; dlg.close(); A.route(); }, function (e) { $('ntErr').textContent = e.message; });
    });
    dlg.showModal();
  }

  /* ================= Sổ xác nhận thông tin ================= */
  function pageXacNhan() {
    core(); A.crumbs(['Xác nhận thông tin']);
    var all = C.list(K.xn).sort(function (a, b) { return String(b.ngayNhan).localeCompare(String(a.ngayNhan)); });
    var dang = all.filter(function (x) { return !x.ngayTra; });
    var tbl = all.length ? '<table class="tbl"><thead><tr><th>Ngày nhận</th><th>Người đề nghị</th><th>Nội dung xác nhận</th><th>Ngày trả</th><th>Văn bản</th><th></th></tr></thead><tbody>' + all.map(function (x) {
      var d = x.vbId && A.docs().filter(function (z) { return z.id === x.vbId; })[0];
      return '<tr' + (x.ngayTra ? '' : ' class="late"') + '><td>' + esc(vn(x.ngayNhan)) + '</td><td>' + esc(x.dvId && Q.dv[x.dvId] ? Q.dv[x.dvId].hoTen : x.nguoi || '') + '</td><td>' + esc(x.noiDung) + '</td><td>' + (x.ngayTra ? esc(vn(x.ngayTra)) : '<span class="st-chip mid">đang xử lý</span>') + '</td><td class="small">' + (d ? '<a href="#" data-doc="' + esc(d.id) + '">' + esc(d.kyHieu || d.name) + '</a>' : '') + '</td><td><button class="sbtn" data-xn="' + esc(x.id) + '">Sửa</button></td></tr>';
    }).join('') + '</tbody></table>' : '<p class="empty">Chưa có đề nghị xác nhận nào.</p>';
    $('main').innerHTML = A.box('Sổ theo dõi xác nhận thông tin', '<div class="filters"><span>Đang xử lý: <b>' + dang.length + '</b> · Tổng: ' + all.length + '</span><span class="sp"></span><button class="sbtn primary" id="xnAdd">+ Thêm đề nghị</button></div>' + tbl);
    $('xnAdd').addEventListener('click', function () { editXN(null); });
  }
  function editXN(x) {
    var isNew = !x; x = x || { ngayNhan: today() };
    var dlg = A.dlg(), el = dlg.firstElementChild;
    el.innerHTML = '<h3>' + (isNew ? 'Thêm đề nghị xác nhận' : 'Sửa đề nghị xác nhận') + '</h3><div class="grid2">' +
      '<label class="fld"><span>Đảng viên đề nghị</span><select id="xn_dvId"><option value="">— người/đơn vị khác —</option>' + dvOptions(x.dvId) + '</select></label>' +
      '<label class="fld"><span>(hoặc người/đơn vị đề nghị)</span><input id="xn_nguoi" value="' + esc(x.nguoi || '') + '"></label>' +
      '<label class="fld wide"><span>Nội dung xác nhận</span><input id="xn_noiDung" value="' + esc(x.noiDung || '') + '"></label>' +
      '<label class="fld"><span>Ngày nhận</span><input type="date" id="xn_ngayNhan" value="' + esc(x.ngayNhan || '') + '"></label><label class="fld"><span>Ngày trả (để trống nếu đang xử lý)</span><input type="date" id="xn_ngayTra" value="' + esc(x.ngayTra || '') + '"></label>' +
      '<label class="fld wide"><span>Văn bản trong kho</span><select id="xn_vbId">' + docOptions(x.vbId) + '</select></label><label class="fld wide"><span>Ghi chú</span><input id="xn_ghiChu" value="' + esc(x.ghiChu || '') + '"></label></div>' +
      '<p class="err" id="xnErr"></p><div class="dlg-act">' + (isNew ? '' : '<button class="btn" id="xnDel">Xóa</button>') + '<button class="btn" id="xnX">Đóng</button><button class="btn primary" id="xnOk">Lưu</button></div>';
    $('xnX').addEventListener('click', function () { dlg.close(); });
    if ($('xnDel')) $('xnDel').addEventListener('click', function () { if (!confirm('Xóa?')) return; A.db.collection('xacnhan').doc(x.id).delete().then(function () { delete K.xn[x.id]; dlg.close(); A.route(); }); });
    $('xnOk').addEventListener('click', function () {
      var v = function (n) { return $('xn_' + n).value.trim(); };
      var nd = { dvId: v('dvId'), nguoi: v('dvId') ? '' : v('nguoi'), noiDung: v('noiDung'), ngayNhan: v('ngayNhan'), ngayTra: v('ngayTra'), vbId: v('vbId'), ghiChu: v('ghiChu') };
      if (!nd.noiDung || !nd.ngayNhan || (!nd.dvId && !nd.nguoi)) { $('xnErr').textContent = 'Nhập người đề nghị, nội dung, ngày nhận.'; return; }
      var id = x.id || nd.ngayNhan + '-' + Date.now().toString(36);
      put('xacnhan', id, nd).then(function () { K.xn[id] = Object.assign({ id: id }, nd); dlg.close(); A.route(); }, function (e) { $('xnErr').textContent = e.message; });
    });
    dlg.showModal();
  }

  /* ================= Phiếu nháp: đọc số liệu từ văn bản ================= */
  /** Phân tích chữ của một văn bản, trả các đề xuất (chưa lưu). Thuần, chạy được không cần giao diện. */
  function analyzeText(doc, text, dvList) {
    text = String(text || '').normalize('NFC');
    var F = fold(text), out = { attend: null, ktgs: [], bienDong: [], trips: [], found: [] };
    var nameRe = dvList.map(function (d) { return [d, fold(d.hoTen).replace(/\s+/g, ' ').trim()]; });
    var Fs = F.replace(/\s+/g, ' ');
    var findIn = function (seg) { var s = fold(seg).replace(/\s+/g, ' '); return nameRe.filter(function (x) { return s.indexOf(x[1]) >= 0; }).map(function (x) { return x[0]; }); };
    out.found = findIn(text);
    var ngay = doc.ngay || A.today();
    // 1. Điểm danh (biên bản họp, hội nghị)
    var cm = text.match(/có mặt[^:\n]{0,30}:\s*(\d+)\s*\/\s*(\d+)/i);
    var vLine = (text.match(/vắng(?: mặt)?[^\n:]{0,30}:[^\n]*/i) || [''])[0];
    if (cm || vLine) {
      var vang = vLine ? findIn(vLine) : [], why = (vLine.match(/\(([^)]{3,160})\)/) || [])[1] || '';
      out.attend = { coMat: cm ? +cm[1] : null, tong: cm ? +cm[2] : null, vang: vang, lyDo: why };
    }
    // 2. Kiểm tra, giám sát (kế hoạch / báo cáo)
    var lo = fold(doc.loai || '');
    if (/kiem tra/.test(F) && /giam sat/.test(F) && /(ke hoach|bao cao|chuong trinh)/.test(lo + ' ' + fold(doc.trichYeu || ''))) {
      var gsAt = -1, re = /\n\s*(?:[ivx\d]+(?:\.\d+)*\.?\s*)?(?:giám sát|giam sat)\b[^\n]{0,40}\n/gi, mm;
      while ((mm = re.exec(text))) { if (mm.index > text.length * 0.15) { gsAt = mm.index; break; } }
      var nam = +(ngay.slice(0, 4)), tt = /bao cao/.test(lo) ? 'hoanthanh' : 'kehoach';
      var push = function (seg, base, loai) {
        nameRe.forEach(function (x) {
          var s = fold(seg), i = s.indexOf(x[1]); if (i < 0) return;
          var after = seg.slice(i, i + 700), th = after.match(/Tháng\s*(\d{1,2})\s*\/\s*(\d{4})/i), m = text.slice(Math.max(0, base + i - 12), base + i).match(/(\d{1,2})\/(\d{4})\s*$/);
          var thang = th ? th[2] + '-' + pad(+th[1]) : (m ? m[2] + '-' + pad(+m[1]) : '');
          var likely = /(^|\n)\s*\d{1,2}\.?\s*$/.test(seg.slice(Math.max(0, i - 8), i)); // tên đứng sau số thứ tự dòng → người được KT/GS
          out.ktgs.push({ dv: x[0], loai: loai, nam: thang ? +thang.slice(0, 4) : nam, thang: thang, trangThai: tt, likely: likely });
        });
      };
      if (gsAt > 0) { push(text.slice(0, gsAt), 0, 'kiemtra'); push(text.slice(gsAt), gsAt, 'giamsat'); }
    }
    // 3. Biến động (quyết định)
    var person = function () { var r = [], re2 = /đồng chí\s+([A-ZĐÀ-Ỹ][\wÀ-ỹ]+(?:\s+[A-ZĐÀ-Ỹ][\wÀ-ỹ]+){1,4})/g, x; while ((x = re2.exec(text))) if (r.indexOf(x[1]) < 0) r.push(x[1]); return r; };
    if (/quyet dinh/.test(lo) || /quyet dinh/.test(F.slice(0, 600))) {
      var who = out.found.length ? out.found : [];
      if (/ket nap (dang vien|vao dang)/.test(F)) person().forEach(function (n) { if (!nameRe.some(function (x) { return x[1] === fold(n); })) out.bienDong.push({ kind: 'ketnap', ten: n, ngay: ngay }); });
      if (/cong nhan dang vien chinh thuc/.test(F)) who.forEach(function (d) { out.bienDong.push({ kind: 'chinhthuc', dv: d, ngay: ngay }); });
      if (/chuyen sinh hoat dang/.test(F)) who.forEach(function (d) { if (!d.daChuyenDi) out.bienDong.push({ kind: 'chuyendi', dv: d, ngay: ngay }); });
    }
    // 4. Đi nước ngoài
    if (/nuoc ngoai|xuat canh|di cong tac tai|cu di cong tac/.test(F)) {
      var dt = text.match(/từ ngày\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*(?:đến|tới)\s*(?:ngày\s*)?(\d{1,2}\/\d{1,2}\/\d{4})/i);
      var nuoc = (text.match(/(?:tại|sang|đến)\s+(?:nước\s+)?([A-ZĐÀ-Ỹ][\wÀ-ỹ]+(?:\s+[A-ZĐÀ-Ỹ][\wÀ-ỹ]+){0,3})(?=[\s,.;(]|$)/) || [])[1] || '';
      var md = /du lich/.test(F) ? 'Du lịch' : /hoc tap|boi duong|dao tao/.test(F) ? 'Học tập, bồi dưỡng' : /tham than/.test(F) ? 'Thăm thân' : /cong tac/.test(F) ? 'Công tác' : 'Khác';
      out.found.forEach(function (d) { out.trips.push({ dv: d, nuoc: nuoc, mucDich: md, tuNgay: dt ? C.toISO(dt[1]) : '', denNgay: dt ? C.toISO(dt[2]) : '' }); });
    }
    return out;
  }
  function scanDoc(doc) {
    core();
    A.db.collection('noidung').doc(doc.id).get().then(function (s) {
      var text = s.exists ? s.data().text || '' : '';
      var dlg = A.dlg(), el = dlg.firstElementChild;
      if (!text) { el.innerHTML = '<h3>Đọc số liệu</h3><p class="hint">Văn bản chưa có nội dung chữ (chưa đọc hoặc là bản scan). Vào Quản trị → "Đọc nội dung", hoặc nhập tay.</p><div class="dlg-act"><button class="btn" id="scX">Đóng</button></div>'; $('scX').addEventListener('click', function () { dlg.close(); }); dlg.showModal(); return; }
      var r = analyzeText(doc, text, C.list(Q.dv));
      var h = '<h3>Phiếu nháp — ' + esc((doc.kyHieu ? doc.kyHieu + ' ' : '') + (doc.trichYeu || doc.name)) + '</h3><p class="hint">Web đọc văn bản và đề xuất dưới đây. Chỉ những mục đồng chí chọn và bấm lưu mới được ghi vào sổ.</p>';
      var any = false;
      if (r.attend) {
        any = true;
        h += '<div class="fs"><b>Điểm danh</b><p>' + (r.attend.coMat != null ? 'Có mặt ' + r.attend.coMat + '/' + r.attend.tong + '. ' : '') + 'Vắng: ' + (r.attend.vang.length ? esc(names(r.attend.vang)) : 'không nhận ra tên') + (r.attend.lyDo ? ' — lý do: ' + esc(r.attend.lyDo) : '') + '</p>' +
          (r.attend.coMat != null && r.attend.tong != null && r.attend.tong - r.attend.coMat !== r.attend.vang.length ? '<p class="hint warn">Số vắng theo con số (' + (r.attend.tong - r.attend.coMat) + ') khác số tên nhận ra (' + r.attend.vang.length + ').</p>' : '') +
          '<button class="sbtn primary" id="scHD">Tạo bản ghi hội nghị / sinh hoạt từ văn bản này…</button></div>';
      }
      if (r.ktgs.length) {
        any = true;
        h += '<div class="fs"><b>Kiểm tra, giám sát</b> <span class="hint">— tên có thể là người được kiểm tra/giám sát hoặc thành viên tổ; chọn đúng người được kiểm tra/giám sát.</span><div class="att" id="scKT">' + r.ktgs.map(function (k, i) {
          var exists = Q.kt[k.nam + '-' + k.loai + '-' + k.dv.id];
          return '<label class="att-row"><span><input type="checkbox" data-i="' + i + '"' + (exists ? ' disabled' : k.likely ? ' checked' : '') + '> ' + esc(C.LOAI[k.loai]) + ': <b>' + esc(k.dv.hoTen) + '</b></span><span class="small">' + esc(k.thang ? C.vnMonth(k.thang) : k.nam) + (exists ? ' · đã có' : '') + '</span></label>';
        }).join('') + '</div><button class="sbtn primary" id="scKTok">Lưu các đợt đã chọn</button></div>';
      }
      if (r.bienDong.length) {
        any = true;
        h += '<div class="fs"><b>Biến động đảng viên</b>' + r.bienDong.map(function (b, i) {
          var t = b.kind === 'ketnap' ? 'Kết nạp: ' + esc(b.ten) : b.kind === 'chinhthuc' ? 'Công nhận chính thức: ' + esc(b.dv.hoTen) : 'Chuyển sinh hoạt đi: ' + esc(b.dv.hoTen);
          return '<p>' + t + ' (ngày văn bản ' + esc(vn(b.ngay)) + ') <button class="sbtn" data-bd="' + i + '">Mở hồ sơ để xác nhận…</button></p>';
        }).join('') + '<p class="hint">Ngày trong quyết định có thể khác ngày hiệu lực (vd ngày tổ chức lễ kết nạp) — sửa lại khi xác nhận.</p></div>';
      }
      if (r.trips.length && role() === 'admin') {
        any = true;
        h += '<div class="fs"><b>Đi nước ngoài</b><div class="att" id="scNN">' + r.trips.map(function (t, i) {
          return '<label class="att-row"><span><input type="checkbox" data-i="' + i + '"' + (r.trips.length === 1 ? ' checked' : '') + '> <b>' + esc(t.dv.hoTen) + '</b></span><span class="small">' + esc([t.nuoc, t.mucDich, t.tuNgay && vn(t.tuNgay) + '–' + vn(t.denNgay)].filter(Boolean).join(' · ')) + '</span></label>';
        }).join('') + '</div><button class="sbtn primary" id="scNNok">Lưu chuyến đi đã chọn</button></div>';
      }
      if (!any) h += '<p class="empty">Không nhận ra số liệu cần ghi.' + (r.found.length ? ' Văn bản có nhắc tới: ' + esc(names(r.found)) + '.' : '') + '</p>';
      h += '<p class="err" id="scErr"></p><div class="dlg-act"><button class="btn" id="scX">Đóng</button></div>';
      el.innerHTML = h;
      $('scX').addEventListener('click', function () { dlg.close(); });
      if ($('scHD')) $('scHD').addEventListener('click', function () {
        var tg = {}, ly = {}; r.attend.vang.forEach(function (d) { tg[d.id] = 'vang'; if (r.attend.lyDo) ly[d.id] = r.attend.lyDo; });
        dlg.close(); C.editHD(null, { ten: doc.trichYeu || doc.name, ngay: doc.ngay || today(), loai: /chuyen de/.test(fold(doc.trichYeu)) ? 'Sinh hoạt chuyên đề' : 'Hội nghị', cap: 'Chi bộ', vbId: doc.id, tg: tg, lyDo: ly });
      });
      if ($('scKTok')) $('scKTok').addEventListener('click', function () {
        var sel = Array.prototype.filter.call($('scKT').querySelectorAll('input:checked'), function () { return true; }).map(function (i) { return r.ktgs[+i.dataset.i]; });
        if (!sel.length) { $('scErr').textContent = 'Chưa chọn đợt nào.'; return; }
        Promise.all(sel.map(function (k) { return C.saveKT({ id: k.nam + '-' + k.loai + '-' + k.dv.id, nam: k.nam, loai: k.loai, dvId: k.dv.id, thang: k.thang, trangThai: k.trangThai, nguon: 'Đọc từ ' + (doc.kyHieu || doc.name), vbKH: k.trangThai === 'kehoach' ? doc.id : '', vbKL: k.trangThai === 'hoanthanh' ? doc.id : '' }); }))
          .then(function () { dlg.close(); A.status('Đã lưu ' + sel.length + ' đợt kiểm tra, giám sát.'); }, function (e) { $('scErr').textContent = e.message; });
      });
      el.querySelectorAll('[data-bd]').forEach(function (b) { b.addEventListener('click', function () {
        var x = r.bienDong[+b.dataset.bd]; dlg.close();
        if (x.kind === 'ketnap') C.editDV(null, { hoTen: x.ten, ngayVao: x.ngay, ghiChu: 'Theo ' + (doc.kyHieu || doc.name) });
        else C.editDV(Object.assign({}, x.dv, x.kind === 'chinhthuc' ? { ngayCT: x.ngay } : { daChuyenDi: true, ngayChuyenDi: x.ngay }));
      }); });
      if ($('scNNok')) $('scNNok').addEventListener('click', function () {
        var sel = Array.prototype.map.call($('scNN').querySelectorAll('input:checked'), function (i) { return r.trips[+i.dataset.i]; });
        if (!sel.length) { $('scErr').textContent = 'Chưa chọn.'; return; }
        if (sel.some(function (t) { return !t.tuNgay || !t.nuoc; })) { dlg.close(); return editNN(null, { dvId: sel[0].dv.id, nuoc: sel[0].nuoc, mucDich: sel[0].mucDich, tuNgay: sel[0].tuNgay, denNgay: sel[0].denNgay, vbId: doc.id }); }
        Promise.all(sel.map(function (t) { var id = t.tuNgay + '-' + t.dv.id, nd = { dvId: t.dv.id, nuoc: t.nuoc, mucDich: t.mucDich, tuNgay: t.tuNgay, denNgay: t.denNgay, vbId: doc.id, baoCao: false }; return put('nuocngoai', id, nd).then(function () { K.nn[id] = Object.assign({ id: id }, nd); }); }))
          .then(function () { dlg.close(); A.status('Đã lưu ' + sel.length + ' chuyến đi.'); }, function (e) { $('scErr').textContent = e.message; });
      });
      dlg.showModal();
    }).catch(function (e) { A.status(e.message, true); });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-nn]'); if (t) { e.preventDefault(); editNN(K.nn[t.dataset.nn]); return; }
    t = e.target.closest('[data-nt]'); if (t) { e.preventDefault(); editNT(t.dataset.nt); return; }
    t = e.target.closest('[data-xn]'); if (t) { e.preventDefault(); editXN(K.xn[t.dataset.xn]); return; }
    t = e.target.closest('[data-chi]'); if (t) { e.preventDefault(); editChi(K.chi[t.dataset.chi]); }
  });

  QL.register('kekhai', pageKeKhai);
  QL.register('dangphi', pageDangPhi);
  QL.register('nuocngoai', pageNuocNgoai);
  QL.register('xacnhan', pageXacNhan);
  QL.scan = scanDoc;
  QL.dpWarn = function () { // số đồng chí chưa nộp đảng phí tháng trước
    core(); if (!Object.keys(K.dp).length) return 0; var d = new Date(); d.setDate(0); var ym = d.getFullYear() + '-' + pad(d.getMonth() + 1), md = K.dp[ym];
    return C.members(lastDay(ym)).filter(function (x) { return !(md && (md.nop || {})[x.id]); }).length;
  };
  QL._k = { K: K, analyzeText: analyzeText, bienDong: bienDong, ktgsKy: ktgsKy, dangPhiKy: dangPhiKy, nuocNgoaiKy: nuocNgoaiKy };
})();
