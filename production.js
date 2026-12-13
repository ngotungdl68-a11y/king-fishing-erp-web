'use strict';
// Giao diện phân hệ 02. Kế hoạch & Sản xuất (đặc tả V2.2) và trang SKU/BOM (nhóm 03).
// Dùng chung h(), api(), toast(), state, prefs, savePrefs, newKey, render, field(), select(), put() từ app.js / modules.js.

const nf = (n) => n == null ? '' : Number(n).toLocaleString('vi-VN');
const dmy = (d) => d ? d.split('-').reverse().join('/') : '';
const stPill = (o) => h('span', { class: 'st ' + o.status }, o.status_label || o.status);
const wtag = (c) => h('span', { class: 'wtag ' + c }, c);
let PMETA = null;
async function meta() { if (!PMETA) PMETA = await api('/api/production/meta'); return PMETA; }
const canDo = (a) => state.me.actions.includes(a);

function progressBar(o) {
  if (o.progress == null) return h('span', { class: 'muted small' }, 'Không áp dụng');
  const p = Math.min(100, o.progress), cls = p >= 90 ? '' : p >= 50 ? ' mid' : ' low';
  return h('div', { class: 'bar' }, h('div', { class: 'track' }, h('div', { class: 'fill' + cls, style: `width:${p}%` })),
    h('span', {}, `${nf(o.progress)}% (${nf(o.qc_pass)}/${nf(o.plan_qty)})`), o.over_plan ? h('span', { class: 'risk nguy_co' }, 'Vượt KH') : null);
}
function dueCell2(o) {
  return h('div', {}, dmy(o.due_date), o.risk ? h('span', { class: 'risk ' + o.risk }, o.risk === 'qua_han' ? `Quá hạn ${o.days_left < 0 ? -o.days_left + ' ngày' : ''}` : `Nguy cơ chậm · còn ${o.days_left} ngày`) : null);
}

// Gọi API có mã giao dịch chống bấm lặp; khóa nút trong lúc ghi
async function tx(btn, url, body, okMsg) {
  if (btn && btn.disabled) return null;
  const old = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Đang ghi nhận…'; }
  try { const r = await api(url, { method: 'POST', key: newKey(), body }); if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg); return r; }
  catch (e) { toast(e.message, true); if (btn) { btn.disabled = false; btn.textContent = old; } return null; }
}

function openPanel(title, build) {
  const close = () => wrap.remove();
  const body = h('div', { class: 'panel-body' }, h('p', { class: 'muted' }, 'Đang tải…'));
  const wrap = h('div', { class: 'overlay', onclick: (e) => { if (e.target === wrap) close(); } },
    h('div', { class: 'panel', role: 'dialog', 'aria-label': title }, h('div', { class: 'panel-head' }, h('h2', {}, title), h('button', { class: 'btn', type: 'button', onclick: close, 'aria-label': 'Đóng' }, '✕')), body));
  document.body.append(wrap);
  Promise.resolve(build(body, close)).catch(e => put(body, h('p', { class: 'error' }, e.message)));
  return close;
}

// ---------- 02. Lệnh sản xuất ----------
const of = { q: '', workshop: '', brand: '', priority: '', due: '', manager: '', type: '', tab: '', page: 1, pageSize: 20 };
const sel = new Set();
const OPT_COLS = [['brand_name', 'Thương hiệu'], ['customer_name', 'Khách OEM'], ['contract_code', 'Mã hợp đồng'], ['priority_label', 'Ưu tiên'], ['defect', 'Số lỗi'], ['wip', 'Bán thành phẩm'], ['created_at', 'Ngày lập']];

async function pageOrders(root) {
  const m = await meta();
  of.pageSize = prefs.ordPageSize || of.pageSize;
  const data = await api('/api/production/orders?' + new URLSearchParams(of));
  const shown = new Set(prefs.ordCols || []);
  const re = () => render();
  const setF = (k) => (e) => { of[k] = e.target.value; of.page = 1; sel.clear(); re(); };
  const k = data.kpi;
  const kpiItems = [['Tổng lệnh', k.total, ''], ['Đang sản xuất', k.dang_sx, ''], ['Chờ vật tư', k.cho_vat_tu, ''], ['Chờ QC', k.cho_qc, ''], ['Chờ nhập kho', k.cho_nhap_kho, ''], ['Hoàn thành', k.hoan_thanh, ''],
    ['Quá hạn', k.qua_han, 'bad', 'chỉ số riêng'], ['Nguy cơ chậm', k.nguy_co, 'warn', 'chỉ số riêng']];

  const toolbar = h('div', { class: 'toolbar' }, h('div', { class: 'left' }, h('strong', { style: 'font-size:15px;color:var(--navy)' }, 'Quản lý, theo dõi và điều hành lệnh sản xuất theo kế hoạch')),
    canDo('submit') ? h('button', { class: 'btn create', type: 'button', onclick: () => createOrderPanel() }, '+ Tạo lệnh') : null);
  const kpi = h('section', { class: 'card', 'aria-label': 'KPI sản xuất' },
    h('div', { class: 'card-head' }, h('h2', {}, 'KPI sản xuất · ' + state.me.scope), h('button', { class: 'btn link', type: 'button', onclick: () => { prefs.kpiOpen = !prefs.kpiOpen; savePrefs(); re(); } }, prefs.kpiOpen ? 'Thu gọn KPI' : 'Mở KPI')),
    prefs.kpiOpen ? h('div', { class: 'kpis' }, kpiItems.map(([l, v, c, note]) => h('div', { class: 'kpi ' + c }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v)), note ? h('small', {}, note) : null))) : null);
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, [['', 'Tất cả', k.total], ...Object.entries(data.tabLabels).map(([t, l]) => [t, l, data.tabs[t]])].filter(([t, , n]) => !t || n || t !== 'huy')
    .map(([t, l, n]) => h('button', { type: 'button', role: 'tab', class: 'tab' + (of.tab === t ? ' on' : ''), onclick: () => { of.tab = t; of.page = 1; sel.clear(); re(); } }, l, h('span', { class: 'n' }, n))));

  const s = (key, opts) => { const x = select(key, opts, of[key], { onchange: setF(key) }); return x; };
  const search = h('input', { type: 'search', placeholder: 'Mã lệnh, SKU, tên sản phẩm…', value: of.q }); search.addEventListener('change', setF('q'));
  const filters = h('section', { class: 'card filters', 'aria-label': 'Bộ lọc' },
    h('label', { class: 'grow' }, 'Tìm kiếm', search),
    h('label', {}, 'Xưởng', s('workshop', [['', 'Tất cả']].concat((await api('/api/workshops')).map(w => [w.code, `${w.code} · ${w.name}`])))),
    h('label', {}, 'Thương hiệu', s('brand', [['', 'Tất cả']].concat(m.brands.map(b => [b.id, b.name])))),
    h('label', {}, 'Ưu tiên', s('priority', [['', 'Tất cả'], ['1', 'Khẩn'], ['2', 'Cao'], ['3', 'Bình thường']])),
    h('label', {}, 'Hạn hoàn thành', s('due', [['', 'Tất cả'], ['qua_han', 'Quá hạn'], ['7_ngay', '7 ngày tới']])),
    h('label', {}, 'Phụ trách', s('manager', [['', 'Tất cả']].concat(m.managers.map(u => [u.id, u.full_name])))),
    h('label', {}, 'Loại', s('type', [['', 'Tất cả'], ['noi_bo', 'Nội bộ'], ['oem', 'OEM']])),
    h('button', { class: 'btn', type: 'button', onclick: () => { Object.assign(of, { q: '', workshop: '', brand: '', priority: '', due: '', manager: '', type: '', tab: '', page: 1 }); sel.clear(); re(); } }, 'Xóa lọc'),
    h('button', { class: 'btn', type: 'button', onclick: re }, 'Làm mới'),
    h('button', { class: 'btn', type: 'button', onclick: () => { const n = prompt('Tên bộ lọc:', 'Lọc lệnh ' + ((prefs.ordFilters || []).length + 1)); if (!n) return; prefs.ordFilters = (prefs.ordFilters || []).concat([{ name: n, f: { ...of, page: 1 } }]); savePrefs(); re(); } }, 'Lưu lọc'),
    canDo('export') ? h('button', { class: 'btn', type: 'button', onclick: async () => { try { const csv = await api('/api/production/orders/export.csv?' + new URLSearchParams(of)); const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: 'lenh-san-xuat.csv' }); document.body.append(a); a.click(); a.remove(); } catch (e) { toast(e.message, true); } } }, 'Xuất Excel (CSV)') : null,
    (prefs.ordFilters || []).length ? h('div', { class: 'saved' }, 'Bộ lọc đã lưu:', prefs.ordFilters.map(x => h('button', { class: 'chip', type: 'button', onclick: () => { Object.assign(of, x.f); re(); } }, x.name))) : null);

  let colPanel = null;
  const cols = [['code', 'Mã lệnh'], ['sku', 'Sản phẩm / SKU'], ['workshop', 'Xưởng'], ['unit', 'ĐVT'], ['plan', 'Kế hoạch'], ['qc', 'Đạt QC'], ['imp', 'Đã nhập kho'], ['miss', 'Còn thiếu đạt QC'],
    ['wait', 'Còn chờ nhập kho'], ['due', 'Hạn hoàn thành'], ['mgr', 'Người phụ trách'], ['prog', 'Tiến độ (QC/KH)']].concat(OPT_COLS.filter(c => shown.has(c[0]))).concat([['status', 'Trạng thái']]);
  const cell = (o, c) => {
    const td = (x, cls) => h('td', { class: cls || '', 'data-label': c[1] }, x);
    switch (c[0]) {
      case 'code': return td(h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(o.id); } }, h('strong', {}, o.code)));
      case 'sku': return td(h('div', {}, o.sku_name, h('div', { class: 'muted small' }, o.sku_code + (o.order_type === 'oem' ? ' · OEM' : ''))), 'wrap');
      case 'workshop': return td(wtag(o.workshop_code));
      case 'unit': return td(o.unit);
      case 'plan': return td(nf(o.plan_qty), 'num'); case 'qc': return td(nf(o.qc_pass), 'num'); case 'imp': return td(nf(o.imported), 'num');
      case 'miss': return td(nf(o.missing_qc), 'num'); case 'wait': return td(nf(o.waiting_import), 'num');
      case 'due': return td(dueCell2(o)); case 'mgr': return td(o.manager_name || '');
      case 'prog': return td(progressBar(o)); case 'status': return td(stPill(o));
      case 'defect': return td(nf(o.defect), 'num'); case 'wip': return td(nf(o.wip), 'num'); case 'created_at': return td(dmy(o.created_at.slice(0, 10)));
      default: return td(o[c[0]] ?? '');
    }
  };
  const allChecked = data.items.length && data.items.every(o => sel.has(o.id));
  const table = h('table', { class: 'cards' },
    h('thead', {}, h('tr', {}, h('th', { class: 'sel' }, h('input', { type: 'checkbox', 'aria-label': 'Chọn tất cả trang này', checked: !!allChecked, onchange: (e) => { data.items.forEach(o => e.target.checked ? sel.add(o.id) : sel.delete(o.id)); re(); } })), cols.map(c => h('th', { scope: 'col' }, c[1])))),
    h('tbody', {}, data.items.map(o => h('tr', {}, h('td', { class: 'sel' }, h('input', { type: 'checkbox', 'aria-label': 'Chọn ' + o.code, checked: sel.has(o.id), onchange: (e) => { e.target.checked ? sel.add(o.id) : sel.delete(o.id); re(); } })), cols.map(c => cell(o, c))))));

  const bulk = async (action, label, extra = {}) => {
    if (!sel.size) return toast('Chưa chọn lệnh nào.', true);
    if (action === 'close' || action === 'cancel') { const r = prompt(`${label}: lý do (bắt buộc với hủy):`); if (r == null) return; extra.reason = r; }
    if (!confirm(`${label} ${sel.size} lệnh đã chọn? Hệ thống kiểm tra quyền và điều kiện từng lệnh.`)) return;
    try {
      const r = await api('/api/production/orders/bulk', { method: 'POST', key: newKey(), body: { ids: [...sel], action, ...extra } });
      toast(`${label}: ${r.done} thành công, ${r.failed} không thực hiện được${r.failed ? ' — ' + r.results.filter(x => !x.ok).slice(0, 2).map(x => x.error).join(' | ') : ''}`, r.failed > 0);
      sel.clear(); re();
    } catch (e) { toast(e.message, true); }
  };
  const pager = h('div', { class: 'pager' },
    h('div', { class: 'bulk' }, h('strong', {}, `Đã chọn: ${sel.size}`),
      canDo('submit') ? h('button', { class: 'btn', type: 'button', onclick: () => bulk('submit', 'Gửi duyệt') }, 'Gửi duyệt') : null,
      canDo('approve') ? h('button', { class: 'btn', type: 'button', onclick: () => bulk('approve', 'Duyệt') }, 'Duyệt') : null,
      canDo('submit') ? h('button', { class: 'btn', type: 'button', onclick: () => bulk('request_material', 'Yêu cầu cấp vật tư') }, 'Yêu cầu cấp vật tư') : null,
      canDo('submit') ? h('button', { class: 'btn', type: 'button', onclick: () => bulk('send_qc', 'Gửi QC') }, 'Gửi QC') : null,
      canDo('submit') ? h('button', { class: 'btn', type: 'button', onclick: () => bulk('request_import', 'Yêu cầu nhập kho') }, 'Yêu cầu nhập kho') : null,
      canDo('submit') || canDo('approve') ? h('button', { class: 'btn', type: 'button', onclick: () => bulk('close', 'Đóng lệnh') }, 'Đóng lệnh') : null),
    h('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' },
      h('label', { style: 'flex-direction:row;align-items:center;gap:6px' }, 'Số dòng/trang', select('ps', [[10, '10'], [20, '20'], [50, '50'], [100, '100']], of.pageSize, { onchange: (e) => { of.pageSize = Number(e.target.value); prefs.ordPageSize = of.pageSize; savePrefs(); of.page = 1; re(); } })),
      h('span', {}, data.total ? `${(data.page - 1) * data.pageSize + 1}–${Math.min(data.total, data.page * data.pageSize)} của ${data.total}` : '0 kết quả'),
      h('button', { class: 'btn', type: 'button', 'aria-label': 'Trang trước', onclick: () => { of.page = Math.max(1, data.page - 1); re(); } }, '‹'),
      Array.from({ length: data.pages }, (_, i) => h('button', { class: 'btn' + (i + 1 === data.page ? ' on' : ''), type: 'button', onclick: () => { of.page = i + 1; re(); } }, i + 1)),
      h('button', { class: 'btn', type: 'button', 'aria-label': 'Trang sau', onclick: () => { of.page = Math.min(data.pages, data.page + 1); re(); } }, '›')));
  const card = h('section', { class: 'card', style: 'position:relative', 'aria-label': 'Danh sách lệnh sản xuất' },
    h('div', { class: 'card-head' }, h('span', { class: 'muted small', style: 'flex:1 1 260px' }, 'Còn thiếu đạt QC = max(0, kế hoạch − đạt QC) · Còn chờ nhập kho = max(0, đạt QC − đã nhập) · Tiến độ = đạt QC / kế hoạch'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Mật độ bảng' }, ['Gọn', 'Vừa', 'Rộng'].map((l, i) => h('button', { type: 'button', class: prefs.density === i ? 'on' : '', onclick: () => { prefs.density = i; savePrefs(); document.documentElement.style.setProperty('--rowpad', ['5px', '9px', '13px'][i]); re(); } }, l))),
      h('button', { class: 'btn', type: 'button', onclick: () => { colPanel.hidden = !colPanel.hidden; } }, 'Cột tùy chọn')),
    colPanel = h('div', { class: 'colpanel', hidden: true }, h('p', { class: 'muted small', style: 'margin:0 4px 6px' }, 'Thêm cột tùy chọn'),
      OPT_COLS.map(([key, label]) => h('div', {}, h('input', { type: 'checkbox', id: 'oc-' + key, checked: shown.has(key), onchange: () => { const x = new Set(prefs.ordCols || []); x.has(key) ? x.delete(key) : x.add(key); prefs.ordCols = [...x]; savePrefs(); re(); } }), h('label', { for: 'oc-' + key }, label)))),
    h('div', { class: 'scroll' }, table), data.items.length ? null : h('p', { class: 'empty' }, 'Không có lệnh trong phạm vi và bộ lọc hiện tại.'), pager);
  document.documentElement.style.setProperty('--rowpad', ['5px', '9px', '13px'][prefs.density]);
  put(root, toolbar, kpi, tabs, filters, card);
}

async function createOrderPanel(prefill = {}) {
  const m = await meta(), ws = await api('/api/workshops');
  openPanel('Tạo lệnh sản xuất', (body, close) => {
    const f = h('form', { class: 'form-grid' },
      field('SKU (chỉ SKU có BOM đã duyệt)', select('sku_id', m.skus.filter(k => k.bom_id).map(k => [k.id, `${k.code} · ${k.name}`]), prefill.sku_id)),
      field('Xưởng', select('workshop_id', ws.map(w => [w.id, `${w.code} · ${w.name}`]))),
      field('Số lượng kế hoạch', h('input', { name: 'plan_qty', type: 'number', min: 1, required: true, value: prefill.plan_qty || '' })),
      field('Ngày bắt đầu', h('input', { name: 'start_date', type: 'date' })),
      field('Hạn hoàn thành', h('input', { name: 'due_date', type: 'date', required: true })),
      field('Ưu tiên', select('priority', [[2, 'Cao'], [1, 'Khẩn'], [3, 'Bình thường']])),
      field('Người phụ trách', select('manager_id', [['', '— Tôi —']].concat(m.managers.map(u => [u.id, u.full_name])))),
      field('Loại sản xuất', select('order_type', [['noi_bo', 'Nội bộ'], ['oem', 'OEM']])),
      field('Khách OEM', select('customer_id', [['', '— Không —']].concat(m.customers.map(c => [c.id, c.name])))),
      field('Mã hợp đồng', h('input', { name: 'contract_code' })),
      field('Ghi chú', h('input', { name: 'note' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn create', type: 'submit' }, 'Lưu lệnh nháp')));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await tx(f.querySelector('button[type=submit]'), '/api/production/orders', Object.fromEntries(new FormData(f)), (r) => 'Đã tạo ' + r.code);
      if (r) { close(); render(); orderPanel(r.id); }
    });
    put(body, h('p', { class: 'muted small', style: 'margin:0' }, 'Lệnh dùng phiên bản BOM đã duyệt mới nhất của SKU. Lệnh nháp cần gửi duyệt; người duyệt phải khác người lập.'), f);
  });
}

const ACTION_LABEL = { submit: 'Gửi duyệt', approve: 'Duyệt lệnh', reject: 'Từ chối', cancel: 'Hủy lệnh', request_material: 'Yêu cầu cấp vật tư', assign: 'Phân công', report: 'Báo cáo sản lượng',
  send_qc: 'Hoàn tất SX, gửi QC', pause: 'Tạm dừng', resume: 'Tiếp tục', request_import: 'Yêu cầu nhập kho', settle: 'Quyết toán vật tư', close: 'Đóng lệnh' };

function orderPanel(id) {
  openPanel('Lệnh sản xuất', async (body, close) => {
    const d = await api('/api/production/orders/' + id), o = d.order;
    const again = () => { close(); render(); orderPanel(id); };
    const act = async (a, btn) => {
      if (a === 'request_material') { if (await tx(btn, '/api/production/material-requests', { order_id: id }, r => `Đã lập ${r.code}, chờ kho giao`)) again(); return; }
      if (a === 'assign') { close(); PREFILL.order_id = id; location.hash = '#/phan-cong'; return; }
      if (a === 'report') { close(); PREFILL.order_id = id; location.hash = '#/bao-cao-sl'; return; }
      if (a === 'request_import') { const q = prompt(`Số lượng đề nghị nhập (tối đa ${o.can_request_import} đã đạt QC):`, o.can_request_import); if (!q) return; if (await tx(btn, '/api/production/fg-receipts', { order_id: id, qty: Number(q) }, r => `Đã lập ${r.code}, chờ kho xác nhận`)) again(); return; }
      if (a === 'settle') { const ex = prompt('Giải trình chênh lệch vật tư (bắt buộc nếu có chênh lệch so với định mức):', ''); if (ex == null) return; if (await tx(btn, `/api/production/orders/${id}/settlement`, { explanation: ex }, 'Đã gửi quyết toán, chờ người khác duyệt')) again(); return; }
      const body2 = { action: a };
      if (['reject', 'pause', 'cancel'].includes(a)) { const r = prompt(`${ACTION_LABEL[a]} – lý do (bắt buộc):`); if (!r) return; body2.reason = r; }
      if (a === 'close') { const ex = prompt('Đóng lệnh. Nếu còn tồn tại chưa xử lý, nhập lý do ngoại lệ (chỉ người có quyền duyệt):', ''); if (ex == null) return; if (ex) body2.exception_reason = ex; }
      if (!['reject', 'pause', 'cancel', 'close'].includes(a) && !confirm(`${ACTION_LABEL[a]} lệnh ${o.code}?`)) return;
      if (await tx(btn, `/api/production/orders/${id}/action`, body2, `${ACTION_LABEL[a]}: xong`)) again();
    };
    const s = d.settlement;
    put(body,
      h('div', { class: 'toolbar' }, h('div', { class: 'left' }, h('strong', { style: 'font-size:18px' }, o.code), h('span', { class: 'muted small' }, `${o.sku_name} · ${o.sku_code} · BOM v${o.bom_version || '?'}`)), stPill(o)),
      h('div', { class: 'actions' }, d.actions.map(a => h('button', { class: 'btn' + (['approve', 'submit'].includes(a) ? ' primary' : ['cancel', 'reject'].includes(a) ? ' danger' : ''), type: 'button', onclick: (e) => act(a, e.currentTarget) }, ACTION_LABEL[a] || a)),
        s && s.status === 'cho_duyet' && s.submitted_by !== state.me.user.id && (canDo('approve') || canDo('check')) ? [
          h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (await tx(e.currentTarget, `/api/production/settlements/${s.id}/decide`, { approve: true }, 'Đã duyệt quyết toán')) again(); } }, 'Duyệt quyết toán'),
          h('button', { class: 'btn danger', type: 'button', onclick: async (e) => { const n = prompt('Lý do không duyệt:'); if (!n) return; if (await tx(e.currentTarget, `/api/production/settlements/${s.id}/decide`, { approve: false, note: n }, 'Đã trả lại quyết toán')) again(); } }, 'Không duyệt')] : null),
      h('div', { class: 'dl' }, [['Xưởng', o.workshop_code], ['Thương hiệu', o.brand_name || '—'], ['Loại', o.order_type === 'oem' ? `OEM · ${o.customer_name}` : 'Nội bộ'], ['Hợp đồng', o.contract_code || '—'],
        ['Bắt đầu', dmy(o.start_date) || '—'], ['Hạn hoàn thành', dmy(o.due_date) || '—'], ['Phụ trách', o.manager_name || '—'], ['Ưu tiên', o.priority_label]].map(([a, b]) => h('div', {}, h('span', {}, a), b))),
      h('section', { class: 'card' }, h('div', { class: 'kpis' }, [['Kế hoạch', o.plan_qty], ['Đạt QC', o.qc_pass], ['Đã nhập kho', o.imported], ['Còn thiếu đạt QC', o.missing_qc], ['Còn chờ nhập kho', o.waiting_import], ['Lỗi', o.defect]]
        .map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v))))), h('div', { style: 'padding:8px 14px' }, progressBar(o), dueCell2(o))),
      section('Vật tư theo BOM', ['Vật tư', 'Định mức', 'Đã nhận', 'Đang giao', 'Chênh lệch chờ xử lý'], d.materials.map(x => [`${x.code} · ${x.name}`, `${nf(x.need)} ${x.unit}`, nf(x.received), nf(x.pending), x.open_diff ? h('span', { class: 'risk qua_han' }, nf(x.open_diff)) : '—'])),
      section('Yêu cầu cấp vật tư', ['Số', 'Người lập', 'Trạng thái'], d.requests.map(q => [q.code, q.created_by_name, REQ_STATUS[q.status] || q.status])),
      section('Phân công', ['Số', 'Công đoạn', 'Người làm', 'Sản lượng giao', 'Trạng thái'], d.tasks.map(t => [t.code, t.stage_name, t.assignee_name, nf(t.target_qty), t.status === 'da_ky_nhan' ? 'Đã nhận việc' : 'Chờ nhận việc'])),
      section('Báo cáo sản lượng', ['Số', 'Công đoạn', 'Người báo cáo', 'Thực hiện', 'BTP', 'Lỗi', 'Đạt QC', 'Trạng thái'], d.reports.map(r => [r.code, r.stage_name + (r.is_final ? ' (cuối)' : ''), r.reported_by_name, nf(r.quantity), nf(r.qty_wip), nf(r.qty_defect), r.qc_pass == null ? '—' : nf(r.qc_pass), REP_STATUS[r.status] || r.status])),
      section('Nhập thành phẩm', ['Số', 'Đề nghị', 'Thực nhận', 'Trạng thái'], d.receipts.map(f => [f.code, nf(f.requested_qty), f.received_qty == null ? '—' : nf(f.received_qty), FG_STATUS[f.status] || f.status])),
      s ? section('Quyết toán vật tư', ['Vật tư', 'Đã nhận', 'Định mức theo đạt QC', 'Chênh lệch'], JSON.parse(s.lines || '[]').map(l => [l.material, nf(l.da_nhan), nf(l.dinh_muc_theo_dat_qc), nf(l.chenh_lech)]), `${QT_STATUS[s.status]}${s.explanation ? ' · Giải trình: ' + s.explanation : ''}`) : null,
      section('Lịch sử trạng thái', ['Thời gian', 'Tài khoản', 'Hành động', 'Lý do'], d.history.map(x => [new Date(x.at).toLocaleString('vi-VN'), x.username || 'Hệ thống', x.changes ? (() => { try { const c = JSON.parse(x.changes); return c.tu ? `${c.tu} → ${c.sang}` : x.action; } catch { return x.action; } })() : x.action, x.reason || ''])));
  });
}
const REQ_STATUS = { cho_kho: 'Chờ kho giao', dang_ban_giao: 'Đang bàn giao', da_nhan_du: 'Đã nhận đủ', nhan_thieu: 'Nhận thiếu', nhan_mot_phan: 'Nhận một phần', tu_choi: 'Từ chối', huy: 'Hủy' };
const REP_STATUS = { cho_nghiem_thu: 'Chờ QC/nghiệm thu', da_nghiem_thu: 'Đã nghiệm thu', tra_lai: 'Trả lại' };
const FG_STATUS = { cho_kho_xac_nhan: 'Chờ kho xác nhận', da_nhap: 'Đã nhập', nhap_thieu: 'Nhập thiếu', tu_choi: 'Kho từ chối' };
const QT_STATUS = { cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', tu_choi: 'Không duyệt' };
const MOVE_ST = { cho_ky_nhan: 'Chờ nhận', da_ky_nhan: 'Đã nhận đủ', nhan_thieu: 'Nhận thiếu', tu_choi: 'Từ chối' };

function section(title, head, rows, note) {
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, title), note ? h('span', { class: 'muted small' }, note) : h('span', { class: 'muted small' }, rows.length + ' dòng')),
    rows.length ? h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, head.map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h('td', { 'data-label': head[i] }, c))))))) : h('p', { class: 'empty', style: 'padding:12px' }, 'Chưa có.'));
}

const PREFILL = {};
async function ordersFor(tabs) {
  const r = await api('/api/production/orders?pageSize=100');
  return r.items.filter(o => tabs.includes(o.status));
}
const orderOpts = (list) => list.map(o => [o.id, `${o.code} · ${o.sku_name} (${STATUS_SHORT(o)})`]);
const STATUS_SHORT = (o) => `${o.status_label}, đạt ${nf(o.qc_pass)}/${nf(o.plan_qty)}`;

// ---------- 01. Kế hoạch sản xuất ----------
async function pagePlans(root) {
  const m = await meta(), plans = await api('/api/production/plans'), ws = await api('/api/workshops');
  const P_ST = { nhap: 'Nháp', cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt' };
  const lines = h('div', { class: 'lines' });
  const addLine = () => lines.append(h('div', { class: 'row' },
    field('SKU', select('sku_id', m.skus.map(k => [k.id, `${k.code} · ${k.name}`]))), field('Xưởng', select('workshop_id', ws.map(w => [w.id, w.code]))),
    field('Nhu cầu (đơn/OEM/dự báo)', h('input', { name: 'demand_qty', type: 'number', min: 1, required: true })), field('Hạn cần', h('input', { name: 'due_date', type: 'date' })),
    field('Nguồn', select('source', [['Đơn hàng', 'Đơn hàng'], ['OEM', 'OEM'], ['Dự báo', 'Dự báo'], ['Tồn an toàn', 'Tồn an toàn']]))));
  addLine();
  const form = h('form', {}, h('div', { class: 'form-grid' }, field('Kỳ kế hoạch', h('input', { name: 'period', type: 'month', required: true, value: new Date().toISOString().slice(0, 7) })), field('Ghi chú', h('input', { name: 'note' }))),
    lines, h('div', { style: 'display:flex;gap:8px;padding:0 14px 14px' }, h('button', { class: 'btn', type: 'button', onclick: addLine }, '+ Thêm dòng'), h('button', { class: 'btn primary', type: 'submit' }, 'Lập kế hoạch')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rows = [...lines.children].map(r => Object.fromEntries([...r.querySelectorAll('input,select')].map(x => [x.name, x.value])));
    if (await tx(form.querySelector('button[type=submit]'), '/api/production/plans', { period: form.period.value, note: form.note.value, lines: rows }, r => `Đã lập ${r.code}`)) render();
  });
  const doPlan = (p, a) => async (e) => {
    const b = {}; if (a === 'reject') { b.reason = prompt('Lý do từ chối:'); if (!b.reason) return; }
    const r = await tx(e.currentTarget, `/api/production/plans/${p.id}/${a}`, b, a === 'generate' ? (r) => `Đã lập ${r.made.length} lệnh nháp${r.skipped.length ? '; bỏ qua: ' + r.skipped.join('; ') : ''}` : 'Đã cập nhật kế hoạch');
    if (r) render();
  };
  put(root,
    canDo('submit') ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Lập kế hoạch sản xuất'), h('span', { class: 'muted small' }, 'Cần sản xuất = nhu cầu − tồn thành phẩm khả dụng − lượng đang sản xuất; SKU ngừng không được đề xuất')), form) : null,
    plans.length ? plans.map(p => h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', {}, `${p.code} · Kỳ ${p.period}`), h('span', { class: 'pill ' + (p.status === 'da_duyet' ? 'ok' : 'p1') }, P_ST[p.status] || p.status),
        h('div', { class: 'actions' },
          p.status === 'nhap' && canDo('submit') ? h('button', { class: 'btn', type: 'button', onclick: doPlan(p, 'submit') }, 'Gửi duyệt') : null,
          p.status === 'cho_duyet' && canDo('approve') && p.created_by !== state.me.user.id ? [h('button', { class: 'btn primary', type: 'button', onclick: doPlan(p, 'approve') }, 'Duyệt'), h('button', { class: 'btn danger', type: 'button', onclick: doPlan(p, 'reject') }, 'Từ chối')] : null,
          p.status === 'da_duyet' && canDo('submit') && p.lines.some(l => !l.order_code && l.need_qty > 0) ? h('button', { class: 'btn create', type: 'button', onclick: doPlan(p, 'generate') }, 'Lập lệnh từ kế hoạch') : null)),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['SKU', 'Xưởng', 'Nguồn', 'Nhu cầu', 'Tồn TP khả dụng', 'Đang sản xuất', 'Cần sản xuất', 'Hạn', 'Lệnh'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, p.lines.map(l => h('tr', {}, h('td', { 'data-label': 'SKU' }, `${l.sku_code} · ${l.sku_name}`), h('td', { 'data-label': 'Xưởng' }, wtag(l.workshop_code)), h('td', { 'data-label': 'Nguồn' }, l.source),
          h('td', { class: 'num', 'data-label': 'Nhu cầu' }, nf(l.demand_qty)), h('td', { class: 'num', 'data-label': 'Tồn TP' }, nf(l.available_qty)), h('td', { class: 'num', 'data-label': 'Đang SX' }, nf(l.wip_qty)),
          h('td', { class: 'num', 'data-label': 'Cần SX' }, h('strong', {}, nf(l.need_qty))), h('td', { 'data-label': 'Hạn' }, dmy(l.due_date)), h('td', { 'data-label': 'Lệnh' }, l.order_code || '—')))))))) : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Chưa có kế hoạch.')));
}

// ---------- 03. Lịch sản xuất ----------
async function pageSchedule(root) {
  const from = PREFILL.from || new Date().toISOString().slice(0, 10), to = new Date(Date.parse(from) + 13 * 864e5).toISOString().slice(0, 10);
  const [d, orders, workers] = await Promise.all([api(`/api/production/schedules?from=${from}&to=${to}`), ordersFor(['cho_vat_tu', 'da_cap_vat_tu', 'dang_san_xuat', 'tam_dung']), api('/api/production/workers')]);
  const f = h('form', { class: 'form-grid' }, field('Lệnh', select('order_id', orderOpts(orders))), field('Ngày', h('input', { name: 'work_date', type: 'date', required: true, value: from })),
    field('Ca', select('shift', [['Ca 1', 'Ca 1'], ['Ca 2', 'Ca 2'], ['Ca 3', 'Ca 3'], ['Hành chính', 'Hành chính']])), field('Máy', h('input', { name: 'machine', placeholder: 'vd: Máy buộc FSP-07' })),
    field('Nhân sự', select('worker_id', [['', '— Chưa xếp —']].concat(workers.map(u => [u.id, u.full_name])))), field('Sản lượng kế hoạch', h('input', { name: 'planned_qty', type: 'number', min: 0 })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Xếp lịch')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/schedules', Object.fromEntries(new FormData(f)), 'Đã xếp lịch')) render(); });
  const conflicts = d.items.filter(i => i.conflicts.length).length;
  put(root,
    canDo('submit') && orders.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Xếp lịch theo ca, máy, nhân sự')), f) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `Lịch ${dmy(from)} – ${dmy(to)}`), conflicts ? h('span', { class: 'conflict' }, `${conflicts} dòng xung đột nguồn lực`) : h('span', { class: 'muted small' }, 'Không có xung đột')),
      d.items.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Ngày', 'Ca', 'Lệnh', 'Sản phẩm', 'Máy', 'Nhân sự', 'SL kế hoạch', 'Xung đột'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, d.items.map(i => h('tr', {}, h('td', { 'data-label': 'Ngày' }, dmy(i.work_date)), h('td', { 'data-label': 'Ca' }, i.shift), h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(i.order_id); } }, i.order_code)),
          h('td', { 'data-label': 'Sản phẩm' }, i.sku_name), h('td', { 'data-label': 'Máy' }, i.machine || '—'), h('td', { 'data-label': 'Nhân sự' }, i.worker_name || '—'), h('td', { class: 'num', 'data-label': 'SL' }, nf(i.planned_qty)),
          h('td', { 'data-label': 'Xung đột' }, i.conflicts.length ? h('span', { class: 'conflict' }, i.conflicts.join(', ')) : '—')))))) : h('p', { class: 'empty' }, 'Chưa có lịch trong khoảng này.')));
}

// ---------- 04. Yêu cầu cấp vật tư ----------
async function pageMatRequests(root) {
  const [reqs, orders] = await Promise.all([api('/api/production/material-requests'), canDo('submit') ? ordersFor(['cho_vat_tu', 'da_cap_vat_tu', 'dang_san_xuat']) : []]);
  const f = h('form', { class: 'form-grid' }, field('Lệnh sản xuất', select('order_id', orderOpts(orders), PREFILL.order_id)),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập yêu cầu theo định mức BOM')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/material-requests', { order_id: f.order_id.value }, r => `Đã lập ${r.code}, chờ kho giao`)) render(); });
  const receive = (l) => async (e) => {
    const mode = prompt(`Nhận ${l.material_code}: giao ${nf(l.issued_qty)} ${l.unit}.\nGõ: du (nhận đủ) · thieu (nhận thiếu) · tu_choi (từ chối)`, 'du'); if (!mode) return;
    const b = { mode: mode.trim() };
    if (b.mode === 'thieu') { b.received_qty = Number(prompt('Số thực nhận:', '')); b.reason = prompt('Lý do thiếu (bắt buộc):', ''); if (!b.reason) return; }
    if (b.mode === 'tu_choi') { b.reason = prompt('Lý do từ chối (bắt buộc):', ''); if (!b.reason) return; }
    if (await tx(e.currentTarget, `/api/stock/moves/${l.move_id}/receive`, b, 'Đã xác nhận')) render();
  };
  const resolve = (l) => async (e) => {
    const r = prompt(`Chênh lệch ${nf(l.discrepancy_qty)} ${l.unit} (${l.move_code}).\nGõ: con_trong_kho · hao_hut`, 'con_trong_kho'); if (!r) return;
    const note = prompt('Biên bản / lý do xử lý (bắt buộc):', ''); if (!note) return;
    if (await tx(e.currentTarget, `/api/stock/moves/${l.move_id}/resolve`, { resolution: r.trim(), note }, 'Đã xử lý chênh lệch')) render();
  };
  delete PREFILL.order_id;
  put(root,
    canDo('submit') && orders.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Đề nghị kho cấp vật tư theo lệnh'), h('span', { class: 'muted small' }, 'Số đề nghị = định mức BOM − đã nhận − đang giao. Kho không được cấp vượt tồn khả dụng')), f) : null,
    reqs.length ? reqs.map(q => h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', {}, `${q.code} · ${q.order_code}`), h('span', { class: 'muted small' }, `${q.sku_name} · kho ${q.warehouse_code} · lập bởi ${q.created_by_name}`),
        h('span', { class: 'pill ' + (q.status === 'da_nhan_du' ? 'ok' : ['nhan_thieu', 'tu_choi'].includes(q.status) ? 'p0' : 'p1') }, REQ_STATUS[q.status] || q.status),
        q.can_issue ? h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (!confirm(`Giao vật tư theo ${q.code}? Người nhận: ${q.created_by_name}.`)) return; if (await tx(e.currentTarget, `/api/production/material-requests/${q.id}/issue`, {}, r => `Đã lập ${r.moves.join(', ')}, chờ người nhận xác nhận`)) render(); } }, 'Kho giao vật tư') : null),
      h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Đề nghị', 'Phiếu giao', 'Đã giao', 'Thực nhận', 'Chênh lệch', 'Trạng thái', 'Thao tác'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, q.lines.map(l => h('tr', {}, h('td', { 'data-label': 'Vật tư' }, `${l.material_code} · ${l.material_name}`), h('td', { class: 'num', 'data-label': 'Đề nghị' }, `${nf(l.requested_qty)} ${l.unit}`),
          h('td', { 'data-label': 'Phiếu' }, l.move_code || '—'), h('td', { class: 'num', 'data-label': 'Đã giao' }, nf(l.issued_qty)), h('td', { class: 'num', 'data-label': 'Thực nhận' }, l.received_qty == null ? '—' : nf(l.received_qty)),
          h('td', { 'data-label': 'Chênh lệch' }, l.discrepancy_qty ? h('span', { class: l.discrepancy_status === 'cho_xu_ly' ? 'risk qua_han' : 'muted' }, `${nf(l.discrepancy_qty)} · ${l.discrepancy_status === 'cho_xu_ly' ? 'chờ xử lý' : l.discrepancy_status === 'hao_hut' ? 'hao hụt' : 'còn trong kho'}`) : '—'),
          h('td', { 'data-label': 'Trạng thái' }, MOVE_ST[l.move_status] || (l.move_status ? l.move_status : 'Chờ kho')),
          h('td', { 'data-label': 'Thao tác' }, h('div', { class: 'actions' }, l.can_receive ? h('button', { class: 'btn primary', type: 'button', onclick: receive(l) }, 'Xác nhận nhận') : null,
            l.discrepancy_status === 'cho_xu_ly' && canDo('stock') && l.receiver_id !== state.me.user.id ? h('button', { class: 'btn', type: 'button', onclick: resolve(l) }, 'Xử lý chênh lệch') : null))))))))) : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Chưa có yêu cầu cấp vật tư.')));
}

// ---------- 05. Phân công sản xuất ----------
async function pageAssign(root) {
  const m = await meta();
  const [list, orders, workers] = await Promise.all([api('/api/production/assignments'), canDo('submit') ? ordersFor(['da_cap_vat_tu', 'dang_san_xuat']) : [], canDo('submit') ? api('/api/production/workers') : []]);
  const stageSel = h('select', { name: 'stage_id' });
  const fillStages = (oid) => { const o = orders.find(x => String(x.id) === String(oid)); stageSel.replaceChildren(...m.stages.filter(s => !o || s.product_group === o.product_group).map(s => h('option', { value: s.id }, `${s.seq}. ${s.name}${s.is_final ? ' (cuối)' : ''}`))); };
  const oSel = select('order_id', orderOpts(orders), PREFILL.order_id, { onchange: (e) => fillStages(e.target.value) });
  fillStages(oSel.value);
  const f = h('form', { class: 'form-grid' }, field('Lệnh', oSel), field('Công đoạn', stageSel), field('Người làm', select('assignee_id', workers.map(u => [u.id, u.full_name]))),
    field('Máy', h('input', { name: 'machine' })), field('Sản lượng giao', h('input', { name: 'target_qty', type: 'number', min: 0 })), field('Hạn', h('input', { name: 'due_date', type: 'date' })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Giao việc')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/assignments', Object.fromEntries(new FormData(f)), r => `Đã giao ${r.code}; người làm phải xác nhận nhận việc`)) render(); });
  delete PREFILL.order_id;
  put(root,
    canDo('submit') && orders.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Giao việc theo công đoạn'), h('span', { class: 'muted small' }, 'Dùng chung hệ thống giao việc; chỉ người nhận được xác nhận nhận việc')), f) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phân công'), h('span', { class: 'muted small' }, list.length + ' việc')),
      list.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Số', 'Lệnh', 'Công đoạn', 'Người làm', 'Máy', 'Sản lượng', 'Hạn', 'Giao bởi', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, list.map(t => h('tr', {}, h('td', { 'data-label': 'Số' }, t.code), h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(t.order_id); } }, t.order_code)),
          h('td', { 'data-label': 'Công đoạn' }, t.stage_name), h('td', { 'data-label': 'Người làm' }, t.assignee_name), h('td', { 'data-label': 'Máy' }, t.machine || '—'), h('td', { class: 'num', 'data-label': 'Sản lượng' }, nf(t.target_qty)),
          h('td', { 'data-label': 'Hạn' }, dmy(t.due_date)), h('td', { 'data-label': 'Giao bởi' }, t.assigned_by_name),
          h('td', { 'data-label': 'Trạng thái' }, t.can_sign ? h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (await tx(e.currentTarget, `/api/tasks/${t.id}/sign`, {}, 'Đã nhận việc')) render(); } }, 'Nhận việc') : (t.status === 'da_ky_nhan' ? 'Đã nhận việc' : 'Chờ nhận việc'))))))) : h('p', { class: 'empty' }, 'Chưa có phân công.')));
}

// ---------- 06. Báo cáo sản lượng (và Báo lỗi QC trên điện thoại) ----------
async function pageReports2(root) {
  const m = await meta(), focusDefect = location.hash.includes('bao-loi');
  const [list, orders] = await Promise.all([api('/api/production/reports'), canDo('create') ? ordersFor(['da_cap_vat_tu', 'dang_san_xuat']) : []]);
  const stageSel = h('select', { name: 'stage_id' });
  const fillStages = (oid) => { const o = orders.find(x => String(x.id) === String(oid)); stageSel.replaceChildren(...m.stages.filter(s => !o || s.product_group === o.product_group).map(s => h('option', { value: s.id }, `${s.seq}. ${s.name}${s.is_final ? ' (cuối – tính thành phẩm)' : ''}`))); };
  const oSel = select('order_id', orderOpts(orders), PREFILL.order_id, { onchange: (e) => fillStages(e.target.value) }); fillStages(oSel.value);
  const f = h('form', { class: 'form-grid' }, field('Lệnh', oSel), field('Công đoạn', stageSel), field('Ngày', h('input', { name: 'work_date', type: 'date', value: new Date().toISOString().slice(0, 10) })),
    field('Ca', select('shift', [['Ca 1', 'Ca 1'], ['Ca 2', 'Ca 2'], ['Ca 3', 'Ca 3']])), field('Số thực hiện', h('input', { name: 'qty_done', type: 'number', min: 0, value: focusDefect ? 0 : '' })),
    field('Bán thành phẩm', h('input', { name: 'qty_wip', type: 'number', min: 0 })), field(focusDefect ? 'Số lỗi phát hiện' : 'Hàng lỗi', h('input', { name: 'qty_defect', type: 'number', min: 0, required: focusDefect })),
    field('Làm lại', h('input', { name: 'qty_rework', type: 'number', min: 0 })), field(focusDefect ? 'Mô tả lỗi, nguyên nhân' : 'Ghi chú', h('input', { name: 'note', required: focusDefect })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, focusDefect ? 'Gửi báo lỗi' : 'Gửi báo cáo')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/reports', Object.fromEntries(new FormData(f)), r => `Đã gửi ${r.code}, chờ QC/nghiệm thu`)) render(); });
  delete PREFILL.order_id;
  const accept = (r) => async (e) => {
    const q = prompt(`QC/nghiệm thu ${r.code}: thực hiện ${nf(r.quantity)}. Số ĐẠT QC:`, r.quantity); if (q == null) return;
    if (await tx(e.currentTarget, `/api/reports/${r.id}/accept`, { qc_pass: Number(q) }, 'Đã nghiệm thu')) render();
  };
  const ret = (r) => async (e) => { const why = prompt('Lý do trả lại:'); if (!why) return; if (await tx(e.currentTarget, `/api/reports/${r.id}/return`, { reason: why }, 'Đã trả lại báo cáo')) render(); };
  put(root,
    canDo('create') ? (orders.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, focusDefect ? 'Báo lỗi QC' : 'Nhập kết quả ca / công đoạn'), h('span', { class: 'muted small' }, 'Chỉ công đoạn cuối được tính thành phẩm; người báo cáo không tự nghiệm thu')), f)
      : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Bạn chưa có lệnh đang sản xuất được phân công.'))) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Báo cáo sản lượng'), h('span', { class: 'muted small' }, list.length + ' báo cáo')),
      list.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Số', 'Lệnh', 'Công đoạn', 'Ngày / ca', 'Người báo cáo', 'Thực hiện', 'BTP', 'Lỗi', 'Làm lại', 'Đạt QC', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, list.map(r => h('tr', {}, h('td', { 'data-label': 'Số' }, r.code), h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(r.order_id); } }, r.order_code)),
          h('td', { 'data-label': 'Công đoạn' }, r.stage_name + (r.is_final ? ' (cuối)' : '')), h('td', { 'data-label': 'Ngày' }, `${dmy(r.work_date)} ${r.shift || ''}`), h('td', { 'data-label': 'Báo cáo' }, r.reported_by_name),
          h('td', { class: 'num', 'data-label': 'Thực hiện' }, nf(r.quantity)), h('td', { class: 'num', 'data-label': 'BTP' }, nf(r.qty_wip)), h('td', { class: 'num', 'data-label': 'Lỗi' }, nf(r.qty_defect)), h('td', { class: 'num', 'data-label': 'Làm lại' }, nf(r.qty_rework)),
          h('td', { class: 'num', 'data-label': 'Đạt QC' }, r.qc_pass == null ? '—' : nf(r.qc_pass)),
          h('td', { 'data-label': 'Trạng thái' }, r.can_accept ? h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: accept(r) }, 'QC / nghiệm thu'), h('button', { class: 'btn', type: 'button', onclick: ret(r) }, 'Trả lại')) : REP_STATUS[r.status] || r.status)))))) : h('p', { class: 'empty' }, 'Chưa có báo cáo.')));
}

// ---------- 07. Yêu cầu nhập thành phẩm ----------
async function pageFgReceipts(root) {
  const [list, orders] = await Promise.all([api('/api/production/fg-receipts'), canDo('submit') ? ordersFor(['dang_san_xuat', 'cho_qc', 'cho_nhap_kho']) : []]);
  const ready = orders.filter(o => o.can_request_import > 0);
  const f = h('form', { class: 'form-grid' }, field('Lệnh (chỉ lệnh có hàng đạt QC chưa nhập)', select('order_id', ready.map(o => [o.id, `${o.code} · ${o.sku_name} · còn đề nghị được ${nf(o.can_request_import)} ${o.unit}`]))),
    field('Số lượng đề nghị nhập', h('input', { name: 'qty', type: 'number', min: 1, required: true })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Đề nghị nhập kho')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/fg-receipts', Object.fromEntries(new FormData(f)), r => `Đã lập ${r.code}, chờ kho xác nhận`)) render(); });
  const confirmFg = (x) => async (e) => {
    const mode = prompt(`Xác nhận ${x.code}: đề nghị ${nf(x.requested_qty)} ${x.unit}.\nGõ: du · thieu · tu_choi`, 'du'); if (!mode) return;
    const b = { mode: mode.trim() };
    if (b.mode === 'thieu') { b.received_qty = Number(prompt('Số thực nhận:', '')); b.reason = prompt('Lý do (bắt buộc):', ''); if (!b.reason) return; }
    if (b.mode === 'tu_choi') { b.reason = prompt('Lý do từ chối (bắt buộc):', ''); if (!b.reason) return; }
    if (await tx(e.currentTarget, `/api/production/fg-receipts/${x.id}/confirm`, b, 'Đã xác nhận nhập kho')) render();
  };
  put(root,
    canDo('submit') ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Đề nghị nhập thành phẩm'), h('span', { class: 'muted small' }, 'Chỉ hàng đạt QC; kho kiểm đếm và xác nhận số thực nhận; hàng OEM giữ riêng theo hợp đồng')),
      ready.length ? f : h('p', { class: 'empty' }, 'Không có lệnh nào còn hàng đạt QC chưa đề nghị nhập.')) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phiếu nhập thành phẩm'), h('span', { class: 'muted small' }, list.length + ' phiếu')),
      list.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Số', 'Lệnh', 'Sản phẩm', 'Chủ hàng', 'Kho', 'Đề nghị', 'Thực nhận', 'Người đề nghị', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, list.map(x => h('tr', {}, h('td', { 'data-label': 'Số' }, x.code), h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(x.order_id); } }, x.order_code)),
          h('td', { 'data-label': 'Sản phẩm' }, x.sku_name), h('td', { 'data-label': 'Chủ hàng' }, x.order_type === 'oem' ? `OEM · ${x.customer_name}` : 'Công ty'), h('td', { 'data-label': 'Kho' }, x.warehouse_code),
          h('td', { class: 'num', 'data-label': 'Đề nghị' }, `${nf(x.requested_qty)} ${x.unit}`), h('td', { class: 'num', 'data-label': 'Thực nhận' }, x.received_qty == null ? '—' : nf(x.received_qty)), h('td', { 'data-label': 'Người đề nghị' }, x.requested_by_name),
          h('td', { 'data-label': 'Trạng thái' }, x.can_confirm ? h('button', { class: 'btn primary', type: 'button', onclick: confirmFg(x) }, 'Kho xác nhận') : FG_STATUS[x.status] || x.status)))))) : h('p', { class: 'empty' }, 'Chưa có phiếu.')));
}

// ---------- 08. Tiến độ sản xuất ----------
async function pageProgress(root) {
  const r = await api('/api/production/orders?pageSize=100');
  const act = r.items.filter(o => !['hoan_thanh', 'da_dong', 'huy', 'nhap'].includes(o.status));
  put(root, h('section', { class: 'card' }, h('div', { class: 'kpis' }, [['Lệnh đang theo dõi', act.length, ''], ['Quá hạn', r.kpi.qua_han, 'bad'], ['Nguy cơ chậm', r.kpi.nguy_co, 'warn'], ['Còn thiếu đạt QC', act.reduce((a, o) => a + o.missing_qc, 0), '']]
    .map(([l, v, c]) => h('div', { class: 'kpi ' + c }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v)))))),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tiến độ từng lệnh'), h('span', { class: 'muted small' }, 'Nguy cơ chậm: tốc độ đạt QC thực tế thấp hơn tốc độ cần để kịp hạn. Không tự đổi hạn giao khách.')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Lệnh', 'Sản phẩm', 'Xưởng', 'Kế hoạch', 'Đạt QC', 'Còn thiếu', 'Chờ nhập', 'Hạn', 'Tiến độ', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, act.map(o => h('tr', {}, h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(o.id); } }, h('strong', {}, o.code))), h('td', { class: 'wrap', 'data-label': 'Sản phẩm' }, o.sku_name),
          h('td', { 'data-label': 'Xưởng' }, wtag(o.workshop_code)), h('td', { class: 'num', 'data-label': 'Kế hoạch' }, nf(o.plan_qty)), h('td', { class: 'num', 'data-label': 'Đạt QC' }, nf(o.qc_pass)), h('td', { class: 'num', 'data-label': 'Còn thiếu' }, nf(o.missing_qc)),
          h('td', { class: 'num', 'data-label': 'Chờ nhập' }, nf(o.waiting_import)), h('td', { 'data-label': 'Hạn' }, dueCell2(o)), h('td', { 'data-label': 'Tiến độ' }, progressBar(o)), h('td', { 'data-label': 'Trạng thái' }, stPill(o)))))))));
}

// ---------- 09. Thống kê sản xuất ----------
const sf = { from: new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), to: new Date().toISOString().slice(0, 10), period: 'all', by: 'workshop' };
async function pageStats(root) {
  const d = await api('/api/production/stats?' + new URLSearchParams(sf));
  const ch = (k) => (e) => { sf[k] = e.target.value; render(); };
  const BY = { workshop: 'Xưởng', sku: 'SKU', order: 'Lệnh', worker: 'Người', brand: 'Thương hiệu', stage: 'Công đoạn' };
  const tot = d.rows.reduce((a, r) => ({ done: a.done + r.qty_done, qc: a.qc + r.qc_pass_final, def: a.def + r.defect }), { done: 0, qc: 0, def: 0 });
  put(root,
    h('section', { class: 'card filters' }, field('Từ ngày', h('input', { type: 'date', value: sf.from, onchange: ch('from') })), field('Đến ngày', h('input', { type: 'date', value: sf.to, onchange: ch('to') })),
      field('Kỳ', select('period', [['all', 'Toàn kỳ'], ['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng']], sf.period, { onchange: ch('period') })),
      field('Theo', select('by', Object.entries(BY), sf.by, { onchange: ch('by') }))),
    h('section', { class: 'card' }, h('div', { class: 'kpis' }, [['Sản lượng thực hiện (mọi công đoạn)', tot.done], ['Thành phẩm đạt QC (công đoạn cuối)', tot.qc], ['Lỗi', tot.def]].map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v)))))),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `Thống kê theo ${BY[d.by].toLowerCase()}`), h('span', { class: 'muted small' }, 'Từ báo cáo sản lượng; bấm mã lệnh để mở chứng từ nguồn')),
      d.rows.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Kỳ', BY[d.by], 'Thực hiện', 'Đạt QC (cuối)', 'Lỗi', 'Số báo cáo', 'Lệnh nguồn'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, d.rows.map(r => h('tr', {}, h('td', { 'data-label': 'Kỳ' }, r.period), h('td', { 'data-label': BY[d.by] }, `${r.key} · ${r.label}`), h('td', { class: 'num', 'data-label': 'Thực hiện' }, nf(r.qty_done)),
          h('td', { class: 'num', 'data-label': 'Đạt QC' }, nf(r.qc_pass_final)), h('td', { class: 'num', 'data-label': 'Lỗi' }, nf(r.defect)), h('td', { class: 'num', 'data-label': 'Báo cáo' }, r.reports),
          h('td', { class: 'wrap', 'data-label': 'Lệnh nguồn' }, r.orders.map(c => h('a', { href: '#', style: 'margin-right:6px', onclick: async (e) => { e.preventDefault(); const x = await api('/api/production/orders?pageSize=100&q=' + encodeURIComponent(c)); if (x.items[0]) orderPanel(x.items[0].id); } }, c)))))))) : h('p', { class: 'empty' }, 'Không có báo cáo sản lượng trong khoảng này.')));
}

// ---------- Phê duyệt chờ xử lý: gom lệnh, kế hoạch, quyết toán, BOM + chứng từ kho ----------
async function pageApprovalsAll(root) {
  const holder = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  const docs = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  put(root, holder, docs);
  await pageDocs(docs);
  if (!canDo('approve') && !canDo('check')) return;
  const [ord, plans] = await Promise.all([api('/api/production/orders?pageSize=100&tab=nhap_duyet'), api('/api/production/plans')]);
  const all = await api('/api/production/orders?pageSize=100&tab=cho_quyet_toan');
  const rows = [
    ...ord.items.filter(o => o.status === 'cho_duyet').map(o => ['Lệnh sản xuất', o.code, `${o.sku_name} · ${nf(o.plan_qty)} ${o.unit}`, () => orderPanel(o.id)]),
    ...plans.filter(p => p.status === 'cho_duyet').map(p => ['Kế hoạch', p.code, `Kỳ ${p.period} · ${p.lines.length} dòng`, () => { location.hash = '#/ke-hoach'; }]),
    ...all.items.map(o => ['Quyết toán', o.code, o.sku_name, () => orderPanel(o.id)])];
  put(holder, section('Sản xuất chờ duyệt', ['Loại', 'Số', 'Nội dung', ''], rows.map(([a, b, c, go]) => [a, b, c, h('button', { class: 'btn', type: 'button', onclick: go }, 'Mở')])));
}

// ---------- 03. Sản phẩm & Nguyên vật liệu: SKU và BOM có phiên bản ----------
let skuOpen = null;
async function pageProducts(root) {
  const [d, m, mats] = await Promise.all([api('/api/products/skus'), meta(), api('/api/catalog/materials')]);
  const f = h('form', { class: 'form-grid' }, field('Mã SKU', h('input', { name: 'code', required: true })), field('Tên', h('input', { name: 'name', required: true })),
    field('Nhóm', select('product_group', Object.entries(d.groups))), field('ĐVT', h('input', { name: 'unit', required: true, placeholder: 'bộ / cây / cái' })),
    field('Thương hiệu', select('brand_id', [['', '—']].concat(m.brands.map(b => [b.id, b.name])))), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Thêm SKU')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); try { await api('/api/products/skus', { method: 'POST', body: Object.fromEntries(new FormData(f)) }); toast('Đã thêm SKU'); PMETA = null; render(); } catch (err) { toast(err.message, true); } });
  const bomBox = h('div', {});
  const showBom = async (k) => {
    skuOpen = k.id;
    const boms = await api(`/api/products/skus/${k.id}/boms`);
    const lines = h('div', { class: 'lines' });
    const add = () => lines.append(h('div', { class: 'row' }, field('Vật tư', select('material_id', mats.map(x => [x.id, `${x.code} · ${x.name} (${x.unit})`]))),
      field('Lượng dùng / 1 ' + k.unit, h('input', { name: 'qty_per_unit', type: 'number', step: 'any', min: 0, required: true })), field('Hao hụt (%)', h('input', { name: 'loss_pct', type: 'number', step: 'any', min: 0, max: 50, value: 0 }))));
    add();
    const bf = h('form', {}, lines, h('div', { style: 'display:flex;gap:8px;padding:0 14px 14px' }, h('button', { class: 'btn', type: 'button', onclick: add }, '+ Dòng'), h('button', { class: 'btn primary', type: 'submit' }, 'Tạo phiên bản BOM mới')));
    bf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const items = [...lines.children].map(r => { const v = Object.fromEntries([...r.querySelectorAll('input,select')].map(x => [x.name, x.value])); return { material_id: v.material_id, qty_per_unit: Number(v.qty_per_unit), loss_rate: Number(v.loss_pct || 0) / 100 }; });
      if (await tx(bf.querySelector('button[type=submit]'), '/api/products/boms', { sku_id: k.id, items }, r => `Đã tạo BOM v${r.version} (chờ duyệt)`)) showBom(k);
    });
    put(bomBox, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `BOM · ${k.code} ${k.name}`), h('span', { class: 'muted small' }, 'BOM đã duyệt không sửa; thay đổi = phiên bản mới. Lệnh đã phát hành giữ phiên bản cũ.')),
      boms.map(b => h('div', { style: 'padding:0 14px 12px' }, h('div', { class: 'toolbar' }, h('strong', {}, `Phiên bản ${b.version} · ${b.status === 'da_duyet' ? 'Đã duyệt' : 'Nháp – chờ duyệt'}`),
        h('span', { class: 'muted small' }, `Lập: ${b.created_by_name}${b.approved_by_name ? ' · Duyệt: ' + b.approved_by_name : ''}`),
        b.can_approve ? h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (await tx(e.currentTarget, `/api/products/boms/${b.id}/approve`, {}, 'Đã duyệt BOM')) { PMETA = null; showBom(k); } } }, 'Duyệt BOM') : null),
        h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Lượng / ĐV', 'Hao hụt', 'ĐVT'].map(x => h('th', { scope: 'col' }, x)))),
          h('tbody', {}, b.items.map(i => h('tr', {}, h('td', {}, `${i.material_code} · ${i.material_name}`), h('td', { class: 'num' }, nf(i.qty_per_unit)), h('td', { class: 'num' }, (i.loss_rate * 100).toLocaleString('vi-VN') + '%'), h('td', {}, i.unit))))))),
      canDo('create') ? bf : null));
  };
  put(root,
    canDo('manage_catalog') ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Thêm SKU sản xuất'), h('span', { class: 'muted small' }, 'Cây thương hiệu → nhóm → dòng → mẫu → SKU đầy đủ thuộc giai đoạn 1 (nhóm 03)')), f) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'SKU sản xuất'), h('span', { class: 'muted small' }, d.skus.length + ' SKU')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã SKU', 'Tên', 'Nhóm', 'ĐVT', 'Thương hiệu', 'BOM đã duyệt', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, d.skus.map(k => h('tr', {}, h('td', { 'data-label': 'Mã' }, h('strong', {}, k.code)), h('td', { 'data-label': 'Tên' }, k.name), h('td', { 'data-label': 'Nhóm' }, d.groups[k.product_group]), h('td', { 'data-label': 'ĐVT' }, k.unit),
          h('td', { 'data-label': 'Thương hiệu' }, k.brand_name || '—'), h('td', { 'data-label': 'BOM' }, k.bom_version ? 'v' + k.bom_version : h('span', { class: 'risk nguy_co' }, 'Chưa có')),
          h('td', { 'data-label': '' }, h('button', { class: 'btn', type: 'button', onclick: () => showBom(k) }, 'Xem BOM')))))))),
    bomBox);
  if (skuOpen) { const k = d.skus.find(x => x.id === skuOpen); if (k) showBom(k); }
}
