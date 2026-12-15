'use strict';
// V2.12.4 đợt 4 — 05. Chất lượng & Hao hụt → Kiểm tra thành phẩm (BM-03), sửa hàng lỗi, kiểm tra đóng gói, chỉ số chất lượng.
// Dùng chung h(), api(), toast(), state, field(), select(), put(), render() (app.js / modules.js); nf, dmy, tx, openPanel, canDo (production.js); btn, fieldH (v28.js); ab, dt (iqc.js).

const QB = { cho_kiem: ['Chờ kiểm tra', '#B7791F'], dang_kiem: ['Đang kiểm tra (kiểm từng phần)', '#B7791F'], dat: ['Đạt chất lượng (chờ đóng hộp)', '#1E7B3C'], cho_sua: ['Chờ sửa', '#B42318'],
  cho_kiem_lai: ['Chờ kiểm tra lại', '#B42318'], khong_dat: ['Không đạt — chờ quyết định', '#B42318'], cho_kiem_dong_goi: ['Chờ kiểm tra đóng gói', '#B7791F'], du_dk_nhap_kho: ['Đủ điều kiện nhập kho', '#1E7B3C'] };
const QC_LOT = { dat: 'Đạt', lam_lai: 'Lỗi sửa được', loi: 'Lỗi không sửa được', tam_giu: 'Cách ly (mẫu đo không đạt)' };
const CONC4 = { dat: ['Đạt', 'lot-ok'], mot_phan: ['Đạt một phần', 'lot-wait'], khong_dat: ['Không đạt', 'lot-hold'], cach_ly: ['Cách ly', 'lot-hold'], ngoai_le: ['Ngoại lệ có phê duyệt', 'lot-wait'] };
const qf = { bucket: 'cho_kiem', order_id: '', sku_id: '', performer_id: '', brand_id: '', team_id: '', by: 'lenh', view: 'board' };
let qMeta = null;
const isRole = (r) => state.me && state.me.role === r;
const ownView = () => isRole('nhan_vien');

async function pageFgQc(root) {
  if (!qMeta) qMeta = await api('/api/quality/meta');
  const [pm, workers] = await Promise.all([api('/api/production/meta'), canDo('accept') || canDo('submit') ? api('/api/production/workers').catch(() => []) : []]);
  const qs = ['order_id', 'sku_id', 'performer_id', 'brand_id', 'team_id'].filter(k => qf[k]).map(k => `${k}=${qf[k]}`).join('&');
  const views = h('div', { class: 'tabs', role: 'tablist' }, [['board', 'Theo trạng thái'], ['phieu', 'Phiếu BM-03 đã lập'], ['chi_so', 'Tỷ lệ lỗi & năng suất'], ['dong_goi', 'Kiểm tra đóng gói']].concat(ownView() ? [['cua_toi', 'Kết quả của tôi']] : [])
    .map(([k, l]) => h('button', { type: 'button', role: 'tab', class: 'tab' + (qf.view === k ? ' on' : ''), onclick: () => { qf.view = k; render(); } }, l)));
  const sel = (k, opts, ph) => { const s = h('select', { 'aria-label': ph, onchange: () => { qf[k] = s.value; render(); } }, h('option', { value: '' }, ph), opts.map(([v, t]) => h('option', { value: v, selected: String(qf[k]) === String(v) }, t))); return s; };
  const filters = h('div', { class: 'filters' },
    sel('sku_id', pm.skus.filter(s => s.product_group).map(s => [s.id, `${s.code} · ${s.name}`]), 'Mã sản phẩm: tất cả'),
    ownView() ? null : sel('performer_id', (workers || []).map(w => [w.id, w.full_name]), 'Nhân viên: tất cả'),
    sel('brand_id', (pm.brands || []).map(b => [b.id, b.name]), 'Thương hiệu: tất cả'),
    sel('team_id', (pm.teams || []).map(t => [t.id, t.name]), 'Nhóm sản xuất: tất cả'),
    h('input', { placeholder: 'Mã lệnh (LSX-…)', value: qf.order_code || '', onchange: async (e) => { const v = e.target.value.trim(); qf.order_code = v; qf.order_id = ''; if (v) { const o = await api('/api/production/orders?pageSize=5&q=' + encodeURIComponent(v)).catch(() => ({ items: [] })); qf.order_id = (o.items[0] || {}).id || ''; } render(); } }));
  const head = h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Kiểm tra chất lượng thành phẩm'),
    h('span', { class: 'muted small' }, 'Thẻo bàn giao (', ab('BM-09'), ') → QC lập ', ab('BM-03'), ' theo tiêu chuẩn đã ban hành → đạt / lỗi sửa được / lỗi không sửa được / mẫu thử hủy → đóng hộp → kiểm tra đóng gói → nhập kho. Một bộ chỉ ở một trạng thái.')), filters);
  if (qf.view === 'board') return put(root, head, views, await boardView(qs, workers));
  if (qf.view === 'phieu') return put(root, head, views, await inspList(qs));
  if (qf.view === 'chi_so') return put(root, head, views, await statsView(qs));
  if (qf.view === 'dong_goi') return put(root, head, views, await packList(qs));
  return put(root, head, views, await mineView());
}

async function boardView(qs, workers) {
  const d = await api('/api/quality/board' + (qs ? '?' + qs : ''));
  const chips = h('div', { class: 'kpis' }, Object.entries(QB).map(([k, [l, c]]) => h('button', { type: 'button', class: 'kpi' + (qf.bucket === k ? ' on' : ''), style: 'text-align:left;cursor:pointer;border:' + (qf.bucket === k ? '2px solid ' + c : '1px solid #DDE3EA'), onclick: () => { qf.bucket = k; render(); } },
    h('span', { class: 'muted small' }, l), h('b', { style: d.counts[k] ? 'color:' + c : '' }, nf(d.counts[k] || 0)))));
  const rows = d.buckets[qf.bucket] || [];
  const P = d.perms;
  const acts = (x) => {
    const a = [];
    if (x.type === 'report') {
      if (x.status === 'cho_ql_nhan') a.push(h('span', { class: 'muted small' }, 'Chờ quản lý nhận bàn giao (BM-09)'));
      else if (P.inspect) a.push(btn('Lập BM-03', () => bm03Panel({ report_id: x.id }), true));
      a.push(btn('Phiếu đã lập', () => { qf.view = 'phieu'; qf.report = x.id; render(); }));
    }
    if (x.type === 'lot') {
      if (x.qc_status === 'lam_lai' && P.manage) a.push(btn('Giao sửa', () => reworkPanel(x, workers), true));
      if (x.qc_status === 'tam_giu' && P.inspect) a.push(btn('Kiểm lại (BM-03)', () => bm03Panel({ lot_id: x.id }), true));
      if (x.qc_status === 'tam_giu' && (P.director || P.delegated)) a.push(btn('Chấp nhận ngoại lệ', () => lotDecision(x, 'exception')));
      if (['loi', 'tam_giu'].includes(x.qc_status) && (P.director || P.delegated)) a.push(btn('Duyệt tiêu hủy', () => lotDecision(x, 'scrap')));
      if (x.qc_status === 'dat') a.push(h('a', { class: 'btn', href: '#/ban-thanh-pham' }, 'Đóng hộp'));
    }
    if (x.type === 'rework') {
      if (x.status === 'cho_kiem_lai' && P.inspect) a.push(btn('Kiểm lại sau sửa (BM-03)', () => bm03Panel({ rework_id: x.id }), true));
      else a.push(h('a', { class: 'btn', href: '#/qc-thanh-pham', onclick: () => { qf.view = ownView() ? 'cua_toi' : 'board'; } }, x.status_label));
    }
    if (x.type === 'packing') {
      if (['cho_kiem', 'cho_kiem_lai'].includes(x.pack_qc) && P.inspect) a.push(btn('Kiểm tra đóng gói', () => packPanel(x), true));
      if (x.pack_qc === 'khong_dat') a.push(btn('Đã sửa bao bì', async (e) => { const note = prompt('Đã sửa gì? (thay tem, thay hộp…). Sai số bộ trong hộp: hủy phiếu đóng hộp và đóng lại.'); if (note && await tx(e.currentTarget, `/api/production/packings/${x.id}/repack`, { note }, 'Đã gửi kiểm lại đóng gói')) render(); }));
      if (x.pack_qc === 'dat') a.push(h('a', { class: 'btn', href: '#/nhap-tp' }, 'Đề nghị nhập kho'));
    }
    return h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, a);
  };
  const what = (x) => x.type === 'report' ? `Bàn giao ${x.code}` + (x.total !== x.qty ? ` (còn ${nf(x.qty)}/${nf(x.total)} bộ chờ kiểm)` : '') : x.type === 'lot' ? `Lô ${x.code} · ${QC_LOT[x.qc_status]}` + (x.insp ? ` · từ ${x.insp}` : '') + (x.open_rework ? ` · ${nf(x.open_rework)} bộ đang sửa` : '')
    : x.type === 'rework' ? `Phiếu sửa ${x.code} · ${x.status_label}${x.due_date ? ' · hạn ' + dmy(x.due_date) : ''} — ${x.defect_desc}` : `Đóng hộp ${x.code} · ${nf(x.boxes)} hộp · ${x.pack_qc_label}${x.repack_note ? ' · đã sửa: ' + x.repack_note : ''}`;
  return h('div', {}, h('section', { class: 'card' }, chips),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, QB[qf.bucket][0]), h('span', { class: 'muted small' }, rows.length ? `${rows.length} dòng · ${nf(rows.reduce((a, x) => a + (x.qty || 0), 0))} bộ` : 'Không có')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Chứng từ / lô', 'Lệnh', 'Sản phẩm', 'Thương hiệu', 'Nhân viên', 'Số bộ', 'Thao tác'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rows.length ? rows.map(x => h('tr', {}, h('td', { 'data-label': 'Chứng từ', class: 'wrap' }, what(x)), h('td', { 'data-label': 'Lệnh' }, x.order_code), h('td', { 'data-label': 'Sản phẩm', class: 'wrap' }, x.sku),
          h('td', { 'data-label': 'Thương hiệu' }, x.brand || '—'), h('td', { 'data-label': 'Nhân viên' }, x.performer || '—'), h('td', { class: 'num', 'data-label': 'Số bộ' }, nf(x.qty)), h('td', { 'data-label': 'Thao tác' }, acts(x))))
          : h('tr', {}, h('td', { colspan: 7, class: 'muted' }, 'Không có mục nào ở trạng thái này.')))))));
}

// ---------- Phiếu BM-03 ----------
function bm03Panel(src) {
  openPanel('BM-03 · Phiếu kiểm tra chất lượng thành phẩm', async (body, close) => {
    const q = Object.entries(src).map(([k, v]) => `${k}=${v}`).join('&');
    const f0 = await api('/api/quality/bm03-form?' + q);
    if (!f0.standard) return put(body, h('p', { class: 'error' }, `Sản phẩm ${f0.order.sku_code} chưa có tiêu chuẩn thành phẩm được ban hành: chưa xác nhận đạt. Khai báo tại 05 → Tiêu chuẩn chất lượng và trình giám đốc ban hành.`));
    const crit = f0.standard.criteria;
    const rows = crit.map(c => {
      const ok = h('select', { 'data-code': c.code, required: c.required !== false }, h('option', { value: '' }, '— chọn —'), h('option', { value: 'dat' }, 'Đạt'), h('option', { value: 'khong_dat' }, 'Không đạt'), c.required === false ? h('option', { value: 'khong_ap_dung' }, 'Không áp dụng') : null);
      const n = h('input', { type: 'number', min: 0, style: 'width:70px', disabled: c.method === 'toan_bo', placeholder: c.method === 'toan_bo' ? 'toàn bộ' : 'số mẫu' });
      const v = h('input', { placeholder: c.method === 'toan_bo' ? 'Ghi chú' : `Kết quả đo${c.unit ? ' (' + c.unit + ')' : ''}` });
      const loc = h('input', { placeholder: c.method === 'pha_huy' ? 'Vị trí đứt / tuột' : '', style: 'width:130px', disabled: c.method !== 'pha_huy' });
      return { c, ok, n, v, loc, tr: h('tr', {}, h('td', { 'data-label': 'Tiêu chí', class: 'wrap' }, h('b', {}, c.name), c.required !== false ? ' *' : '', h('div', { class: 'muted small' }, [c.tool, c.target ? 'Chuẩn: ' + c.target + (c.unit ? ' ' + c.unit : '') : '', c.tolerance ? 'Dung sai: ' + c.tolerance : ''].filter(Boolean).join(' · ') || 'Ngưỡng: theo tiêu chuẩn ban hành')),
        h('td', { 'data-label': 'Phương pháp' }, f0.methods[c.method] || c.method), h('td', { 'data-label': 'Kết quả' }, ok), h('td', { 'data-label': 'Số mẫu' }, n), h('td', { 'data-label': 'Số đo / ghi chú' }, v), h('td', { 'data-label': 'Vị trí đứt' }, loc)) };
    });
    const num = (name, label, hint) => fieldH(label, h('input', { name, type: 'number', min: 0, step: 'any', value: name === 'q_dat' ? f0.base_qty : 0 }), hint);
    const defs = h('div', { style: 'grid-column:1/-1' });
    const addDef = () => defs.append(h('div', { class: 'row defect', style: 'display:flex;gap:6px;flex-wrap:wrap;margin:4px 0' },
      h('select', { 'data-k': 'kind' }, h('option', { value: 'sua' }, 'Sửa được'), h('option', { value: 'huy' }, 'Không sửa được')), h('input', { 'data-k': 'qty', type: 'number', min: 1, placeholder: 'Số bộ', style: 'width:80px' }),
      h('select', { 'data-k': 'criterion' }, h('option', { value: '' }, 'Tiêu chí lỗi'), crit.map(c => h('option', { value: c.code }, c.name))), h('input', { 'data-k': 'description', placeholder: 'Mô tả lỗi' }),
      h('select', { 'data-k': 'cause' }, Object.entries(f0.causes).map(([k, l]) => h('option', { value: k, selected: k === 'chua_xac_dinh' }, 'Sơ bộ: ' + l))),
      h('button', { class: 'btn', type: 'button', onclick: (e) => e.currentTarget.parentElement.remove(), 'aria-label': 'Xóa dòng lỗi' }, '×')));
    const link = h('input', { placeholder: 'https://… (ảnh / video)' });
    const f = h('form', { class: 'form-grid' },
      h('div', { class: 'kv', style: 'grid-column:1/-1' },
        ...[['Loại kiểm tra', f0.kind_label], ['Lệnh sản xuất', f0.order.code], ['Sản phẩm', `${f0.order.sku_code} · ${f0.order.sku_name}`], ['Thương hiệu', f0.order.brand || '—'], f0.order.customer ? ['Chủ hàng OEM', f0.order.customer] : null,
          ['Nhân viên sản xuất', f0.performer.name], ['BM-02 (vật tư được cấp)', f0.bm02 ? f0.bm02.code : '—'], ['BM-09 (bàn giao)', f0.report ? `${f0.report.code} · ${nf(f0.report.quantity)} bộ` : '—'], ['Mã lô sản xuất', f0.prod_lot],
          f0.rework ? ['Phiếu sửa', `${f0.rework.code} · ${f0.rework.defect_desc}`] : null, f0.lot ? ['Lô đang kiểm lại', `${f0.lot.code} · ${nf(f0.lot.qty)} bộ`] : null,
          ['Tiêu chuẩn áp dụng', f0.standard.label + (f0.locked_standard ? ' (đã lưu theo lệnh)' : '')], ['Cách lấy mẫu', f0.standard.sampling_method || '—'], ['Số bộ đang kiểm', nf(f0.base_qty)]].filter(Boolean).map(([k, v]) => h('div', {}, h('span', { class: 'muted small' }, k), h('b', {}, v)))),
      f0.standard.is_demo ? h('p', { class: 'warn', style: 'grid-column:1/-1' }, 'Tiêu chuẩn MINH HỌA (dữ liệu mẫu) — chỉ dùng thử nghiệm, không dùng cho giao dịch chính thức.') : null,
      h('div', { class: 'scroll', style: 'grid-column:1/-1' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Tiêu chí', 'Phương pháp', 'Kết quả', 'Số mẫu', 'Số đo / ghi chú', 'Vị trí đứt'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, rows.map(r => r.tr)))),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Mẫu đo / thử phá hủy không đạt → phần chưa xác định lỗi tự chuyển CÁCH LY (không được đạt, không nhập kho). Tổng các ô dưới phải bằng số đang kiểm.'),
      num('q_dat', 'Bộ đạt', 'Được nghiệm thu tiền công'), num('q_sua', 'Bộ lỗi sửa được'), num('q_huy', 'Bộ lỗi không sửa được'), num('q_mau', 'Mẫu thử phá hủy', 'Không nhập kho, không tính lỗi nhân viên'),
      f0.kind === 'lan_dau' ? num('q_cho', 'Chưa kiểm (kiểm sau)', 'Kiểm tra từng phần') : null, num('sample_qty', 'Tổng số mẫu đã lấy'),
      h('div', { class: 'muted small', style: 'grid-column:1/-1' }, 'Dòng lỗi (số bộ + nguyên nhân sơ bộ — không mặc định do nhân viên):'), defs, h('div', { style: 'grid-column:1/-1' }, btn('+ Thêm dòng lỗi', addDef)),
      fieldH('Hình ảnh / video (đường dẫn)', link), fieldH('Ghi chú', h('input', { name: 'note' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit', disabled: !f0.can_inspect }, 'Xác nhận BM-03')));
    if (!f0.can_inspect) f.prepend(h('p', { class: 'warn', style: 'grid-column:1/-1' }, 'Chỉ người kiểm tra chất lượng (vai trò QC), không phải người làm / người sửa, được xác nhận phiếu này.'));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(f));
      const results = rows.map(r => ({ code: r.c.code, ok: r.ok.value || null, n: r.n.value, values: r.v.value, location: r.loc.value }));
      const defects = [...defs.querySelectorAll('.defect')].map(x => Object.fromEntries([...x.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value])));
      const attachments = link.value.trim() ? [{ kind: /\.(mp4|mov|webm)$/i.test(link.value) || /video|youtu/i.test(link.value) ? 'video' : 'hinh_anh', title: 'Hình ảnh / video kiểm tra', url: link.value.trim() }] : [];
      const body2 = { ...src, ...v, results, defects, attachments };
      const r = await tx(f.querySelector('button[type=submit]'), '/api/quality/fg-inspections', body2, (x) => `Đã lập ${x.code} — ${(CONC4[x.conclusion] || [x.conclusion])[0]}${x.cach_ly ? ` · ${x.cach_ly} bộ cách ly` : ''}`);
      if (r) { close(); render(); }
    });
    put(body, f);
  });
}

function inspView(id) {
  openPanel('BM-03 · Chi tiết phiếu', async (body) => {
    const i = await api('/api/quality/fg-inspections/' + id);
    const print = () => { const w = window.open('', '_blank'); if (!w) return; w.document.write(`<title>${i.code}</title><body style="font-family:sans-serif">${body.innerHTML}</body>`); w.print(); };
    put(body, h('div', {}, h('div', { class: 'kv' }, [['Mã phiếu', i.code], ['Loại', i.kind_label], ['Trạng thái', i.status === 'huy' ? 'ĐÃ HỦY: ' + i.cancel_reason : 'Hiệu lực'], ['Lệnh', i.order_code], ['BM-09', i.report_code || '—'], ['BM-02', i.bm02_code || '—'],
      ['Mã lô sản xuất', i.prod_lot], ['Nhân viên', i.performer_name], ['Người kiểm tra', i.inspector_name], ['Thời gian', dt(i.inspected_at)], ['Tiêu chuẩn', i.standard_label], ['Đang kiểm', nf(i.base_qty)],
      ['Đạt', nf(i.q_dat)], ['Lỗi sửa được', nf(i.q_sua)], ['Lỗi không sửa được', nf(i.q_huy)], ['Mẫu thử hủy', nf(i.q_mau)], ['Cách ly', nf(i.q_cach_ly)], ['Chưa kiểm', nf(i.q_cho)], ['Tiền công', i.labor ? `${nf(i.labor.qty)} bộ (${i.labor.status === 'da_duyet' ? 'đã duyệt' : i.labor.status === 'tu_choi' ? 'không tính' : 'chờ duyệt'})` : 'Không phát sinh']]
      .map(([k, v]) => h('div', {}, h('span', { class: 'muted small' }, k), h('b', {}, v)))),
      i.results.length ? h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Tiêu chí', 'Kết quả', 'Mẫu', 'Số đo / ghi chú', 'Vị trí đứt'].map(x => h('th', {}, x)))),
        h('tbody', {}, i.results.map(r => h('tr', {}, h('td', {}, r.name), h('td', {}, r.ok === 'dat' ? 'Đạt' : r.ok === 'khong_dat' ? 'KHÔNG ĐẠT' : 'Không áp dụng'), h('td', {}, r.n ?? '—'), h('td', {}, r.values || r.note || ''), h('td', {}, r.location || ''))))) : null,
      i.defects.length ? h('div', {}, h('h3', {}, 'Lỗi và nguyên nhân'), h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Loại', 'Số bộ', 'Mô tả', 'Nguyên nhân sơ bộ', 'Nguyên nhân đã xác minh', ''].map(x => h('th', {}, x)))),
        h('tbody', {}, i.defects.map(d => h('tr', {}, h('td', {}, d.kind === 'sua' ? 'Sửa được' : 'Không sửa được'), h('td', { class: 'num' }, nf(d.qty)), h('td', { class: 'wrap' }, d.description || '—'), h('td', {}, d.cause_prelim_label),
          h('td', { class: 'wrap' }, d.cause_verified_label ? `${d.cause_verified_label} — ${d.verified_by_name}: ${d.verify_note}` : '—'),
          h('td', {}, !ownView() && (isRole('qc') || isRole('quan_ly_xuong') || isRole('giam_doc')) ? btn('Xác minh', () => verifyPanel(d, id)) : null)))))) : null,
      i.attachments.length ? h('p', {}, 'Đính kèm: ', i.attachments.map(a => h('a', { href: a.url || '#', target: '_blank', rel: 'noopener' }, a.title + ' '))) : null,
      h('div', { style: 'display:flex;gap:6px;margin-top:8px' }, btn('In phiếu', print), i.status === 'hieu_luc' && (isRole('giam_doc')) ? btn('Hủy / điều chỉnh phiếu', async (e) => { const reason = prompt('Lý do hủy (sau đó lập phiếu mới đúng số):'); if (reason && await tx(e.currentTarget, `/api/quality/fg-inspections/${id}/cancel`, { reason }, 'Đã hủy phiếu — số bộ trở lại chờ kiểm')) render(); }) : null),
      i.history && i.history.length > 1 ? h('div', {}, h('h3', {}, 'Lịch sử kiểm tra của bàn giao này (không ghi đè)'), h('ul', {}, i.history.map(x => h('li', {}, `${x.code} · ${x.kind_label} · đạt ${x.q_dat}, sửa ${x.q_sua}, không sửa ${x.q_huy}, mẫu ${x.q_mau}, cách ly ${x.q_cach_ly}, chờ ${x.q_cho}${x.status === 'huy' ? ' · ĐÃ HỦY' : ''}`)))) : null));
  });
}
function verifyPanel(d, inspId) {
  openPanel('Xác minh nguyên nhân lỗi', (body, close) => {
    const f = h('form', { class: 'form-grid' }, h('p', { class: 'muted small', style: 'grid-column:1/-1' }, `${nf(d.qty)} bộ · nguyên nhân sơ bộ: ${d.cause_prelim_label}. Nguyên nhân sơ bộ được giữ nguyên trong lịch sử.`),
      field('Nguyên nhân đã xác minh', select('cause', Object.entries(qMeta.causes))), fieldH('Căn cứ xác minh *', h('input', { name: 'note', required: true }), 'VD: xem video, thử lại máy, đối chiếu lô vật tư'),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Ghi nhận')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), `/api/quality/defects/${d.id}/verify`, Object.fromEntries(new FormData(f)), 'Đã ghi nhận nguyên nhân đã xác minh')) { close(); inspView(inspId); } });
    put(body, f);
  });
}

// ---------- Sửa hàng lỗi ----------
function reworkPanel(x, workers) {
  openPanel(`Giao sửa hàng lỗi · lô ${x.code}`, (body, close) => {
    const f = h('form', { class: 'form-grid' },
      field('Người sửa', select('assignee_id', (workers || []).map(w => [w.id, w.full_name]), x.performer_id)), fieldH('Số bộ cần sửa', h('input', { name: 'qty', type: 'number', min: 1, max: x.qty - x.open_rework, value: x.qty - x.open_rework })),
      fieldH('Lỗi cần sửa *', h('input', { name: 'defect_desc', required: true }), 'VD: buộc lại nút lưỡi'), fieldH('Thời hạn hoàn thành *', h('input', { name: 'due_date', type: 'date', required: true })),
      fieldH('Vật tư cấp thêm (nếu có)', h('input', { name: 'extra_materials' }), 'Cấp thêm thực tế bằng phiếu BM-02 bổ sung'),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Sau khi sửa, QC kiểm lại bằng BM-03 mới (không ghi đè phiếu cũ). Bộ đã tính công trước đó không tính lại.'),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu sửa')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/quality/reworks', { lot_id: x.id, ...Object.fromEntries(new FormData(f)) }, (r) => `Đã lập ${r.code}`)) { close(); render(); } });
    put(body, f);
  });
}
async function reworkList() {
  const rows = await api('/api/quality/reworks');
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phiếu sửa hàng lỗi'), h('span', { class: 'muted small' }, 'Nhận sửa → báo xong → QC kiểm lại')),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Lệnh', 'Lỗi cần sửa', 'Người sửa', 'Số bộ', 'Hạn', 'Trạng thái', ''].map(x => h('th', {}, x)))),
      h('tbody', {}, rows.map(w => h('tr', {}, h('td', {}, h('b', {}, w.code)), h('td', {}, w.order_code), h('td', { class: 'wrap' }, w.defect_desc + (w.extra_materials ? ' · vật tư thêm: ' + w.extra_materials : '')), h('td', {}, w.assignee_name), h('td', { class: 'num' }, nf(w.qty_done ?? w.qty)),
        h('td', {}, dmy(w.due_date), w.overdue ? h('span', { class: 'risk qua_han' }, 'Quá hạn') : null), h('td', {}, w.status_label),
        h('td', {}, w.can_receive ? btn('Ký nhận sửa', async (e) => { if (await tx(e.currentTarget, `/api/quality/reworks/${w.id}/receive`, {}, 'Đã nhận')) render(); }, true) : null,
          w.can_done ? btn('Báo đã sửa xong', () => reworkDonePanel(w), true) : null,
          ['cho_nhan', 'dang_sua'].includes(w.status) && isRole('quan_ly_xuong') ? btn('Cấp vật tư bổ sung', () => supplyPanel(w.id, render)) : null,
          w.can_cancel ? btn('Hủy', async (e) => { const reason = prompt('Lý do hủy:'); if (reason && await tx(e.currentTarget, `/api/quality/reworks/${w.id}/cancel`, { reason }, 'Đã hủy')) render(); }) : null)))))));
}
function lotDecision(x, act) {
  const lbl = act === 'scrap' ? 'Duyệt tiêu hủy' : 'Chấp nhận ngoại lệ (hàng cách ly đạt)';
  openPanel(`${lbl} · lô ${x.code}`, (body, close) => {
    const exc = act === 'exception' ? [fieldH('Phạm vi sử dụng *', h('input', { name: 'scope_use', required: true, placeholder: 'VD: hàng mẫu nội bộ' })), fieldH('Điều kiện *', h('input', { name: 'conditions', required: true })),
      h('label', {}, h('input', { type: 'checkbox', name: 'allow_sale' }), ' Được vào kho thành phẩm để bán'), h('label', {}, h('input', { type: 'checkbox', name: 'allow_labor' }), ' Được tính tiền công'),
      fieldH('Khách hàng đồng ý (hàng OEM)', h('input', { name: 'customer_consent' })),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Không chấp nhận ngoại lệ với yêu cầu an toàn / bắt buộc (lực tải, lưỡi nứt) hoặc điều khoản hợp đồng khách. Hàng ngoại lệ không tính là hàng đạt thông thường, không đổi tỷ lệ lỗi lần đầu.')] : [];
    const f = h('form', { class: 'form-grid' }, fieldH('Số bộ', h('input', { name: 'qty', type: 'number', min: 1, max: x.qty, value: x.qty })), fieldH('Lý do / căn cứ quyết định *', h('input', { name: 'reason', required: true })), ...exc,
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Chỉ giám đốc hoặc người được giám đốc ủy quyền (trong hạn mức, còn hiệu lực). Người kiểm tra / người đề xuất không tự duyệt.'),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, lbl)));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); if (act === 'exception') { v.allow_sale = !!v.allow_sale; v.allow_labor = !!v.allow_labor; } if (await tx(f.querySelector('button[type=submit]'), `/api/quality/lots/${x.id}/${act}`, v, 'Đã ghi nhận quyết định')) { close(); render(); } });
    put(body, f);
  });
}

// ---------- Kiểm tra đóng gói ----------
function packPanel(x) {
  openPanel(`Kiểm tra đóng gói · ${x.code}`, async (body, close) => {
    const d = await api('/api/quality/pack-form?packing_id=' + x.id);
    const rows = d.criteria.map(c => ({ c, ok: h('select', { required: true }, h('option', { value: '' }, '— chọn —'), h('option', { value: 'dat' }, 'Đạt'), h('option', { value: 'khong_dat' }, 'Không đạt')) }));
    const f = h('form', { class: 'form-grid' },
      h('div', { class: 'kv', style: 'grid-column:1/-1' }, [['Lệnh', d.order.code], ['Sản phẩm', `${d.order.sku_code} · ${d.order.sku_name}`], ['Thương hiệu', d.order.brand || '—'], ['Quy cách', `${d.order.pack || ''} · ${d.order.sets_per_pack} bộ/hộp`], d.order.customer ? ['Chủ hàng OEM', d.order.customer] : null,
        ['Phiếu đóng hộp ghi', `${nf(d.packing.boxes_full)} hộp · ${nf(d.packing.sets_total)} bộ`], ['Danh mục kiểm tra', d.standard]].filter(Boolean).map(([k, v]) => h('div', {}, h('span', { class: 'muted small' }, k), h('b', {}, v)))),
      fieldH('Số hộp đếm thực tế *', h('input', { name: 'boxes_counted', type: 'number', min: 0, required: true })), fieldH('Tổng số bộ đếm thực tế *', h('input', { name: 'sets_counted', type: 'number', min: 0, required: true })),
      h('table', { class: 'mini cards', style: 'grid-column:1/-1' }, h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.c.name), h('td', {}, r.ok))))),
      fieldH('Mô tả lỗi (bắt buộc nếu không đạt)', h('input', { name: 'note' })),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Không đạt: sửa bao bì / tem rồi kiểm lại — không ghi thêm sản lượng, tiền công. Sai số bộ trong hộp: hủy phiếu đóng hộp và đóng lại.'),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit', disabled: !d.can_check }, 'Xác nhận kết quả')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f));
      if (await tx(f.querySelector('button[type=submit]'), '/api/quality/pack-checks', { packing_id: x.id, ...v, results: rows.map(r => ({ code: r.c.code, ok: r.ok.value })) }, (r) => r.result === 'dat' ? `Đóng gói ĐẠT (${r.code}) — đủ điều kiện đề nghị nhập kho` : `Đóng gói KHÔNG ĐẠT (${r.code})${r.issues.length ? ': ' + r.issues.join('; ') : ''}`)) { close(); render(); } });
    put(body, f);
  });
}
async function packList(qs) {
  const rows = await api('/api/quality/pack-checks' + (qf.order_id ? '?order_id=' + qf.order_id : '')); void qs;
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Kết quả kiểm tra đóng gói'), h('span', { class: 'muted small' }, 'Kiểm bộ thẻo (BM-03) và kiểm đóng gói là hai bước riêng')),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Phiếu đóng hộp', 'Lần', 'Đếm', 'Kết quả', 'Ghi chú', 'Người kiểm', 'Thời gian'].map(x => h('th', {}, x)))),
      h('tbody', {}, rows.map(x => h('tr', {}, h('td', {}, h('b', {}, x.code)), h('td', {}, x.packing_code), h('td', { class: 'num' }, x.attempt), h('td', {}, `${nf(x.boxes_counted)} hộp · ${nf(x.sets_counted)} bộ`),
        h('td', {}, h('span', { class: 'pill ' + (x.result === 'dat' ? 'lot-ok' : 'lot-hold') }, x.result === 'dat' ? 'Đạt' : 'Không đạt')), h('td', { class: 'wrap' }, [x.note, x.results.filter(r => r.ok === 'khong_dat').map(r => r.name).join(', ')].filter(Boolean).join(' · ') || '—'),
        h('td', {}, x.inspector_name), h('td', {}, dt(x.created_at))))))));
}

async function inspList(qs) {
  const q = [qs, qf.report ? 'report_id=' + qf.report : ''].filter(Boolean).join('&');
  const rows = await api('/api/quality/fg-inspections' + (q ? '?' + q : ''));
  return h('div', {}, qf.report ? h('p', {}, btn('Xem tất cả phiếu', () => { qf.report = ''; render(); })) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phiếu BM-03 đã lập'), h('span', { class: 'muted small' }, 'Mỗi lần kiểm là một phiếu riêng; phiếu hủy vẫn giữ trong lịch sử')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Loại', 'Lệnh / BM-09', 'Nhân viên', 'Đạt', 'Sửa', 'Không sửa', 'Mẫu hủy', 'Cách ly', 'Chờ', 'Kết luận', 'Người kiểm', ''].map(x => h('th', {}, x)))),
        h('tbody', {}, rows.map(i => h('tr', { style: i.status === 'huy' ? 'opacity:.55' : '' }, h('td', {}, h('b', {}, i.code)), h('td', {}, i.kind_label), h('td', {}, `${i.order_code}${i.report_code ? ' / ' + i.report_code : ''}`), h('td', {}, i.performer_name),
          ...['q_dat', 'q_sua', 'q_huy', 'q_mau', 'q_cach_ly', 'q_cho'].map(k => h('td', { class: 'num' }, i[k] ? nf(i[k]) : '—')),
          h('td', {}, i.status === 'huy' ? h('span', { class: 'pill lot-off' }, 'Đã hủy') : h('span', { class: 'pill ' + (CONC4[i.conclusion] || ['', ''])[1] }, (CONC4[i.conclusion] || [i.conclusion])[0])), h('td', {}, i.inspector_name), h('td', {}, btn('Xem / in', () => inspView(i.id))))))))));
}

async function statsView(qs) {
  const d = await api(`/api/quality/stats?by=${qf.by}${qs ? '&' + qs : ''}`);
  const by = h('select', { onchange: (e) => { qf.by = e.target.value; render(); }, 'aria-label': 'Nhóm theo' }, [['lenh', 'Theo lệnh sản xuất'], ['nhan_vien', 'Theo nhân viên'], ['san_pham', 'Theo mã sản phẩm'], ['nhom', 'Theo nhóm sản xuất'], ['thuong_hieu', 'Theo thương hiệu'], ['thang', 'Theo tháng']]
    .map(([v, t]) => h('option', { value: v, selected: qf.by === v }, t)));
  const pct = (x) => x == null ? '—' : String(x).replace('.', ',') + '%';
  const cols = [['label', 'Nhóm'], ['thuc_lam', 'Thực làm'], ['dat_lan_dau', 'Đạt lần đầu'], ['loi_lan_dau', 'Lỗi lần đầu'], ['dat_sau_sua', 'Đạt sau sửa'], ['loai_bo', 'Loại bỏ'], ['mau_huy', 'Mẫu thử hủy'], ['cho_kiem', 'Chờ kiểm'], ['cach_ly', 'Cách ly'],
    ['du_dk_cong', 'Đủ ĐK tiền công'], ['san_luong_du_hop', 'Đủ hộp (bộ)'], ['nhap_kho', 'Thực nhập kho'], ['ty_le_hoan_thanh', 'Hoàn thành KH đạt CL'], ['ty_le_loi_lan_dau', 'Tỷ lệ lỗi lần đầu'], ['ty_le_loi_thao_tac_xac_minh', 'Lỗi thao tác đã xác minh']];
  return h('div', {}, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tỷ lệ lỗi và năng suất'), by),
    h('p', { class: 'muted small' }, `Tỷ lệ lỗi lần đầu = lỗi lần đầu / (đạt lần đầu + lỗi lần đầu). Không tính mẫu thử phá hủy và hàng chưa kiểm. Hàng sửa đạt không cộng vào sản lượng thực làm. Ngưỡng cảnh báo đã duyệt: ${d.nguong_loi}%. Tỷ lệ chung KHÔNG dùng để quy lỗi cho từng nhân viên — xem cột "lỗi thao tác đã xác minh".`),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, cols.map(([, t]) => h('th', {}, t)))),
      h('tbody', {}, d.rows.map(r => h('tr', {}, cols.map(([k]) => h('td', { class: k === 'label' ? '' : 'num', 'data-label': k, style: k === 'ty_le_loi_lan_dau' && r.vuot_nguong ? 'color:#B42318;font-weight:700' : '' },
        k.startsWith('ty_le') ? pct(r[k]) : k === 'label' ? r.label : r[k] == null ? '—' : nf(r[k]))))))))),
    await reworkList());
}

async function mineView() {
  const d = await api('/api/quality/mine');
  return h('div', {}, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Kết quả kiểm tra sản phẩm của tôi'), h('span', { class: 'muted small' }, `Số bộ được nghiệm thu tiền công: ${nf(d.labor_sets)} bộ`)),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Phiếu', 'Loại', 'Lệnh', 'Đạt', 'Lỗi sửa được', 'Lỗi không sửa được', 'Nguyên nhân', ''].map(x => h('th', {}, x)))),
      h('tbody', {}, d.inspections.map(i => h('tr', { style: i.status === 'huy' ? 'opacity:.55' : '' }, h('td', {}, i.code), h('td', {}, i.kind_label), h('td', {}, i.order_code), h('td', { class: 'num' }, nf(i.q_dat)), h('td', { class: 'num' }, nf(i.q_sua)), h('td', { class: 'num' }, nf(i.q_huy)),
        h('td', { class: 'wrap' }, i.defects.map(x => `${x.qty} bộ: ${x.cause_verified_label ? 'đã xác minh — ' + x.cause_verified_label : 'sơ bộ — ' + x.cause_prelim_label}`).join('; ') || '—'), h('td', {}, btn('Xem', () => inspView(i.id))))))))),
    await reworkList());
}

// ---------- 05 → Tiêu chuẩn chất lượng (ba nhóm) ----------
let stdCat = 'thanh_pham';
async function pageQualityStandards(root) {
  if (!qMeta) qMeta = await api('/api/quality/meta');
  const [rows, m, pm] = await Promise.all([api('/api/iqc/standards'), api('/api/iqc/meta'), api('/api/production/meta')]);
  if (stdCat === 'dau_vao') return pageIqcStandards(root, { tabs: catTabs(rows) });
  const ST = { cho_duyet: ['Chờ giám đốc ban hành', 'lot-wait'], da_duyet: ['Đang áp dụng', 'lot-ok'], ngung: ['Phiên bản cũ', 'lot-off'], tu_choi: ['Không duyệt', 'lot-hold'] };
  const list = rows.filter(s => s.category === stdCat);
  const form = () => openPanel(`Lập tiêu chuẩn ${qMeta.categories[stdCat].toLowerCase()} / phiên bản mới`, (body, close) => {
    const crit = h('div', { style: 'grid-column:1/-1' });
    const addC = (c = {}, req = false) => crit.append(h('div', { class: 'row crit', style: 'display:flex;gap:4px;flex-wrap:wrap;margin:3px 0' },
      h('input', { placeholder: 'Mã', style: 'width:60px', value: c.code || '', 'data-k': 'code', readonly: req }), h('input', { placeholder: 'Tiêu chí *', value: c.name || '', 'data-k': 'name', readonly: req }),
      h('select', { 'data-k': 'method' }, Object.entries(qMeta.methods).map(([k, l]) => h('option', { value: k, selected: c.method === k }, l))), h('input', { placeholder: 'Dụng cụ', style: 'width:110px', value: c.tool || '', 'data-k': 'tool' }),
      h('input', { placeholder: 'Đơn vị', style: 'width:60px', value: c.unit || '', 'data-k': 'unit' }), h('input', { placeholder: 'Giá trị chuẩn', style: 'width:100px', value: c.target || '', 'data-k': 'target' }), h('input', { placeholder: 'Dung sai', style: 'width:90px', value: c.tolerance || '', 'data-k': 'tolerance' }),
      h('label', { class: 'small', title: 'Lỗi ảnh hưởng công năng, độ bền, an toàn: không được chấp nhận ngoại lệ' }, h('input', { type: 'checkbox', 'data-k': 'no_exception', checked: !!c.no_exception }), ' Không chấp nhận ngoại lệ'),
      req ? h('span', { class: 'muted small' }, 'bắt buộc') : h('button', { class: 'btn', type: 'button', onclick: (e) => e.currentTarget.parentElement.remove(), 'aria-label': 'Xóa' }, '×')));
    const grp = select('product_group', [['theo', 'Thẻo'], ['truc', 'Trục'], ['phao', 'Phao']]);
    const base = () => { crit.replaceChildren(); (stdCat === 'dong_goi' ? qMeta.pack_required : grp.value === 'theo' ? qMeta.theo_required : []).forEach(c => addC(c, true)); };
    grp.addEventListener('change', base); base();
    const skus = h('select', { name: 'sku_ids', multiple: true, size: 4 }, pm.skus.filter(s => s.product_group).map(s => h('option', { value: s.id }, `${s.code} · ${s.name}`)));
    const codeSel = select('code', [['', '— Tiêu chuẩn mới —']].concat([...new Set(list.map(r => r.code))].map(c => [c, c + ' (lập phiên bản mới)'])));
    codeSel.addEventListener('change', () => { const s = list.find(r => r.code === codeSel.value && r.status === 'da_duyet') || list.find(r => r.code === codeSel.value); if (s) { f.name.value = s.name; crit.replaceChildren(); s.criteria.forEach(c => addC(c, (stdCat === 'dong_goi' ? qMeta.pack_required : s.product_group === 'theo' ? qMeta.theo_required : []).some(x => x.code === c.code))); } });
    const f = h('form', { class: 'form-grid' }, field('Mã tiêu chuẩn', codeSel), fieldH('Tên tiêu chuẩn *', h('input', { name: 'name', required: true })), field('Nhóm sản xuất', grp),
      fieldH('Mã sản phẩm áp dụng', skus, 'Không chọn = tiêu chuẩn chung của nhóm. Chọn nhiều mã tương thích = tiêu chuẩn chung cho các mã đó. Một mã = tiêu chuẩn riêng.'),
      field('Thương hiệu có quy định riêng', select('brand_id', [['', '— Không —']].concat((pm.brands || []).map(b => [b.id, b.name])))),
      h('div', { class: 'muted small', style: 'grid-column:1/-1' }, 'Tiêu chí: giá trị chuẩn, dung sai do công ty nghiên cứu, thử nghiệm rồi nhập — phần mềm không tự đặt số liệu.'), crit, h('div', { style: 'grid-column:1/-1' }, btn('+ Thêm tiêu chí riêng', () => addC())),
      fieldH('Phương pháp lấy mẫu', h('input', { name: 'sampling_method' })), fieldH('Số lượng mẫu', h('input', { name: 'sample_size', type: 'number', min: 0 })), fieldH('Tần suất kiểm tra', h('input', { name: 'frequency' }), 'VD: mỗi lần bàn giao'),
      fieldH('Hình ảnh / video hướng dẫn', h('input', { name: 'media' }), 'Các đường dẫn https://, cách nhau bằng dấu cách'), fieldH('Ngày hiệu lực', h('input', { name: 'effective_from', type: 'date' }), 'Trống = từ ngày ban hành'),
      fieldH('Ghi chú', h('input', { name: 'note' })), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Gửi giám đốc ban hành')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); v.sku_ids = [...skus.selectedOptions].map(o => Number(o.value));
      const criteria = [...crit.querySelectorAll('.crit')].map(r => Object.fromEntries([...r.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.type === 'checkbox' ? i.checked : i.value])));
      if (await tx(f.querySelector('button[type=submit]'), '/api/iqc/standards', { ...v, category: stdCat, criteria }, (r) => `Đã lập ${r.code} phiên bản ${r.version} — chờ giám đốc ban hành`)) { close(); render(); } });
    put(body, h('p', { class: 'muted small' }, 'Ban hành do giám đốc hoặc người được ủy quyền; người lập không tự ban hành. Phiên bản mới không thay tiêu chuẩn của lệnh đang thực hiện (lệnh lưu phiên bản khi duyệt).'), f);
  });
  put(root, catTabs(rows), h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tiêu chuẩn ' + qMeta.categories[stdCat].toLowerCase()), m.perms.standard ? btn('+ Lập tiêu chuẩn / phiên bản mới', form, true) : null),
    stdCat === 'dong_goi' && !list.some(s => s.status === 'da_duyet') ? h('p', { class: 'muted small' }, 'Chưa có tiêu chuẩn đóng gói ban hành: QC dùng danh mục kiểm tra theo quy định (số bộ, loại hộp, thương hiệu, mã sản phẩm, tem nhãn, ngoại quan, niêm phong).') : null),
    list.length ? null : h('p', { class: 'muted' }, 'Chưa có tiêu chuẩn.'),
    list.map(s => h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `${s.code} v${s.version} · ${s.name}`, s.is_demo ? h('span', { class: 'pill lot-hold', style: 'margin-left:6px' }, 'MINH HỌA') : null),
      h('span', {}, h('span', { class: 'pill ' + ST[s.status][1] }, ST[s.status][0]), ' ',
        s.can_decide ? btn('Ban hành', async (e) => { if (await tx(e.currentTarget, `/api/iqc/standards/${s.id}/decide`, {}, 'Đã ban hành')) render(); }, true) : null,
        s.can_decide ? btn('Không duyệt', async (e) => { const reason = prompt('Lý do không duyệt:'); if (reason && await tx(e.currentTarget, `/api/iqc/standards/${s.id}/decide`, { decision: 'tu_choi', reason }, 'Đã ghi nhận')) render(); }) : null)),
      h('p', { class: 'muted small' }, `Áp dụng: ${s.skus.length ? 'mã ' + s.skus.join(', ') : 'chung nhóm ' + (s.product_group || '—')}${s.brand_name ? ' · thương hiệu ' + s.brand_name : ''} · Lấy mẫu: ${s.sampling_method || '—'}${s.sample_size ? ' (' + s.sample_size + ' mẫu)' : ''} · Tần suất: ${s.frequency || '—'} · Hiệu lực: ${s.effective_from ? dmy(s.effective_from) : '—'} · Người lập: ${s.created_by_name || '—'} · Người ban hành: ${s.approved_by_name || '—'} · Lệnh đang lưu phiên bản này: ${s.orders_using}`),
      s.media.length ? h('p', { class: 'small' }, 'Hướng dẫn: ', s.media.map((u, k) => h('a', { href: u, target: '_blank', rel: 'noopener' }, `Tệp ${k + 1} `))) : null,
      h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Tiêu chí', 'Phương pháp', 'Dụng cụ', 'Đơn vị', 'Giá trị chuẩn', 'Dung sai', 'Ngoại lệ'].map(x => h('th', {}, x)))),
        h('tbody', {}, s.criteria.map(c => h('tr', {}, h('td', {}, c.name, c.required ? ' *' : ''), h('td', {}, qMeta.methods[c.method] || c.method || '—'), h('td', {}, c.tool || '—'), h('td', {}, c.unit || '—'), h('td', {}, c.target || 'chưa ban hành'), h('td', {}, c.tolerance || '—'), h('td', {}, c.no_exception ? 'Không được ngoại lệ' : 'Theo thẩm quyền')))))))));
}
function catTabs(rows) {
  return h('div', { class: 'tabs', role: 'tablist' }, Object.entries(qMeta.categories).map(([k, l]) => h('button', { type: 'button', role: 'tab', class: 'tab' + (stdCat === k ? ' on' : ''), onclick: () => { stdCat = k; render(); } },
    l + ` (${rows.filter(s => s.category === k).length})`)));
}
