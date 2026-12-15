'use strict';
// V2.12 đợt 3 — Giao diện giao nhận vật tư theo người giữ: 04 → Vật tư theo người giữ; 02 → Yêu cầu cấp vật tư (khung BM-02 và phiếu giao nhận nội bộ);
// đối chiếu cuối ngày (BM-05), xác nhận tồn trước ngày áp dụng, trả nhà cung cấp và đối soát công nợ.
// Dùng chung h(), api(), toast(), state, field(), select(), put(), render() (app.js / modules.js); nf, dmy, tx, openPanel, section, canDo (production.js); btn, fieldH (v28.js); DOSSIER_COLOR, mlotPanel (iqc.js).

const LEVEL = { kho: ['Quản lý kho', 'xanh_la'], quan_ly: ['Quản lý nhóm sản xuất trục, thẻo', 'vang'], ql_phao: ['Quản lý sản xuất phao', 'vang'], nhan_vien: ['Nhân viên sản xuất', 'xanh_duong'], khac: ['Người khác đang giữ', 'xam'] };
const CUS_KIND = { cap_phat: 'Cấp cho nhân viên (BM-02)', tra_ql: 'Trả quản lý nhóm', dieu_chuyen: 'Điều chuyển', thu_hoi: 'Thu hồi', kho_giao: 'Kho giao (BM-01A)', tra_kho: 'Trả về kho' };
const CUS_ST = { cho_giao_xac_nhan: ['Chờ người giao xác nhận', 'lot-wait'], cho_nhan: ['Chờ ký nhận', 'lot-wait'], da_nhan: ['Đã nhận đủ', 'lot-ok'], nhan_thieu: ['Có chênh lệch', 'lot-hold'], tu_choi: ['Bị từ chối', 'lot-hold'], huy: ['Đã hủy', 'lot-off'], cho_duyet_thu_hoi: ['Chờ duyệt biên bản thu hồi (vắng mặt)', 'lot-wait'] };
const personIco = (lv) => { const c = DOSSIER_COLOR[(LEVEL[lv] || LEVEL.khac)[1]]; return h('span', { class: 'role-ico', style: `background:${c}`, 'aria-hidden': 'true' }, '👤'); };
const isMgrUI = () => canDo('accept') || canDo('check');

// ---------------- 04 → Vật tư theo người giữ ----------------
async function pageHolders(root) {
  const [d, recons, absences] = await Promise.all([api('/api/custody/holdings'), api('/api/custody/recons').catch(() => []), api('/api/custody/absences').catch(() => [])]);
  const own = state.me.role === 'nhan_vien';
  const groups = Object.keys(LEVEL).map(lv => [lv, d.people.filter(p => p.level === lv)]).filter(([, l]) => l.length);
  const card = (p) => h('button', { type: 'button', class: 'holder', onclick: () => personPanel(p.user_id), style: `border-left:5px solid ${DOSSIER_COLOR[(LEVEL[p.level] || LEVEL.khac)[1]]}` },
    h('div', {}, personIco(p.level), ' ', h('b', {}, p.name), p.active ? null : h('span', { class: 'pill lot-hold', style: 'margin-left:6px' }, 'Đã nghỉ việc')),
    h('div', { class: 'muted small' }, `${p.lines} dòng vật tư đang giữ · tổng ${nf(p.total)}`));
  const pendRecon = recons.filter(r => r.can_confirm || r.can_resolve);
  put(root,
    own ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Vật tư tôi đang giữ'), h('div', { class: 'actions' }, btn('Đối chiếu cuối ngày (BM-05)', () => reconPanel(), true), btn('Hồ sơ vật tư của tôi', () => personPanel(d.me)))),
      h('p', { class: 'muted small' }, 'Không bắt buộc trả hết vật tư cuối ngày: số còn giữ được chuyển sang ngày sau. Đối chiếu để xác nhận số thực tế.')) : null,
    !own && d.totals.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Vật tư ở đâu — tổng chưa tiêu hao'), h('span', { class: 'muted small' }, 'Kho + đang bàn giao + chênh lệch chưa xử lý + người đang giữ. Bàn giao chỉ đổi người giữ, không trừ tồn lần nữa.')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Tại kho', 'Đang bàn giao', 'Chênh lệch chưa xử lý', 'Người đang giữ', 'Tổng chưa tiêu hao', 'Đã đưa vào sản xuất'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, d.totals.map(t => h('tr', {}, h('td', { 'data-label': 'Vật tư' }, h('b', {}, t.code), ' ', t.name), h('td', { class: 'num', 'data-label': 'Kho' }, nf(t.kho)), h('td', { class: 'num', 'data-label': 'Đang giao' }, nf(t.transit)),
          h('td', { class: 'num', 'data-label': 'Chênh lệch' }, t.diff ? h('b', { style: 'color:#B42318' }, nf(t.diff)) : '0'), h('td', { class: 'num', 'data-label': 'Người giữ' }, nf(t.persons)), h('td', { class: 'num', 'data-label': 'Tổng' }, h('b', {}, `${nf(t.unconsumed)} ${t.unit}`)), h('td', { class: 'num', 'data-label': 'Đã dùng' }, nf(t.used)))))))) : null,
    !own ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, personIco('kho'), ' Quản lý kho — tồn tại kho')),
      d.kho.length ? h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Kho', 'Thủ kho', 'Vật tư', 'Tại kho', 'Đang giao chưa ký', 'Đang giữ do chất lượng'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, d.kho.flatMap(w => w.items.map(i => { const t = d.totals.find(x => x.material_id === i.material_id) || {}; return h('tr', {}, h('td', {}, w.code), h('td', {}, w.keeper_name || '—'), h('td', {}, t.code || i.material_id), h('td', { class: 'num' }, nf(i.in_store)), h('td', { class: 'num' }, nf(i.giving)), h('td', { class: 'num' }, nf(i.held_qc))); }))))) : h('p', { class: 'empty' }, 'Chưa có.')) : null,
    groups.map(([lv, list]) => h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, personIco(lv), ' ', LEVEL[lv][0]), h('span', { class: 'muted small' }, 'Bấm vào từng người để xem vật tư, chứng từ và lệnh liên quan')),
      h('div', { class: 'holders' }, list.map(card)))),
    d.transit.length ? section('Đang bàn giao, chưa ký nhận', ['Phiếu', 'Loại', 'Lệnh', 'Vật tư', 'Số lượng', 'Người giao → người nhận', 'Từ lúc'], d.transit.map(t => [t.code, CUS_KIND[t.kind] || t.kind, t.order_code || '—', t.material_code, nf(t.qty), `${t.from_name || '—'} → ${t.to_name || '—'}`, dmy((t.at || '').slice(0, 10))])) : null,
    d.diffs.length ? section('Chênh lệch giao nhận chưa xử lý', ['Phiếu', 'Lệnh', 'Vật tư', 'Chênh lệch', 'Người giao → người nhận', ''], d.diffs.map(t => [t.code, t.order_code || '—', t.material_code, `${t.qty > 0 ? 'Thiếu' : 'Thừa'} ${nf(Math.abs(t.qty))} ${t.unit}`, `${t.from_name} → ${t.to_name}`,
      t.can_resolve ? btn('Xử lý chênh lệch', () => resolvePanel(t), true) : t.source === 'stock_move' ? h('span', { class: 'muted small' }, 'Kho xử lý ở 02 → Yêu cầu cấp vật tư') : ''])) : null,
    absenceSection(absences, d.people, own),
    pendRecon.length || own ? section('Đối chiếu vật tư cuối ngày (BM-05)', ['Mã', 'Ngày', 'Người đối chiếu', 'Chênh lệch chưa rõ', 'Trạng thái', ''], recons.slice(0, 30).map(r => [r.code, dmy(r.work_date), r.user_name, r.unresolved ? h('b', { style: 'color:#B42318' }, nf(r.unresolved)) : '0',
      { cho_ql_xac_nhan: 'Chờ quản lý xác nhận', da_xac_nhan: r.unresolved && !r.resolved_by ? 'Đã xác nhận · chênh lệch chưa xử lý' : 'Đã xác nhận', tra_lai: 'Bị trả lại' }[r.status],
      h('div', { class: 'actions' }, btn('Xem', () => reconView(r)), r.can_confirm ? btn('Xác nhận', async (e) => { if (await tx(e.currentTarget, `/api/custody/recons/${r.id}/confirm`, {}, 'Đã xác nhận đối chiếu')) render(); }, true) : null,
        r.can_confirm ? btn('Trả lại', async (e) => { const note = prompt('Lý do trả lại:'); if (note && await tx(e.currentTarget, `/api/custody/recons/${r.id}/confirm`, { decision: 'tra_lai', note }, 'Đã trả lại')) render(); }) : null,
        r.can_resolve ? btn('Xử lý chênh lệch', async (e) => { const note = prompt('Kết quả xác minh (không tự trừ tiền công):'); if (note && await tx(e.currentTarget, `/api/custody/recons/${r.id}/resolve`, { note }, 'Đã ghi nhận')) render(); }) : null)])) : null);
}

// Nghỉ làm còn giữ vật tư: số dư chuyển tiếp, đối chiếu khi trở lại (V2.12.4 mục 1.4)
function absenceSection(list, people, own) {
  const open = list.filter(a => !a.returned_at && a.status === 'hieu_luc');
  const add = () => openPanel('Ghi nhận nhân viên nghỉ làm', async (body, close) => {
    const ppl = await api('/api/people');
    const f = h('form', { class: 'form-grid' }, field('Nhân viên', select('user_id', ppl.filter(p => p.id !== state.me.user.id).map(p => [p.id, p.full_name]))), fieldH('Từ ngày *', h('input', { name: 'from_date', type: 'date', required: true, value: new Date().toISOString().slice(0, 10) })),
      fieldH('Đến ngày (dự kiến)', h('input', { name: 'to_date', type: 'date' })), fieldH('Lý do *', h('input', { name: 'reason', required: true })),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Vật tư nhân viên đang giữ được theo dõi là số dư chuyển tiếp — không nhắc đối chiếu hằng ngày trong thời gian nghỉ. Khi trở lại làm hoặc khi thu hồi phải đối chiếu.'),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Ghi nhận')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/custody/absences', Object.fromEntries(new FormData(f)), 'Đã ghi nhận nghỉ làm')) { close(); render(); } });
    put(body, f);
  });
  if (own && !open.length) return null;
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Nhân viên nghỉ làm — số dư vật tư chuyển tiếp'), !own && isMgrUI() && state.me.role !== 'qc' ? btn('+ Ghi nhận nghỉ làm', add) : null),
    open.length ? h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Nhân viên', 'Từ ngày', 'Đến ngày', 'Lý do', 'Đang giữ (chuyển tiếp)', ''].map(x => h('th', {}, x)))),
      h('tbody', {}, open.map(a => h('tr', {}, h('td', {}, a.user_name), h('td', {}, dmy(a.from_date)), h('td', {}, a.to_date ? dmy(a.to_date) : '—'), h('td', {}, a.reason), h('td', { class: 'num' }, nf(a.holding)),
        h('td', {}, a.can_return ? btn('Đã trở lại làm', async (e) => { const r = await tx(e.currentTarget, `/api/custody/absences/${a.id}/return`, {}, (x) => 'Đã ghi nhận trở lại — ' + (x.must && x.must.required ? 'cần đối chiếu vật tư hôm nay' : 'không bắt buộc đối chiếu')); if (r) render(); }, true) : null))))))
      : h('p', { class: 'muted small' }, 'Không có nhân viên đang nghỉ làm còn giữ vật tư.'));
}

const resolvePanel = (t) => openPanel('Xử lý chênh lệch · ' + t.code, (body, close) => {
  const f = h('form', { class: 'form-grid' }, field('Kết luận', select('resolution', [['giao_con_giu', 'Người giao còn giữ (giao thiếu thực tế)'], ['nhan_du', 'Người nhận đã nhận đủ (đếm sai)'], ['hao_hut', 'Hao hụt — không tìm thấy']])),
    fieldH('Biên bản / căn cứ *', h('input', { name: 'note', required: true }), 'Xác định trách nhiệm theo căn cứ. Không tự trừ tồn, không tự trừ tiền công.'),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Ghi kết luận')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), `/api/custody/lines/${t.id}/resolve`, Object.fromEntries(new FormData(f)), 'Đã xử lý chênh lệch')) { close(); render(); } });
  put(body, h('p', { class: 'muted small' }, `${t.material_code}: ${t.qty > 0 ? 'thiếu' : 'thừa'} ${nf(Math.abs(t.qty))} ${t.unit} · ${t.from_name} → ${t.to_name}. Người giao và người nhận không tự xử lý.`), f);
});

// Hồ sơ vật tư của một người (lọc theo ngày, lệnh, vật tư, lô)
const personPanel = (uid, q = {}) => openPanel('Hồ sơ vật tư theo người giữ', async (body) => {
  const d = await api(`/api/custody/person/${uid}?` + new URLSearchParams(Object.entries(q).filter(([, v]) => v)));
  const from = h('input', { type: 'date', value: q.from || '' }), to = h('input', { type: 'date', value: q.to || d.to }), lot = h('input', { placeholder: 'mã lô', value: q.lot || '' });
  const ordSel = select('o', [['', 'Mọi lệnh']].concat([...new Map(d.lines.map(l => [l.order_id, l.order_code])).entries()]), q.order_id || ''), matSel = select('m', [['', 'Mọi vật tư']].concat([...new Map(d.lines.map(l => [l.material_id, l.code])).entries()]), q.material_id || '');
  const apply = () => { body.closest('.overlay').remove(); personPanel(uid, { from: from.value, to: to.value, order_id: ordSel.value, material_id: matSel.value, lot: lot.value.trim() }); };
  const me = uid === state.me.user.id, mgr = isMgrUI() && !me;
  put(body,
    h('div', { class: 'toolbar' }, h('div', { class: 'left' }, personIco(d.user.roles.includes('nhan_vien') ? 'nhan_vien' : d.user.roles.includes('quan_ly_xuong') ? 'quan_ly' : 'khac'), ' ', h('strong', { style: 'font-size:17px' }, d.user.name), d.user.active ? null : h('span', { class: 'pill lot-hold', style: 'margin-left:6px' }, 'Đã nghỉ việc')),
      h('div', { class: 'actions' }, me ? btn('Đối chiếu cuối ngày', () => reconPanel(), true) : null, me && d.lines.some(l => l.balance > 0) ? btn('Trả vật tư cho quản lý', () => custodyForm('tra_ql')) : null,
        mgr && d.lines.some(l => l.balance > 0) ? btn('Thu hồi vật tư', () => custodyForm('thu_hoi', { from_user: uid })) : null)),
    h('div', { class: 'form-grid' }, field('Từ ngày', from), field('Đến ngày', to), field('Lệnh sản xuất', ordSel), field('Vật tư', matSel), field('Mã lô', lot), h('div', { style: 'display:flex;align-items:flex-end' }, btn('Lọc', apply, true))),
    section('Vật tư theo lệnh', ['Lệnh', 'Vật tư', 'Mã lô', 'Tồn đầu kỳ', 'Nhận mới', 'Nhận bổ sung', 'Đưa vào sản xuất', 'Đã trả', 'Giao người khác', 'Lỗi / hao hụt', 'Đang giữ'], d.lines.map(l => [l.order_code, `${l.code} · ${l.name}`, (l.lots || []).join(', ') || '—', nf(l.opening), nf(l.received_new), nf(l.received_bs), nf(l.used), nf(l.returned), nf(l.handed_other), nf(l.loss), h('b', {}, `${nf(l.balance)} ${l.unit}`)])),
    section('Sản phẩm dở dang đang giữ', ['Lô', 'Lệnh', 'Số lượng'], d.wip.map(w => [w.code, w.order_code, nf(w.qty)])),
    section('Sản phẩm hoàn thiện chờ quản lý / QC', ['Báo cáo', 'Lệnh', 'Số lượng', 'Trạng thái'], d.wait_qc.map(w => [w.code, w.order_code, nf(w.quantity), REP_STATUS[w.status] || w.status])),
    section('Chênh lệch chưa giải quyết', ['Phiếu', 'Chênh lệch'], d.diffs.map(x => [x.code, nf(x.qty)])),
    section('Chứng từ giao nhận', ['Phiếu', 'Loại', 'Lệnh', 'Người giao → người nhận', 'Ngày', 'Trạng thái'], d.docs.map(x => [x.code, x.kind_label, x.order_code, `${x.from_name} → ${x.to_name}`, dmy(x.created_at.slice(0, 10)), x.status_label])),
    section('Đối chiếu cuối ngày', ['Mã', 'Ngày', 'Trạng thái', 'Chênh lệch chưa rõ'], d.recons.map(r => [r.code, dmy(r.work_date), r.status, nf(r.unresolved)])));
});

// Đối chiếu cuối ngày (BM-05): nhân viên xác nhận số thực tế còn giữ; chênh lệch tách hàng dở / hàng lỗi / mẫu thử / khác / chưa rõ
const reconPanel = () => openPanel('Đối chiếu vật tư cuối ngày (BM-05)', async (body, close) => {
  const d = await api('/api/custody/recon-form');
  if (d.exists) return put(body, h('p', {}, `Hôm nay bạn đã đối chiếu (${d.exists.code}).`));
  if (!d.lines.length) return put(body, h('p', { class: 'empty' }, `Bạn không giữ vật tư nào. ${d.must ? d.must.reason + (d.must.required ? ' — vẫn phải đối chiếu.' : ' — hôm nay không bắt buộc đối chiếu.') : ''}`));
  const num = (v) => h('input', { type: 'number', min: 0, step: 'any', style: 'width:90px', value: v ?? '' });
  const rows = d.lines.map(l => ({ l, c: num(l.book_qty), w: num(0), df: num(0), s: num(0), o: num(0), ex: h('input', { style: 'width:160px', placeholder: 'giải trình' }) }));
  const mustNote = d.must ? h('p', { class: d.must.required ? 'warn' : 'muted small' }, (d.must.required ? 'Bắt buộc đối chiếu hôm nay: ' : 'Không bắt buộc: ') + d.must.reason) : null;
  const f = h('form', {}, h('div', { class: 'scroll' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Lệnh', 'Vật tư', 'Theo sổ', 'Đếm thực tế', 'Trong hàng dở', 'Trong hàng lỗi', 'Mẫu thử', 'Khác', 'Giải trình'].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.l.order_code), h('td', {}, `${r.l.code} · ${r.l.name}`), h('td', { class: 'num' }, `${nf(r.l.book_qty)} ${r.l.unit}`), h('td', {}, r.c), h('td', {}, r.w), h('td', {}, r.df), h('td', {}, r.s), h('td', {}, r.o), h('td', {}, r.ex)))))),
    mustNote, h('p', { class: 'muted small' }, 'Không bắt buộc trả hết vật tư cuối ngày — số còn giữ chuyển sang ngày sau. Chênh lệch chưa rõ nguyên nhân chỉ được ghi nhận để xác minh, không tự trừ tiền công.'),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'submit' }, 'Gửi đối chiếu cho quản lý')));
  f.addEventListener('submit', async (e) => { e.preventDefault();
    const lines = rows.map(r => ({ order_id: r.l.order_id, material_id: r.l.material_id, counted_qty: r.c.value, in_wip: r.w.value, in_defect: r.df.value, in_sample: r.s.value, other: r.o.value, explain: r.ex.value }));
    if (await tx(f.querySelector('button[type=submit]'), '/api/custody/recons', { lines }, (r) => `Đã gửi ${r.code} — chờ quản lý xác nhận`)) { close(); render(); } });
  put(body, f);
});
const reconView = (r) => openPanel('Đối chiếu ' + r.code, (body) => put(body, h('p', { class: 'muted small' }, `${r.user_name} · ngày ${dmy(r.work_date)}${r.manager_name ? ' · quản lý xác nhận: ' + r.manager_name : ''}${r.resolved_note ? ' · xử lý: ' + r.resolved_note : ''}`),
  section('Chi tiết', ['Lệnh', 'Vật tư', 'Theo sổ', 'Đếm', 'Chênh', 'Hàng dở', 'Hàng lỗi', 'Mẫu thử', 'Khác', 'Chưa rõ', 'Giải trình'], r.lines.map(l => [l.order_code, l.code, nf(l.book_qty), nf(l.counted_qty), nf(l.diff), nf(l.in_wip), nf(l.in_defect), nf(l.in_sample), nf(l.other), l.unknown ? h('b', { style: 'color:#B42318' }, nf(l.unknown)) : '0', l.explain || '']))));

// ---------------- 02 → Yêu cầu cấp vật tư: khung BM-02 và phiếu giao nhận nội bộ ----------------
async function custodySection() {
  const docs = await api('/api/custody/docs');
  const recv = (x) => () => openPanel('Ký nhận vật tư · ' + x.code, (body, close) => {
    const mode = select('mode', [['du', 'Nhận đủ'], ['thieu', 'Nhận thiếu / thừa (ghi số thực nhận từng dòng)']].concat(x.source_report_id ? [] : [['tu_choi', 'Từ chối nhận']]));
    const ins = x.lines.map(l => [l, h('input', { type: 'number', min: 0, step: 'any', value: l.qty, style: 'width:100px', 'aria-label': 'Thực nhận ' + l.material_code })]);
    const f = h('form', { class: 'form-grid' }, field('Kết quả kiểm đếm', mode), fieldH('Lý do (bắt buộc khi thiếu / thừa / từ chối)', h('input', { name: 'reason' })),
      h('div', { style: 'grid-column:1/-1' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Mã lô', 'Giao', 'Thực nhận'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, ins.map(([l, i]) => h('tr', {}, h('td', {}, `${l.material_code} · ${l.material_name}`), h('td', {}, l.lot_no || '—'), h('td', { class: 'num' }, `${nf(l.qty)} ${l.unit}`), h('td', {}, i)))))),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Ký nhận')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); v.lines = ins.map(([l, i]) => ({ line_id: l.id, received_qty: Number(i.value) }));
      if (await tx(f.querySelector('button[type=submit]'), `/api/custody/docs/${x.id}/receive`, v, 'Đã ký nhận — bạn chịu trách nhiệm số vật tư thực nhận')) { close(); render(); } });
    put(body, h('p', { class: 'muted small' }, `${x.kind_label} · lệnh ${x.order_code} · ${x.from_name} → ${x.to_name}. Kiểm đếm trước khi ký; người giao không ký thay.`), f);
  });
  const act = (x) => h('div', { class: 'actions' }, x.can_receive ? btn('Ký nhận', recv(x), true) : null,
    x.can_give ? btn('Xác nhận giao', async (e) => { if (await tx(e.currentTarget, `/api/custody/docs/${x.id}/give`, {}, 'Đã xác nhận giao — chờ người nhận ký')) render(); }, true) : null,
    x.status === 'cho_duyet_thu_hoi' && x.created_by !== state.me.user.id && (canDo('approve')) ? btn('Duyệt biên bản thu hồi', async (e) => { const note = prompt(`Biên bản: ${x.condition_note || ''}\nNgười chứng kiến: ${x.witness || ''}\nGhi chú duyệt:`, 'Đã xem biên bản và bằng chứng'); if (note != null && await tx(e.currentTarget, `/api/custody/docs/${x.id}/approve-recall`, { note }, 'Đã duyệt — vật tư chuyển về quản lý nhóm')) render(); }, true) : null,
    x.status === 'cho_duyet_thu_hoi' && x.created_by !== state.me.user.id && (canDo('approve')) ? btn('Không duyệt', async (e) => { const note = prompt('Lý do không duyệt:'); if (note && await tx(e.currentTarget, `/api/custody/docs/${x.id}/approve-recall`, { decision: 'tu_choi', note }, 'Đã ghi nhận')) render(); }) : null,
    x.can_cancel ? btn('Hủy', async (e) => { const reason = prompt('Lý do hủy phiếu ' + x.code + ':'); if (reason && await tx(e.currentTarget, `/api/custody/docs/${x.id}/cancel`, { reason }, 'Đã hủy (phiếu giữ lịch sử)')) render(); }) : null);
  const mgr = isMgrUI() && state.me.role !== 'nhan_vien';
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Giao nhận vật tư nội bộ: quản lý nhóm ↔ nhân viên'),
      h('div', { class: 'actions' }, mgr ? btn('+ Cấp vật tư cho nhân viên (BM-02)', () => custodyForm('cap_phat'), true) : null, mgr ? btn('Điều chuyển giữa nhân viên', () => custodyForm('dieu_chuyen')) : null,
        mgr ? btn('Thu hồi vật tư', () => custodyForm('thu_hoi')) : null, mgr ? btn('Trả vật tư về kho', () => returnStockForm()) : null, btn('Trả vật tư cho quản lý', () => custodyForm('tra_ql')))),
    h('p', { class: 'muted small' }, 'Kho → quản lý nhóm (BM-01A, khung trên) → nhân viên (BM-02). Mỗi phiếu: một người giao, một người nhận, một lệnh. Giao nhận chỉ đổi người giữ — không trừ tồn kho lần nữa, không coi là đã dùng.'),
    docs.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Phiếu', 'Loại', 'Lệnh', 'Người giao → người nhận', 'Vật tư · mã lô · giao → thực nhận', 'Chỉ tiêu', 'Trạng thái', ''].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, docs.slice(0, 60).map(x => h('tr', {}, h('td', { 'data-label': 'Phiếu' }, h('strong', {}, x.code), h('div', { class: 'muted small' }, dmy(x.created_at.slice(0, 10)))), h('td', { 'data-label': 'Loại' }, x.kind_label), h('td', { 'data-label': 'Lệnh' }, x.order_code),
        h('td', { 'data-label': 'Người' }, `${x.from_name} → ${x.to_name}`), h('td', { class: 'wrap', 'data-label': 'Vật tư' }, x.lines.map(l => h('div', { class: 'small' }, `${l.material_code}${l.lot_no ? ' · lô ' + l.lot_no : ''}: ${nf(l.qty)} → ${l.received_qty == null ? '…' : nf(l.received_qty)} ${l.unit}${l.purpose !== 'dinh_muc' ? ' (' + (l.purpose === 'bo_sung' ? 'bổ sung' : 'dự phòng') + ')' : ''}${l.diff_status === 'cho_xu_ly' ? ' — chênh lệch chờ xử lý' : ''}`))),
        h('td', { 'data-label': 'Chỉ tiêu' }, x.target_sets ? `${nf(x.target_sets)} bộ` : '—'), h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'pill ' + CUS_ST[x.status][1] }, CUS_ST[x.status][0])), h('td', { 'data-label': '' }, act(x))))))) : h('p', { class: 'empty' }, 'Chưa có phiếu giao nhận nội bộ.'));
}

// Lập phiếu: cap_phat (BM-02) / tra_ql / dieu_chuyen / thu_hoi
const custodyForm = (kind, pre = {}) => openPanel({ cap_phat: 'Cấp vật tư cho nhân viên (BM-02)', tra_ql: 'Trả vật tư cho quản lý nhóm', dieu_chuyen: 'Điều chuyển vật tư giữa hai nhân viên', thu_hoi: 'Thu hồi vật tư' }[kind], async (body, close) => {
  const [hold, people, wit] = await Promise.all([api('/api/custody/holdings'), api('/api/people').catch(() => []), kind === 'thu_hoi' ? api('/api/custody/witnesses').catch(() => []) : []]);
  const absent = h('input', { type: 'checkbox', name: 'absent', value: '1' }), evid = h('input', { placeholder: 'https://… ảnh kiểm đếm / biên bản ký' });
  const myLines = (await api(`/api/custody/person/${pre.from_user || state.me.user.id}`)).lines.filter(l => l.balance > 0);
  const orders = [...new Map((kind === 'cap_phat' || kind === 'tra_ql' ? myLines : myLines.length ? myLines : []).map(l => [l.order_id, l.order_code])).entries()];
  const oSel = select('order_id', orders.length ? orders : [['', '— Không có lệnh nào đang giữ vật tư —']]);
  const emp = h('select', { name: 'to_user' }), fromSel = h('select', { name: 'from_user' }), tBox = h('div', { style: 'grid-column:1/-1' });
  const sets = h('input', { name: 'target_sets', type: 'number', min: 0 }), boxes = h('input', { type: 'number', min: 0, placeholder: 'hoặc số hộp' }), info = h('div', { class: 'muted small', style: 'grid-column:1/-1' });
  let rows = [];
  const draw = (lines, srcHolding) => {
    rows = lines.map(l => ({ l, q: h('input', { type: 'number', min: 0, step: 'any', style: 'width:100px', value: kind === 'cap_phat' ? Math.min(l.norm_qty || 0, l.holding) || '' : '' }), p: select('p', [['dinh_muc', 'Theo định mức'], ['du_phong', 'Dự phòng'], ['bo_sung', 'Bổ sung']]),
      lot: select('lot', [['', '—']].concat((l.lots || []).map(x => [x, x]))) }));
    put(tBox, rows.length ? h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Vật tư', kind === 'cap_phat' ? 'Định mức' : '', srcHolding, 'Số giao', kind === 'cap_phat' ? 'Mục đích' : '', 'Mã lô'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, `${r.l.code} · ${r.l.name}`), h('td', { class: 'num' }, kind === 'cap_phat' ? nf(r.l.norm_qty) : ''), h('td', { class: 'num' }, `${nf(r.l.holding)} ${r.l.unit}`), h('td', {}, r.q), h('td', {}, kind === 'cap_phat' ? r.p : ''), h('td', {}, r.lot)))))
      : h('p', { class: 'empty' }, 'Không có vật tư đang giữ cho lệnh này.'));
  };
  const load = async () => {
    if (!oSel.value) return draw([], '');
    if (kind === 'cap_phat') {
      const f = await api(`/api/custody/issue-form?order_id=${oSel.value}&user_id=${emp.value || ''}&sets=${sets.value || ''}&boxes=${boxes.value || ''}`);
      if (!emp.options.length) emp.replaceChildren(...f.workers.map(u => h('option', { value: u.id }, u.full_name)));
      if (!sets.value && f.sets) sets.value = f.sets;
      info.textContent = `${f.order.sku_code} · ${f.order.sku_name}${f.order.brand_name ? ' · thương hiệu ' + f.order.brand_name : ''}${f.order.pack_name ? ' · ' + f.order.pack_name : ''} · hạn ${dmy(f.order.due_date)}${f.order.standard ? ' · tiêu chuẩn ' + f.order.standard : ''}${f.task ? ' · phân công ' + f.task.code : ''}. Định mức tự tính theo bảng định mức (BOM) của lệnh; không cấp vượt số bạn đang giữ.`;
      return draw(f.lines.filter(l => l.holding > 0 || l.norm_qty > 0), 'Bạn đang giữ');
    }
    const src = kind === 'tra_ql' ? state.me.user.id : Number(fromSel.value || pre.from_user);
    const p = await api(`/api/custody/person/${src}?order_id=${oSel.value}`);
    draw(p.lines.filter(l => l.balance > 0).map(l => ({ material_id: l.material_id, code: l.code, name: l.name, unit: l.unit, holding: l.balance, lots: l.lots })), 'Người giao đang giữ');
  };
  const workers = people.filter(p => p.id !== state.me.user.id);
  if (kind === 'dieu_chuyen' || kind === 'thu_hoi') fromSel.replaceChildren(...hold.people.filter(p => p.total > 0 && p.user_id !== state.me.user.id).map(p => h('option', { value: p.user_id, selected: p.user_id === pre.from_user }, p.name + (p.active ? '' : ' (đã nghỉ việc)'))));
  if (kind === 'dieu_chuyen') emp.replaceChildren(...workers.map(p => h('option', { value: p.id }, p.full_name)));
  if (kind === 'tra_ql') emp.replaceChildren(h('option', { value: '' }, 'Quản lý đã cấp cho tôi (tự chọn)'), ...workers.map(p => h('option', { value: p.id }, p.full_name)));
  const refreshOrders = async () => { if (kind === 'dieu_chuyen' || kind === 'thu_hoi') { const p = await api(`/api/custody/person/${fromSel.value}`); const os = [...new Map(p.lines.filter(l => l.balance > 0).map(l => [l.order_id, l.order_code])).entries()]; oSel.replaceChildren(...os.map(([k, v]) => h('option', { value: k }, v))); } load(); };
  oSel.addEventListener('change', load); emp.addEventListener('change', load); fromSel.addEventListener('change', refreshOrders);
  boxes.addEventListener('change', () => { sets.value = ''; load(); }); sets.addEventListener('change', load);
  const f = h('form', { class: 'form-grid' }, field('Lệnh sản xuất', oSel),
    kind === 'dieu_chuyen' || kind === 'thu_hoi' ? field('Người giao (đang giữ vật tư)', fromSel) : null,
    kind === 'cap_phat' ? field('Nhân viên nhận', emp) : kind === 'dieu_chuyen' ? field('Nhân viên nhận', emp) : kind === 'tra_ql' ? field('Trả cho', emp) : null,
    kind === 'cap_phat' ? fieldH('Chỉ tiêu (bộ)', sets, 'Giao theo hộp: nhập số hộp, phần mềm đổi ra bộ.') : null, kind === 'cap_phat' ? field('Hoặc số hộp', boxes) : null,
    kind === 'cap_phat' ? field('Thời hạn hoàn thành', h('input', { name: 'due_date', type: 'date' })) : null, info, tBox,
    fieldH(kind === 'cap_phat' ? 'Lý do (khi cấp dư / bổ sung / vượt định mức)' : 'Lý do *', h('input', { name: 'reason' })),
    kind === 'thu_hoi' ? fieldH('Người chứng kiến độc lập *', select('witness_id', wit.map(w => [w.id, `${w.full_name} · ${w.role_label}`])), 'Quản lý kho hoặc kế toán được phân công — khác quản lý nhóm và nhân viên.') : null,
    kind === 'thu_hoi' ? h('label', { style: 'display:flex;gap:6px;align-items:center' }, absent, 'Nhân viên vắng mặt (lập biên bản, trình duyệt)') : null,
    kind === 'thu_hoi' ? fieldH('Tình trạng vật tư khi kiểm đếm (bắt buộc khi vắng mặt)', h('input', { name: 'condition_note' })) : null,
    kind === 'thu_hoi' ? fieldH('Bằng chứng đính kèm (bắt buộc khi vắng mặt)', evid) : null,
    kind === 'thu_hoi' ? h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Nhân viên có mặt: nhân viên tự xác nhận bàn giao. Vắng mặt: giám đốc / người được ủy quyền duyệt biên bản. Không xác nhận thay nhân viên, không khấu trừ lương.') : null,
    fieldH('Số phiếu giấy (nếu có)', h('input', { name: 'paper_no' }), 'Chống nhập trùng phiếu giấy.'),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu')));
  f.addEventListener('submit', async (e) => { e.preventDefault();
    const v = Object.fromEntries(new FormData(f)); v.kind = kind; if (kind === 'thu_hoi') { v.absent = absent.checked; if (evid.value.trim()) v.attachments = [{ kind: 'hinh_anh', title: 'Bằng chứng kiểm đếm thu hồi', url: evid.value.trim() }]; }
    v.lines = rows.filter(r => Number(r.q.value) > 0).map(r => ({ material_id: r.l.material_id, qty: Number(r.q.value), purpose: kind === 'cap_phat' ? r.p.value : 'dinh_muc', norm_qty: kind === 'cap_phat' ? r.l.norm_qty : null, lot_no: r.lot.value }));
    if (await tx(f.querySelector('button[type=submit]'), '/api/custody/docs', v, (r) => `Đã lập ${r.code} — ${r.status === 'cho_nhan' ? 'chờ người nhận ký' : r.status === 'cho_duyet_thu_hoi' ? 'chờ duyệt biên bản thu hồi' : 'chờ người giao xác nhận'}`)) { close(); render(); } });
  put(body, f); if (kind === 'dieu_chuyen' || kind === 'thu_hoi') refreshOrders(); else load();
});
const returnStockForm = () => openPanel('Quản lý nhóm trả vật tư về kho', async (body, close) => {
  const p = await api(`/api/custody/person/${state.me.user.id}`), lines = p.lines.filter(l => l.balance > 0);
  if (!lines.length) return put(body, h('p', { class: 'empty' }, 'Bạn không giữ vật tư nào.'));
  const oSel = select('order_id', [...new Map(lines.map(l => [l.order_id, l.order_code])).entries()]), tb = h('div', { style: 'grid-column:1/-1' }); let rows = [];
  const draw = () => { rows = lines.filter(l => String(l.order_id) === oSel.value).map(l => ({ l, q: h('input', { type: 'number', min: 0, max: l.balance, step: 'any', style: 'width:100px' }), lot: select('lot', [['', '—']].concat((l.lots || []).map(x => [x, x]))) }));
    put(tb, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Đang giữ', 'Trả về kho', 'Mã lô'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, `${r.l.code} · ${r.l.name}`), h('td', { class: 'num' }, `${nf(r.l.balance)} ${r.l.unit}`), h('td', {}, r.q), h('td', {}, r.lot)))))); };
  oSel.addEventListener('change', draw); draw();
  const f = h('form', { class: 'form-grid' }, field('Lệnh sản xuất', oSel), tb, fieldH('Lý do *', h('input', { name: 'reason', required: true }), 'Dư sau sản xuất, kết thúc lệnh…'), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu trả kho')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); v.lines = rows.filter(r => Number(r.q.value) > 0).map(r => ({ material_id: r.l.material_id, qty: Number(r.q.value), lot_no: r.lot.value }));
    if (await tx(f.querySelector('button[type=submit]'), '/api/custody/return-to-stock', v, (r) => `Đã lập ${r.codes.join(', ')} — chờ thủ kho ký số thực nhận`)) { close(); render(); } });
  put(body, h('p', { class: 'muted small' }, 'Thủ kho kiểm đếm và ký số thực nhận; vật tư trở lại đúng lô đã cấp.'), f);
});

// ---------------- 04 → Lô vật tư: xác nhận tồn trước ngày áp dụng; trả nhà cung cấp ----------------
async function stockCountSection() {
  const [f, list] = await Promise.all([api('/api/stock-counts/form'), api('/api/stock-counts')]);
  const canCount = canDo('stock');
  const form = () => openPanel('Kiểm kê xác nhận tồn trước ngày áp dụng', (body, close) => {
    const num = (v) => h('input', { type: 'number', min: 0, step: 'any', style: 'width:90px', value: v ?? 0 });
    const rows = f.lines.map(l => ({ l, c: num(l.book_qty), dat: num(0), wait: num(l.book_qty), bad: num(0), basis: select('b', [['', '—']].concat(Object.entries(f.basis))), ref: h('input', { style: 'width:110px', placeholder: 'số hồ sơ' }), note: h('input', { style: 'width:140px', placeholder: 'giải trình chênh lệch' }) }));
    const g = h('form', {}, h('div', { class: 'scroll' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Theo sổ', 'Đếm thực tế', 'Đủ điều kiện sử dụng', 'Chờ kiểm tra', 'Không đạt', 'Căn cứ', 'Số hồ sơ', 'Giải trình'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, `${r.l.code} · ${r.l.name}`), h('td', { class: 'num' }, `${nf(r.l.book_qty)} ${r.l.unit}`), h('td', {}, r.c), h('td', {}, r.dat), h('td', {}, r.wait), h('td', {}, r.bad), h('td', {}, r.basis), h('td', {}, r.ref), h('td', {}, r.note)))))),
      h('div', { class: 'form-grid' }, fieldH('Số phiếu kiểm kê giấy (nếu có)', h('input', { name: 'paper_no' }))),
      h('p', { class: 'muted small' }, 'Chỉ ghi "đủ điều kiện sử dụng" khi có kết quả QC hợp lệ, hồ sơ chất lượng hoặc kết quả kiểm tra được phê duyệt. Chưa đủ căn cứ → "chờ kiểm tra". Người khác duyệt; lịch sử tồn kho cũ giữ nguyên.'),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'submit' }, 'Gửi duyệt kiểm kê')));
    g.addEventListener('submit', async (e) => { e.preventDefault();
      const lines = rows.map(r => ({ material_id: r.l.id, counted_qty: r.c.value, dat_qty: r.dat.value, cho_kiem_qty: r.wait.value, khong_dat_qty: r.bad.value, basis: r.basis.value, basis_ref: r.ref.value, diff_note: r.note.value }));
      if (await tx(g.querySelector('button[type=submit]'), '/api/stock-counts', { warehouse_id: f.warehouse_id, lines, paper_no: g.querySelector('[name=paper_no]').value }, (r) => `Đã lập ${r.code} — chờ duyệt`)) { close(); render(); } });
    put(body, f.lines.length ? g : h('p', { class: 'empty' }, 'Không còn tồn chưa thuộc lô kiểm tra nào.'));
  });
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Xác nhận tồn vật tư có trước ngày áp dụng'), canCount && f.lines.length ? btn('+ Lập kiểm kê xác nhận', form, true) : null),
    h('p', { class: 'muted small' }, f.cutoff ? `Ngày chốt chuyển đổi: ${dmy(f.cutoff)}${f.cutoff_active ? ' — đã áp dụng: tồn chưa xác nhận chất lượng đang bị giữ, không cấp phát.' : ' — chưa đến ngày.'}` : 'Giám đốc chưa duyệt ngày chốt chuyển đổi (05 → Thông số kiểm soát). Trước ngày chốt, tồn cũ vẫn cấp phát như hiện nay.',
      ` Đang có ${f.lines.length} mã vật tư còn tồn chưa xác nhận.`),
    section('Phiếu kiểm kê xác nhận', ['Mã', 'Kho', 'Ngày', 'Dòng', 'Người lập', 'Trạng thái', ''], list.map(k => [k.code, k.warehouse_code, dmy(k.count_date), k.lines.map(l => `${l.code}: đếm ${nf(l.counted_qty)} (đạt ${nf(l.dat_qty)} · chờ ${nf(l.cho_kiem_qty)} · không đạt ${nf(l.khong_dat_qty)})`).join('; '), k.created_by_name,
      { cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', tra_lai: 'Bị trả lại' }[k.status], k.can_decide ? h('div', { class: 'actions' }, btn('Duyệt', async (e) => { if (await tx(e.currentTarget, `/api/stock-counts/${k.id}/decide`, {}, 'Đã duyệt — tạo lô tồn chuyển đổi')) render(); }, true),
        btn('Trả lại', async (e) => { const reason = prompt('Lý do:'); if (reason && await tx(e.currentTarget, `/api/stock-counts/${k.id}/decide`, { decision: 'tra_lai', reason }, 'Đã trả lại')) render(); })) : '']), 'Lập bởi thủ kho, người khác duyệt'));
}
async function supplierReturnsSection() {
  const rows = await api('/api/supplier-returns');
  const settle = (r) => () => openPanel('Đối soát trả hàng · ' + r.code, (body, close) => {
    const out = select('outcome', [['giam_cong_no', 'Trừ công nợ phải trả'], ['da_hoan_tien', 'Đã nhận hoàn tiền'], ['da_doi_hang', 'Đã nhận hàng đổi'], ['cho_hoan_tien', 'Chuyển sang: chờ hoàn tiền'], ['cho_doi_hang', 'Chuyển sang: chờ đổi hàng'], ['cho_ncc_xac_nhan', 'Chuyển sang: chờ NCC xác nhận']], r.settlement === 'cho_ncc_xac_nhan' ? 'giam_cong_no' : r.settlement);
    const f = h('form', { class: 'form-grid' }, field('Kết quả đối soát', out), fieldH('Số chứng từ đối soát *', h('input', { name: 'doc_ref' }), 'Biên bản / xác nhận của nhà cung cấp / chứng từ hoàn tiền.'), fieldH('Ghi chú *', h('input', { name: 'note' })), fieldH('Phiếu nhập hàng đổi', h('input', { name: 'replace_ref' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Ghi đối soát')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), `/api/supplier-returns/${r.id}/settle`, Object.fromEntries(new FormData(f)), 'Đã ghi đối soát')) { close(); render(); } });
    put(body, h('p', { class: 'muted small' }, `${r.material_code} · lô ${r.lot_no} · ${nf(r.qty)} ${r.unit} · ${r.supplier_name || ''}. Công nợ chỉ điều chỉnh một lần khi kế toán xác nhận có căn cứ; không ghi trùng khi đối chiếu MISA.`), f);
  });
  return section('Trả nhà cung cấp — đối soát công nợ', ['Mã', 'Lô · vật tư', 'Số lượng', 'Nhà cung cấp', 'Hình thức', 'Giá trị', 'Trạng thái', ''], rows.map(r => [r.code, `${r.lot_no} · ${r.material_code}`, `${nf(r.qty)} ${r.unit}`, r.supplier_name || '—', r.settlement_label, r.value == null ? '—' : fmtMoney(r.value),
    r.status_label + (r.settle_note ? ' · ' + r.settle_note : ''), r.can_settle ? btn('Đối soát', settle(r), true) : '']), 'Phiếu xuất trả hàng do thủ kho lập ở lô vật tư; kế toán xác nhận công nợ');
}
