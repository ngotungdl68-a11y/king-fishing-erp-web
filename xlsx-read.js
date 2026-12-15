'use strict';
// Đọc tệp Excel .xlsx (trang tính đầu tiên) hoặc .csv ngay trên trình duyệt, không cần thư viện ngoài — dùng cho "Nhập chứng từ giấy bằng mẫu Excel".
(function () {
  const td = new TextDecoder();
  async function inflate(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function unzip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf), files = {};
    let eocd = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Tệp không phải Excel .xlsx hợp lệ.');
    let p = dv.getUint32(eocd + 16, true); const n = dv.getUint16(eocd + 10, true);
    for (let k = 0; k < n; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
      const lnlen = dv.getUint16(off + 26, true), lxlen = dv.getUint16(off + 28, true), start = off + 30 + lnlen + lxlen;
      const data = u8.subarray(start, start + csize);
      files[name] = { method, data };
      p += 46 + nlen + xlen + clen;
    }
    const get = async (name) => { const f = files[name]; if (!f) return null; return td.decode(f.method === 0 ? f.data : await inflate(f.data)); };
    return { get, names: Object.keys(files) };
  }
  const colIdx = (ref) => { const m = /^([A-Z]+)/.exec(ref); let n = 0; for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  async function readXlsx(file) {
    const z = await unzip(await file.arrayBuffer()), dp = new DOMParser();
    const ssXml = await z.get('xl/sharedStrings.xml'), ss = ssXml ? [...dp.parseFromString(ssXml, 'application/xml').getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
    const sheetName = z.names.filter(nm => /^xl\/worksheets\/sheet\d+\.xml$/.test(nm)).sort()[0];
    const doc = dp.parseFromString(await z.get(sheetName), 'application/xml'), rows = [];
    for (const r of doc.getElementsByTagName('row')) {
      const arr = [];
      for (const c of r.getElementsByTagName('c')) {
        const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], is = c.getElementsByTagName('is')[0];
        let val = v ? v.textContent : is ? [...is.getElementsByTagName('t')].map(x => x.textContent).join('') : '';
        if (t === 's') val = ss[Number(val)] || ''; arr[colIdx(c.getAttribute('r') || 'A1')] = val;
      }
      rows.push(arr.map(x => x == null ? '' : x));
    }
    return rows;
  }
  function readCsv(text) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ',' || ch === ';') { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (ch !== '\r') cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  // Dòng tiêu đề: nhận cả mã cột (so_phieu) lẫn tên cột trên mẫu ("Số phiếu giấy gốc *")
  window.readSheetObjects = async function (file, cols) {
    const raw = /\.csv$/i.test(file.name) ? readCsv(await file.text()) : await readXlsx(file);
    const head = (raw[0] || []).map(x => String(x).trim());
    const keyOf = (hd) => { const c = cols.find(([k, l]) => hd === k || hd === l || hd === l.replace(' *', '') || hd.toLowerCase() === l.replace(' *', '').toLowerCase()); return c ? c[0] : null; };
    const keys = head.map(keyOf);
    return raw.slice(1).filter(r => r.some(x => String(x).trim() !== '')).map(r => Object.fromEntries(keys.map((k, i) => [k, r[i] == null ? '' : String(r[i]).trim()]).filter(([k]) => k)));
  };
})();
