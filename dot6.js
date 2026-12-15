'use strict';
// V2.12.6 đợt 6 — giao diện: chuyển sang lệnh khác, BM-04, BM-07, BM-06, chi trả tiền công, thư viện biểu mẫu, nhập chứng từ giấy, chuyển đổi dữ liệu.
// Màn hình mới dùng ngay quy chuẩn V2.13.1: dòng nhiệm vụ theo vai trò; 3 khu vực (Việc cần tôi xử lý · Thực hiện công việc · Thông tin theo dõi);
// biểu mẫu chỉ mở khi bấm nút; màu ô dữ liệu luôn kèm chữ.
// Dùng chung h(), api(), toast(), state, field(), select(), put(), render() (app.js); nf, dmy, tx, openPanel (production.js); btn, fieldH (v28.js).

const d6 = {
  dd: (v) => v ? dmy(String(v).slice(0, 10)) : '—',
  role: () => (state.me && state.me.role) || '',
  roleLabel: () => (state.me && (state.me.role_label || state.me.roleLabel)) || ''
};
// Dòng "Nhiệm vụ của bạn" dưới tên màn hình (nội dung do máy chủ trả theo quyền thực tế)
function missionBar(text) {
  if (!text) return null;
  return h('div', { class: 'mission', role: 'note' }, h('span', { 'aria-hidden': 'true' }, svg(I.users, 16)), h('div', {}, h('span', { class: 'who' }, (d6.roleLabel() || 'Bạn') + ': '), h('span', {}, 'Nhiệm vụ của bạn: ' + text)));
}
// Khu vực theo nhiệm vụ: todo (cam nhạt), do (xanh dương), watch (xám nhạt, thu gọn được)
function zone(kind, title, body, { count, collapsed } = {}) {
  const head = h('div', { class: 'zone-head' }, h('h3', {}, title), count != null ? h('span', { class: 'zone-badge' }, nf(count) + ' việc') : null);
  const inner = Array.isArray(body) ? body : [body];
  if (kind === 'watch' || kind === 'wait') {
    const det = h('details', { open: kind === 'wait' ? collapsed === false : !collapsed }, h('summary', {}, title, count != null ? h('span', { class: 'zone-badge', style: 'margin-left:8px' }, nf(count) + ' việc') : null), ...inner);
    return h('section', { class: 'zone zone-' + kind, 'aria-label': title }, det);
  }
  return h('section', { class: 'zone zone-' + kind, 'aria-label': title }, head, ...inner);
}
const emptyTodo = () => h('p', { class: 'muted' }, 'Bạn không có công việc cần xử lý tại chức năng này.');
const colorLegend = () => h('div', { class: 'legend-colors', 'aria-label': 'Chú thích màu ô dữ liệu' },
  h('span', { style: 'background:#fff' }, 'Trắng: bạn nhập'), h('span', { class: 'f-auto' }, 'Xanh nhạt: phần mềm tự tính'), h('span', { class: 'f-decide' }, 'Vàng nhạt: người có thẩm quyền quyết định'),
  h('span', { class: 'f-ro' }, 'Xám nhạt: chỉ đọc'), h('span', { class: 'f-warn' }, 'Đỏ nhạt: cảnh báo / sai sót'), h('span', { class: 'f-done' }, 'Xanh lá nhạt: đã hoàn thành / xác nhận'));
// Ai đang chịu trách nhiệm, bước tiếp theo
function nextStep(x) {
  if (!x) return null;
  return h('div', { class: 'steps-next' }, x.made_by ? h('div', {}, h('b', {}, 'Người lập: '), x.made_by) : null, x.responsible ? h('div', {}, h('b', {}, 'Đang chịu trách nhiệm: '), x.responsible) : null,
    x.confirmer ? h('div', {}, h('b', {}, 'Người xác nhận: '), x.confirmer) : null, x.approver ? h('div', {}, h('b', {}, 'Người phê duyệt: '), x.approver) : null,
    x.status ? h('div', {}, h('b', {}, 'Trạng thái: '), x.status) : null, x.next ? h('div', {}, h('b', {}, 'Bước tiếp theo: '), x.next) : null, x.due ? h('div', {}, h('b', {}, 'Thời hạn: '), d6.dd(x.due)) : null);
}
const numCell = (v, cls) => h('td', { class: 'num ' + (cls || 'f-auto') }, v == null ? '—' : nf(v));
const pct = (v) => v == null ? 'Không áp dụng (mẫu số 0)' : String(v).replace('.', ',') + '%';

// V2.13.2 quyết định 2: phạm vi vận hành ERP — BM-04 / BM-07 chỉ bắt buộc từ ngày bắt đầu vận hành (có phát sinh nghiệp vụ)
function opsNote(d) {
  const o = d.ops_start;
  if (!o) return h('p', { class: 'small f-decide', style: 'padding:6px' }, 'Chưa khai báo ngày bắt đầu vận hành ERP: mọi ngày có sản lượng đều phải xác nhận. Giám đốc khai báo tại 05 → Thông số kiểm soát ("Ngày bắt đầu vận hành ERP") hoặc qua phiếu chuyển đổi dữ liệu đã duyệt.');
  const txt = `Phạm vi vận hành ERP từ ${dmy(o.date)} (${o.source === 'thong_so' ? 'thông số đã duyệt' : 'sau ngày chốt chuyển đổi ' + (o.code || '')}). Ngày trước đó là dữ liệu lịch sử — chuyển đổi, đối chiếu riêng; không bắt buộc xác nhận.`;
  return h('p', { class: 'small ' + (d.in_ops === false ? 'f-ro' : 'muted'), style: 'padding:4px 6px' }, d.in_ops === false ? 'Ngày đang xem nằm ngoài phạm vi vận hành ERP. ' + txt : txt);
}
// ---------- Chuyển vật tư / bán thành phẩm sang lệnh khác (mục 1.5) ----------
function carryoverPanel(o) {
  openPanel(`Chuyển sang lệnh khác · ${o.code}`, async (body, close) => {
    const load = async () => {
      const d = await api('/api/production/carryovers/form?order_id=' + o.id);
      const list = d.list.length ? h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Phiếu', 'Loại', 'Từ → sang', 'Người giữ', 'Nội dung', 'Trạng thái / bước tiếp', ''].map(x => h('th', {}, x)))),
        h('tbody', {}, d.list.map(c => h('tr', {}, h('td', {}, h('b', {}, c.code)), h('td', {}, c.kind_label), h('td', {}, `${c.from_code} → ${c.to_code}`), h('td', {}, c.holder_name),
          h('td', { class: 'wrap small' }, c.lines.map(l => l.material_code ? `${l.material_code} ${nf(l.qty)} ${l.unit}` : `${l.lot_code} ${nf(l.qty)} bộ`).join('; '), h('div', { class: 'muted' }, c.reason)),
          h('td', {}, c.status_label, c.next_step ? h('div', { class: 'muted small' }, c.next_step) : null, c.confirmed_by_name ? h('div', { class: 'muted small' }, c.confirmed_by_name) : null),
          h('td', {}, c.status === 'cho_xac_nhan' && c.created_by !== state.me.user.id ? h('div', { style: 'display:flex;gap:6px' },
            btn('Xác nhận', async (e) => { if (await tx(e.currentTarget, `/api/production/carryovers/${c.id}/confirm`, {}, 'Đã xác nhận chuyển tiếp')) load(); }, true),
            btn('Không xác nhận', async (e) => { const note = prompt('Lý do:'); if (note && await tx(e.currentTarget, `/api/production/carryovers/${c.id}/confirm`, { decision: 'tu_choi', note }, 'Đã ghi không xác nhận')) load(); })) : null))))) : h('p', { class: 'muted' }, 'Chưa có phiếu chuyển tiếp.');
      const kind = select('kind', [['vat_tu', 'Vật tư người đang giữ'], ['ban_thanh_pham', 'Bán thành phẩm / bộ đạt chờ đóng hộp']], 'vat_tu');
      const to = select('to_order_id', d.targets.map(t => [t.id, `${t.code} · ${t.sku_code}`]), '');
      const holders = [...new Map(d.holdings.map(x => [x.user_id, x.name])).entries()];
      const holder = select('holder_id', holders, holders.length ? holders[0][0] : '');
      const box = h('div', { style: 'grid-column:1/-1' }); let inputs = [];
      const sync = () => {
        if (kind.value === 'vat_tu') {
          const rows = d.holdings.filter(x => String(x.user_id) === holder.value);
          inputs = rows.map(x => ({ x, i: h('input', { type: 'number', min: 0, max: x.balance, step: 'any', 'aria-label': 'Số chuyển ' + x.code }) }));
          put(box, rows.length ? h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Đang giữ', 'Số chuyển'].map(t => h('th', {}, t)))),
            h('tbody', {}, inputs.map(({ x, i }) => h('tr', {}, h('td', {}, `${x.code} · ${x.material_name}`), h('td', { class: 'num f-auto' }, `${nf(x.balance)} ${x.unit}`), h('td', {}, i))))) : h('p', { class: 'muted' }, 'Người này không giữ vật tư của lệnh.'));
        } else {
          inputs = d.lots.map(x => ({ x, i: h('input', { type: 'checkbox', 'aria-label': 'Chuyển lô ' + x.code }) }));
          put(box, d.lots.length ? h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Lô', 'Loại', 'Số bộ', 'Người giữ', 'Chuyển nguyên lô'].map(t => h('th', {}, t)))),
            h('tbody', {}, inputs.map(({ x, i }) => h('tr', {}, h('td', {}, x.code), h('td', {}, x.phase_label), h('td', { class: 'num f-auto' }, nf(x.qty)), h('td', {}, x.holder_name || '—'), h('td', {}, i))))) : h('p', { class: 'muted' }, 'Không có lô bán thành phẩm chuyển được (lô đang cách ly phải xử lý BM-11 trước).'));
        }
        holderField.style.display = kind.value === 'vat_tu' ? '' : 'none';
      };
      const holderField = field('Người đang giữ', holder);
      kind.addEventListener('change', sync); holder.addEventListener('change', sync);
      const f = h('form', { class: 'form-grid' }, field('Loại', kind), field('Lệnh nhận (cùng nhóm sản xuất)', to), holderField, box, fieldH('Lý do *', h('input', { name: 'reason', required: true })),
        h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Quản lý lệnh nhận (hoặc người có quyền phê duyệt) xác nhận. Chưa xác nhận thì cả hai lệnh chưa đóng được. Không tự xóa hay điều chỉnh số dư.'),
        h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu chuyển tiếp')));
      sync();
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); if (!to.value) return toast('Chọn lệnh nhận.', true);
        const lines = kind.value === 'vat_tu' ? inputs.map(({ x, i }) => ({ material_id: x.material_id, qty: Number(i.value) || 0 })).filter(l => l.qty > 0) : inputs.filter(({ i }) => i.checked).map(({ x }) => ({ lot_id: x.id, qty: x.qty }));
        if (await tx(f.querySelector('button[type=submit]'), '/api/production/carryovers', { kind: kind.value, from_order_id: o.id, to_order_id: Number(to.value), holder_id: Number(holder.value) || undefined, reason: f.reason.value, lines }, (r) => `Đã lập ${r.code} — chờ xác nhận`)) load();
      });
      put(body, zone('watch', 'Phiếu chuyển tiếp của lệnh', list), d.can_create && d.targets.length ? zone('do', 'Lập phiếu chuyển tiếp', f) : h('p', { class: 'muted' }, d.targets.length ? '' : 'Không có lệnh cùng nhóm đang thực hiện để nhận.'));
    };
    await load();
  });
}

// =====================================================================
// 02 → Báo cáo sản lượng ngày (BM-04)
// =====================================================================
const F04 = { date: null, team_id: '', by: 'chi_tiet' };
function teamSel(teams, cur, onChange) {
  if (!teams || !teams.length) return null;
  return h('select', { 'aria-label': 'Nhóm sản xuất', onchange: (e) => onChange(e.target.value) }, teams.map(t => h('option', { value: t.id, selected: String(cur) === String(t.id) }, t.name)));
}
function dateInput(val, onChange, label = 'Ngày') {
  return h('input', { type: 'date', value: val, 'aria-label': label, max: new Date().toISOString().slice(0, 10), onchange: (e) => onChange(e.target.value) });
}
const docLinks = (list) => (list || []).length ? h('span', { class: 'small' }, list.slice(0, 6).map((d, i) => [i ? ', ' : '', h('a', { href: '#/' + d.route }, d.code)]).flat(), list.length > 6 ? ` … (+${list.length - 6})` : '') : '—';
async function pageDaily(root) {
  if (!F04.date) F04.date = new Date().toISOString().slice(0, 10);
  const d = await api(`/api/reports/daily?date=${F04.date}&by=${F04.by}${F04.team_id ? '&team_id=' + F04.team_id : ''}`);
  const tools = h('div', { class: 'filters' }, dateInput(F04.date, (v) => { F04.date = v; render(); }), teamSel(d.teams, d.team_id || F04.team_id, (v) => { F04.team_id = v; render(); }),
    state.me.role !== 'nhan_vien' ? h('select', { 'aria-label': 'Tổng hợp theo', onchange: (e) => { F04.by = e.target.value; render(); } }, Object.entries(d.by_options).map(([k, l]) => h('option', { value: k, selected: F04.by === k }, 'Theo ' + l.toLowerCase()))) : null,
    h('button', { class: 'btn', type: 'button', onclick: () => printDaily(d) }, 'In báo cáo'));
  const rec = d.record;
  // Khu vực 1 — việc cần tôi xử lý
  const todoBody = d.todo.length ? d.todo.map(t => h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:center;margin:4px 0' }, h('span', {}, t.text),
    t.action === 'confirm' ? btn(rec ? 'Xác nhận lại' : 'Kiểm tra và xác nhận', () => confirmDailyPanel(d), true)
      : t.action === 'kho' ? btn('Xác nhận số nhập kho', async (e) => { if (await tx(e.currentTarget, `/api/reports/daily/${rec.id}/kho`, {}, 'Đã xác nhận số nhập kho')) render(); }, true)
      : t.action === 'acc' ? btn('Đã đối chiếu', async (e) => { if (await tx(e.currentTarget, `/api/reports/daily/${rec.id}/acc`, { note: prompt('Ghi chú đối chiếu (không bắt buộc):') || '' }, 'Đã đối chiếu')) render(); }, true) : null)) : emptyTodo();
  const cols = [['performer', 'Nhân viên'], ['order_code', 'Lệnh'], ['sku', 'Mã SP'], ['brand', 'Thương hiệu'], ['machine', 'Máy']].filter(([k]) => d.rows.some(r => r[k] != null));
  const metric = [['chi_tieu', 'Chỉ tiêu giao'], ['thuc_lam_moi', 'Thực làm mới'], ['dat_lan_dau_moi', 'Đạt lần đầu (mới)'], ['dat_lan_dau_chuyen_tiep', 'Đạt lần đầu (chuyển tiếp ngày trước)'], ['loi_lan_dau', 'Lỗi lần đầu'], ['dat_sau_sua', 'Đạt sau sửa'], ['loai_bo', 'Loại bỏ'], ['mau_huy', 'Mẫu thử phá hủy'], ['cho_qc_cuoi', 'Chờ QC cuối ngày'], ['nghiem_thu_cong', 'Được nghiệm thu tiền công']];
  const table = h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, [...cols.map(c => c[1]), ...metric.map(m => m[1]), 'Tỷ lệ hoàn thành KH đạt', 'Tỷ lệ lỗi lần đầu', 'Chứng từ căn cứ'].map(x => h('th', {}, x)))),
    h('tbody', {}, d.rows.length ? d.rows.map(r => h('tr', {}, ...cols.map(([k, l]) => h('td', { 'data-label': l, class: 'f-ro' }, r[k] || '—')), ...metric.map(([k, l]) => h('td', { 'data-label': l, class: 'num f-auto' }, nf(r[k]))),
      h('td', { class: 'num f-auto', 'data-label': 'Hoàn thành KH' }, pct(r.ty_le_hoan_thanh_dat)), h('td', { class: 'num ' + (r.ty_le_loi_lan_dau > 1 ? 'f-warn' : 'f-auto'), 'data-label': 'Lỗi lần đầu' }, pct(r.ty_le_loi_lan_dau)),
      h('td', { 'data-label': 'Căn cứ', class: 'wrap' }, docLinks([...(r.docs.thuc_lam_moi || []), ...(r.docs.dat_lan_dau || []), ...(r.docs.dat_sau_sua || [])]))))
      : h('tr', {}, h('td', { colspan: cols.length + metric.length + 3, class: 'muted' }, 'Không có sản lượng trong ngày.'))),
    d.rows.length ? h('tfoot', {}, h('tr', {}, h('th', { colspan: cols.length }, 'Tổng'), ...metric.map(([k]) => h('th', { class: 'num' }, nf(d.total[k]))), h('th', { class: 'num' }, pct(d.total.ty_le_hoan_thanh_dat)), h('th', { class: 'num' }, pct(d.total.ty_le_loi_lan_dau)), h('th', {}, ''))) : null));
  const bal = d.balances.length ? h('table', { class: 'mini cards' }, h('caption', { class: 'small' }, 'Đối chiếu cuối ngày — tách số chuyển tiếp và số phát sinh (theo nhật ký số dư, không cộng dồn)'),
    h('thead', {}, h('tr', {}, ['Chỉ tiêu', 'Đầu ngày', 'Tăng', 'Giảm', 'Cuối ngày'].map(x => h('th', {}, x)))),
    h('tbody', {}, d.balances.map(b => h('tr', {}, h('td', {}, b.label), ...['dau', 'tang', 'giam', 'cuoi'].map(k => h('td', { class: 'num f-auto' }, nf(b[k]) + (b.unit ? ' ' + b.unit : ''))))))) : null;
  const fg = h('p', { class: 'small' }, `Đóng hộp đủ trong ngày: ${nf(d.fg.hop_du)} hộp (${nf(d.fg.bo_trong_hop)} bộ) · Đã nhập kho: ${nf(d.fg.nhap_kho_bo)} bộ`, d.labor_held && d.labor_held.bo ? ` · Tiền công tạm giữ chờ phân chia: ${nf(d.labor_held.bo)} bộ` + (d.show_money ? ` (${nf(d.labor_held.tien)}đ)` : '') : '');
  const flow = zone('watch', 'Trách nhiệm và bước tiếp theo', [nextStep(d.flow), rec ? h('p', { class: 'small' }, `Phiếu ${rec.code} · phiên bản ${rec.version}${rec.explanation ? ' · Giải trình: ' + rec.explanation : ''}${rec.kho_by ? ' · Kho xác nhận: ' + rec.kho_by : ''}${rec.acc_by ? ' · Kế toán đối chiếu: ' + rec.acc_by : ''}`) : null, d.changed_after ? h('p', { class: 'f-warn small' }, 'Có chứng từ phát sinh / điều chỉnh sau khi xác nhận — số liệu dưới đây là số hiện tại, cần xác nhận lại.') : null]);
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Báo cáo sản lượng ngày (BM-04) — ' + d.team_name)), missionBar(d.mission), tools, opsNote(d)),
    zone('todo', 'Việc cần tôi xử lý', todoBody, { count: d.todo.length }), zone('watch', 'Số liệu ngày ' + dmy(d.date) + ' (phần mềm tự tổng hợp từ chứng từ)', [table, fg, bal, colorLegend()]), flow);
}
function confirmDailyPanel(d) {
  openPanel('Xác nhận báo cáo sản lượng ngày ' + dmy(d.date), (body, close) => {
    const f = h('form', { class: 'form-grid' }, h('p', { class: 'muted small', style: 'grid-column:1/-1' }, `Tổng: thực làm mới ${nf(d.total.thuc_lam_moi)} · đạt lần đầu ${nf(d.total.dat_lan_dau)} · lỗi lần đầu ${nf(d.total.loi_lan_dau)} · đạt sau sửa ${nf(d.total.dat_sau_sua)}. Số liệu do phần mềm tổng hợp từ chứng từ — không sửa tay, chỉ giải trình.`),
      fieldH('Giải trình (nếu có)', h('textarea', { name: 'explanation', rows: 2 })), fieldH('Việc cần xử lý / người phụ trách / hạn', h('input', { name: 'issues' })),
      d.record ? fieldH('Lý do xác nhận lại *', h('input', { name: 'reason', required: true })) : null,
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, d.record ? 'Xác nhận lại' : 'Xác nhận báo cáo ngày')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/reports/daily/confirm', { date: d.date, team_id: d.team_id, ...Object.fromEntries(new FormData(f)) }, 'Đã xác nhận báo cáo ngày')) { close(); render(); } });
    put(body, f);
  });
}
function printDoc(title, ...content) {
  openPanel(title, (body) => put(body, h('div', { class: 'doc-print' }, h('h2', {}, title), ...content), h('div', { style: 'margin-top:8px' }, btn('In', () => window.print(), true))));
}
function printDaily(d) {
  printDoc(`BM-04 · Báo cáo sản lượng ngày ${dmy(d.date)} · ${d.team_name}`, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['NV / LSX / SKU', 'KH', 'Làm mới', 'Đạt QC mới', 'Đạt chuyển tiếp', 'Lỗi mới', 'Mẫu hủy', 'Chờ QC cuối'].map(x => h('th', {}, x)))),
    h('tbody', {}, d.rows.map(r => h('tr', {}, h('td', {}, [r.performer, r.order_code, r.sku].filter(Boolean).join(' / ')), ...['chi_tieu', 'thuc_lam_moi', 'dat_lan_dau_moi', 'dat_lan_dau_chuyen_tiep', 'loi_lan_dau', 'mau_huy', 'cho_qc_cuoi'].map(k => h('td', { class: 'num' }, nf(r[k]))))))),
    h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Chỉ tiêu', 'Đầu ngày', 'Tăng', 'Giảm', 'Cuối ngày'].map(x => h('th', {}, x)))), h('tbody', {}, d.balances.map(b => h('tr', {}, h('td', {}, b.label), ...['dau', 'tang', 'giam', 'cuoi'].map(k => h('td', { class: 'num' }, nf(b[k]))))))),
    h('p', {}, `Tỷ lệ lỗi lần đầu: ${pct(d.total.ty_le_loi_lan_dau)} · Hoàn thành KH đạt: ${pct(d.total.ty_le_hoan_thanh_dat)}`),
    h('p', {}, d.record ? `Quản lý nhóm xác nhận: ${d.record.confirmed_by} · Kho xác nhận số nhập: ${d.record.kho_by || '—'} · Kế toán đối chiếu: ${d.record.acc_by || '—'}` : 'Chưa xác nhận'));
}

// =====================================================================
// 02 → Kiểm tra công việc hằng ngày (BM-07)
// =====================================================================
const F07 = { date: null, team_id: '' };
const STC = { hoan_thanh: 'f-done', khong_ap_dung: 'f-ro', cho_xac_nhan: 'f-decide', dang_thuc_hien: 'f-warn', chua_thuc_hien: 'f-warn' };
async function pageChecks(root) {
  if (!F07.date) F07.date = new Date().toISOString().slice(0, 10);
  const d = await api(`/api/reports/checks?date=${F07.date}${F07.team_id ? '&team_id=' + F07.team_id : ''}`);
  const tools = h('div', { class: 'filters' }, dateInput(F07.date, (v) => { F07.date = v; render(); }), teamSel(d.teams, d.team_id || F07.team_id, (v) => { F07.team_id = v; render(); }));
  const rec = d.record;
  const todo = d.todo.length ? d.todo.map(t => h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:center;margin:4px 0' }, h('span', {}, t.text, t.missing ? h('span', { class: 'muted small' }, ' — ' + t.missing) : null),
    t.action === 'submit' ? btn('Gửi xác nhận', async (e) => { if (await tx(e.currentTarget, '/api/reports/checks/submit', { date: d.date, team_id: d.team_id }, 'Đã gửi người kiểm tra')) render(); }, true)
      : t.action === 'confirm' ? h('span', {}, btn('Xác nhận', async (e) => { if (await tx(e.currentTarget, `/api/reports/checks/${rec.id}/confirm`, {}, 'Đã xác nhận BM-07')) render(); }, true), ' ', btn('Trả lại', async (e) => { const note = prompt('Lý do trả lại:'); if (note && await tx(e.currentTarget, `/api/reports/checks/${rec.id}/confirm`, { decision: 'tra_lai', note }, 'Đã trả lại')) render(); }))
      : t.key && d.can_mark ? btn('Cập nhật', () => checkItemPanel(d, d.items.find(x => x.key === t.key))) : null)) : emptyTodo();
  const groups = ['Đầu ca', 'Trong ca', 'Cuối ca'].map(w => h('div', {}, h('h3', {}, w), h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Công việc', 'Cách cập nhật', 'Trạng thái', 'Chứng từ / bằng chứng', 'Ghi chú / còn thiếu', ''].map(x => h('th', {}, x)))),
    h('tbody', {}, d.items.filter(x => x.when === w).map(x => h('tr', {}, h('td', { class: 'wrap' }, x.label), h('td', { class: 'small ' + (x.auto ? 'f-auto' : '') }, x.auto ? 'Tự động từ chứng từ' : 'Xác nhận thực tế'),
      h('td', { class: STC[x.status] }, x.status_label), h('td', { class: 'wrap' }, x.auto ? docLinks(x.docs) : (x.evidence || '—')), h('td', { class: 'wrap small' }, [x.missing, x.note, x.reason ? 'Lý do: ' + x.reason : null].filter(Boolean).join(' · ') || ''),
      h('td', {}, d.can_mark ? btn(x.auto ? 'Ghi chú' : 'Cập nhật', () => checkItemPanel(d, x)) : null)))))));
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Kiểm tra công việc hằng ngày (BM-07) — ' + d.team_name)), missionBar(d.mission), tools, opsNote(d)),
    zone('todo', 'Việc cần tôi xử lý', todo, { count: d.todo.length }),
    zone('do', 'Thực hiện công việc', [h('p', { class: 'muted small' }, 'Việc có chứng từ (phân công, cấp phát, sản lượng, kiểm tra chất lượng, hàng lỗi, đối chiếu vật tư, bàn giao thành phẩm, báo cáo ngày) tự cập nhật. Việc thực tế (dụng cụ, mẫu đầu, điều kiện làm việc, đào tạo, vệ sinh) do quản lý nhóm đánh dấu, người kiểm tra xác nhận. "Không áp dụng" phải ghi lý do và không dùng cho việc bắt buộc của ngày có sản xuất.'), ...groups]),
    zone('watch', 'Trách nhiệm và bước tiếp theo', nextStep({ made_by: rec ? rec.manager : 'Quản lý nhóm', status: rec ? { dang_thuc_hien: 'Đang thực hiện', cho_xac_nhan: 'Chờ người kiểm tra xác nhận', hoan_thanh: 'Hoàn thành' }[rec.status] : 'Chưa thực hiện',
      confirmer: rec && rec.confirmed_by ? rec.confirmed_by : 'Giám đốc / quản lý sản xuất (người kiểm tra)', next: !rec || rec.status === 'dang_thuc_hien' ? 'Quản lý nhóm đánh dấu việc thực tế rồi gửi xác nhận' : rec.status === 'cho_xac_nhan' ? 'Người kiểm tra xác nhận' : 'Hoàn tất — cập nhật hồ sơ Tập 02' })));
}
function checkItemPanel(d, x) {
  openPanel(`BM-07 · ${x.label}`, (body, close) => {
    const f = h('form', { class: 'form-grid' },
      x.auto ? h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Việc này cập nhật tự động từ chứng từ — chỉ ghi chú việc còn dở, người phụ trách, hạn.') : field('Trạng thái', select('status', [['hoan_thanh', 'Hoàn thành'], ['dang_thuc_hien', 'Đang thực hiện'], ['chua_thuc_hien', 'Chưa thực hiện'], ['khong_ap_dung', 'Không áp dụng']], 'hoan_thanh')),
      x.auto ? null : fieldH('Bằng chứng / mô tả thực tế', h('input', { name: 'evidence' })), fieldH('Ghi chú / việc còn dở / người phụ trách', h('input', { name: 'note' })),
      x.auto ? null : fieldH('Lý do (khi không áp dụng)', h('input', { name: 'reason' })), fieldH('Hạn xử lý', h('input', { name: 'due_date', type: 'date' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lưu')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); if (x.auto) v.status = 'ghi_chu'; if (await tx(f.querySelector('button[type=submit]'), '/api/reports/checks/mark', { date: d.date, team_id: d.team_id, item_key: x.key, ...v }, 'Đã cập nhật')) { close(); render(); } });
    put(body, f);
  });
}

// =====================================================================
// 02 → Báo cáo tổng hợp tháng (BM-06)
// =====================================================================
const F06 = { period: null, team_id: '' };
async function pageMonthly(root) {
  if (!F06.period) F06.period = new Date().toISOString().slice(0, 7);
  const d = await api(`/api/reports/monthly?period=${F06.period}${F06.team_id ? '&team_id=' + F06.team_id : ''}`), x = d.data, r = d.record;
  const tools = h('div', { class: 'filters' }, h('input', { type: 'month', value: F06.period, 'aria-label': 'Tháng', onchange: (e) => { F06.period = e.target.value; render(); } }), teamSel(d.teams, d.team_id || F06.team_id, (v) => { F06.team_id = v; render(); }),
    h('button', { class: 'btn', type: 'button', onclick: () => printMonthly(d) }, 'In báo cáo'));
  const act = (a, extra) => async (e) => { if (await tx(e.currentTarget, `/api/reports/monthly/${r.id}/step`, { action: a, ...extra }, 'Đã cập nhật')) render(); };
  const back = (a) => async (e) => { const note = prompt('Lý do trả lại:'); if (note && await tx(e.currentTarget, `/api/reports/monthly/${r.id}/step`, { action: a, decision: 'tra_lai', note }, 'Đã trả lại')) render(); };
  const todo = d.todo.length ? d.todo.map(t => h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:center;margin:4px 0' }, h('span', {}, t.text),
    t.action === 'create' ? btn('Lập báo cáo tháng', async (e) => { if (await tx(e.currentTarget, '/api/reports/monthly', { period: d.period, team_id: d.team_id }, (o) => 'Đã lập ' + o.code)) render(); }, true)
      : t.action === 'submit' ? btn('Gửi quản lý xác nhận', act('submit'), true)
      : t.action === 'mgr' ? h('span', {}, btn('Xác nhận', act('mgr'), true), ' ', btn('Trả lại', back('mgr')))
      : t.action === 'acc' ? h('span', {}, btn('Đã đối chiếu', act('acc', { note: '' }), true), ' ', btn('Trả lại', back('acc')))
      : t.action === 'approve' ? h('span', {}, btn('Phê duyệt và chốt', act('approve'), true), ' ', btn('Trả lại', back('approve'))) : null)) : emptyTodo();
  const tbl = (head, rows) => h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, head.map(t => h('th', {}, t)))), h('tbody', {}, rows)));
  const res = tbl(['Nhân viên', 'Mã SP', 'KH đạt', 'Làm mới', 'Đạt lần đầu', 'Lỗi lần đầu', 'Đạt sau sửa', 'Mẫu hủy', 'Bộ tính công', ...(d.data.labor ? ['Tiền công'] : []), 'Tỷ lệ lỗi lần đầu'],
    x.rows.length ? x.rows.map(rw => h('tr', {}, h('td', {}, rw.performer), h('td', {}, rw.sku), ...['ke_hoach', 'thuc_lam_moi', 'dat_lan_dau', 'loi_lan_dau', 'dat_sau_sua', 'mau_huy', 'bo_tinh_cong'].map(k => h('td', { class: 'num f-auto' }, nf(rw[k]))), ...(d.data.labor ? [h('td', { class: 'num f-auto' }, nf(rw.tien_cong) + 'đ')] : []), h('td', { class: 'num f-auto' }, pct(rw.ty_le_loi_lan_dau)))) : [h('tr', {}, h('td', { colspan: 11, class: 'muted' }, 'Không có số liệu.'))]);
  const bal = tbl(['Chỉ tiêu', 'Đầu kỳ', 'Tăng trong kỳ', 'Giảm trong kỳ', 'Cuối kỳ'], x.balances.map(b => h('tr', {}, h('td', {}, b.label), ...['dau', 'tang', 'giam', 'cuoi'].map(k => h('td', { class: 'num f-auto' }, nf(b[k]) + (b.unit ? ' ' + b.unit : ''))))));
  const mat = tbl(['Vật tư', 'ĐVT', 'Đã dùng', 'Định mức đạt', 'Chênh', 'Thu hồi đạt', 'Đã giải trình', 'Chưa rõ'], x.materials.map(m => h('tr', {}, h('td', {}, `${m.code} · ${m.name}`), h('td', {}, m.unit), ...['da_dung', 'dinh_muc_dat', 'chenh', 'thu_hoi_dat', 'giai_trinh', 'chua_ro'].map(k => h('td', { class: 'num ' + (k === 'chua_ro' && m[k] > 0 ? 'f-warn' : 'f-auto') }, nf(m[k]))))));
  const lab = x.labor ? h('div', { class: 'kpis' }, [['Đầu kỳ còn phải trả', x.labor.dau_ky_phai_tra], ['Nghiệm thu trong kỳ', x.labor.nghiem_thu_trong_ky], ['Đã chi trong kỳ', x.labor.da_chi_trong_ky], ['Cuối kỳ còn phải trả', x.labor.cuoi_ky_phai_tra], ['Chờ phê duyệt', x.labor.cho_phe_duyet], ['Tạm giữ chờ phân chia', x.labor.tam_giu_cho_phan_chia]]
    .map(([l, v]) => h('div', { class: 'kpi f-auto' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v) + 'đ'))), h('div', { class: 'kpi ' + (x.labor.khop ? 'f-done' : 'f-warn') }, h('span', { class: 'muted small' }, 'Đầu kỳ + nghiệm thu − đã chi = cuối kỳ'), h('b', {}, x.labor.khop ? 'Khớp' : 'Không khớp'))) : h('p', { class: 'muted small' }, 'Số tiền công chỉ hiện với kế toán, giám đốc.');
  const open = x.open;
  const openList = h('ul', { class: 'small' }, h('li', {}, `BM-04 chưa xác nhận: ${open.bm04_chua_xac_nhan.join(', ') || 'không có'}`), h('li', {}, `BM-07 chưa hoàn thành: ${open.bm07_chua_hoan_thanh.join(', ') || 'không có'}`),
    h('li', {}, `BM-11 đang mở: ${open.bm11_dang_mo.join(', ') || 'không có'}`), h('li', {}, `BM-05 chờ xác nhận: ${open.bm05_cho_xac_nhan.join(', ') || 'không có'}`), h('li', {}, `Tiền công chờ duyệt: ${open.tien_cong_cho_duyet} khoản`));
  const head = h('div', { class: 'kpis' }, [['Kế hoạch (lệnh hạn trong tháng)', x.plan.ke_hoach], ['Thực làm mới', x.total.thuc_lam_moi], ['Đạt lần đầu', x.total.dat_lan_dau], ['Đạt sau sửa', x.total.dat_sau_sua], ['Thành phẩm nhập kho (bộ)', x.fg_in.bo]].map(([l, v]) => h('div', { class: 'kpi f-auto' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v)))),
    h('div', { class: 'kpi f-auto' }, h('span', { class: 'muted small' }, 'Hoàn thành KH đạt · lỗi lần đầu'), h('b', {}, `${pct(x.plan.ty_le_hoan_thanh_dat)} · ${pct(x.total.ty_le_loi_lan_dau)}`)));
  const verBox = d.versions.length ? h('ul', { class: 'small' }, d.versions.map(v => h('li', {}, `Phiên bản ${v.version} — chốt ${String(v.locked_at).slice(0, 10)} bởi ${v.locked_by}${v.reason ? ' · ' + v.reason : ''} `, btn('Xem', async () => { const vv = await api(`/api/reports/monthly/${r.id}/version/${v.version}`); printMonthly({ ...d, data: vv.data, record: { ...r, version: v.version } }); })))) : null;
  const adjust = r && r.status === 'da_chot' && (state.me.sensitive) ? btn('Lập điều chỉnh (có chứng từ, phê duyệt lại)', async (e) => { const reason = prompt('Lý do / chứng từ điều chỉnh:'); if (reason && await tx(e.currentTarget, `/api/reports/monthly/${r.id}/adjust`, { reason }, 'Đã mở điều chỉnh — chạy lại các bước xác nhận')) render(); }) : null;
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Báo cáo tổng hợp tháng (BM-06) — ' + d.team_name)), missionBar(d.mission), tools, opsNote(d)),
    zone('todo', 'Việc cần tôi xử lý', todo, { count: d.todo.length }),
    d.changed_after_lock ? h('p', { class: 'f-warn', style: 'padding:6px' }, 'Báo cáo đã chốt. Chứng từ phát sinh sau khi chốt không làm thay đổi báo cáo — nếu cần, lập điều chỉnh có phê duyệt.') : null,
    zone('watch', `Tháng ${d.period}${r ? ' · ' + r.status_label + (r.version ? ' · phiên bản ' + r.version : '') : ' · chưa lập'}`, [head, h('h3', {}, 'Kết quả sản xuất, chất lượng'), res, h('h3', {}, 'Số dư đầu kỳ / phát sinh / cuối kỳ'), bal, h('h3', {}, 'Vật tư, hao hụt, thu hồi'), mat, h('h3', {}, 'Tiền công'), lab, h('h3', {}, 'Việc và chứng từ chưa hoàn thành'), openList]),
    zone('watch', 'Trách nhiệm, phiên bản đã chốt', [nextStep(d.flow), r && r.reject_note ? h('p', { class: 'f-warn small' }, 'Trả lại: ' + r.reject_note) : null, verBox, adjust], { collapsed: true }));
}
function printMonthly(d) {
  const x = d.data;
  printDoc(`BM-06 · Báo cáo tổng hợp tháng ${d.period} · ${d.team_name}${d.record && d.record.version ? ' · phiên bản ' + d.record.version : ''}`,
    h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['NV / SKU', 'KH đạt', 'Làm mới', 'Đạt QC', 'Lỗi', 'Mẫu hủy', 'Bộ tính công'].map(t => h('th', {}, t)))), h('tbody', {}, x.rows.map(r => h('tr', {}, h('td', {}, `${r.performer} / ${r.sku}`), ...['ke_hoach', 'thuc_lam_moi', 'dat_lan_dau', 'loi_lan_dau', 'mau_huy', 'bo_tinh_cong'].map(k => h('td', { class: 'num' }, nf(r[k]))))))),
    h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Chỉ tiêu', 'Đầu kỳ', 'Tăng', 'Giảm', 'Cuối kỳ'].map(t => h('th', {}, t)))), h('tbody', {}, x.balances.map(b => h('tr', {}, h('td', {}, b.label), ...['dau', 'tang', 'giam', 'cuoi'].map(k => h('td', { class: 'num' }, nf(b[k]))))))),
    h('p', {}, d.record ? `Quản lý nhóm: ${d.record.mgr_by || '—'} · Kế toán: ${d.record.acc_by || '—'} · Ban giám đốc: ${d.record.appr_by || '—'}` : 'Chưa lập'));
}

// =====================================================================
// 11 → Chi trả tiền công
// =====================================================================
async function pagePayments(root) {
  const isAcc = !!(state.me.sensitive && (state.me.role === 'ke_toan'));
  const [list, pay] = await Promise.all([api('/api/labor/payments'), isAcc ? api('/api/labor/payable') : Promise.resolve(null)]);
  const mine = list.filter(p => p.can_decide);
  const todo = mine.length ? h('table', { class: 'mini cards' }, h('tbody', {}, mine.map(p => h('tr', {}, h('td', {}, h('b', {}, p.code)), h('td', {}, p.user), h('td', { class: 'num f-decide' }, nf(p.amount) + 'đ'), h('td', {}, p.paper_no || ''), h('td', {}, p.created_by_name),
    h('td', {}, btn('Duyệt chi', async (e) => { if (await tx(e.currentTarget, `/api/labor/payments/${p.id}/decide`, {}, 'Đã duyệt chi')) render(); }, true), ' ', btn('Không duyệt', async (e) => { const note = prompt('Lý do:'); if (note && await tx(e.currentTarget, `/api/labor/payments/${p.id}/decide`, { decision: 'tu_choi', note }, 'Đã ghi')) render(); })))))) : emptyTodo();
  const doZone = isAcc ? zone('do', 'Thực hiện công việc', [btn('+ Lập phiếu chi tiền công', () => paymentPanel(pay), true), h('p', { class: 'muted small' }, 'Chỉ chi khoản tiền công đã được duyệt nghiệm thu. Mỗi khoản chỉ chi một lần. Người lập phiếu khác người duyệt chi.'),
    h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Người lao động', 'Còn phải trả'].map(t => h('th', {}, t)))), h('tbody', {}, pay.people.map(p => h('tr', {}, h('td', {}, p.user), h('td', { class: 'num f-auto' }, nf(p.remain) + 'đ')))))]) : null;
  const watch = zone('watch', 'Phiếu chi đã lập', h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Phiếu', 'Người nhận', 'Ngày chi', 'Số tiền', 'Số phiếu giấy', 'Người lập', 'Người duyệt', 'Trạng thái'].map(t => h('th', {}, t)))),
    h('tbody', {}, list.map(p => h('tr', {}, h('td', {}, p.code), h('td', {}, p.user), h('td', {}, dmy(p.pay_date)), h('td', { class: 'num' }, p.amount != null ? nf(p.amount) + 'đ' : '—'), h('td', {}, p.paper_no || ''), h('td', {}, p.created_by_name), h('td', {}, p.approved_by_name || ''), h('td', { class: p.status === 'da_duyet' ? 'f-done' : p.status === 'cho_duyet' ? 'f-decide' : '' }, p.status_label)))))));
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Chi trả tiền công')), missionBar(isAcc ? 'Lập phiếu chi cho khoản tiền công đã nghiệm thu; theo dõi số còn phải trả.' : state.me.role === 'giam_doc' ? 'Duyệt phiếu chi tiền công do kế toán lập.' : 'Xem tiền công đã được chi cho bạn.')),
    zone('todo', 'Việc cần tôi xử lý', todo, { count: mine.length }), doZone, watch);
}
function paymentPanel(pay) {
  openPanel('Lập phiếu chi tiền công', (body, close) => {
    const people = pay.people;
    const who = select('user_id', people.map(p => [p.user_id, `${p.user} — còn ${nf(p.remain)}đ`]), people[0] ? people[0].user_id : '');
    const box = h('div', { style: 'grid-column:1/-1' }); let checks = [];
    const sync = () => {
      const u = Number(who.value), es = pay.entries.filter(e => e.user_id === u), os = pay.openings.filter(o => o.user_id === u);
      checks = [...es.map(e => ({ kind: 'e', x: e, i: h('input', { type: 'checkbox', checked: true }) })), ...os.map(o => ({ kind: 'o', x: o, i: h('input', { type: 'checkbox', checked: true }) }))];
      put(box, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Chi', 'Khoản', 'Ngày', 'Còn phải trả'].map(t => h('th', {}, t)))), h('tbody', {}, checks.map(c => h('tr', {}, h('td', {}, c.i), h('td', {}, c.kind === 'e' ? `Tiền công lệnh ${c.x.order_code} (${nf(c.x.qty)} bộ)` : 'Số dư tiền công tại ngày chốt chuyển đổi'), h('td', {}, dmy(c.kind === 'e' ? c.x.work_date : c.x.as_of)), h('td', { class: 'num f-auto' }, nf(c.x.remain) + 'đ'))))));
    };
    who.addEventListener('change', sync); sync();
    const f = h('form', { class: 'form-grid' }, field('Người nhận', who), fieldH('Ngày chi', h('input', { name: 'pay_date', type: 'date', value: new Date().toISOString().slice(0, 10) })), fieldH('Số phiếu chi giấy (nếu có)', h('input', { name: 'paper_no' })), box,
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu chi (chờ duyệt)')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f));
      if (await tx(f.querySelector('button[type=submit]'), '/api/labor/payments', { user_id: Number(who.value), pay_date: v.pay_date, paper_no: v.paper_no, entry_ids: checks.filter(c => c.kind === 'e' && c.i.checked).map(c => c.x.id), opening_ids: checks.filter(c => c.kind === 'o' && c.i.checked).map(c => c.x.id) }, (r) => `Đã lập ${r.code} — chờ giám đốc duyệt`)) { close(); render(); } });
    put(body, f);
  });
}

// =====================================================================
// 01 → Thư viện biểu mẫu (trong Hướng dẫn sử dụng)
// =====================================================================
function htmlBox(html) { const div = h('div', { class: 'doc-print', style: 'max-height:65vh;overflow:auto' }); div.innerHTML = html; return div; }
function viewLib(code, kind) {
  openPanel('Thư viện biểu mẫu', async (body) => {
    try {
      const v = await api(`/api/library/view/${code}${kind ? '?kind=' + kind : ''}`);
      if (v.covers) return put(body, h('h3', {}, v.title), ...v.covers.map(c => h('div', { class: 'doc-print', style: 'margin:8px 0;border-left:8px solid #999' }, h('h3', {}, `BÌA KẸP HỒ SƠ SẢN XUẤT · TẬP ${c.vol} · ${c.name.toUpperCase()}`), h('p', { class: 'small' }, `Màu bìa: ${c.color} · Người xác nhận: ${c.confirmer_label}`),
        c.items.length ? h('ol', { class: 'small' }, c.items.map(i => h('li', {}, `☐ ${i.label}`))) : h('p', { class: 'muted' }, 'Danh mục việc hiện theo lệnh tại 01 → Hồ sơ điện tử 5 tập.'))), btn('In', () => window.print(), true));
      put(body, h('h3', {}, v.title), htmlBox(v.html), h('div', { style: 'margin-top:8px' }, btn('In', () => window.print(), true)));
    } catch (e) { put(body, h('p', { class: 'f-warn', style: 'padding:8px' }, e.message)); }
  });
}
async function pageLibrary(root) {
  const d = await api('/api/library');
  // V2.13.2 quyết định 5: giai đoạn vận hành thử — phiên bản chờ ban hành không là việc hằng ngày của giám đốc; chỉ ban hành khi đã đối chiếu đầy đủ với phần mềm
  const pend = d.forms.concat(d.others).filter(f => f.pending && d.can_approve);
  const trialNote = h('p', { class: 'small f-decide', style: 'padding:6px' }, 'Giai đoạn vận hành thử: tiếp tục dùng bộ biểu mẫu V02 và hướng dẫn V04. Chưa ban hành chính thức cho đến khi đối chiếu đầy đủ với phần mềm.');
  const todo = pend.length ? h('table', { class: 'mini cards' }, h('tbody', {}, pend.map(f => h('tr', {}, h('td', {}, h('b', {}, f.code)), h('td', {}, f.name), h('td', { class: 'f-decide' }, `Phiên bản ${f.pending.version} chờ duyệt`), h('td', { class: 'wrap small' }, f.pending.change_note),
    h('td', {}, btn('Ban hành chính thức (sau khi đã đối chiếu)', async (e) => { const eff = prompt('Ngày hiệu lực (yyyy-mm-dd):', new Date().toISOString().slice(0, 10)); if (eff && await tx(e.currentTarget, `/api/library/versions/${f.pending.id}/decide`, { reconciled: confirm('Bộ biểu mẫu này đã được đối chiếu đầy đủ với phần mềm và sẵn sàng ban hành chính thức?'), effective_date: eff }, 'Đã phê duyệt phiên bản')) render(); }, true)))))) : emptyTodo();
  const rows = d.forms.map(f => h('tr', {}, h('td', {}, h('b', {}, f.code)), h('td', { class: 'wrap' }, f.name, f.note ? h('div', { class: 'muted small' }, f.note) : null), h('td', { class: 'small' }, f.performer), h('td', { class: 'small' }, f.confirmer),
    h('td', { class: 'small' }, f.current ? `v${f.current.version} · hiệu lực ${dmy(f.current.effective_date)} · ${f.current.approved_by}` : h('span', { class: 'f-decide' }, 'Chưa phê duyệt')),
    h('td', {}, h('div', { style: 'display:flex;gap:4px;flex-wrap:wrap' }, btn('Bản trống', () => viewLib(f.code, 'blank')), btn('Bản điền mẫu', () => viewLib(f.code, 'sample')),
      ...f.routes.map(r => h('a', { class: 'btn', href: '#/' + r.route }, 'Mở: ' + r.label)), f.real_count ? btn(`Chứng từ thực tế (${f.real_count})`, () => realDocs(f)) : null))));
  const others = h('ul', {}, d.others.map(o => h('li', {}, h('b', {}, o.name), ' ', o.route ? h('a', { href: '#/' + o.route }, 'Mở') : null, o.code !== 'VI-TRI' && o.code !== 'THUAT-NGU' ? btn('Xem / in', () => viewLib(o.code)) : null,
    o.code === 'V04' && !o.available ? h('span', { class: 'muted small' }, ' (tài liệu nội bộ — xem trên máy chủ công ty)') : null)));
  const gloss = h('table', { class: 'mini' }, h('tbody', {}, d.glossary.map(([k, v]) => h('tr', {}, h('td', {}, h('b', {}, k)), h('td', {}, v)))));
  const files = d.private_files ? h('p', {}, 'Tải bản Word: ', h('a', { href: '/api/library/file/V02_Bieu_mau_ban_trong.docx' }, 'Bộ 12 biểu mẫu bản trống'), ' · ', h('a', { href: '/api/library/file/V02_Bieu_mau_dien_mau.docx' }, 'Bản điền mẫu'), ' · ', h('a', { href: '/api/library/file/V04_Huong_dan_quy_trinh.docx' }, 'Hướng dẫn V04'))
    : h('p', { class: 'muted small' }, 'Tệp Word gốc là tài liệu nội bộ — chỉ tải được trên máy chủ của công ty. Có thể xem và in bản trống ngay trên màn hình.');
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Thư viện biểu mẫu')), missionBar(d.mission), h('p', { class: 'muted small' }, 'Lưu trữ, xem, in biểu mẫu và hướng dẫn. Nhập liệu thực hiện tại chức năng ERP tương ứng — thư viện không có ô nhập liệu riêng.')),
    zone('todo', 'Việc cần tôi xử lý', emptyTodo(), { count: 0 }), trialNote,
    pend.length ? zone('watch', `Phiên bản chờ ban hành chính thức (${pend.length}) — chỉ ban hành khi đã đối chiếu đầy đủ với phần mềm`, todo, { collapsed: true }) : null,
    zone('watch', 'Bộ 12 biểu mẫu V02', [h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Biểu mẫu', 'Người thực hiện', 'Người xác nhận', 'Phiên bản đang hiệu lực', ''].map(t => h('th', {}, t)))), h('tbody', {}, rows))), files]),
    zone('watch', 'Hướng dẫn, sơ đồ, bìa hồ sơ', others), zone('watch', 'Giải thích thuật ngữ, từ viết tắt', gloss, { collapsed: true }));
}
function realDocs(f) {
  openPanel(`${f.code} — chứng từ thực tế`, async (body, close) => {
    const d = await api('/api/library/docs/' + f.code);
    put(body, d.rows.length ? h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Số chứng từ', 'Ngày', 'Trạng thái', ''].map(t => h('th', {}, t)))), h('tbody', {}, d.rows.map(r => h('tr', {}, h('td', {}, r.code), h('td', {}, String(r.d || '').length === 7 ? r.d : dmy(r.d)), h('td', {}, r.status), h('td', {}, h('a', { href: '#/' + d.route, onclick: close }, d.printable ? 'Xem / in' : 'Xem')))))) : h('p', { class: 'muted' }, d.note || 'Chưa có chứng từ.'));
  });
}

// =====================================================================
// 12 → Nhập chứng từ giấy
// =====================================================================
const FP = { type: 'nhap_kho_vt' };
async function pagePaper(root) {
  const [m, batches] = await Promise.all([api('/api/paper/meta'), api('/api/paper/batches')]);
  const T = m.types[FP.type] || Object.values(m.types)[0];
  const typeSel = h('select', { 'aria-label': 'Loại chứng từ', onchange: (e) => { FP.type = e.target.value; render(); } }, Object.entries(m.types).map(([k, t]) => h('option', { value: k, selected: FP.type === k }, t.label)));
  const conf = batches.filter(b => b.can_confirm);
  const todo = conf.length ? h('table', { class: 'mini cards' }, h('tbody', {}, conf.map(b => h('tr', {}, h('td', {}, h('b', {}, b.code)), h('td', {}, b.type_label), h('td', {}, b.created_by_name), h('td', {}, `${b.total} dòng · lỗi ${b.errors}`), h('td', {}, btn('Đối chiếu', () => batchPanel(b.id), true)))))) : emptyTodo();
  const conv = m.conversion ? h('p', { class: 'small f-decide', style: 'padding:6px' }, `Đã chuyển đổi dữ liệu phương án ${m.conversion.method}, ngày chốt ${dmy(m.conversion.cutoff_date)}${m.conversion.opening_date ? ', tồn đầu kỳ ' + dmy(m.conversion.opening_date) : ''}: chứng từ phát sinh ${m.conversion.method === 'A' ? 'đến hết ngày chốt' : 'trước ngày tồn đầu kỳ'} chỉ lưu lịch sử, không thay đổi số dư.`) : null;
  const canDo = T && T.can_import;
  const doZone = canDo ? zone('do', 'Thực hiện công việc', [h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' },
    btn('Tải mẫu Excel', () => downloadXlsx(`mau-${FP.type}.xlsx`, T.cols.map(c => c[1]), [T.cols.map(c => T.sample[c[0]] == null ? '' : T.sample[c[0]])], 'Mau')),
    btn('+ Nhập trực tiếp một phiếu', () => paperDirectPanel(FP.type, T), true), btn('Nhập bằng tệp Excel', () => paperExcelPanel(FP.type, T), true)),
    h('p', { class: 'muted small' }, 'Mỗi phiếu cần: số phiếu gốc, đơn vị phát hành, ngày giờ phát sinh thực tế, người lập, người giao / nhận, ảnh scan, căn cứ. Phần mềm kiểm tra trùng trước khi ghi; kế toán (khác người nhập) đối chiếu rồi mới ghi chính thức. Người có tên trên chứng từ vẫn tự ký / xác nhận trên ERP — không ký thay.')])
    : zone('do', 'Thực hiện công việc', h('p', { class: 'muted' }, 'Vai trò hiện tại không nhập loại chứng từ này.'));
  const watch = zone('watch', 'Các lô đã nhập', h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Lô', 'Loại', 'Cách nhập', 'Người nhập', 'Số dòng', 'Kết quả', 'Trạng thái / bước tiếp', ''].map(t => h('th', {}, t)))),
    h('tbody', {}, batches.length ? batches.map(b => h('tr', {}, h('td', {}, b.code), h('td', {}, b.type_label), h('td', {}, b.source === 'excel' ? 'Excel' : 'Trực tiếp'), h('td', {}, b.created_by_name), h('td', { class: 'num' }, nf(b.total)),
      h('td', { class: 'small' }, Object.entries(b.counts).map(([k, v]) => `${{ da_ghi: 'đã ghi', loi: 'lỗi', thieu_can_cu: 'thiếu căn cứ', lich_su: 'lịch sử', hop_le: 'hợp lệ', trung: 'trùng', huy: 'hủy' }[k] || k}: ${v}`).join(' · ')),
      h('td', { class: 'small' }, b.status_label, b.next_step ? h('div', { class: 'muted' }, b.next_step) : null), h('td', {}, btn('Xem', () => batchPanel(b.id)))))
      : h('tr', {}, h('td', { colspan: 8, class: 'muted' }, 'Chưa có lô nào.'))))));
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Nhập chứng từ giấy vào ERP')), missionBar(m.mission), h('div', { class: 'filters' }, typeSel), conv),
    zone('todo', 'Việc cần tôi xử lý', todo, { count: conf.length }), doZone, watch, zone('watch', 'Sổ chứng từ giấy (đã ghi / lịch sử)', h('div', {}, btn('Mở sổ chứng từ giấy', () => registryPanel())), { collapsed: true }));
}
function previewTable(rows, pv, cols) {
  return h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Dòng', 'Số phiếu', 'Kết quả kiểm tra'].map(t => h('th', {}, t)))),
    h('tbody', {}, pv.rows.map((x, i) => h('tr', {}, h('td', { class: 'num' }, x.row_no), h('td', {}, rows[i].so_phieu || '—'),
      h('td', { class: x.errors.length ? 'f-warn wrap small' : x.history ? 'f-ro small' : x.basis !== 'du' ? 'f-decide small' : 'f-done small' }, x.errors.length ? x.errors.join('; ') : x.history ? 'Hợp lệ — trước ngày chốt chuyển đổi: chỉ lưu lịch sử' : x.basis !== 'du' ? 'Thiếu căn cứ — lưu, chưa ghi chính thức' : 'Hợp lệ', x.warnings && x.warnings.length ? h('div', { class: 'f-decide' }, 'Lưu ý: ' + x.warnings.join('; ')) : null))))));
}
function paperDirectPanel(type, T) {
  openPanel('Nhập trực tiếp: ' + T.label, (body, close) => {
    const f = h('form', { class: 'form-grid' }, ...T.cols.map(([k, l]) => k === 'can_cu' ? field(l.replace(' *', ''), select(k, [['du', 'Đủ căn cứ (đủ chữ ký, thông tin)'], ['thieu_chu_ky', 'Thiếu chữ ký'], ['thieu_thong_tin', 'Thiếu thông tin']], 'du')) : fieldH(l, h('input', { name: k, placeholder: T.sample[k] == null ? '' : String(T.sample[k]) }))),
      h('div', { style: 'grid-column:1/-1' }, h('div', { id: 'pv' })), h('div', { style: 'display:flex;gap:6px;align-items:flex-end' }, h('button', { class: 'btn', type: 'button', onclick: async () => { const row = Object.fromEntries(new FormData(f)); const pv = await api('/api/paper/preview', { method: 'POST', body: { doc_type: type, rows: [row] } }); put(f.querySelector('#pv'), previewTable([row], pv)); } }, 'Kiểm tra'),
        h('button', { class: 'btn primary', type: 'submit' }, 'Lưu, chờ đối chiếu')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const row = Object.fromEntries(new FormData(f)); const r = await tx(f.querySelector('button[type=submit]'), '/api/paper/batches', { doc_type: type, source: 'truc_tiep', rows: [row] }, (o) => `Đã lưu ${o.code}${o.errors ? ' — có lỗi, xem chi tiết' : ' — chờ kế toán đối chiếu'}`); if (r) { close(); render(); } });
    put(body, f);
  });
}
function paperExcelPanel(type, T) {
  openPanel('Nhập bằng tệp Excel: ' + T.label, (body, close) => {
    const file = h('input', { type: 'file', accept: '.xlsx,.csv', 'aria-label': 'Chọn tệp Excel' }), out = h('div', {});
    let rows = [], pv = null;
    file.addEventListener('change', async () => {
      try {
        rows = await readSheetObjects(file.files[0], T.cols);
        if (!rows.length) return put(out, h('p', { class: 'f-warn' }, 'Tệp không có dòng dữ liệu (dòng đầu là tiêu đề theo mẫu).'));
        pv = await api('/api/paper/preview', { method: 'POST', body: { doc_type: type, rows } });
        put(out, h('p', {}, `${rows.length} dòng · hợp lệ ${pv.ok} · lỗi ${pv.error_rows}`), previewTable(rows, pv),
          h('div', { style: 'display:flex;gap:6px;margin-top:6px' }, pv.error_rows ? btn('Tải danh sách lỗi để sửa', () => downloadXlsx('loi-' + file.files[0].name.replace(/\.(xlsx|csv)$/i, '') + '.xlsx', ['Dòng', ...T.cols.map(c => c[1]), 'Lỗi'], pv.rows.filter(x => x.errors.length).map(x => [x.row_no, ...T.cols.map(c => rows[x.row_no - 1][c[0]] || ''), x.errors.join('; ')]), 'Loi')) : null,
            btn(`Lưu ${rows.length} dòng, chờ đối chiếu`, async (e) => { if (await tx(e.currentTarget, '/api/paper/batches', { doc_type: type, source: 'excel', file_name: file.files[0].name, rows }, (o) => `Đã lưu ${o.code} — dòng lỗi không được ghi`)) { close(); render(); } }, true)));
      } catch (err) { put(out, h('p', { class: 'f-warn' }, err.message)); }
    });
    put(body, h('p', { class: 'muted small' }, 'Dùng đúng mẫu Excel (bấm "Tải mẫu Excel"). Phần mềm xem trước, báo lỗi từng dòng (mã vật tư, đơn vị tính, số lượng, trùng số phiếu…); chưa ghi gì cho tới khi bạn lưu và kế toán đối chiếu.'), file, out);
  });
}
function batchPanel(id) {
  openPanel('Lô chứng từ giấy', async (body, close) => {
    const b = await api('/api/paper/batches/' + id);
    const rows = h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Dòng', 'Số phiếu', 'Đơn vị phát hành', 'Phát sinh', 'Căn cứ', 'Kết quả', 'Chứng từ ERP', ''].map(t => h('th', {}, t)))),
      h('tbody', {}, b.rows.map(r => h('tr', {}, h('td', { class: 'num' }, r.row_no), h('td', {}, r.paper_no || '—'), h('td', {}, r.issuer || '—'), h('td', {}, String(r.occurred_at || '').replace('T', ' ').slice(0, 16)), h('td', { class: r.basis === 'du' ? '' : 'f-decide' }, { du: 'Đủ', thieu_chu_ky: 'Thiếu chữ ký', thieu_thong_tin: 'Thiếu thông tin' }[r.basis] || '—', r.missing_note ? h('div', { class: 'muted small' }, r.missing_note) : null),
        h('td', { class: { da_ghi: 'f-done', loi: 'f-warn', trung: 'f-warn', thieu_can_cu: 'f-decide', lich_su: 'f-ro' }[r.status] || '' }, { da_ghi: 'Đã ghi', loi: 'Lỗi', trung: 'Trùng — không ghi', thieu_can_cu: 'Thiếu căn cứ', lich_su: 'Chỉ lưu lịch sử', hop_le: 'Hợp lệ, chờ đối chiếu', huy: 'Hủy' }[r.status], (r.errors || []).length ? h('div', { class: 'small' }, r.errors.join('; ')) : null),
        h('td', {}, r.ref_code || '—'), h('td', {}, r.status === 'thieu_can_cu' && b.created_by === state.me.user.id ? btn('Bổ sung căn cứ', async (e) => { const scan = prompt('Đường dẫn bản scan đã bổ sung:'); const note = scan && prompt('Nội dung đã bổ sung:'); if (scan && note && await tx(e.currentTarget, `/api/paper/rows/${r.id}/basis`, { scan_url: scan, note }, 'Đã bổ sung — chờ đối chiếu lại')) { close(); batchPanel(id); } }) : null))))));
    put(body, h('p', {}, `${b.code} · ${b.type_label} · người nhập ${b.created_by_name} · ${b.status_label}${b.reconciler ? ' · đối chiếu: ' + b.reconciler : ''}`), b.next_step ? h('p', { class: 'muted small' }, 'Bước tiếp theo: ' + b.next_step) : null, rows,
      b.can_confirm ? h('div', { style: 'margin-top:8px' }, btn('Đã đối chiếu với bản gốc — ghi chính thức', async (e) => { const r = await tx(e.currentTarget, `/api/paper/batches/${id}/confirm`, {}, (o) => `Đã ghi ${o.posted} dòng${o.skipped.length ? ', bỏ qua dòng ' + o.skipped.join(', ') : ''}`); if (r) { close(); render(); } }, true)) : null,
      b.can_cancel ? btn('Hủy lô', async (e) => { if (await tx(e.currentTarget, `/api/paper/batches/${id}/cancel`, {}, 'Đã hủy lô')) { close(); render(); } }) : null);
  });
}
function registryPanel() {
  openPanel('Sổ chứng từ giấy', async (body) => {
    const rows = await api('/api/paper/registry');
    put(body, h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Loại', 'Số phiếu', 'Đơn vị phát hành', 'Phát sinh', 'Chứng từ ERP', 'Căn cứ', 'Người nhập', 'Người đối chiếu', 'Trạng thái'].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(p => h('tr', {}, h('td', {}, p.doc_type), h('td', {}, p.paper_no), h('td', {}, p.issuer || '—'), h('td', {}, String(p.occurred_at || p.paper_date || '').replace('T', ' ').slice(0, 16)), h('td', {}, p.ref_code || (p.history_only ? 'Lịch sử' : '—')), h('td', {}, p.basis_label), h('td', {}, p.entered_by_name), h('td', {}, p.reconciler || '—'), h('td', {}, p.history_only ? 'Chỉ lưu lịch sử' : p.status === 'da_doi_chieu' ? 'Đã đối chiếu' : 'Nhập trên chức năng')))))));
  });
}

// =====================================================================
// 12 → Chuyển đổi dữ liệu tại ngày chốt
// =====================================================================
async function pageConversion(root) {
  const d = await api('/api/conversion');
  const cur = d.list.find(x => x.status !== 'huy');
  const det = cur ? await api('/api/conversion/' + cur.id) : null;
  const todo = [];
  if (det && det.can_decide) todo.push(h('div', {}, `Phê duyệt ${det.code} (${det.status_label}) `, btn('Phê duyệt', async (e) => { const r = await tx(e.currentTarget, `/api/conversion/${det.id}/decide`, {}, 'Đã phê duyệt'); if (r) render(); }, true), ' ', btn('Trả lại', async (e) => { const note = prompt('Lý do:'); if (note && await tx(e.currentTarget, `/api/conversion/${det.id}/decide`, { decision: 'tra_lai', note }, 'Đã trả lại')) render(); })));
  if (det && det.can_submit) todo.push(h('div', {}, 'Nhập số thực tế, giải trình chênh lệch rồi gửi duyệt ', btn('Gửi duyệt', async (e) => { if (await tx(e.currentTarget, `/api/conversion/${det.id}/submit`, {}, 'Đã gửi duyệt')) render(); }, true)));
  if (det && det.can_reconcile) todo.push(h('div', {}, 'Phương án B: lập đối chiếu tại ngày chốt ', btn('Lập đối chiếu tại ngày chốt', async (e) => { if (await tx(e.currentTarget, `/api/conversion/${det.id}/reconcile`, {}, 'Đã lập — nhập số thực tế tại ngày chốt')) render(); }, true),
    ' ', btn('Gửi duyệt đối chiếu', async (e) => { if (await tx(e.currentTarget, `/api/conversion/${det.id}/submit`, {}, 'Đã gửi duyệt')) render(); })));
  const create = !cur && d.can_create ? zone('do', 'Thực hiện công việc', (() => {
    const f = h('form', { class: 'form-grid' }, field('Phương án', select('method', [['A', 'A (ưu tiên theo quyết định giám đốc) — Nhập số dư thực tế tại ngày chốt; chứng từ trước ngày chốt chỉ lưu lịch sử'], ['B', 'B (dự phòng) — Nhập tồn đầu kỳ tại ngày trước đó, ghi lần lượt giao dịch đến ngày chốt']], 'A')),
      fieldH('Ngày chốt chuyển đổi (giám đốc chọn) *', h('input', { name: 'cutoff_date', type: 'date', required: true })), fieldH('Ngày tồn đầu kỳ (phương án B)', h('input', { name: 'opening_date', type: 'date' })), fieldH('Ghi chú', h('input', { name: 'note' })),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Ưu tiên phương án A: nhập số dư thực tế tại ngày chốt, chứng từ trước ngày chốt chỉ lưu lịch sử — không tính trùng tồn kho, tiền công. Ngày chốt chính thức do giám đốc quyết định sau khi nghiệm thu ERP; trong giai đoạn thử chỉ lập phiếu trên môi trường thử. Chỉ một phiếu chuyển đổi, một phương án.'),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu chuyển đổi')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/conversion', Object.fromEntries(new FormData(f)), (o) => 'Đã lập ' + o.code)) render(); });
    return f;
  })()) : null;
  let linesZone = null;
  if (det) {
    const edit = det.can_edit || det.can_reconcile;
    const inputs = [];
    const groups = Object.entries(d.items).map(([k, it]) => {
      const ls = det.lines.filter(l => l.item === k && (det.status === 'da_ap_dung' || det.status === 'cho_duyet_doi_chieu' || det.status === 'hoan_tat' ? true : l.phase === 'mo_dau'));
      if (!ls.length) return null;
      const blank = ls.filter(l => l.must_count && l.counted_qty == null).length;
      return h('details', { open: ls.some(l => l.need_explain) || (edit && blank > 0 && ls.length <= 8) }, h('summary', {}, `${it.label} (${ls.length}) — ${it.how}`, blank ? h('span', { class: 'f-warn small', style: 'margin-left:6px;padding:0 4px' }, `${blank} dòng chưa kiểm kê`) : h('span', { class: 'f-done small', style: 'margin-left:6px;padding:0 4px' }, 'đã kiểm kê đủ')),
        h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Bước', 'Đối tượng', 'Số ERP (trước)', 'Số thực tế', 'Tình trạng kiểm kê', 'Chênh', 'Giải trình', 'Số ERP sau áp dụng'].map(t => h('th', {}, t)))),
        h('tbody', {}, ls.map(l => { const canEdit = edit && ((det.can_edit && l.phase === 'mo_dau') || (det.can_reconcile && l.phase === 'doi_chieu')) && l.must_count;
          // Ô trống = chưa kiểm kê (khác số 0); "Đã kiểm đếm, khớp" = số thực tế bằng số ERP
          const ci = h('input', { type: 'number', step: 'any', value: l.counted_qty == null || l.matched ? '' : l.counted_qty, placeholder: l.matched ? 'Khớp ' + nf(l.system_qty) : 'Chưa kiểm kê', class: 'f-user', disabled: !canEdit, 'aria-label': 'Số thực tế ' + l.label });
          const mk = h('input', { type: 'checkbox', checked: !!l.matched, disabled: !canEdit, 'aria-label': 'Đã kiểm đếm, khớp ' + l.label });
          mk.addEventListener('change', () => { ci.disabled = mk.checked || !canEdit; if (mk.checked) ci.value = ''; });
          if (l.matched) ci.disabled = true;
          const ei = h('input', { value: l.explanation || '', disabled: !canEdit, 'aria-label': 'Giải trình ' + l.label });
          if (canEdit) inputs.push({ id: l.id, ci, ei, mk });
          const st = !l.must_count ? h('span', { class: 'small muted' }, 'Tự tính') : l.count_state === 'chua_kiem_ke' ? h('span', { class: 'small f-warn' }, 'Chưa kiểm kê') : h('span', { class: 'small f-done' }, (l.count_state === 'khop' ? 'Đã kiểm đếm, khớp' : 'Đã nhập số thực tế') + (l.counted_by_name ? ' · ' + l.counted_by_name : ''));
          return h('tr', {}, h('td', { class: 'small' }, l.phase === 'mo_dau' ? (det.method === 'A' ? 'Ngày chốt' : 'Đầu kỳ') : 'Đối chiếu ngày chốt'), h('td', { class: 'wrap' }, l.label), h('td', { class: 'num f-auto' }, nf(l.system_qty) + ' ' + (l.unit || '')),
            h('td', {}, ci, h('label', { class: 'small', style: 'display:flex;gap:4px;align-items:center;margin-top:2px' }, mk, 'Đã kiểm đếm, khớp')), h('td', {}, st),
            h('td', { class: 'num ' + (l.need_explain ? 'f-warn' : 'f-auto') }, l.diff == null ? '—' : nf(l.diff)), h('td', {}, ei), h('td', { class: 'num ' + (l.after_now == null ? '' : l.match_after ? 'f-done' : 'f-warn') }, l.after_now == null ? '—' : nf(l.after_now))); }))));
    }).filter(Boolean);
    const save = inputs.length ? btn('Lưu số thực tế và giải trình', async (e) => { if (await tx(e.currentTarget, `/api/conversion/${det.id}/lines`, { lines: inputs.map(x => ({ id: x.id, matched: x.mk.checked, counted_qty: x.mk.checked ? null : x.ci.value, explanation: x.ei.value })) }, 'Đã lưu')) render(); }, true) : null;
    linesZone = zone(edit ? 'do' : 'watch', `${det.code} · phương án ${det.method} · ngày chốt ${dmy(det.cutoff_date)}${det.opening_date ? ' · đầu kỳ ' + dmy(det.opening_date) : ''} · ${det.status_label}`,
      [h('p', { class: 'muted small' }, 'Ô số thực tế để trống = CHƯA KIỂM KÊ (khác số 0). Nhập số thực tế — kể cả 0 — hoặc đánh dấu "Đã kiểm đếm, khớp". Còn dòng chưa kiểm kê thì không gửi duyệt được. Cột "Số ERP (trước)" là số phần mềm tại ngày; "Số ERP sau áp dụng" phải bằng số thực tế đã duyệt. Tồn kho vật tư có chênh lệch: xử lý qua phiếu kiểm kê chuyển đổi (04 → Lô vật tư theo trạng thái).'), save, ...groups, save, colorLegend()]);
  }
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Chuyển đổi dữ liệu tại ngày chốt')), missionBar(d.mission), d.param_cutoff ? h('p', { class: 'small' }, 'Thông số ngày chốt chuyển đổi đang hiệu lực (giữ vật tư chưa xác nhận chất lượng): ' + dmy(d.param_cutoff)) : null),
    zone('todo', 'Việc cần tôi xử lý', todo.length ? todo : emptyTodo(), { count: todo.length }), create, linesZone,
    zone('watch', 'Lịch sử chuyển đổi', h('ul', {}, d.list.map(x => h('li', {}, `${x.code} · phương án ${x.method} · ${x.status_label} · lập: ${x.created_by_name}${x.approved_by_name ? ' · duyệt: ' + x.approved_by_name : ''}`))), { collapsed: true }));
}
