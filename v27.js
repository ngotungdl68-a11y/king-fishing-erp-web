'use strict';
// V2.7 — Giao diện: báo cáo theo bộ (sổ vật tư nhân viên), vật tư phụ theo chu kỳ, 4 trạng thái bán thành phẩm, đóng hộp, nhập kho theo hộp, tiền công.
// Dùng chung h(), api(), put(), field(), select(), nf(), dmy(), tx(), openPanel(), canDo(), section(), state, render từ các file khác (chỉ gọi khi chạy).

const r3 = (x) => Math.round(x * 1000) / 1000;
const today = () => new Date().toISOString().slice(0, 10);

// ---------- Báo cáo theo bộ: vật tư chưa dùng / đang giữ / trả lại / hao hụt so với số đang giữ trong sổ ----------
function reportMaterialsBox() {
  const box = h('div', { class: 'card-sub', style: 'grid-column:1/-1' });
  let rows = [];
  const load = async (orderId, stageId) => {
    if (!orderId || !stageId) { box.replaceChildren(); rows = []; return null; }
    let d; try { d = await api(`/api/production/report-form?order_id=${orderId}&stage_id=${stageId}`); } catch { box.replaceChildren(); return null; }
    rows = d.materials.filter(m => m.balance > 0);
    if (!rows.length) { put(box, h('p', { class: 'muted small' }, 'Công đoạn này không có vật tư theo định mức trong sổ của bạn. Vật tư phụ (keo, dây dù…) quản lý theo chu kỳ, không cần nhập theo bộ.')); return d; }
    put(box, h('div', { class: 'muted small', style: 'margin-bottom:6px' }, 'Vật tư đang giữ của bạn cho lệnh này. Bỏ trống = dùng đúng định mức. Chỉ nhập khi còn lại, trả lại hoặc hao hụt.'),
      h('div', { class: 'scroll' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Đang giữ', 'Định mức / bộ', 'Chưa dùng', 'Còn giữ ở bàn', 'Trả lại kho', 'Hao hụt'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rows.map(m => h('tr', { 'data-mat': m.material_id }, h('td', {}, `${m.code} · ${m.name}`), h('td', { class: 'num' }, `${nf(m.balance)} ${m.unit}`), h('td', { class: 'num' }, `${nf(m.per_set)} ${m.unit}`),
          ...['unused', 'held', 'returned', 'loss'].map(k => h('td', {}, h('input', { name: 'm_' + k, type: 'number', min: 0, step: 'any', style: 'width:90px', 'aria-label': k + ' ' + m.code })))))))));
    return d;
  };
  const collect = () => [...box.querySelectorAll('tr[data-mat]')].map(tr => {
    const v = (k) => tr.querySelector(`[name=m_${k}]`).value;
    if (['unused', 'held', 'returned', 'loss'].every(k => v(k) === '')) return null;
    return { material_id: Number(tr.dataset.mat), unused: v('unused'), held: v('held'), returned: v('returned'), loss: v('loss') };
  }).filter(Boolean);
  return { el: box, load, collect };
}

// ---------- Chuyển ca / chuyển ngày cho lô bán thành phẩm (không đổi số lượng, không sinh tiền công) ----------
const carryPanel = (l, after) => () => openPanel('Làm tiếp ca / ngày sau · ' + l.code, (body, close) => {
  const g = h('form', { class: 'form-grid' }, field('Ngày làm tiếp', h('input', { name: 'carry_date', type: 'date', value: today(), required: true })), field('Ca', select('carry_shift', [['Ca 1', 'Ca 1'], ['Ca 2', 'Ca 2'], ['Ca 3', 'Ca 3']])),
    field('Ghi chú', h('input', { name: 'note' })), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Ghi nhận')));
  g.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(g.querySelector('button[type=submit]'), `/api/production/wip-lots/${l.id}/carry`, Object.fromEntries(new FormData(g)), 'Đã ghi nhận làm tiếp')) { close(); (after || render)(); } });
  put(body, h('p', { class: 'muted small' }, `${l.order_code} · ${nf(l.qty)} ${l.unit || 'bộ'} đang dở. Lô giữ nguyên số lượng, người thực hiện và lịch sử; không tính thêm tiền công.`), g);
});

// ---------- Đóng hộp: gom bộ đạt QC (cùng lệnh, cùng quy cách) từ nhiều người ----------
const packingPanel = (orderId, after) => openPanel('Đóng hộp thành phẩm', async (body, close) => {
  const d = await api(`/api/production/orders/${orderId}/pack-sources`);
  if (!d.spec) return put(body, h('p', { class: 'empty' }, `Lệnh ${d.order} không có quy cách đóng gói.`));
  const size = d.spec.sets_per_pack;
  const boxes = h('input', { name: 'boxes_full', type: 'number', min: 0, step: 1, value: d.full_packs }), partial = h('input', { name: 'partial_sets', type: 'number', min: 0, max: size - 1, value: 0 });
  const reason = h('input', { name: 'partial_reason', placeholder: 'VD: cuối lệnh' }), info = h('div', { class: 'muted small', style: 'grid-column:1/-1' });
  const pk = d.packaging.map(p => [p, h('input', { type: 'number', min: 0, step: 'any', style: 'width:100px', 'aria-label': 'Bao bì ' + p.code })]);
  const upd = () => {
    const b = Number(boxes.value || 0), p = Number(partial.value || 0), sets = b * size + p, packs = b + (p > 0 ? 1 : 0);
    for (const [x, inp] of pk) inp.placeholder = nf(r3(x.per_pack * packs));
    info.textContent = d.full_only
      ? `${nf(b)} hộp × ${size} = ${nf(sets)} bộ · đang chờ đóng ${nf(d.total)} bộ · còn ${nf(Math.max(0, r3(d.total - sets)))} bộ lẻ giữ lại chờ ghép hộp sau${sets > d.total ? ' — VƯỢT số đang chờ' : ''}`
      : `${nf(b)} hộp × ${size} + ${nf(p)} bộ lẻ = ${nf(sets)} bộ · đang chờ đóng ${nf(d.total)} bộ${sets > d.total ? ' — VƯỢT số đang chờ' : ''}`;
    info.style.color = sets > d.total ? 'var(--red)' : '';
  };
  boxes.addEventListener('input', upd); partial.addEventListener('input', upd); upd();
  const g = h('form', { class: 'form-grid' }, field(`Số hộp đủ (${size} bộ/hộp)`, boxes),
    d.full_only ? fieldH('Bộ lẻ', h('input', { value: 'Không đóng hộp lẻ', disabled: true }), 'Thẻo chỉ đóng hộp đủ bộ. Bộ lẻ đạt QC ở lại mục Quản lý bán thành phẩm, đã tính tiền công, chờ ghép hộp.') : field('Bộ lẻ (hộp chưa đủ)', partial),
    d.full_only ? null : field('Lý do hộp lẻ', reason), info,
    pk.length ? h('div', { style: 'grid-column:1/-1' }, h('div', { class: 'muted small' }, 'Bao bì thực dùng (bỏ trống = đúng theo số hộp)'),
      h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' }, pk.map(([x, inp]) => h('label', {}, `${x.code} (${x.unit})`, inp)))) : null,
    field('Giải trình bao bì (nếu lệch)', h('input', { name: 'packaging_note' })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu đóng hộp')));
  g.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = { order_id: orderId, ...Object.fromEntries(new FormData(g)), packaging: pk.filter(([, i]) => i.value !== '').map(([x, i]) => ({ material_id: x.material_id, qty: Number(i.value) })) };
    if (await tx(g.querySelector('button[type=submit]'), '/api/production/packings', b, r => `Đã lập ${r.code}: ${nf(r.sets)} bộ / ${nf(r.packs)} hộp, chờ đề nghị nhập kho`)) { close(); (after || render)(); }
  });
  put(body, h('p', { class: 'muted small' }, `${d.order} · ${d.spec.name}. Hệ thống lấy bộ từ các lô cũ trước, giữ tên người thực hiện từng lô. Chỉ gom bộ cùng lệnh (cùng SKU, quy cách, chủ hàng).`),
    section('Bộ đạt QC chờ đóng hộp', ['Lô', 'Người thực hiện', 'Người giữ', 'Số bộ', 'Từ ngày'], d.lots.map(l => [l.code, l.performer_name || '—', l.holder_name || '—', nf(l.qty), dmy(l.created_at.slice(0, 10))])), g);
});

// ---------- 4 trạng thái bán thành phẩm + đóng hộp (đặt trong mục Quản lý bán thành phẩm) ----------
async function wipPhasesCards() {
  const [p, packs] = await Promise.all([api('/api/production/wip-phases'), api('/api/production/packings')]);
  const cancel = (k) => async (e) => { const why = prompt('Lý do hủy phiếu đóng hộp:'); if (!why) return; if (await tx(e.currentTarget, `/api/production/packings/${k.id}/cancel`, { reason: why }, 'Đã hủy, bộ trả về chờ đóng hộp')) render(); };
  return [
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Bán thành phẩm theo trạng thái'), h('span', { class: 'muted small' }, 'Bộ chờ đóng hộp chưa phải thành phẩm bán được; chỉ hộp được kho xác nhận mới vào tồn kho')),
      h('div', { class: 'kpis flow' }, [['Đang ở công đoạn', p.cong_doan, 'làm dở, có thể làm tiếp ca sau'], ['Hoàn thiện chờ QC', p.cho_qc, 'báo cáo chờ nghiệm thu'], ['Đạt QC chờ đóng hộp', p.cho_dong_hop, 'chưa bán được'], ['Đã đóng hộp chờ nhập kho', p.cho_nhap, 'chờ kho xác nhận']]
        .map(([l, v, n]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v)), h('small', {}, n))))),
    p.orders.length ? section('Lệnh có bộ đạt QC chờ đóng hộp', ['Lệnh', 'Sản phẩm', 'Quy cách', 'Số bộ chờ', 'Quy đổi', ''], p.orders.map(o => [o.code, o.sku_name, o.spec_name, nf(o.qty),
      `${nf(Math.floor(o.qty / o.sets_per_pack))} hộp${o.qty % o.sets_per_pack ? ' + ' + nf(r3(o.qty % o.sets_per_pack)) + ' bộ lẻ' : ''}`,
      canDo('create') ? h('button', { class: 'btn primary', type: 'button', onclick: () => packingPanel(o.id) }, 'Đóng hộp') : ''])) : null,
    packs.length ? section('Phiếu đóng hộp', ['Phiếu', 'Lệnh', 'Quy cách', 'Hộp', 'Bộ lẻ', 'Tổng bộ', 'Nguồn (người thực hiện)', 'Người đóng', 'Trạng thái', ''], packs.slice(0, 30).map(k => [k.code, k.order_code, k.spec_name, nf(k.boxes_full),
      k.partial_sets ? h('span', { title: k.partial_reason || '' }, nf(k.partial_sets)) : '—', nf(k.sets_total), h('span', { class: 'small' }, k.sources.map(s => `${s.performer_name || '—'}: ${nf(s.qty)}`).join(' · ') || '—'), k.packer_name,
      h('span', {}, k.status_label, k.packaging_flag ? h('span', { class: 'risk nguy_co', title: k.packaging_note || '' }, 'Lệch bao bì') : null, k.pack_qc && k.status === 'cho_nhap' ? h('div', { class: 'small' }, h('a', { href: '#/qc-thanh-pham', onclick: () => { qf.view = 'board'; qf.bucket = k.pack_qc === 'dat' ? 'du_dk_nhap_kho' : 'cho_kiem_dong_goi'; } }, ({ cho_kiem: 'Chờ kiểm tra đóng gói', khong_dat: 'Đóng gói không đạt — sửa bao bì', cho_kiem_lai: 'Chờ kiểm lại đóng gói', dat: 'Đóng gói đạt' })[k.pack_qc])) : null),
      k.status === 'cho_nhap' && canDo('accept') ? h('button', { class: 'btn', type: 'button', onclick: cancel(k) }, 'Hủy') : ''])) : null
  ];
}

// ---------- Vật tư phụ theo chu kỳ (đặt trong mục Yêu cầu cấp vật tư) ----------
async function cyclesCards() {
  const [d, people] = await Promise.all([api('/api/production/consumable-cycles'), canDo('stock') ? api('/api/production/workers') : []]);
  const issue = canDo('stock') && d.materials.length ? (() => {
    const f = h('form', { class: 'form-grid' }, field('Vật tư phụ', select('material_id', d.materials.map(m => [m.id, `${m.code} · ${m.name} (${m.unit})`]))), field('Số lượng cấp', h('input', { name: 'qty', type: 'number', min: 0, step: 'any', required: true })),
      field('Số lô', h('input', { name: 'lot_no' })), field('Người nhận (ký nhận)', select('receiver_id', people.filter(u => u.id !== state.me.user.id).map(u => [u.id, u.full_name]))),
      field('Ngày bắt đầu dùng', h('input', { name: 'start_date', type: 'date', value: today() })), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Cấp theo chu kỳ')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/consumable-cycles', Object.fromEntries(new FormData(f)), r => `Đã lập ${r.code} (phiếu ${r.move_code}), chờ người nhận ký`)) render(); });
    return f;
  })() : null;
  const close = (c) => () => openPanel('Kết thúc chu kỳ · ' + c.code, async (body, done) => {
    const [pv, people2] = await Promise.all([api(`/api/production/consumable-cycles/${c.id}/preview`), api('/api/production/workers').catch(() => [])]);
    const g = h('form', { class: 'form-grid' }, field('Ngày kết thúc', h('input', { name: 'end_date', type: 'date', value: today() })),
      field(`Còn lại (${c.unit})`, h('input', { name: 'remaining_qty', type: 'number', min: 0, step: 'any', value: 0 })), field(`Trả lại kho (${c.unit})`, h('input', { name: 'returned_qty', type: 'number', min: 0, step: 'any', value: 0 })),
      field('Sản lượng trong chu kỳ', h('input', { name: 'output_qty', type: 'number', min: 0, placeholder: `Tự tính: ${nf(pv.output_qty)}` })),
      field('Số còn lại', select('carry_over', [['true', 'Chuyển sang chu kỳ mới'], ['false', 'Không chuyển (đã trả hết)']])),
      field('Bàn giao số còn lại cho', select('handover_to', [['', 'Tôi tiếp tục dùng']].concat(people2.filter(u => u.id !== c.receiver_id).map(u => [u.id, u.full_name])))),
      field('Lý do bất thường (nếu có)', h('input', { name: 'abnormal_reason' })), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Kết thúc chu kỳ')));
    g.addEventListener('submit', async (e) => { e.preventDefault(); const b = Object.fromEntries(new FormData(g)); b.carry_over = b.carry_over === 'true';
      if (await tx(g.querySelector('button[type=submit]'), `/api/production/consumable-cycles/${c.id}/close`, b, r => `Tiêu hao ${nf(r.consumed)} ${c.unit} cho ${nf(r.output)} sp${r.rate_per_unit != null ? ` (${nf(r.rate_per_unit)}/sp)` : ''}${r.next_cycle ? ' · chu kỳ mới ' + r.next_cycle : ''}`)) { done(); render(); } });
    put(body, h('p', { class: 'muted small' }, `${c.material_code} · nhận ${nf(c.issued_qty + c.carry_in)} ${c.unit} từ ${dmy(c.start_date)}. Tiêu hao = đã nhận − còn lại − trả lại (không coi số cấp là số đã dùng). Bình quân hiện tại: ${pv.avg_rate ? nf(r3(pv.avg_rate)) + ' ' + c.unit + '/sp' : 'chưa có'}. Vượt 130% bình quân phải ghi lý do; không tự quy trách nhiệm.`), g);
  });
  return [
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Vật tư phụ theo chu kỳ sử dụng'), h('span', { class: 'muted small' }, 'Keo, dây dù… cấp theo chu kỳ (nhiều ngày, nhiều lệnh); không bắt nhập theo từng bộ')),
      issue,
      d.summary.length ? h('div', { class: 'kpis' }, d.summary.map(s => h('div', { class: 'kpi' + (s.abnormal ? ' warn' : '') }, h('span', { class: 'muted small' }, `${s.code} · ${s.cycles} chu kỳ`), h('b', {}, s.rate_per_unit == null ? '—' : `${nf(s.rate_per_unit)} ${s.unit}/sp`),
        h('small', {}, `${s.norm_label}${s.cost_per_unit != null ? ` · ≈ ${nf(s.cost_per_unit)} đ/sp` : ''}`)))) : null),
    section('Các chu kỳ', ['Chu kỳ', 'Vật tư / lô', 'Người cấp → nhận', 'Từ – đến', 'Nhận', 'Còn / trả', 'Sản lượng', 'Tiêu hao / sp', 'Trạng thái', ''], d.rows.map(c => [c.code, `${c.material_code}${c.lot_no ? ' · ' + c.lot_no : ''}`, `${c.giver_name} → ${c.receiver_name}`,
      `${dmy(c.start_date)} – ${c.end_date ? dmy(c.end_date) : '…'}`, `${nf(c.issued_qty)}${c.carry_in ? ' + ' + nf(c.carry_in) + ' chuyển' : ''} ${c.unit}`, c.status === 'da_ket_thuc' ? `${nf(c.remaining_qty)} / ${nf(c.returned_qty)}` : '—',
      c.output_qty == null ? '—' : nf(c.output_qty), c.rate_per_unit == null ? '—' : h('span', { class: c.abnormal ? 'risk qua_han' : '', title: c.abnormal_reason || '' }, `${nf(r3(c.rate_per_unit))}${c.avg_rate ? ' (bq ' + nf(c.avg_rate) + ')' : ''}`),
      c.need_confirm ? 'Chờ người nhận xác nhận bàn giao' : c.status_label,
      c.can_confirm ? h('button', { class: 'btn primary', type: 'button', onclick: async (e) => { if (await tx(e.currentTarget, `/api/production/consumable-cycles/${c.id}/confirm`, {}, 'Đã xác nhận nhận bàn giao')) render(); } }, 'Xác nhận nhận')
        : c.can_close ? h('button', { class: 'btn', type: 'button', onclick: close(c) }, 'Kết thúc') : '']))
  ];
}

// ---------- Quy cách đóng gói của SKU (đặt trong trang SKU/BOM) ----------
async function packSpecsCard(k) {
  const list = await api('/api/production/pack-specs?sku_id=' + k.id);
  const f = h('form', { class: 'form-grid' }, field('Số bộ / hộp', h('input', { name: 'sets_per_pack', type: 'number', min: 1, step: 1, required: true })), field('Tên quy cách', h('input', { name: 'name', placeholder: 'VD: Hộp 10 bộ' })),
    field('Đặt làm mặc định', select('is_default', [['', 'Không'], ['1', 'Có']])), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Thêm quy cách')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = Object.fromEntries(new FormData(f)); b.sku_id = k.id; b.is_default = !!b.is_default;
    if (await tx(f.querySelector('button[type=submit]'), '/api/production/pack-specs', b, 'Đã thêm quy cách')) render(); });
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `Đơn vị & quy cách đóng gói · ${k.code}`), h('span', { class: 'muted small' }, `Đơn vị sản xuất: ${k.unit}. Định mức BOM tính theo 1 ${k.unit}; bao bì tính theo 1 hộp. Quy đổi ${k.unit} ↔ hộp tự động.`)),
    list.length ? h('div', { style: 'padding:0 14px 10px' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Mã', 'Tên', `Số ${k.unit} / hộp`, 'Mặc định'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, list.map(p => h('tr', {}, h('td', {}, p.code), h('td', {}, p.name), h('td', { class: 'num' }, nf(p.sets_per_pack)), h('td', {}, p.is_default ? '✓' : '')))))) : h('p', { class: 'muted small', style: 'padding:0 14px' }, 'Sản phẩm này không đóng hộp (nhập kho theo đơn vị sản xuất).'),
    canDo('manage_catalog') ? f : null);
}

// ---------- 08. Sản lượng & Tiền công ----------
const lbf = { status: '', from: '', to: '' };
async function pageLabor(root) {
  const m = await meta();
  const [d, rates] = await Promise.all([api('/api/production/labor?' + new URLSearchParams(Object.entries(lbf).filter(([, v]) => v))), api('/api/production/labor-rates')]);
  const set = (k) => (e) => { lbf[k] = e.target.value; render(); };
  const decide = (e0, ok) => async (ev) => {
    const note = ok ? '' : prompt('Lý do chưa duyệt (bắt buộc). Không tự trừ tiền khi chưa xác minh:'); if (!ok && !note) return;
    if (await tx(ev.currentTarget, `/api/production/labor/${e0.id}/decide`, { decision: ok ? 'duyet' : 'tu_choi', note }, ok ? 'Đã duyệt' : 'Đã ghi chưa duyệt')) render();
  };
  const approveRate = (r) => async (e) => { if (await tx(e.currentTarget, `/api/production/labor-rates/${r.id}/approve`, {}, 'Đã duyệt đơn giá')) render(); };
  const rateForm = canDo('accept') || canDo('check') ? (() => {
    const actSel = select('activity', [['cong_doan', 'Công đoạn'], ['dong_hop', 'Đóng hộp']]), stg = h('select', { name: 'stage_id' }), pg = select('product_group', [['theo', 'Thẻo'], ['truc', 'Trục'], ['phao', 'Phao']]);
    const fill = () => stg.replaceChildren(...m.stages.filter(s => s.product_group === pg.value).map(s => h('option', { value: s.id }, `${s.seq}. ${s.name}`)));
    pg.addEventListener('change', fill); fill();
    const f = h('form', { class: 'form-grid' }, field('Nhóm sản phẩm', pg), field('Loại', actSel), field('Công đoạn', stg), field('Đơn giá (đ/bộ)', h('input', { name: 'price', type: 'number', min: 0, required: true })), field('Hiệu lực từ', h('input', { name: 'valid_from', type: 'date', value: today() })), field('Ghi chú', h('input', { name: 'note' })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Đề xuất đơn giá')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/production/labor-rates', Object.fromEntries(new FormData(f)), 'Đã đề xuất, chờ người khác duyệt')) render(); });
    return f;
  })() : null;
  const theo = rates.filter(r => r.product_group === 'theo' && r.status === 'da_duyet').reduce((a, r) => a + r.per_set, 0);
  const ST = { cho_duyet: ['Chờ nghiệm thu', 'p1'], da_duyet: ['Đã duyệt', 'ok'], tu_choi: ['Chưa duyệt', 'p0'] };
  put(root,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, state.me.actions.includes('accept') ? 'Tiền công theo sản lượng nghiệm thu' : 'Tiền công của tôi'),
      h('span', { class: 'muted small' }, 'Thẻo: 900đ/bộ hoàn thiện đạt QC (đã gồm buộc, đóng hộp, dán tem), không chờ đủ hộp. Mỗi bộ chỉ ghi công một lần; đóng hộp không tính công lần nữa.')),
      h('div', { class: 'kpis' }, (d.by_user.length ? d.by_user : [{ user_name: state.me.user.full_name, qty: 0, pay: 0, pay_approved: 0, pending: 0 }]).map(u => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, u.user_name),
        h('b', {}, nf(u.pay) + ' đ'), h('small', {}, `đã duyệt ${nf(u.pay_approved)} đ${u.pending ? ' · ' + u.pending + ' dòng chờ' : ''}`))))),
    h('section', { class: 'card filters' }, field('Trạng thái', select('st', [['', 'Tất cả'], ['cho_duyet', 'Chờ nghiệm thu'], ['da_duyet', 'Đã duyệt'], ['tu_choi', 'Chưa duyệt']], lbf.status, { onchange: set('status') })),
      field('Từ ngày', h('input', { type: 'date', value: lbf.from, onchange: set('from') })), field('Đến ngày', h('input', { type: 'date', value: lbf.to, onchange: set('to') }))),
    section('Chi tiết tiền công', ['Ngày', 'Kỳ', 'Nhân viên', 'Lệnh', 'Việc', 'Chứng từ', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Trạng thái', ''], d.rows.map(e => [dmy(e.work_date), e.period.split('-').reverse().join('/'), e.user_name, e.order_code, e.activity, e.source_code, `${nf(e.qty)} ${e.unit}`, nf(r3(e.rate)), nf(e.pay),
      h('span', { class: 'pill ' + ST[e.status][1], title: e.note || '' }, ST[e.status][0]),
      e.can_decide ? h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: decide(e, true) }, 'Duyệt'), h('button', { class: 'btn', type: 'button', onclick: decide(e, false) }, 'Chưa duyệt')) : ''])),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Bảng đơn giá tiền công'), h('span', { class: 'muted small' }, theo ? `Thẻo hiện tại: ${nf(theo)} đ/bộ → hộp 10 bộ = ${nf(theo * 10)} đ, hộp 20 bộ = ${nf(theo * 20)} đ` : 'Đơn giá theo sản phẩm và công đoạn')),
      h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Nhóm / SKU', 'Việc', 'Đơn giá', 'Quy ra / bộ', 'Hiệu lực từ', 'Ghi chú', 'Người đề xuất → duyệt', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rates.map(r => h('tr', { class: r.status === 'ngung' ? 'muted' : '' }, h('td', {}, r.sku_code || ({ theo: 'Thẻo', truc: 'Trục', phao: 'Phao' }[r.product_group] || '')), h('td', {}, r.activity === 'dong_hop' ? 'Đóng hộp' : r.stage_name),
          h('td', { class: 'num' }, `${nf(r.price)} ${r.basis_label}`), h('td', { class: 'num' }, nf(r.per_set)), h('td', {}, r.valid_from ? dmy(r.valid_from) : '—'), h('td', { class: 'wrap' }, r.note || ''), h('td', {}, `${r.created_by_name}${r.approved_by_name ? ' → ' + r.approved_by_name : ''}`),
          h('td', {}, { cho_duyet: 'Chờ duyệt', da_duyet: 'Đang áp dụng', ngung: 'Ngừng' }[r.status]), h('td', {}, r.can_approve ? h('button', { class: 'btn primary', type: 'button', onclick: approveRate(r) }, 'Duyệt') : '')))))),
      rateForm));
}
