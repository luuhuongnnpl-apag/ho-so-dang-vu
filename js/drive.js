/* Gọi Google Drive API bằng quyền của tài khoản đang đăng nhập (chủ Drive: luuhuong.dhnv@gmail.com). */
(function () {
  'use strict';
  var API = 'https://www.googleapis.com/drive/v3/';
  var UP = 'https://www.googleapis.com/upload/drive/v3/files';
  var FIELDS = 'id,name,mimeType,size,modifiedTime,createdTime,webViewLink,parents';
  var FOLDER = 'application/vnd.google-apps.folder';
  var D = { token: null, onExpired: null };

  function call(url, opt) {
    if (!D.token) return Promise.reject(new Error('Chưa kết nối Google Drive. Bấm "Kết nối Drive".'));
    opt = opt || {};
    opt.headers = Object.assign({ Authorization: 'Bearer ' + D.token }, opt.headers || {});
    return fetch(url, opt).then(function (r) {
      if (r.status === 401) { D.token = null; if (D.onExpired) D.onExpired(); throw new Error('Phiên kết nối Drive đã hết hạn (1 giờ). Bấm "Kết nối Drive" lại.'); }
      if (!r.ok) return r.text().then(function (t) {
        var m = t; try { m = JSON.parse(t).error.message; } catch (e) {}
        throw new Error('Drive báo lỗi (' + r.status + '): ' + m);
      });
      return r;
    });
  }
  function json(url, opt) { return call(url, opt).then(function (r) { return r.status === 204 ? {} : r.json(); }); }
  function q(s) { return encodeURIComponent(s); }

  /** Liệt kê con trực tiếp của một thư mục (tự phân trang). */
  function list(folderId) {
    var out = [];
    function page(tok) {
      var url = API + 'files?pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=' + q('nextPageToken,files(' + FIELDS + ')') +
        '&q=' + q("'" + folderId + "' in parents and trashed = false") + (tok ? '&pageToken=' + q(tok) : '');
      return json(url).then(function (r) { out = out.concat(r.files || []); return r.nextPageToken ? page(r.nextPageToken) : out; });
    }
    return page(null);
  }

  /** Duyệt cây thư mục; bỏ qua thư mục bị chặn. onFile(file, pathNames[]) */
  function walk(folderId, blocked, onFile, path) {
    path = path || [];
    return list(folderId).then(function (items) {
      var chain = Promise.resolve();
      items.forEach(function (it) {
        if (blocked.indexOf(it.id) >= 0) return;
        if (it.mimeType === FOLDER) chain = chain.then(function () { return walk(it.id, blocked, onFile, path.concat(it.name)); });
        else chain = chain.then(function () { return onFile(it, path, folderId); });
      });
      return chain;
    });
  }

  /** Tìm (hoặc tạo) thư mục con theo tên. */
  function ensureFolder(parentId, name) {
    var safe = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var url = API + 'files?fields=' + q('files(id,name)') + '&q=' + q("'" + parentId + "' in parents and name = '" + safe + "' and mimeType = '" + FOLDER + "' and trashed = false");
    return json(url).then(function (r) {
      if (r.files && r.files.length) return r.files[0];
      return json(API + 'files?fields=id,name', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, mimeType: FOLDER, parents: [parentId] })
      });
    });
  }

  /** Tải tệp lên thư mục. ≤5 MB: multipart; lớn hơn: resumable. extra: thuộc tính metadata thêm (vd mimeType để chuyển đổi). */
  function upload(file, name, parentId, extra, ocrLang) {
    var meta = Object.assign({ name: name }, parentId ? { parents: [parentId] } : {}, extra || {});
    var qs = '&supportsAllDrives=true&fields=' + q(FIELDS) + (ocrLang ? '&ocrLanguage=' + ocrLang : '');
    if (file.size <= 5 * 1048576) {
      var fd = new FormData();
      fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
      fd.append('file', file);
      return json(UP + '?uploadType=multipart' + qs, { method: 'POST', body: fd });
    }
    return call(UP + '?uploadType=resumable' + qs, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': file.type || 'application/octet-stream' },
      body: JSON.stringify(meta)
    }).then(function (r) {
      var loc = r.headers.get('Location');
      if (!loc) throw new Error('Drive không trả địa chỉ tải lên cho tệp lớn.');
      return fetch(loc, { method: 'PUT', body: file }).then(function (r2) {
        if (!r2.ok) throw new Error('Tải tệp lớn thất bại (' + r2.status + ').');
        return r2.json();
      });
    });
  }

  function download(id) { return call(API + 'files/' + id + '?alt=media&supportsAllDrives=true').then(function (r) { return r.blob(); }); }
  function exportAs(id, mime) { return call(API + 'files/' + id + '/export?mimeType=' + q(mime)).then(function (r) { return r.text(); }); }
  function remove(id) { return call(API + 'files/' + id, { method: 'DELETE' }); }
  function get(id) { return json(API + 'files/' + id + '?supportsAllDrives=true&fields=' + q(FIELDS)); }
  function rename(id, name) {
    return json(API + 'files/' + id + '?supportsAllDrives=true&fields=' + q(FIELDS), {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name })
    });
  }
  /** Nhờ Drive chuyển tệp (scan, ảnh, .doc) thành Google Docs tạm để lấy chữ (có nhận dạng chữ tiếng Việt), rồi xóa bản tạm. */
  function ocrText(fileOrId) {
    var mk = typeof fileOrId === 'string'
      ? json(API + 'files/' + fileOrId + '/copy?ocrLanguage=vi&fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: '_tam_doc_chu', mimeType: 'application/vnd.google-apps.document' }) })
      : upload(fileOrId, '_tam_doc_chu', null, { mimeType: 'application/vnd.google-apps.document' }, 'vi');
    return mk.then(function (tmp) {
      return exportAs(tmp.id, 'text/plain')
        .then(function (txt) { return remove(tmp.id).then(function () { return txt; }, function () { return txt; }); },
              function (e) { return remove(tmp.id).then(function () { throw e; }, function () { throw e; }); });
    });
  }

  /** Cấp quyền xem thư mục cho một email (không gửi thư báo). */
  function grantReader(folderId, email) {
    return json(API + 'files/' + folderId + '/permissions?sendNotificationEmail=false&supportsAllDrives=true&fields=id', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'reader', type: 'user', emailAddress: email })
    });
  }
  function listPermissions(folderId) {
    return json(API + 'files/' + folderId + '/permissions?supportsAllDrives=true&fields=' + q('permissions(id,emailAddress,role,type)')).then(function (r) { return r.permissions || []; });
  }

  D.FOLDER = FOLDER;
  D.list = list; D.walk = walk; D.ensureFolder = ensureFolder; D.upload = upload; D.download = download;
  D.exportAs = exportAs; D.remove = remove; D.get = get; D.rename = rename; D.ocrText = ocrText;
  D.grantReader = grantReader; D.listPermissions = listPermissions;
  window.PNDrive = D;
})();
