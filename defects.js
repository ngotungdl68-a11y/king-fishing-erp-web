'use strict';
// V2.12.5 đợt 5 — 05. Chất lượng & Hao hụt → Xử lý hàng lỗi (BM-11), Hao hụt & chi phí chất lượng; 01. Tổng quan → Hồ sơ điện tử 5 tập.
// Một nguồn dữ liệu: BM-11 lấy số liệu từ BM-01 / BM-03 / kiểm đóng gói / lệnh / lô; không nhập lại. Hồ sơ chỉ trỏ tới chứng từ gốc.
// Dùng chung h(), api(), toast(), state, field(), select(), put(), render() (app.js); nf, dmy, tx, openPanel, canDo (production.js); btn, fieldH (v28.js); ab (iqc.js).

const NF = { status: 'dang_mo', view: 'phieu', source_type: '' };
let nMeta = null;
const NST_COLOR = { moi_phat_hien: '#B42318', cach_ly: '#B42318', xac_dinh_nn: '#B7791F', cho_duyet: '#B7791F', dang_xu_ly: '#1D5FA8', cho_kiem_lai: '#B7791F', hoan_tat: '#1E7B3C' };
const isR = (r) => state.me && state.me.role === r;
const row2 = (k, v) => h('div', {}, h('span', { class: 'muted small' }, k), h('b', {}, v == null || v === '' ? '—' : v));
const goDoc = (route) => h('a', { href: '#/' + route, class: 'small' }, 'Mở');
const dd = (v) => v ? dmy(String(v).slice(0, 10)) : '—';
const fm = (v) => v == null ? '—' : nf(v) + 'đ';

async function pageDefects(root) {
  if (!nMeta) nMeta = await api('/api/defects/meta');
  const tabs = [['phieu', 'Phiếu BM-11'], ['phan_bo', 'Phân bổ tiền công sửa'], ['thu_hoi', 'Thu hồi vật tư'], ['dieu_chinh', 'Điều chỉnh thành phẩm đã nhập']];
  const views = h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([k, l]) => h('button', { type: 'button', role: 'tab', class: 'tab' + (NF.view === k ? ' on' : ''), onclick: () => { NF.view = k; render(); } }, l)));
  const head = h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Xử lý hàng không phù hợp (BM-11)'),
    h('span', { class: 'muted small' }, 'Phát hiện → cách ly → xác định nguyên nhân → duyệt phương án → xử lý → kiểm lại → hoàn tất. Một phiếu xử lý được nhiều phương án, tổng số phải khớp, không xử lý trùng.')));
  if (NF.view === 'phan_bo') return put(root, head, views, await splitList());
  if (NF.view === 'thu_hoi') return put(root, head, views, await recoveryList());
  if (NF.view === 'dieu_chinh') return put(root, head, views, await adjustList());
  return put(root, head, views, await ncrList());
}

async function ncrList() {
  const qs = [NF.status ? 'status=' + NF.status : '', NF.source_type ? 'source_type=' + NF.source_type : ''].filter(Boolean).join('&');
  const d = await api('/api/defects' + (qs ? '?' + qs : ''));
  const chip = (k, l, n, c) => h('button', { type: 'button', class: 'kpi' + (NF.status === k ? ' on' : ''), style: 'text-align:left;cursor:pointer', onclick: () => { NF.status = k; render(); } }, h('span', { class: 'muted small' }, l), h('b', { style: n && c ? 'color:' + c : '' }, nf(n)));
  const open = Object.entries(d.counts).filter(([k]) => k !== 'hoan_tat').reduce((a, [, v]) => a + v, 0);
  const chips = h('div', { class: 'kpis' }, chip('dang_mo', 'Đang mở (chưa hoàn tất)', open, '#B42318'), Object.entries(nMeta.status).map(([k, l]) => chip(k, l, d.counts[k] || 0, NST_COLOR[k])),
    h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, 'Quá hạn xử lý'), h('b', { style: d.overdue ? 'color:#B42318' : '' }, nf(d.overdue))));
  const src = h('select', { 'aria-label': 'Nguồn phát hiện', onchange: (e) => { NF.source_type = e.target.value; render(); } }, h('option', { value: '' }, 'Nguồn phát hiện: tất cả'),
    Object.entries(nMeta.source).map(([k, l]) => h('option', { value: k, selected: NF.source_type === k }, l)));
  const tools = h('div', { class: 'filters' }, src, d.perms.create ? btn('Lập BM-11 (phát hiện ngoài BM-01 / BM-03)', () => newNcrPanel(), true) : null);
  return h('div', {}, h('section', { class: 'card' }, chips, tools),
    h('section', { class: 'card' }, h('div', { class: 'scroll' }, h('table', { class: 'cards' },
      h('thead', {}, h('tr', {}, ['Mã phiếu', 'Nguồn', 'Mặt hàng', 'Lệnh', 'Người làm', 'Số lỗi', 'Còn chờ xử lý', 'Người phụ trách / hạn', 'Trạng thái'].map(x => h('th', {}, x)))),
      h('tbody', {}, d.rows.length ? d.rows.map(n => h('tr', { style: 'cursor:pointer', onclick: () => ncrPanel(n.id) },
        h('td', { 'data-label': 'Mã phiếu' }, h('b', {}, n.code)), h('td', { 'data-label': 'Nguồn' }, n.source_label, n.source_code ? h('div', { class: 'muted small' }, n.source_code) : null),
        h('td', { 'data-label': 'Mặt hàng', class: 'wrap' }, `${n.item.code || ''} ${n.item.name ? '· ' + n.item.name : ''}`), h('td', { 'data-label': 'Lệnh' }, n.order_code || '—'), h('td', { 'data-label': 'Người làm' }, n.performer_name || '—'),
        h('td', { class: 'num', 'data-label': 'Số lỗi' }, nf(n.defect_qty)), h('td', { class: 'num', 'data-label': 'Còn chờ xử lý' }, nf(n.q.open + n.q.in_progress)),
        h('td', { 'data-label': 'Phụ trách / hạn' }, n.owner_name || h('span', { class: 'risk qua_han' }, 'Chưa có người phụ trách'), n.due_date ? h('div', { class: 'muted small' }, 'Hạn ' + dmy(n.due_date)) : null, n.overdue ? h('span', { class: 'risk qua_han' }, 'Quá hạn') : null),
        h('td', { 'data-label': 'Trạng thái' }, h('b', { style: 'color:' + (NST_COLOR[n.status] || '') }, n.status_label))))
        : h('tr', {}, h('td', { colspan: 9, class: 'muted' }, 'Không có phiếu ở trạng thái này.')))))));
}

// ---------- Lập BM-11 tay ----------
function newNcrPanel() {
  openPanel('Lập phiếu xử lý hàng không phù hợp (BM-11)', async (body, close) => {
    const pm = await api('/api/production/meta');
    const f = h('form', { class: 'form-grid' },
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Dùng khi phát hiện ngoài phiếu kiểm tra (kho, khách phản ánh, sản xuất…). Hàng lỗi phát hiện khi lập BM-01 / BM-03 / kiểm đóng gói đã tự có BM-11 — không lập lại.'),
      fieldH('Mã lệnh (nếu có)', h('input', { name: 'order_code', placeholder: 'LSX-…' })),
      field('Lô vật tư (nếu là lỗi vật tư)', select('material_lot_id', [['', '— không —'], ...nMeta.material_lots.map(l => [l.id, `${l.lot_no} · ${l.material_code}`])], '')),
      field('Mã sản phẩm', select('sku_id', [['', '— theo lệnh —'], ...pm.skus.map(s => [s.id, `${s.code} · ${s.name}`])], '')),
      field('Loại lỗi', select('defect_type', Object.entries(nMeta.defect_type), 'khac')),
      fieldH('Số lượng bị ảnh hưởng', h('input', { name: 'affected_qty', type: 'number', min: 0, step: 'any' })),
      fieldH('Số lượng lỗi thực tế', h('input', { name: 'defect_qty', type: 'number', min: 0, step: 'any' })),
      field('Nguyên nhân sơ bộ', select('cause_prelim', [['', '— chưa rõ —'], ...Object.entries(nMeta.causes)], '')),
      fieldH('Nơi để hàng lỗi', h('input', { name: 'location', placeholder: 'Kệ / khu cách ly' })),
      h('label', { class: 'field', style: 'grid-column:1/-1' }, h('span', {}, 'Mô tả lỗi và bằng chứng *'), h('textarea', { name: 'description', required: true, rows: 3 })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu')));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(f));
      if (v.order_code) { const o = await api('/api/production/orders?q=' + encodeURIComponent(v.order_code)).catch(() => null); const hit = o && (o.items || o.rows || []).find(x => x.code === v.order_code.trim()); if (!hit) return toast('Không tìm thấy lệnh ' + v.order_code, true); v.order_id = hit.id; }
      delete v.order_code; for (const k of Object.keys(v)) if (v[k] === '') delete v[k];
      const r = await tx(f.querySelector('button[type=submit]'), '/api/defects', v, (r) => 'Đã lập ' + r.code); if (r) { close(); render(); ncrPanel(r.id); }
    });
    put(body, f);
  });
}

// ---------- Chi tiết BM-11 ----------
function ncrPanel(id) {
  openPanel('Phiếu xử lý hàng không phù hợp (BM-11)', async (body, close) => {
    const load = async () => {
      const n = await api('/api/defects/' + id), P = n.perms || {}, q = n.q;
      const reload = () => { load(); render(); };
      const info = h('div', { class: 'kv' }, row2('Mã phiếu', n.code), row2('Trạng thái', n.status_label + (n.overdue ? ' · QUÁ HẠN' : '')), row2('Nguồn phát hiện', n.source_label + (n.source_code ? ' · ' + n.source_code : '')),
        row2('Thời điểm phát hiện', dd(n.detected_at) + ' ' + String(n.detected_at || '').slice(11, 16)), row2('Người phát hiện', n.detected_by_name), row2('Mặt hàng', `${n.item.code || ''} ${n.item.name || ''}`),
        row2('Lệnh sản xuất', n.order_code), row2('Lô sản xuất', n.prod_lot), row2('Lô vật tư', n.material_lot), row2('Nhân viên thực hiện', n.performer_name), row2('Máy', n.machine),
        row2('Số lượng bị ảnh hưởng', nf(n.affected_qty)), row2('Số lượng lỗi thực tế', nf(n.defect_qty)), row2('Loại lỗi', n.defect_type_label),
        row2('Nguyên nhân sơ bộ', n.cause_prelim_label), row2('Nguyên nhân đã xác minh', n.cause_verified_label ? n.cause_verified_label + (n.cause_note ? ' — ' + n.cause_note : '') : null),
        row2('Phạm vi cách ly', n.scope_note), row2('Nơi để hàng lỗi', n.location), row2('Người phụ trách', n.owner_name), row2('Thời hạn xử lý', dmy(n.due_date)),
        row2('Phương án đề xuất', n.proposal), row2('Kết quả thực tế', n.result_note), row2('Kết luận', n.conclusion));
      const desc = h('p', { class: 'wrap' }, h('b', {}, 'Mô tả lỗi và bằng chứng: '), n.description || '—', n.source_doc ? h('span', {}, ' · chứng từ gốc ', h('a', { href: '#/' + n.source_doc.route, onclick: close }, n.source_doc.code)) : null);
      const qtab = h('div', { class: 'kpis' }, [['Số lỗi', q.defect], ['Chưa có phương án', q.open], ['Đang xử lý', q.in_progress], ['Đã xử lý xong', q.resolved_total], ['Đang giữ (cách ly mở rộng)', q.held]]
        .map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v)))),
        h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, 'Khớp tổng số'), h('b', { style: 'color:' + (q.balanced ? '#1E7B3C' : '#B42318') }, q.balanced ? 'Khớp' : 'Chưa khớp')));
      const byKind = Object.entries(q.resolved || {}).filter(([, v]) => v).map(([k, v]) => `${nMeta.actions[k].label}: ${nf(v)}`).join(' · ');

      // Phương án xử lý (8 loại)
      const actRows = n.actions.map(a => h('tr', {}, h('td', {}, h('b', {}, a.kind_label), a.decision && a.decision.scope_use ? h('div', { class: 'muted small' }, `Phạm vi: ${a.decision.scope_use} · Điều kiện: ${a.decision.conditions} · ${a.decision.allow_sale ? 'Được vào kho bán' : 'Không vào kho bán'} · ${a.decision.allow_labor ? 'Có tính công' : 'Không tính công'}`) : null),
        h('td', { class: 'num' }, nf(a.qty)), h('td', { class: 'num' }, nf(a.qty_done || 0)), h('td', { class: 'wrap' }, a.note || ''), h('td', {}, a.proposed_by_name), h('td', {}, a.status_label, a.approved_by_name ? h('div', { class: 'muted small' }, a.approved_by_name) : null),
        h('td', {}, a.can_decide ? h('div', { style: 'display:flex;gap:6px' },
          btn('Duyệt', async (e) => { if (await tx(e.currentTarget, `/api/defects/actions/${a.id}/decide`, { note: prompt('Ý kiến phê duyệt (không bắt buộc):') || '' }, 'Đã duyệt phương án')) reload(); }, true),
          btn('Không duyệt', async (e) => { const r = prompt('Lý do không duyệt:'); if (r && await tx(e.currentTarget, `/api/defects/actions/${a.id}/decide`, { decision: 'tu_choi', note: r }, 'Đã ghi không duyệt')) reload(); })) : null)));
      const actions = h('section', {}, h('h3', {}, 'Phương án xử lý'), byKind ? h('p', { class: 'muted small' }, 'Đã xử lý: ' + byKind) : null,
        h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Phương án', 'Số lượng', 'Đã xong', 'Ghi chú', 'Người đề xuất', 'Trạng thái', ''].map(x => h('th', {}, x)))),
          h('tbody', {}, actRows.length ? actRows : h('tr', {}, h('td', { colspan: 7, class: 'muted' }, 'Chưa có phương án.'))))),
        P.manage && q.open > 0 ? btn('Đề xuất phương án', () => actionPanel(n, reload), true) : null);

      const lots = n.lots.length ? h('section', {}, h('h3', {}, 'Hàng lỗi theo lô'), h('table', { class: 'mini cards' }, h('tbody', {}, n.lots.map(l => h('tr', {}, h('td', {}, l.code), h('td', {}, l.qc_label || l.qc_status), h('td', { class: 'num' }, nf(l.qty) + ' bộ'), h('td', {}, l.open_rework ? `Đang sửa ${nf(l.open_rework)}` : '')))))) : null;
      const reworks = n.reworks.length ? h('section', {}, h('h3', {}, 'Phiếu sửa'), h('table', { class: 'mini cards' }, h('tbody', {}, n.reworks.map(w => h('tr', {}, h('td', {}, w.code), h('td', {}, w.assignee_name), h('td', { class: 'num' }, nf(w.qty_done ?? w.qty)), h('td', {}, w.status_label),
        h('td', {}, ['cho_nhan', 'dang_sua'].includes(w.status) && isR('quan_ly_xuong') ? btn('Cấp vật tư bổ sung', () => supplyPanel(w.id, reload)) : null)))))) : null;
      const holds = n.holds.length ? h('section', {}, h('h3', {}, 'Cách ly mở rộng / khóa xuất bán'), h('table', { class: 'mini cards' }, h('tbody', {}, n.holds.map(x => h('tr', {},
        h('td', {}, { wip_lot: 'Lô sản phẩm', packing: 'Hộp đã đóng chưa nhập', fg_stock: 'Thành phẩm trong kho (khóa bán)', material_lot: 'Lô vật tư', delivered: 'Đã giao khách (cảnh báo truy xuất)' }[x.kind] || x.kind, x.ref_code ? ' ' + x.ref_code : ''),
        h('td', { class: 'num' }, nf(x.qty)), h('td', {}, { dang_giu: 'Đang giữ', da_giai_phong: 'Đã giải phóng', da_xu_ly: 'Đã xử lý', da_truy_xuat: 'Đã truy xuất xong' }[x.status] || x.status, x.released_by_name ? h('div', { class: 'muted small' }, x.released_by_name) : null),
        h('td', {}, x.status === 'dang_giu' ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' },
          x.kind === 'delivered' ? btn('Đã truy xuất, báo khách', async (e) => { const note = prompt('Kết quả truy xuất / liên hệ khách:'); if (note && await tx(e.currentTarget, `/api/defects/holds/${x.id}/trace-done`, { note }, 'Đã ghi nhận')) reload(); })
            : btn('Giải phóng (hàng không bị ảnh hưởng)', async (e) => { const note = prompt('Căn cứ giải phóng (kết quả kiểm lại…):'); if (note && await tx(e.currentTarget, `/api/defects/holds/${x.id}/release`, { note }, 'Đã giải phóng')) reload(); }),
          x.kind === 'fg_stock' ? btn('Loại bỏ (điều chỉnh giảm tồn)', async (e) => { const reason = prompt('Lý do loại bỏ (cần thẩm quyền tiêu hủy):'); if (reason && await tx(e.currentTarget, `/api/defects/holds/${x.id}/scrap`, { reason }, 'Đã lập điều chỉnh giảm tồn')) reload(); }) : null) : null)))))) : null;
      const srs = (n.supplier_returns || []).length ? h('section', {}, h('h3', {}, 'Trả / đổi hàng nhà cung cấp và công nợ'),
        h('p', { class: 'muted small' }, 'Công nợ chỉ thay đổi khi kế toán đối soát có căn cứ (11 → Công nợ đối tác). Phiếu "chờ đổi hàng" hoàn tất khi kế toán xác nhận đã nhận hàng đổi.'),
        h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Phiếu trả hàng', 'Nhà cung cấp', 'Số lượng', 'Hình thức', 'Trạng thái', 'Công nợ', ''].map(x => h('th', {}, x)))),
          h('tbody', {}, n.supplier_returns.map(r => h('tr', {}, h('td', {}, h('b', {}, r.code)), h('td', {}, r.supplier_name || '—'), h('td', { class: 'num' }, nf(r.qty)), h('td', {}, r.settlement_label), h('td', {}, r.status_label, r.replace_ref ? h('div', { class: 'muted small' }, 'Phiếu nhập hàng đổi: ' + r.replace_ref) : null),
            h('td', {}, r.ledger ? 'Đã ghi giảm công nợ' : 'Chưa ghi'), h('td', {}, h('a', { href: '#/dt-cong-no', onclick: close }, 'Mở công nợ'))))))) : null;
      const recs = n.recoveries.length ? h('section', {}, h('h3', {}, 'Phiếu thu hồi vật tư'), n.recoveries.map(r => recoveryCard(r, reload))) : null;

      const upd = P.manage ? h('details', {}, h('summary', {}, 'Cập nhật người phụ trách, hạn, nơi để, nguyên nhân'), (() => {
        const f = h('form', { class: 'form-grid' },
          field('Người phụ trách', select('owner_id', [['', '—'], ...nMeta.people.map(p => [p.id, p.full_name])], n.owner_id || '')),
          fieldH('Thời hạn xử lý', h('input', { name: 'due_date', type: 'date', value: n.due_date || '' })),
          fieldH('Nơi để hàng lỗi', h('input', { name: 'location', value: n.location || '' })),
          fieldH('Phương án đề xuất (ghi chú)', h('input', { name: 'proposal', value: n.proposal || '' })),
          P.verify ? field('Nguyên nhân đã xác minh', select('cause_verified', [['', '— chưa xác minh —'], ...Object.entries(nMeta.causes)], n.cause_verified || '')) : null,
          P.verify ? fieldH('Căn cứ xác minh', h('input', { name: 'cause_note', value: n.cause_note || '' })) : null,
          h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lưu')));
        f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); for (const k of Object.keys(v)) if (v[k] === '' && !n[k]) delete v[k]; if (await tx(f.querySelector('button[type=submit]'), `/api/defects/${n.id}/update`, v, 'Đã cập nhật')) reload(); });
        return f;
      })()) : null;
      const scope = P.scope ? h('details', {}, h('summary', {}, 'Mở rộng phạm vi cách ly (truy xuất)'), scopeForm(n, reload)) : null;
      const closeBox = P.close ? h('details', {}, h('summary', {}, 'Kết luận và đóng phiếu'), (() => {
        const f = h('form', { class: 'form-grid' }, fieldH('Kết quả thực tế', h('input', { name: 'result_note', value: n.result_note || '' })), fieldH('Kết luận *', h('input', { name: 'conclusion', required: true })),
          h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Chỉ đóng khi toàn bộ hàng lỗi đã có kết quả, không còn phương án chờ duyệt, hàng cách ly mở rộng đã giải phóng / xử lý và tổng số khớp.'),
          h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Đóng phiếu')));
        f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), `/api/defects/${n.id}/close`, Object.fromEntries(new FormData(f)), 'Đã hoàn tất phiếu')) reload(); });
        return f;
      })()) : null;
      const hist = h('details', {}, h('summary', {}, `Lịch sử (${n.history.length})`), h('table', { class: 'mini' }, h('tbody', {}, n.history.map(x => h('tr', {}, h('td', {}, dd(x.at) + ' ' + String(x.at).slice(11, 16)), h('td', {}, x.username), h('td', {}, x.action), h('td', { class: 'wrap small' }, x.reason || ''))))));
      put(body, info, desc, qtab, actions, lots, reworks, holds, recs, srs, upd, scope, closeBox, hist);
    };
    await load();
  });
}

function actionPanel(n, done) {
  openPanel(`Đề xuất phương án · ${n.code}`, (body, close) => {
    const allowed = { bm03: ['sua_chua', 'phan_loai_lai', 'thu_hoi_vat_tu', 'chap_nhan_ngoai_le', 'loai_bo', 'tiep_tuc_cach_ly'], bm01: ['tra_ncc', 'cho_doi_hang', 'phan_loai_lai', 'loai_bo', 'tiep_tuc_cach_ly'], dong_goi: ['sua_chua', 'phan_loai_lai'] }[n.source_type] || Object.keys(nMeta.actions);
    const kind = select('kind', allowed.map(k => [k, nMeta.actions[k].label]), allowed[0]);
    const who = h('p', { class: 'muted small', style: 'grid-column:1/-1' });
    const exc = h('div', { class: 'form-grid', style: 'grid-column:1/-1;display:none' },
      fieldH('Phạm vi sử dụng *', h('input', { name: 'scope_use', placeholder: 'VD: hàng mẫu nội bộ' })), fieldH('Điều kiện *', h('input', { name: 'conditions' })),
      h('label', {}, h('input', { type: 'checkbox', name: 'allow_sale' }), ' Được vào kho thành phẩm để bán'), h('label', {}, h('input', { type: 'checkbox', name: 'allow_labor' }), ' Được tính tiền công'),
      fieldH('Khách hàng đồng ý (hàng OEM)', h('input', { name: 'customer_consent', placeholder: 'Số văn bản / email đồng ý của khách' })),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Không chấp nhận ngoại lệ với yêu cầu bắt buộc, an toàn (lực tải, lưỡi nứt…) hoặc điều khoản hợp đồng khách hàng chưa có khách đồng ý bằng văn bản. Hàng ngoại lệ không thành hàng đạt thông thường và không làm thay đổi tỷ lệ lỗi lần đầu.'));
    const QCL = [['loi', 'Lỗi không sửa được'], ['lam_lai', 'Lỗi sửa được'], ['tam_giu', 'Cách ly chờ kết luận']];
    const recl = h('div', { class: 'form-grid', style: 'grid-column:1/-1;display:none' }, field('Phân loại từ', select('from_qc', QCL, 'loi')), field('Sang', select('to_qc', QCL, 'lam_lai')));
    const due = h('div', { class: 'form-grid', style: 'grid-column:1/-1;display:none' }, fieldH('Thời hạn kết luận mới *', h('input', { name: 'due_date', type: 'date' })));
    const extra = h('div', { style: 'grid-column:1/-1' }, recl, due);
    const sync = () => { who.textContent = 'Thẩm quyền: ' + nMeta.actions[kind.value].who; exc.style.display = kind.value === 'chap_nhan_ngoai_le' ? 'grid' : 'none'; recl.style.display = kind.value === 'phan_loai_lai' && n.source_type !== 'bm01' ? 'grid' : 'none'; due.style.display = kind.value === 'tiep_tuc_cach_ly' ? 'grid' : 'none'; };
    kind.addEventListener('change', sync);
    const f = h('form', { class: 'form-grid' }, field('Phương án', kind), fieldH('Số lượng *', h('input', { name: 'qty', type: 'number', min: 0.001, step: 'any', max: n.q.open, value: n.q.open, required: true }), `Còn ${nf(n.q.open)} chưa có phương án`),
      fieldH('Lý do / căn cứ *', h('input', { name: 'note', required: true })), who, exc, extra,
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Gửi đề xuất')));
    sync();
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(f)); v.allow_sale = !!v.allow_sale; v.allow_labor = !!v.allow_labor;
      if (await tx(f.querySelector('button[type=submit]'), `/api/defects/${n.id}/actions`, v, 'Đã gửi đề xuất — chờ người có thẩm quyền duyệt')) { close(); done(); }
    });
    put(body, f);
  });
}

function scopeForm(n, done) {
  const box = h('div', {});
  const f = h('form', { class: 'form-grid' },
    h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Chọn tiêu chí để truy xuất hàng có thể bị ảnh hưởng. Xem trước rồi mới áp dụng; hệ thống không tự cách ly lô không liên quan, không xóa giao dịch, không đảo tồn, không trừ công.'),
    field('Lô vật tư', select('material_lot_id', [['', '—'], ...nMeta.material_lots.map(l => [l.id, `${l.lot_no} · ${l.material_code}`])], n.material_lot_id || '')),
    fieldH('Lô sản xuất / mã lệnh', h('input', { name: 'prod_lots', placeholder: 'Mã bàn giao hoặc mã lệnh, cách nhau dấu phẩy' })),
    field('Nhân viên', select('performer_id', [['', '—'], ...nMeta.people.map(p => [p.id, p.full_name])], '')),
    fieldH('Ca', h('input', { name: 'shift' })), fieldH('Máy', h('input', { name: 'machine' })),
    fieldH('Từ ngày', h('input', { name: 'date_from', type: 'date' })), fieldH('Đến ngày', h('input', { name: 'date_to', type: 'date' })),
    field('Phiên bản tiêu chuẩn', select('standard_id', [['', '—'], ...nMeta.standards.map(s => [s.id, `${s.code} v${s.version}`])], '')),
    fieldH('Thông số máy', h('input', { name: 'machine_params' })),
    h('div', { style: 'display:flex;gap:6px;align-items:flex-end' }, h('button', { class: 'btn', type: 'submit' }, 'Xem trước phạm vi')));
  const crit = () => { const v = Object.fromEntries(new FormData(f)); for (const k of Object.keys(v)) if (v[k] === '') delete v[k]; return v; };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const t = await api(`/api/defects/${n.id}/scope/preview`, { method: 'POST', body: crit() }), T = t.totals;
      put(box, h('div', { class: 'kpis' }, [['Lệnh liên quan', t.orders.length], ['Sản phẩm chưa đóng hộp', T.san_pham_chua_dong_hop], ['Đã đóng hộp chưa nhập', T.da_dong_hop_chua_nhap], ['Trong kho (sẽ khóa bán)', T.trong_kho], ['Đã giao khách (cảnh báo)', T.da_giao]]
        .map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v))))),
        h('p', { class: 'small' }, 'Lệnh: ', t.orders.map(o => `${o.code}${o.issued_from_lot ? ` (dùng ${nf(o.issued_from_lot)} từ lô)` : ''}`).join(', ') || '—'),
        t.delivered.length ? h('p', { class: 'small' }, 'Đã giao: ', t.delivered.map(d => `${d.code} · ${d.customer} · ${nf(d.qty)}`).join('; ')) : null,
        btn('Áp dụng cách ly theo phạm vi này', async (ev) => { if (await tx(ev.currentTarget, `/api/defects/${n.id}/scope/apply`, crit(), 'Đã cách ly và khóa xuất bán số hàng trong phạm vi')) done(); }, true));
    } catch (err) { toast(err.message, true); }
  });
  return h('div', {}, f, box);
}

function supplyPanel(reworkId, done) {
  openPanel('Cấp vật tư bổ sung để sửa hàng', async (body, close) => {
    const d = await api(`/api/defects/reworks/${reworkId}/supply-form`);
    const inputs = d.lines.map(l => ({ l, i: h('input', { type: 'number', min: 0, step: 'any', 'aria-label': 'Số cấp ' + l.code }) }));
    const f = h('form', { class: 'form-grid' },
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, `Phiếu sửa ${d.rework.code} · lệnh ${d.order_code} · ${nf(d.rework.qty)} bộ. Nếu anh/chị đang giữ đủ vật tư: lập BM-02 bổ sung cho người sửa. Nếu không: gửi yêu cầu kho cấp bổ sung (BM-01A). Không trừ kho hai lần; chi phí vào lệnh và báo cáo chi phí lỗi.`),
      h('table', { class: 'mini cards', style: 'grid-column:1/-1' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Nhu cầu theo định mức', 'Anh/chị đang giữ', 'Người sửa đang giữ', 'Số cấp thêm'].map(x => h('th', {}, x)))),
        h('tbody', {}, inputs.map(({ l, i }) => h('tr', {}, h('td', {}, `${l.code} · ${l.name}`), h('td', { class: 'num' }, `${nf(l.need)} ${l.unit}`), h('td', { class: 'num' }, nf(l.mine)), h('td', { class: 'num' }, nf(l.repairer)), h('td', {}, i))))),
      fieldH('Lý do *', h('input', { name: 'reason', required: true })), fieldH('Giải trình nếu vượt nhu cầu', h('input', { name: 'over_reason' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit', disabled: !d.can_supply }, 'Lập phiếu cấp bổ sung')));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(f));
      const r = await tx(f.querySelector('button[type=submit]'), `/api/defects/reworks/${reworkId}/supply`, { ...v, lines: inputs.map(({ l, i }) => ({ material_id: l.material_id, qty: Number(i.value) || 0 })) }, (r) => `Đã lập ${r.kind === 'bm02' ? 'BM-02 bổ sung' : 'yêu cầu kho cấp bổ sung'} ${r.code}`);
      if (r) { close(); done && done(); }
    });
    put(body, f);
  });
}

// Báo đã sửa xong: số bộ + vật tư đã dùng (trừ vào sổ người sửa, không trừ kho lần hai)
function reworkDonePanel(w) {
  openPanel(`Báo đã sửa xong · ${w.code}`, async (body, close) => {
    const d = await api(`/api/defects/reworks/${w.id}/supply-form`);
    const inputs = d.lines.filter(l => l.repairer > 0).map(l => ({ l, i: h('input', { type: 'number', min: 0, max: l.repairer, step: 'any', 'aria-label': 'Đã dùng ' + l.code }) }));
    const f = h('form', { class: 'form-grid' }, fieldH('Số bộ đã sửa xong *', h('input', { name: 'qty_done', type: 'number', min: 1, max: w.qty, value: w.qty, required: true })),
      inputs.length ? h('table', { class: 'mini cards', style: 'grid-column:1/-1' }, h('thead', {}, h('tr', {}, ['Vật tư đang giữ', 'Số đang giữ', 'Đã dùng để sửa'].map(x => h('th', {}, x)))),
        h('tbody', {}, inputs.map(({ l, i }) => h('tr', {}, h('td', {}, `${l.code} · ${l.name}`), h('td', { class: 'num' }, `${nf(l.repairer)} ${l.unit}`), h('td', {}, i))))) : h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Không có vật tư nào trong sổ của anh/chị cho lệnh này.'),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Sửa không cộng thêm sản lượng. QC sẽ kiểm lại bằng BM-03 mới.'),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Báo đã sửa xong')));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(f));
      if (await tx(f.querySelector('button[type=submit]'), `/api/quality/reworks/${w.id}/done`, { ...v, materials: inputs.map(({ l, i }) => ({ material_id: l.material_id, used: Number(i.value) || 0 })).filter(x => x.used > 0) }, 'Đã báo — chờ QC kiểm lại')) { close(); render(); }
    });
    put(body, f);
  });
}

// ---------- Thu hồi vật tư ----------
function recoveryCard(r, done) {
  const lines = h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Dự kiến', 'Thực tế', 'Đạt', 'Không đạt', 'Thiếu', 'Phiếu nhập', ''].map(x => h('th', {}, x)))),
    h('tbody', {}, r.lines.map(l => h('tr', {}, h('td', {}, `${l.code} · ${l.name}`, l.no_reuse ? h('div', { class: 'muted small' }, 'Không tái sử dụng') : null), h('td', { class: 'num' }, `${nf(l.expected)} ${l.unit}`), h('td', { class: 'num' }, nf(l.actual)),
      h('td', { class: 'num' }, l.q_dat == null ? '—' : nf(l.q_dat)), h('td', { class: 'num' }, l.q_khong_dat == null ? '—' : nf(l.q_khong_dat)), h('td', { class: 'num' }, nf(l.missing)),
      h('td', {}, l.move_code ? `${l.move_code} (${l.move_status === 'cho_ky_nhan' ? 'chờ kho ký' : 'đã nhận'})` : '—'),
      h('td', {}, l.bad_status === 'cho_xu_ly' ? btn('Loại bỏ phần không đạt', async (e) => { const reason = prompt('Lý do loại bỏ (cần thẩm quyền tiêu hủy):'); if (reason && await tx(e.currentTarget, `/api/defects/recovery-lines/${l.id}/dispose`, { reason }, 'Đã ghi loại bỏ')) done(); }) : l.bad_status === 'da_loai_bo' ? 'Đã loại bỏ' : null)))));
  return h('div', { class: 'card', style: 'margin:6px 0' }, h('div', { class: 'card-head' }, h('b', {}, `${r.code} · ${nf(r.sets)} bộ tháo từ lô ${r.lot_code || ''}`), h('span', { class: 'muted small' }, `${r.status_label} · người tháo ${r.performer_name || '—'}${r.qc_name ? ' · QC ' + r.qc_name : ''}`)),
    lines, r.can_qc ? btn('QC kiểm vật tư thu hồi', () => recoveryQcPanel(r, done), true) : null);
}
function recoveryQcPanel(r, done) {
  openPanel(`Kiểm vật tư thu hồi · ${r.code}`, (body, close) => {
    const rows = r.lines.map(l => ({ l, ok: h('input', { type: 'number', min: 0, max: l.actual, step: 'any', value: l.no_reuse ? 0 : '' }), ng: h('input', { type: 'number', min: 0, max: l.actual, step: 'any', value: l.no_reuse ? l.actual : '' }), note: h('input', {}) }));
    const f = h('form', { class: 'form-grid' },
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Đạt + không đạt phải bằng số thực tế thu hồi. Vật tư không được tái sử dụng (dây thẻo đã cắt, xoăn, dập) ghi toàn bộ là không đạt. Phần đạt chuyển kho bằng phiếu nhập, thủ kho ký nhận mới vào tồn.'),
      h('table', { class: 'mini cards', style: 'grid-column:1/-1' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Thực tế', 'Đạt', 'Không đạt', 'Ghi chú'].map(x => h('th', {}, x)))),
        h('tbody', {}, rows.map(x => h('tr', {}, h('td', {}, x.l.code), h('td', { class: 'num' }, nf(x.l.actual)), h('td', {}, x.ok), h('td', {}, x.ng), h('td', {}, x.note))))),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Xác nhận kết quả kiểm')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), `/api/defects/recoveries/${r.id}/qc`, { lines: rows.map(x => ({ line_id: x.l.id, q_dat: Number(x.ok.value) || 0, q_khong_dat: Number(x.ng.value) || 0, note: x.note.value })) }, 'Đã ghi kết quả — chờ kho ký nhận phần đạt')) { close(); done(); } });
    put(body, f);
  });
}
async function recoveryList() {
  const rows = await api('/api/defects/recoveries');
  const canNew = isR('quan_ly_xuong') || isR('giam_doc');
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phiếu thu hồi vật tư'), h('span', { class: 'muted small' }, 'Tháo bộ lỗi không sửa được (phương án đã duyệt) → QC kiểm vật tư thu hồi → kho ký nhận phần đạt')),
    canNew ? btn('Lập phiếu thu hồi', () => recoveryNewPanel(), true) : null,
    rows.length ? rows.map(r => recoveryCard(r, render)) : h('p', { class: 'muted' }, 'Chưa có phiếu thu hồi.'));
}
function recoveryNewPanel() {
  openPanel('Lập phiếu thu hồi vật tư', async (body, close) => {
    const board = await api('/api/quality/board');
    const lots = Object.values(board.buckets || {}).flat().filter(x => x.type === 'lot' && x.qc_status === 'loi');
    if (!lots.length) return put(body, h('p', { class: 'muted' }, 'Không có lô lỗi không sửa được đang chờ xử lý.'));
    const lotSel = select('lot_id', lots.map(l => [l.id, `${l.code} · ${l.order_code} · ${nf(l.qty)} bộ`]), lots[0].id);
    const linesBox = h('div', { style: 'grid-column:1/-1' }); let form = null;
    const loadForm = async () => {
      form = await api('/api/defects/recovery-form?lot_id=' + lotSel.value);
      form._inputs = form.lines.map(l => ({ l, i: h('input', { type: 'number', min: 0, step: 'any', 'aria-label': 'Thực tế ' + l.code }) }));
      put(linesBox, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Định mức / bộ', 'Thực tế thu hồi'].map(x => h('th', {}, x)))),
        h('tbody', {}, form._inputs.map(({ l, i }) => h('tr', {}, h('td', {}, `${l.code} · ${l.name}`, l.no_reuse ? h('div', { class: 'muted small' }, 'Không tái sử dụng — ghi để theo dõi, QC xác nhận không đạt') : null), h('td', { class: 'num' }, `${nf(l.per_set)} ${l.unit}`), h('td', {}, i))))),
        form.oem ? h('p', { class: 'muted small' }, 'Hàng OEM: vật tư thuộc quyền sở hữu của khách — chỉ thu hồi trong phạm vi hợp đồng (ghi căn cứ).') : null);
    };
    lotSel.addEventListener('change', loadForm); await loadForm();
    const f = h('form', { class: 'form-grid' }, field('Lô lỗi', lotSel), fieldH('Số bộ tháo *', h('input', { name: 'sets', type: 'number', min: 1, required: true })), fieldH('Căn cứ hợp đồng (hàng OEM)', h('input', { name: 'contract_note' })), linesBox,
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu thu hồi')));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(f));
      if (await tx(f.querySelector('button[type=submit]'), '/api/defects/recoveries', { ...v, lines: form._inputs.map(({ l, i }) => ({ material_id: l.material_id, actual: Number(i.value) || 0 })) }, (r) => 'Đã lập ' + r.code)) { close(); render(); }
    });
    put(body, f);
  });
}

// ---------- Phân bổ tiền công sửa ----------
async function splitList() {
  const rows = await api('/api/defects/labor-splits');
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phân bổ tiền công khi người khác sửa'), h('span', { class: 'muted small' }, 'Tổng tiền công mỗi bộ không vượt 900đ, không trả hai lần. Trong lúc chờ duyệt, chỉ tạm giữ tiền công của đúng số bộ này.')),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Lệnh / phiếu', 'Số bộ', 'Tối đa', 'Người làm ban đầu', 'Người sửa', 'Công sửa thêm', 'Lý do', 'Trạng thái', ''].map(x => h('th', {}, x)))),
      h('tbody', {}, rows.length ? rows.map(s => h('tr', {}, h('td', {}, s.order_code, h('div', { class: 'muted small' }, `${s.rework_code || ''} · ${s.insp_code}`)), h('td', { class: 'num' }, nf(s.qty)), h('td', { class: 'num' }, fm(s.cap)),
        h('td', {}, s.producer_name, s.producer_amount != null ? h('div', {}, fm(s.producer_amount)) : null), h('td', {}, s.repairer_name, s.repairer_amount != null ? h('div', {}, fm(s.repairer_amount)) : null),
        h('td', { class: 'num' }, s.extra_amount ? fm(s.extra_amount) : '—'), h('td', { class: 'wrap' }, s.reason || ''), h('td', {}, s.status_label),
        h('td', {}, s.can_propose ? btn('Đề xuất phân bổ', () => splitPanel(s), true) : null, s.can_decide ? h('div', { style: 'display:flex;gap:6px' },
          btn('Duyệt', async (e) => { if (await tx(e.currentTarget, `/api/defects/labor-splits/${s.id}/decide`, {}, 'Đã duyệt — tiền công đã ghi cho từng người')) render(); }, true),
          btn('Không duyệt', async (e) => { const note = prompt('Lý do:'); if (note && await tx(e.currentTarget, `/api/defects/labor-splits/${s.id}/decide`, { decision: 'tu_choi', note }, 'Đã trả lại để đề xuất lại')) render(); })) : null)))
        : h('tr', {}, h('td', { colspan: 9, class: 'muted' }, 'Không có trường hợp nào.'))))));
}
function splitPanel(s) {
  openPanel(`Đề xuất phân bổ tiền công · ${s.order_code}`, (body, close) => {
    const f = h('form', { class: 'form-grid' }, h('p', { class: 'muted small', style: 'grid-column:1/-1' }, `${nf(s.qty)} bộ sửa đạt · tối đa ${fm(s.cap)} (900đ/bộ). Không mặc định chuyển hết cho người sửa.`),
      fieldH(`Phần của ${s.producer_name} (người làm ban đầu)`, h('input', { name: 'producer_amount', type: 'number', min: 0, required: true })), fieldH(`Phần của ${s.repairer_name} (người sửa)`, h('input', { name: 'repairer_amount', type: 'number', min: 0, required: true })),
      ...(nMeta && nMeta.extra_enabled ? [fieldH('Công sửa thêm (khoản riêng)', h('input', { name: 'extra_amount', type: 'number', min: 0 })), fieldH('Căn cứ công sửa thêm', h('input', { name: 'extra_note' }))] : [h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Công ty chưa áp dụng khoản công sửa bổ sung: chỉ chia tiền công định mức của số bộ này.')]),
      fieldH('Lý do phân bổ *', h('input', { name: 'reason', required: true })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Gửi duyệt')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), `/api/defects/labor-splits/${s.id}/propose`, Object.fromEntries(new FormData(f)), 'Đã gửi duyệt')) { close(); render(); } });
    put(body, f);
  });
}

// ---------- Điều chỉnh thành phẩm đã nhập kho ----------
async function adjustList() {
  const [rows, pm] = await Promise.all([api('/api/defects/fg-adjustments'), api('/api/production/meta')]);
  const canNew = isR('kho') || isR('qc') || isR('giam_doc');
  const f = canNew ? h('form', { class: 'form-grid' }, field('Mã thành phẩm', select('sku_id', pm.skus.filter(s => s.product_group).map(s => [s.id, `${s.code} · ${s.name}`]), '')),
    fieldH('Kho (mã)', h('input', { name: 'warehouse_code', value: 'K02' })), fieldH('Số bộ điều chỉnh (âm = giảm) *', h('input', { name: 'qty', type: 'number', step: 'any', required: true })),
    fieldH('Lý do / chứng từ liên quan *', h('input', { name: 'reason', required: true })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu điều chỉnh'))) : null;
  if (f) f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/defects/fg-adjustments', Object.fromEntries(new FormData(f)), (r) => 'Đã lập ' + r.code + ' — chờ duyệt')) render(); });
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Điều chỉnh thành phẩm đã nhập kho'), h('span', { class: 'muted small' }, 'Hộp sai số bộ / sai tem sau khi đã nhập: lập phiếu điều chỉnh, người khác duyệt. Không xóa, không sửa phiếu nhập gốc; sửa bao bì không cộng công.')),
    f, h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Thành phẩm', 'Kho', 'Số bộ', 'Lý do', 'Người lập', 'Trạng thái', ''].map(x => h('th', {}, x)))),
      h('tbody', {}, rows.length ? rows.map(a => h('tr', {}, h('td', {}, h('b', {}, a.code)), h('td', {}, a.sku_code), h('td', {}, a.warehouse_code), h('td', { class: 'num' }, nf(a.qty)), h('td', { class: 'wrap' }, a.reason), h('td', {}, a.created_by_name),
        h('td', {}, { cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt — đã điều chỉnh tồn', tu_choi: 'Không duyệt' }[a.status] || a.status),
        h('td', {}, a.status === 'cho_duyet' && a.can_decide !== false ? btn('Duyệt', async (e) => { if (await tx(e.currentTarget, `/api/defects/fg-adjustments/${a.id}/decide`, {}, 'Đã duyệt')) render(); }, true) : null)))
        : h('tr', {}, h('td', { colspan: 8, class: 'muted' }, 'Chưa có phiếu điều chỉnh.'))))));
}

// ---------- 05. Hao hụt & chi phí chất lượng ----------
const LF = { order_code: '', by: 'lenh', view: 'hao_hut' };
async function pageLoss(root) {
  const views = h('div', { class: 'tabs', role: 'tablist' }, [['hao_hut', 'Hao hụt theo lệnh (BM-05)'], ['bao_cao', 'Báo cáo chất lượng & chi phí']].map(([k, l]) => h('button', { type: 'button', role: 'tab', class: 'tab' + (LF.view === k ? ' on' : ''), onclick: () => { LF.view = k; render(); } }, l)));
  const head = h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Hao hụt & chi phí chất lượng'), h('span', { class: 'muted small' }, 'Tính riêng từng mã vật tư theo đơn vị của nó; keo, dây dù theo dõi theo chu kỳ. Không tự trừ tiền công.')));
  if (LF.view === 'bao_cao') return put(root, head, views, await reportView());
  const input = h('input', { placeholder: 'Mã lệnh (LSX-…)', value: LF.order_code, 'aria-label': 'Mã lệnh' });
  const go = h('form', { class: 'filters' }, input, h('button', { class: 'btn', type: 'submit' }, 'Xem'));
  go.addEventListener('submit', (e) => { e.preventDefault(); LF.order_code = input.value.trim(); render(); });
  if (!LF.order_code) return put(root, head, views, h('section', { class: 'card' }, go, h('p', { class: 'muted' }, 'Nhập mã lệnh để xem đối chiếu hao hụt.')));
  const o = await api('/api/production/orders?q=' + encodeURIComponent(LF.order_code)).catch(() => null), hit = o && (o.items || o.rows || []).find(x => x.code === LF.order_code);
  if (!hit) return put(root, head, views, h('section', { class: 'card' }, go, h('p', { class: 'muted' }, 'Không tìm thấy lệnh ' + LF.order_code)));
  const d = await api('/api/defects/loss?order_id=' + hit.id);
  const ST = { cho_doi_chieu: ['Chờ người giữ đối chiếu (BM-05)', 'lot-wait'], khop: ['Khớp', 'lot-ok'], da_giai_trinh: ['Đã giải trình', 'lot-wait'], chua_giai_trinh: ['Chưa giải trình', 'lot-hold'] };
  const money = d.rows.some(r => r.unit_price != null);
  const table = h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Đơn vị', 'Đã cấp', 'Định mức', 'Trong hàng đạt', 'Trong hàng lỗi', 'Mẫu phá hủy', 'Còn trong bán thành phẩm', 'Đã thu hồi (đạt)', 'Người giữ / chưa dùng', 'Trả lại', 'Vượt định mức', 'Đã giải trình', 'Chưa giải thích', money ? 'Giá trị chưa giải thích' : null, 'Tình trạng'].filter(Boolean).map(x => h('th', {}, x)))),
    h('tbody', {}, d.rows.map(r => h('tr', {}, h('td', {}, `${r.code} · ${r.name}`, r.basis === 'chu_ky' ? h('div', { class: 'muted small' }, 'Theo chu kỳ') : null), h('td', {}, r.unit), h('td', { class: 'num' }, nf(r.issued)), h('td', { class: 'num' }, nf(r.norm_total)),
      h('td', { class: 'num' }, nf(r.in_good)), h('td', { class: 'num' }, nf(r.in_defect + r.in_scrapped)), h('td', { class: 'num' }, nf(r.in_destructive)), h('td', { class: 'num' }, nf(r.in_wip)), h('td', { class: 'num' }, `${nf(r.recovered)} (${nf(r.recovered_ok)})`),
      h('td', { class: 'num' }, nf(r.held)), h('td', { class: 'num' }, nf(r.returned)), h('td', { class: 'num' }, nf(r.over_norm)), h('td', { class: 'num' }, nf(r.explained)), h('td', { class: 'num' }, h('b', {}, nf(r.unexplained))),
      money ? h('td', { class: 'num' }, fm(r.value_unexplained)) : null, h('td', {}, h('span', { class: 'lot-badge ' + (ST[r.status] || [])[1] }, (ST[r.status] || [r.status])[0])))))));
  const canNote = isR('quan_ly_xuong') || isR('kho') || isR('giam_doc') || isR('qc');
  const nf2 = canNote ? h('form', { class: 'form-grid' }, field('Vật tư', select('material_id', d.rows.map(r => [r.material_id, r.code]), '')), fieldH('Số lượng *', h('input', { name: 'qty', type: 'number', min: 0, step: 'any', required: true })),
    field('Loại', select('kind', [['ngoai_dinh_muc', 'Hao hụt ngoài định mức có giải trình'], ['thu_nghiem', 'Mẫu thử / thử phá hủy'], ['hong_khi_lam', 'Hỏng khi làm'], ['khac', 'Khác']], 'ngoai_dinh_muc')), fieldH('Giải trình / người chịu trách nhiệm *', h('input', { name: 'reason', required: true })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Ghi giải trình'))) : null;
  if (nf2) nf2.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(nf2.querySelector('button[type=submit]'), '/api/defects/loss-notes', { order_id: hit.id, ...Object.fromEntries(new FormData(nf2)) }, 'Đã ghi giải trình')) render(); });
  return put(root, head, views, h('section', { class: 'card' }, go, h('h3', {}, `Lệnh ${d.order.code}`), table,
    d.notes.length ? h('div', {}, h('h3', {}, 'Giải trình đã ghi'), h('ul', {}, d.notes.map(x => h('li', {}, `${x.code}: ${nf(x.qty)} — ${x.reason} (${x.by_name}, ${dd(x.created_at)})`)))) : null,
    nf2 ? h('details', {}, h('summary', {}, 'Ghi giải trình chênh lệch'), nf2) : null));
}
async function reportView() {
  const d = await api('/api/defects/report?by=' + LF.by);
  const by = h('select', { 'aria-label': 'Tổng hợp theo', onchange: (e) => { LF.by = e.target.value; render(); } }, [['lenh', 'Theo lệnh'], ['nhan_vien', 'Theo nhân viên'], ['nhom', 'Theo nhóm'], ['san_pham', 'Theo mã sản phẩm'], ['thuong_hieu', 'Theo thương hiệu'], ['may', 'Theo máy'], ['thang', 'Theo tháng']].map(([v, l]) => h('option', { value: v, selected: LF.by === v }, l)));
  const pct = (v) => v == null ? '—' : String(v).replace('.', ',') + '%';
  const cols = [['label', 'Nhóm'], ['thuc_lam', 'Thực làm'], ['ty_le_loi_lan_dau', 'Tỷ lệ lỗi lần đầu', pct], ['ty_le_loi_thao_tac_xac_minh', 'Lỗi thao tác đã xác minh', pct], ['ty_le_sua_thanh_cong', 'Sửa thành công', pct], ['loai_bo', 'Loại bỏ'], ['chap_nhan_ngoai_le', 'Ngoại lệ'], ['vat_tu_thu_hoi_dat', 'Vật tư thu hồi đạt'],
    ...(d.show_money ? [['chi_phi_vat_tu_loi', 'Chi phí vật tư lỗi', fm], ['chi_phi_vat_tu_bo_sung', 'Vật tư bổ sung', fm], ['chi_phi_nhan_cong_sua', 'Nhân công sửa', fm], ['gia_tri_thu_hoi', 'Giá trị thu hồi', fm], ['hao_hut_chua_ro', 'Hao hụt chưa rõ', fm]] : [])];
  const th = Number(d.threshold || 1);
  return h('section', { class: 'card' }, h('div', { class: 'filters' }, by, h('span', { class: 'muted small' }, `Ngưỡng cảnh báo tỷ lệ lỗi lần đầu: ${String(th).replace('.', ',')}% (thông số kiểm soát). Kết quả sau sửa không làm giảm tỷ lệ lỗi lần đầu.`)),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, cols.map(c => h('th', {}, c[1])))),
      h('tbody', {}, d.rows.length ? d.rows.map(r => h('tr', {}, cols.map(([k, l, f]) => h('td', { class: k === 'label' ? '' : 'num', 'data-label': l, style: k === 'ty_le_loi_lan_dau' && r[k] > th ? 'color:#B42318;font-weight:600' : '' }, f ? f(r[k]) : (typeof r[k] === 'number' ? nf(r[k]) : r[k] || '—')))))
        : h('tr', {}, h('td', { colspan: cols.length, class: 'muted' }, 'Chưa có dữ liệu.'))))));
}

// ---------- 01. Hồ sơ điện tử 5 tập ----------
const VOLC = { '01': ['#1E7B3C', '#E7F4EC'], '02': ['#9A6B00', '#FFF6D6'], '03': ['#1D5FA8', '#E6F0FB'], '04': ['#B42318', '#FDECEA'], '05': ['#5F6368', '#F1F3F4'] };
const ROLE_VOL_UI = { kho: '01', quan_ly_xuong: '02', nhan_vien: '03', qc: '04', ke_toan: '05' };
const DF2 = { vol: null, order_id: '', user_id: '', view: 'tap' };
const DST = { chua_thuc_hien: 'lot-hold', dang_thuc_hien: 'lot-wait', cho_xac_nhan: 'lot-wait', hoan_thanh: 'lot-ok', khong_ap_dung: '' };
async function pageDossier(root) {
  if (!DF2.vol) DF2.vol = ROLE_VOL_UI[state.me.role] || '02';
  const own = isR('nhan_vien');
  const icon = (v) => h('span', { 'aria-hidden': 'true', style: `display:inline-flex;width:22px;height:22px;border-radius:50%;align-items:center;justify-content:center;background:${VOLC[v][0]};color:#fff;margin-right:6px` }, svg(I.users, 14));
  const vols = own ? null : h('div', { class: 'tabs', role: 'tablist' }, ['01', '02', '03', '04', '05'].map(v => h('button', { type: 'button', role: 'tab', class: 'tab' + (DF2.view === 'tap' && DF2.vol === v ? ' on' : ''), style: `border-bottom:3px solid ${VOLC[v][0]}`, onclick: () => { DF2.vol = v; DF2.view = 'tap'; DF2.user_id = ''; render(); } }, icon(v), 'Tập ' + v)),
    h('button', { type: 'button', role: 'tab', class: 'tab' + (DF2.view === 'lenh' ? ' on' : ''), onclick: () => { DF2.view = 'lenh'; render(); } }, 'Hồ sơ theo lệnh'));
  const head = h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Hồ sơ điện tử theo bìa kẹp V04'),
    h('span', { class: 'muted small' }, 'Mỗi tập dùng chung một nguồn dữ liệu, lọc theo quyền. Dòng có chứng từ ERP tự cập nhật; việc không có chứng từ do người giữ hồ sơ đánh dấu, người khác xác nhận. Bấm vào dòng để xem chứng từ.')));
  if (DF2.view === 'lenh') return put(root, head, vols, await orderRecordsView());
  const qs = [`vol=${own ? '03' : DF2.vol}`, DF2.order_id ? 'order_id=' + DF2.order_id : '', DF2.user_id ? 'user_id=' + DF2.user_id : ''].filter(Boolean).join('&');
  const d = await api('/api/dossier/checklist?' + qs);
  const v = d.vol, [c1, c2] = VOLC[v];
  const orderSel = h('select', { 'aria-label': 'Lệnh sản xuất', onchange: (e) => { DF2.order_id = e.target.value; render(); } }, (d.orders || []).map(o => h('option', { value: o.id, selected: Number(d.order_id || (d.order || {}).id) === o.id }, o.code)));
  const peopleSel = v === '03' && !own && d.people ? h('select', { 'aria-label': 'Nhân viên', onchange: (e) => { DF2.user_id = e.target.value; render(); } }, h('option', { value: '' }, '— chọn nhân viên —'), d.people.map(p => h('option', { value: p.id, selected: Number(DF2.user_id) === p.id }, p.full_name))) : null;
  const top = h('section', { class: 'card', style: `border-left:6px solid ${c1};background:${c2}` }, h('div', { class: 'card-head' }, h('h2', {}, icon(v), `Tập ${v} · ${d.name}`), h('span', { class: 'small' }, `Người xác nhận: ${d.confirmer_label}`)),
    h('div', { class: 'filters' }, orderSel, peopleSel, d.summary ? h('span', { class: 'small' }, `Hoàn thành ${d.summary.hoan_thanh + d.summary.khong_ap_dung}/${d.summary.tong} · chờ xác nhận ${d.summary.cho_xac_nhan} · đang làm ${d.summary.dang_thuc_hien} · chưa làm ${d.summary.chua_thuc_hien}`) : null));
  if (d.need_user) return put(root, head, vols, top, h('section', { class: 'card' }, h('p', { class: 'muted' }, 'Chọn nhân viên để xem Tập 03 của người đó.')));
  if (!d.items.length) return put(root, head, vols, top, h('section', { class: 'card' }, h('p', { class: 'muted' }, 'Chưa có lệnh nào.')));
  const tblOf = (list) => list.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Việc / biểu mẫu', 'Số chứng từ', 'Người thực hiện', 'Người xác nhận', 'Trạng thái', 'Ngày hoàn thành', 'Còn thiếu / lý do', 'Hạn'].map(x => h('th', {}, x)))),
    h('tbody', {}, list.map(x => h('tr', { style: 'cursor:pointer', onclick: () => dossierItemPanel(d, x) },
      h('td', { 'data-label': 'Việc', class: 'wrap' }, h('b', {}, x.label), h('div', { class: 'muted small' }, x.form + (x.manual ? ' · xác nhận tay' : ''))),
      h('td', { 'data-label': 'Số chứng từ', class: 'wrap' }, x.docs.length ? x.docs.map(d2 => d2.code).join(', ') : '—'),
      h('td', { 'data-label': 'Người thực hiện' }, [...new Set(x.docs.map(d2 => d2.performer).filter(Boolean))].join(', ') || x.marked_by || '—'),
      h('td', { 'data-label': 'Người xác nhận' }, [...new Set(x.docs.map(d2 => d2.confirmer).filter(Boolean))].join(', ') || x.confirmed_by || '—'),
      h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'lot-badge ' + (DST[x.status] || '') }, x.status_label)),
      h('td', { 'data-label': 'Ngày hoàn thành' }, dd(x.completed_at)), h('td', { 'data-label': 'Còn thiếu', class: 'wrap small' }, x.missing || x.reason || ''), h('td', { 'data-label': 'Hạn' }, x.due_date ? dmy(x.due_date) : '')))))) : h('p', { class: 'muted small' }, 'Không có.');
  // V2.12.6 mục 6 / V2.13.1: chia theo trách nhiệm người đang xem
  const Z = (k) => d.items.filter(x => (x.zone || 'theo_doi') === k);
  const zMine = Z('cua_toi');
  return put(root, head, vols, top, typeof zone === 'function' ? [
    zone('todo', 'Việc cần tôi xử lý', zMine.length ? tblOf(zMine) : emptyTodo(), { count: zMine.length }),
    zone('watch', 'Chứng từ chờ người khác xác nhận', tblOf(Z('cho_nguoi_khac'))),
    zone('watch', 'Thông tin chỉ để theo dõi', tblOf(Z('theo_doi')), { collapsed: !Z('theo_doi').length }),
    zone('watch', 'Hồ sơ đã hoàn thành', tblOf(Z('da_xong')), { collapsed: true })] : h('section', { class: 'card' }, tblOf(d.items)));
}
function dossierItemPanel(d, x) {
  openPanel(`Tập ${d.vol} · ${x.label}`, (body, close) => {
    const docs = x.docs.length ? h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Chứng từ', 'Người lập', 'Người xác nhận', 'Ngày', 'Trạng thái', ''].map(t => h('th', {}, t)))),
      h('tbody', {}, x.docs.map(c => h('tr', {}, h('td', {}, h('b', {}, c.code)), h('td', {}, c.performer || '—'), h('td', {}, c.confirmer || '—'), h('td', {}, dd(c.date)), h('td', {}, c.label || c.status || ''), h('td', {}, h('a', { href: '#/' + c.route, onclick: close }, 'Mở chứng từ'))))))
      : h('p', { class: 'muted' }, x.manual ? 'Việc này không có chứng từ trên ERP — người giữ hồ sơ đánh dấu, người xác nhận khác xác nhận.' : 'Chưa phát sinh chứng từ.');
    const parts = [h('div', { class: 'kv' }, row2('Biểu mẫu', x.form), row2('Trạng thái', x.status_label), row2('Còn thiếu', x.missing), row2('Lý do', x.reason), row2('Hạn bổ sung', x.due_date ? dmy(x.due_date) : null), row2('Người đánh dấu', x.marked_by), row2('Người xác nhận', x.confirmed_by)), docs];
    const base = { vol: d.vol, order_id: d.order.id, user_id: d.user ? d.user.id : undefined, item_key: x.key };
    if (d.can_mark) {
      const f = h('form', { class: 'form-grid' },
        field('Cập nhật', select('status', (x.manual ? [['dang_thuc_hien', 'Đang thực hiện'], ['hoan_thanh', 'Hoàn thành (gửi xác nhận)'], ['khong_ap_dung', 'Không áp dụng']] : [['khong_ap_dung', 'Không áp dụng'], ['dang_thuc_hien', 'Ghi còn thiếu / hạn']]), x.manual ? 'dang_thuc_hien' : 'dang_thuc_hien')),
        fieldH('Còn thiếu gì', h('input', { name: 'missing' })), fieldH('Lý do (bắt buộc khi không áp dụng)', h('input', { name: 'reason' })), fieldH('Hạn bổ sung', h('input', { name: 'due_date', type: 'date' })),
        h('p', { class: 'muted small', style: 'grid-column:1/-1' }, x.manual ? '' : 'Dòng có chứng từ ERP tự chuyển "Hoàn thành" khi chứng từ được xác nhận — không đánh dấu tay.'),
        h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lưu')));
      f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); for (const k of Object.keys(v)) if (v[k] === '') delete v[k]; if (await tx(f.querySelector('button[type=submit]'), '/api/dossier/marks', { ...base, ...v }, 'Đã cập nhật hồ sơ')) { close(); render(); } });
      parts.push(h('h3', {}, 'Người giữ hồ sơ cập nhật'), f);
    }
    if (d.can_confirm && x.manual && x.status === 'cho_xac_nhan') parts.push(btn('Xác nhận hoàn thành', async (e) => { if (await tx(e.currentTarget, '/api/dossier/marks', { ...base, action: 'confirm' }, 'Đã xác nhận')) { close(); render(); } }, true));
    put(body, ...parts);
  });
}
async function orderRecordsView() {
  const input = h('input', { placeholder: 'Mã lệnh (LSX-…)', value: DF2.rec_code || '', 'aria-label': 'Mã lệnh' });
  const go = h('form', { class: 'filters' }, input, h('button', { class: 'btn', type: 'submit' }, 'Xem hồ sơ lệnh'));
  go.addEventListener('submit', (e) => { e.preventDefault(); DF2.rec_code = input.value.trim(); render(); });
  if (!DF2.rec_code) return h('section', { class: 'card' }, go, h('p', { class: 'muted' }, 'Nhập mã lệnh để xem đủ / thiếu / chờ xác nhận của toàn bộ chứng từ.'));
  const o = await api('/api/production/orders?q=' + encodeURIComponent(DF2.rec_code)).catch(() => null), hit = o && (o.items || o.rows || []).find(x => x.code === DF2.rec_code);
  if (!hit) return h('section', { class: 'card' }, go, h('p', { class: 'muted' }, 'Không tìm thấy lệnh.'));
  return h('section', { class: 'card' }, go, await orderRecordsTable(hit.id));
}
async function orderRecordsTable(orderId) {
  const r = await api(`/api/defects/orders/${orderId}/records`);
  const cls = { du: 'lot-ok', thieu: 'lot-hold', cho_xac_nhan: 'lot-wait', khong_phat_sinh: '' };
  return h('div', {}, h('p', {}, h('b', {}, `Lệnh ${r.order.code}`), ' · ', r.complete ? h('span', { class: 'lot-badge lot-ok' }, 'Hồ sơ đủ để đóng lệnh') : h('span', { class: 'lot-badge lot-hold' }, 'Hồ sơ chưa đủ')),
    h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Chứng từ', 'Tình trạng', 'Số chứng từ', 'Ghi chú'].map(x => h('th', {}, x)))),
      h('tbody', {}, r.sections.map(s => h('tr', {}, h('td', {}, s.title), h('td', {}, h('span', { class: 'lot-badge ' + (cls[s.status] || '') }, s.status_label)),
        h('td', { class: 'wrap' }, s.docs.length ? s.docs.flatMap((d, i) => [i ? ', ' : '', h('a', { href: '#/' + d.route }, d.code)]) : '—'), h('td', { class: 'wrap small' }, s.note || ''))))));
}
function orderRecordsPanel(orderId, code) {
  openPanel('Hồ sơ chứng từ lệnh ' + (code || ''), async (body) => put(body, await orderRecordsTable(orderId)));
}
