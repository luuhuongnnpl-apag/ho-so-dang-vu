/* PHÚC NGUYÊN · HỒ SƠ ĐẢNG VỤ — ứng dụng (Firebase + Google Drive).
   Quyền thật sự được Firestore Rules kiểm soát; giao diện chỉ ẩn/hiện cho gọn. */
(function () {
  'use strict';
  var C = window.PN_CONFIG, P = window.PNParse, X = window.PNExtract, D = window.PNDrive;
  var $ = function (id) { return document.getElementById(id); };
  var S = { user: null, role: null, acc: null, cats: [], docs: {}, texts: null, inbox: [], current: [] };
  var auth, db;

  /* ================= Tiện ích ================= */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function status(t, err) { var el = $('status'); el.textContent = t || ''; el.className = 'status' + (err ? ' e' : ''); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function vnDate(iso) { if (!iso) return ''; var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function fmtSize(b) { b = +b || 0; if (!b) return ''; return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function catOf(no) { for (var i = 0; i < C.CATEGORIES.length; i++) if (C.CATEGORIES[i].no === no) return C.CATEGORIES[i]; return null; }
  function catName(no) { var c = catOf(no); return c ? (c.no ? c.no + '. ' : '') + c.name : 'Mục ' + no; }
  function ext(name) { var m = String(name).match(/\.([a-z0-9]{2,5})$/i); return m ? m[1].toLowerCase() : ''; }
  function canWrite() { return S.role === 'admin' || !!(S.acc && S.acc.upload); }
  function isAdmin() { return S.role === 'admin'; }
  function fmtOf(d) {
    var m = d.mime || '', n = (d.name || '').toLowerCase();
    if (m === 'application/pdf' || /\.pdf$/.test(n)) return ['pdf', 'PDF'];
    if (/wordprocessing|msword|google-apps\.document/.test(m) || /\.docx?$/.test(n)) return ['word', 'DOC'];
    if (/spreadsheet|excel|google-apps\.spreadsheet/.test(m) || /\.xlsx?$/.test(n)) return ['excel', 'XLS'];
    if (/presentation|powerpoint/.test(m) || /\.pptx?$/.test(n)) return ['ppt', 'PPT'];
    if (/^image\//.test(m)) return ['image', 'ẢNH'];
    return ['khac', 'FILE'];
  }
  function docTitle(d) {
    var t = (d.loai ? d.loai + ' ' : '') + (d.trichYeu || '');
    if (d.loai && P.fold(d.trichYeu || '').indexOf(P.fold(d.loai)) === 0) t = d.trichYeu;
    return t.trim() || d.name;
  }
  function docMeta(d) { return [d.kyHieu, d.coQuan, d.name, (d.folderPath || []).join(' '), d.ghiChu, d.tk && d.tk.viec].filter(Boolean).join(' · '); }
  function ts() { return firebase.firestore.FieldValue.serverTimestamp(); }

  /* ================= Khởi động ================= */
  if (!C.FIREBASE || !C.FIREBASE.apiKey) { $('setupCard').hidden = false; return; }
  firebase.initializeApp(C.FIREBASE);
  auth = firebase.auth(); db = firebase.firestore();
  db.settings({ ignoreUndefinedProperties: true, merge: true });
  function canManage() { return S.role === 'admin' || S.role === 'chiuy'; }
  if (window.PNQL) window.PNQL.init({
    db: db, esc: esc, today: today, vnDate: vnDate, fold: P.fold, ts: ts, email: function () { return S.user.email; },
    crumbs: function (l) { crumbs(l); renderNav(); }, box: box, status: status, route: function () { route(); },
    docs: function () { return allDocs(); }, xlsx: function () { return X.loadXlsx(); },
    dlg: function () { var d = $('dlgDoc'); $('dlgDocIn').innerHTML = ''; return d; }
  });

  function provider(withDrive) {
    var p = new firebase.auth.GoogleAuthProvider();
    if (withDrive) p.addScope('https://www.googleapis.com/auth/drive');
    p.setCustomParameters(withDrive && S.user ? { login_hint: S.user.email } : { prompt: 'select_account' });
    return p;
  }
  $('btnLogin').addEventListener('click', function () {
    $('loginErr').textContent = '';
    auth.signInWithPopup(provider(false)).catch(function (e) { $('loginErr').textContent = 'Không đăng nhập được: ' + e.message; });
  });
  $('btnLogout').addEventListener('click', function () { try { sessionStorage.removeItem('pn_drive'); } catch (e) {} D.token = null; auth.signOut(); });

  /* ---- Kết nối Drive (token 1 giờ) ---- */
  function restoreDrive() {
    try { var o = JSON.parse(sessionStorage.getItem('pn_drive') || 'null'); if (o && o.exp > Date.now() && o.uid === S.user.uid) D.token = o.t; } catch (e) {}
    driveBtn();
  }
  function driveBtn() { $('btnDrive').hidden = !canWrite(); $('btnDrive').textContent = D.token ? 'Drive: đã kết nối' : 'Kết nối Drive'; }
  D.onExpired = function () { try { sessionStorage.removeItem('pn_drive'); } catch (e) {} driveBtn(); };
  function connectDrive() {
    return auth.currentUser.reauthenticateWithPopup(provider(true)).then(function (r) {
      if (r.user.email.toLowerCase() !== S.user.email.toLowerCase()) throw new Error('Phải chọn đúng tài khoản ' + S.user.email);
      D.token = r.credential && r.credential.accessToken;
      if (!D.token) throw new Error('Google không cấp quyền Drive.');
      try { sessionStorage.setItem('pn_drive', JSON.stringify({ t: D.token, exp: Date.now() + 55 * 60e3, uid: S.user.uid })); } catch (e) {}
      driveBtn(); return D.token;
    });
  }
  /** Gọi ngay trong sự kiện bấm để trình duyệt không chặn cửa sổ đăng nhập. */
  function needDrive() { return D.token ? Promise.resolve(D.token) : connectDrive(); }
  $('btnDrive').addEventListener('click', function () { connectDrive().then(function () { status('Đã kết nối Google Drive (hiệu lực khoảng 1 giờ).'); }, function (e) { status(e.message, true); }); });

  auth.onAuthStateChanged(function (u) {
    S.user = u; S.docs = {}; S.texts = null; S.inbox = [];
    $('appView').hidden = true; $('loginCard').hidden = !!u;
    $('btnLogout').hidden = !u; $('btnDrive').hidden = true; $('whoami').textContent = '';
    if (!u) { $('catNav').innerHTML = '<p class="muted" style="margin:6px 8px">Đăng nhập để xem danh mục.</p>'; return; }
    var email = u.email.toLowerCase();
    var getRole = C.OWNER_EMAILS.indexOf(email) >= 0
      ? Promise.resolve({ role: 'admin', name: u.displayName || email, upload: true })
      : db.collection('allow').doc(email).get().then(function (s) { return s.exists ? s.data() : null; });
    getRole.then(function (a) {
      if (!a) {
        $('loginCard').hidden = false;
        $('loginErr').textContent = 'Tài khoản ' + email + ' chưa được cấp quyền. Đề nghị đồng chí báo đồng chí phụ trách hồ sơ đảng vụ.';
        return;
      }
      S.acc = a; S.role = a.role;
      S.cats = C.CATEGORIES.filter(function (c) {
        return c.tiers.indexOf(S.role) >= 0 || (S.role === 'dangvien' && (a.extra || []).indexOf(c.no) >= 0);
      });
      $('whoami').textContent = (a.name || u.displayName || email) + ' · ' + (C.ROLE_LABEL[S.role] || S.role);
      $('appView').hidden = false; restoreDrive();
      return loadDocs().then(route);
    }).catch(function (e) { $('loginCard').hidden = false; $('loginErr').textContent = 'Lỗi tải quyền: ' + e.message; });
  });

  /* ================= Dữ liệu ================= */
  function loadDocs() {
    status('Đang tải danh mục văn bản…');
    S.docs = {};
    return Promise.all(S.cats.map(function (c) {
      return db.collection('docs').where('cat', '==', c.no).get().then(function (qs) {
        qs.forEach(function (s) { var d = s.data(); d.id = s.id; S.docs[s.id] = d; });
      });
    })).then(function () { return (canManage() || S.role === 'dangphi') && window.PNQL ? window.PNQL.load(S.role) : null; })
      .then(function () { status(''); renderNav(); renderStats(); });
  }
  function allDocs() { return Object.keys(S.docs).map(function (k) { return S.docs[k]; }); }
  function loadTexts() {
    if (S.texts) return Promise.resolve(S.texts);
    status('Đang tải nội dung để tìm toàn văn (chỉ lần đầu)…');
    var t = {};
    return Promise.all(S.cats.map(function (c) {
      return db.collection('noidung').where('cat', '==', c.no).get().then(function (qs) { qs.forEach(function (s) { t[s.id] = s.data().text || ''; }); });
    })).then(function () { S.texts = t; status(''); return t; });
  }
  function sortDocs(arr) {
    return arr.sort(function (a, b) {
      var x = a.ngay || a.ngayDen || (a.modified || '').slice(0, 10), y = b.ngay || b.ngayDen || (b.modified || '').slice(0, 10);
      return x < y ? 1 : x > y ? -1 : String(a.name).localeCompare(b.name, 'vi');
    });
  }
  function saveDoc(d, text) {
    var id = d.id, data = Object.assign({}, d); delete data.id;
    data.updatedAt = ts(); data.updatedBy = S.user.email;
    var ops = [db.collection('docs').doc(id).set(data, { merge: true })];
    if (text != null) ops.push(db.collection('noidung').doc(id).set({ cat: d.cat, text: String(text).slice(0, C.TEXT_LIMIT) }));
    return Promise.all(ops).then(function () {
      S.docs[id] = Object.assign(S.docs[id] || {}, d);
      if (text != null && S.texts) S.texts[id] = String(text).slice(0, C.TEXT_LIMIT);
    });
  }
  function nextSoDen(year) {
    var ref = db.collection('meta').doc('soden_' + year);
    return db.runTransaction(function (tx) {
      return tx.get(ref).then(function (s) { var n = (s.exists ? s.data().n : 0) + 1; tx.set(ref, { n: n }); return n; });
    });
  }

  /* ================= Điều hướng ================= */
  function route() {
    var h = decodeURIComponent(location.hash.slice(1)), m;
    closeViewer();
    if ((m = h.match(/^muc=(\d+)$/))) return pageCat(+m[1]);
    if ((m = h.match(/^tim=(.*)$/))) return pageSearch(m[1]);
    if (h === 'nhan') return pageInbox();
    if (h === 'viec') return pageTasks();
    if (h === 'quantri') return pageAdmin();
    if (S.role === 'dangphi') return window.PNQL.page('dangphi');
    if (/^(thongke|dangvien|ktgs|hoatdong|kekhai|dangphi|xacnhan)$/.test(h)) return canManage() ? window.PNQL.page(h) : pageHome();
    if (h === 'nuocngoai') return isAdmin() ? window.PNQL.page(h) : pageHome();
    pageHome();
  }
  window.addEventListener('hashchange', function () { if (S.role) route(); });
  function go(h) { if (location.hash.slice(1) === h) route(); else location.hash = h; }

  function renderNav() {
    var h = decodeURIComponent(location.hash.slice(1));
    if (S.role === 'dangphi') { $('catNav').innerHTML = '<button class="cat on" data-go="dangphi"><span class="nm"><b>Sổ đảng phí</b></span></button>'; return; }
    var html = '<button class="cat home' + (!h ? ' on' : '') + '" data-go="">Trang chủ</button>';
    if (canWrite()) html += '<button class="cat' + (h === 'nhan' ? ' on' : '') + '" data-go="nhan"><span class="dot" style="background:var(--forest)"></span><span class="nm"><b>Nhận văn bản mới</b></span></button>';
    var open = allDocs().filter(function (d) { return d.tk && d.tk.can && !d.tk.xong; }).length;
    html += '<button class="cat' + (h === 'viec' ? ' on' : '') + '" data-go="viec"><span class="dot" style="background:var(--gold)"></span><span class="nm">Việc cần triển khai</span>' + (open ? '<span class="n">' + open + '</span>' : '') + '</button>';
    if (canManage()) {
      var nw = window.PNQL.openWarnings();
      var dpw = window.PNQL.dpWarn ? window.PNQL.dpWarn() : 0;
      var it = function (k, t, n) { return '<button class="cat' + (h === k ? ' on' : '') + '" data-go="' + k + '"><span class="dot" style="background:#b91c1c"></span><span class="nm">' + t + '</span>' + (n ? '<span class="n red">' + n + '</span>' : '') + '</button>'; };
      html += it('kekhai', '<b>Số liệu kê khai theo kỳ</b>') + it('dangphi', 'Sổ đảng phí', dpw) + (isAdmin() ? it('nuocngoai', 'Đi nước ngoài, nhân thân') : '') + it('xacnhan', 'Xác nhận thông tin');
      html += '<button class="cat' + (h === 'thongke' ? ' on' : '') + '" data-go="thongke"><span class="dot" style="background:#b91c1c"></span><span class="nm"><b>Thống kê đảng viên</b></span>' + (nw ? '<span class="n red">' + nw + '</span>' : '') + '</button>' +
        '<button class="cat' + (h === 'dangvien' ? ' on' : '') + '" data-go="dangvien"><span class="dot" style="background:#b91c1c"></span><span class="nm">Sổ đảng viên</span></button>' +
        '<button class="cat' + (h === 'ktgs' ? ' on' : '') + '" data-go="ktgs"><span class="dot" style="background:#b91c1c"></span><span class="nm">Kiểm tra, giám sát</span></button>'+
        '<button class="cat' + (h === 'hoatdong' ? ' on' : '') + '" data-go="hoatdong"><span class="dot" style="background:#b91c1c"></span><span class="nm">Hội nghị, tập huấn</span></button>';
    }
    if (isAdmin()) html += '<button class="cat' + (h === 'quantri' ? ' on' : '') + '" data-go="quantri"><span class="dot" style="background:#64748b"></span><span class="nm">Quản trị</span></button>';
    var counts = {};
    allDocs().forEach(function (d) { counts[d.cat] = (counts[d.cat] || 0) + 1; });
    S.cats.forEach(function (c) {
      html += '<button class="cat' + (h === 'muc=' + c.no ? ' on' : '') + '" data-go="muc=' + c.no + '"><span class="dot" style="background:var(--navy-l)"></span><span class="nm">' + esc(catName(c.no)) + '</span><span class="n">' + (counts[c.no] || 0) + '</span></button>';
    });
    $('catNav').innerHTML = html;
  }
  function renderStats() {
    var all = allDocs(), den = all.filter(function (d) { return d.huong === 'den'; }).length;
    var open = all.filter(function (d) { return d.tk && d.tk.can && !d.tk.xong; }).length;
    $('stats').innerHTML = '<dt>Chi bộ</dt><dd>Khoa Luật</dd><dt>Nhiệm kỳ</dt><dd>2025 – 2027</dd>' +
      '<dt>Quyền</dt><dd>' + esc(C.ROLE_LABEL[S.role] || '') + '</dd><dt>Văn bản được xem</dt><dd>' + all.length + '</dd>' +
      '<dt>Văn bản đến</dt><dd>' + den + '</dd><dt>Việc đang mở</dt><dd>' + open + '</dd>';
  }
  function crumbs(list) {
    $('crumbs').innerHTML = '<a data-go="">Trang chủ</a>' + (list || []).map(function (t) { return '<span class="sep">›</span><b>' + esc(t) + '</b>'; }).join('');
  }
  function box(title, inner, tools) { return '<section class="box"><h3 class="box-title">' + esc(title) + '</h3>' + (tools || '') + inner + '</section>'; }

  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); return; }
    var f = e.target.closest('[data-doc]'); if (f) { e.preventDefault(); openDoc(S.docs[f.dataset.doc]); return; }
    var v = e.target.closest('[data-view]'); if (v) { e.preventDefault(); preview(S.docs[v.dataset.view]); }
  });
  $('searchForm').addEventListener('submit', function (e) { e.preventDefault(); var q = $('searchInput').value.trim(); if (q) go('tim=' + q); });

  /* ================= Danh sách văn bản ================= */
  function taskChip(d) {
    if (!d.tk || !d.tk.can) return '';
    if (d.tk.xong) return '<span class="st-chip on">Đã triển khai</span>';
    var late = d.tk.han && d.tk.han < today();
    return '<span class="st-chip ' + (late ? 'off' : 'mid') + '">' + (late ? 'Quá hạn ' : 'Hạn ') + esc(vnDate(d.tk.han) || 'chưa đặt') + '</span>';
  }
  function rowsHtml(docs, opt) {
    opt = opt || {};
    if (!docs.length) return '<p class="empty">' + (opt.empty || 'Chưa có văn bản.') + '</p>';
    return '<div class="docs-list">' + docs.map(function (d) {
      var ft = fmtOf(d);
      var meta = [d.kyHieu, d.ngay && 'Ngày ' + vnDate(d.ngay), d.coQuan, d.huong === 'den' && d.soDen ? 'Số đến ' + d.soDen : '', fmtSize(d.size)]
        .filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
      return '<div class="doc-row"><span class="doc-cover" data-view="' + esc(d.id) + '"><span class="book"><span class="spine" style="background:var(--navy)"></span><span class="badge-ft ' + ft[0] + '">' + ft[1] + '</span><img class="bl" src="./logo.png" alt=""><span class="bc">Chi bộ Khoa Luật</span></span></span>' +
        '<div><h4 data-doc="' + esc(d.id) + '">' + esc(docTitle(d)) + '</h4><div class="doc-meta">' + meta + ' ' + taskChip(d) + '</div>' +
        (opt.where ? '<div class="doc-path muted">' + esc(catName(d.cat) + ((d.folderPath || []).length ? ' › ' + d.folderPath.join(' › ') : '')) + '</div>' : '') +
        (opt.snip && opt.snip[d.id] ? '<div class="doc-note">' + esc(opt.snip[d.id]) + '</div>' : '') +
        '</div><div class="acts"><button class="btn-detail" data-view="' + esc(d.id) + '">Xem</button><button class="btn-detail ghostb" data-doc="' + esc(d.id) + '">Thông tin</button></div></div>';
    }).join('') + '</div>';
  }
  function filterBar(docs, id) {
    var years = {}, loai = {};
    docs.forEach(function (d) { var y = (d.ngay || d.modified || '').slice(0, 4); if (y) years[y] = 1; if (d.loai) loai[d.loai] = 1; });
    var opt = function (o) { return Object.keys(o).sort().map(function (k) { return '<option>' + esc(k) + '</option>'; }).join(''); };
    return '<div class="filters" id="' + id + '"><label>Loại <select data-f="loai"><option value="">Tất cả</option>' + opt(loai) + '</select></label>' +
      '<label>Năm <select data-f="nam"><option value="">Tất cả</option>' + Object.keys(years).sort().reverse().map(function (k) { return '<option>' + k + '</option>'; }).join('') + '</select></label>' +
      '<label>Hướng <select data-f="huong"><option value="">Tất cả</option><option value="den">Văn bản đến</option><option value="di">Văn bản đi</option><option value="noibo">Nội bộ</option></select></label>' +
      '<label>Triển khai <select data-f="tk"><option value="">Tất cả</option><option value="mo">Chưa xong</option><option value="xong">Đã xong</option></select></label><span class="sp"></span></div>';
  }
  function applyFilter(docs, bar) {
    var f = {}; bar.querySelectorAll('select').forEach(function (s) { f[s.dataset.f] = s.value; });
    return docs.filter(function (d) {
      if (f.loai && d.loai !== f.loai) return false;
      if (f.nam && (d.ngay || d.modified || '').slice(0, 4) !== f.nam) return false;
      if (f.huong && d.huong !== f.huong) return false;
      if (f.tk === 'mo' && !(d.tk && d.tk.can && !d.tk.xong)) return false;
      if (f.tk === 'xong' && !(d.tk && d.tk.xong)) return false;
      return true;
    });
  }
  function withFilter(holderId, docs, render) {
    var bar = $(holderId + 'F'), out = $(holderId);
    var draw = function () { out.innerHTML = render(applyFilter(docs, bar)); };
    bar.addEventListener('change', draw); draw();
  }

  /* ================= Các trang ================= */
  function pageHome() {
    crumbs([]); renderNav();
    var all = allDocs(), counts = {};
    all.forEach(function (d) { counts[d.cat] = (counts[d.cat] || 0) + 1; });
    var cards = '<div class="cards">' + S.cats.map(function (c) {
      return '<div class="card-wrap"><button class="card" data-go="muc=' + c.no + '"><span class="cv catcv"><b>' + (c.no ? 'MỤC ' + c.no : 'CHUNG') + '</b></span><span class="nm">' + esc(c.name) + '</span><span class="ct">' + (counts[c.no] || 0) + ' văn bản</span></button></div>';
    }).join('') + '</div>';
    var open = all.filter(function (d) { return d.tk && d.tk.can && !d.tk.xong; }).sort(function (a, b) { return (a.tk.han || '9') < (b.tk.han || '9') ? -1 : 1; }).slice(0, 6);
    var recent = all.slice().sort(function (a, b) { return (b.createdISO || b.modified || '') < (a.createdISO || a.modified || '') ? -1 : 1; }).slice(0, 8);
    var h = '';
    if (!all.length) h += box('Bắt đầu', '<p class="hint">' + (isAdmin() ? 'Chưa có dữ liệu. Vào <a href="#quantri">Quản trị</a> → "Đồng bộ từ Drive" để nạp các văn bản đang có, sau đó dùng "Nhận văn bản mới" cho văn bản về sau.' : 'Chưa có văn bản nào trong các mục đồng chí được xem.') + '</p>');
    if (canManage()) { var nw = window.PNQL.openWarnings(); h += box('Quản lý đảng viên', '<div class="page-tools"><button class="hl" data-go="thongke">Thống kê đảng viên</button><button data-go="dangvien">Sổ đảng viên</button><button data-go="ktgs">Kiểm tra, giám sát</button><button data-go="hoatdong">Hội nghị, tập huấn</button><button data-go="kekhai">Số liệu kê khai</button><button data-go="dangphi">Sổ đảng phí</button></div>' + (nw ? '<p class="hint warn">Có ' + nw + ' cảnh báo về thời hạn (dự bị đến hạn chuyển chính thức, đợt kiểm tra/giám sát quá tháng).</p>' : '')); }
    if (open.length) h += box('Việc cần triển khai sắp đến hạn', rowsHtml(open), '<div class="page-tools"><button data-go="viec">Xem tất cả</button></div>');
    h += box('Các mục hồ sơ', cards);
    if (recent.length) h += box('Văn bản mới cập nhật', rowsHtml(recent, { where: true }));
    $('main').innerHTML = h;
  }

  function pageCat(no) {
    var c = catOf(no);
    if (!c || S.cats.indexOf(c) < 0) { $('main').innerHTML = '<p class="empty">Đồng chí không có quyền xem mục này.</p>'; return; }
    crumbs([catName(no)]); renderNav();
    var docs = sortDocs(allDocs().filter(function (d) { return d.cat === no; }));
    var tools = '<div class="page-tools">' + (canWrite() ? '<button class="hl" data-go="nhan">+ Nhận văn bản vào mục này</button>' : '') +
      '<a class="pbtn" href="https://drive.google.com/drive/folders/' + c.id + '" target="_blank" rel="noopener">Mở thư mục trên Drive</a>' +
      (no === 3 || no === 4 ? '<button id="btnSo">Xuất ' + (no === 3 ? 'Sổ công văn đến' : 'Sổ công văn đi') + ' (Excel)</button>' : '') + '</div>';
    $('main').innerHTML = box(catName(no), filterBar(docs, 'catListF') + '<div id="catList"></div>', tools);
    withFilter('catList', docs, function (list) {
      // nhóm theo thư mục con
      var groups = {}, order = [];
      list.forEach(function (d) { var k = (d.folderPath || []).join(' › ') || ''; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(d); });
      if (!list.length) return '<p class="empty">Chưa có văn bản phù hợp.</p>';
      order.sort(function (a, b) { return b.localeCompare(a, 'vi', { numeric: true }); });
      return '<p class="count-line"><b>' + list.length + '</b> văn bản</p>' + order.map(function (k) {
        return (k ? '<div class="grp-head"><span class="grp-title">' + esc(k) + '</span></div>' : '') + rowsHtml(groups[k]);
      }).join('');
    });
    var b = $('btnSo'); if (b) b.addEventListener('click', function () { exportSo(no, docs); });
  }

  function pageSearch(q) {
    crumbs(['Tìm “' + q + '”']); renderNav(); $('searchInput').value = q;
    var Q = P.makeQuery(q);
    var holder = '<label class="fld chk inline"><input type="checkbox" id="chkFull"' + (S.fullText !== false ? ' checked' : '') + '> Tìm cả trong nội dung văn bản</label>';
    $('main').innerHTML = box('Kết quả tìm kiếm', holder + filterBar(allDocs(), 'resF') + '<div id="res"></div>');
    function run() {
      S.fullText = $('chkFull').checked;
      var p = S.fullText ? loadTexts() : Promise.resolve(null);
      p.then(function (texts) {
        var snip = {}, scored = allDocs().map(function (d) {
          var body = texts ? texts[d.id] : '';
          var s = P.score(Q, docTitle(d), docMeta(d), body);
          if (s && body) snip[d.id] = P.snippet(Q, body);
          return [s, d];
        }).filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; });
        var bar = $('resF'), out = $('res');
        var draw = function () { var l = applyFilter(scored, bar); out.innerHTML = '<p class="count-line">Tìm thấy <b>' + l.length + '</b> văn bản</p>' + rowsHtml(l, { where: true, snip: snip, empty: 'Không tìm thấy. Thử bỏ bớt từ, hoặc gõ số ký hiệu (vd 45-KH).' }); };
        bar.onchange = draw; draw();
      }).catch(function (e) { status(e.message, true); });
    }
    $('chkFull').addEventListener('change', run); run();
  }

  function pageTasks() {
    crumbs(['Việc cần triển khai']); renderNav();
    var all = allDocs().filter(function (d) { return d.tk && d.tk.can; });
    var open = all.filter(function (d) { return !d.tk.xong; }).sort(function (a, b) { return (a.tk.han || '9') < (b.tk.han || '9') ? -1 : 1; });
    var done = all.filter(function (d) { return d.tk.xong; });
    var rows = function (l) {
      if (!l.length) return '<p class="empty">Không có.</p>';
      return '<table class="tbl"><thead><tr><th>Hạn</th><th>Việc phải làm</th><th>Theo văn bản</th><th>Phụ trách</th><th></th></tr></thead><tbody>' + l.map(function (d) {
        var late = !d.tk.xong && d.tk.han && d.tk.han < today();
        return '<tr' + (late ? ' class="late"' : '') + '><td>' + esc(vnDate(d.tk.han) || '—') + '</td><td>' + esc(d.tk.viec || '(chưa ghi)') + '</td><td><a href="#" data-doc="' + esc(d.id) + '">' + esc(d.kyHieu || docTitle(d)) + '</a></td><td>' + esc(d.tk.nguoi || '') + '</td><td>' +
          (canWrite() ? '<button class="sbtn" data-done="' + esc(d.id) + '">' + (d.tk.xong ? 'Mở lại' : 'Đã xong') + '</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>';
    };
    $('main').innerHTML = box('Đang triển khai (' + open.length + ')', rows(open)) + box('Đã xong (' + done.length + ')', rows(done));
    $('main').querySelectorAll('[data-done]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = S.docs[b.dataset.done], tk = Object.assign({}, d.tk, { xong: !d.tk.xong, ngayXong: d.tk.xong ? '' : today() });
        b.disabled = true;
        saveDoc({ id: d.id, cat: d.cat, tk: tk }).then(function () { renderStats(); pageTasks(); }, function (e) { status(e.message, true); b.disabled = false; });
      });
    });
  }

  /* ================= Xem & sửa thông tin văn bản ================= */
  function preview(d) {
    if (!d) return;
    $('viewerName').textContent = d.name;
    $('viewerTab').href = d.link || ('https://drive.google.com/file/d/' + d.id + '/view');
    $('viewerFrame').src = 'https://drive.google.com/file/d/' + encodeURIComponent(d.id) + '/preview';
    $('viewer').hidden = false;
  }
  function closeViewer() { $('viewer').hidden = true; $('viewerFrame').src = 'about:blank'; }
  $('viewerClose').addEventListener('click', closeViewer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('viewer').hidden) closeViewer(); });

  function loaiOptions() { return '<datalist id="dlLoai">' + P.LOAI_LIST.map(function (l) { return '<option value="' + esc(l) + '">'; }).join('') + '</datalist>'; }
  /** Khối trường thông tin dùng chung cho "Nhận văn bản" và "Sửa thông tin". */
  function fieldsHtml(info, pre, opt) {
    opt = opt || {};
    var catSel = S.cats.map(function (c) { return '<option value="' + c.no + '"' + (c.no === info.cat ? ' selected' : '') + '>' + esc(catName(c.no)) + '</option>'; }).join('');
    var chuDe = S.cats.filter(function (c) { return c.no !== 0; }).map(function (c) {
      return '<label class="chip"><input type="checkbox" data-cd="' + c.no + '"' + ((info.chuDe || []).indexOf(c.no) >= 0 ? ' checked' : '') + '> ' + c.no + '. ' + esc(c.name) + '</label>';
    }).join('');
    var tk = info.tk || {};
    var r = function (n) { return 'id="' + pre + n + '"'; };
    return '<div class="grid2">' +
      '<label class="fld"><span>Hướng văn bản</span><select ' + r('huong') + '><option value="den"' + (info.huong === 'den' ? ' selected' : '') + '>Văn bản đến</option><option value="di"' + (info.huong === 'di' ? ' selected' : '') + '>Văn bản đi (Chi bộ ban hành)</option><option value="noibo"' + (info.huong === 'noibo' ? ' selected' : '') + '>Hồ sơ nội bộ</option></select></label>' +
      (opt.noCat ? '' : '<label class="fld"><span>Lưu vào mục</span><select ' + r('cat') + '>' + catSel + '</select></label>') +
      (opt.noCat ? '' : '<label class="fld"><span>Thư mục con (để trống = ngay trong mục)</span><input ' + r('sub') + ' value="' + esc(info.sub || '') + '" placeholder="vd 12.2026"></label>') +
      '<label class="fld"><span>Số, ký hiệu</span><input ' + r('kyHieu') + ' value="' + esc(info.kyHieu) + '" placeholder="vd 45-KH/ĐU"></label>' +
      '<label class="fld"><span>Ngày văn bản</span><input type="date" ' + r('ngay') + ' value="' + esc(info.ngay) + '"></label>' +
      '<label class="fld"><span>Loại văn bản</span><input list="dlLoai" ' + r('loai') + ' value="' + esc(info.loai) + '"></label>' +
      '<label class="fld wide"><span>Cơ quan ban hành</span><input ' + r('coQuan') + ' value="' + esc(info.coQuan) + '"></label>' +
      '<label class="fld wide"><span>Trích yếu</span><textarea rows="2" ' + r('trichYeu') + '>' + esc(info.trichYeu) + '</textarea></label>' +
      '<label class="fld wide"><span>Ghi chú</span><input ' + r('ghiChu') + ' value="' + esc(info.ghiChu || '') + '"></label>' +
      '</div>' +
      '<details class="fs"' + ((info.chuDe || []).length ? ' open' : '') + '><summary>Chủ đề liên quan (để lọc theo nhóm, không đổi nơi lưu)</summary><div class="chips" id="' + pre + 'chuDe">' + chuDe + '</div></details>' +
      '<div class="fs tkbox"><label class="fld chk inline"><input type="checkbox" ' + r('tkCan') + (tk.can ? ' checked' : '') + '> <b>Văn bản này cần Chi bộ triển khai</b></label>' +
      '<div class="grid2" id="' + pre + 'tkF"' + (tk.can ? '' : ' hidden') + '>' +
      '<label class="fld wide"><span>Việc phải làm</span><input ' + r('tkViec') + ' value="' + esc(tk.viec || '') + '" placeholder="vd Xây dựng kế hoạch của Chi bộ; báo cáo kết quả"></label>' +
      '<label class="fld"><span>Hạn</span><input type="date" ' + r('tkHan') + ' value="' + esc(tk.han || '') + '"></label>' +
      '<label class="fld"><span>Người phụ trách</span><input ' + r('tkNguoi') + ' value="' + esc(tk.nguoi || '') + '"></label>' +
      '</div></div>' + loaiOptions();
  }
  function bindFields(root, pre) {
    var cb = root.querySelector('#' + pre + 'tkCan');
    cb.addEventListener('change', function () { root.querySelector('#' + pre + 'tkF').hidden = !cb.checked; });
  }
  function readFields(root, pre, base) {
    var v = function (n) { var el = root.querySelector('#' + pre + n); return el ? el.value.trim() : undefined; };
    var out = {
      huong: v('huong'), kyHieu: v('kyHieu'), ngay: v('ngay'), loai: v('loai'), coQuan: v('coQuan'), trichYeu: v('trichYeu'), ghiChu: v('ghiChu'),
      chuDe: Array.prototype.map.call(root.querySelectorAll('#' + pre + 'chuDe input:checked'), function (i) { return +i.dataset.cd; }),
      tk: root.querySelector('#' + pre + 'tkCan').checked
        ? { can: true, viec: v('tkViec'), han: v('tkHan'), nguoi: v('tkNguoi'), xong: !!(base && base.tk && base.tk.xong), ngayXong: (base && base.tk && base.tk.ngayXong) || '' }
        : { can: false },
      auto: false
    };
    if (v('cat') !== undefined) { out.cat = +v('cat'); out.sub = v('sub'); }
    return out;
  }

  function openDoc(d) {
    if (!d) return;
    var dlg = $('dlgDoc'), el = $('dlgDocIn');
    var info = '<dl class="kv"><dt>Tệp</dt><dd>' + esc(d.name) + ' <span class="muted">' + esc(fmtSize(d.size)) + '</span></dd>' +
      '<dt>Nơi lưu</dt><dd>' + esc(catName(d.cat) + ((d.folderPath || []).length ? ' › ' + d.folderPath.join(' › ') : '')) + '</dd>' +
      (d.huong === 'den' ? '<dt>Số đến</dt><dd>' + esc(d.soDen || '—') + (d.ngayDen ? ' · ngày đến ' + esc(vnDate(d.ngayDen)) : '') + '</dd>' : '') +
      (d.textState === 'none' ? '<dt>Nội dung</dt><dd class="muted">Chưa đọc được chữ (bản scan/ảnh) — chỉ tìm được theo thông tin nhập tay.</dd>' : '') + '</dl>';
    if (!canWrite()) {
      el.innerHTML = '<h3>' + esc(docTitle(d)) + '</h3>' + info + '<dl class="kv"><dt>Số, ký hiệu</dt><dd>' + esc(d.kyHieu || '—') + '</dd><dt>Ngày</dt><dd>' + esc(vnDate(d.ngay) || '—') + '</dd><dt>Cơ quan</dt><dd>' + esc(d.coQuan || '—') + '</dd>' +
        (d.tk && d.tk.can ? '<dt>Triển khai</dt><dd>' + esc(d.tk.viec || '') + ' · hạn ' + esc(vnDate(d.tk.han) || '—') + (d.tk.xong ? ' · đã xong' : '') + '</dd>' : '') + '</dl>' +
        '<div class="dlg-act"><button class="btn" data-view="' + esc(d.id) + '">Xem văn bản</button><button class="btn primary" id="dClose">Đóng</button></div>';
    } else {
      el.innerHTML = '<h3>Thông tin văn bản</h3>' + info + fieldsHtml(d, 'e_', { noCat: true }) +
        '<p class="err" id="dErr"></p><div class="dlg-act">' + (isAdmin() ? '<button class="btn" id="dDel" title="Chỉ xóa khỏi danh mục web, tệp trên Drive giữ nguyên">Gỡ khỏi danh mục</button>' : '') +
        (canManage() && window.PNQL && window.PNQL.scan ? '<button class="btn green" id="dScan" title="Đọc số liệu trong văn bản và lập phiếu nháp">Đọc số liệu</button>' : '') +
        '<button class="btn" data-view="' + esc(d.id) + '">Xem văn bản</button><button class="btn" id="dClose">Đóng</button><button class="btn primary" id="dSave">Lưu</button></div>';
      bindFields(el, 'e_');
      if ($('dScan')) $('dScan').addEventListener('click', function () { dlg.close(); window.PNQL.scan(d); });
      $('dSave').addEventListener('click', function () {
        var nd = readFields(el, 'e_', d); nd.id = d.id; nd.cat = d.cat;
        this.disabled = true;
        saveDoc(nd).then(function () { dlg.close(); renderStats(); route(); }, function (e) { $('dErr').textContent = e.message; $('dSave').disabled = false; });
      });
      var del = $('dDel');
      if (del) del.addEventListener('click', function () {
        if (!confirm('Gỡ văn bản này khỏi danh mục web? Tệp gốc trên Drive vẫn giữ nguyên.')) return;
        Promise.all([db.collection('docs').doc(d.id).delete(), db.collection('noidung').doc(d.id).delete()])
          .then(function () { delete S.docs[d.id]; dlg.close(); renderStats(); route(); }, function (e) { $('dErr').textContent = e.message; });
      });
    }
    $('dClose').addEventListener('click', function () { dlg.close(); });
    el.querySelectorAll('[data-view]').forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
    dlg.showModal();
  }

  /* ================= Nhận văn bản mới ================= */
  function pageInbox() {
    crumbs(['Nhận văn bản mới']); renderNav();
    if (!canWrite()) { $('main').innerHTML = '<p class="empty">Tài khoản không có quyền nhập văn bản.</p>'; return; }
    $('main').innerHTML = box('Nhận văn bản mới',
      '<div id="drop" class="dropzone big"><p><b>Kéo thả văn bản vào đây</b> hoặc <label class="linkish">chọn tệp<input type="file" id="pick" multiple hidden></label></p>' +
      '<p class="hint">PDF, Word, Excel, ảnh chụp, bản scan. Web tự đọc số, ký hiệu, ngày, loại, cơ quan ban hành, trích yếu và gợi ý mục lưu — đồng chí kiểm tra lại rồi bấm Lưu. Tệp được lưu thẳng vào thư mục Drive tương ứng.</p></div>' +
      '<div id="inboxList"></div>');
    var drop = $('drop');
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('drag'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('drag'); }); });
    drop.addEventListener('drop', function (e) { addFiles(e.dataTransfer.files); });
    $('pick').addEventListener('change', function () { addFiles(this.files); this.value = ''; });
    S.inbox.forEach(renderItem);
  }
  var uid = 0;
  function addFiles(list) {
    Array.prototype.forEach.call(list, function (file) {
      var it = { key: 'i' + (++uid), file: file, state: 'reading', text: '', info: null, msg: '' };
      S.inbox.unshift(it); renderItem(it);
      X.extract(file).then(function (r) {
        it.text = r.text; it.needOcr = r.needOcr;
        if (r.needOcr && D.token) { it.msg = 'Đang nhờ Google Drive nhận dạng chữ…'; renderItem(it); return D.ocrText(file).then(function (t) { it.text = t; it.needOcr = false; }, function (e) { it.msg = 'Không nhận dạng được chữ: ' + e.message; }); }
        if (r.needOcr) it.msg = 'Bản scan/ảnh: bấm "Kết nối Drive" rồi "Đọc lại" để nhận dạng chữ, hoặc nhập tay.';
      }).catch(function (e) { it.msg = 'Không đọc được nội dung: ' + e.message; }).then(function () {
        it.info = P.analyze(it.text, file.name);
        it.info.sub = defaultSub(it.info.cat);
        it.state = 'ready'; renderItem(it);
      });
    });
  }
  function defaultSub(cat) {
    var d = new Date();
    if (cat === 3) return pad(d.getMonth() + 1) + '.' + d.getFullYear();
    if (cat === 4) return String(d.getFullYear());
    return '';
  }
  function renderItem(it) {
    var host = $('inboxList'); if (!host) return;
    var el = document.getElementById(it.key);
    if (!el) { el = document.createElement('section'); el.id = it.key; el.className = 'inbox-item'; host.insertBefore(el, host.firstChild); }
    var head = '<div class="ii-head"><b>' + esc(it.file.name) + '</b> <span class="muted">' + esc(fmtSize(it.file.size)) + '</span></div>';
    if (it.state === 'reading') { el.innerHTML = head + '<p class="hint">Đang đọc văn bản… ' + esc(it.msg) + '</p>'; return; }
    if (it.state === 'done') { el.innerHTML = head + '<p class="okline">Đã lưu vào <b>' + esc(it.where) + '</b>' + (it.soDen ? ' · số đến <b>' + it.soDen + '</b>' : '') + ' · <a href="#" data-doc="' + esc(it.id) + '">xem thông tin</a></p>'; return; }
    var pre = it.key + '_';
    el.innerHTML = head + (it.msg ? '<p class="hint warn">' + esc(it.msg) + '</p>' : '') +
      '<p class="hint">Mục gợi ý: <b>' + esc(catName(it.info.cat)) + '</b>' + (it.text ? ' · đọc được ' + it.text.length.toLocaleString('vi-VN') + ' ký tự' : '') + '</p>' +
      fieldsHtml(it.info, pre) +
      '<label class="fld chk inline"><input type="checkbox" id="' + pre + 'rn" checked> Đổi tên tệp theo chuẩn: <code id="' + pre + 'nm"></code></label>' +
      '<p class="err" id="' + pre + 'err"></p><div class="dlg-act">' +
      (it.needOcr ? '<button class="btn" id="' + pre + 'ocr">Đọc lại (nhận dạng chữ)</button>' : '') +
      '<button class="btn" id="' + pre + 'x">Bỏ</button><button class="btn green" id="' + pre + 'ok">Lưu vào hồ sơ</button></div>';
    bindFields(el, pre);
    var showName = function () { var f = readFields(el, pre); $(pre + 'nm').textContent = P.standardName(f, ext(it.file.name)); };
    el.addEventListener('input', showName); showName();
    $(pre + 'cat').addEventListener('change', function () { $(pre + 'sub').value = defaultSub(+this.value); });
    $(pre + 'x').addEventListener('click', function () { S.inbox.splice(S.inbox.indexOf(it), 1); el.remove(); });
    var ocr = $(pre + 'ocr');
    if (ocr) ocr.addEventListener('click', function () {
      needDrive().then(function () {
        it.state = 'reading'; it.msg = 'Đang nhờ Google Drive nhận dạng chữ…'; renderItem(it);
        return D.ocrText(it.file);
      }).then(function (t) {
        it.text = t || ''; it.needOcr = false; it.msg = t ? '' : 'Drive không nhận dạng được chữ; đồng chí nhập tay.';
        var keep = it.info; it.info = P.analyze(it.text, it.file.name); it.info.sub = keep.sub; it.state = 'ready'; renderItem(it);
      }).catch(function (e) { it.state = 'ready'; it.msg = e.message; renderItem(it); });
    });
    $(pre + 'ok').addEventListener('click', function () {
      var btn = this, f = readFields(el, pre), cat = catOf(f.cat);
      if (!cat) { $(pre + 'err').textContent = 'Chọn mục lưu.'; return; }
      btn.disabled = true; $(pre + 'err').textContent = '';
      var name = $(pre + 'rn').checked ? P.standardName(f, ext(it.file.name)) : it.file.name;
      var path = f.sub ? [f.sub] : [], up, soDen = null;
      needDrive().then(function () {
        btn.textContent = 'Đang lưu…';
        return f.sub ? D.ensureFolder(cat.id, f.sub) : { id: cat.id };
      }).then(function (folder) { return D.upload(it.file, name, folder.id); })
        .then(function (r) {
          up = r;
          return f.huong === 'den' ? nextSoDen(new Date().getFullYear()).then(function (n) { soDen = n; }) : null;
        }).then(function () {
          var d = Object.assign({}, f, {
            id: up.id, cat: f.cat, name: up.name, mime: up.mimeType, size: +up.size || it.file.size, link: up.webViewLink || '',
            modified: up.modifiedTime || new Date().toISOString(), folderPath: path, soDen: soDen, ngayDen: f.huong === 'den' ? today() : '',
            textState: it.text ? 'ok' : 'none', createdISO: new Date().toISOString(), createdBy: S.user.email
          });
          delete d.sub;
          return saveDoc(d, it.text || '').then(function () { return d; });
        }).then(function (d) {
          it.state = 'done'; it.id = d.id; it.soDen = soDen; it.where = catName(d.cat) + (path.length ? ' › ' + path[0] : '');
          renderItem(it); renderNav(); renderStats();
        }).catch(function (e) {
          btn.disabled = false; btn.textContent = 'Lưu vào hồ sơ';
          $(pre + 'err').textContent = (up ? 'Tệp ĐÃ lên Drive (' + up.name + ') nhưng chưa ghi được thông tin: ' : '') + e.message;
        });
    });
  }

  /* ================= Xuất sổ công văn ================= */
  function exportSo(no, docs) {
    var den = no === 3;
    var rows = docs.slice().sort(function (a, b) { return den ? (a.soDen || 1e9) - (b.soDen || 1e9) : (a.ngay || '') < (b.ngay || '') ? -1 : 1; });
    var head = den ? ['Số đến', 'Ngày đến', 'Số, ký hiệu', 'Ngày văn bản', 'Cơ quan ban hành', 'Trích yếu', 'Cần triển khai', 'Hạn', 'Tình trạng', 'Link']
      : ['STT', 'Số, ký hiệu', 'Ngày văn bản', 'Loại', 'Trích yếu', 'Ghi chú', 'Link'];
    var data = [head].concat(rows.map(function (d, i) {
      return den ? [d.soDen || '', vnDate(d.ngayDen), d.kyHieu || '', vnDate(d.ngay), d.coQuan || '', docTitle(d), d.tk && d.tk.can ? d.tk.viec || 'Có' : '', d.tk && d.tk.can ? vnDate(d.tk.han) : '', d.tk && d.tk.can ? (d.tk.xong ? 'Đã xong' : 'Chưa xong') : '', d.link || '']
        : [i + 1, d.kyHieu || '', vnDate(d.ngay), d.loai || '', d.trichYeu || d.name, d.ghiChu || '', d.link || ''];
    }));
    X.loadXlsx().then(function (XL) {
      var ws = XL.utils.aoa_to_sheet(data), wb = XL.utils.book_new();
      ws['!cols'] = head.map(function (h) { return { wch: /Trích yếu|Cơ quan|Link/.test(h) ? 45 : 14 }; });
      XL.utils.book_append_sheet(wb, ws, den ? 'So cong van den' : 'So cong van di');
      XL.writeFile(wb, (den ? 'So cong van den' : 'So cong van di') + ' ' + today() + '.xlsx');
    }).catch(function (e) { status(e.message, true); });
  }

  /* ================= Quản trị ================= */
  function pageAdmin() {
    crumbs(['Quản trị']); renderNav();
    if (!isAdmin()) { $('main').innerHTML = '<p class="empty">Chỉ quản trị viên.</p>'; return; }
    var noText = allDocs().filter(function (d) { return !d.textState; }).length;
    $('main').innerHTML =
      box('1. Đồng bộ văn bản đang có trên Drive',
        '<p class="hint">Quét toàn bộ thư mục "HỒ SƠ ĐẢNG VỤ 2025-2027" (trừ mục 5, 6), thêm văn bản chưa có vào danh mục, cập nhật tên/đường dẫn văn bản đã có. Không sửa, không xóa tệp nào trên Drive.</p>' +
        '<div class="page-tools"><button class="hl" id="aSync">Đồng bộ từ Drive</button><button id="aText">Đọc nội dung các văn bản chưa đọc (' + noText + ')</button><label class="fld chk inline"><input type="checkbox" id="aOcr"> kèm nhận dạng chữ bản scan (chậm)</label></div><pre id="aLog" class="log" hidden></pre>') +
      box('2. Tài khoản được phép đăng nhập',
        '<p class="hint">Web dùng để quản lý: chỉ Quản trị viên và Chi ủy đăng nhập (bằng Gmail). Đảng viên không cần tài khoản. "Được nhập" = được nhận văn bản mới (cần thêm quyền sửa thư mục trên Drive).</p>' +
        '<div id="aUsers">Đang tải…</div>' +
        '<div class="grid2 adduser"><label class="fld"><span>Gmail</span><input id="uEmail" type="email" placeholder="ten@gmail.com"></label><label class="fld"><span>Họ tên</span><input id="uName"></label>' +
        '<label class="fld"><span>Cấp</span><select id="uRole"><option value="chiuy">Chi ủy</option><option value="admin">Quản trị viên</option><option value="dangphi">Phụ trách đảng phí (chỉ Sổ đảng phí)</option></select></label>' +
        '<input type="hidden" id="uExtra" value="">' +
        '<label class="fld chk inline"><input type="checkbox" id="uUp"> Được nhập văn bản</label><div class="dlg-act"><button class="btn primary" id="uAdd">Thêm / cập nhật</button></div></div><p class="err" id="uErr"></p>') +
      box('3. Cấp quyền xem tệp trên Drive',
        '<p class="hint">Để mở được văn bản, đồng chí Chi ủy cần quyền xem trên Drive. Nút dưới đây cấp quyền <b>chỉ xem</b> cho các Gmail trong danh sách (không bao giờ cấp thư mục gốc, mục 5, 6), không gửi thư báo. Khi bớt người, gỡ quyền trực tiếp trên Drive.</p>' +
        '<div class="page-tools"><button id="aGrant">Cấp quyền xem trên Drive theo danh sách</button></div><pre id="aLog2" class="log" hidden></pre>');
    loadUsers();
    $('aSync').addEventListener('click', function () { runJob(this, 'aLog', syncDrive); });
    $('aText').addEventListener('click', function () { runJob(this, 'aLog', readAllTexts); });
    $('aGrant').addEventListener('click', function () { runJob(this, 'aLog2', grantAll); });
    $('uAdd').addEventListener('click', addUser);
  }
  function runJob(btn, logId, fn) {
    var log = $(logId); log.hidden = false; log.textContent = '';
    var w = function (t) { log.textContent += t + '\n'; log.scrollTop = log.scrollHeight; };
    btn.disabled = true;
    needDrive().then(function () { return fn(w); }).then(function () { w('— Xong.'); renderNav(); renderStats(); }, function (e) { w('LỖI: ' + e.message); })
      .then(function () { var t = $('aText'); if (t) t.textContent = 'Đọc nội dung các văn bản chưa đọc (' + allDocs().filter(function (d) { return !d.textState; }).length + ')'; })
      .then(function () { btn.disabled = false; });
  }

  function syncDrive(w) {
    var seen = 0, added = 0, changed = 0, byFolder = {};
    C.CATEGORIES.forEach(function (c) { byFolder[c.id] = c.no; });
    w('Đang quét thư mục gốc…');
    return D.list(C.DRIVE_ROOT).then(function (items) {
      var chain = Promise.resolve();
      items.forEach(function (it) {
        if (C.BLOCKED_FOLDERS.indexOf(it.id) >= 0) return;
        if (it.mimeType === D.FOLDER) {
          var no = byFolder[it.id];
          if (no == null) { w('! Bỏ qua thư mục chưa khai báo trong config.js: ' + it.name); return; }
          chain = chain.then(function () { w('Mục ' + no + ': ' + it.name); return D.walk(it.id, C.BLOCKED_FOLDERS, function (f, path) { return upsert(f, no, path); }); });
        } else chain = chain.then(function () { return upsert(it, 0, []); });
      });
      return chain;
    }).then(function () {
      w('Đã quét ' + seen + ' tệp: thêm mới ' + added + ', cập nhật ' + changed + '.');
      return db.collection('meta').doc('sync').set({ at: ts(), by: S.user.email, files: seen });
    });
    function upsert(f, no, path) {
      seen++;
      var old = S.docs[f.id];
      var base = { id: f.id, cat: no, name: f.name, mime: f.mimeType, size: +f.size || 0, link: f.webViewLink || '', modified: f.modifiedTime || '', folderPath: path };
      if (old) {
        if (old.name === base.name && old.cat === no && (old.folderPath || []).join('/') === path.join('/') && old.modified === base.modified) return null;
        changed++;
        if (old.modified !== base.modified) base.textState = null; // tệp đã sửa → đọc lại nội dung
        return saveDoc(base);
      }
      added++;
      var info = P.analyze('', f.name);
      var d = Object.assign(base, {
        kyHieu: info.kyHieu, ngay: info.ngay, loai: info.loai, coQuan: info.coQuan, trichYeu: info.trichYeu,
        huong: no === 3 ? 'den' : no === 4 ? 'di' : 'noibo', chuDe: info.chuDe, tk: { can: false }, auto: true,
        createdISO: f.createdTime || f.modifiedTime || '', createdBy: 'đồng bộ Drive'
      });
      if (added % 20 === 0) w('… đã thêm ' + added);
      return saveDoc(d);
    }
  }

  function textOf(d, ocr) {
    var m = d.mime || '';
    if (m === 'application/vnd.google-apps.document') return D.exportAs(d.id, 'text/plain');
    if (m === 'application/vnd.google-apps.spreadsheet') return D.exportAs(d.id, 'text/csv');
    if (m === 'application/vnd.google-apps.presentation') return D.exportAs(d.id, 'text/plain');
    if (/^application\/vnd\.google-apps\./.test(m)) return Promise.resolve('');
    if ((+d.size || 0) > 40 * 1048576) return Promise.resolve('');
    return D.download(d.id).then(function (blob) {
      return X.extract(new File([blob], d.name, { type: m }));
    }).then(function (r) {
      if (r.needOcr && ocr) return D.ocrText(d.id);
      return r.text || '';
    });
  }
  function readAllTexts(w) {
    var ocr = $('aOcr').checked;
    var todo = allDocs().filter(function (d) { return !d.textState; }), i = 0, ok = 0, none = 0;
    w('Cần đọc ' + todo.length + ' văn bản' + (ocr ? ' (có nhận dạng bản scan)' : '') + '…');
    var chain = Promise.resolve();
    todo.forEach(function (d) {
      chain = chain.then(function () {
        i++;
        return textOf(d, ocr).then(function (t) {
          var upd = { id: d.id, cat: d.cat, textState: t && t.replace(/\s+/g, '').length > 30 ? 'ok' : 'none' };
          if (d.auto && t) { // thông tin tự nhận diện → bổ sung từ nội dung, không đè phần đã nhập tay
            var a = P.analyze(t, d.name);
            ['kyHieu', 'ngay', 'loai', 'coQuan'].forEach(function (k) { if (a[k]) upd[k] = a[k]; });
            if (a.trichYeu && P.fold(t).indexOf(P.fold(a.trichYeu.slice(0, 20))) >= 0) upd.trichYeu = a.trichYeu;
            if (a.chuDe.length) upd.chuDe = a.chuDe;
          }
          upd.textState === 'ok' ? ok++ : none++;
          if (i % 10 === 0) w('… ' + i + '/' + todo.length);
          return saveDoc(upd, t || '');
        }).catch(function (e) { w('! ' + d.name + ': ' + e.message); return saveDoc({ id: d.id, cat: d.cat, textState: 'err' }); });
      });
    });
    return chain.then(function () { w('Đọc được chữ: ' + ok + ' · không có chữ (scan/ảnh): ' + none + '.'); });
  }

  function loadUsers() {
    db.collection('allow').get().then(function (qs) {
      var list = []; qs.forEach(function (s) { var u = s.data(); u.email = s.id; list.push(u); });
      S.users = list.sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'vi'); });
      $('aUsers').innerHTML = list.length ? '<table class="tbl"><thead><tr><th>Họ tên</th><th>Gmail</th><th>Cấp</th><th>Nhập VB</th><th></th></tr></thead><tbody>' + list.map(function (u) {
        return '<tr><td>' + esc(u.name) + '</td><td>' + esc(u.email) + '</td><td>' + esc(C.ROLE_LABEL[u.role] || u.role) + '</td><td>' + (u.upload ? '✓' : '') + '</td><td><button class="sbtn" data-ed="' + esc(u.email) + '">Sửa</button> <button class="sbtn" data-rm="' + esc(u.email) + '">Xóa</button></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="empty">Chưa có tài khoản nào (ngoài quản trị viên gốc).</p>';
      $('aUsers').querySelectorAll('[data-ed]').forEach(function (b) {
        b.addEventListener('click', function () {
          var u = list.filter(function (x) { return x.email === b.dataset.ed; })[0];
          $('uEmail').value = u.email; $('uName').value = u.name || ''; $('uRole').value = u.role; $('uExtra').value = (u.extra || []).join(', '); $('uUp').checked = !!u.upload;
        });
      });
      $('aUsers').querySelectorAll('[data-rm]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (!confirm('Xóa quyền đăng nhập của ' + b.dataset.rm + '? (Quyền xem trên Drive cần gỡ riêng trên Drive.)')) return;
          db.collection('allow').doc(b.dataset.rm).delete().then(loadUsers, function (e) { $('uErr').textContent = e.message; });
        });
      });
    }).catch(function (e) { $('aUsers').textContent = 'Lỗi: ' + e.message; });
  }
  function addUser() {
    var email = $('uEmail').value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('uErr').textContent = 'Gmail không hợp lệ.'; return; }
    var extra = $('uExtra').value.split(/[,\s]+/).filter(Boolean).map(Number).filter(function (n) { return n && n !== 5 && n !== 6 && catOf(n); });
    $('uErr').textContent = '';
    db.collection('allow').doc(email).set({ name: $('uName').value.trim(), role: $('uRole').value, extra: extra, upload: $('uUp').checked, by: S.user.email, at: ts() })
      .then(function () { ['uEmail', 'uName', 'uExtra'].forEach(function (i) { $(i).value = ''; }); $('uUp').checked = false; loadUsers(); }, function (e) { $('uErr').textContent = e.message; });
  }
  function grantAll(w) {
    var users = (S.users || []).filter(function (u) { return C.OWNER_EMAILS.indexOf(u.email) < 0; });
    if (!users.length) { w('Chưa có tài khoản nào trong danh sách.'); return Promise.resolve(); }
    var existing = {}, chain = Promise.resolve();
    // đọc quyền hiện có của từng thư mục mục (trừ thư mục gốc)
    C.CATEGORIES.filter(function (c) { return c.no !== 0; }).forEach(function (c) {
      chain = chain.then(function () { return D.listPermissions(c.id).then(function (ps) { existing[c.id] = ps.map(function (p) { return (p.emailAddress || '').toLowerCase(); }); }); });
    });
    users.forEach(function (u) {
      var cats = C.CATEGORIES.filter(function (c) { return c.tiers.indexOf(u.role) >= 0 || (u.role === 'dangvien' && (u.extra || []).indexOf(c.no) >= 0); });
      cats.forEach(function (c) {
        if (c.no === 0) { // tệp ở thư mục gốc: cấp từng tệp, không cấp cả thư mục gốc
          allDocs().filter(function (d) { return d.cat === 0; }).forEach(function (d) {
            chain = chain.then(function () { return D.grantReader(d.id, u.email).then(function () { w('✓ ' + u.email + ' → ' + d.name); }, function (e) { w('! ' + u.email + ' → ' + d.name + ': ' + e.message); }); });
          });
          return;
        }
        chain = chain.then(function () {
          if ((existing[c.id] || []).indexOf(u.email) >= 0) return null;
          return D.grantReader(c.id, u.email).then(function () { w('✓ ' + u.email + ' → ' + catName(c.no)); }, function (e) { w('! ' + u.email + ' → ' + catName(c.no) + ': ' + e.message); });
        });
      });
    });
    return chain;
  }
})();
