'use strict';
// Giao diện phân hệ 02. Kế hoạch & Sản xuất (V2.3: 10 mục con, bán thành phẩm; V2.4: nhóm sản xuất, ẩn Xưởng khi một địa điểm) và trang SKU/BOM (nhóm 03).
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
  // Đóng bằng nút ✕, bấm ra ngoài, phím Esc, hoặc khi chuyển sang màn hình khác (không để bảng treo che trang mới)
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.vd-pop') && wrap === [...document.querySelectorAll('.overlay')].pop()) close(); };
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); window.removeEventListener('hashchange', close); };
  document.addEventListener('keydown', onKey); window.addEventListener('hashchange', close);
  const body = h('div', { class: 'panel-body' }, h('p', { class: 'muted' }, 'Đang tải…'));
  const wrap = h('div', { class: 'overlay', onclick: (e) => { if (e.target === wrap) close(); } },
    h('div', { class: 'panel', role: 'dialog', 'aria-label': title }, h('div', { class: 'panel-head' }, h('h2', {}, title), h('button', { class: 'btn', type: 'button', onclick: close, 'aria-label': 'Đóng' }, '✕')), body));
  document.body.append(wrap);
  Promise.resolve(build(body, close)).catch(e => put(body, h('p', { class: 'error' }, e.message)));
  return close;
}

// ---------- 02. Lệnh sản xuất ----------
const of = { q: '', workshop: '', team: '', brand: '', priority: '', due: '', manager: '', purpose: '', contract: '', plan: '', tab: '', page: 1, pageSize: 20 };
const teamName = (o) => o.team_name || '';
// Một địa điểm sản xuất (V2.4): không hiện mã xưởng, chỉ hiện nhóm sản xuất
const SINGLE = () => !PMETA || PMETA.singleSite !== false;
const wsTeam = (o) => SINGLE() ? h('span', {}, o.team_name || '—') : h('div', {}, wtag(o.workshop_code), o.team_name ? h('div', { class: 'muted small' }, o.team_name) : null);
// Danh sách chọn nhóm / tổ: nhóm trước, tổ trực thuộc thụt vào
const groupOpts = (m, filter = () => true) => m.teams.filter(filter).map(t => [t.id, (t.parent_id ? '— ' : '') + t.name]);
const groupsOnly = (m) => m.teams.filter(t => !t.parent_id);
const subTeamsOf = (m, gid) => m.teams.filter(t => gid && t.parent_id === Number(gid));
const sel = new Set();
// Cột mở rộng (V2.3 mục 7): thương hiệu, OEM, máy, công đoạn/SOP, số lỗi, NVL, bán thành phẩm, ưu tiên
const OPT_COLS = [['brand_name', 'Thương hiệu'], ['customer_name', 'Khách OEM'], ['contract_code', 'Mã hợp đồng'], ['machine_params', 'Máy / thông số'], ['sop_version', 'SOP / công đoạn'],
  ['defect', 'Số lỗi'], ['nvl', 'NVL'], ['wip', 'Bán thành phẩm'], ['priority_label', 'Ưu tiên'], ['created_at', 'Ngày lập']];
// Cột mặc định có thể ẩn (trừ Mã lệnh, Trạng thái, Thao tác)
const HIDEABLE = [['origin', 'Nguồn gốc / Mã KHSX'], ['purpose', 'Mục đích sản xuất'], ['contract', 'Số hợp đồng'], ['sku', 'Sản phẩm/SKU'], ['workshop', 'Nhóm sản xuất'], ['unit', 'ĐVT'], ['plan', 'Kế hoạch'], ['qc', 'Đạt QC'], ['imp', 'Đã nhập kho'], ['miss', 'Còn thiếu đạt QC'],
  ['wait', 'Còn chờ nhập kho'], ['due', 'Hạn hoàn thành'], ['mgr', 'Phụ trách'], ['prog', 'Tiến độ']];

// V2.12.6 mục 2.3: ô chọn máy (danh mục máy + "Không sử dụng máy"); không bắt buộc với việc không dùng máy
function machineSel(list, empty = '— Chưa chọn máy —') {
  return h('select', { name: 'machine', 'aria-label': 'Máy' }, h('option', { value: '' }, empty), (list || []).map(x => h('option', { value: x.code }, x.code === 'khong_dung_may' ? x.name : `${x.code} · ${x.name}`)));
}
async function pageOrders(root) {
  const m = await meta();
  of.pageSize = prefs.ordPageSize || of.pageSize;
  const [data, links] = await Promise.all([api('/api/production/orders?' + new URLSearchParams(of)), api('/api/production/plan-links')]);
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
    SINGLE() ? null : h('label', {}, 'Xưởng', s('workshop', [['', 'Tất cả']].concat((await api('/api/workshops')).map(w => [w.code, `${w.code} · ${w.name}`])))),
    h('label', {}, 'Nhóm sản xuất', s('team', [['', 'Tất cả']].concat(groupOpts(m, t => !of.workshop || t.workshop_code === of.workshop)))),
    h('label', {}, 'Thương hiệu', s('brand', [['', 'Tất cả']].concat(m.brands.map(b => [b.id, b.name])))),
    h('label', {}, 'Ưu tiên', s('priority', [['', 'Tất cả'], ['1', 'Khẩn'], ['2', 'Cao'], ['3', 'Bình thường']])),
    h('label', {}, 'Hạn hoàn thành', s('due', [['', 'Tất cả'], ['qua_han', 'Quá hạn'], ['7_ngay', '7 ngày tới']])),
    h('label', {}, 'Phụ trách', s('manager', [['', 'Tất cả']].concat(m.managers.map(u => [u.id, u.full_name])))),
    h('label', {}, 'Mục đích sản xuất', s('purpose', [['', 'Tất cả']].concat(Object.entries(PURPOSE_SHORT)))),
    h('label', {}, 'Số hợp đồng', (() => { const x = h('input', { type: 'search', placeholder: 'VD: HĐ-DL01', value: of.contract }); x.addEventListener('change', setF('contract')); return x; })()),
    h('label', {}, 'Theo kế hoạch (KHSX)', s('plan', [['', 'Tất cả'], ['ngoai', 'Ngoài kế hoạch (Đột xuất)']].concat(links.plans.map(p => [p.id, `${p.code} - ${viPeriod(p.period)}`])))),
    h('button', { class: 'btn', type: 'button', onclick: () => { Object.assign(of, { q: '', workshop: '', team: '', brand: '', priority: '', due: '', manager: '', purpose: '', contract: '', plan: '', tab: '', page: 1 }); sel.clear(); re(); } }, 'Xóa lọc'),
    h('button', { class: 'btn', type: 'button', onclick: re }, 'Làm mới'),
    h('button', { class: 'btn', type: 'button', onclick: () => { const n = prompt('Tên bộ lọc:', 'Lọc lệnh ' + ((prefs.ordFilters || []).length + 1)); if (!n) return; prefs.ordFilters = (prefs.ordFilters || []).concat([{ name: n, f: { ...of, page: 1 } }]); savePrefs(); re(); } }, 'Lưu lọc'),
    canDo('export') ? h('button', { class: 'btn', type: 'button', onclick: async () => { try { const csv = await api('/api/production/orders/export.csv?' + new URLSearchParams(of)); const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: 'lenh-san-xuat.csv' }); document.body.append(a); a.click(); a.remove(); } catch (e) { toast(e.message, true); } } }, 'Xuất Excel (CSV)') : null,
    (prefs.ordFilters || []).length ? h('div', { class: 'saved' }, 'Bộ lọc đã lưu:', prefs.ordFilters.map(x => h('button', { class: 'chip', type: 'button', onclick: () => { Object.assign(of, x.f); re(); } }, x.name))) : null);

  let colPanel = null;
  const hidden = new Set(prefs.ordHidden || []);
  const cols = [['code', 'Mã lệnh'], ['origin', 'Nguồn gốc / Mã KHSX'], ['purpose', 'Mục đích sản xuất'], ['contract', 'Số hợp đồng'], ['sku', 'Sản phẩm / SKU'], ['workshop', 'Nhóm sản xuất'], ['unit', 'ĐVT'], ['plan', 'Kế hoạch'], ['qc', 'Đạt QC'], ['imp', 'Đã nhập kho'], ['miss', 'Còn thiếu đạt QC'],
    ['wait', 'Còn chờ nhập kho'], ['due', 'Hạn hoàn thành'], ['mgr', 'Phụ trách'], ['prog', 'Tiến độ (QC/KH)']].filter(c => !hidden.has(c[0]))
    .concat(OPT_COLS.filter(c => shown.has(c[0]))).concat([['status', 'Trạng thái'], ['act', 'Thao tác']]);
  const cell = (o, c) => {
    const td = (x, cls) => h('td', { class: cls || '', 'data-label': c[1] }, x);
    switch (c[0]) {
      case 'code': return td(h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(o.id); } }, h('strong', {}, o.code)));
      case 'origin': return td(originCell(o));
      case 'purpose': return td(purposePill(o.purpose, o.purpose_label));
      case 'contract': return td(o.contract_code ? h('div', {}, o.contract_code, o.customer_name ? h('div', { class: 'muted small' }, o.customer_name) : null) : h('span', { class: 'muted' }, '—'), 'wrap');
      case 'sku': return td(h('div', {}, o.sku_name, h('div', { class: 'muted small' }, o.sku_code + (o.order_type === 'oem' ? ' · OEM' : ''))), 'wrap');
      case 'workshop': return td(wsTeam(o));
      case 'act': return td(h('button', { class: 'btn', type: 'button', onclick: () => orderPanel(o.id) }, 'Xem / xử lý'));
      case 'nvl': return td(o.status === 'cho_vat_tu' ? h('span', { class: 'risk nguy_co' }, 'Chờ vật tư') : h('span', { class: 'muted small' }, 'Đã cấp'));
      case 'unit': return td(o.unit);
      case 'plan': return td(nf(o.plan_qty), 'num'); case 'qc': return td(nf(o.qc_pass), 'num'); case 'imp': return td(nf(o.imported), 'num');
      case 'miss': return td(nf(o.missing_qc), 'num'); case 'wait': return td(nf(o.waiting_import), 'num');
      case 'due': return td(dueCell2(o)); case 'mgr': return td(o.manager_name || '');
      case 'prog': return td(progressBar(o)); case 'status': return td(stPill(o));
      case 'defect': return td(nf(o.defect), 'num'); case 'wip': return td(h('div', {}, nf(o.wip_lots + o.wip_transit), o.wip_hold ? h('div', { class: 'muted small' }, 'Giữ/lỗi ' + nf(o.wip_hold)) : null), 'num'); case 'created_at': return td(dmy(o.created_at.slice(0, 10)));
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
    colPanel = h('div', { class: 'colpanel', hidden: true }, h('p', { class: 'muted small', style: 'margin:0 4px 6px' }, 'Cột mặc định (bỏ chọn để ẩn) · lưu theo tài khoản'),
      HIDEABLE.map(([key, label]) => h('div', {}, h('input', { type: 'checkbox', id: 'hc-' + key, checked: !hidden.has(key), onchange: () => { const x = new Set(prefs.ordHidden || []); x.has(key) ? x.delete(key) : x.add(key); prefs.ordHidden = [...x]; savePrefs(); re(); } }), h('label', { for: 'hc-' + key }, label))),
      h('p', { class: 'muted small', style: 'margin:8px 4px 6px' }, 'Cột mở rộng'),
      OPT_COLS.map(([key, label]) => h('div', {}, h('input', { type: 'checkbox', id: 'oc-' + key, checked: shown.has(key), onchange: () => { const x = new Set(prefs.ordCols || []); x.has(key) ? x.delete(key) : x.add(key); prefs.ordCols = [...x]; savePrefs(); re(); } }), h('label', { for: 'oc-' + key }, label)))),
    h('div', { class: 'scroll' }, table), data.items.length ? null : h('p', { class: 'empty' }, 'Không có lệnh trong phạm vi và bộ lọc hiện tại.'), pager);
  document.documentElement.style.setProperty('--rowpad', ['5px', '9px', '13px'][prefs.density]);
  put(root, toolbar, kpi, tabs, filters, card);
  if (PREFILL.createOrder) { const p = PREFILL.createOrder; delete PREFILL.createOrder; createOrderPanel(p); }
}
// 4 mục đích sản xuất: nhãn ngắn có màu riêng, chữ đầy đủ khi rê chuột
const PURPOSE_SHORT = { kinh_doanh: 'Bán & lưu kho', don_hang: 'Đơn sỉ / HĐ công ty', oem: 'Gia công OEM', thu_nghiem: 'Mẫu / R&D' };
const purposePill = (p, full) => p ? h('span', { class: 'pill pur-' + p, title: full || '' }, PURPOSE_SHORT[p] || p) : h('span', { class: 'muted' }, '—');
// V2.11 — Chọn thương hiệu từ Danh mục thương hiệu tập trung, lọc thông minh:
// hàng công ty → ưu tiên thương hiệu công ty; OEM → chỉ thương hiệu khách được phép; chọn thương hiệu → lọc SKU; chọn SKU có thương hiệu → tự hiện thương hiệu.
// "+ Thêm thương hiệu mới" mở form ngay trong màn hình (không mất dữ liệu đang nhập); sửa / duyệt ở 09 → Danh mục thương hiệu.
const skuFitsBrand = (k, brandId) => !brandId || !k.brand_id || String(k.brand_id) === String(brandId);
function brandPicker(m, opts = {}) {
  const { init, getPurpose = () => '', getCustomer = () => '', onChange } = opts;
  const sel = h('select', { name: 'brand_id', required: true });
  const hint = h('small', { class: 'fhint' });
  const fill = (want) => {
    const v = String(want ?? sel.value ?? ''), p = getPurpose(), c = String(getCustomer() || '');
    const lab = (b) => `${b.name}${b.short_name && b.short_name !== b.name ? ' · ' + b.short_name : ''}${b.approval_status === 'cho_duyet' ? ' (chờ duyệt)' : ''}`;
    const opt = (b) => h('option', { value: b.id, selected: String(b.id) === v }, lab(b));
    let groups;
    if (p === 'oem') {
      const ok = c ? m.brands.filter(b => b.customers.map(String).includes(c)) : [];
      groups = [[c ? 'Được phép sản xuất cho khách này' : 'Chọn khách hàng trước', ok]];
      hint.textContent = c ? (ok.length ? 'Chỉ hiện thương hiệu khách được quyền sử dụng (còn hiệu lực).' : 'Khách chưa có thương hiệu được phép — bấm "+ Thêm thương hiệu mới" hoặc cấp quyền ở 09 → Danh mục thương hiệu.') : 'Gia công OEM: chọn khách hàng để hiện thương hiệu được phép.';
    } else {
      groups = [['Thương hiệu công ty', m.brands.filter(b => b.kind === 'noi_bo')], ['Thương hiệu khác', m.brands.filter(b => b.kind !== 'noi_bo')]];
      hint.textContent = 'Ưu tiên thương hiệu công ty được phép sử dụng.';
    }
    sel.replaceChildren(h('option', { value: '' }, '— Chọn thương hiệu —'), ...groups.filter(([, l]) => l.length).map(([g, l]) => h('optgroup', { label: g }, ...l.map(opt))));
    if (v && ![...sel.options].some(o => o.value === v)) { const b = m.brands.find(x => String(x.id) === v); if (b) sel.append(h('option', { value: b.id, selected: true }, lab(b) + ' — ngoài phạm vi gợi ý')); }
  };
  sel.addEventListener('change', () => onChange && onChange(sel.value));
  const add = (m.brand_perms || {}).propose ? h('button', { class: 'btn link', type: 'button', style: 'height:auto;padding:0;margin-top:4px;align-self:flex-start', 'aria-expanded': 'false' }, '+ Thêm thương hiệu mới') : null;
  const mgr = h('div', { class: 'brand-manager', hidden: true, style: 'grid-column:1/-1' });
  if (add) add.addEventListener('click', () => {
    const open = mgr.hidden; mgr.hidden = !open; add.setAttribute('aria-expanded', open ? 'true' : 'false'); if (!open) return;
    const p = getPurpose(), c = getCustomer();
    put(mgr, brandNewForm({ kind: p === 'oem' ? 'oem' : 'noi_bo', owner_customer_id: p === 'oem' ? c : null, onCancel: () => { mgr.hidden = true; },
      onCreated: (r) => {
        const b = { id: r.id, uid: r.uid, code: r.code, name: r.name, short_name: null, kind: p === 'oem' ? 'oem' : 'noi_bo', approval_status: 'cho_duyet', customers: p === 'oem' && c ? [Number(c)] : [] };
        m.brands.push(b); m.brands.sort((x, y) => x.name.localeCompare(y.name, 'vi'));
        document.querySelectorAll('select[name=brand_id]').forEach(x => x.dispatchEvent(new CustomEvent('brands-changed')));
        fill(r.id); mgr.hidden = true; onChange && onChange(sel.value);
      } }));
  });
  sel.addEventListener('brands-changed', () => fill());
  fill(init);
  // Cùng cấu trúc với các ô khác (tên ô → ô chọn → chữ giải thích) để thẳng hàng trong form
  const box = h('label', { class: 'brand-field' }, 'Thương hiệu *', sel, h('div', { class: 'brand-extra' }, hint, add,
    h('a', { href: '#/dt-thuong-hieu', target: '_blank', rel: 'noopener', class: 'small' }, 'Danh mục thương hiệu (sửa, duyệt) ↗')));
  return { box, boxes: [box, mgr], sel, add: add || h('span'), refresh: () => fill(), set: (id) => fill(id),
    setFromSku: (skuId) => { const k = m.skus.find(x => String(x.id) === String(skuId)); if (k && k.brand_id && m.brands.some(b => b.id === k.brand_id)) { fill(k.brand_id); sel.value = k.brand_id; } } };
}
// Ô nhập theo mục đích sản xuất (dùng chung cho kế hoạch và lệnh): ẩn/hiện và bắt buộc đúng quy tắc
function purposeFields(m, sel, init = {}) {
  const contract = h('input', { name: 'contract_code', value: init.contract_code || '', placeholder: 'VD: HĐ-DL01/2026 — nhiều mã cách nhau dấu phẩy' });
  const partner = h('select', { name: 'customer_id' });
  const note = h('input', { name: 'purpose_note', value: init.purpose_note || '', placeholder: 'VD: Thử phao 3 nấc — anh Bảo (kỹ thuật) yêu cầu 50 mẫu' });
  const cBox = fieldH('Số hợp đồng / Mã đơn hàng *', contract, 'Một hợp đồng nhiều SKU / thương hiệu: tách nhiều dòng (nhiều lệnh), dùng chung số hợp đồng');
  cBox.style.gridColumn = 'span 2'; const pBox = field('Tên khách hàng / Đối tác *', partner); pBox.style.gridColumn = 'span 2';
  const nBox = h('label', { style: 'grid-column:1/-1' }, 'Ghi chú mục đích thử nghiệm / Người yêu cầu mẫu *', note);
  const oem = h('div', { class: 'oem-note', style: 'grid-column:1/-1' }, 'Lưu ý quy cách tem nhãn, bao bì riêng của khách hàng — kiểm tra mẫu tem, hộp của khách trước khi cấp bao bì và đóng gói.');
  const sync = () => {
    const p = sel.value, needC = p === 'don_hang' || p === 'oem';
    cBox.hidden = pBox.hidden = !needC; contract.required = partner.required = needC;
    nBox.hidden = p !== 'thu_nghiem'; note.required = p === 'thu_nghiem'; oem.hidden = p !== 'oem';
    const keep = partner.value || init.customer_id;
    partner.replaceChildren(h('option', { value: '' }, '— Chọn —'), ...(m.partners || []).filter(c => p !== 'oem' || c.is_oem).map(c => h('option', { value: c.id, selected: String(c.id) === String(keep) }, `${c.name}${c.is_oem ? ' (OEM)' : ''}`)));
  };
  sel.addEventListener('change', sync); sync();
  return { boxes: [cBox, pBox, nBox, oem], sync, contract, partner, note };
}
// Nguồn gốc lệnh: mã KHSX (bấm xem kế hoạch) hoặc nhãn cảnh báo "Ngoài kế hoạch" kèm lý do
function originCell(o) {
  if (o.plan_code) return h('a', { href: '#', title: 'Xem kế hoạch ' + o.plan_code, onclick: (e) => { e.preventDefault(); planPanel(o.plan_id); } }, o.plan_code);
  if (o.parent_code) return h('span', { class: 'pill p1', title: 'Lệnh bổ sung đã duyệt qua đề nghị điều chỉnh' }, 'Bổ sung ' + o.parent_code);
  return h('span', {}, h('span', { class: 'pill off-plan', title: o.origin_reason || 'Lệnh tạo độc lập, không theo kế hoạch' }, 'Ngoài kế hoạch'), o.origin_reason ? h('div', { class: 'muted small' }, o.origin_reason) : null);
}
function planPanel(planId) {
  openPanel('Kế hoạch sản xuất', async (body, close) => {
    const p = (await api('/api/production/plans')).find(x => x.id === planId);
    if (!p) return put(body, h('p', { class: 'empty' }, 'Không xem được kế hoạch này (ngoài phạm vi được cấp).'));
    put(body, h('p', {}, h('b', {}, `${p.code} · Kỳ ${viPeriod(p.period)}`), ' ', h('span', { class: 'pill ' + (p.status === 'da_duyet' ? 'ok' : 'p1') }, { nhap: 'Nháp', cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt' }[p.status] || p.status), p.note ? h('div', { class: 'muted small' }, p.note) : null),
      h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Sản phẩm / SKU', 'Nhóm', 'Quyết định', 'Đã lên lệnh', 'Còn lại', 'Lệnh', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, p.lines.map(l => h('tr', {}, h('td', {}, `${l.sku_code} · ${l.sku_name}`), h('td', {}, l.team_name || '—'), h('td', { class: 'num' }, nf(l.decided_qty)), h('td', { class: 'num' }, nf(l.ordered_qty)),
          h('td', { class: 'num' }, h('b', {}, nf(l.remaining_qty))), h('td', { class: 'small' }, l.order_code || '—'),
          h('td', {}, p.status === 'da_duyet' && l.remaining_qty > 0 && canDo('submit') ? h('button', { class: 'btn create', type: 'button', onclick: () => { close(); createOrderPanel({ plan_line_id: l.id }); } }, '+ Tạo lệnh sản xuất') : ''))))),
      h('div', { style: 'margin-top:10px' }, h('a', { class: 'btn', href: '#/ke-hoach', onclick: close }, 'Mở màn hình Kế hoạch sản xuất')));
  });
}
// Từ màn hình Kế hoạch: chuyển sang Lệnh sản xuất và mở sẵn form "+ Tạo lệnh" theo kế hoạch
function goCreateOrder(prefill) { PREFILL.createOrder = prefill; if (route() === 'lenh-sx') render(); else location.hash = '#/lenh-sx'; }

async function createOrderPanel(prefill = {}) {
  const [m, ws, links] = await Promise.all([meta(), api('/api/workshops'), api('/api/production/plan-links')]);
  openPanel('Tạo lệnh sản xuất', (body, close) => {
    const lines = links.lines.filter(l => !prefill.plan_id || l.plan_id === prefill.plan_id);
    const startLine = lines.find(l => String(l.id) === String(prefill.plan_line_id)) || (prefill.plan_id ? lines[0] : null);
    // 1. Nguồn gốc lệnh (bắt buộc chọn)
    const originSel = select('origin', [['', '— Chọn nguồn gốc lệnh —'], ['ke_hoach', 'Theo kế hoạch sản xuất'], ['ngoai_ke_hoach', 'Phát sinh ngoài kế hoạch']], startLine ? 'ke_hoach' : null, { required: true });
    const lineSel = select('plan_line_id', [['', lines.length ? '— Chọn mã KHSX —' : 'Không có kế hoạch đã duyệt còn số lượng chưa lên lệnh']].concat(lines.map(l => [l.id, `${l.plan_code} · ${l.sku_code} · ${l.team_name || ''} · còn ${nf(l.remaining_qty)} ${l.unit}`])), startLine ? startLine.id : null);
    const reason = h('input', { name: 'origin_reason', placeholder: 'VD: Đơn gấp khách VIP, Bù hàng lỗi QC…' });
    const planInfo = h('div', { class: 'muted small', style: 'grid-column:1/-1' });
    // 2. Thông tin lệnh
    const grpSel = select('team_id', groupOpts(m, t => !t.parent_id), state.me.teamId || (groupsOnly(m)[0] || {}).id);
    const skuSel = h('select', { name: 'sku_id', required: true });
    const fillSku = (want, byBrand) => { const g = m.teams.find(t => String(t.id) === grpSel.value); skuSel.replaceChildren(...m.skus.filter(k => k.bom_id && (!g || k.product_group === g.product_group || String(k.id) === String(want)) && (!byBrand || skuFitsBrand(k, bp.sel.value))).map(k => h('option', { value: k.id, selected: String(k.id) === String(want ?? prefill.sku_id) }, `${k.code} · ${k.name}`))); };
    grpSel.addEventListener('change', () => fillSku());
    const qty = h('input', { name: 'plan_qty', type: 'number', min: 1, required: true, value: prefill.plan_qty || '' });
    const due = h('input', { name: 'due_date', type: 'date', required: true }), start = h('input', { name: 'start_date', type: 'date' });
    const purSel = select('purpose', Object.entries(m.purposes || {}), 'kinh_doanh', { class: 'purpose-sel' }), pf = purposeFields(m, purSel);
    const bp = brandPicker(m, { getPurpose: () => purSel.value, getCustomer: () => pf.partner.value, onChange: () => { const cur = skuSel.value; fillSku(cur, true); } });
    purSel.addEventListener('change', () => bp.refresh()); pf.partner.addEventListener('change', () => bp.refresh());
    skuSel.addEventListener('change', () => bp.setFromSku(skuSel.value));
    const mgrSel = select('manager_id', [['', '— Tôi —']].concat(m.managers.map(u => [u.id, u.full_name])));
    const submit = h('button', { class: 'btn create', type: 'submit' }, 'Lưu lệnh');
    const planBox = field('Chọn mã KHSX', lineSel), reasonBox = h('label', { style: 'grid-column:1/-1' }, 'Lý do phát sinh *', reason);
    const sync = () => {
      const o = originSel.value, l = links.lines.find(x => String(x.id) === lineSel.value);
      planBox.hidden = o !== 'ke_hoach'; reasonBox.hidden = o !== 'ngoai_ke_hoach'; reason.required = o === 'ngoai_ke_hoach'; lineSel.required = o === 'ke_hoach';
      const lock = o === 'ke_hoach' && !!l;
      [grpSel, skuSel, purSel, pf.partner, pf.contract, pf.note, bp.sel].forEach(x => { x.disabled = lock; }); bp.add.hidden = lock; if (lock) bp.boxes[1].hidden = true;
      qty.removeAttribute('max');
      if (lock) {
        if (l.team_id) grpSel.value = l.team_id; fillSku(l.sku_id);
        if (!qty.dataset.line || qty.dataset.line !== String(l.id)) { qty.value = l.remaining_qty; qty.dataset.line = l.id; if (l.due_date) due.value = l.due_date; if (l.start_date) start.value = l.start_date; if (l.manager_id) mgrSel.value = l.manager_id; }
        qty.max = l.remaining_qty; purSel.value = l.purpose; pf.sync(); pf.contract.value = l.contract_code || ''; pf.note.value = l.purpose_note || ''; if (l.customer_id) pf.partner.value = l.customer_id; if (l.brand_id) bp.set(l.brand_id);
        put(planInfo, `Kế hoạch ${l.plan_code} (kỳ ${viPeriod(l.period)}): quyết định ${nf(l.decided_qty)} · đã lên lệnh ${nf(l.ordered_qty)} · còn lại ${nf(l.remaining_qty)} ${l.unit}. Có thể giảm số lượng để chia nhỏ lệnh; không vượt số còn lại. Mục đích sản xuất, số hợp đồng, khách hàng lấy theo kế hoạch.`);
      } else put(planInfo, o === 'ngoai_ke_hoach' ? 'Lệnh ngoài kế hoạch chuyển sang "Chờ duyệt" — Giám đốc duyệt trước khi chạy.' : '');
      submit.textContent = o === 'ke_hoach' ? 'Phát hành lệnh theo kế hoạch' : o === 'ngoai_ke_hoach' ? 'Gửi duyệt lệnh ngoài kế hoạch' : 'Lưu lệnh';
      checkQty();
    };
    const qtyWarn = h('div', { class: 'risk nguy_co', hidden: true, style: 'grid-column:1/-1' });
    const checkQty = () => { const l = originSel.value === 'ke_hoach' && links.lines.find(x => String(x.id) === lineSel.value); const over = l && Number(qty.value) > l.remaining_qty;
      qtyWarn.hidden = !over; if (over) qtyWarn.textContent = `Vượt số còn lại của kế hoạch (${nf(l.remaining_qty)}). Giảm số lượng, hoặc lập thêm lệnh "Phát sinh ngoài kế hoạch" cho phần vượt.`; submit.disabled = !!over; };
    originSel.addEventListener('change', sync); lineSel.addEventListener('change', () => { delete qty.dataset.line; sync(); }); qty.addEventListener('input', checkQty);
    fillSku(); bp.setFromSku(skuSel.value);
    const f = h('form', { class: 'form-grid' },
      fieldH('Nguồn gốc lệnh sản xuất *', originSel, 'Theo kế hoạch đã duyệt, hoặc phát sinh ngoài kế hoạch (cần lý do và Giám đốc duyệt)'),
      planBox, reasonBox, planInfo,
      field('Nhóm sản xuất', grpSel),
      field('SKU (thuộc nhóm, có BOM đã duyệt)', skuSel), ...bp.boxes,
      SINGLE() ? h('input', { type: 'hidden', name: 'workshop_id', value: ws[0] ? ws[0].id : '' }) : field('Xưởng / địa điểm', select('workshop_id', ws.map(w => [w.id, `${w.code} · ${w.name}`]))),
      field('Số lượng kế hoạch', qty), qtyWarn,
      field('Ngày bắt đầu', start),
      field('Hạn hoàn thành', due),
      field('Ưu tiên', select('priority', [[2, 'Cao'], [1, 'Khẩn'], [3, 'Bình thường']])),
      field('Người phụ trách', mgrSel),
      h('label', { class: 'purpose-field' }, 'Mục đích sản xuất', purSel), ...pf.boxes,
      field('Phiên bản SOP / quy trình', h('input', { name: 'sop_version', placeholder: 'VD: SOP-PHAO-v2' })),
      field('Máy / thông số máy', h('input', { name: 'machine_params', placeholder: 'VD: Máy sơn MS-01, 2 lớp' })),
      field('Ghi chú', h('input', { name: 'note' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, submit));
    sync();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(f));
      [grpSel, skuSel, purSel, pf.partner, pf.contract, pf.note, bp.sel].forEach(x => { b[x.name] = x.value; }); // ô bị khóa theo kế hoạch vẫn gửi giá trị
      const r = await tx(submit, '/api/production/orders', b, (r) => r.status === 'cho_duyet' ? `Đã tạo ${r.code} — chờ Giám đốc duyệt` : `Đã phát hành ${r.code} theo kế hoạch${r.remaining > 0 ? `, kế hoạch còn ${nf(r.remaining)}` : ''}`);
      if (r) { close(); render(); orderPanel(r.id); }
    });
    put(body, h('p', { class: 'muted small', style: 'margin:0' }, 'Lệnh theo kế hoạch đã duyệt được phát hành ngay (chờ cấp vật tư). Lệnh ngoài kế hoạch phải ghi lý do và chờ Giám đốc duyệt; người duyệt khác người lập. Lệnh dùng BOM đã duyệt mới nhất của SKU.'), f);
  });
}

const ACTION_LABEL = { submit: 'Gửi duyệt', approve: 'Duyệt lệnh', reject: 'Từ chối', cancel: 'Hủy lệnh', request_material: 'Yêu cầu cấp vật tư', assign: 'Phân công', report: 'Báo cáo sản lượng',
  send_qc: 'Hoàn tất SX, gửi QC', pause: 'Tạm dừng', resume: 'Tiếp tục', request_import: 'Yêu cầu nhập kho', settle: 'Quyết toán vật tư', close: 'Đóng lệnh', adjust: 'Điều chỉnh số lượng / thời hạn' };

function orderPanel(id) {
  openPanel('Lệnh sản xuất', async (body, close) => {
    const d = await api('/api/production/orders/' + id), o = d.order;
    const again = () => { close(); render(); orderPanel(id); };
    const act = async (a, btn) => {
      if (a === 'request_material') { if (await tx(btn, '/api/production/material-requests', { order_id: id }, r => `Đã lập ${r.code}, chờ kho giao`)) again(); return; }
      if (a === 'assign') { close(); PREFILL.order_id = id; location.hash = '#/phan-cong'; return; }
      if (a === 'adjust') { close(); adjustPanel('order', id, o.code); return; }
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
      h('div', { class: 'actions' }, typeof orderRecordsPanel === 'function' ? h('button', { class: 'btn', type: 'button', onclick: () => orderRecordsPanel(o.id, o.code) }, 'Hồ sơ chứng từ lệnh') : null, typeof carryoverPanel === 'function' ? h('button', { class: 'btn', type: 'button', onclick: () => carryoverPanel(o) }, 'Chuyển sang lệnh khác') : null, typeof dossierPanel === 'function' && typeof isAcc === 'function' && isAcc() ? h('button', { class: 'btn', type: 'button', onclick: () => dossierPanel(o.id) }, 'Hồ sơ kế toán') : null, d.actions.map(a => h('button', { class: 'btn' + (['approve', 'submit'].includes(a) ? ' primary' : ['cancel', 'reject'].includes(a) ? ' danger' : ''), type: 'button', onclick: (e) => act(a, e.currentTarget) }, ACTION_LABEL[a] || a)),
        s && s.status === 'cho_duyet' && s.submitted_by !== state.me.user.id && (canDo('approve') || canDo('check')) ? [
          h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (await tx(e.currentTarget, `/api/production/settlements/${s.id}/decide`, { approve: true }, 'Đã duyệt quyết toán')) again(); } }, 'Duyệt quyết toán'),
          h('button', { class: 'btn danger', type: 'button', onclick: async (e) => { const n = prompt('Lý do không duyệt:'); if (!n) return; if (await tx(e.currentTarget, `/api/production/settlements/${s.id}/decide`, { approve: false, note: n }, 'Đã trả lại quyết toán')) again(); } }, 'Không duyệt')] : null),
      h('div', { class: 'dl' }, [SINGLE() ? null : ['Xưởng', `${o.workshop_code} · ${o.workshop_name || ''}`], ['Nhóm sản xuất', o.team_name || '—'], ['ĐVT', o.unit], ['Quy cách đóng gói', o.pack_name ? `${o.pack_name} (quy đổi ${nf(o.plan_qty)} ${o.unit} = ${nf(Math.ceil(o.plan_qty / o.pack_size))} hộp)` : 'Không đóng hộp'], ['SOP / quy trình', o.sop_version || '—'], ['Máy / thông số', o.machine_params || '—'], ['Thương hiệu', (() => { let sn = null; try { sn = o.brand_snapshot && JSON.parse(o.brand_snapshot); } catch {} return h('span', {}, o.brand_name || '—', sn ? h('span', { class: 'muted small' }, ` · khi phát hành: ${sn.name} (${sn.uid})`) : o.status === 'nhap' || o.status === 'cho_duyet' ? h('span', { class: 'muted small' }, ' · chưa phát hành') : null); })()], ['Mục đích sản xuất', o.purpose_label || '—'], ['Số hợp đồng / Mã đơn hàng', o.contract_code || '—'], ['Khách hàng / Đối tác', o.customer_name || '—'], o.purpose_note ? ['Mục đích thử nghiệm / Người yêu cầu', o.purpose_note] : null,
        ['Bắt đầu', dmy(o.start_date) || '—'], ['Hạn hoàn thành', dmy(o.due_date) || '—'], ['Phụ trách', o.manager_name || '—'], ['Ưu tiên', o.priority_label]].filter(Boolean).map(([a, b]) => h('div', {}, h('span', {}, a), b))),
      h('section', { class: 'card' }, h('div', { class: 'kpis' }, [['Kế hoạch', o.plan_qty], ['Đạt QC', o.qc_pass]].concat(o.pack_size ? [['Chờ đóng hộp', o.waiting_pack], ['Đã đóng hộp', o.packed]] : []).concat([['Đã nhập kho', o.imported], ['Còn thiếu đạt QC', o.missing_qc], ['Còn chờ nhập kho', o.waiting_import], ['Lỗi', o.defect]])
        .map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v))))), h('div', { style: 'padding:8px 14px' }, progressBar(o), dueCell2(o))),
      section('Vật tư theo BOM', ['Vật tư', 'Định mức', 'Đã nhận', 'Đang giao', 'Chênh lệch chờ xử lý'], d.materials.map(x => [`${x.code} · ${x.name}${x.basis === 'hop' ? ' (theo hộp, cấp khi đóng gói)' : ''}`, `${nf(x.need)} ${x.unit}`, nf(x.received), nf(x.pending), x.open_diff ? h('span', { class: 'risk qua_han' }, nf(x.open_diff)) : '—'])),
      section('Yêu cầu cấp vật tư', ['Số', 'Người lập', 'Trạng thái'], d.requests.map(q => [q.code, q.created_by_name, REQ_STATUS[q.status] || q.status])),
      section('Phân công', ['Số', 'Công đoạn', 'Người làm', 'Sản lượng giao', 'Trạng thái'], d.tasks.map(t => [t.code, t.stage_name, t.assignee_name, nf(t.target_qty), t.status === 'da_ky_nhan' ? 'Đã nhận việc' : 'Chờ nhận việc'])),
      (d.adjustments || []).length || (d.children || []).length || d.parent ? section('Điều chỉnh số lượng / thời hạn', ['Mã', 'Loại', 'Số lượng / hạn mới', 'Lý do', 'Người đề nghị', 'Trạng thái', 'Kết quả'], (d.adjustments || []).map(a => [a.code, a.kind_label, a.qty != null ? nf(a.qty) : dmy(a.new_due) || '—', a.reason, a.created_by_name,
        a.can_decide ? h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (await decideAdjustment(a, e.currentTarget, true)) again(); } }, 'Duyệt'), h('button', { class: 'btn danger', type: 'button', onclick: async (e) => { if (await decideAdjustment(a, e.currentTarget, false)) again(); } }, 'Không duyệt'))
          : `${ADJ_ST[a.status]}${a.decided_by_name ? ' · ' + a.decided_by_name : ''}`, a.result ? (a.result.lenh_bo_sung ? 'Lệnh ' + a.result.lenh_bo_sung : JSON.stringify(a.result.sau || {}).replace(/[{}"]/g, '').replace(/_/g, ' ')) : (a.checks.warnings.length ? a.checks.warnings.length + ' lưu ý' : '')]),
        [d.parent ? 'Lệnh bổ sung của ' + d.parent.code : null, (d.children || []).length ? 'Lệnh bổ sung: ' + d.children.map(x => `${x.code} (${nf(x.plan_qty)}, ${x.status_label})`).join(', ') : null].filter(Boolean).join(' · ') || null) : null,
      section('Bán thành phẩm đang tồn', ['Lô', 'Công đoạn đã xong', 'Nhóm / người giữ', 'Số lượng', 'Tình trạng', 'Tồn (ngày)'], (d.wip || []).map(l => [
        h('a', { href: '#', onclick: (e) => { e.preventDefault(); lotPanel(l.id); } }, l.code), l.stage_name, `${l.team_name || '—'} · ${l.holder_name || ''}`, nf(l.qty), qcPill(l.qc_status), nf(Math.floor((Date.now() - Date.parse(l.created_at)) / 864e5))]),
        `Đang bàn giao: ${nf(o.wip_transit)} · Không tính vào thành phẩm`),
      section('Báo cáo sản lượng', ['Số', 'Công đoạn', 'Người báo cáo', 'Thực hiện', 'BTP', 'Lỗi', 'Đạt QC', 'Trạng thái'], d.reports.map(r => [r.code, r.stage_name + (r.is_final ? ' (cuối)' : ''), r.reported_by_name, nf(r.quantity), nf(r.qty_wip), nf(r.qty_defect), r.qc_pass == null ? '—' : nf(r.qc_pass), REP_STATUS[r.status] || r.status])),
      section('Nhập thành phẩm', ['Số', 'Đề nghị', 'Thực nhận', 'Trạng thái'], d.receipts.map(f => [f.code, nf(f.requested_qty), f.received_qty == null ? '—' : nf(f.received_qty), FG_STATUS[f.status] || f.status])),
      s ? section('Quyết toán vật tư', ['Vật tư', 'Đã nhận', 'Định mức theo đạt QC', 'Chênh lệch'], JSON.parse(s.lines || '[]').map(l => [l.material, nf(l.da_nhan), nf(l.dinh_muc_theo_dat_qc), nf(l.chenh_lech)]), `${QT_STATUS[s.status]}${s.explanation ? ' · Giải trình: ' + s.explanation : ''}`) : null,
      section('Lịch sử trạng thái', ['Thời gian', 'Tài khoản', 'Hành động', 'Lý do'], d.history.map(x => [new Date(x.at).toLocaleString('vi-VN'), x.username || 'Hệ thống', x.changes ? (() => { try { const c = JSON.parse(x.changes); return c.tu ? `${c.tu} → ${c.sang}` : x.action; } catch { return x.action; } })() : x.action, x.reason || ''])));
  });
}
const REQ_STATUS = { cho_kho: 'Chờ kho giao', dang_ban_giao: 'Đang bàn giao', da_nhan_du: 'Đã nhận đủ', nhan_thieu: 'Nhận thiếu', nhan_mot_phan: 'Nhận một phần', tu_choi: 'Từ chối', huy: 'Hủy' };
const REP_STATUS = { cho_ql_nhan: 'Chờ quản lý nhận bàn giao (BM-09)', cho_nghiem_thu: 'Chờ QC/nghiệm thu', dang_kiem: 'Đang kiểm tra (BM-03 từng phần)', da_nghiem_thu: 'Đã nghiệm thu', tra_lai: 'Trả lại' };
const FG_STATUS = { cho_kho_xac_nhan: 'Chờ kho xác nhận', nhap_mot_phan: 'Đã nhập một phần', da_nhap: 'Đã nhập đủ', nhap_thieu: 'Nhập thiếu', tu_choi: 'Kho từ chối' };
const QC_TXT = { dat: 'Đạt, chờ công đoạn sau', tam_giu: 'Tạm giữ', lam_lai: 'Làm lại', loi: 'Lỗi chờ xử lý' };
const qcPill = (q) => h('span', { class: 'pill qc-' + q }, QC_TXT[q] || q);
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

// ---------- Bộ lọc dùng chung: (địa điểm) / nhóm sản xuất / nhân viên / công đoạn, lưu theo tài khoản ----------
function scopeFilters(key, m, f, opts = {}) {
  const save = () => { prefs.filters2 = prefs.filters2 || {}; prefs.filters2[key] = { ...f }; savePrefs(); };
  const ch = (k) => (e) => { f[k] = e.target.value; if (k === 'workshop') f.team = ''; f.page = 1; save(); render(); };
  const wsOpts = [['', 'Tất cả']].concat(m.workshops.map(w => [w.id, `${w.code} · ${w.name}`]));
  const teamOpts = [['', 'Tất cả']].concat(groupOpts(m, t => !f.workshop || String(t.workshop_id) === String(f.workshop)));
  return [
    !SINGLE() && m.workshops.length > 1 ? field('Xưởng', select('workshop', wsOpts, f.workshop, { onchange: ch('workshop') })) : null,
    field('Nhóm sản xuất', select('team', teamOpts, f.team, { onchange: ch('team') })),
    opts.workers ? field('Nhân viên', select('worker', [['', 'Tất cả']].concat(opts.workers.map(u => [u.id, u.full_name])), f.worker, { onchange: ch('worker') })) : null,
    opts.stages ? field('Công đoạn', select('stage', [['', 'Tất cả']].concat(m.stages.map(s => [s.id, `${s.product_group} · ${s.seq}. ${s.name}`])), f.stage, { onchange: ch('stage') })) : null];
}
const loadF = (key, def) => Object.assign(def, ((prefs.filters2 || {})[key]) || {});
const qs = (o) => new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null)));

// ---------- 01. Kế hoạch sản xuất (V2.6: 4 mục đích, 5 chỉ tiêu; phân biệt số nhân viên nhập / phần mềm tự tính / quản lý quyết định) ----------
const SRC_LEGEND = () => h('div', { class: 'src-legend' }, h('span', { class: 'src-tag in' }, 'Nhân viên nhập'), h('span', { class: 'src-tag auto' }, 'Phần mềm tự tính'), h('span', { class: 'src-tag dec' }, 'Quản lý quyết định'));
function planDetailPanel(sku, p) {
  openPanel('Chi tiết nguồn đáp ứng · ' + sku, (body) => {
    const u = p.unit, d = p.detail;
    put(body,
      h('div', { class: 'kpis' }, [['Tổng tồn kho thành phẩm', p.total_stock], ['Đã phân bổ cho kế hoạch khác', p.reserved_stock], ['Tồn kho khả dụng', p.available], ['Tổng đang sản xuất (chưa phân bổ)', p.total_wip], ['Đã phân bổ cho kế hoạch khác', p.reserved_wip], ['Đang SX khả dụng đúng hạn', p.wip]]
        .map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', { style: 'font-size:20px' }, nf(v) + ' ' + u)))),
      section('Tồn kho theo kho (chỉ thành phẩm nội bộ đã nhập)', ['Kho', 'Số lượng'], d.stock.map(r => [`${r.warehouse_code} · ${r.warehouse_name}`, nf(r.qty)])),
      section('Lệnh đang sản xuất chưa phân bổ', ['Lệnh', 'Kế hoạch', 'Đạt QC', 'Đã nhập kho', 'Còn phải làm', 'Đạt QC chờ nhập', 'Hạn lệnh', 'Dự kiến xong', 'Được tính', 'Ghi chú'],
        d.orders.map(o => [o.code, nf(o.plan_qty), nf(o.qc_pass), nf(o.imported), nf(o.missing_qc), nf(o.waiting_import), dmy(o.due_date), o.eta ? dmy(o.eta) : 'Chưa có tốc độ', h('strong', {}, nf(o.counted)), o.note]),
        'Hàng đã nhập kho chỉ tính ở tồn kho, không tính lại ở đang sản xuất'),
      section('Đã phân bổ cho các kế hoạch khác', ['Kế hoạch', 'Lệnh', 'Từ tồn kho', 'Từ đang sản xuất'], d.reserved.map(r => [r.plan_code, r.order_code || '—', nf(r.alloc_stock), nf(r.alloc_wip)])));
  });
}
// V2.13.1: biểu mẫu lập kế hoạch chỉ mở khi bấm "Lập kế hoạch mới" (khu vực 2)
function buildPlanForm(m, ws, people, onDone) {
  const PUR = m.purposes || {};
  const lines = h('div', { class: 'plan-lines' });
  const addLine = () => {
    const groups = groupsOnly(m);
    const grp = select('team_id', groups.map(t => [t.id, t.name]), state.me.teamId || (groups[0] || {}).id);
    const sku = h('select', { name: 'sku_id', required: true }), mgr = h('select', { name: 'manager_id' });
    const purpose = select('purpose', Object.entries(PUR), 'kinh_doanh', { class: 'purpose-sel' });
    const pf = purposeFields(m, purpose);
    const bp = brandPicker(m, { getPurpose: () => purpose.value, getCustomer: () => pf.partner.value, onChange: () => fillSku(true) });
    purpose.addEventListener('change', () => bp.refresh()); pf.partner.addEventListener('change', () => bp.refresh());
    const demand = h('input', { name: 'demand_qty', type: 'number', min: 0 });
    const decided = h('input', { name: 'decided_qty', type: 'number', min: 0 });
    const dnote = h('input', { name: 'decision_note', placeholder: 'Bắt buộc khi khác số đề xuất' });
    const due = h('input', { name: 'due_date', type: 'date' });
    let last = null, decidedTouched = false;
    decided.addEventListener('input', () => { decidedTouched = true; showNote(); });
    const out = { brand: h('b', {}, '—'), av: h('b', {}, '—'), wip: h('b', {}, '—'), prop: h('b', { class: 'need' }, '—'), explain: h('div', { class: 'small muted plan-explain' }), warn: h('div', { class: 'small', style: 'color:var(--red)' }), hint: h('div', { class: 'small' }) };
    const noteWrap = field('Lý do quyết định khác đề xuất', dnote);
    const showNote = () => { const isTrial = purpose.value === 'thu_nghiem'; noteWrap.hidden = isTrial || !last || decided.value === '' || Number(decided.value) === last.proposed; };
    const demandLbl = h('span', {}, 'Số lượng cần đáp ứng');
    const demandWrap = h('label', {}, demandLbl, demand);
    const fillSku = (keepBrand) => {
      const g = m.teams.find(t => String(t.id) === grp.value), cur = sku.value;
      const list = m.skus.filter(k => (!g || k.product_group === g.product_group) && (!keepBrand || skuFitsBrand(k, bp.sel.value)));
      sku.replaceChildren(...list.map(k => h('option', { value: k.id, selected: String(k.id) === cur }, `${k.code} · ${k.name}`)));
      if (!keepBrand || !bp.sel.value) bp.setFromSku(sku.value);
      const ppl = people.filter(u => !g || u.teams.includes(g.id) || u.id === g.leader_id);
      mgr.replaceChildren(...[g && g.leader_id ? [g.leader_id, (g.leader_name || 'Quản lý nhóm') + ' (quản lý nhóm)'] : null].filter(Boolean).concat(ppl.filter(u => !g || u.id !== g.leader_id).map(u => [u.id, u.full_name])).map(([v, l]) => h('option', { value: v }, l)));
      preview();
    };
    let tmr;
    const preview = () => { clearTimeout(tmr); tmr = setTimeout(async () => {
      if (!sku.value) return;
      // Thử nghiệm: nhân viên nhập luôn số lượng sản xuất thử; số này chuyển thẳng thành số quyết định (không trừ tồn/đang SX)
      const isTrial = purpose.value === 'thu_nghiem';
      demandLbl.textContent = isTrial ? 'Số lượng sản xuất thử nghiệm' : 'Số lượng cần đáp ứng';
      demand.required = true; decided.required = isTrial;
      if (isTrial && !decidedTouched) decided.value = demand.value;
      try {
        const p = last = await api(`/api/production/plans/preview?sku_id=${sku.value}&purpose=${purpose.value}&demand=${Number(demand.value) || 0}&due_date=${row.querySelector('input[name=due_date]').value || ''}`);
        const u = p.unit;
        out.av.textContent = isTrial ? 'Không áp dụng' : `${nf(p.available)} ${u}`; out.wip.textContent = isTrial ? 'Không áp dụng' : `${nf(p.wip)} ${u}`;
        out.prop.textContent = isTrial ? 'Không áp dụng' : demand.value ? `${nf(p.proposed)} ${u}` : 'Nhập số cần đáp ứng';
        if (!decidedTouched && !isTrial) decided.value = demand.value ? p.proposed : '';
        out.explain.textContent = isTrial ? `Sản xuất thử nghiệm: số lượng nhập (${nf(Number(demand.value) || 0)} ${u}) được đưa thẳng vào "Số lượng quyết định sản xuất"; không trừ tồn kho hay hàng đang sản xuất. Quản lý có thể sửa số quyết định nếu cần.`
          : demand.value ? `Đề xuất = MAX(0, ${nf(p.demand)} − ${nf(p.available)} − ${nf(p.wip)}) = ${nf(p.proposed)} ${u}.` + (p.proposed === 0 ? ` Tồn và hàng đang sản xuất đã đáp ứng đủ (dư ${nf(p.surplus)} ${u}).` : '') + ' Đề xuất chỉ để hỗ trợ; số quyết định được duyệt mới là căn cứ phát hành lệnh.'
          : 'Đề xuất = MAX(0, cần đáp ứng − tồn kho khả dụng − đang sản xuất chưa phân bổ đúng hạn).';
        out.hint.replaceChildren(...(p.suggest_demand != null ? [h('span', { class: 'muted' }, `Gợi ý theo tồn kho an toàn (${nf(p.safety_stock)} ${u}): cần đáp ứng ${nf(p.suggest_demand)} ${u}. `),
          h('button', { class: 'btn link', type: 'button', style: 'height:auto;padding:0', onclick: () => { demand.value = p.suggest_demand; decidedTouched = false; preview(); } }, 'Dùng gợi ý')] : []));
        out.warn.textContent = p.no_restock && purpose.value === 'kinh_doanh' ? 'SKU đang xả tồn, không nhập lại: không sản xuất bổ sung hàng kinh doanh.' : '';
        showNote();
      } catch (e) { out.warn.textContent = e.message; }
    }, 250); };
    grp.addEventListener('change', () => fillSku(false)); sku.addEventListener('change', () => { bp.setFromSku(sku.value); preview(); }); purpose.addEventListener('change', () => { decidedTouched = false; preview(); });
    demand.addEventListener('input', preview); due.addEventListener('change', preview);
    const row = h('div', { class: 'plan-line' },
      h('div', { class: 'plan-sec in' }, h('div', { class: 'sec-title' }, 'Nhân viên nhập'),
        h('div', { class: 'form-grid' }, field('Nhóm sản xuất', grp), field('Sản phẩm / SKU', sku), ...bp.boxes, h('label', { class: 'purpose-field' }, 'Mục đích sản xuất', purpose), ...pf.boxes, demandWrap,
          SINGLE() ? h('input', { type: 'hidden', name: 'workshop_id', value: ws[0] ? ws[0].id : '' }) : field('Địa điểm', select('workshop_id', ws.map(w => [w.id, w.code]))),
          field('Ngày bắt đầu', h('input', { name: 'start_date', type: 'date' })), field('Hạn hoàn thành', due), field('Người quản lý', mgr), field('Ghi chú', h('input', { name: 'note' }))), out.hint),
      h('div', { class: 'plan-sec auto' }, h('div', { class: 'sec-title' }, 'Phần mềm tự tính từ kho và lệnh sản xuất ', h('button', { class: 'btn link', type: 'button', style: 'height:auto;padding:0;margin-left:8px', onclick: () => last && planDetailPanel(sku.selectedOptions[0]?.textContent || '', last) }, 'Xem chi tiết')),
        h('div', { class: 'plan-calc' }, h('div', { class: 'ro' }, h('span', {}, 'Tồn kho khả dụng'), out.av), h('div', { class: 'ro' }, h('span', {}, 'Đang sản xuất chưa phân bổ, dự kiến đúng hạn'), out.wip),
          h('div', { class: 'ro' }, h('span', {}, 'Số lượng đề xuất sản xuất'), out.prop)), out.explain),
      h('div', { class: 'plan-sec dec' }, h('div', { class: 'sec-title' }, 'Quản lý quyết định'),
        h('div', { class: 'form-grid' }, field('Số lượng quyết định sản xuất', decided), noteWrap,
          lines.children.length ? h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn link', type: 'button', onclick: () => row.remove() }, 'Bỏ dòng này')) : null)),
      out.warn);
    lines.append(row);
    fillSku();
  };
  addLine();
  const form = h('form', {}, h('div', { class: 'form-grid' }, field('Kỳ kế hoạch', h('input', { name: 'period', type: 'month', required: true, value: new Date().toISOString().slice(0, 7) })), field('Ghi chú kế hoạch', h('input', { name: 'note' }))),
    lines, h('div', { style: 'display:flex;gap:8px;padding:0 14px 14px' }, h('button', { class: 'btn', type: 'button', onclick: addLine }, '+ Thêm sản phẩm'), h('button', { class: 'btn primary', type: 'submit' }, 'Lập kế hoạch')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rows = [...lines.children].map(r => Object.fromEntries([...r.querySelectorAll('input[name],select[name]')].map(x => [x.name, x.value])));
    if (await tx(form.querySelector('button[type=submit]'), '/api/production/plans', { period: form.period.value, note: form.note.value, lines: rows }, r => `Đã lập ${r.code} (nháp) — kiểm tra rồi bấm "Gửi duyệt"`)) onDone();
  });
  return form;
}
// =====================================================================
// 02.01 Kế hoạch sản xuất — V2.13.1 / V2.13.2: giao diện theo trách nhiệm từng vị trí
// Khu vực 1 Việc cần tôi xử lý (cam, mở) · 2 Thực hiện công việc (xanh dương) · 3 Chờ người khác xử lý (vàng, thu gọn) · 4 Thông tin theo dõi (xám, thu gọn)
// Việc lấy từ trạng thái kế hoạch / lệnh và quyền thực tế do máy chủ trả về — không có danh sách việc riêng.
// =====================================================================
const PLAN_ST = { nhap: 'Nháp', can_bo_sung: 'Cần bổ sung', cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt' };
const planViewKey = () => 'kf_view_ke-hoach_' + ((state.me && state.me.user && state.me.user.id) || '');
const planView = () => { try { return localStorage.getItem(planViewKey()) || 'mine'; } catch (e) { return 'mine'; } };
const widePanel = () => { const p = [...document.querySelectorAll('.overlay .panel')].pop(); if (p) p.style.width = 'min(1180px,100%)'; };
function openPlanForm(m, ws, people) {
  openPanel('Lập kế hoạch sản xuất mới', (body, close) => {
    widePanel();
    put(body, h('p', { class: 'muted small' }, 'Kế hoạch được lưu ở trạng thái nháp. Kiểm tra lại rồi bấm "Gửi duyệt" ở khu vực "Việc cần tôi xử lý".'), SRC_LEGEND(), buildPlanForm(m, ws, people, () => { close(); render(); }));
  });
}
const planAct = async (el, id, action, body, msg) => tx(el, `/api/production/plans/${id}/${action}`, body || {}, msg || 'Đã cập nhật kế hoạch');
// Căn cứ tính toán của từng dòng: số lúc lập và số hiện tại
function basisTable(d, decInputs) {
  // Mỗi dòng một khối: nhu cầu (người lập nhập) · căn cứ phần mềm tính (lúc lập → hiện tại) · quyết định (ô vàng) — không phải kéo ngang
  const ch = (a, b, u) => a === b ? h('b', {}, nf(a) + ' ' + (u || '')) : h('span', {}, nf(a), ' → ', h('b', { class: 'f-warn', style: 'padding:0 3px' }, nf(b) + ' ' + (u || '')));
  const kv = (k, v, cls) => h('div', { class: 'ro ' + (cls || ''), style: 'display:flex;justify-content:space-between;gap:8px;padding:3px 6px;border-radius:6px' }, h('span', { class: 'small' }, k), v);
  return h('div', {}, d.lines.map(l => h('div', { style: 'border:1px solid #D5D9DE;border-radius:10px;padding:10px;margin-bottom:10px' },
    h('div', { style: 'margin-bottom:6px' }, h('b', {}, l.sku), h('div', { class: 'muted small' }, [l.purpose_label, l.brand ? 'Thương hiệu: ' + l.brand : null, l.contract_code ? 'HĐ/Đơn: ' + l.contract_code + (l.customer_name ? ' · ' + l.customer_name : '') : null, l.team_name, l.manager_name ? 'Quản lý: ' + l.manager_name : null, l.due_date ? 'Hạn: ' + dmy(l.due_date) : null].filter(Boolean).join(' · '))),
    h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px' },
      h('div', {}, h('div', { class: 'sec-title small' }, 'Nhu cầu (người lập nhập)'), kv('Số lượng cần đáp ứng', h('b', {}, nf(l.demand_qty) + ' ' + (l.unit || '')), 'c-in'), l.note ? kv('Ghi chú', h('span', { class: 'small' }, l.note)) : null),
      h('div', {}, h('div', { class: 'sec-title small' }, 'Phần mềm tính (lúc lập → hiện tại)'), kv('Tồn kho khả dụng', ch(l.at_create.available, l.now.available, l.unit), 'f-auto'), kv('Đang SX chưa phân bổ, đúng hạn', ch(l.at_create.wip, l.now.wip, l.unit), 'f-auto'), kv('Số đề xuất sản xuất', ch(l.at_create.proposed, l.now.proposed, l.unit), 'f-auto')),
      h('div', {}, h('div', { class: 'sec-title small' }, 'Quyết định sản xuất'), kv('Số quyết định', decInputs ? (decInputs[l.id] = h('input', { type: 'number', min: 0, value: l.decided_qty, class: 'f-decide', style: 'width:110px', 'aria-label': 'Số quyết định ' + l.sku })) : h('b', {}, nf(l.decided_qty) + ' ' + (l.unit || '')), 'f-decide'),
        l.decision_note ? kv('Lý do người lập', h('span', { class: 'small' }, l.decision_note)) : null)))),
    h('p', { class: 'small muted' }, 'Đề xuất = MAX(0, cần đáp ứng − tồn kho khả dụng − đang sản xuất chưa phân bổ đúng hạn). Số đỏ: số hiện tại khác lúc lập. Đề xuất chỉ để hỗ trợ; số quyết định được duyệt mới dùng để phát hành lệnh.'));
}
function planHistory(d) {
  const ACT = { tao_chung_tu: 'Lập kế hoạch', chuyen_trang_thai: 'Chuyển trạng thái', bo_sung_ke_hoach: 'Bổ sung kế hoạch', sua_nhap: 'Sửa nháp', chot_so_quyet_dinh: 'Chốt lại số quyết định' };
  return h('details', {}, h('summary', {}, `Lịch sử xử lý (${d.history.length})`), h('table', { class: 'mini' }, h('tbody', {}, d.history.map(x => {
    let c = ''; try { const j = JSON.parse(x.changes || '{}'); c = j.tu ? `${PLAN_ST[j.tu] || j.tu} → ${PLAN_ST[j.sang] || j.sang}` : ''; } catch (e) { /* */ }
    return h('tr', {}, h('td', { class: 'small' }, String(x.at).replace('T', ' ').slice(0, 16)), h('td', {}, x.username), h('td', {}, ACT[x.action] || x.action), h('td', { class: 'small' }, c), h('td', { class: 'wrap small' }, x.reason || ''));
  }))));
}
// Giám đốc: "Xem và duyệt" — mở căn cứ tính toán và trường quyết định sản xuất
function planReviewPanel(id) {
  openPanel('Xem và duyệt kế hoạch sản xuất', async (body, close) => {
    widePanel();
    const d = await api('/api/production/plan-board/' + id + '/basis');
    const decInputs = d.can_review ? {} : null;
    const note = h('textarea', { rows: 2, style: 'font:inherit', 'aria-label': 'Ý kiến của người duyệt', placeholder: 'Bắt buộc khi yêu cầu bổ sung, từ chối hoặc đổi số quyết định' });
    const acts = d.can_review ? h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
      btn('Phê duyệt số quyết định', async (e) => {
        const changed = d.lines.filter(l => decInputs[l.id] && Number(decInputs[l.id].value) !== l.decided_qty).map(l => ({ id: l.id, decided_qty: Number(decInputs[l.id].value) }));
        if (await planAct(e.currentTarget, d.id, 'approve', { lines: changed, reason: note.value }, 'Đã phê duyệt — quản lý nhóm được thông báo để phát hành lệnh')) { close(); render(); }
      }, true),
      btn('Yêu cầu bổ sung', async (e) => { if (await planAct(e.currentTarget, d.id, 'request_info', { reason: note.value }, 'Đã chuyển yêu cầu bổ sung cho người lập')) { close(); render(); } }),
      btn('Từ chối (trả về nháp)', async (e) => { if (await planAct(e.currentTarget, d.id, 'reject', { reason: note.value }, 'Đã từ chối — kế hoạch trở về nháp')) { close(); render(); } }))
      : h('p', { class: 'small f-ro', style: 'padding:6px' }, d.status === 'cho_duyet' && d.created_by === state.me.user.id ? 'Anh/chị là người lập kế hoạch này nên không tự phê duyệt — chờ người có quyền phê duyệt khác.' : 'Chỉ xem.');
    put(body, h('p', {}, h('b', {}, d.code), ` · Kỳ ${viPeriod(d.period)} · ${d.status_label} · Người lập: ${d.created_by_name}${d.submitted_at ? ' · Gửi lúc ' + String(d.submitted_at).replace('T', ' ').slice(0, 16) : ''}`),
      d.note ? h('p', { class: 'small' }, 'Ghi chú: ' + d.note) : null,
      d.response_note ? h('p', { class: 'small f-decide', style: 'padding:6px' }, 'Nội dung người lập đã bổ sung: ' + d.response_note) : null,
      d.review_note && d.status !== 'da_duyet' ? h('p', { class: 'small muted' }, `Yêu cầu trước đó của ${d.reviewed_by_name || 'người duyệt'}: ${d.review_note}`) : null,
      basisTable(d, decInputs), d.can_review ? field('Ý kiến của người duyệt', note) : null, acts, planHistory(d));
  });
}
// Quản lý nhóm: bổ sung kế hoạch theo yêu cầu / sửa kế hoạch nháp
function planSupplementPanel(id) {
  openPanel('Bổ sung / hoàn thiện kế hoạch', async (body, close) => {
    widePanel();
    const d = await api('/api/production/plan-board/' + id + '/basis');
    const rows = d.lines.map(l => ({ l, demand: h('input', { type: 'number', min: 0, value: l.demand_qty, 'aria-label': 'Cần đáp ứng ' + l.sku }), decided: h('input', { type: 'number', min: 0, value: l.decided_qty, class: 'f-decide', 'aria-label': 'Số đề xuất quyết định ' + l.sku }),
      dnote: h('input', { value: l.decision_note || '', 'aria-label': 'Lý do ' + l.sku }), due: h('input', { type: 'date', value: l.due_date || '', 'aria-label': 'Hạn ' + l.sku }) }));
    const resp = h('textarea', { rows: 2, style: 'font:inherit', 'aria-label': 'Nội dung đã bổ sung', placeholder: d.status === 'can_bo_sung' ? 'Bắt buộc: trả lời yêu cầu của người duyệt' : 'Không bắt buộc với kế hoạch nháp' }, d.response_note || '');
    const tbl = h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Sản phẩm', 'Cần đáp ứng', 'Phần mềm đề xuất hiện tại', 'Số đề xuất quyết định', 'Lý do khi khác đề xuất', 'Hạn hoàn thành'].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.l.sku), h('td', {}, r.demand), h('td', { class: 'num f-auto' }, nf(r.l.now.proposed)), h('td', {}, r.decided), h('td', {}, r.dnote), h('td', {}, r.due)))));
    const save = async (e, thenSubmit) => {
      const el = e.currentTarget;
      const ok = await tx(el, `/api/production/plan-board/${d.id}/supplement`, { response_note: resp.value, lines: rows.map(r => ({ id: r.l.id, demand_qty: r.demand.value, decided_qty: r.decided.value, decision_note: r.dnote.value, due_date: r.due.value })) }, 'Đã lưu nội dung bổ sung');
      if (ok && thenSubmit) { if (await planAct(null, d.id, 'submit', {}, 'Đã lưu nội dung bổ sung và gửi duyệt lại')) { close(); render(); } } else if (ok) { close(); render(); }
    };
    put(body, h('p', {}, h('b', {}, d.code), ` · ${d.status_label}`),
      d.review_note ? h('p', { class: 'f-decide', style: 'padding:6px' }, h('b', {}, `Yêu cầu của ${d.reviewed_by_name || 'người duyệt'}: `), d.review_note) : null,
      h('div', { class: 'scroll' }, tbl), field('Nội dung đã bổ sung / phản hồi người duyệt', resp),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, btn('Lưu và gửi duyệt lại', (e) => save(e, true), true), btn('Chỉ lưu', (e) => save(e, false))),
      h('p', { class: 'muted small' }, 'Phần mềm tính lại tồn khả dụng, đang sản xuất và số đề xuất khi lưu. Số đề xuất quyết định khác số phần mềm đề xuất phải ghi lý do.'), planHistory(d));
  });
}
// Quản lý nhóm: kế hoạch đã duyệt — phát hành lệnh sản xuất
function planReleasePanel(id) {
  openPanel('Phát hành lệnh sản xuất theo kế hoạch đã duyệt', async (body, close) => {
    widePanel();
    const d = await api('/api/production/plan-board/' + id + '/basis');
    put(body, h('p', {}, h('b', {}, d.code), ` · Đã duyệt bởi ${d.reviewed_by_name || '—'}${d.review_note ? ' · Ý kiến: ' + d.review_note : ''}`),
      h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Sản phẩm', 'Số quyết định đã duyệt', 'Đã lên lệnh', 'Còn lại', 'Lệnh', ''].map(t => h('th', {}, t)))),
        h('tbody', {}, d.lines.map(l => h('tr', {}, h('td', {}, l.sku), h('td', { class: 'num f-decide' }, nf(l.decided_qty)), h('td', { class: 'num f-auto' }, nf(l.ordered_qty)), h('td', { class: 'num ' + (l.remaining_qty > 0 ? 'f-warn' : 'f-done') }, nf(l.remaining_qty)), h('td', {}, l.order_code || '—'),
          h('td', {}, d.can_release && l.remaining_qty > 0 ? btn('+ Tạo lệnh sản xuất', () => { close(); goCreateOrder({ plan_id: d.id, plan_line_id: l.id }); }, true) : null))))),
      d.can_release ? btn('Phát hành lệnh cho toàn bộ số còn lại', async (e) => { if (await planAct(e.currentTarget, d.id, 'generate', {}, (r) => `Đã phát hành ${r.made.length} lệnh sản xuất${r.made.length ? ': ' + r.made.join(', ') : ''}${r.skipped.length ? '; bỏ qua: ' + r.skipped.join('; ') : ''}`)) { close(); render(); } }, true) : null,
      h('p', { class: 'muted small' }, 'Lệnh phát hành theo số quyết định đã duyệt (đã duyệt sẵn, chuyển sang chờ cấp vật tư). Phát hành phần còn lại, không lập trùng.'), planHistory(d));
  });
}
function planDetailView(id) { planReviewPanel(id); }
async function pagePlans(root) {
  const [m, ws, people, B] = await Promise.all([meta(), api('/api/workshops'), api('/api/production/workers'), api('/api/production/plan-board')]);
  const view = planView();
  const setView = (v) => { try { localStorage.setItem(planViewKey(), v); } catch (e) { /* */ } render(); };
  const ACT = {
    review: (t) => btn('Xem và duyệt', () => planReviewPanel(t.id), true),
    supplement: (t) => btn('Bổ sung kế hoạch', () => planSupplementPanel(t.id), true),
    submit: (t) => h('span', { style: 'display:flex;gap:6px' }, btn('Gửi duyệt', async (e) => { if (await planAct(e.currentTarget, t.id, 'submit', {}, 'Đã gửi duyệt')) render(); }, true), btn('Xem / sửa', () => planSupplementPanel(t.id))),
    release: (t) => btn('Phát hành lệnh sản xuất', () => planReleasePanel(t.id), true),
    create: () => btn('Lập kế hoạch mới', () => openPlanForm(m, ws, people), true)
  };
  const todo = B.todo.length ? B.todo.map(t => h('div', { class: 'todo-item' }, h('div', {}, h('div', {}, t.text), t.id ? h('div', { class: 'why' }, [t.skus, t.need_by ? (t.need_by < new Date().toISOString().slice(0, 10) ? 'Đã qua ngày bắt đầu / hạn sớm nhất ' + dmy(t.need_by) + ' — cần xử lý ngay' : 'Cần xử lý trước ' + dmy(t.need_by) + ' (ngày bắt đầu / hạn sớm nhất của kế hoạch)') : null].filter(Boolean).join(' · ')) : null), ACT[t.action] ? ACT[t.action](t) : null)) : emptyTodo();
  // Khu vực 2: chỉ có nút — biểu mẫu mở khi bấm
  const doBody = B.can_create ? [h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, btn('+ Lập kế hoạch mới', () => openPlanForm(m, ws, people), B.role !== 'giam_doc')),
    h('p', { class: 'muted small' }, B.role === 'giam_doc' ? 'Anh/chị có quyền chủ động lập kế hoạch. Kế hoạch do anh/chị lập phải do người có quyền phê duyệt khác duyệt.' : 'Biểu mẫu lập kế hoạch chỉ mở khi bấm nút. Kế hoạch lưu ở trạng thái nháp, sau đó gửi duyệt.')]
    : [h('p', { class: 'muted' }, 'Vai trò hiện tại không lập hoặc phê duyệt kế hoạch — chỉ theo dõi.')];
  const waitRows = B.waiting.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Kế hoạch', 'Trạng thái', 'Người đang chịu trách nhiệm', 'Chờ từ', 'Cần xử lý trước', 'Bước tiếp theo', ''].map(x => h('th', {}, x)))),
    h('tbody', {}, B.waiting.map(w => h('tr', {}, h('td', { 'data-label': 'Kế hoạch' }, h('b', {}, w.code), h('div', { class: 'muted small' }, w.skus)), h('td', { 'data-label': 'Trạng thái' }, w.status_label), h('td', { class: 'wrap', 'data-label': 'Người chịu trách nhiệm' }, w.responsible),
      h('td', { 'data-label': 'Chờ từ' }, w.since ? String(w.since).replace('T', ' ').slice(0, 16) : '—'), h('td', { 'data-label': 'Cần xử lý trước' }, w.due ? dmy(w.due) : 'Chưa có ngày'), h('td', { class: 'wrap small', 'data-label': 'Bước tiếp theo' }, w.next), h('td', {}, btn('Xem', () => planDetailView(w.id)))))))) : h('p', { class: 'muted' }, 'Không có việc nào đang chờ người khác.');
  const prog = (p) => { const dec = p.lines.reduce((a, l) => a + (l.decided_qty || 0), 0), ord = p.lines.reduce((a, l) => a + (l.ordered_qty || 0), 0); return p.status === 'da_duyet' ? `Đã lên lệnh ${nf(ord)}/${nf(dec)}` : '—'; };
  const allRows = h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Kế hoạch', 'Kỳ', 'Sản phẩm', 'Trạng thái', 'Người lập', 'Người duyệt / ý kiến', 'Tiến độ phát hành lệnh', ''].map(x => h('th', {}, x)))),
    h('tbody', {}, B.plans.length ? B.plans.map(p => h('tr', {}, h('td', {}, h('b', {}, p.code)), h('td', {}, viPeriod(p.period)), h('td', { class: 'wrap small' }, [...new Set(p.lines.map(l => l.sku_code))].join(', ')),
      h('td', { class: p.status === 'da_duyet' ? 'f-done' : p.status === 'can_bo_sung' ? 'f-warn' : p.status === 'cho_duyet' ? 'f-decide' : '' }, PLAN_ST[p.status] || p.status), h('td', {}, p.created_by_name),
      h('td', { class: 'wrap small' }, p.review_note ? p.review_note : '—'), h('td', { class: 'small' }, prog(p)), h('td', {}, btn('Xem', () => planDetailView(p.id))))) : h('tr', {}, h('td', { colspan: 8, class: 'muted' }, 'Chưa có kế hoạch.')))));
  const done = B.done.length ? h('ul', {}, B.done.map(x => h('li', {}, `${x.code} · kỳ ${viPeriod(x.period)} · ${x.skus} — đã phát hành đủ lệnh `, btn('Xem', () => planDetailView(x.id))))) : h('p', { class: 'muted small' }, 'Chưa có kế hoạch đã phát hành đủ lệnh.');
  const pr = B.process;
  const proc = h('details', { class: 'zone zone-watch' }, h('summary', {}, 'Quy trình & Trách nhiệm'),
    h('ol', { class: 'proc-steps' }, pr.steps.map(s => h('li', {}, h('b', {}, s.step), h('div', { class: 'small' }, s.who.length ? s.who.join('; ') : h('span', { class: 'f-warn' }, 'Chưa có người được cấp quyền')), h('div', { class: 'muted small' }, s.note)))),
    h('ul', { class: 'small' }, pr.rules.map(r => h('li', {}, r))),
    h('p', { class: 'small' }, h('b', {}, 'Quyền của anh/chị: '), [pr.me.can_create ? 'lập / gửi duyệt kế hoạch' : null, pr.me.can_approve ? 'phê duyệt / yêu cầu bổ sung (trừ kế hoạch do mình lập)' : null, pr.me.can_release ? 'phát hành lệnh từ kế hoạch đã duyệt' : null].filter(Boolean).join('; ') || 'chỉ xem'),
    h('p', { class: 'muted small' }, pr.source));
  const toggle = h('div', { class: 'view-toggle', role: 'group', 'aria-label': 'Chế độ xem' }, h('button', { type: 'button', 'aria-pressed': String(view === 'mine'), onclick: () => setView('mine') }, 'Việc của tôi'), h('button', { type: 'button', 'aria-pressed': String(view === 'all'), onclick: () => setView('all') }, 'Xem toàn bộ'));
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Kế hoạch sản xuất'), h('span', { class: 'role-chip' }, 'Vai trò: ' + B.role_label), toggle),
      h('div', { class: 'mission', role: 'note' }, h('div', {}, h('span', { class: 'who' }, 'Nhiệm vụ: '), B.mission))),
    zone('todo', '1. Việc cần tôi xử lý', todo, { count: B.todo.length }),
    zone('do', '2. Thực hiện công việc', doBody),
    zone('wait', '3. Chờ người khác xử lý', waitRows, { count: B.waiting.length }),
    view === 'all' ? zone('watch', '4. Thông tin theo dõi — tiến độ, lịch sử, kế hoạch đã hoàn thành', [h('h3', {}, 'Tất cả kế hoạch trong phạm vi'), allRows, h('h3', {}, 'Đã phát hành đủ lệnh'), done], { collapsed: true })
      : h('p', { class: 'muted small' }, '4. Thông tin theo dõi đang ẩn (chế độ "Việc của tôi"). Bấm "Xem toàn bộ" để xem tiến độ, lịch sử và kế hoạch đã hoàn thành.'),
    proc);
}

function adjustPanel(type, id, label) {
  openPanel('Điều chỉnh · ' + label, (body, close) => {
    const KINDS = type === 'order' ? [['tang', 'Bổ sung số lượng'], ['giam', 'Giảm số lượng'], ['bo_sung_lenh', 'Tạo lệnh sản xuất bổ sung'], ['doi_han', 'Điều chỉnh thời gian hoàn thành'], ['huy_con_lai', 'Hủy phần số lượng chưa thực hiện']]
      : [['tang', 'Tăng số quyết định'], ['giam', 'Giảm số quyết định'], ['doi_han', 'Điều chỉnh thời gian hoàn thành'], ['huy_con_lai', 'Hủy dòng kế hoạch (số quyết định về 0)']];
    const kind = select('kind', KINDS), qty = h('input', { name: 'qty', type: 'number', min: 0, step: 'any' }), due = h('input', { name: 'new_due', type: 'date' });
    const reason = h('input', { name: 'reason', required: true, placeholder: 'Bắt buộc' });
    const qW = field('Số lượng', qty), dW = field('Hạn hoàn thành mới', due), checks = h('div', {});
    const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Gửi đề nghị điều chỉnh');
    const sync = () => { qW.hidden = ['doi_han', 'huy_con_lai'].includes(kind.value); dW.hidden = !['doi_han', 'bo_sung_lenh'].includes(kind.value); check(); };
    let tmr;
    const check = () => { clearTimeout(tmr); tmr = setTimeout(async () => {
      try {
        const r = await api('/api/production/adjustments/preview', { method: 'POST', body: { target_type: type, target_id: id, kind: kind.value, qty: qty.value, new_due: due.closest('label').querySelector('input[name=new_due]')?.value || due.value } });
        const c = r.current || {};
        put(checks, h('div', { class: 'adj-checks' },
          h('h3', {}, 'Đối chiếu tự động'),
          type === 'order' ? h('div', { class: 'dl' }, [['Kế hoạch hiện tại', nf(c.plan_qty)], ['Đã đạt QC', nf(c.qc_pass)], ['Đã thực hiện (công đoạn cuối)', nf(c.done_final)], ['Đã nhập / đề nghị nhập', `${nf(c.imported)} / ${nf(c.pending_import)}`],
            ['Bán thành phẩm', nf(c.wip)], ['Số tối thiểu được giữ', nf(c.floor)], ['Số lượng sau điều chỉnh', h('strong', {}, nf(r.new_qty))], ['Hạn hiện tại', dmy(c.due_date) || '—']].map(([a, b]) => h('div', {}, h('span', {}, a), b)))
            : h('div', { class: 'dl' }, [['Số quyết định hiện tại', nf(c.decided_qty)], ['Sau điều chỉnh', h('strong', {}, nf(r.new_qty))], ['Hạn hiện tại', dmy(c.due_date) || '—']].map(([a, b]) => h('div', {}, h('span', {}, a), b))),
          r.capacity ? h('p', { class: 'small' }, `Năng lực: còn ${nf(r.capacity.remaining)} trong ${r.capacity.days_left} ngày${r.capacity.norm_per_shift ? `, định mức ${nf(r.capacity.norm_per_shift)}/ca (≈ ${nf(r.capacity.capacity)})` : ' (chưa khai báo định mức)'}.`) : null,
          r.materials && r.materials.length ? section('Vật tư theo số mới', ['Vật tư', 'Định mức', 'Đã nhận / đang giao', 'Chênh lệch', 'Tồn kho khả dụng'], r.materials.map(x => [`${x.code} · ${x.name}`, `${nf(x.need)} ${x.unit}`, nf(x.issued), x.diff > 0 ? `cần thêm ${nf(x.diff)}` : x.diff < 0 ? `dư ${nf(-x.diff)}` : '0', x.stock == null ? '—' : nf(x.stock)])) : null,
          r.related && (r.related.plan || r.related.customer || r.related.children.length) ? h('p', { class: 'small muted' }, [r.related.plan ? `Kế hoạch ${r.related.plan.code}` : null, r.related.customer ? `Khách OEM ${r.related.customer.name}${r.related.customer.contract ? ' · ' + r.related.customer.contract : ''}` : null,
            r.related.children.length ? 'Lệnh bổ sung: ' + r.related.children.map(x => `${x.code} (${x.status_label})`).join(', ') : null].filter(Boolean).join(' · ')) : null,
          r.blockers.length ? h('ul', { class: 'adj-block' }, r.blockers.map(x => h('li', {}, x))) : null,
          r.warnings.length ? h('ul', { class: 'adj-warn' }, r.warnings.map(x => h('li', {}, x))) : null));
        btn.disabled = r.blockers.length > 0;
      } catch (e) { put(checks, h('p', { class: 'error' }, e.message)); }
    }, 250); };
    kind.addEventListener('change', sync); qty.addEventListener('input', check); due.addEventListener('change', check);
    const f = h('form', { class: 'form-grid' }, field('Loại điều chỉnh', kind), qW, dW, field('Lý do', reason), h('div', { style: 'display:flex;align-items:flex-end' }, btn));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await tx(btn, '/api/production/adjustments', { target_type: type, target_id: id, ...Object.fromEntries(new FormData(f)) }, r => `Đã gửi ${r.code}, chờ người có quyền duyệt${r.warnings.length ? ' · ' + r.warnings.length + ' lưu ý' : ''}`);
      if (r) { close(); render(); }
    });
    put(body, h('p', { class: 'muted small' }, 'Điều chỉnh không sửa báo cáo, phiếu kho hay lô đã phát sinh; chỉ có hiệu lực sau khi người có quyền (khác người đề nghị) duyệt. Mọi thay đổi lưu lịch sử.'), f, checks);
    sync();
  });
}
async function decideAdjustment(a, btn, approve) {
  const note = approve ? '' : prompt('Lý do không duyệt:'); if (!approve && !note) return null;
  return tx(btn, `/api/production/adjustments/${a.id}/decide`, { approve, note }, r => approve ? ('Đã duyệt điều chỉnh' + (r.result && r.result.lenh_bo_sung ? ` · phát hành ${r.result.lenh_bo_sung}` : '')) : 'Đã trả lại đề nghị');
}
const ADJ_ST = { cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', tu_choi: 'Không duyệt' };

// ---------- 03. Lịch sản xuất: dạng bảng hoặc lịch theo ngày × ca ----------
const scf = { workshop: '', team: '', worker: '', stage: '', view: 'bang' };
async function pageSchedule(root) {
  const m = await meta(); loadF('lich', scf);
  const from = PREFILL.from || new Date().toISOString().slice(0, 10), to = new Date(Date.parse(from) + 13 * 864e5).toISOString().slice(0, 10);
  const [d, orders, workers] = await Promise.all([api(`/api/production/schedules?from=${from}&to=${to}&` + qs({ workshop: scf.workshop, team: scf.team, worker: scf.worker, stage: scf.stage })),
    ordersFor(['cho_vat_tu', 'da_cap_vat_tu', 'dang_san_xuat', 'tam_dung']), api('/api/production/workers')]);
  const stageSel = h('select', { name: 'stage_id' });
  const fillStages = (oid) => { const o = orders.find(x => String(x.id) === String(oid)); stageSel.replaceChildren(h('option', { value: '' }, '— Công đoạn —'), ...m.stages.filter(s => !o || s.product_group === o.product_group).map(s => h('option', { value: s.id }, `${s.seq}. ${s.name}`))); };
  // Nhóm theo lệnh; tổ (nếu nhóm có tổ) và gợi ý máy của nhóm
  const schTeam = h('select', { name: 'team_id' }), mList = h('datalist', { id: 'dl-may' });
  const fillGroup = (oid) => { const o = orders.find(x => String(x.id) === String(oid)); const subs = o ? subTeamsOf(m, o.team_id) : [];
    schTeam.replaceChildren(h('option', { value: '' }, o && o.team_name ? o.team_name : '— Nhóm của lệnh —'), ...subs.map(t => h('option', { value: t.id }, '— ' + t.name)));
    mList.replaceChildren(...(m.machines || []).filter(x => !o || !x.team_id || x.team_id === o.team_id).map(x => h('option', { value: x.name }))); };
  const oSel = select('order_id', orderOpts(orders), null, { onchange: (e) => { fillStages(e.target.value); fillGroup(e.target.value); } }); fillStages(oSel.value); fillGroup(oSel.value);
  const f = h('form', { class: 'form-grid' }, field('Lệnh', oSel), field('Công đoạn', stageSel), field('Nhóm / tổ', schTeam),
    field('Ngày', h('input', { name: 'work_date', type: 'date', required: true, value: from })),
    field('Ca', select('shift', [['Ca 1', 'Ca 1'], ['Ca 2', 'Ca 2'], ['Ca 3', 'Ca 3'], ['Hành chính', 'Hành chính']])), field('Máy', h('input', { name: 'machine', list: 'dl-may', placeholder: 'Chọn hoặc gõ tên máy' })), mList,
    field('Nhân sự', select('worker_id', [['', '— Chưa xếp —']].concat(workers.map(u => [u.id, u.full_name])))), field('Sản lượng kế hoạch', h('input', { name: 'planned_qty', type: 'number', min: 0 })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Xếp lịch')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/schedules', Object.fromEntries(new FormData(f)), 'Đã xếp lịch')) render(); });
  const change = (i) => () => openPanel('Đổi lịch ' + i.order_code, (body, close) => {
    const g = h('form', { class: 'form-grid' }, field('Ngày', h('input', { name: 'work_date', type: 'date', value: i.work_date })), field('Ca', select('shift', [['Ca 1', 'Ca 1'], ['Ca 2', 'Ca 2'], ['Ca 3', 'Ca 3'], ['Hành chính', 'Hành chính']], i.shift)),
      field('Máy', h('input', { name: 'machine', value: i.machine || '' })), field('Nhân sự', select('worker_id', [['', '— Chưa xếp —']].concat(workers.map(u => [u.id, u.full_name])), i.worker_id || '')),
      field('Sản lượng kế hoạch', h('input', { name: 'planned_qty', type: 'number', value: i.planned_qty ?? '' })), field('Lý do thay đổi (bắt buộc)', h('input', { name: 'reason', required: true })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lưu thay đổi')));
    g.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(g.querySelector('button[type=submit]'), `/api/production/schedules/${i.id}/change`, Object.fromEntries(new FormData(g)), 'Đã đổi lịch, lưu lịch sử')) { close(); render(); } });
    const hist = d.history.filter(x => x.schedule_id === i.id);
    put(body, h('p', { class: 'muted small' }, 'Đổi lịch không làm thay đổi hạn lệnh hay cam kết hợp đồng.'), g,
      section('Lịch sử thay đổi', ['Thời gian', 'Người đổi', 'Lý do'], hist.map(x => [new Date(x.at).toLocaleString('vi-VN'), x.changed_by_name, x.reason])));
  });
  const conflicts = d.items.filter(i => i.conflicts.length).length;
  const setView = (v) => () => { scf.view = v; prefs.filters2 = prefs.filters2 || {}; prefs.filters2.lich = { ...scf }; savePrefs(); render(); };
  let view;
  if (scf.view === 'lich') {
    const days = Array.from({ length: 14 }, (_, k) => new Date(Date.parse(from) + k * 864e5).toISOString().slice(0, 10)), shifts = ['Ca 1', 'Ca 2', 'Ca 3', 'Hành chính'];
    view = h('div', { class: 'scroll' }, h('table', { class: 'cal' }, h('thead', {}, h('tr', {}, h('th', {}, 'Ngày'), shifts.map(s => h('th', { scope: 'col' }, s)))),
      h('tbody', {}, days.map(dd => h('tr', {}, h('th', { scope: 'row' }, dmy(dd)), shifts.map(s => h('td', {}, d.items.filter(i => i.work_date === dd && i.shift === s).map(i =>
        h('div', { class: 'calitem' + (i.conflicts.length ? ' bad' : ''), title: i.conflicts.join(', ') }, h('strong', {}, i.order_code), ` ${i.team_name || ''}`, h('div', { class: 'small muted' }, [i.stage_name, i.machine, i.worker_name].filter(Boolean).join(' · ')))))))))));
  } else view = d.items.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Ngày', 'Ca', 'Lệnh', 'Nhóm sản xuất', 'Công đoạn', 'Máy', 'Nhân sự', 'SL kế hoạch', 'Cảnh báo', ''].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, d.items.map(i => h('tr', {}, h('td', { 'data-label': 'Ngày' }, dmy(i.work_date)), h('td', { 'data-label': 'Ca' }, i.shift), h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(i.order_id); } }, i.order_code), h('div', { class: 'muted small' }, i.sku_name)),
      h('td', { 'data-label': 'Nhóm sản xuất' }, wsTeam(i)), h('td', { 'data-label': 'Công đoạn' }, h('div', {}, i.stage_name || '—', i.norm ? h('div', { class: 'muted small' }, `định mức ${nf(i.norm)}/ca`) : null)),
      h('td', { 'data-label': 'Máy' }, i.machine || '—'), h('td', { 'data-label': 'Nhân sự' }, i.worker_name || '—'), h('td', { class: 'num', 'data-label': 'SL' }, nf(i.planned_qty)),
      h('td', { 'data-label': 'Cảnh báo' }, i.conflicts.length ? h('span', { class: 'conflict' }, i.conflicts.join(', ')) : '—'),
      h('td', { 'data-label': '' }, canDo('submit') ? h('button', { class: 'btn', type: 'button', onclick: change(i) }, 'Đổi lịch') : null)))))) : h('p', { class: 'empty' }, 'Chưa có lịch trong khoảng này.');
  put(root,
    canDo('submit') && orders.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Xếp lịch theo nhóm sản xuất, ngày, ca, máy, công đoạn')), f) : null,
    h('section', { class: 'card filters' }, scopeFilters('lich', m, scf, { workers, stages: true })),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `Lịch ${dmy(from)} – ${dmy(to)}`),
      conflicts ? h('span', { class: 'conflict' }, `${conflicts} dòng cần xem: trùng lịch / thiếu nguồn lực / nguy cơ chậm`) : h('span', { class: 'muted small' }, 'Không có xung đột'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Kiểu hiển thị' }, h('button', { type: 'button', class: scf.view !== 'lich' ? 'on' : '', onclick: setView('bang') }, 'Bảng'), h('button', { type: 'button', class: scf.view === 'lich' ? 'on' : '', onclick: setView('lich') }, 'Lịch'))),
      view));
}

// ---------- 04. Yêu cầu cấp vật tư ----------
async function pageMatRequests(root) {
  const m = await meta();
  const [reqs, orders, people] = await Promise.all([api('/api/production/material-requests'), canDo('submit') ? ordersFor(['cho_vat_tu', 'da_cap_vat_tu', 'dang_san_xuat']) : [], canDo('submit') ? api('/api/production/workers') : []]);
  const stageSel = h('select', { name: 'stage_id' });
  // Người nhận vật tư (ký nhận, chịu trách nhiệm số thực nhận): quản lý hoặc nhân viên của nhóm thực hiện lệnh
  const recvSel = h('select', { name: 'receiver_id' });
  const fillRecv = (oid) => { const o = orders.find(x => String(x.id) === String(oid)), g = o && m.teams.find(t => t.id === o.team_id);
    recvSel.replaceChildren(h('option', { value: '' }, 'Tôi (người lập)'), ...people.filter(u => u.id !== state.me.user.id && (!g || u.teams.includes(g.id) || u.id === g.leader_id)).map(u => h('option', { value: u.id }, u.full_name))); };
  const fillStages = (oid) => { const o = orders.find(x => String(x.id) === String(oid)); stageSel.replaceChildren(h('option', { value: '' }, '— Cả lệnh —'), ...m.stages.filter(s => !o || s.product_group === o.product_group).map(s => h('option', { value: s.id }, `${s.seq}. ${s.name}`))); };
  const oSel = select('order_id', orderOpts(orders), PREFILL.order_id, { onchange: (e) => { fillStages(e.target.value); fillRecv(e.target.value); } }); fillStages(oSel.value); fillRecv(oSel.value);
  const f = h('form', { class: 'form-grid' }, field('Lệnh sản xuất', oSel), field('Công đoạn', stageSel), field('Người nhận vật tư', recvSel),
    field('Loại cấp', select('purpose', [['', 'Vật tư sản xuất theo định mức bộ'], ['dong_goi', 'Bao bì cho bước đóng gói (theo số hộp)']])),
    field('Lần cấp', select('kind', [['lan_dau', 'Theo định mức lệnh'], ['bo_sung', 'Cấp bổ sung (ghi lý do)']])), fieldH('Lý do cấp bổ sung', h('input', { name: 'reason' })),
    h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Thẻo: kho giao cho quản lý nhóm (BM-01A), quản lý nhóm cấp cho từng nhân viên (BM-02). Không giao thẳng cho nhân viên thẻo.'),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập yêu cầu theo định mức BOM')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/material-requests', Object.fromEntries(new FormData(f)), r => `Đã lập ${r.code}, chờ kho giao`)) render(); });
  const receive = (l) => async (e) => {
    const mode = prompt(`Nhận ${l.material_code}: giao ${nf(l.issued_qty)} ${l.unit}. Ký nhận nghĩa là bạn chịu trách nhiệm số vật tư thực nhận.\nGõ: du (nhận đủ) · thieu (nhận thiếu) · tu_choi (từ chối)`, 'du'); if (!mode) return;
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
  // Kho giao theo lô: nhập số giao và số lô từng dòng; không cấp vượt tồn khả dụng (máy chủ kiểm tra)
  const issue = (q) => () => openPanel('Kho giao vật tư · ' + q.code, (body, close) => {
    const g = h('form', {}, h('div', { class: 'lines' }, q.lines.map(l => h('div', { class: 'row', 'data-line': l.id },
      h('div', { style: 'flex:2 1 220px;align-self:center' }, h('strong', {}, l.material_code), ' ', l.material_name),
      field(`Số giao (${l.unit})`, h('input', { name: 'qty', type: 'number', step: 'any', min: 0, value: l.requested_qty })), field('Số lô', h('input', { name: 'lot_no', placeholder: 'VD: L2612-03' }))))),
      h('div', { class: 'form-grid' }, fieldH('Số phiếu giấy BM-01A (nếu có)', h('input', { name: 'paper_no' }), 'Chống nhập trùng phiếu giấy.'), fieldH('Lý do giao từng phần', h('input', { name: 'partial_reason' }), 'Giao ít hơn đề nghị: phần còn lại tự thành yêu cầu "giao tiếp" chờ kho.')),
      h('div', { style: 'display:flex;gap:8px;padding:0 14px 14px' }, h('button', { class: 'btn primary', type: 'submit' }, `Giao cho ${q.receiver_name || q.created_by_name}`)));
    g.addEventListener('submit', async (e) => {
      e.preventDefault();
      const lines = [...g.querySelectorAll('[data-line]')].map(r => ({ line_id: Number(r.dataset.line), qty: Number(r.querySelector('[name=qty]').value), lot_no: r.querySelector('[name=lot_no]').value }));
      if (await tx(g.querySelector('button[type=submit]'), `/api/production/material-requests/${q.id}/issue`, { lines, paper_no: g.querySelector('[name=paper_no]').value, partial_reason: g.querySelector('[name=partial_reason]').value }, r => `Đã lập ${r.moves.join(', ')}, chờ người nhận xác nhận${r.rest_code ? ' · phần còn lại: ' + r.rest_code : ''}`)) { close(); render(); }
    });
    put(body, h('p', { class: 'muted small' }, 'Đề nghị không tự tạo giao dịch kho. Chỉ phiếu xuất được người nhận xác nhận mới trừ tồn.'), g);
  });
  delete PREFILL.order_id;
  const T = reqs.reduce((a, q) => { for (const k of Object.keys(a)) a[k] += q.totals[k] || 0; return a; }, { requested: 0, issued: 0, in_transit: 0, received: 0, diff: 0 });
  const cyc = await cyclesCards().catch(() => []);
  const cus = typeof custodySection === 'function' ? await custodySection().catch(e => h('p', { class: 'error' }, e.message)) : null; // V2.12 đợt 3: BM-02
  put(root,
    canDo('submit') && orders.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Đề nghị kho cấp vật tư theo lệnh / công đoạn'), h('span', { class: 'muted small' }, 'Số đề nghị = định mức BOM − đã nhận − đang giao. Kho không được cấp vượt tồn khả dụng')), f) : null,
    h('section', { class: 'card' }, h('div', { class: 'kpis' }, [['Số đề nghị', T.requested], ['Đã cấp', T.issued], ['Đang giao', T.in_transit], ['Thực nhận', T.received], ['Chênh lệch', T.diff]].map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(Math.round(v * 1000) / 1000)))))),
    cus,
    reqs.length ? reqs.map(q => h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', {}, `${q.code} · ${q.order_code}`), h('span', { class: 'muted small' }, `${q.sku_name}${q.stage_name ? ' · ' + q.stage_name : ''}${q.team_name ? ' · ' + q.team_name : ''} · kho ${q.warehouse_code} · lập bởi ${q.created_by_name} · người nhận ${q.receiver_name || q.created_by_name}`),
        h('span', { class: 'pill ' + (q.status === 'da_nhan_du' ? 'ok' : ['nhan_thieu', 'tu_choi'].includes(q.status) ? 'p0' : 'p1') }, REQ_STATUS[q.status] || q.status),
        q.can_issue ? h('button', { class: 'btn primary', type: 'button', onclick: issue(q) }, 'Kho duyệt & giao') : null),
      h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Đề nghị', 'Phiếu / lô', 'Đã giao', 'Thực nhận', 'Chênh lệch', 'Trạng thái', 'Thao tác'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, q.lines.map(l => h('tr', {}, h('td', { 'data-label': 'Vật tư' }, `${l.material_code} · ${l.material_name}`), h('td', { class: 'num', 'data-label': 'Đề nghị' }, `${nf(l.requested_qty)} ${l.unit}`),
          h('td', { 'data-label': 'Phiếu / lô' }, l.move_code ? `${l.move_code}${l.lot_no ? ' · lô ' + l.lot_no : ''}` : '—'), h('td', { class: 'num', 'data-label': 'Đã giao' }, nf(l.issued_qty)), h('td', { class: 'num', 'data-label': 'Thực nhận' }, l.received_qty == null ? '—' : nf(l.received_qty)),
          h('td', { 'data-label': 'Chênh lệch' }, l.discrepancy_qty ? h('span', { class: l.discrepancy_status === 'cho_xu_ly' ? 'risk qua_han' : 'muted' }, `${nf(l.discrepancy_qty)} · ${l.discrepancy_status === 'cho_xu_ly' ? 'chờ xử lý' : l.discrepancy_status === 'hao_hut' ? 'hao hụt' : 'còn trong kho'}`) : '—'),
          h('td', { 'data-label': 'Trạng thái' }, MOVE_ST[l.move_status] || (l.move_status ? l.move_status : 'Chờ kho')),
          h('td', { 'data-label': 'Thao tác' }, h('div', { class: 'actions' }, l.can_receive ? h('button', { class: 'btn primary', type: 'button', onclick: receive(l) }, 'Xác nhận nhận') : null,
            l.discrepancy_status === 'cho_xu_ly' && canDo('stock') && l.receiver_id !== state.me.user.id ? h('button', { class: 'btn', type: 'button', onclick: resolve(l) }, 'Xử lý chênh lệch') : null))))),
        h('tfoot', {}, h('tr', {}, h('td', { colspan: 8, class: 'muted small' }, `Đề nghị ${nf(q.totals.requested)} · Đã cấp ${nf(q.totals.issued)} · Đang giao ${nf(q.totals.in_transit)} · Thực nhận ${nf(q.totals.received)} · Chênh lệch ${nf(q.totals.diff)}`)))))))
      : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Chưa có yêu cầu cấp vật tư.')), ...cyc);
}

// ---------- 05. Phân công sản xuất: giao việc theo nhân viên và công đoạn; phụ trách chính + phối hợp; SOP, video, tiêu chuẩn QC ----------
const asf = { workshop: '', team: '', worker: '', stage: '' };
async function pageAssign(root) {
  const machines = await api('/api/production/machines').catch(() => []);
  const m = await meta(); loadF('phan-cong', asf);
  const [list, orders, workers, reqs] = await Promise.all([api('/api/production/assignments?' + qs({ workshop: asf.workshop, team: asf.team, worker: asf.worker, stage: asf.stage })), canDo('submit') ? ordersFor(['da_cap_vat_tu', 'dang_san_xuat']) : [],
    api('/api/production/workers'), canDo('submit') ? api('/api/production/material-requests') : []]);
  const stageSel = h('select', { name: 'stage_id' }), mrSel = h('select', { name: 'material_request_id' });
  const fill = (oid) => {
    const o = orders.find(x => String(x.id) === String(oid));
    stageSel.replaceChildren(...m.stages.filter(s => !o || s.product_group === o.product_group).map(s => h('option', { value: s.id }, `${s.seq}. ${s.name}${s.is_final ? ' (cuối)' : ''}`)));
    mrSel.replaceChildren(h('option', { value: '' }, '— Không —'), ...reqs.filter(q => String(q.order_id) === String(oid)).map(q => h('option', { value: q.id }, `${q.code} · ${REQ_STATUS[q.status] || q.status}`)));
  };
  // Nhân viên của nhóm thực hiện lệnh (một người có thể làm nhiều công đoạn)
  const asTeam = h('select', { name: 'team_id' }), asMain = h('select', { name: 'assignee_id' });
  const coSel = h('select', { name: 'co_workers', multiple: true, size: 3 });
  const fillPeople = (oid) => {
    const o = orders.find(x => String(x.id) === String(oid)), gid = o && o.team_id;
    asTeam.replaceChildren(h('option', { value: '' }, '— Cả nhóm —'), ...subTeamsOf(m, gid).map(t => h('option', { value: t.id }, t.name)));
    const ppl = workers.filter(u => !gid || u.teams.includes(gid));
    asMain.replaceChildren(h('option', { value: '' }, '— Quản lý nhóm —'), ...ppl.map(u => h('option', { value: u.id }, u.full_name)));
    coSel.replaceChildren(...ppl.map(u => h('option', { value: u.id }, u.full_name)));
  };
  const oSel = select('order_id', orderOpts(orders), PREFILL.order_id, { onchange: (e) => { fill(e.target.value); fillPeople(e.target.value); } }); fill(oSel.value); fillPeople(oSel.value);
  const f = h('form', { class: 'form-grid' }, field('Lệnh', oSel), field('Công đoạn', stageSel),
    field('Tổ (nếu nhóm có tổ)', asTeam),
    field('Nhân viên phụ trách chính', asMain),
    field('Người phối hợp', coSel), field('Máy sử dụng', machineSel(machines)), field('Sản lượng giao', h('input', { name: 'target_qty', type: 'number', min: 0 })), field('Hạn', h('input', { name: 'due_date', type: 'date' })),
    field('Phiếu cấp vật tư liên kết', mrSel), field('SOP', h('input', { name: 'sop_ref', placeholder: 'Mặc định theo lệnh' })), field('Video hướng dẫn (đường dẫn)', h('input', { name: 'video_url', type: 'url' })),
    field('Tiêu chuẩn QC', h('input', { name: 'qc_standard' })), field('Kỹ năng đã xác nhận', h('input', { name: 'skill_note' })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Giao việc')));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(f)); b.co_workers = [...coSel.selectedOptions].map(o => Number(o.value));
    if (await tx(f.querySelector('button[type=submit]'), '/api/production/assignments', b, r => `Đã giao ${r.code}; người phụ trách phải xác nhận nhận việc`)) render();
  });
  delete PREFILL.order_id;
  put(root,
    canDo('submit') && orders.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Giao việc theo nhân viên và công đoạn'), h('span', { class: 'muted small' }, 'Một việc có một mã, một người phụ trách chính và người phối hợp; chỉ người nhận được xác nhận nhận việc')), f) : null,
    h('section', { class: 'card filters' }, scopeFilters('phan-cong', m, asf, { workers, stages: true })),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phân công'), h('span', { class: 'muted small' }, list.length + ' việc')),
      list.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã việc', 'Lệnh', 'Công đoạn', 'Nhóm / tổ', 'Phụ trách / phối hợp', 'Máy', 'Sản lượng', 'Hạn', 'Hướng dẫn', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, list.map(t => h('tr', {}, h('td', { 'data-label': 'Mã việc' }, t.code), h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(t.order_id); } }, t.order_code)),
          h('td', { 'data-label': 'Công đoạn' }, t.stage_name), h('td', { 'data-label': 'Nhóm / tổ' }, t.team_name || '—'),
          h('td', { 'data-label': 'Phụ trách' }, h('div', {}, h('strong', {}, t.assignee_name), t.co_worker_names.length ? h('div', { class: 'muted small' }, 'Phối hợp: ' + t.co_worker_names.join(', ')) : null)),
          h('td', { 'data-label': 'Máy' }, t.machine || '—'), h('td', { class: 'num', 'data-label': 'Sản lượng' }, nf(t.target_qty)), h('td', { 'data-label': 'Hạn' }, dmy(t.due_date)),
          h('td', { class: 'wrap', 'data-label': 'Hướng dẫn' }, h('div', { class: 'small' }, [t.sop_ref ? 'SOP: ' + t.sop_ref : null, t.qc_standard ? 'QC: ' + t.qc_standard : null, t.skill_note ? 'Kỹ năng: ' + t.skill_note : null, t.material_request_code ? 'Vật tư: ' + t.material_request_code : null].filter(Boolean).join(' · ') || '—',
            t.video_url && /^https?:\/\//.test(t.video_url) ? h('div', {}, h('a', { href: t.video_url, target: '_blank', rel: 'noopener' }, 'Xem video')) : null)),
          h('td', { 'data-label': 'Trạng thái' }, t.can_sign ? h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (await tx(e.currentTarget, `/api/tasks/${t.id}/sign`, {}, 'Đã nhận việc')) render(); } }, 'Nhận việc') : (t.status === 'da_ky_nhan' ? 'Đã nhận việc' : 'Chờ nhận việc'))))))) : h('p', { class: 'empty' }, 'Chưa có phân công.')));
}

// ---------- 06. Báo cáo sản lượng (và Báo lỗi QC trên điện thoại) ----------
const rpf = { workshop: '', team: '', worker: '', stage: '' };
async function pageReports2(root) {
  const machines = await api('/api/production/machines').catch(() => []);
  const m = await meta(), focusDefect = location.hash.includes('bao-loi'); loadF('bao-cao', rpf);
  const [list, orders, wip, workers] = await Promise.all([api('/api/production/reports?' + qs({ workshop: rpf.workshop, team: rpf.team, worker: rpf.worker, stage: rpf.stage })), canDo('create') ? ordersFor(['da_cap_vat_tu', 'dang_san_xuat']) : [],
    api('/api/production/wip?pageSize=100&qc=dat'), canDo('accept') || canDo('submit') ? api('/api/production/workers') : []]);
  const mbox = canDo('create') ? reportMaterialsBox() : null, asg = h('input', { name: 'assigned_qty', type: 'number', min: 0 });
  const stageSel = h('select', { name: 'stage_id' }), lotSel = h('select', { name: 'input_lot_id' });
  const fill = () => {
    const o = orders.find(x => String(x.id) === String(oSel.value));
    if (!stageSel.dataset.o || stageSel.dataset.o !== oSel.value) { stageSel.dataset.o = oSel.value; stageSel.replaceChildren(...m.stages.filter(s => !o || s.product_group === o.product_group).map(s => h('option', { value: s.id }, `${s.seq}. ${s.name}${s.is_final ? ' (cuối – tính thành phẩm)' : ''}`))); }
    const st = m.stages.find(s => String(s.id) === stageSel.value);
    lotSel.replaceChildren(h('option', { value: '' }, '— Không dùng lô —'), ...wip.items.filter(l => String(l.order_id) === oSel.value && st && l.stage_seq < st.seq && (!l.next_stage_id || l.next_stage_id === st.id))
      .map(l => h('option', { value: l.id }, `${l.code} · ${l.stage_name} · còn ${nf(l.qty)}`)));
    if (mbox) mbox.load(oSel.value, stageSel.value).then(d => { if (d && d.assigned_qty != null && !asg.value) asg.value = d.assigned_qty; });
  };
  const oSel = select('order_id', orderOpts(orders), PREFILL.order_id, { onchange: fill }); stageSel.addEventListener('change', fill); fill();
  const f = h('form', { class: 'form-grid' }, field('Lệnh', oSel), field('Công đoạn', stageSel), field('Ngày', h('input', { name: 'work_date', type: 'date', value: new Date().toISOString().slice(0, 10) })),
    field('Ca', select('shift', [['Ca 1', 'Ca 1'], ['Ca 2', 'Ca 2'], ['Ca 3', 'Ca 3']])),
    fieldH('Máy thực tế đợt này', machineSel(machines, '— Theo máy đã phân công —'), 'Đổi máy trong ca thì chọn máy thực tế của đợt sản lượng này. Làm thủ công chọn "Không sử dụng máy".'),
    field('Lô bán thành phẩm đầu vào', lotSel), field('Số đầu vào lấy từ lô', h('input', { name: 'qty_input', type: 'number', min: 0 })),
    field('Số được giao', asg), field('Hoặc nhập: số hộp đủ', h('input', { name: 'boxes_done', type: 'number', min: 0, step: 1 })), field('+ số bộ lẻ', h('input', { name: 'loose_sets', type: 'number', min: 0 })), field('Số bộ hoàn thành', h('input', { name: 'qty_done', type: 'number', min: 0, value: focusDefect ? 0 : '' })),
    field('Số bộ chưa hoàn thiện (làm tiếp sau)', h('input', { name: 'qty_wip', type: 'number', min: 0 })), field(focusDefect ? 'Số lỗi phát hiện' : 'Lỗi không sửa được', h('input', { name: 'qty_defect', type: 'number', min: 0, required: focusDefect })),
    field('Lỗi sửa được (làm lại)', h('input', { name: 'qty_rework', type: 'number', min: 0 })),
    field(focusDefect ? 'Mô tả lỗi, nguyên nhân' : 'Ghi chú', h('input', { name: 'note', required: focusDefect })),
    mbox ? mbox.el : null, field('Giải trình chênh lệch vật tư (nếu có)', h('input', { name: 'diff_note' })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, focusDefect ? 'Gửi báo lỗi' : 'Gửi báo cáo')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = Object.fromEntries([...new FormData(f)].filter(([k]) => !k.startsWith('m_'))); b.materials = mbox ? mbox.collect() : [];
    if (await tx(f.querySelector('button[type=submit]'), '/api/production/reports', b, r => `Đã gửi ${r.code}, chờ QC/nghiệm thu${(r.materials || []).some(x => x.flagged) ? ' · có chênh lệch vật tư đã giải trình' : ''}`)) render(); });
  delete PREFILL.order_id;
  const accept = (r) => () => openPanel('QC / nghiệm thu ' + r.code, (body, close) => {
    const g = h('form', { class: 'form-grid' }, field('Số đạt QC', h('input', { name: 'qc_pass', type: 'number', min: 0, max: r.quantity, value: r.quantity })), field('Số lỗi QC', h('input', { name: 'qc_defect', type: 'number', min: 0, value: 0 })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Nghiệm thu')));
    g.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(g.querySelector('button[type=submit]'), `/api/reports/${r.id}/accept`, Object.fromEntries(new FormData(g)), x => x.lots && x.lots.length ? `Đã nghiệm thu; tạo lô bán thành phẩm ${x.lots.join(', ')}` : 'Đã nghiệm thu')) { close(); render(); } });
    put(body, h('p', { class: 'muted small' }, `${r.order_code} · ${r.stage_name}${r.is_final ? ' (công đoạn cuối → thành phẩm)' : ' (công đoạn trung gian → lô bán thành phẩm)'} · thực hiện ${nf(r.quantity)} ${r.unit}`), g);
  });
  const ret = (r) => async (e) => { const why = prompt('Lý do trả lại:'); if (!why) return; if (await tx(e.currentTarget, `/api/reports/${r.id}/return`, { reason: why }, 'Đã trả lại báo cáo')) render(); };
  put(root,
    canDo('create') ? (orders.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, focusDefect ? 'Báo lỗi QC' : 'Nhập kết quả ca / công đoạn'), h('span', { class: 'muted small' }, 'Báo cáo theo số bộ thực tế; chỉ công đoạn cuối được tính thành phẩm; người báo cáo không tự nghiệm thu')), f)
      : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Bạn chưa có lệnh đang sản xuất được phân công.'))) : null,
    h('section', { class: 'card filters' }, scopeFilters('bao-cao', m, rpf, { workers: workers.length ? workers : null, stages: true })),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Báo cáo sản lượng'), h('span', { class: 'muted small' }, list.length + ' báo cáo')),
      list.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Số', 'Lệnh', 'Công đoạn / nhóm', 'Ngày / ca', 'Người báo cáo', 'Đầu vào', 'Thực hiện', 'BTP', 'Lỗi', 'Làm lại', 'Đạt QC', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, list.map(r => h('tr', {}, h('td', { 'data-label': 'Số' }, r.code), h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(r.order_id); } }, r.order_code)),
          h('td', { 'data-label': 'Công đoạn' }, h('div', {}, r.stage_name + (r.is_final ? ' (cuối)' : ''), r.team_name ? h('div', { class: 'muted small' }, r.team_name) : null)), h('td', { 'data-label': 'Ngày' }, `${dmy(r.work_date)} ${r.shift || ''}`), h('td', { 'data-label': 'Báo cáo' }, r.reported_by_name),
          h('td', { class: 'num', 'data-label': 'Đầu vào' }, r.input_lot_code ? `${nf(r.qty_input)} (${r.input_lot_code})` : '—'),
          h('td', { class: 'num', 'data-label': 'Thực hiện' }, nf(r.quantity)), h('td', { class: 'num', 'data-label': 'BTP' }, nf(r.qty_wip)), h('td', { class: 'num', 'data-label': 'Lỗi' }, nf(r.qty_defect)), h('td', { class: 'num', 'data-label': 'Làm lại' }, nf(r.qty_rework)),
          h('td', { class: 'num', 'data-label': 'Đạt QC' }, r.qc_pass == null ? '—' : nf(r.qc_pass)),
          h('td', { 'data-label': 'Trạng thái' }, r.can_accept ? h('div', { class: 'actions' }, (r.use_bm03 ? h('button', { class: 'btn primary', type: 'button', onclick: () => bm03Panel({ report_id: r.id }) }, 'Lập BM-03') : h('button', { class: 'btn primary', type: 'button', onclick: accept(r) }, 'QC / nghiệm thu')), r.status === 'dang_kiem' ? null : h('button', { class: 'btn', type: 'button', onclick: ret(r) }, 'Trả lại'))
            : r.can_mgr_receive ? h('div', { class: 'actions' }, h('span', { class: 'muted small' }, REP_STATUS[r.status]), h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { const q = prompt(`Đếm thực nhận từ ${r.reported_by_name} (BM-09). Nhân viên bàn giao ${nf(r.quantity)}. Khác số này thì bấm "Trả lại".`, r.quantity); if (q == null) return; if (await tx(e.currentTarget, `/api/production/reports/${r.id}/receive`, { received_qty: Number(q) }, 'Đã nhận bàn giao — chuyển QC kiểm tra')) render(); } }, 'Quản lý nhận bàn giao'), h('button', { class: 'btn', type: 'button', onclick: ret(r) }, 'Trả lại'))
            : REP_STATUS[r.status] || r.status)))))) : h('p', { class: 'empty' }, 'Chưa có báo cáo.')));
}

// ---------- 07. Quản lý bán thành phẩm ----------
const wf = { workshop: '', team: '', stage: '', qc: '', q: '', old: '', page: 1, pageSize: 20 };
async function pageWip(root) {
  const m = await meta(); loadF('btp', wf);
  const d = await api('/api/production/wip?' + qs(wf));
  const k = d.kpi, re = () => render();
  const setF = (key) => (e) => { wf[key] = e.target.value; wf.page = 1; prefs.filters2 = prefs.filters2 || {}; prefs.filters2.btp = { ...wf }; savePrefs(); re(); };
  const kpis = [['Lô đang tồn', k.lots, ''], ['Số lượng tồn', k.qty, ''], ['Đạt, chờ công đoạn sau', k.dat, ''], ['Đang bàn giao', k.transit_qty, '', `${k.transit} phiếu`], ['Tạm giữ', k.tam_giu, 'warn'], ['Làm lại', k.lam_lai, 'warn'], ['Lỗi chờ xử lý', k.loi, 'bad'],
    [`Tồn quá ${d.maxDays} ngày`, k.old, k.old ? 'bad' : '', 'số lô'], ['Chênh lệch bàn giao', k.diff, k.diff ? 'bad' : '', 'chưa xử lý']].concat(k.value != null ? [['Giá trị (theo BOM)', fmtMoney(k.value), '']] : []);
  const search = h('input', { type: 'search', placeholder: 'Mã lô, mã lệnh, sản phẩm…', value: wf.q }); search.addEventListener('change', setF('q'));
  const lotAct = (l, action, label) => () => openPanel(`${label} · ${l.code}`, (body, close) => {
    const g = h('form', { class: 'form-grid' }, field(`Số lượng (tối đa ${nf(l.qty)})`, h('input', { name: 'qty', type: 'number', min: 0, step: 'any', max: l.qty, value: l.qty })),
      field('Lý do (bắt buộc)', h('input', { name: 'reason', required: true })), field('Vị trí', h('input', { name: 'location', value: l.location || '' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, label)));
    g.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(g.querySelector('button[type=submit]'), `/api/production/wip/lots/${l.id}/action`, { action, ...Object.fromEntries(new FormData(g)) }, r => `${label}: lô ${r.lot}`)) { close(); re(); } });
    put(body, h('p', { class: 'muted small' }, 'Xử lý một phần sẽ tách thành lô con; lô gốc giữ phần còn lại. Mọi thao tác ghi lý do và nhật ký.'), g);
  });
  const handover = (l) => () => openPanel('Bàn giao công đoạn · ' + l.code, async (body, close) => {
    const workers = await api('/api/production/workers');
    const next = m.stages.filter(s => s.product_group === l.product_group && s.seq > l.stage_seq);
    // Bàn giao giữa các công đoạn trong cùng nhóm; chọn tổ nhận nếu nhóm có tổ
    const subs = subTeamsOf(m, l.team_id);
    const teamSel = select('to_team_id', [['', '— Trong nhóm ' + (l.team_name || '') + ' —']].concat(subs.map(t => [t.id, t.name])));
    const recvSel = h('select', { name: 'receiver_id', required: true });
    const fillRecv = () => { const t = Number(teamSel.value) || l.team_id; recvSel.replaceChildren(...workers.filter(u => u.id !== state.me.user.id && (!t || u.teams.includes(t))).map(u => h('option', { value: u.id }, u.full_name))); };
    teamSel.addEventListener('change', fillRecv); fillRecv();
    const g = h('form', { class: 'form-grid' }, field('Công đoạn nhận', select('to_stage_id', next.map(s => [s.id, `${s.seq}. ${s.name}`]), l.next_stage_id || '')), subs.length ? field('Tổ nhận', teamSel) : null, field('Người nhận (ký nhận)', recvSel),
      field(`Số lượng giao (tối đa ${nf(l.qty)})`, h('input', { name: 'qty', type: 'number', min: 0, step: 'any', max: l.qty, value: l.qty, required: true })), field('Vị trí giao', h('input', { name: 'location' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu bàn giao')));
    g.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(g.querySelector('button[type=submit]'), '/api/production/wip/transfers', { lot_id: l.id, ...Object.fromEntries(new FormData(g)) }, r => `Đã lập ${r.code}, chờ người nhận ký`)) { close(); re(); } });
    put(body, h('p', { class: 'muted small' }, `${l.order_code} · ${l.sku_name} · đã xong: ${l.stage_name}. Hàng chuyển sang "đang bàn giao" cho tới khi người nhận ký; người giao không ký thay.`), g);
  });
  const receive = (t) => () => openPanel('Ký nhận bàn giao · ' + t.code, (body, close) => {
    const g = h('form', { class: 'form-grid' }, field('Cách nhận', select('mode', [['du', `Nhận đủ ${nf(t.sent_qty)}`], ['thieu', 'Nhận thiếu'], ['tu_choi', 'Từ chối (trả về người giao)']])),
      field('Số thực nhận (khi thiếu)', h('input', { name: 'received_qty', type: 'number', min: 0, step: 'any' })), field('Lý do (bắt buộc khi thiếu/từ chối)', h('input', { name: 'reason' })), field('Vị trí nhận', h('input', { name: 'location', value: t.location || '' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Xác nhận')));
    g.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(g.querySelector('button[type=submit]'), `/api/production/wip/transfers/${t.id}/receive`, Object.fromEntries(new FormData(g)), r => r.lot ? `Đã nhận, lô mới ${r.lot}` : 'Đã xử lý')) { close(); re(); } });
    put(body, h('p', { class: 'muted small' }, `${t.order_code} · ${t.lot_code}: ${t.from_stage} → ${t.to_stage} · người giao ${t.sender_name}`), g);
  });
  const resolve = (t) => () => openPanel('Xử lý chênh lệch · ' + t.code, (body, close) => {
    const g = h('form', { class: 'form-grid' }, field('Kết quả', select('resolution', [['tim_thay', 'Tìm thấy – cộng lại vào lô nhận'], ['hao_hut', 'Hao hụt – ghi giảm']])), field('Biên bản / lý do (bắt buộc)', h('input', { name: 'note', required: true })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Xác nhận xử lý')));
    g.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(g.querySelector('button[type=submit]'), `/api/production/wip/transfers/${t.id}/resolve`, Object.fromEntries(new FormData(g)), 'Đã xử lý chênh lệch')) { close(); re(); } });
    put(body, h('p', { class: 'muted small' }, `Chênh lệch ${nf(t.diff_qty)} (giao ${nf(t.sent_qty)}, nhận ${nf(t.received_qty)}): ${t.reason || ''}. Hao hụt không tự trừ lương khi chưa xác minh.`), g);
  });
  const mayHandover = (l) => l.qc_status === 'dat' && (l.holder_id === state.me.user.id || canDo('submit') || (m.myTeams || []).includes(l.team_id));
  // Thao tác gọn: nút chính + danh sách xử lý theo quyền (không làm dòng bảng cao lên)
  const acts = (l) => {
    const more = [
      l.qc_status === 'dat' && (canDo('accept') || canDo('submit')) ? ['tam_giu', 'Tạm giữ'] : null,
      ['dat', 'tam_giu', 'loi'].includes(l.qc_status) && (canDo('accept') || canDo('submit')) ? ['lam_lai', 'Làm lại'] : null,
      ['dat', 'tam_giu', 'lam_lai'].includes(l.qc_status) && canDo('accept') ? ['loi', 'Chuyển lỗi'] : null,
      ['tam_giu', 'lam_lai'].includes(l.qc_status) && canDo('accept') ? ['giai_phong', 'Giải phóng (đạt)'] : null,
      l.qc_status === 'loi' && canDo('approve') ? ['huy', 'Hủy hàng lỗi'] : null].filter(Boolean);
    const sel = more.length ? h('select', { 'aria-label': 'Xử lý lô ' + l.code, style: 'width:auto', onchange: (e) => { const v = e.target.value; e.target.value = ''; const x = more.find(y => y[0] === v); if (x) (x[0] === '__carry' ? carryPanel(l, re) : lotAct(l, x[0], x[1]))(); } },
      h('option', { value: '' }, 'Xử lý…'), more.map(([v, t]) => h('option', { value: v }, t))) : null;
    if (l.phase === 'cho_dong_hop') return h('div', { class: 'actions', style: 'flex-wrap:nowrap' }, canDo('create') ? h('button', { class: 'btn primary', type: 'button', onclick: () => packingPanel(l.order_id, re) }, 'Đóng hộp') : null,
      h('button', { class: 'btn', type: 'button', onclick: () => lotPanel(l.id) }, 'Truy vết'));
    if (l.holder_id === state.me.user.id || canDo('accept')) more.unshift(['__carry', 'Làm tiếp ca / ngày sau']);
    return h('div', { class: 'actions', style: 'flex-wrap:nowrap' },
      mayHandover(l) ? h('button', { class: 'btn primary', type: 'button', onclick: handover(l) }, 'Bàn giao') : h('button', { class: 'btn', type: 'button', onclick: () => lotPanel(l.id) }, 'Truy vết'), sel);
  };
  const TR_ST = { cho_nhan: 'Chờ ký nhận', da_nhan: 'Đã nhận đủ', nhan_thieu: 'Nhận thiếu', tu_choi: 'Bị từ chối' };
  const mine = d.transfers.filter(t => t.can_receive);
  const phases = await wipPhasesCards().catch(() => []);
  put(root, ...phases,
    mine.length ? h('section', { class: 'card', style: 'border-color:var(--blue)' }, h('div', { class: 'card-head' }, h('h2', {}, `Chờ bạn ký nhận (${mine.length})`)),
      h('div', { style: 'display:flex;flex-direction:column;gap:8px;padding:10px 14px' }, mine.map(t => h('div', { class: 'toolbar' }, h('div', { class: 'left' }, h('strong', {}, `${t.code} · ${nf(t.sent_qty)}`),
        h('span', { class: 'muted small' }, `${t.order_code} · ${t.from_stage} → ${t.to_stage} · từ ${t.sender_name}`)), h('button', { class: 'btn primary', type: 'button', onclick: receive(t) }, 'Ký nhận'))))) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Bán thành phẩm · ' + state.me.scope), h('span', { class: 'muted small' }, 'Hàng chưa hoàn tất quy trình; không tính vào thành phẩm hay tồn kho bán. Mỗi đơn vị chỉ nằm ở một nơi.')),
      h('div', { class: 'kpis' }, kpis.map(([l, v, c, note]) => h('div', { class: 'kpi ' + c }, h('span', { class: 'muted small' }, l), h('b', {}, typeof v === 'number' ? nf(v) : v), note ? h('small', {}, note) : null)))),
    d.transfers.length ? section('Bàn giao giữa các công đoạn', ['Phiếu', 'Lệnh / lô', 'Từ → đến', 'Người giao → nhận', 'Giao', 'Nhận', 'Chênh lệch', 'Trạng thái', ''], d.transfers.map(t => [t.code, `${t.order_code} · ${t.lot_code}`,
      `${t.from_stage}${t.from_team ? ' (' + t.from_team + ')' : ''} → ${t.to_stage}${t.to_team ? ' (' + t.to_team + ')' : ''}`, `${t.sender_name} → ${t.receiver_name}`, nf(t.sent_qty), t.received_qty == null ? '—' : nf(t.received_qty),
      t.diff_qty ? h('span', { class: t.diff_status === 'cho_xu_ly' ? 'risk qua_han' : 'muted' }, `${nf(t.diff_qty)} · ${t.diff_status === 'cho_xu_ly' ? 'chờ xử lý' : t.diff_status === 'tim_thay' ? 'đã tìm thấy' : 'hao hụt'}`) : '—',
      TR_ST[t.status] + (t.status === 'cho_nhan' ? ` · ${Math.floor((Date.now() - Date.parse(t.created_at)) / 36e5)} giờ` : ''),
      h('div', { class: 'actions' }, t.can_receive ? h('button', { class: 'btn primary', type: 'button', onclick: receive(t) }, 'Ký nhận') : null, t.can_resolve ? h('button', { class: 'btn', type: 'button', onclick: resolve(t) }, 'Xử lý chênh lệch') : null)])) : null,
    h('section', { class: 'card filters' }, h('label', { class: 'grow' }, 'Tìm kiếm', search), scopeFilters('btp', m, wf, { stages: true }),
      field('Tình trạng', select('qc', [['', 'Tất cả']].concat(Object.entries(m.wipQc)), wf.qc, { onchange: setF('qc') })),
      field('Thời gian tồn', select('old', [['', 'Tất cả'], ['1', `Quá ${d.maxDays} ngày`]], wf.old, { onchange: setF('old') })),
      h('button', { class: 'btn', type: 'button', onclick: () => { Object.assign(wf, { workshop: '', team: '', stage: '', qc: '', q: '', old: '', page: 1 }); prefs.filters2 = prefs.filters2 || {}; prefs.filters2.btp = { ...wf }; savePrefs(); re(); } }, 'Xóa lọc')),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Lô bán thành phẩm'), h('span', { class: 'muted small' }, d.total + ' lô')),
      d.items.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã lô', 'Lệnh / sản phẩm', 'Đã xong → tiếp theo', 'Nhóm sản xuất', 'Người giữ / vị trí', 'Số lượng', 'Tình trạng QC', 'Tồn (ngày)'].concat(k.value != null ? ['Giá trị'] : []).concat(['Thao tác']).map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, d.items.map(l => h('tr', {}, h('td', { 'data-label': 'Mã lô' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); lotPanel(l.id); } }, h('strong', {}, l.code))),
          h('td', { class: 'wrap', 'data-label': 'Lệnh' }, h('div', {}, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(l.order_id); } }, l.order_code), h('div', { class: 'muted small' }, `${l.sku_name}${l.customer_name ? ' · OEM ' + l.customer_name : ''}`))),
          h('td', { 'data-label': 'Công đoạn' }, l.phase === 'cho_dong_hop' ? `${l.stage_name} → Đóng hộp` : `${l.stage_name} → ${l.next_stage_name || 'QC cuối'}`), h('td', { 'data-label': 'Nhóm sản xuất' }, wsTeam(l)),
          h('td', { 'data-label': 'Người giữ' }, h('div', {}, l.holder_name || '—', l.location ? h('div', { class: 'muted small' }, l.location) : null)), h('td', { class: 'num', 'data-label': 'Số lượng' }, `${nf(l.qty)} ${l.unit}`),
          h('td', { 'data-label': 'Tình trạng' }, l.phase === 'cho_dong_hop' ? h('span', { class: 'pill ok' }, 'Đạt QC · chờ đóng hộp') : h('div', {}, qcPill(l.qc_status), l.carry_date ? h('div', { class: 'muted small' }, `Làm tiếp ${dmy(l.carry_date)} ${l.carry_shift || ''}`) : null)), h('td', { class: 'num', 'data-label': 'Tồn' }, l.age_days > d.maxDays ? h('span', { class: 'risk qua_han' }, nf(l.age_days)) : nf(l.age_days)),
          k.value != null ? h('td', { class: 'num', 'data-label': 'Giá trị' }, fmtMoney(l.value)) : null, h('td', { 'data-label': 'Thao tác' }, acts(l))))))) : h('p', { class: 'empty' }, 'Không có bán thành phẩm trong phạm vi và bộ lọc hiện tại.'),
      h('div', { class: 'pager' }, h('span', {}, ''), h('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' },
        h('label', { style: 'flex-direction:row;align-items:center;gap:6px' }, 'Số dòng/trang', select('ps', [[10, '10'], [20, '20'], [50, '50'], [100, '100']], wf.pageSize, { onchange: setF('pageSize') })),
        h('span', {}, d.total ? `${(d.page - 1) * d.pageSize + 1}–${Math.min(d.total, d.page * d.pageSize)} của ${d.total}` : '0 kết quả'),
        Array.from({ length: d.pages }, (_, i) => h('button', { class: 'btn' + (i + 1 === d.page ? ' on' : ''), type: 'button', onclick: () => { wf.page = i + 1; re(); } }, i + 1))))));
}
const EV_TXT = { tao_lo: 'Tạo lô', ban_giao: 'Bàn giao đi', tra_ve: 'Bị từ chối, trả về', tieu_hao: 'Dùng cho công đoạn sau', hoan_lai: 'Hoàn lại (báo cáo bị trả)', tim_thay: 'Tìm thấy chênh lệch', hao_hut: 'Hao hụt',
  tach_lo: 'Tách lô', tam_giu: 'Tạm giữ', lam_lai: 'Làm lại', loi: 'Chuyển lỗi', giai_phong: 'Giải phóng', huy: 'Hủy hàng lỗi' };
function lotPanel(id) {
  openPanel('Truy vết bán thành phẩm', async (body) => {
    const d = await api('/api/production/wip/lots/' + id), l = d.lot;
    put(body,
      h('div', { class: 'toolbar' }, h('div', { class: 'left' }, h('strong', { style: 'font-size:18px' }, l.code), h('span', { class: 'muted small' }, `${l.order_code} · ${l.sku_name}`)), qcPill(l.qc_status)),
      h('div', { class: 'dl' }, [['Đã xong', l.stage_name], ['Tiếp theo', l.next_stage_name || 'QC cuối'], ['Nhóm sản xuất', l.team_name || '—'], ['Người giữ', l.holder_name || '—'], ['Vị trí', l.location || '—'],
        ['Số lượng', `${nf(l.qty)} ${l.unit}`], ['Tồn', `${l.age_days} ngày`], ['Chủ hàng', l.customer_name ? 'OEM · ' + l.customer_name : 'Công ty']].concat(l.value != null ? [['Giá trị (theo BOM)', fmtMoney(l.value)]] : []).map(([a, b]) => h('div', {}, h('span', {}, a), b))),
      h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Nguồn gốc')), h('ul', { class: 'trace', style: 'padding:10px 14px' },
        d.report ? h('li', {}, `Báo cáo sản lượng ${d.report.code} (${dmy(d.report.work_date)}): thực hiện ${nf(d.report.quantity)}, đạt ${nf(d.report.qc_pass)}, lỗi ${nf(d.report.qc_defect)}`) : null,
        d.chain.map(c => h('li', {}, `${c.via === 'tach_lo' ? 'Tách từ' : 'Nhận qua ' + c.via + ' từ'} lô ${c.code} · ${c.stage_name}`)), !d.report && !d.chain.length ? h('li', {}, 'Lô gốc') : null)),
      section('Bàn giao', ['Phiếu', 'Đến công đoạn', 'Giao → nhận', 'Giao', 'Nhận', 'Chênh lệch', 'Lý do'], d.transfers.map(t => [t.code, t.to_stage, `${t.sender_name} → ${t.receiver_name}`, nf(t.sent_qty), t.received_qty == null ? '—' : nf(t.received_qty), t.diff_qty ? nf(t.diff_qty) : '—', t.reason || t.resolve_note || ''])),
      section('Nhật ký lô', ['Thời gian', 'Sự kiện', 'Số lượng', 'Chứng từ', 'Người', 'Lý do'], d.events.map(e => [new Date(e.at).toLocaleString('vi-VN'), EV_TXT[e.action] || e.action, nf(e.qty), e.ref || '', e.user_name || '', e.reason || ''])));
  });
}

// ---------- 08. Yêu cầu nhập thành phẩm ----------
async function pageFgReceipts(root) {
  const [list, orders, flow] = await Promise.all([api('/api/production/fg-receipts'), canDo('submit') ? ordersFor(['dang_san_xuat', 'cho_qc', 'cho_nhap_kho']) : [], api('/api/production/fg-flow')]);
  const ready = orders.filter(o => o.can_request_import > 0);
  // Hàng đóng hộp (V2.7): đề nghị theo phiếu đóng hộp — không nhập số lẻ bằng tay
  const qtyIn = h('input', { name: 'qty', type: 'number', min: 1 }), hint = h('span', { class: 'muted small', style: 'grid-column:1/-1' });
  const oSelF = select('order_id', ready.map(o => [o.id, `${o.code} · ${o.sku_name} · ${o.pack_size ? 'đã đóng hộp chờ nhập ' + nf(o.can_request_import) + ' ' + o.unit + ' (' + nf(Math.ceil(o.can_request_import / o.pack_size)) + ' hộp)' : 'còn đề nghị được ' + nf(o.can_request_import) + ' ' + o.unit}`]), null, { onchange: () => updF() });
  const updF = () => { const o = ready.find(x => String(x.id) === oSelF.value); const packed = o && o.pack_size; qtyIn.disabled = !!packed; qtyIn.required = !packed; qtyIn.value = packed ? o.can_request_import : qtyIn.value;
    hint.textContent = packed ? 'Sản phẩm đóng hộp: đề nghị nhập toàn bộ các phiếu đóng hộp đang chờ; kho xác nhận theo số hộp thực nhận. Bộ đạt QC chưa đóng hộp không được nhập.' : ''; };
  const f = h('form', { class: 'form-grid' }, field('Lệnh (chỉ lệnh có hàng đạt QC chưa nhập)', oSelF),
    field('Số lượng đề nghị nhập', qtyIn), hint,
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Đề nghị nhập kho')));
  updF();
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/fg-receipts', Object.fromEntries(new FormData(f)), r => `Đã lập ${r.code}, chờ kho xác nhận`)) render(); });
  const confirmFg = (x) => () => openPanel('Kho kiểm đếm · ' + x.code, (body, close) => {
    const g = h('form', { class: 'form-grid' }, field('Kết quả kiểm đếm', select('mode', [['du', `Nhận đủ phần còn lại (${nf(x.remaining)})`], ['mot_phan', 'Nhận một phần – phần còn lại vẫn chờ'], ['thieu', 'Nhận thiếu – đóng phiếu'], ['tu_choi', 'Từ chối']])),
      x.packs_requested != null ? field(`Số hộp nhận lần này (đề nghị ${nf(x.packs_requested)} hộp, đã nhận ${nf(x.packs_received || 0)})`, h('input', { name: 'received_packs', type: 'number', min: 0, step: 1, max: x.packs_requested - (x.packs_received || 0) }))
        : field('Số nhận lần này', h('input', { name: 'received_qty', type: 'number', min: 0, max: x.remaining })), field('Lý do (bắt buộc khi thiếu / từ chối)', h('input', { name: 'reason' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Xác nhận nhập kho')));
    g.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(g.querySelector('button[type=submit]'), `/api/production/fg-receipts/${x.id}/confirm`, Object.fromEntries(new FormData(g)), r => `${FG_STATUS[r.status]} · lũy kế ${nf(r.received_qty)}`)) { close(); render(); } });
    put(body, h('p', { class: 'muted small' }, `${x.order_code} · ${x.sku_name}: đề nghị ${nf(x.requested_qty)} ${x.unit}, đã nhận ${nf(x.received_qty || 0)}. Chỉ số kho xác nhận mới cập nhật tồn kho thành phẩm.`), g,
      x.confirms.length ? section('Các lần xác nhận', ['Thời gian', 'Cách', 'Số lượng', 'Người xác nhận', 'Lý do'], x.confirms.map(c => [new Date(c.at).toLocaleString('vi-VN'), c.mode, nf(c.qty), c.by_name, c.reason || ''])) : null);
  });
  const t = flow.totals;
  put(root,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Luồng thành phẩm'), h('span', { class: 'muted small' }, 'Cùng chứng từ nguồn với Báo cáo sản lượng, QC và Kho thành phẩm (nhóm 04)')),
      h('div', { class: 'kpis flow' }, [['Đã sản xuất', t.produced, 'công đoạn cuối'], ['Chờ QC', t.waiting_qc, ''], ['Đạt QC', t.qc_pass, ''], ['Lỗi', t.defect, ''], ['Đã đề nghị', t.requested, ''], ['Chờ nhập', t.pending_import, 'kho chưa xác nhận'], ['Đã nhập', t.imported, ''], ['Còn thiếu đạt QC', t.missing_qc, ''], ['Còn chờ nhập kho', t.waiting_import, 'đạt QC − đã nhập']]
        .map(([l, v, n]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v)), n ? h('small', {}, n) : null)))),
    canDo('submit') ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Đề nghị nhập thành phẩm'), h('span', { class: 'muted small' }, 'Chỉ hàng đạt QC; kho kiểm đếm và xác nhận đủ / một phần / thiếu / từ chối; hàng OEM giữ riêng theo hợp đồng')),
      ready.length ? f : h('p', { class: 'empty' }, 'Không có lệnh nào còn hàng đạt QC chưa đề nghị nhập.')) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phiếu nhập thành phẩm'), h('span', { class: 'muted small' }, list.length + ' phiếu')),
      list.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Số', 'Lệnh', 'Sản phẩm', 'Nhóm', 'Chủ hàng', 'Kho', 'Đề nghị', 'Đã nhận', 'Còn chờ', 'Người đề nghị', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, list.map(x => h('tr', {}, h('td', { 'data-label': 'Số' }, x.code), h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(x.order_id); } }, x.order_code)),
          h('td', { 'data-label': 'Sản phẩm' }, x.sku_name), h('td', { 'data-label': 'Nhóm' }, x.team_name || '—'), h('td', { 'data-label': 'Chủ hàng' }, x.order_type === 'oem' ? `OEM · ${x.customer_name}` : 'Công ty'), h('td', { 'data-label': 'Kho' }, x.warehouse_code),
          h('td', { class: 'num', 'data-label': 'Đề nghị' }, `${nf(x.requested_qty)} ${x.unit}${x.packs_requested != null ? ' · ' + nf(x.packs_requested) + ' hộp' : ''}`), h('td', { class: 'num', 'data-label': 'Đã nhận' }, x.received_qty == null ? '—' : nf(x.received_qty)),
          h('td', { class: 'num', 'data-label': 'Còn chờ' }, ['cho_kho_xac_nhan', 'nhap_mot_phan'].includes(x.status) ? nf(x.remaining) : '—'), h('td', { 'data-label': 'Người đề nghị' }, x.requested_by_name),
          h('td', { 'data-label': 'Trạng thái' }, x.can_confirm ? h('div', { class: 'actions' }, FG_STATUS[x.status], h('button', { class: 'btn primary', type: 'button', onclick: confirmFg(x) }, 'Kho xác nhận')) : FG_STATUS[x.status] || x.status)))))) : h('p', { class: 'empty' }, 'Chưa có phiếu.')));
}

// ---------- 09. Tiến độ sản xuất: theo nhóm và theo lệnh, dự báo thiếu hàng ----------
const pgf = { workshop: '', team: '', by: 'team' };
async function pageProgress(root) {
  const m = await meta(); loadF('tien-do', pgf);
  const d = await api('/api/production/progress?' + qs({ workshop: pgf.workshop, team: pgf.team, by: 'team' }));
  const orders = d.orders || d.items;
  const setBy = (v) => () => { pgf.by = v; prefs.filters2 = prefs.filters2 || {}; prefs.filters2['tien-do'] = { ...pgf }; savePrefs(); render(); };
  const late = orders.filter(o => o.risk === 'qua_han').length, risk = orders.filter(o => o.risk === 'nguy_co').length;
  const teamTable = h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Nhóm sản xuất', 'Số lệnh', 'Kế hoạch', 'Đạt QC', 'Đã nhập', 'Còn thiếu đạt QC', 'Chờ nhập kho', 'Bán thành phẩm', 'Dự báo thiếu', 'Quá hạn / nguy cơ', 'Tiến độ'].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, d.items.map(t => h('tr', {}, h('td', { 'data-label': 'Nhóm sản xuất' }, h('strong', {}, t.team_name)), h('td', { class: 'num', 'data-label': 'Số lệnh' }, t.orders), h('td', { class: 'num', 'data-label': 'Kế hoạch' }, nf(t.plan)),
      h('td', { class: 'num', 'data-label': 'Đạt QC' }, nf(t.qc_pass)), h('td', { class: 'num', 'data-label': 'Đã nhập' }, nf(t.imported)), h('td', { class: 'num', 'data-label': 'Còn thiếu' }, nf(t.missing_qc)), h('td', { class: 'num', 'data-label': 'Chờ nhập' }, nf(t.waiting_import)),
      h('td', { class: 'num', 'data-label': 'BTP' }, nf(t.wip)), h('td', { class: 'num', 'data-label': 'Dự báo thiếu' }, t.shortage ? h('span', { class: 'risk nguy_co' }, nf(t.shortage)) : '0'),
      h('td', { 'data-label': 'Quá hạn / nguy cơ' }, `${t.late} / ${t.at_risk}`), h('td', { 'data-label': 'Tiến độ' }, progressBar({ progress: t.progress, qc_pass: t.qc_pass, plan_qty: t.plan })))))));
  const orderTable = h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Lệnh', 'Sản phẩm', 'Nhóm sản xuất', 'Kế hoạch', 'Đạt QC', 'Đã nhập', 'Còn thiếu', 'Chờ nhập', 'Hạn', 'Dự báo đến hạn', 'Lý do có thể thiếu', 'Tiến độ'].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, orders.map(o => h('tr', {}, h('td', { 'data-label': 'Lệnh' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(o.id); } }, h('strong', {}, o.code))), h('td', { class: 'wrap', 'data-label': 'Sản phẩm' }, o.sku_name),
      h('td', { 'data-label': 'Nhóm sản xuất' }, wsTeam(o)), h('td', { class: 'num', 'data-label': 'Kế hoạch' }, nf(o.plan)), h('td', { class: 'num', 'data-label': 'Đạt QC' }, nf(o.qc_pass)),
      h('td', { class: 'num', 'data-label': 'Đã nhập' }, nf(o.imported)), h('td', { class: 'num', 'data-label': 'Còn thiếu' }, nf(o.missing_qc)), h('td', { class: 'num', 'data-label': 'Chờ nhập' }, nf(o.waiting_import)),
      h('td', { 'data-label': 'Hạn' }, dueCell2(o)), h('td', { class: 'num', 'data-label': 'Dự báo' }, o.forecast == null ? '—' : h('div', {}, nf(o.forecast), o.shortage ? h('div', { class: 'risk nguy_co' }, 'thiếu ' + nf(o.shortage)) : null)),
      h('td', { 'data-label': 'Lý do' }, o.reasons.length ? h('div', { class: 'reasons' }, o.reasons.map(r => h('span', {}, r))) : '—'),
      h('td', { 'data-label': 'Tiến độ' }, progressBar({ progress: o.progress, qc_pass: o.qc_pass, plan_qty: o.plan })))))));
  put(root,
    h('section', { class: 'card' }, h('div', { class: 'kpis' }, [['Lệnh đang theo dõi', orders.length, ''], ['Quá hạn', late, 'bad'], ['Nguy cơ chậm', risk, 'warn'], ['Còn thiếu đạt QC', orders.reduce((a, o) => a + o.missing_qc, 0), ''], ['Dự báo thiếu đến hạn', orders.reduce((a, o) => a + (o.shortage || 0), 0), 'warn']]
      .map(([l, v, c]) => h('div', { class: 'kpi ' + c }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v)))))),
    h('section', { class: 'card filters' }, scopeFilters('tien-do', m, pgf),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Xem theo' }, h('button', { type: 'button', class: pgf.by === 'team' ? 'on' : '', onclick: setBy('team') }, 'Theo nhóm'), h('button', { type: 'button', class: pgf.by === 'order' ? 'on' : '', onclick: setBy('order') }, 'Theo lệnh'))),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, pgf.by === 'team' ? 'Tiến độ từng nhóm' : 'Tiến độ từng lệnh'),
      h('span', { class: 'muted small' }, 'Dự báo = đạt QC + tốc độ đạt QC bình quân × số ngày còn lại; lý do lấy từ NVL, lịch/ca, QC, bàn giao, đóng gói. Không tự đổi hạn giao khách.')),
      pgf.by === 'team' ? teamTable : orderTable));
}

// ---------- 10. Thống kê sản xuất ----------
const sf = { from: new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), to: new Date().toISOString().slice(0, 10), period: 'all', by: 'team', team: '', workshop: '' };
async function pageStats(root) {
  const m = await meta(); loadF('thong-ke', sf);
  const d = await api('/api/production/stats?' + qs(sf));
  const ch = (k) => (e) => { sf[k] = e.target.value; prefs.filters2 = prefs.filters2 || {}; prefs.filters2['thong-ke'] = { ...sf }; savePrefs(); render(); };
  const BY = { workshop: 'Địa điểm', team: 'Nhóm sản xuất', worker: 'Nhân viên', stage: 'Công đoạn', sku: 'SKU', brand: 'Thương hiệu', oem: 'OEM / nội bộ', order: 'Lệnh' };
  const units = [...new Set(d.rows.flatMap(r => r.units))];
  const tot = d.rows.reduce((a, r) => ({ done: a.done + r.qty_done, qc: a.qc + r.qc_pass_final, def: a.def + r.defect }), { done: 0, qc: 0, def: 0 });
  const one = units.length <= 1;
  put(root,
    h('section', { class: 'card filters' }, field('Từ ngày', h('input', { type: 'date', value: sf.from, onchange: ch('from') })), field('Đến ngày', h('input', { type: 'date', value: sf.to, onchange: ch('to') })),
      field('Kỳ', select('period', [['all', 'Toàn kỳ'], ['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng']], sf.period, { onchange: ch('period') })),
      field('Theo', select('by', Object.entries(BY).filter(([k]) => !(SINGLE() && k === 'workshop')), sf.by, { onchange: ch('by') })), scopeFilters('thong-ke', m, sf)),
    h('section', { class: 'card' }, h('div', { class: 'kpis' }, (one ? [['Sản lượng thực hiện (mọi công đoạn)', nf(tot.done) + ' ' + (units[0] || '')], ['Thành phẩm đạt QC (công đoạn cuối)', nf(tot.qc) + ' ' + (units[0] || '')], ['Lỗi', nf(tot.def)]]
      : [['Đơn vị tính khác nhau', units.join(', ')], ['Tổng không cộng chung', 'Xem từng dòng']]).concat([['Hao hụt bán thành phẩm', nf(d.wip_loss)], ['Tỷ lệ lỗi', tot.done ? (Math.round(tot.def / tot.done * 1000) / 10).toLocaleString('vi-VN') + '%' : '—']])
      .map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', { style: 'font-size:20px' }, v))))),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `Thống kê theo ${BY[d.by].toLowerCase()}`), h('span', { class: 'muted small' }, 'Từ báo cáo sản lượng; chỉ công đoạn cuối là thành phẩm; bấm mã lệnh để mở chứng từ nguồn')),
      d.rows.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Kỳ', BY[d.by], 'ĐVT', 'Thực hiện', 'Đạt QC (cuối)', 'Lỗi', 'Tỷ lệ lỗi', 'Làm lại', 'Năng suất / người-ngày', 'Số báo cáo', 'Lệnh nguồn'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, d.rows.map(r => h('tr', {}, h('td', { 'data-label': 'Kỳ' }, viPeriod(r.period)), h('td', { 'data-label': BY[d.by] }, `${r.key} · ${r.label}`),
          h('td', { 'data-label': 'ĐVT' }, r.mixed_units ? h('span', { class: 'risk nguy_co', title: 'Nhóm có nhiều đơn vị tính; không cộng chung' }, r.units.join(' + ')) : r.units.join('')),
          h('td', { class: 'num', 'data-label': 'Thực hiện' }, nf(r.qty_done)), h('td', { class: 'num', 'data-label': 'Đạt QC' }, nf(r.qc_pass_final)), h('td', { class: 'num', 'data-label': 'Lỗi' }, nf(r.defect)),
          h('td', { class: 'num', 'data-label': 'Tỷ lệ lỗi' }, r.defect_rate == null ? '—' : r.defect_rate.toLocaleString('vi-VN') + '%'), h('td', { class: 'num', 'data-label': 'Làm lại' }, nf(r.rework)),
          h('td', { class: 'num', 'data-label': 'Năng suất' }, r.productivity == null ? '—' : nf(r.productivity)), h('td', { class: 'num', 'data-label': 'Báo cáo' }, r.reports),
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
    ...plans.filter(p => p.status === 'cho_duyet').map(p => ['Kế hoạch', p.code, `Kỳ ${viPeriod(p.period)} · ${p.lines.length} dòng`, () => { location.hash = '#/ke-hoach'; }]),
    ...all.items.map(o => ['Quyết toán', o.code, o.sku_name, () => orderPanel(o.id)])];
  const adj = await api('/api/production/adjustments?status=cho_duyet').catch(() => []);
  for (const a of adj.filter(x => x.can_decide)) rows.push(['Điều chỉnh ' + a.kind_label.toLowerCase(), a.code, `${a.target_code} · ${a.qty != null ? nf(a.qty) : dmy(a.new_due)} · ${a.reason}`, () => a.order_id ? orderPanel(a.order_id) : (location.hash = '#/ke-hoach')]);
  put(holder, section('Sản xuất chờ duyệt', ['Loại', 'Số', 'Nội dung', ''], rows.map(([a, b, c, go]) => [a, b, c, h('button', { class: 'btn', type: 'button', onclick: go }, 'Mở')])));
}

// ---------- 03. Sản phẩm & Nguyên vật liệu: SKU và BOM có phiên bản ----------
let skuOpen = null;
async function pageProducts(root) {
  const [d, m, mats] = await Promise.all([api('/api/products/skus'), meta(), api('/api/catalog/materials')]);
  const f = h('form', { class: 'form-grid' }, field('Mã SKU', h('input', { name: 'code', required: true })), field('Tên', h('input', { name: 'name', required: true })),
    field('Nhóm', select('product_group', Object.entries(d.groups))), field('ĐVT', h('input', { name: 'unit', required: true, placeholder: 'bộ / cây / cái' })),
    ...(() => { const bp = brandPicker(m, {}); bp.sel.required = false; bp.sel.options[0].textContent = '— Chưa gắn thương hiệu (bán thành phẩm / hàng chung) —'; return bp.boxes; })(),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Thêm SKU')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); try { await api('/api/products/skus', { method: 'POST', body: Object.fromEntries(new FormData(f)) }); toast('Đã thêm SKU'); PMETA = null; render(); } catch (err) { toast(err.message, true); } });
  const bomBox = h('div', {});
  const showBom = async (k) => {
    skuOpen = k.id;
    const boms = await api(`/api/products/skus/${k.id}/boms`);
    const lines = h('div', { class: 'lines' });
    const add = () => lines.append(h('div', { class: 'row' }, field('Vật tư', select('material_id', mats.map(x => [x.id, `${x.code} · ${x.name} (${x.unit})`]))),
      field('Tính theo', select('basis', [['bo', '1 ' + k.unit], ['hop', '1 hộp (bao bì)']])),
      field('Lượng dùng', h('input', { name: 'qty_per_unit', type: 'number', step: 'any', min: 0, required: true })), field('Hao hụt (%)', h('input', { name: 'loss_pct', type: 'number', step: 'any', min: 0, max: 50, value: 0 }))));
    add();
    const eff = h('input', { type: 'date', 'aria-label': 'Ngày hiệu lực BOM' });
    const bf = h('form', {}, lines, h('div', { style: 'display:flex;gap:8px;padding:0 14px 14px;align-items:center;flex-wrap:wrap' }, h('label', { class: 'small' }, 'Hiệu lực từ ', eff), h('button', { class: 'btn', type: 'button', onclick: add }, '+ Dòng'), h('button', { class: 'btn primary', type: 'submit' }, 'Tạo phiên bản BOM mới')));
    bf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const items = [...lines.children].map(r => { const v = Object.fromEntries([...r.querySelectorAll('input,select')].map(x => [x.name, x.value])); return { material_id: v.material_id, qty_per_unit: Number(v.qty_per_unit), loss_rate: Number(v.loss_pct || 0) / 100, basis: v.basis }; });
      if (await tx(bf.querySelector('button[type=submit]'), '/api/products/boms', { sku_id: k.id, items, effective_from: eff.value || null }, r => `Đã tạo BOM v${r.version} (chờ duyệt)`)) showBom(k);
    });
    const spec = await packSpecsCard(k).catch(() => null);
    put(bomBox, spec, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `BOM · ${k.code} ${k.name}`), h('span', { class: 'muted small' }, 'BOM đã duyệt không sửa; thay đổi = phiên bản mới. Lệnh đã phát hành giữ phiên bản cũ.')),
      boms.map(b => h('div', { style: 'padding:0 14px 12px' }, h('div', { class: 'toolbar' }, h('strong', {}, `Phiên bản ${b.version} · ${b.status === 'da_duyet' ? 'Đã duyệt' : 'Nháp – chờ duyệt'}${b.effective_from ? ' · hiệu lực từ ' + dmy(b.effective_from) : ''}`),
        h('span', { class: 'muted small' }, `Lập: ${b.created_by_name}${b.approved_by_name ? ' · Duyệt: ' + b.approved_by_name : ''}`),
        b.can_approve ? h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (await tx(e.currentTarget, `/api/products/boms/${b.id}/approve`, {}, 'Đã duyệt BOM')) { PMETA = null; showBom(k); } } }, 'Duyệt BOM') : null),
        h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Nhóm', 'Lượng', 'Tính theo', 'Hao hụt', 'ĐVT', 'Công đoạn dùng'].map(x => h('th', { scope: 'col' }, x)))),
          h('tbody', {}, b.items.map(i => h('tr', {}, h('td', {}, `${i.material_code} · ${i.material_name}`), h('td', {}, { chinh: 'Chính', phu: 'Phụ (theo chu kỳ)', bao_bi: 'Bao bì' }[i.category] || ''), h('td', { class: 'num' }, nf(i.qty_per_unit)),
            h('td', {}, i.basis === 'hop' ? '1 hộp' : '1 ' + k.unit), h('td', { class: 'num' }, (i.loss_rate * 100).toLocaleString('vi-VN') + '%'), h('td', {}, i.unit), h('td', {}, i.stage_name || '—'))))))),
      canDo('create') ? bf : null));
  };
  put(root,
    canDo('manage_catalog') ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Thêm SKU sản xuất'), h('span', { class: 'muted small' }, 'Cây thương hiệu → nhóm → dòng → mẫu → SKU đầy đủ thuộc giai đoạn 1 (nhóm 03)')), f) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'SKU sản xuất'), h('span', { class: 'muted small' }, d.skus.length + ' SKU')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã SKU', 'Tên', 'Nhóm', 'ĐVT', 'Thương hiệu', 'BOM đã duyệt', 'Tồn kho an toàn', 'Xả tồn không nhập lại', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, d.skus.map(k => h('tr', {}, h('td', { 'data-label': 'Mã' }, h('strong', {}, k.code)), h('td', { 'data-label': 'Tên' }, k.name), h('td', { 'data-label': 'Nhóm' }, d.groups[k.product_group]), h('td', { 'data-label': 'ĐVT' }, k.unit),
          h('td', { 'data-label': 'Thương hiệu' }, k.brand_name || '—'), h('td', { 'data-label': 'BOM' }, k.bom_version ? 'v' + k.bom_version : h('span', { class: 'risk nguy_co' }, 'Chưa có')),
          // Thông số cài đặt phục vụ đề xuất sản xuất (V2.6), không phải trường nhu cầu nhân viên nhập
          h('td', { class: 'num', 'data-label': 'Tồn kho an toàn' }, canDo('manage_catalog') ? h('input', { type: 'number', min: 0, value: k.safety_stock || 0, style: 'width:100px;height:30px', 'aria-label': 'Tồn kho an toàn ' + k.code,
            onchange: async (e) => { try { await api('/api/products/skus/' + k.id, { method: 'PATCH', body: { safety_stock: Number(e.target.value) } }); toast('Đã lưu tồn kho an toàn ' + k.code); } catch (err) { toast(err.message, true); } } }) : nf(k.safety_stock || 0)),
          h('td', { 'data-label': 'Xả tồn' }, canDo('manage_catalog') ? h('input', { type: 'checkbox', checked: !!k.no_restock, 'aria-label': 'Xả tồn không nhập lại ' + k.code,
            onchange: async (e) => { try { await api('/api/products/skus/' + k.id, { method: 'PATCH', body: { no_restock: e.target.checked } }); toast('Đã lưu'); } catch (err) { toast(err.message, true); } } }) : (k.no_restock ? 'Có' : '')),
          h('td', { 'data-label': '' }, h('button', { class: 'btn', type: 'button', onclick: () => showBom(k) }, 'Xem BOM')))))))),
    bomBox);
  if (skuOpen) { const k = d.skus.find(x => x.id === skuOpen); if (k) showBom(k); }
}

// ---------- 01. Tổng quan → Bảng điều hành ----------
// Khác "Cảnh báo & nhắc việc" (danh sách cảnh báo đầy đủ để xử lý): đây là màn hình nhìn nhanh tình hình sản xuất
// và những việc đang chờ chính người dùng, mỗi ô dẫn tới đúng màn hình để làm.
async function pageDashboard(root) {
  const [d, al, ds] = await Promise.all([api('/api/dashboard'), api('/api/alerts?pageSize=5&priority=0').catch(() => null), api('/api/dossier').catch(() => null)]);
  const k = d.kpi, my = d.mine;
  const kpi = (label, v, cls, href, note) => h('a', { class: 'kpi ' + (cls || ''), href: href || null, style: 'text-decoration:none;color:inherit' }, h('span', { class: 'muted small' }, label), h('b', {}, nf(v)), note ? h('small', {}, note) : null);
  const TODO = [
    ['moves_to_sign', 'Phiếu vật tư chờ tôi ký nhận', 'kho'], ['tasks_to_sign', 'Việc được giao chờ tôi nhận', 'phan-cong'], ['transfers_to_receive', 'Bán thành phẩm chờ tôi ký nhận', 'ban-thanh-pham'],
    ['reports_to_accept', 'Báo cáo sản lượng chờ QC / nghiệm thu', 'bao-cao-sl'], ['requests_to_issue', 'Yêu cầu cấp vật tư chờ kho giao', 'cap-vat-tu'], ['fg_to_confirm', 'Phiếu nhập thành phẩm chờ kho xác nhận', 'nhap-tp'],
    ['orders_to_approve', 'Lệnh sản xuất chờ duyệt', 'phe-duyet'], ['plans_to_approve', 'Kế hoạch sản xuất chờ duyệt', 'ke-hoach'], ['settlements_to_approve', 'Quyết toán vật tư chờ duyệt', 'phe-duyet'],
    ['docs_to_approve', 'Chứng từ chờ phê duyệt', 'phe-duyet'], ['adjustments_to_approve', 'Điều chỉnh số lượng / thời hạn chờ duyệt', 'phe-duyet'], ['wip_diff_to_resolve', 'Chênh lệch bàn giao bán thành phẩm chờ xử lý', 'ban-thanh-pham']];
  const todo = TODO.filter(([key]) => my[key] > 0);
  const bar = (g) => { const p = g.progress == null ? 0 : Math.min(100, g.progress), cls = p >= 90 ? '' : p >= 50 ? ' mid' : ' low';
    return h('div', { class: 'row' }, h('strong', {}, g.name), h('div', { class: 'track', title: g.progress == null ? 'Nhiều đơn vị tính, không cộng chung' : '' }, h('div', { class: 'fill' + cls, style: `width:${p}%` })),
      h('span', { class: 'small' }, `${g.progress == null ? '—' : nf(g.progress) + '%'} · ${g.orders} lệnh${g.late ? ' · ' + g.late + ' quá hạn' : ''}${g.risk ? ' · ' + g.risk + ' nguy cơ' : ''}`)); };
  put(root,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tình hình sản xuất · ' + state.me.scope), h('span', { class: 'muted small' }, 'Bấm vào từng ô để mở màn hình chi tiết')),
      h('div', { class: 'kpis' },
        kpi('Lệnh đang thực hiện', k.active, '', '#/lenh-sx'), kpi('Quá hạn', k.late, k.late ? 'bad' : '', '#/tien-do'), kpi('Nguy cơ chậm', k.at_risk, k.at_risk ? 'warn' : '', '#/tien-do'),
        kpi('Chờ vật tư', k.waiting_material, '', '#/cap-vat-tu', 'lệnh'), kpi('Còn thiếu đạt QC', k.missing_orders, '', '#/tien-do', 'lệnh'), kpi('Có hàng đạt QC chờ nhập kho', k.waiting_import_orders, '', '#/nhap-tp', 'lệnh'),
        kpi('Lô bán thành phẩm đang tồn', k.wip_lots, '', '#/ban-thanh-pham', k.wip_hold_lots ? `${nf(k.wip_hold_lots)} lô tạm giữ / lỗi / làm lại` : null), kpi('Bàn giao chưa ký nhận', k.transit, k.transit ? 'warn' : '', '#/ban-thanh-pham', 'phiếu'))),
    typeof dossierCard === 'function' ? dossierCard(ds) : null, // V2.12: hồ sơ điện tử theo vị trí
    h('div', { class: 'dash-grid' },
      h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Việc đang chờ tôi'), h('span', { class: 'muted small' }, 'Theo vai trò đang dùng: ' + state.me.roleLabel)),
        h('ul', { class: 'todo' }, todo.length ? todo.map(([key, label, r]) => h('li', {}, h('a', { href: '#/' + r }, label, h('b', {}, nf(my[key]))))) : h('li', { class: 'none' }, 'Không có việc nào đang chờ bạn.'))),
      h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tiến độ theo nhóm sản xuất'), h('a', { href: '#/tien-do', class: 'small' }, 'Xem chi tiết')),
        d.groups.length ? h('div', { class: 'gbar' }, d.groups.map(bar)) : h('p', { class: 'empty' }, 'Chưa có lệnh đang thực hiện.'))),
    h('div', { class: 'dash-grid' },
      section('Lệnh cần chú ý (quá hạn / nguy cơ chậm)', ['Lệnh', 'Sản phẩm', 'Nhóm', 'Đạt QC / KH', 'Còn thiếu', 'Hạn', 'Phụ trách'], d.attention.map(o => [
        h('a', { href: '#', onclick: (e) => { e.preventDefault(); orderPanel(o.id); } }, h('strong', {}, o.code)), o.sku_name, o.team_name || '—', `${nf(o.qc_pass)} / ${nf(o.plan_qty)} ${o.unit}`, nf(o.missing_qc), dueCell2(o), o.manager_name || '—'])),
      al ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `Cảnh báo khẩn cấp (${al.kpi.urgent})`), h('a', { href: '#/canh-bao', class: 'small' }, 'Mở Cảnh báo & nhắc việc')),
        al.items.length ? h('ul', { class: 'todo' }, al.items.map(a => h('li', {}, h('a', { href: '#/canh-bao' }, h('span', {}, h('strong', {}, a.code + ' · '), a.content, h('span', { class: 'muted small' }, ' · ' + (a.target || ''))))))) : h('p', { class: 'empty' }, 'Không có cảnh báo khẩn cấp.')) : null));
}
