'use strict';
// V2.12 đợt 2 — Giao diện kiểm tra vật tư đầu vào (BM-01), lô vật tư theo trạng thái, tiêu chuẩn kiểm tra, thông số kiểm soát, hồ sơ theo vị trí.
// Dùng chung h(), api(), toast(), state, field(), select(), put(), render() (app.js / modules.js); nf, dmy, tx, openPanel, section, canDo (production.js); btn, card, fieldH (v28.js).

const LOT_STATE = { cho_kiem: ['Chờ kiểm tra chất lượng', 'lot-wait'], cho_duyet: ['Đã kiểm, chờ phê duyệt', 'lot-wait'], cho_kiem_lai: ['Chờ kiểm tra lại', 'lot-hold'], cach_ly: ['Cách ly', 'lot-hold'],
  cho_tra: ['Chờ trả nhà cung cấp', 'lot-hold'], het_hieu_luc: ['Hết hiệu lực kiểm tra', 'lot-hold'], dat: ['Đạt chất lượng — được cấp phát', 'lot-ok'], da_dung_het: ['Đã cấp phát hết', 'lot-off'] };
const lotPill = (s) => h('span', { class: 'pill ' + (LOT_STATE[s] || ['', 'lot-off'])[1] }, (LOT_STATE[s] || [s])[0]);
const CONC = { dat: 'Đạt toàn bộ', mot_phan: 'Đạt một phần', khong_dat: 'Không đạt' };
const INSP_ST = { cho_duyet: ['Chờ phê duyệt', 'lot-wait'], da_duyet: ['Đã duyệt', 'lot-ok'], tra_lai: ['Bị trả lại', 'lot-hold'] };
const dt = (s) => s ? `${dmy(s.slice(0, 10))} ${s.slice(11, 16)}` : '';
const q0 = (x) => x ? nf(x) : '—';
// Giải thích từ viết tắt (rê chuột)
const ABBR = { 'BM-01': 'Biểu mẫu 01 — Kiểm tra chất lượng vật tư đầu vào', 'BM-01A': 'Biểu mẫu 01A — Kho bàn giao vật tư cho quản lý nhóm sản xuất', 'BM-02': 'Biểu mẫu 02 — Quản lý nhóm cấp vật tư cho nhân viên',
  QC: 'Kiểm tra chất lượng', NCC: 'Nhà cung cấp', 'ĐVT': 'Đơn vị tính', NVL: 'Nguyên vật liệu', OEM: 'Gia công cho khách hàng (hàng thuộc sở hữu khách)', LSX: 'Lệnh sản xuất' };
const ab = (k) => h('abbr', { title: ABBR[k] || k }, k);

// ---------------- Hồ sơ điện tử theo vị trí (thẻ trên Bảng điều hành) ----------------
const DOSSIER_COLOR = { xanh_la: '#1E7B3C', vang: '#B7791F', xanh_duong: '#1D4ED8', do: '#B42318', xam: '#5B6573' };
function dossierCard(d) {
  if (!d) return null;
  const c = DOSSIER_COLOR[d.color] || '#0B2545';
  return h('section', { class: 'card dossier', style: `border-left:6px solid ${c}` },
    h('div', { class: 'card-head' }, h('h2', {}, h('span', { class: 'role-ico', style: `background:${c}`, 'aria-hidden': 'true' }, '👤'), ` Hồ sơ điện tử — Tập ${d.no} · ${d.name}`),
      h('span', { class: 'muted small' }, 'Tự cập nhật từ chứng từ thật · bấm từng dòng để mở chứng từ')),
    h('ul', { class: 'todo' }, d.items.map(i => h('li', { class: i.count ? '' : 'none' }, h('a', { href: '#/' + i.route }, h('span', {}, i.count ? '☐ ' : '✓ ', i.label), h('b', { style: i.count ? `color:${c}` : '' }, i.count ? nf(i.count) : 'Xong'))))));
}

// ---------------- 04 → Lô vật tư theo trạng thái ----------------
let lotFilter = 'can_xu_ly';
async function pageLots(root) {
  const d = await api('/api/iqc/lots' + (lotFilter ? '?state=' + lotFilter : ''));
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, [['can_xu_ly', 'Cần xử lý'], ['cho_kiem', 'Chờ kiểm tra'], ['cho_duyet', 'Chờ phê duyệt'], ['cach_ly', 'Cách ly'], ['cho_kiem_lai', 'Chờ kiểm tra lại'], ['cho_tra', 'Chờ trả NCC'], ['dat', 'Đạt — được cấp phát'], ['', 'Tất cả']]
    .map(([k, l]) => h('button', { type: 'button', role: 'tab', class: 'tab' + (lotFilter === k ? ' on' : ''), onclick: () => { lotFilter = k; render(); } }, l + (d.counts[k] ? ` (${d.counts[k]})` : ''))));
  put(root,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Lô vật tư theo trạng thái chất lượng'), h('span', { class: 'muted small' }, 'Phiếu nhập đã ký nhận tạo một lô "chờ kiểm tra": đã vào tồn kho nhưng đang giữ, chưa được cấp phát. Kết quả ', ab('BM-01'), ' chỉ chuyển trạng thái, không nhập kho lần hai.')),
      h('div', { class: 'kpis' }, [['Chờ kiểm tra', d.counts.cho_kiem, '#B7791F'], ['Chờ phê duyệt', d.counts.cho_duyet, '#B7791F'], ['Cách ly / chờ kiểm lại', (d.counts.cach_ly || 0) + (d.counts.cho_kiem_lai || 0), '#B42318'], ['Chờ trả NCC', d.counts.cho_tra, '#B42318'], ['Hết hiệu lực kiểm tra', d.counts.het_hieu_luc, '#B42318']]
        .map(([l, v, c]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', { style: v ? 'color:' + c : '' }, nf(v || 0)))))),
    tabs,
    h('section', { class: 'card' }, h('div', { class: 'scroll' }, h('table', { class: 'cards' },
      h('thead', {}, h('tr', {}, ['Mã lô', 'Vật tư', 'Kho · vị trí', 'Nguồn / nhà cung cấp', 'Thực nhận', 'Chờ kiểm', 'Đạt còn cấp được', 'Cách ly · kiểm lại · chờ trả', 'Đã trả · loại · mẫu hủy', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, d.rows.map(l => h('tr', {},
        h('td', { 'data-label': 'Mã lô' }, h('strong', {}, l.lot_no), h('div', { class: 'muted small' }, l.code)),
        h('td', { class: 'wrap', 'data-label': 'Vật tư' }, `${l.material_code} · ${l.material_name}`),
        h('td', { 'data-label': 'Kho' }, l.warehouse_code, l.location ? h('div', { class: 'muted small' }, l.location) : null),
        h('td', { class: 'wrap', 'data-label': 'Nguồn' }, l.source_label, h('div', { class: 'muted small' }, l.owner ? 'Chủ sở hữu: ' + l.owner : l.supplier || '')),
        h('td', { class: 'num', 'data-label': 'Thực nhận' }, `${nf(l.received_qty)} ${l.unit}`, h('div', { class: 'muted small' }, dmy(l.received_at.slice(0, 10)))),
        h('td', { class: 'num', 'data-label': 'Chờ kiểm' }, q0(l.q_cho_kiem)),
        h('td', { class: 'num', 'data-label': 'Đạt còn cấp được' }, h('b', {}, q0(l.usable)), l.expired ? h('div', { class: 'small', style: 'color:#B42318' }, 'hết hiệu lực') : l.qc_valid_until ? h('div', { class: 'muted small' }, 'đến ' + dmy(l.qc_valid_until)) : null),
        h('td', { class: 'num', 'data-label': 'Đang giữ' }, `${q0(l.q_cach_ly)} · ${q0(l.q_cho_kiem_lai)} · ${q0(l.q_cho_tra)}`),
        h('td', { class: 'num', 'data-label': 'Đã ra khỏi kho' }, `${q0(l.q_da_tra)} · ${q0(l.q_loai_bo)} · ${q0(l.q_mau_huy)}`),
        h('td', { 'data-label': 'Trạng thái' }, lotPill(l.state)),
        h('td', { 'data-label': '' }, btn('Chi tiết lô', () => mlotPanel(l.id))))))),
      d.rows.length ? null : h('p', { class: 'empty' }, 'Không có lô vật tư ở trạng thái này.'))));
  // V2.12 đợt 3: xác nhận tồn trước ngày áp dụng; trả nhà cung cấp chờ đối soát
  if (typeof stockCountSection === 'function') root.append(await stockCountSection().catch(e => h('p', { class: 'error' }, e.message)), await supplierReturnsSection().catch(e => h('p', { class: 'error' }, e.message)));
}

const mlotPanel = (id) => openPanel('Lô vật tư', async (body, close) => {
  const d = await api('/api/iqc/lots/' + id), l = d.lot, p = d.perms;
  const info = [['Mã lô vật tư', `${l.lot_no} (${l.code})`], ['Vật tư · quy cách', `${l.material_code} · ${l.material_name}`], ['Đơn vị tính', l.unit], ['Nguồn', l.source_label], ['Nhà cung cấp / kho giao', l.supplier || (l.source === 'chuyen_noi_bo' ? 'Kho hàng kinh doanh nội bộ' : '—')],
    ['Chủ sở hữu (hàng OEM)', l.owner || 'Công ty'], ['Chứng từ liên quan', `${l.move_code}${l.doc_ref ? ' · ' + l.doc_ref : ''}${d.paper ? ' · phiếu giấy ' + d.paper.paper_no : ''}`], ['Số lượng thực nhận', `${nf(l.received_qty)} ${l.unit}`],
    ['Ngày giờ nhận', dt(l.received_at)], ['Người giao → người nhận', `${l.giver_name || '—'} → ${l.receiver_name || '—'}`], ['Kho · vị trí', `${l.warehouse_code}${l.location ? ' · ' + l.location : ''}`], ['Tiêu chuẩn kiểm tra', l.standard_label || 'Chưa có tiêu chuẩn đã duyệt']];
  const act = (action, label, from, max) => btn(label, () => mlotActionPanel(l, action, label, max, () => { close(); mlotPanel(id); render(); }));
  const acts = [
    p.inspect && l.q_cho_kiem > 0 && !l.pending_code ? btn('Lập phiếu BM-01', () => { close(); bm01Panel(l.id, 'lan_dau'); }, true) : null,
    p.inspect && l.q_cho_kiem_lai > 0 && !l.pending_code ? btn('Lập phiếu kiểm tra lại', () => { close(); bm01Panel(l.id, 'kiem_lai'); }, true) : null,
    (p.inspect || p.stock) && l.q_cach_ly > 0 ? act('kiem_lai', 'Chuyển kiểm tra lại', 'cach_ly', l.q_cach_ly) : null,
    (p.inspect || p.approve) && l.q_cach_ly + l.q_cho_kiem_lai > 0 && !['chuyen_noi_bo'].includes(l.source) ? act('cho_tra', 'Đề nghị trả nhà cung cấp', 'cach_ly', l.q_cach_ly + l.q_cho_kiem_lai) : null,
    p.stock && l.q_cho_tra > 0 ? act('tra_ncc', 'Đã trả nhà cung cấp', 'cho_tra', l.q_cho_tra) : null,
    p.approve && l.q_cach_ly + l.q_cho_tra + l.q_cho_kiem_lai > 0 ? act('loai_bo', 'Loại bỏ (tiêu hủy)', 'cach_ly', l.q_cach_ly + l.q_cho_tra + l.q_cho_kiem_lai) : null,
    p.inspect && l.dat_rem > 0 ? act('kiem_lai_dat', 'Kiểm tra lại phần đạt', 'dat', l.dat_rem) : null].filter(Boolean);
  put(body,
    h('div', { class: 'kv' }, info.map(([k, v]) => h('div', {}, h('span', { class: 'muted small' }, k), h('b', {}, v)))),
    h('div', { class: 'kpis' }, [['Chờ kiểm tra', l.q_cho_kiem], ['Đạt — còn cấp được', l.usable], ['Đã cấp phát', l.issued], ['Cách ly', l.q_cach_ly], ['Chờ kiểm lại', l.q_cho_kiem_lai], ['Chờ trả NCC', l.q_cho_tra], ['Đã trả NCC', l.q_da_tra], ['Loại bỏ', l.q_loai_bo], ['Mẫu thử phá hủy', l.q_mau_huy]]
      .map(([k, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, k), h('b', {}, nf(v || 0))))),
    l.pending_code ? h('p', { class: 'muted' }, `Phiếu ${l.pending_code} đang chờ phê duyệt — chưa đổi trạng thái lô.`) : null,
    acts.length ? h('div', { class: 'actions', style: 'margin:8px 0' }, acts) : null,
    section('Phiếu kiểm tra BM-01 của lô', ['Số phiếu', 'Loại', 'Kết luận', 'Đạt · cách ly · chờ trả · loại · mẫu hủy', 'Người kiểm tra', 'Phê duyệt', ''], d.inspections.map(i => [i.code, i.kind === 'kiem_lai' ? 'Kiểm tra lại' : 'Lần đầu', CONC[i.conclusion],
      `${nf(i.q_dat)} · ${nf(i.q_cach_ly)} · ${nf(i.q_cho_tra)} · ${nf(i.q_loai_bo)} · ${nf(i.destroyed_qty)}`, i.inspector_name, h('span', { class: 'pill ' + INSP_ST[i.status][1] }, INSP_ST[i.status][0]), btn('Xem / in', () => bm01View(i.id))])),
    section('Cấp phát từ lô (phiếu kho giao — BM-01A)', ['Phiếu xuất', 'Lệnh sản xuất', 'Yêu cầu cấp', 'Người nhận', 'Số lượng', 'Trạng thái'], d.issues.map(x => [x.code, x.order_code || '—', x.request_code || '—', x.receiver_name || '—', nf(x.qty), (MOVE_STATUS[x.status] || [x.status])[0]])),
    section('Lịch sử lô (không sửa, không xóa)', ['Thời gian', 'Việc', 'Từ → sang', 'Số lượng', 'Chứng từ', 'Người làm', 'Lý do'], d.events.map(e => [dt(e.created_at), e.kind, `${e.from_label || '—'} → ${e.to_label || '—'}`, nf(e.qty), e.ref_code || '—', e.user_name || '—', e.reason || ''])));
});
const mlotActionPanel = (l, action, label, max, done) => openPanel(label + ' · lô ' + l.lot_no, (body, close) => {
  const qty = h('input', { name: 'qty', type: 'number', min: 0, step: 'any', max, value: max, required: true });
  const settle = action === 'tra_ncc' ? fieldH('Hình thức với nhà cung cấp *', select('settlement', [['cho_ncc_xac_nhan', 'Chờ nhà cung cấp xác nhận'], ['giam_cong_no', 'Trả hàng và trừ công nợ'], ['cho_hoan_tien', 'Trả hàng, chờ hoàn tiền'], ['cho_doi_hang', 'Trả hàng, chờ đổi vật tư']]), 'Công nợ chỉ điều chỉnh khi kế toán đối soát có căn cứ (11 → Công nợ phải trả).') : null;
  const f = h('form', { class: 'form-grid' }, fieldH('Số lượng (' + l.unit + ')', qty, `Tối đa ${nf(max)}. Một lô xử lý được từng phần.`), settle,
    fieldH('Lý do / số biên bản *', h('input', { name: 'reason', required: true }), action === 'tra_ncc' ? 'VD: Biên bản trả hàng BB-01; công nợ nhà cung cấp do kế toán điều chỉnh theo biên bản.' : 'Ghi rõ căn cứ để người sau kiểm tra.'),
    fieldH('Vị trí để hàng', h('input', { name: 'location', value: l.location || '' }), 'Hàng cách ly / chờ trả phải để riêng, ghi vị trí.'),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Xác nhận')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f));
    if (await tx(f.querySelector('button[type=submit]'), `/api/iqc/lots/${l.id}/action`, { action, ...v }, (r) => 'Đã ghi nhận' + (r.move_code ? ` · phiếu xuất ${r.move_code}` : '') + (r.return_code ? ` · ${r.return_code} chờ kế toán đối soát` : ''))) { close(); done(); } });
  put(body, h('p', { class: 'muted small' }, action === 'tra_ncc' || action === 'loai_bo' ? 'Phần mềm lập một phiếu xuất đã xác nhận để giảm tồn đúng một lần.' : 'Chỉ chuyển trạng thái, không đổi tồn kho.'), f);
});

// ---------------- 04 → Giao nhận vật tư (BM-01A, BM-02): xem chứng từ của phân hệ 02, không lập lại ----------------
async function pageHandover(root) {
  const rows = await api('/api/production/material-requests');
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Giao nhận vật tư: kho → quản lý nhóm → nhân viên'),
    h('span', { class: 'muted small' }, 'Xem và đối chiếu chứng từ. Lập yêu cầu / giao vật tư tại ', h('a', { href: '#/cap-vat-tu' }, '02 → Yêu cầu cấp vật tư'), '. ', ab('BM-01A'), ' = phiếu kho giao; ', ab('BM-02'), ' (quản lý nhóm cấp cho từng nhân viên) triển khai ở đợt 3.')),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Yêu cầu', 'Lệnh sản xuất', 'Người nhận', 'Vật tư · mã lô · giao → thực nhận', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', { 'data-label': 'Yêu cầu' }, h('strong', {}, r.code), h('div', { class: 'muted small' }, dmy((r.created_at || '').slice(0, 10)))), h('td', { 'data-label': 'Lệnh' }, r.order_code, h('div', { class: 'muted small' }, r.sku_name || '')),
        h('td', { 'data-label': 'Người nhận' }, r.receiver_name || r.created_by_name),
        h('td', { class: 'wrap', 'data-label': 'Vật tư' }, (r.lines || []).map(l => h('div', { class: 'small' }, `${l.material_code}${l.lot_no ? ' · lô ' + l.lot_no : ''}: ${nf(l.requested_qty)} → ${l.move_code ? (l.received_qty != null ? nf(l.received_qty) : 'chờ ký') : 'chưa giao'} ${l.unit}`))),
        h('td', { 'data-label': 'Trạng thái' }, r.status_label || r.status)))))), rows.length ? null : h('p', { class: 'empty' }, 'Chưa có yêu cầu cấp vật tư.')));
}

// ---------------- 05 → Kiểm tra vật tư đầu vào (BM-01) ----------------
async function pageIqc(root) {
  const [lots, insp] = await Promise.all([api('/api/iqc/lots'), api('/api/iqc/inspections')]);
  const p = lots.perms, waiting = lots.rows.filter(l => ['cho_kiem', 'cho_kiem_lai', 'het_hieu_luc'].includes(l.state));
  put(root,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Vật tư chờ kiểm tra đầu vào (', ab('BM-01'), ')'),
      h('span', { class: 'muted small' }, p.inspect ? 'Phiếu tự lấy vật tư, nhà cung cấp, mã lô, số lượng; bạn chỉ nhập kết quả kiểm tra thực tế.' : 'Chỉ vai trò QC lập phiếu. Người ký nhận hàng không tự kiểm tra lô đó.')),
      waiting.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã lô', 'Vật tư', 'Nguồn / NCC', 'Số lượng chờ', 'Nhận lúc', 'Tiêu chuẩn', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, waiting.map(l => h('tr', {}, h('td', { 'data-label': 'Mã lô' }, h('strong', {}, l.lot_no)), h('td', { class: 'wrap', 'data-label': 'Vật tư' }, `${l.material_code} · ${l.material_name}`),
          h('td', { class: 'wrap', 'data-label': 'Nguồn' }, l.source_label, h('div', { class: 'muted small' }, l.owner ? 'Chủ sở hữu: ' + l.owner : l.supplier || '')),
          h('td', { class: 'num', 'data-label': 'Số lượng' }, `${nf(l.state === 'cho_kiem_lai' ? l.q_cho_kiem_lai : l.state === 'het_hieu_luc' ? l.dat_rem : l.q_cho_kiem)} ${l.unit}`), h('td', { 'data-label': 'Nhận lúc' }, dt(l.received_at)),
          h('td', { class: 'wrap', 'data-label': 'Tiêu chuẩn' }, l.standard_label || h('span', { style: 'color:#B42318' }, 'Chưa có tiêu chuẩn đã duyệt')), h('td', { 'data-label': 'Trạng thái' }, lotPill(l.state)),
          h('td', { 'data-label': '' }, h('div', { class: 'actions' }, p.inspect && l.state !== 'het_hieu_luc' ? btn(l.state === 'cho_kiem_lai' ? 'Kiểm tra lại' : 'Lập phiếu BM-01', () => bm01Panel(l.id, l.state === 'cho_kiem_lai' ? 'kiem_lai' : 'lan_dau'), true) : null, btn('Chi tiết lô', () => mlotPanel(l.id))))))))) : h('p', { class: 'empty' }, 'Không có vật tư chờ kiểm tra.')),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phiếu kiểm tra vật tư đầu vào'), h('span', { class: 'muted small' }, 'Người kiểm tra không tự phê duyệt. Chưa duyệt thì lô vẫn đang giữ.')),
      insp.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Số phiếu', 'Lô · vật tư', 'Loại', 'Mẫu kiểm · mẫu hủy', 'Kết luận', 'Đạt · cách ly · chờ trả · loại', 'Phiếu giấy', 'Người kiểm tra', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, insp.map(i => h('tr', {}, h('td', { 'data-label': 'Số phiếu' }, h('strong', {}, i.code), h('div', { class: 'muted small' }, dt(i.inspected_at))), h('td', { class: 'wrap', 'data-label': 'Lô' }, `${i.lot.lot_no} · ${i.lot.material_name}`),
          h('td', { 'data-label': 'Loại' }, i.kind === 'kiem_lai' ? 'Kiểm tra lại' : 'Lần đầu'), h('td', { class: 'num', 'data-label': 'Mẫu' }, `${nf(i.sample_qty)} · ${nf(i.destroyed_qty)}`), h('td', { 'data-label': 'Kết luận' }, CONC[i.conclusion]),
          h('td', { class: 'num', 'data-label': 'Phân loại' }, `${nf(i.q_dat)} · ${nf(i.q_cach_ly)} · ${nf(i.q_cho_tra)} · ${nf(i.q_loai_bo)}`), h('td', { 'data-label': 'Phiếu giấy' }, i.paper_no || '—'), h('td', { 'data-label': 'Người kiểm tra' }, i.inspector_name),
          h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'pill ' + INSP_ST[i.status][1] }, INSP_ST[i.status][0]), i.return_reason ? h('div', { class: 'muted small' }, i.return_reason) : null),
          h('td', { 'data-label': '' }, h('div', { class: 'actions' }, i.can_decide ? btn('Duyệt', async (e) => { if (await tx(e.currentTarget, `/api/iqc/inspections/${i.id}/decide`, {}, 'Đã duyệt — lô đổi trạng thái')) render(); }, true) : null,
            i.can_decide ? btn('Trả lại', async (e) => { const reason = prompt('Lý do trả lại phiếu ' + i.code + ':'); if (reason && await tx(e.currentTarget, `/api/iqc/inspections/${i.id}/decide`, { decision: 'tra_lai', reason }, 'Đã trả lại cho QC')) render(); }) : null,
            btn('Xem / in', () => bm01View(i.id))))))))) : h('p', { class: 'empty' }, 'Chưa có phiếu.')));
}

const fileToData = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
const bm01Panel = (lotId, kind) => openPanel(kind === 'kiem_lai' ? 'Phiếu kiểm tra lại vật tư (BM-01)' : 'Phiếu kiểm tra chất lượng vật tư đầu vào (BM-01)', async (body, close) => {
  const d = await api('/api/iqc/lots/' + lotId), l = d.lot, s = d.standard;
  if (!s) return put(body, h('p', { class: 'error' }, `Chưa có tiêu chuẩn kiểm tra đã duyệt cho ${l.material_code}. Lập ở 05 → Tiêu chuẩn kiểm tra vật tư.`));
  const base = kind === 'kiem_lai' ? l.q_cho_kiem_lai : l.q_cho_kiem;
  const rows = s.criteria.map(c => {
    const val = h('input', { type: 'number', step: 'any', style: 'width:90px', 'aria-label': 'Số đo ' + c.name, placeholder: c.unit || 'số đo' });
    const ok = select('ok_' + c.code, [['', '— chọn —'], ['dat', 'Đạt'], ['khong_dat', 'Không đạt'], ['ka', 'K/A — không áp dụng']]);
    const note = h('input', { style: 'width:150px', placeholder: 'ghi chú', 'aria-label': 'Ghi chú ' + c.name });
    const lim = c.min != null || c.max != null ? `${c.min ?? '…'} – ${c.max ?? '…'} ${c.unit}` : 'Theo mẫu chuẩn';
    val.addEventListener('input', () => { if (val.value !== '' && (c.min != null || c.max != null)) { const v = Number(val.value); ok.value = (c.min == null || v >= c.min) && (c.max == null || v <= c.max) ? 'dat' : 'khong_dat'; } });
    return { c, val, ok, note, tr: h('tr', {}, h('td', { 'data-label': 'Tiêu chí' }, h('b', {}, c.name), c.method ? h('div', { class: 'muted small' }, c.method) : null), h('td', { 'data-label': 'Yêu cầu' }, lim), h('td', { 'data-label': 'Số đo' }, val), h('td', { 'data-label': 'Kết quả' }, ok), h('td', { 'data-label': 'Ghi chú' }, note)) };
  });
  const num = (name, v) => h('input', { name, type: 'number', min: 0, step: 'any', value: v ?? 0 });
  const qDat = num('q_dat', base), qCl = num('q_cach_ly'), qTr = num('q_cho_tra'), qLb = num('q_loai_bo'), sample = num('sample_qty', Math.min(base, 10)), destroyed = num('destroyed_qty');
  const sum = h('div', { class: 'muted small', style: 'grid-column:1/-1' });
  const upd = () => { const t = [qDat, qCl, qTr, qLb, destroyed].reduce((a, x) => a + Number(x.value || 0), 0); sum.textContent = `Đạt + cách ly + chờ trả + loại bỏ + mẫu phá hủy = ${nf(t)} / ${nf(base)} ${l.unit}${Math.abs(t - base) > 1e-9 ? ' — CHƯA KHỚP' : ' — khớp'}`; sum.style.color = Math.abs(t - base) > 1e-9 ? '#B42318' : ''; };
  for (const x of [qDat, qCl, qTr, qLb, destroyed]) x.addEventListener('input', upd);
  destroyed.addEventListener('change', () => { qDat.value = Math.max(0, base - [qCl, qTr, qLb, destroyed].reduce((a, x) => a + Number(x.value || 0), 0)); upd(); }); upd();
  const paper = h('input', { name: 'paper_no', placeholder: 'Bỏ trống nếu lập trực tiếp trên phần mềm' }), paperHint = h('small', { class: 'fhint' }, 'Phiếu giấy đã lập trong thời gian chuyển tiếp: ghi số để chống nhập trùng.');
  paper.addEventListener('change', async () => { if (!paper.value.trim()) return; const r = await api(`/api/paper-docs/check?doc_type=BM-01&paper_no=${encodeURIComponent(paper.value.trim())}`); paperHint.textContent = r.exists ? `Số phiếu này đã nhập ERP (${r.doc.ref_code}) — không nhập lại.` : 'Chưa nhập ERP — hợp lệ.'; paperHint.style.color = r.exists ? '#B42318' : ''; });
  const files = h('input', { type: 'file', multiple: true, accept: 'image/*,video/*,.pdf,.xlsx,.csv' }), link = h('input', { placeholder: 'https://… (video dài, thư mục ảnh)' });
  const f = h('form', { class: 'form-grid' },
    fieldH('Số mẫu kiểm', sample, s.sample_rule || 'Theo tiêu chuẩn của mã vật tư.'), fieldH('Trong đó mẫu thử phá hủy', destroyed, 'Mẫu đã hủy không vào tồn khả dụng; không phải lỗi nhà cung cấp.'),
    fieldH('Đạt — được cấp phát', qDat), fieldH('Cách ly (chờ quyết định)', qCl), fieldH('Chờ trả nhà cung cấp', qTr, l.source === 'chuyen_noi_bo' ? 'Hàng chuyển nội bộ: không trả NCC.' : null), fieldH('Loại bỏ', qLb), sum,
    fieldH('Vị trí để hàng', h('input', { name: 'location', value: l.location || '' }), 'Hàng cách ly để riêng.'), fieldH('Ghi chú / lý do kết luận', h('input', { name: 'note' }), 'Bắt buộc khi kết luận khác với kết quả từng tiêu chí.'),
    h('label', { class: 'fh' }, 'Số phiếu giấy (nếu có)', paper, paperHint), fieldH('Ngày trên phiếu giấy', h('input', { name: 'paper_date', type: 'date' })),
    fieldH('Ảnh, video, số liệu đo', files, 'Mỗi tệp tối đa 3 MB.'), fieldH('Đường dẫn tệp lớn', link),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lưu phiếu BM-01')));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const attachments = [];
    for (const x of files.files) { const kind = x.type.startsWith('image') ? 'hinh_anh' : x.type.startsWith('video') ? 'video' : /sheet|csv/.test(x.type) ? 'so_lieu' : 'tai_lieu'; attachments.push({ kind, title: x.name, data_url: await fileToData(x) }); }
    if (link.value.trim()) attachments.push({ kind: 'tai_lieu', title: 'Đường dẫn', url: link.value.trim() });
    const results = rows.map(r => ({ code: r.c.code, value: r.val.value, ok: r.ok.value || null, note: r.note.value }));
    if (await tx(f.querySelector('button[type=submit]'), '/api/iqc/inspections', { ...v, lot_id: l.id, kind, results, attachments }, (r) => `Đã lập ${r.code} (${CONC[r.conclusion]}) — chờ phê duyệt`)) { close(); render(); }
  });
  put(body,
    h('div', { class: 'kv' }, [['Lô / vật tư', `${l.lot_no} · ${l.material_code} · ${l.material_name}`], ['Nhà cung cấp / nguồn', l.owner ? `${l.source_label} — chủ sở hữu ${l.owner}` : (l.supplier || l.source_label)], ['Chứng từ nhận', `${l.move_code} · ${dt(l.received_at)}`],
      [kind === 'kiem_lai' ? 'Số lượng chờ kiểm lại' : 'Số lượng chờ kiểm', `${nf(base)} ${l.unit}`], ['Tiêu chuẩn áp dụng', `${s.code} v${s.version} · ${s.name}`]].map(([k, v]) => h('div', {}, h('span', { class: 'muted small' }, k), h('b', {}, v)))),
    h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Tiêu chí', 'Yêu cầu theo tiêu chuẩn', 'Số đo', 'Kết quả', 'Ghi chú'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, rows.map(r => r.tr)))),
    h('p', { class: 'muted small' }, 'Có giới hạn số đo: nhập số đo, phần mềm tự đánh giá đạt / không đạt. Không có giới hạn: QC chọn theo mẫu chuẩn.'), f);
});

// Xem / in phiếu BM-01 đã điền số liệu thật
const bm01View = (id) => openPanel('Phiếu BM-01', async (body) => {
  const i = await api('/api/iqc/inspections/' + id), l = i.lot;
  const pr = () => {
    const w = window.open('', '_blank'); if (!w) return toast('Trình duyệt chặn cửa sổ in', true);
    const td = (x) => `<td>${String(x ?? '').replace(/</g, '&lt;')}</td>`;
    w.document.write(`<!doctype html><meta charset="utf-8"><title>${i.code}</title><style>body{font:13px Arial;margin:24px}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #444;padding:4px 6px;text-align:left}h1{font-size:16px}.s{display:flex;justify-content:space-around;margin-top:40px;text-align:center}</style>
      <h1>BM-01 | KIỂM TRA CHẤT LƯỢNG VẬT TƯ ĐẦU VÀO</h1><div>KING FISHING · Số phiếu: <b>${i.code}</b>${i.paper_no ? ' · Phiếu giấy: ' + i.paper_no : ''} · Ngày: ${dt(i.inspected_at)} · ${i.kind === 'kiem_lai' ? 'Kiểm tra lại' : 'Lần đầu'}</div>
      <div>Nguồn: ${l.supplier || l.source_label}${l.owner ? ' · Chủ sở hữu: ' + l.owner : ''} · Phiếu nhập: ${l.move_code} · Tiêu chuẩn: ${i.standard_label}</div>
      <table><tr><th>Mã vật tư / quy cách</th><th>Lô</th><th>ĐVT</th><th>SL kiểm</th><th>Mẫu kiểm</th><th>Mẫu hủy</th><th>Kết luận</th></tr><tr>${td(l.material_code + ' / ' + l.material_name)}${td(l.lot_no)}${td(l.unit)}${td(nf(i.base_qty))}${td(nf(i.sample_qty))}${td(nf(i.destroyed_qty))}${td(CONC[i.conclusion])}</tr></table>
      <table><tr><th>Tiêu chí</th><th>Yêu cầu</th><th>Số đo</th><th>Kết quả</th><th>Ghi chú</th></tr>${i.results.map(r => `<tr>${td(r.name)}${td(r.min != null || r.max != null ? `${r.min ?? '…'} – ${r.max ?? '…'} ${r.unit}` : 'Theo mẫu chuẩn')}${td(r.value ?? '')}${td(r.ok === 'ka' ? 'K/A' : r.ok ? 'Đạt' : 'Không đạt')}${td(r.note)}</tr>`).join('')}</table>
      <div>Phân loại: Đạt ${nf(i.q_dat)} · Cách ly ${nf(i.q_cach_ly)} · Chờ trả NCC ${nf(i.q_cho_tra)} · Loại bỏ ${nf(i.q_loai_bo)} · Mẫu phá hủy ${nf(i.destroyed_qty)} ${l.unit}. ${i.note || ''}</div>
      <div class="s"><div>QC<br><br>${i.inspector_name || ''}</div><div>Thủ kho<br><br>${l.receiver_name || ''}</div><div>Người phê duyệt<br><br>${i.approved_by_name || '(chưa duyệt)'}</div></div>`);
    w.document.close(); w.focus(); w.print();
  };
  put(body, h('div', { class: 'actions' }, btn('In phiếu có số liệu', pr, true)),
    h('div', { class: 'kv' }, [['Số phiếu', i.code], ['Lô · vật tư', `${l.lot_no} · ${l.material_name}`], ['Tiêu chuẩn', i.standard_label], ['Kết luận', CONC[i.conclusion]], ['Người kiểm tra', i.inspector_name], ['Phê duyệt', i.approved_by_name ? `${i.approved_by_name} · ${dt(i.approved_at)}` : INSP_ST[i.status][0]]]
      .map(([k, v]) => h('div', {}, h('span', { class: 'muted small' }, k), h('b', {}, v)))),
    section('Kết quả từng tiêu chí', ['Tiêu chí', 'Số đo', 'Kết quả', 'Ghi chú'], i.results.map(r => [r.name, r.value == null ? '—' : `${r.value} ${r.unit}`, r.ok === 'ka' ? 'K/A' : r.ok ? 'Đạt' : h('b', { style: 'color:#B42318' }, 'Không đạt'), r.note || ''])),
    section('Tệp đính kèm', ['Loại', 'Tên', ''], i.attachments.map(a => [a.kind, a.title, a.url ? h('a', { href: a.url, target: '_blank', rel: 'noopener' }, 'Mở') : btn('Mở', async () => { const x = await api('/api/attachments/' + a.id); const w = window.open(); if (w) w.document.write(x.data_url.startsWith('data:image') ? `<img src="${x.data_url}" style="max-width:100%">` : `<a href="${x.data_url}" download="${a.title}">Tải ${a.title}</a>`); })])));
});

// ---------------- 05 → Tiêu chuẩn kiểm tra vật tư ----------------
async function pageIqcStandards(root, opts = {}) {
  const [all, m] = await Promise.all([api('/api/iqc/standards?category=dau_vao'), api('/api/iqc/meta')]);
  const rows = all.filter(s => (s.category || 'dau_vao') === 'dau_vao');
  const ST = { cho_duyet: ['Chờ duyệt', 'lot-wait'], da_duyet: ['Đang áp dụng', 'lot-ok'], ngung: ['Phiên bản cũ', 'lot-off'], tu_choi: ['Không duyệt', 'lot-hold'] };
  const form = () => openPanel('Lập tiêu chuẩn / phiên bản mới', (body, close) => {
    const scope = select('scope', [['nhom', 'Theo nhóm vật tư'], ['vat_tu', 'Riêng một mã vật tư']]);
    const grp = select('group_name', m.groups.map(g => [g, g])), mat = select('material_id', m.materials.filter(x => x.category !== 'ban_thanh_pham').map(x => [x.id, `${x.code} · ${x.name}`]));
    const gBox = field('Nhóm vật tư', grp), mBox = field('Mã vật tư', mat); mBox.hidden = true;
    scope.addEventListener('change', () => { gBox.hidden = scope.value !== 'nhom'; mBox.hidden = scope.value === 'nhom'; });
    const crit = h('div', { style: 'grid-column:1/-1' }), addC = (c = {}) => crit.append(h('div', { class: 'row crit' }, h('input', { placeholder: 'Tiêu chí *', value: c.name || '', 'data-k': 'name' }), h('input', { placeholder: 'Phương pháp / dụng cụ', value: c.method || '', 'data-k': 'method' }),
      h('input', { placeholder: 'Đơn vị', style: 'width:70px', value: c.unit || '', 'data-k': 'unit' }), h('input', { placeholder: 'Tối thiểu', type: 'number', step: 'any', style: 'width:90px', value: c.min ?? '', 'data-k': 'min' }), h('input', { placeholder: 'Tối đa', type: 'number', step: 'any', style: 'width:90px', value: c.max ?? '', 'data-k': 'max' }),
      h('button', { class: 'btn', type: 'button', onclick: (e) => e.currentTarget.parentElement.remove(), 'aria-label': 'Xóa tiêu chí' }, '×')));
    const codeSel = select('code', [['', '— Tiêu chuẩn mới —']].concat([...new Set(rows.map(r => r.code))].map(c => [c, c + ' (lập phiên bản mới)'])));
    codeSel.addEventListener('change', () => { const s = rows.find(r => r.code === codeSel.value && r.status === 'da_duyet') || rows.find(r => r.code === codeSel.value); crit.replaceChildren(); if (s) { f.name.value = s.name; (s.criteria || []).forEach(addC); if (s.group_name) { scope.value = 'nhom'; grp.value = s.group_name; } } else addC(); });
    addC();
    const f = h('form', { class: 'form-grid' }, field('Mã tiêu chuẩn', codeSel), fieldH('Tên tiêu chuẩn *', h('input', { name: 'name', required: true })), field('Áp dụng', scope), gBox, mBox,
      h('div', { class: 'muted small', style: 'grid-column:1/-1' }, 'Tiêu chí kiểm tra (để trống tối thiểu / tối đa nếu QC đánh giá theo mẫu chuẩn):'), crit, h('div', { style: 'grid-column:1/-1' }, btn('+ Thêm tiêu chí', () => addC())),
      fieldH('Cách lấy mẫu', h('input', { name: 'sample_rule' }), 'VD: 10 mẫu / lô; lô dưới 10 kiểm toàn bộ.'), fieldH('Số mẫu tối thiểu', h('input', { name: 'sample_size', type: 'number', min: 0 })),
      fieldH('Hiệu lực kết quả (ngày)', h('input', { name: 'valid_days', type: 'number', min: 0 }), 'Hết hạn thì phần đạt tạm dừng cấp phát, cần kiểm lại. Trống = không hết hạn.'), fieldH('Ghi chú', h('input', { name: 'note' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Gửi duyệt tiêu chuẩn')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f));
      const criteria = [...crit.querySelectorAll('.crit')].map(r => Object.fromEntries([...r.querySelectorAll('input')].map(i => [i.dataset.k, i.value])));
      if (scope.value === 'nhom') delete v.material_id; else delete v.group_name;
      if (await tx(f.querySelector('button[type=submit]'), '/api/iqc/standards', { ...v, criteria }, (r) => `Đã lập ${r.code} phiên bản ${r.version} — chờ duyệt`)) { close(); render(); } });
    put(body, h('p', { class: 'muted small' }, 'Tiêu chuẩn mới hoặc phiên bản mới phải được người khác phê duyệt mới áp dụng. Phiên bản cũ giữ lại làm lịch sử.'), f);
  });
  put(root, opts.tabs || null, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tiêu chuẩn kiểm tra vật tư đầu vào'), m.perms.standard ? btn('+ Lập tiêu chuẩn / phiên bản mới', form, true) : h('span', { class: 'muted small' }, 'Theo nhóm vật tư hoặc từng mã; không bắt buộc mọi vật tư dùng chung một bộ tiêu chí.'))),
    rows.map(s => h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `${s.code} v${s.version} · ${s.name}`), h('span', {}, h('span', { class: 'pill ' + ST[s.status][1] }, ST[s.status][0]), ' ',
      s.can_decide ? btn('Ban hành', async (e) => { if (await tx(e.currentTarget, `/api/iqc/standards/${s.id}/decide`, {}, 'Đã ban hành — áp dụng cho phiếu mới')) render(); }, true) : null,
      s.can_decide ? btn('Không duyệt', async (e) => { const reason = prompt('Lý do không duyệt:'); if (reason && await tx(e.currentTarget, `/api/iqc/standards/${s.id}/decide`, { decision: 'tu_choi', reason }, 'Đã ghi nhận')) render(); }) : null)),
      h('p', { class: 'muted small' }, `Áp dụng: ${s.material || 'nhóm ' + s.group_name} · Lấy mẫu: ${s.sample_rule || '—'}${s.sample_size ? ' (tối thiểu ' + s.sample_size + ')' : ''} · Hiệu lực kết quả: ${s.valid_days ? s.valid_days + ' ngày' : 'không hết hạn'} · Lập: ${s.created_by_name}${s.approved_by_name ? ' · Duyệt: ' + s.approved_by_name : ''}${s.note ? ' · ' + s.note : ''}`),
      h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Tiêu chí', 'Phương pháp', 'Giới hạn'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, s.criteria.map(c => h('tr', {}, h('td', { 'data-label': 'Tiêu chí' }, c.name), h('td', { 'data-label': 'Phương pháp' }, c.method || '—'), h('td', { 'data-label': 'Giới hạn' }, c.min != null || c.max != null ? `${c.min ?? '…'} – ${c.max ?? '…'} ${c.unit}` : 'Theo mẫu chuẩn')))))))));
}

// ---------------- 05 → Thông số kiểm soát ----------------
async function pageControlParams(root) {
  const [d, m] = await Promise.all([api('/api/control-params'), api('/api/iqc/meta')]);
  const ST = { cho_duyet: ['Chờ giám đốc duyệt', 'lot-wait'], da_duyet: ['Đang áp dụng', 'lot-ok'], ngung: ['Đã thay thế', 'lot-off'], tu_choi: ['Không duyệt', 'lot-hold'] };
  const SCOPE = { chung: 'Toàn công ty', nhom: 'Nhóm sản xuất', san_pham: 'Mã sản phẩm', vat_tu: 'Mã vật tư' }, GRP = { theo: 'Thẻo', truc: 'Trục', phao: 'Phao' };
  const refLabel = (r) => r.scope_type === 'nhom' ? GRP[r.scope_ref] || r.scope_ref : r.scope_type === 'san_pham' ? ((m.skus.find(x => String(x.id) === r.scope_ref) || {}).code || r.scope_ref) : r.scope_type === 'vat_tu' ? ((m.materials.find(x => String(x.id) === r.scope_ref) || {}).code || r.scope_ref) : '';
  const form = () => openPanel('Đề xuất thông số', (body, close) => {
    const key = select('param_key', Object.entries(d.defs).map(([k, x]) => [k, `${x.label}${x.unit ? ' (' + x.unit + ')' : ''}`])), scope = select('scope_type', []), ref = select('scope_ref', []), val = h('input', { name: 'value' });
    const refBox = field('Áp dụng cho', ref);
    const sync = () => { const def = d.defs[key.value]; scope.replaceChildren(...def.scopes.map(s => h('option', { value: s }, SCOPE[s]))); val.type = def.text ? 'text' : 'number'; val.step = 'any'; syncRef(); };
    const syncRef = () => { const t = scope.value; refBox.hidden = t === 'chung';
      ref.replaceChildren(...(t === 'nhom' ? Object.entries(GRP) : t === 'san_pham' ? m.skus.map(x => [x.id, `${x.code} · ${x.name}`]) : t === 'vat_tu' ? m.materials.map(x => [x.id, `${x.code} · ${x.name}`]) : []).map(([k, l]) => h('option', { value: k }, l))); };
    key.addEventListener('change', sync); scope.addEventListener('change', syncRef); sync();
    const f = h('form', { class: 'form-grid' }, field('Thông số', key), field('Phạm vi', scope), refBox, fieldH('Giá trị *', val), fieldH('Hiệu lực từ', h('input', { name: 'valid_from', type: 'date', value: new Date().toISOString().slice(0, 10) })), fieldH('Căn cứ / ghi chú', h('input', { name: 'note' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Gửi duyệt')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); if (d.defs[v.param_key].text) v.value_text = v.value;
      if (await tx(f.querySelector('button[type=submit]'), '/api/control-params', v, (r) => `Đã đề xuất ${r.code} — chờ duyệt`)) { close(); render(); } });
    put(body, h('p', { class: 'muted small' }, 'Thông số chỉ áp dụng sau khi người khác (giám đốc) duyệt. Phạm vi hẹp (mã vật tư / mã sản phẩm) được ưu tiên hơn phạm vi rộng.'), f);
  });
  put(root, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Thông số kiểm soát'), d.perms.param ? btn('+ Đề xuất thông số', form, true) : null),
    h('p', { class: 'muted small' }, 'Ngưỡng cảnh báo và thông số quản lý không cố định trong phần mềm. Phân biệt lỗi vật tư đầu vào với lỗi sản xuất lần đầu. Mẫu thử phá hủy không tính là lỗi của nhân viên. Không tự động trừ tiền công.'),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Thông số', 'Phạm vi', 'Giá trị', 'Hiệu lực từ', 'Người đề xuất · duyệt', 'Ghi chú', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, d.rows.map(r => h('tr', {}, h('td', { 'data-label': 'Mã' }, r.code), h('td', { class: 'wrap', 'data-label': 'Thông số' }, r.label), h('td', { 'data-label': 'Phạm vi' }, SCOPE[r.scope_type] + (r.scope_ref ? ': ' + refLabel(r) : '')),
        h('td', { 'data-label': 'Giá trị' }, h('b', {}, r.value_text || `${nf(r.value)} ${r.unit || ''}`)), h('td', { 'data-label': 'Hiệu lực' }, dmy(r.valid_from)), h('td', { 'data-label': 'Người' }, `${r.created_by_name}${r.approved_by_name ? ' · ' + r.approved_by_name : ''}`),
        h('td', { class: 'wrap', 'data-label': 'Ghi chú' }, r.note || ''), h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'pill ' + ST[r.status][1] }, ST[r.status][0])),
        h('td', { 'data-label': '' }, r.can_decide ? h('div', { class: 'actions' }, btn('Duyệt', async (e) => { if (await tx(e.currentTarget, `/api/control-params/${r.id}/decide`, {}, 'Đã duyệt — áp dụng từ ngày hiệu lực')) render(); }, true),
          btn('Không duyệt', async (e) => { const reason = prompt('Lý do không duyệt:'); if (reason && await tx(e.currentTarget, `/api/control-params/${r.id}/decide`, { decision: 'tu_choi', reason }, 'Đã ghi nhận')) render(); })) : ''))))))));
}
