/* Đọc chữ trong tệp ngay trên máy (PDF có chữ, Word .docx, Excel). Thư viện chỉ tải khi cần. */
(function () {
  'use strict';
  var LIBS = {
    pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    pdfWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
    xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
  };
  var loaded = {};
  function load(src) {
    if (!loaded[src]) loaded[src] = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { delete loaded[src]; no(new Error('Không tải được thư viện đọc tệp (kiểm tra mạng).')); };
      document.head.appendChild(s);
    });
    return loaded[src];
  }

  function kind(name, mime) {
    var n = String(name || '').toLowerCase(); mime = mime || '';
    if (mime === 'application/pdf' || /\.pdf$/.test(n)) return 'pdf';
    if (/\.docx$/.test(n) || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
    if (/\.doc$/.test(n) || mime === 'application/msword') return 'doc';
    if (/\.(xlsx|xls|xlsm|csv)$/.test(n) || /spreadsheet|ms-excel|text\/csv/.test(mime)) return 'xlsx';
    if (/^image\//.test(mime) || /\.(jpe?g|png|webp|tiff?|bmp|gif)$/.test(n)) return 'image';
    if (/^text\//.test(mime) || /\.(txt|md)$/.test(n)) return 'text';
    return 'other';
  }

  function pdfText(buf) {
    return load(LIBS.pdf).then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIBS.pdfWorker;
      return window.pdfjsLib.getDocument({ data: buf }).promise;
    }).then(function (doc) {
      var pages = Math.min(doc.numPages, 40), out = [], chain = Promise.resolve();
      for (var i = 1; i <= pages; i++) (function (p) {
        chain = chain.then(function () { return doc.getPage(p); }).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
          // ghép theo dòng dựa trên tọa độ y
          var lastY = null, line = '', ls = [];
          tc.items.forEach(function (it) {
            var y = Math.round(it.transform[5]);
            if (lastY !== null && Math.abs(y - lastY) > 2) { ls.push(line); line = ''; }
            line += it.str; lastY = y;
            if (it.hasEOL) { ls.push(line); line = ''; lastY = null; }
          });
          if (line) ls.push(line);
          out.push(ls.join('\n'));
        });
      })(i);
      return chain.then(function () { return out.join('\n'); });
    });
  }

  /** Trả { text, kind, needOcr } — needOcr = true khi tệp là bản scan/ảnh/.doc cũ (nhờ Drive nhận dạng). */
  function extract(file) {
    var k = kind(file.name, file.type);
    if (k === 'image' || k === 'doc') return Promise.resolve({ text: '', kind: k, needOcr: true });
    if (k === 'other') return Promise.resolve({ text: '', kind: k, needOcr: false });
    if (k === 'text') return file.text().then(function (t) { return { text: t, kind: k, needOcr: false }; });
    return file.arrayBuffer().then(function (buf) {
      if (k === 'pdf') return pdfText(buf).then(function (t) {
        var real = t.replace(/\s+/g, '');
        return { text: t, kind: k, needOcr: real.length < 25 }; // gần như không có chữ → bản scan
      });
      if (k === 'docx') return load(LIBS.mammoth).then(function () { return window.mammoth.extractRawText({ arrayBuffer: buf }); })
        .then(function (r) { return { text: r.value || '', kind: k, needOcr: false }; });
      return load(LIBS.xlsx).then(function () {
        var wb = window.XLSX.read(buf, { type: 'array' });
        var t = wb.SheetNames.map(function (sn) { return '## ' + sn + '\n' + window.XLSX.utils.sheet_to_csv(wb.Sheets[sn], { blankrows: false }); }).join('\n');
        return { text: t, kind: k, needOcr: false };
      });
    });
  }

  function loadXlsx() { return load(LIBS.xlsx).then(function () { return window.XLSX; }); }
  window.PNExtract = { extract: extract, kind: kind, loadXlsx: loadXlsx };
})();
