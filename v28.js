'use strict';
// V2.8 — Giao diện: Danh mục sản xuất (03), Đối tác & Gia công (09), Kế toán & Báo cáo (11) và chuẩn bị kết nối MISA.
// Dùng chung h(), api(), put(), field(), select(), nf(), dmy(), tx(), openPanel(), canDo(), section(), state, render.

const ym = () => new Date().toISOString().slice(0, 7);
const td = () => new Date().toISOString().slice(0, 10);
const money = (v) => v == null ? '—' : nf(Math.round(v)) + ' đ';
const per = (p) => p ? p.split('-').reverse().join('/') : '';
const formObj = (f) => Object.fromEntries(new FormData(f));
const btn = (label, onclick, primary) => h('button', { class: 'btn' + (primary ? ' primary' : ''), type: 'button', onclick }, label);
const submitBtn = (label) => h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, label));
const card = (title, note, ...kids) => h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, title), note ? h('span', { class: 'muted small' }, note) : null), ...kids);
const pad = (...kids) => h('div', { style: 'padding:0 14px 14px' }, ...kids);
// Ô nhập có tên rõ ràng + dòng mô tả nhỏ bên dưới + ví dụ gợi ý trong ô
const fieldH = (label, input, hint, example) => { if (example && input.tagName === 'INPUT') input.placeholder = example; return h('label', { class: 'fh' }, label, input, hint ? h('small', { class: 'fhint' }, hint) : null); };
const isAcc = () => ['account', 'approve', 'lock'].some(a => state.me.actions.includes(a)) || state.me.sensitive;
const linesEditor = (opts, cols) => { // dòng hàng động: [{name,label,type,placeholder}] — type mặc định 'number'
  const box = h('div', { class: 'lines' });
  const inp = (c) => (c.type || 'number') === 'number' ? h('input', { name: c.name, type: 'number', min: 0, step: 'any', required: !!c.required }) : h('input', { name: c.name, type: 'text', autocomplete: 'off', placeholder: c.placeholder || '', required: !!c.required });
  const add = () => box.append(h('div', { class: 'row' }, field(cols.itemLabel, select('item', opts)), ...cols.fields.map(c => field(c.label, inp(c))),
    h('button', { class: 'btn', type: 'button', onclick: (e) => e.currentTarget.parentElement.remove(), 'aria-label': 'Xóa dòng' }, '×')));
  add();
  // Đổi danh sách chọn (VD: đổi nhà cung cấp → chỉ còn mặt hàng của nhà cung cấp đó)
  const setOptions = (o) => { opts = o; for (const sel of box.querySelectorAll('select[name=item]')) { const v = sel.value; sel.replaceChildren(...o.map(([k, l]) => h('option', { value: k }, l))); if (o.some(([k]) => String(k) === v)) sel.value = v; } };
  return { el: h('div', { style: 'grid-column:1/-1' }, box, btn('+ Thêm dòng', add)), setOptions, read: () => [...box.children].map(r => Object.fromEntries([...r.querySelectorAll('input,select')].map(x => [x.name, x.value]))) };
};

// =========================== 03. DANH MỤC SẢN XUẤT ===========================
let PBRANDS = null;
async function pageMatList(root, type) {
  const isBtp = type === 'btp';
  if (!isBtp) PBRANDS = (await api('/api/brands/options').catch(() => ({ rows: [] }))).rows;
  const [rows, conv, fin, whs] = await Promise.all([api('/api/catalog03/items?type=' + type + (canDo('manage_catalog') ? '&all=1' : '')), isBtp ? [] : api('/api/conversions'), isBtp ? [] : api('/api/catalog03/finished'), api('/api/catalog/warehouses')]);
  const CAT = { chinh: 'NVL chính', phu: 'Vật tư phụ', bao_bi: 'Bao bì', ban_thanh_pham: 'Bán thành phẩm' }, MET = { dinh_muc: 'Theo định mức', chu_ky: 'Theo chu kỳ', dong_goi: 'Theo số hộp' };
  const W = isBtp ? 'bán thành phẩm' : 'nguyên vật liệu', canEdit = canDo('manage_catalog');
  // Cùng một bộ ô cho "Thêm" và "Sửa"; m = vật tư đang sửa (khi sửa: mã khóa nếu đã dùng, đơn vị khóa nếu đã có phiếu kho)
  const matFields = (m) => {
    const val = (k) => (m && m[k] != null ? m[k] : '');
    const inp = (attrs, k) => { const i = h('input', { ...attrs, name: k, value: val(k) }); return i; };
    const sel = (k, opts) => select(k, opts, m ? m[k] : null);
    const codeI = inp({ required: true }, 'code'); if (m && m.used) { codeI.readOnly = true; codeI.title = 'Đã dùng trên chứng từ, không đổi mã'; }
    return [
      fieldH(`Mã ${W} *`, codeI, m && m.used ? 'Mã đã dùng trên chứng từ nên không đổi được (chứng từ cũ sẽ sai). Có thể sửa tên và các ô khác.' : 'Viết liền, chỉ gồm chữ, số, dấu - _ . (không dấu tiếng Việt). Không trùng mã đã có.', isBtp ? 'VD: BTP-THEO-RS6' : 'VD: LUOI-06'),
      fieldH(`Tên ${W} *`, inp({ required: true }, 'name'), isBtp ? 'Tên hàng làm dở, ghi rõ đã qua công đoạn nào.' : 'Tên đầy đủ, ghi rõ quy cách (cỡ, độ dày, màu…).', isBtp ? 'VD: Thẻo RS #6 đã buộc lưỡi, chưa hoàn thiện' : 'VD: Lưỡi câu #6 thép carbon'),
      fieldH('Đơn vị tính khi nhập kho *', inp({ required: true }, 'unit'), m ? 'Chỉ đổi được khi chưa có phiếu nhập/xuất kho nào.' : 'Đơn vị ghi trên phiếu nhập và dùng để theo dõi tồn kho.', isBtp ? 'VD: bộ, cái' : 'VD: cái, cuộn, m, kg'),
      isBtp ? null : fieldH('Nhóm vật tư', sel('category', [['chinh', 'NVL chính (lưỡi, cước…)'], ['phu', 'Vật tư phụ tiêu hao (keo, dây dù…)'], ['bao_bi', 'Bao bì (hộp, tem, mã vạch…)']]), 'NVL chính tạo nên sản phẩm; vật tư phụ dùng ít, khó đo theo từng bộ; bao bì dùng khi đóng gói.'),
      isBtp ? null : fieldH('Cách tính tiêu hao', sel('consume_method', [['dinh_muc', 'Theo định mức từng bộ'], ['chu_ky', 'Theo chu kỳ sử dụng'], ['dong_goi', 'Theo số hộp khi đóng gói']]), 'Định mức từng bộ: lưỡi, cước. Chu kỳ: keo, dây dù (cấp một lần dùng nhiều ngày). Số hộp: hộp, tem.'),
      fieldH('Đơn vị khi sử dụng', inp({}, 'use_unit'), 'Chỉ nhập khi sản xuất dùng đơn vị khác đơn vị nhập kho. Bỏ trống nếu giống nhau.', 'VD: nhập theo m, dùng theo cm'),
      fieldH('Hệ số quy đổi', inp({ type: 'number', step: 'any', min: 0 }, 'conv_factor'), '1 đơn vị nhập kho bằng bao nhiêu đơn vị sử dụng. Bỏ trống nếu không quy đổi.', 'VD: 1 m = 100 cm → nhập 100'),
      isBtp ? null : fieldH('Thu hồi, tái sử dụng', sel('no_reuse', [['0', 'Được thu hồi sau khi QC kiểm đạt'], ['1', 'Không tái sử dụng sau khi đã qua sản xuất']]), 'Không tái sử dụng: dây thẻo đã qua sản xuất, tem, bao bì không đủ điều kiện. Lưỡi câu, hộp còn tốt: thu hồi được sau khi QC kiểm.', 'VD: Cước cắt thẻo → Không tái sử dụng'),
      fieldH('Tồn kho tối thiểu', inp({ type: 'number', min: 0 }, 'min_stock'), 'Tồn xuống dưới mức này thì phần mềm cảnh báo cần mua thêm. Tính theo đơn vị nhập kho.', 'VD: 20000'),
      state.me.sensitive ? fieldH('Giá vốn (đồng / 1 đơn vị nhập)', inp({ type: 'number', min: 0 }, 'unit_price'), 'Giá mua bình quân của 1 đơn vị nhập kho, dùng để tính giá thành. Chỉ kế toán, quản lý thấy.', 'VD: 350') : null];
  };
  const add = canEdit ? (() => {
    const f = h('form', { class: 'form-grid' }, ...matFields(null), submitBtn(isBtp ? 'Thêm bán thành phẩm' : 'Thêm nguyên vật liệu'));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f); if (isBtp) { b.category = 'ban_thanh_pham'; b.consume_method = 'dinh_muc'; }
      try { await api('/api/catalog/materials', { method: 'POST', body: b }); toast('Đã thêm'); render(); } catch (err) { toast(err.message, true); } });
    return f;
  })() : null;
  const editPanel = (m) => () => openPanel(`Sửa ${W} · ${m.code}`, (body, close) => {
    const brOpt = (m.category === 'bao_bi' && !isBtp) ? fieldH('Bao bì / tem riêng của thương hiệu', select('brand_id', [['', '— Dùng chung mọi thương hiệu —']].concat((PBRANDS || []).map(x => [x.id, x.name])), m.brand_id), 'Phần mềm cảnh báo khi định mức của thương hiệu khác dùng bao bì / tem này') : null;
    const f = h('form', { class: 'form-grid' }, ...matFields(m), brOpt, submitBtn('Lưu thay đổi'));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f); if (m.used) delete b.code;
      try { await api(`/api/catalog03/items/${m.id}`, { method: 'PATCH', body: b }); toast('Đã lưu, có ghi nhật ký thay đổi'); close(); render(); } catch (err) { toast(err.message, true); } });
    put(body, m.used ? h('p', { class: 'muted small' }, `Đã dùng trên: ${m.usage.join(', ')}.`) : h('p', { class: 'muted small' }, 'Chưa phát sinh chứng từ nào — sửa được tất cả các ô.'), f);
  });
  const remove = (m) => async () => {
    const reason = prompt(`Xóa hẳn ${m.code} · ${m.name}?\nChỉ dùng khi tạo nhầm (chưa có chứng từ nào). Nội dung đã xóa vẫn lưu trong nhật ký.\n\nGhi lý do xóa:`);
    if (!reason) return;
    try { await api(`/api/catalog03/items/${m.id}`, { method: 'DELETE', body: { reason } }); toast(`Đã xóa ${m.code}`); render(); } catch (err) { toast(err.message, true); }
  };
  const setActive = (m, active) => async () => {
    const reason = active ? '' : prompt(`Ngừng sử dụng ${m.code}? Vật tư đã có chứng từ nên không xóa hẳn được; sau khi ngừng sẽ không chọn được ở phiếu mới (dùng lại được bất cứ lúc nào).\n\nGhi lý do:`);
    if (!active && !reason) return;
    try { await api(`/api/catalog03/items/${m.id}`, { method: 'PATCH', body: { active, reason } }); toast(active ? `Đã dùng lại ${m.code}` : `Đã ngừng sử dụng ${m.code}`); render(); } catch (err) { toast(err.message, true); }
  };
  const actions = (m) => !canEdit ? '' : !m.active ? h('div', { class: 'actions' }, btn('Dùng lại', setActive(m, true)))
    : h('div', { class: 'actions', style: 'flex-wrap:nowrap;white-space:nowrap' }, btn('Sửa', editPanel(m)), m.used ? btn('Ngừng dùng', setActive(m, false)) : h('button', { class: 'btn danger', type: 'button', onclick: remove(m), title: 'Chưa có chứng từ nào — xóa được' }, 'Xóa'));
  const convCard = !isBtp ? (() => {
    const goods = fin.filter(k => k.kind === 'hang_hoa');
    const whOpts = whs.map(w => [w.id, `${w.code} · ${w.name}`]);
    const k03 = whs.find(w => w.function === 'kinh_doanh'), k01 = whs.find(w => w.function === 'vat_tu');
    const f = h('form', { class: 'form-grid' },
      fieldH('Mặt hàng kinh doanh cần chuyển *', select('sku_id', goods.map(k => [k.id, `${k.code} · ${k.name}`])), 'Hàng mua về để bán, nay đem dùng làm nguyên vật liệu sản xuất.'),
      fieldH('Kho đang chứa hàng (kho xuất)', select('from_warehouse_id', whOpts, k03 && k03.id), 'Kho hiện có hàng kinh doanh này, thường là kho hàng kinh doanh.'),
      fieldH('Số lượng hàng chuyển *', h('input', { name: 'qty', type: 'number', min: 0, step: 'any', required: true }), 'Tính theo đơn vị của mặt hàng kinh doanh. Không được vượt tồn khả dụng.', 'VD: 100'),
      fieldH('Chuyển thành nguyên vật liệu *', select('material_id', rows.filter(m => m.active).map(m => [m.id, `${m.code} · ${m.name}`])), 'Mã nguyên vật liệu sẽ nhận hàng. Chưa có mã thì thêm ở bảng trên trước.'),
      fieldH('Hệ số quy đổi', h('input', { name: 'factor', type: 'number', step: 'any', min: 0, value: 1 }), '1 đơn vị hàng kinh doanh = bao nhiêu đơn vị nguyên vật liệu. Cùng đơn vị thì để 1.', 'VD: 1 hộp = 10 cái → nhập 10'),
      fieldH('Kho nhận nguyên vật liệu', select('to_warehouse_id', whOpts, k01 && k01.id), 'Kho vật tư nhận hàng; thủ kho của kho này phải ký nhận.'),
      fieldH('Nguồn gốc hàng', h('input', { name: 'origin' }), 'Hóa đơn mua, lô hàng, nhà cung cấp… Bỏ trống thì ghi theo tồn kho hiện có.', 'VD: Hóa đơn 0001234, lô tháng 11'),
      fieldH('Lý do chuyển đổi *', h('input', { name: 'reason', required: true }), 'Vì sao đem hàng kinh doanh vào sản xuất. Người duyệt sẽ xem lý do này.', 'VD: Thiếu hộp thẻo cho lệnh LSX-…'),
      state.me.sensitive ? fieldH('Đơn giá kế thừa (đồng / 1 đơn vị hàng)', h('input', { name: 'unit_value', type: 'number', min: 0 }), 'Bỏ trống để phần mềm lấy giá vốn hiện có của mặt hàng. Chỉ nhập khi cần dùng giá khác.', 'VD: 12000') : null,
      submitBtn('Lập phiếu chuyển đổi'));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/conversions', formObj(f), r => `Đã lập ${r.code}, chờ duyệt`)) render(); });
    const decide = (c, ok) => async (e) => { const note = ok ? '' : prompt('Lý do từ chối:'); if (!ok && !note) return; if (await tx(e.currentTarget, `/api/conversions/${c.id}/decide`, { decision: ok ? 'duyet' : 'tu_choi', note }, ok ? 'Đã duyệt, chờ thủ kho ký nhận' : 'Đã từ chối')) render(); };
    return card('Chuyển hàng kinh doanh sang nguyên vật liệu', 'Kế thừa nguồn gốc, số lượng, giá trị; người lập khác người duyệt; thủ kho ký nhận', goods.length && (canDo('stock') || canDo('create') || canDo('account')) ? f : null,
      conv.length ? pad(h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Phiếu', 'Ngày', 'Hàng → vật tư', 'Số lượng', 'Giá trị', 'Nguồn gốc', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, conv.map(c => h('tr', {}, h('td', {}, c.code), h('td', {}, dmy(c.doc_date)), h('td', {}, `${c.sku_code} → ${c.material_code}`), h('td', { class: 'num' }, `${nf(c.qty)} ${c.sku_unit} → ${nf(c.to_qty)} ${c.material_unit}`),
          h('td', { class: 'num' }, c.value == null ? '—' : money(c.value)), h('td', { class: 'wrap' }, c.origin), h('td', {}, { cho_duyet: 'Chờ duyệt', da_duyet: `Đã duyệt · ${c.move_code || ''} ${c.move_status === 'cho_ky_nhan' ? '(chờ kho ký)' : ''}`, tu_choi: 'Từ chối' }[c.status]),
          h('td', {}, c.can_approve ? h('div', { class: 'actions' }, btn('Duyệt', decide(c, true), true), btn('Từ chối', decide(c, false))) : ''))))) ) : null);
  })() : null;
  put(root,
    card(isBtp ? 'Danh mục bán thành phẩm' : 'Danh mục nguyên vật liệu', isBtp ? 'Hàng làm dở có mã riêng; dùng được trong định mức của thành phẩm' : 'Đơn vị nhập, đơn vị sử dụng, hệ số quy đổi, cách tính tiêu hao, giá vốn', add,
      pad(h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Tên', isBtp ? 'Nhóm' : 'Loại', 'ĐV nhập', 'ĐV dùng', 'Hệ số', isBtp ? '' : 'Tiêu hao', 'Tồn tối thiểu', state.me.sensitive ? 'Giá vốn' : '', 'Mã MISA', canEdit ? 'Thao tác' : ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rows.map(m => h('tr', { class: m.active ? '' : 'muted' }, h('td', {}, m.code), h('td', {}, m.name, m.active ? null : h('span', { class: 'pill off', style: 'margin-left:6px' }, 'Ngừng dùng')), h('td', {}, isBtp ? (m.group_name || '') : CAT[m.category]), h('td', {}, m.unit), h('td', {}, m.use_unit || '—'), h('td', { class: 'num' }, m.conv_factor ? nf(m.conv_factor) : '—'),
          h('td', {}, isBtp ? '' : MET[m.consume_method]), h('td', { class: 'num' }, nf(m.min_stock)), h('td', { class: 'num' }, state.me.sensitive && m.unit_price != null ? money(m.unit_price) : ''), h('td', {}, m.misa_code || h('span', { class: 'muted' }, 'chưa ánh xạ')), h('td', {}, actions(m))))))))),
    convCard);
}
const pageNvl = (root) => pageMatList(root, 'nvl');
const pageBtp = (root) => pageMatList(root, 'btp');

async function pageFinished(root) {
  const rows = await api('/api/catalog03/finished');
  put(root, card('Danh mục thành phẩm', 'Thành phẩm sản xuất và hàng kinh doanh mua về — định mức, quy cách, quy chuẩn ở các mục riêng',
    pad(h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Tên', 'Loại', 'Nhóm', 'ĐVT', 'Thương hiệu', 'BOM đang dùng', 'Quy cách', 'Quy chuẩn', 'Mã MISA'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(k => h('tr', {}, h('td', {}, k.code), h('td', {}, k.name), h('td', {}, k.kind === 'hang_hoa' ? 'Hàng kinh doanh' : 'Thành phẩm SX'), h('td', {}, { theo: 'Thẻo', truc: 'Trục', phao: 'Phao' }[k.product_group] || ''), h('td', {}, k.unit),
        h('td', {}, k.brand_name || ''), h('td', {}, k.kind === 'hang_hoa' ? '—' : k.bom_version ? h('a', { href: '#/san-pham' }, 'v' + k.bom_version) : h('span', { class: 'risk qua_han' }, 'Chưa có')), h('td', { class: 'num' }, k.pack_specs || '—'),
        h('td', {}, k.standard_version ? 'v' + k.standard_version : '—'), h('td', {}, k.misa_code || h('span', { class: 'muted' }, 'chưa ánh xạ'))))))))));
}

async function pagePackSpecsAll(root) {
  const [rows, fin] = await Promise.all([api('/api/production/pack-specs'), api('/api/catalog03/finished')]);
  const f = h('form', { class: 'form-grid' }, field('Thành phẩm', select('sku_id', fin.filter(k => k.kind !== 'hang_hoa').map(k => [k.id, `${k.code} · ${k.name}`]))), field('Số bộ / hộp', h('input', { name: 'sets_per_pack', type: 'number', min: 1, step: 1, required: true })),
    field('Tên quy cách', h('input', { name: 'name' })), field('Mặc định', select('is_default', [['', 'Không'], ['1', 'Có']])), submitBtn('Thêm quy cách'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f); b.is_default = !!b.is_default; if (await tx(f.querySelector('button[type=submit]'), '/api/production/pack-specs', b, 'Đã thêm')) render(); });
  put(root, card('Quy cách đóng gói', 'Hộp 10, 20 bộ hoặc quy cách khác; tự quy đổi bộ ↔ hộp, không làm tròn bộ lẻ', canDo('manage_catalog') ? f : null,
    pad(h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Thành phẩm', 'Mã', 'Tên', 'Số bộ / hộp', 'Mặc định'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(p => h('tr', {}, h('td', {}, `${p.sku_code} · ${p.sku_name}`), h('td', {}, p.code), h('td', {}, p.name), h('td', { class: 'num' }, nf(p.sets_per_pack)), h('td', {}, p.is_default ? '✓' : ''))))))));
}

async function pageStandards(root) {
  const [rows, fin] = await Promise.all([api('/api/standards'), api('/api/catalog03/finished')]);
  const ed = linesEditor([], { itemLabel: '', fields: [] }); // không dùng; tiêu chí nhập dạng bảng đơn giản
  const crit = h('div', { class: 'lines', style: 'grid-column:1/-1' });
  const addC = () => crit.append(h('div', { class: 'row' }, ...[['criterion', 'Tiêu chí'], ['value', 'Giá trị chuẩn'], ['tolerance', 'Dung sai'], ['method', 'Cách kiểm']].map(([n, l]) => field(l, h('input', { name: n }))), h('button', { class: 'btn', type: 'button', onclick: (e) => e.currentTarget.parentElement.remove() }, '×')));
  addC(); addC();
  const f = h('form', { class: 'form-grid' }, field('Thành phẩm', select('sku_id', fin.filter(k => k.kind !== 'hang_hoa').map(k => [k.id, `${k.code} · ${k.name}`]))), field('Hiệu lực từ', h('input', { name: 'effective_from', type: 'date' })), field('Ghi chú', h('input', { name: 'note' })),
    crit, h('div', { style: 'grid-column:1/-1;display:flex;gap:8px' }, btn('+ Tiêu chí', addC), h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiên bản quy chuẩn')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = { sku_id: f.sku_id.value, effective_from: f.effective_from.value, note: f.note.value, items: [...crit.children].map(r => Object.fromEntries([...r.querySelectorAll('input')].map(x => [x.name, x.value]))) };
    if (await tx(f.querySelector('button[type=submit]'), '/api/standards', b, r => `Đã lập ${r.code}, chờ duyệt`)) render(); });
  const appr = (s) => async (e) => { if (await tx(e.currentTarget, `/api/standards/${s.id}/approve`, {}, 'Đã duyệt quy chuẩn')) render(); };
  void ed;
  put(root, card('Quy chuẩn sản phẩm', 'Tiêu chí kỹ thuật và kiểm tra chất lượng; mỗi lần sửa là một phiên bản, người lập khác người duyệt', canDo('create') || canDo('manage_catalog') ? f : null),
    ...rows.map(s => card(`${s.sku_code} · ${s.sku_name} — phiên bản ${s.version}`, `${{ cho_duyet: 'Chờ duyệt', da_duyet: 'Đang áp dụng', ngung: 'Ngừng' }[s.status]} · lập: ${s.created_by_name}${s.approved_by_name ? ' · duyệt: ' + s.approved_by_name : ''}${s.effective_from ? ' · hiệu lực ' + dmy(s.effective_from) : ''}`,
      pad(h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Tiêu chí', 'Giá trị chuẩn', 'Dung sai', 'Cách kiểm'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, s.items.map(i => h('tr', {}, h('td', {}, i.criterion), h('td', {}, i.value), h('td', {}, i.tolerance || '—'), h('td', {}, i.method || '—'))))),
        s.can_approve ? h('div', { style: 'margin-top:8px' }, btn('Duyệt phiên bản này', appr(s), true)) : null))));
}

async function pageNpd(root) {
  const [rows, fin] = await Promise.all([api('/api/npd'), api('/api/catalog03/finished')]);
  const f = h('form', { class: 'form-grid' }, field('Tên sản phẩm / dự án', h('input', { name: 'name', required: true })), field('Nhóm sản phẩm', select('product_group', [['theo', 'Thẻo'], ['truc', 'Trục'], ['phao', 'Phao']])),
    field('Hạn mục tiêu', h('input', { name: 'target_date', type: 'date' })), field('Ghi chú', h('input', { name: 'note' })), submitBtn('Tạo dự án'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/npd', formObj(f), r => `Đã tạo ${r.code}`)) render(); });
  const move = (p, to, label) => async (e) => {
    const b = { to };
    if (to === 'chuyen_san_xuat') { const s = prompt('Mã thành phẩm đã có BOM duyệt (VD: ' + (fin[0] || {}).code + '):'); if (!s) return; const k = fin.find(x => x.code === s.trim().toUpperCase()); if (!k) return toast('Không có mã thành phẩm này', true); b.sku_id = k.id; }
    else if (to === 'dung' || label.startsWith('Quay')) { b.note = prompt('Lý do:'); if (!b.note) return; }
    if (await tx(e.currentTarget, `/api/npd/${p.id}/stage`, b, 'Đã chuyển bước')) render();
  };
  const ORDER = ['y_tuong', 'lam_mau', 'thu_nghiem', 'cho_duyet', 'chuyen_san_xuat'];
  put(root, card('Phát triển sản phẩm mới', 'Ý tưởng → làm mẫu → thử nghiệm → chờ duyệt → chuyển sản xuất (phải có mã thành phẩm và BOM đã duyệt)', canDo('create') || canDo('manage_catalog') ? f : null),
    section('Dự án', ['Mã', 'Tên', 'Nhóm', 'Phụ trách', 'Bước hiện tại', 'Hạn', 'Thành phẩm', ''], rows.map(p => [p.code, p.name, { theo: 'Thẻo', truc: 'Trục', phao: 'Phao' }[p.product_group] || '', p.owner_name,
      h('span', { class: 'pill ' + (p.stage === 'chuyen_san_xuat' ? 'ok' : p.stage === 'dung' ? 'off' : 'p1'), title: p.events.map(e => `${dmy(e.at.slice(0, 10))} ${e.full_name}: ${e.to_stage}${e.note ? ' — ' + e.note : ''}`).join('\n') }, p.stage_label),
      p.target_date ? dmy(p.target_date) : '—', p.sku_code || '—',
      h('div', { class: 'actions' }, p.next.map(([to, l]) => btn(ORDER.indexOf(to) >= 0 && ORDER.indexOf(to) < ORDER.indexOf(p.stage) ? 'Quay lại ' + l.toLowerCase() : to === 'dung' ? 'Dừng' : l, move(p, to, ORDER.indexOf(to) < ORDER.indexOf(p.stage) && to !== 'dung' ? 'Quay' : l), to !== 'dung' && ORDER.indexOf(to) > ORDER.indexOf(p.stage))))])));
}

// =========================== 09. ĐỐI TÁC & GIA CÔNG ===========================
async function pagePartners(root, kind) {
  const rows = await api('/api/partners?kind=' + kind);
  const can = ['manage_catalog', 'purchase', 'sell', 'account'].some(a => state.me.actions.includes(a));
  const ncc = kind === 'ncc', W = ncc ? 'nhà cung cấp' : 'khách hàng';
  // Mặt hàng cung cấp: mỗi dòng chọn 1 mã hàng (size / quy cách) trong danh mục — không ghi chung nhiều mặt hàng trong một ô chữ
  const mats = ncc ? await api('/api/catalog03/items?type=nvl') : [];
  const itemEd = ncc ? linesEditor(mats.map(m => [m.id, `${m.code} · ${m.name} (${m.unit})`]), { itemLabel: 'Mã hàng trong danh mục (đúng size)', fields: [
    { name: 'supplier_item_code', label: 'Mã hàng của nhà cung cấp', type: 'text', placeholder: 'VD: PN-H06' }, { name: 'supplier_item_name', label: 'Tên hàng theo nhà cung cấp', type: 'text', placeholder: 'VD: Lưỡi Owner size 6' },
    { name: 'supplier_brand', label: 'Thương hiệu hàng của NCC', type: 'text', placeholder: 'VD: Owner' }] }) : null;
  const f = h('form', { class: 'form-grid' }, h('input', { type: 'hidden', name: 'kind', value: kind }),
    fieldH(`Mã ${W} *`, h('input', { name: 'code', required: true, autocomplete: 'off', placeholder: ncc ? 'VD: NCC-LUOI' : 'VD: KH-DL01' }), 'Chữ không dấu, số, dấu . _ -'),
    fieldH(`Tên ${W} *`, h('input', { name: 'name', required: true, autocomplete: 'off', placeholder: ncc ? 'VD: Công ty TNHH Lưỡi câu Phương Nam' : 'VD: Đại lý Câu cá Hồng Hà' }), 'Tên đầy đủ theo giấy phép kinh doanh'),
    fieldH(`Mã số thuế ${W}`, h('input', { name: 'tax_code', inputmode: 'numeric', autocomplete: 'off' }), `Không tạo trùng: một mã số thuế chỉ có một hồ sơ ${W}`),
    field(`Địa chỉ ${W}`, h('input', { name: 'address' })), field(`Điện thoại ${W}`, h('input', { name: 'phone', inputmode: 'tel' })),
    field(ncc ? 'Người liên hệ bên nhà cung cấp' : 'Người liên hệ bên khách hàng', h('input', { name: 'contact' })),
    fieldH(ncc ? 'Hạn thanh toán cho nhà cung cấp (ngày)' : 'Hạn khách hàng thanh toán (ngày)', h('input', { name: 'pay_days', type: 'number', min: 0 }), ncc ? 'Số ngày công ty được nợ' : 'Số ngày khách được nợ'),
    ncc ? null : fieldH('Khách gia công OEM', select('is_oem', [['', 'Không'], ['1', 'Có']]), 'Có = khách đặt gia công hàng mang thương hiệu của khách'),
    ncc ? h('div', { class: 'sub-head', style: 'grid-column:1/-1' }, h('b', {}, 'Mặt hàng cung cấp *'), h('span', { class: 'muted small' }, ' — mỗi dòng một mã hàng / size trong 03 → Danh mục nguyên vật liệu; mã nội bộ và mã hàng của nhà cung cấp ghi riêng. Chưa có mã? Tạo ở danh mục nguyên vật liệu trước.')) : null,
    ncc ? itemEd.el : null,
    submitBtn(ncc ? 'Thêm nhà cung cấp hàng hóa, nguyên vật liệu sản xuất' : 'Thêm khách hàng'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f);
    if (ncc) { b.items = itemEd.read().filter(l => l.item).map(l => ({ material_id: l.item, supplier_item_code: l.supplier_item_code, supplier_item_name: l.supplier_item_name, supplier_brand: l.supplier_brand }));
      for (const k of ['item', 'supplier_item_code', 'supplier_item_name', 'supplier_brand']) delete b[k]; }
    if (await tx(f.querySelector('button[type=submit]'), '/api/partners', b, `Đã thêm ${W}`)) render(); });
  { const sb = f.querySelector('button[type=submit]'); sb.style.whiteSpace = 'normal'; sb.style.height = 'auto'; sb.style.minHeight = '34px'; sb.style.padding = '6px 18px'; if (sb.parentElement !== f) sb.parentElement.style.gridColumn = 'span 2'; }
  const side = kind === 'ncc' ? 'phai_tra' : 'phai_thu';
  const brs = kind === 'khach_hang' ? (await api('/api/brands?active=1').catch(() => ({ rows: [] }))).rows : [];
  const brandsOf = (p) => brs.filter(b => b.owner_customer_id === p.id || b.partners.some(x => x.customer_id === p.id));
  put(root, card(ncc ? 'Danh mục nhà cung cấp' : 'Danh mục khách hàng', ncc ? 'Danh mục riêng cho mua hàng hóa, nguyên vật liệu sản xuất và công nợ phải trả — tách riêng với khách hàng; không tạo trùng (kiểm tra mã số thuế)' : 'Danh mục riêng cho bán hàng, gia công OEM và công nợ phải thu — tách riêng với nhà cung cấp; không tạo trùng (kiểm tra mã số thuế)', can ? f : null,
    pad(h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, [ncc ? 'Mã nhà cung cấp' : 'Mã khách hàng', ncc ? 'Tên nhà cung cấp' : 'Tên khách hàng', ncc ? 'Mặt hàng liên kết' : 'Khách OEM', ncc ? '' : 'Thương hiệu', 'Mã số thuế', 'Điện thoại', 'Hạn thanh toán', state.me.sensitive ? (kind === 'ncc' ? 'Phải trả' : 'Phải thu') : '', 'Mã MISA'].filter(x => x !== null).map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(p => h('tr', {}, h('td', {}, p.code), h('td', {}, p.name, p.is_oem ? h('span', { class: 'pill p1', style: 'margin-left:6px' }, 'OEM') : null, p.split_from_id ? h('div', { class: 'muted small' }, p.note || '') : null), ncc ? h('td', { class: 'small' }, p.items.length ? `${p.items.length} mặt hàng: ${p.items.slice(0, 3).map(x => x.code).join(', ')}${p.items.length > 3 ? '…' : ''}` : h('span', { class: 'pill p1' }, 'Chưa liên kết'),
            p.review_pending ? h('span', { class: 'pill p1', style: 'margin-left:6px' }, `${p.review_pending} chờ rà soát`) : null) : h('td', {}, p.is_oem ? 'Có' : 'Không'),
          ncc ? h('td', {}, btn('Mặt hàng', () => supplierItemsPanel(p))) : h('td', {}, h('span', { class: 'small' }, brandsOf(p).map(b => b.name).join(', ') || '—'), ' ', btn('Thương hiệu', () => customerBrandsPanel(p))), h('td', {}, p.tax_code || '—'), h('td', {}, p.phone || '—'),
        h('td', { class: 'num' }, p.pay_days != null ? p.pay_days + ' ngày' : '—'), h('td', { class: 'num' }, p.debt ? h('a', { href: '#', onclick: (e) => { e.preventDefault(); debtPanel(p, side); } }, money(p.debt[side])) : ''), h('td', {}, p.misa_code || h('span', { class: 'muted' }, 'chưa ánh xạ'))))))))));
}
const pageSuppliers = async (root) => {
  await pagePartners(root, 'ncc');
  const rv = await api('/api/suppliers-review?status=cho_ra_soat').catch(() => []);
  if (rv.length) root.append(section(`Tên hàng ghi chung cũ cần rà soát (${rv.length})`, ['Nhà cung cấp', 'Tên hàng ghi chung (dữ liệu cũ)', 'Gợi ý mã hàng', ''],
    rv.map(r => [`${r.supplier_code} · ${r.supplier_name}`, r.raw_text, r.suggested_code ? `${r.suggested_code} · ${r.suggested_name}` : h('span', { class: 'muted' }, 'Chưa có gợi ý'),
      btn('Rà soát', () => supplierItemsPanel({ id: r.supplier_id, code: r.supplier_code, name: r.supplier_name }))])));
};
// Mặt hàng của một nhà cung cấp: danh sách liên kết (mã nội bộ ↔ mã NCC), thêm, sửa, ngừng cung cấp; rà soát tên hàng ghi chung cũ
const supplierItemsPanel = (p) => openPanel(`Mặt hàng cung cấp · ${p.code}`, async (body, close) => {
  const [d, mats] = await Promise.all([api(`/api/suppliers/${p.id}/items`), api('/api/catalog03/items?type=nvl')]);
  const reload = () => { close(); supplierItemsPanel(p); };
  const save = async (el, path, payload, msg) => { if (await tx(el, path, payload, msg)) reload(); };
  const linked = new Set(d.items.filter(i => i.active).map(i => i.material_id));
  const matOpts = mats.filter(m => !linked.has(m.id)).map(m => [m.id, `${m.code} · ${m.name} (${m.unit})`]);
  const af = h('form', { class: 'form-grid' }, field('Mã hàng trong danh mục (đúng size) *', select('material_id', matOpts)), fieldH('Mã hàng của nhà cung cấp', h('input', { name: 'supplier_item_code', autocomplete: 'off' }), 'Mỗi size một mã riêng'),
    field('Tên hàng theo nhà cung cấp', h('input', { name: 'supplier_item_name', autocomplete: 'off' })), field('Thương hiệu hàng của NCC', h('input', { name: 'supplier_brand', autocomplete: 'off' })),
    field('Nhà cung cấp chính của mã này', select('is_main', [['', 'Không'], ['1', 'Có']])), submitBtn('Liên kết mặt hàng'));
  af.addEventListener('submit', (e) => { e.preventDefault(); save(af.querySelector('button[type=submit]'), `/api/suppliers/${p.id}/items`, formObj(af), 'Đã liên kết mặt hàng'); });
  const rvRow = (r) => {
    const sel = select('material_id', [['', '— Chọn mã hàng đúng size —']].concat(mats.map(m => [m.id, `${m.code} · ${m.name}`])), r.suggested_material_id);
    const code = h('input', { name: 'supplier_item_code', placeholder: 'Mã NCC (nếu có)', autocomplete: 'off', style: 'width:130px' });
    return [r.raw_text, r.status === 'cho_ra_soat' ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, sel, code) : (r.status === 'da_lien_ket' ? 'Đã liên kết' : 'Bỏ qua: ' + (r.note || '')),
      r.status === 'cho_ra_soat' && d.can_edit ? h('div', { class: 'actions' }, btn('Liên kết', (e) => { if (!sel.value) return toast('Chọn mã hàng.', true); save(e.currentTarget, `/api/suppliers-review/${r.id}`, { material_id: sel.value, supplier_item_code: code.value }, 'Đã liên kết'); }, true),
        btn('Bỏ qua', (e) => { const note = prompt('Lý do bỏ qua (VD: không còn mua, chưa có mã trong danh mục):'); if (note) save(e.currentTarget, `/api/suppliers-review/${r.id}`, { action: 'bo_qua', note }, 'Đã bỏ qua'); })) : ''];
  };
  put(body, h('p', { class: 'muted small' }, 'Mỗi dòng là một mã hàng (size / quy cách) trong danh mục nguyên vật liệu. Đơn mua, nhập kho mua ngoài và công nợ phải trả chỉ chọn được các mã đang liên kết.'),
    h('div', { class: 'scroll' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Mã nội bộ', 'Tên hàng (danh mục)', 'ĐVT', 'Mã hàng NCC', 'Tên theo NCC', 'Thương hiệu NCC', 'NCC chính', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, d.items.length ? d.items.map(i => h('tr', { class: i.active ? '' : 'muted' }, h('td', {}, h('b', {}, i.material_code)), h('td', {}, i.material_name), h('td', {}, i.unit), h('td', {}, i.supplier_item_code || '—'), h('td', {}, i.supplier_item_name || '—'),
        h('td', {}, i.supplier_brand || '—'), h('td', {}, i.is_main ? 'Có' : ''), h('td', {}, i.active ? 'Đang cung cấp' : 'Ngừng cung cấp'),
        h('td', {}, d.can_edit ? h('div', { class: 'actions' }, btn('Sửa mã NCC', (e) => { const v = prompt('Mã hàng của nhà cung cấp cho ' + i.material_code + ':', i.supplier_item_code || ''); if (v !== null) save(e.currentTarget, `/api/suppliers/items/${i.id}`, { supplier_item_code: v }, 'Đã sửa'); }),
          btn(i.active ? 'Ngừng cung cấp' : 'Cung cấp lại', (e) => save(e.currentTarget, `/api/suppliers/items/${i.id}`, { active: !i.active }, i.active ? 'Đã ngừng (dữ liệu cũ giữ nguyên)' : 'Đã bật lại'))) : '')))
        : [h('tr', {}, h('td', { colspan: 9, class: 'muted' }, 'Chưa liên kết mặt hàng nào.'))]))),
    d.can_edit ? h('details', { open: !d.items.length }, h('summary', {}, 'Liên kết thêm mặt hàng'), af) : null,
    d.review.length ? h('div', { class: 'g-sec' }, h('h3', {}, 'Tên hàng ghi chung cũ — rà soát'), d.supplier.legacy_text ? h('p', { class: 'muted small' }, `Dữ liệu cũ (giữ nguyên để đối chiếu): "${d.supplier.legacy_text}"${d.supplier.legacy_brands ? ' · thương hiệu: ' + d.supplier.legacy_brands : ''}`) : null,
      h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Tên ghi chung', 'Chọn mã hàng / kết quả', ''].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, d.review.map(r => h('tr', {}, ...rvRow(r).map(c => h('td', {}, c))))))) : null);
});
const pageCustomers = (root) => pagePartners(root, 'khach_hang');

async function pagePurchaseRequests(root) {
  const [rows, mats, orders] = await Promise.all([api('/api/purchase-requests'), api('/api/catalog03/items?type=nvl'), api('/api/production/orders?pageSize=100').then(r => r.items).catch(() => [])]);
  const ed = linesEditor(mats.map(m => [m.id, `${m.code} · ${m.name} (${m.unit})`]), { itemLabel: 'Vật tư', fields: [{ name: 'qty', label: 'Số lượng', required: true }] });
  const f = h('form', { class: 'form-grid' }, field('Lý do / mục đích', h('input', { name: 'reason', required: true })), field('Ngày cần', h('input', { name: 'need_date', type: 'date' })),
    field('Cho lệnh sản xuất (nếu có)', select('order_id', [['', '—']].concat(orders.map(o => [o.id, o.code])))), ed.el, submitBtn('Gửi đề nghị mua'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f); b.lines = ed.read().map(l => ({ material_id: l.item, qty: l.qty }));
    if (await tx(f.querySelector('button[type=submit]'), '/api/purchase-requests', b, r => `Đã gửi ${r.code}, chờ duyệt`)) render(); });
  const decide = (r, ok) => async (e) => { const note = ok ? '' : prompt('Lý do từ chối:'); if (!ok && !note) return; if (await tx(e.currentTarget, `/api/purchase-requests/${r.id}/decide`, { decision: ok ? 'duyet' : 'tu_choi', note }, ok ? 'Đã duyệt' : 'Đã từ chối')) render(); };
  const ST = { cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt – chờ đặt hàng', tu_choi: 'Từ chối', da_dat: 'Đã lập đơn mua' };
  put(root, card('Đề nghị mua hàng', 'Bộ phận đề nghị → người có thẩm quyền duyệt → bộ phận mua hàng lập đơn mua', ['create', 'purchase', 'stock'].some(a => state.me.actions.includes(a)) && state.me.role !== 'nhan_vien' ? f : null),
    section('Danh sách đề nghị', ['Số', 'Ngày', 'Người đề nghị', 'Vật tư', 'Lý do', 'Lệnh', 'Trạng thái', ''], rows.map(r => [r.code, dmy(r.created_at.slice(0, 10)), r.created_by_name, h('span', { class: 'small' }, r.lines.map(l => `${l.code}: ${nf(l.qty)} ${l.unit}`).join(' · ')),
      r.reason, r.order_code || '—', h('span', { title: r.decided_note || '' }, ST[r.status]), r.can_approve ? h('div', { class: 'actions' }, btn('Duyệt', decide(r, true), true), btn('Từ chối', decide(r, false))) : ''])));
}

async function pagePurchaseOrders(root) {
  const [rows, sup, mats, whs, reqs] = await Promise.all([api('/api/purchase-orders'), api('/api/partners?kind=ncc'), api('/api/catalog03/items?type=nvl'), api('/api/catalog/warehouses'), api('/api/purchase-requests')]);
  const ed = linesEditor([], { itemLabel: 'Mã hàng (đúng size) của nhà cung cấp', fields: [{ name: 'qty', label: 'Số lượng', required: true }, { name: 'price', label: 'Đơn giá (đ)', required: true }] });
  const supSel = select('supplier_id', sup.map(s => [s.id, `${s.code} · ${s.name}`]));
  const itemHint = h('small', { class: 'fhint' });
  // Chỉ chọn được mã hàng đã liên kết với nhà cung cấp; hiện kèm mã hàng của nhà cung cấp
  const loadItems = async () => { const d = await api(`/api/suppliers/${supSel.value}/items`).catch(() => ({ items: [] })); const act = d.items.filter(i => i.active);
    ed.setOptions(act.map(i => [i.material_id, `${i.material_code} · ${i.material_name} (${i.unit})${i.supplier_item_code ? ' — mã NCC ' + i.supplier_item_code : ''}`]));
    itemHint.textContent = act.length ? `${act.length} mặt hàng liên kết với nhà cung cấp này.` : 'Nhà cung cấp chưa liên kết mặt hàng — thêm ở 09 → Nhà cung cấp → "Mặt hàng".'; };
  supSel.addEventListener('change', loadItems); loadItems();
  const f = h('form', { class: 'form-grid' }, fieldH('Nhà cung cấp', supSel, ''), field('Kho nhận', select('warehouse_id', whs.map(w => [w.id, `${w.code} · ${w.name}`]))),
    field('Theo đề nghị mua', select('request_id', [['', '— (đơn mua trực tiếp)']].concat(reqs.filter(r => r.status === 'da_duyet').map(r => [r.id, `${r.code} · ${r.reason}`])))), field('Ngày đặt', h('input', { name: 'order_date', type: 'date', value: td() })),
    field('Ngày dự kiến về', h('input', { name: 'expected_date', type: 'date' })), h('div', { style: 'grid-column:1/-1' }, itemHint), ed.el, submitBtn('Lập đơn mua'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f); b.lines = ed.read().filter(l => l.qty).map(l => ({ material_id: l.item, qty: l.qty, price: l.price }));
    if (await tx(f.querySelector('button[type=submit]'), '/api/purchase-orders', b, r => `Đã lập ${r.code}, chờ duyệt`)) render(); });
  const approve = (p) => async (e) => { if (await tx(e.currentTarget, `/api/purchase-orders/${p.id}/approve`, {}, 'Đã duyệt đơn mua')) render(); };
  const receive = (p) => () => openPanel('Hàng về theo đơn mua · ' + p.code, (body, close) => {
    const inputs = p.lines.map(l => [l, h('input', { type: 'number', min: 0, step: 'any', max: l.qty - l.received_qty - l.pending, value: Math.max(0, l.qty - l.received_qty - l.pending), style: 'width:110px', 'aria-label': 'Số về ' + l.code }),
      h('input', { style: 'width:120px', placeholder: 'lô in trên hàng', 'aria-label': 'Mã lô nhà cung cấp ' + l.code }), h('input', { style: 'width:120px', placeholder: 'nếu cần', 'aria-label': 'Mã lô nội bộ ' + l.code })]);
    const g = h('form', { class: 'form-grid' }, field('Ngày chứng từ', h('input', { name: 'doc_date', type: 'date', value: td() })), field('Số hóa đơn', h('input', { name: 'invoice_no' })),
      h('div', { style: 'grid-column:1/-1' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Vật tư', 'Đặt', 'Đã nhận', 'Đang chờ ký', 'Về lần này', 'Mã lô nhà cung cấp', 'Mã lô nội bộ'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, inputs.map(([l, i, sl, il]) => h('tr', {}, h('td', {}, `${l.code} · ${l.name}`), h('td', { class: 'num' }, nf(l.qty)), h('td', { class: 'num' }, nf(l.received_qty)), h('td', { class: 'num' }, nf(l.pending)), h('td', {}, i), h('td', {}, sl), h('td', {}, il)))))),
      h('p', { class: 'muted small', style: 'grid-column:1/-1' }, 'Ghi đúng mã lô in trên hàng / phiếu giao của nhà cung cấp. Mã lô nội bộ chỉ ghi khi công ty đặt mã riêng; trống cả hai thì phần mềm tự đặt mã lô.'),
      submitBtn('Lập phiếu nhập (thủ kho ký)'));
    g.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(g); b.lines = inputs.filter(([, i]) => Number(i.value) > 0).map(([l, i, sl, il]) => ({ line_id: l.id, qty: Number(i.value), supplier_lot: sl.value.trim(), lot_no: il.value.trim() }));
      if (await tx(g.querySelector('button[type=submit]'), `/api/purchase-orders/${p.id}/receive`, b, r => `Đã lập ${r.codes.join(', ')} — thủ kho ký số thực nhận, công nợ phải trả tự ghi`)) { close(); render(); } });
    put(body, g);
  });
  const ST = { cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', dang_nhan: 'Đang nhận', da_nhan_du: 'Đã nhận đủ', huy: 'Hủy' };
  put(root, card('Đơn mua hàng', 'Đơn mua phải được duyệt; hàng về lập phiếu nhập liên kết đơn mua, thủ kho ký số thực nhận → công nợ phải trả', canDo('purchase') ? f : null),
    section('Danh sách đơn mua', ['Số', 'Ngày', 'Nhà cung cấp', 'Kho', 'Hàng (đã nhận / đặt)', state.me.sensitive ? 'Giá trị' : '', 'Trạng thái', ''], rows.map(p => [p.code, dmy(p.order_date), p.supplier_name, p.warehouse_code,
      h('span', { class: 'small' }, p.lines.map(l => `${l.code}${l.supplier_item_code ? " (" + l.supplier_item_code + ")" : ""}: ${nf(l.received_qty)}/${nf(l.qty)}`).join(' · ')), p.total != null ? money(p.total) : '', ST[p.status],
      h('div', { class: 'actions' }, p.can_approve ? btn('Duyệt', approve(p), true) : null, p.can_receive ? btn('Hàng về', receive(p)) : null)])));
}

async function pageDeliveries(root) {
  const [rows, cus, avail] = await Promise.all([api('/api/deliveries'), api('/api/partners?kind=khach_hang'), api('/api/fg-available')]);
  const whs = [...new Map(avail.map(a => [a.warehouse_id, a.warehouse_code])).entries()];
  const whSel = select('warehouse_id', whs.map(([i, c]) => [i, c]));
  const ed = linesEditor(avail.map(a => [a.sku_id, `${a.sku_code} · ${a.sku_name} — ${a.warehouse_code} còn ${nf(a.available)} ${a.unit}`]), { itemLabel: 'Hàng', fields: [{ name: 'qty', label: 'Số lượng', required: true }, { name: 'price', label: 'Đơn giá bán (đ)' }] });
  const f = h('form', { class: 'form-grid' }, field('Khách hàng', select('customer_id', cus.map(c => [c.id, `${c.code} · ${c.name}`]))), field('Kho xuất', whSel), field('Hợp đồng / đơn hàng', h('input', { name: 'contract_ref' })),
    field('Ngày giao', h('input', { name: 'delivery_date', type: 'date', value: td() })), ed.el, submitBtn('Lập phiếu giao hàng'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f); b.lines = ed.read().map(l => ({ sku_id: l.item, qty: l.qty, price: l.price }));
    if (await tx(f.querySelector('button[type=submit]'), '/api/deliveries', b, r => `Đã lập ${r.code}, chờ kho xuất`)) render(); });
  const act = (d, path, msg, ask) => async (e) => { const body = {}; if (ask) { body[ask] = prompt(ask === 'reason' ? 'Lý do hủy:' : 'Ghi chú nghiệm thu:', ask === 'note' ? 'Khách đã nghiệm thu đủ' : ''); if (!body[ask]) return; }
    if (await tx(e.currentTarget, `/api/deliveries/${d.id}/${path}`, body, msg)) render(); };
  const ST = { cho_xuat: 'Chờ kho xuất', da_giao: 'Đã giao', da_nghiem_thu: 'Khách đã nghiệm thu', huy: 'Hủy' };
  put(root, card('Giao hàng cho khách', 'Chỉ giao hàng đã nhập kho khả dụng (bộ chờ đóng hộp không tính); kho xác nhận xuất → ghi công nợ phải thu', canDo('sell') ? f : null),
    section('Phiếu giao hàng', ['Số', 'Ngày', 'Khách hàng', 'Hợp đồng', 'Kho', 'Hàng', state.me.sensitive ? 'Giá trị' : '', 'Trạng thái', ''], rows.map(d => [d.code, dmy(d.delivery_date), d.customer_name, d.contract_ref || '—', d.warehouse_code,
      h('span', { class: 'small' }, d.lines.map(l => `${l.sku_code}: ${nf(l.qty)} ${l.unit}`).join(' · ')), d.total != null ? money(d.total) : '', ST[d.status],
      h('div', { class: 'actions' }, d.can_ship ? btn('Xác nhận xuất kho', act(d, 'ship', 'Đã xuất kho, ghi công nợ phải thu'), true) : null, d.can_accept ? btn('Ghi nghiệm thu', act(d, 'accept', 'Đã ghi nghiệm thu', 'note')) : null,
        d.status === 'cho_xuat' && canDo('sell') ? btn('Hủy', act(d, 'cancel', 'Đã hủy', 'reason')) : null)])));
}

// ----- Công nợ -----
const debtPanel = (p, side) => openPanel(`${side === 'phai_thu' ? 'Phải thu' : 'Phải trả'} · ${p.code} ${p.name}`, async (body) => {
  const rows = await api(`/api/debts/${p.id}?side=${side}`);
  const T = { giao_hang: 'Giao hàng', nhap_mua: 'Nhập mua', thanh_toan: side === 'phai_thu' ? 'Thu tiền' : 'Trả tiền', so_du_dau: 'Số dư đầu kỳ', dieu_chinh: 'Điều chỉnh' };
  put(body, rows.length ? h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Ngày', 'Chứng từ', 'Loại', 'Diễn giải', 'Hạn', 'Phát sinh', 'Còn lại'].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, rows.map(l => h('tr', {}, h('td', {}, dmy(l.doc_date)), h('td', {}, l.doc_code), h('td', {}, T[l.doc_type] || l.doc_type), h('td', { class: 'wrap' }, l.note || ''), h('td', {}, l.due_date ? dmy(l.due_date) : ''),
      h('td', { class: 'num' }, money(l.amount)), h('td', { class: 'num' }, money(l.running)))))) : h('p', { class: 'empty' }, 'Chưa có phát sinh.'));
});
async function pageDebts(root, sideFixed) {
  if (!state.me.sensitive) return put(root, card('Công nợ đối tác', null, h('p', { class: 'empty' }, 'Vai trò hiện tại không được xem công nợ.')));
  const sides = sideFixed ? [sideFixed] : ['phai_thu', 'phai_tra'];
  const [data, partners] = await Promise.all([Promise.all(sides.map(s => api('/api/debts?side=' + s))), api('/api/partners')]);
  const pay = canDo('account') ? (() => {
    const f = h('form', { class: 'form-grid' }, field('Đối tác', select('partner_id', partners.map(p => [p.id, `${p.code} · ${p.name}`]))), field('Bên', select('side', sides.map(s => [s, s === 'phai_thu' ? 'Phải thu (khách trả)' : 'Phải trả (trả nhà cung cấp)']))),
      field('Loại', select('doc_type', [['thanh_toan', 'Thanh toán'], ['so_du_dau', 'Số dư đầu kỳ'], ['dieu_chinh', 'Điều chỉnh']])), field('Tăng / giảm (điều chỉnh)', select('direction', [['giam', 'Giảm công nợ'], ['tang', 'Tăng công nợ']])),
      field('Số tiền (đ)', h('input', { name: 'amount', type: 'number', min: 0, required: true })), field('Ngày chứng từ', h('input', { name: 'doc_date', type: 'date', value: td() })), field('Số chứng từ (bỏ trống = tự đánh)', h('input', { name: 'doc_code' })),
      field('Diễn giải', h('input', { name: 'note' })), submitBtn('Ghi nhận'));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/debts/entries', formObj(f), r => `Đã ghi ${r.code}`)) render(); });
    return card('Ghi thanh toán / số dư / điều chỉnh', 'Không sửa chứng từ cũ; mọi thay đổi là một dòng mới có lý do. Hạch toán tiền vẫn thực hiện trên MISA.', f);
  })() : null;
  put(root, ...sides.map((s, i) => {
    const rows = data[i], tot = rows.reduce((a, r) => a + r.balance, 0);
    return section(`Công nợ ${s === 'phai_thu' ? 'phải thu khách hàng' : 'phải trả nhà cung cấp'} · tổng ${money(tot)}`, ['Mã', 'Đối tác', 'Phát sinh tăng', 'Đã thanh toán', 'Còn lại', 'Hạn sớm nhất', ''], rows.map(r => [r.code, r.name, money(r.increased), money(r.paid), h('b', {}, money(r.balance)),
      r.first_due ? h('span', { class: r.overdue ? 'risk qua_han' : '' }, dmy(r.first_due) + (r.overdue ? ' · quá hạn' : '')) : '—', btn('Chi tiết', () => debtPanel(r, s))]), 'Bấm Chi tiết để xem từng chứng từ gốc');
  }), pay);
}
const pageDebtsAll = (root) => pageDebts(root, null);
const pageReceivable = (root) => pageDebts(root, 'phai_thu');
const pagePayable = async (root) => { // V2.12 đợt 3: thêm đối soát trả nhà cung cấp
  await pageDebts(root, 'phai_tra');
  if (typeof supplierReturnsSection === 'function') root.append(await supplierReturnsSection().catch(e => h('p', { class: 'error' }, e.message)));
};

// =========================== 11. KẾ TOÁN & BÁO CÁO ===========================
const accf = { period: ym(), team_id: '', sku_id: '', contract: '' };
async function accFilters(withOrders) {
  const m = await meta();
  const set = (k) => (e) => { accf[k] = e.target.value; render(); };
  return h('section', { class: 'card filters' }, field('Kỳ (tháng)', h('input', { type: 'month', value: accf.period, onchange: set('period') })),
    withOrders ? field('Nhóm sản xuất', select('t', [['', 'Tất cả']].concat((m.teams || []).filter(t => !t.parent_id).map(t => [t.id, t.name])), accf.team_id, { onchange: set('team_id') })) : null,
    withOrders ? field('Sản phẩm', select('s', [['', 'Tất cả']].concat((m.skus || []).map(k => [k.id, k.code])), accf.sku_id, { onchange: set('sku_id') })) : null,
    withOrders ? field('Hợp đồng', h('input', { value: accf.contract, placeholder: 'Mã hợp đồng', onchange: set('contract') })) : null);
}
const accQs = () => new URLSearchParams(Object.entries(accf).filter(([, v]) => v)).toString();

const dossierPanel = (orderId) => openPanel('Hồ sơ lệnh sản xuất', async (body) => {
  const d = await api(`/api/accounting/orders/${orderId}/dossier`), o = d.order, c = d.cost;
  const tbl = (head, rows) => rows.length ? h('div', { class: 'scroll' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, head.map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, rows.map(r => h('tr', {}, r.map(v => h('td', {}, v ?? '—'))))))) : h('p', { class: 'muted small' }, 'Không có.');
  const sec = (t, el) => h('div', { style: 'margin:14px 0' }, h('h3', { style: 'margin:0 0 6px' }, t), el);
  put(body,
    h('p', {}, h('b', {}, `${o.code} · ${o.sku_name}`), ` — ${o.status_label} · ${o.team_name || ''} · ${o.brand_name || ''}${o.contract_code ? ' · HĐ ' + o.contract_code : ''}`),
    h('p', { class: 'muted small' }, `Kế hoạch ${nf(o.plan_qty)} ${o.unit} · đạt QC ${nf(d.metrics.qc_pass)} · đã nhập kho ${nf(d.metrics.imported)} · lập ${dmy(o.created_at.slice(0, 10))}`),
    sec('Giá thành (định mức theo sản lượng thực tế ↔ thực tế)', h('div', {}, tbl(['Khoản mục', 'Định mức', 'Thực tế', 'Chênh lệch'], c.elements.map(e => [e.label, e.standard == null ? '—' : money(e.standard), money(e.actual), e.variance == null ? '—' : money(e.variance)])
      .concat([[h('b', {}, 'Cộng'), money(c.standard_total), h('b', {}, money(c.actual_total)), money(c.variance_total)]])),
      h('p', { class: 'muted small' }, `${c.settled ? '' : 'Lệnh chưa hoàn thành: chênh lệch chỉ kết luận khi quyết toán (vật tư đã cấp chưa dùng hết còn nằm trong dở dang). '}Giá thành đơn vị ${c.unit_cost == null ? '—' : money(c.unit_cost)} · đã chuyển thành phẩm ${money(c.finished_cost)} · dở dang ${money(c.wip_cost)}${c.labor_pending ? ' · tiền công chờ duyệt ' + money(c.labor_pending) + ' (chưa tính)' : ''}. ${c.method}.`))),
    sec(`Định mức áp dụng — BOM phiên bản ${d.bom ? d.bom.version : '—'}`, d.bom ? h('div', {}, h('p', { class: 'muted small' }, `Lập: ${d.bom.created_by_name} · duyệt: ${d.bom.approved_by_name || '—'} · hiệu lực ${d.bom.effective_from ? dmy(d.bom.effective_from) : '—'} · chốt cho lệnh ${dmy(String(d.bom.locked_at).slice(0, 10))}${d.bom.newer_version ? ` · đã có phiên bản ${d.bom.newer_version} (không áp dụng lại cho lệnh này)` : ''}`),
      tbl(['Vật tư', 'Nhóm', 'Lượng', 'Tính theo', 'Hao hụt'], d.bom.items.map(i => [`${i.code} · ${i.name}`, ({ chinh: 'NVL chính', phu: 'Vật tư phụ', bao_bi: 'Bao bì', ban_thanh_pham: 'Bán thành phẩm' })[i.category] || i.category, `${nf(i.qty_per_unit)} ${i.unit}`, i.basis === 'hop' ? '1 hộp' : '1 ' + o.unit, (i.loss_rate * 100).toLocaleString('vi-VN') + '%']))) : h('p', {}, '—')),
    sec('Phiếu xuất / nhập vật tư (ngày thực tế = ngày ký nhận)', tbl(['Phiếu', 'Loại', 'Ngày thực tế', 'Vật tư', 'Giao', 'Thực nhận', 'Người nhận', 'Trạng thái'], d.moves.map(m => [m.code, m.move_type === 'xuat' ? 'Xuất' : 'Nhập trả', dmy(m.actual_date), m.material_code, nf(m.quantity), m.received_qty != null ? nf(m.received_qty) : '—', m.receiver_name, ({ cho_ky_nhan: 'Chờ ký nhận', da_ky_nhan: 'Đã ký nhận', nhan_thieu: 'Nhận thiếu', tu_choi: 'Từ chối', huy: 'Hủy' })[m.status] || m.status]))),
    sec('Vật tư đã tiêu hao so với định mức', tbl(['Vật tư', 'Định mức cho số đạt QC', 'Thực xuất (trừ trả)', 'Chênh lệch'], d.consumed.map(x => [x.code, `${nf(x.norm_for_output)} ${x.unit}`, nf(x.net_issued), h('span', { class: Math.abs(x.diff) > x.norm_for_output * 0.05 ? 'risk qua_han' : '' }, nf(x.diff))]))),
    sec('Yêu cầu cấp phát & bàn giao', tbl(['Phiếu', 'Ngày', 'Người lập', 'Người nhận', 'Trạng thái'], d.requests.map(r => [r.code, dmy(r.created_at.slice(0, 10)), r.requester, r.receiver || '—', r.status]).concat(d.transfers.map(t => [t.code, dmy(t.created_at.slice(0, 10)), t.from_name, t.to_name || '—', `${nf(t.sent_qty)} → ${t.received_qty == null ? '…' : nf(t.received_qty)} · ${t.status}`])))),
    sec('Sản lượng thực tế & kết quả QC', tbl(['Báo cáo', 'Ngày', 'Công đoạn', 'Người làm', 'Hoàn thành', 'Đạt QC', 'Lỗi', 'Làm lại', 'Dở', 'Nghiệm thu'], d.reports.map(r => [r.code, dmy(r.work_date), r.stage_name, r.reporter, nf(r.quantity), nf(r.qc_pass), nf(r.qc_defect || r.qty_defect), nf(r.qty_rework), nf(r.qty_wip), r.accepted_by_name || r.status]))),
    sec('Vật tư thu hồi, hao hụt, chênh lệch đã giải trình', tbl(['Báo cáo', 'Vật tư', 'Trả lại', 'Hao hụt', 'Chênh lệch'], d.returns.map(x => [x.report_code, x.code, nf(x.returned), nf(x.loss), nf(x.diff)]).concat(d.losses.map(l => [l.lot_code, 'Bán thành phẩm', '—', nf(Math.abs(l.qty)), l.reason || l.action])))),
    sec('Bán thành phẩm', tbl(['Lô', 'Công đoạn', 'Số lượng', 'QC', 'Trạng thái', 'Người giữ'], d.lots.map(l => [l.code, l.stage_name, nf(l.qty), l.qc_status, l.phase === 'cho_dong_hop' ? 'Chờ đóng hộp' : l.status, l.holder || '—']))),
    sec('Tiền công', tbl(['Ngày', 'Nhân viên', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Trạng thái'], d.labor.map(e => [dmy(e.work_date), e.user_name, `${nf(e.qty)} ${e.unit}`, nf(e.rate), money(e.pay), { cho_duyet: 'Chờ nghiệm thu', da_duyet: 'Đã duyệt', tu_choi: 'Chưa duyệt' }[e.status]]))),
    sec('Đóng hộp & nhập thành phẩm (ngày thực tế = ngày kho xác nhận)', tbl(['Chứng từ', 'Ngày', 'Đề nghị', 'Thực nhận', 'Kho', 'Trạng thái'], d.packings.map(p => [p.code, dmy(p.created_at.slice(0, 10)), `${nf(p.boxes_full)} hộp + ${nf(p.partial_sets)}`, nf(p.sets_total), '—', p.status]).concat(d.fg.map(f => [f.code, dmy(f.actual_date), nf(f.requested_qty), nf(f.received_qty), f.warehouse_code, f.status])))),
    d.allocations.length ? sec('Chi phí chung được phân bổ', tbl(['Khoản', 'Kỳ', 'Loại', 'Số phân bổ'], d.allocations.map(a => [a.code, per(a.period), a.kind_label, money(a.amount)]))) : null);
});

async function pageOrderCheck(root) {
  const [rows, filt] = await Promise.all([api('/api/accounting/order-check?' + accQs()), accFilters(true)]);
  put(root, filt, section(`Đối chiếu lệnh sản xuất kỳ ${per(accf.period)}`, ['Lệnh', 'Sản phẩm', 'BOM', 'Trạng thái', 'Kế hoạch', 'Đạt QC', 'Nhập kho', 'Ghi công', 'Kết quả', ''], rows.map(r => [r.code, r.sku_name, 'v' + (r.bom_version || '—'), r.status_label, nf(r.plan_qty), nf(r.qc_pass), nf(r.imported), nf(r.labor_qty),
    r.ok ? h('span', { class: 'pill ok' }, 'Khớp') : h('span', { class: 'risk nguy_co', title: r.issues.join('\n') }, r.issues[0] + (r.issues.length > 1 ? ` (+${r.issues.length - 1})` : '')), btn('Hồ sơ lệnh', () => dossierPanel(r.id))]),
    'Lệnh phát sinh chứng từ trong kỳ (theo ngày thực tế). Bấm "Hồ sơ lệnh" để xem toàn bộ chứng từ gốc.'));
}

async function pageStockLedger(root) {
  const [d, filt] = await Promise.all([api('/api/accounting/stock-ledger?period=' + accf.period), accFilters(false)]);
  const sens = state.me.sensitive;
  const drill = (m) => openPanel(`Chứng từ ${m.code} kỳ ${per(accf.period)}`, async (body) => {
    const rows = await api(`/api/accounting/stock-ledger/${m.id}?period=${accf.period}`);
    put(body, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Ngày', 'Phiếu', 'Loại', 'Kho', 'Số lượng', 'Lệnh / NCC', 'Ghi chú'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, dmy(r.doc_date)), h('td', {}, r.code), h('td', {}, r.move_type === 'nhap' ? 'Nhập' : 'Xuất'), h('td', {}, r.warehouse_code), h('td', { class: 'num' }, nf(r.qty)), h('td', {}, r.order_code || r.supplier_name || '—'), h('td', { class: 'wrap' }, r.note || r.ref || ''))))));
  });
  put(root, filt,
    section(`Nhập – xuất – tồn vật tư kỳ ${per(d.period)}`, ['Mã', 'Tên', 'ĐVT', 'Tồn đầu', 'Nhập', 'Xuất', 'Tồn cuối'].concat(sens ? ['Giá trị tồn cuối'] : []).concat(['']), d.materials.map(m => [m.code, m.name, m.unit, nf(m.open_qty), nf(m.in_qty), nf(m.out_qty), h('b', {}, nf(m.close_qty))]
      .concat(sens ? [money(m.close_value)] : []).concat([btn('Chứng từ', () => drill(m))])), 'Chỉ tính phiếu đã ký nhận, theo ngày chứng từ thực tế'),
    section(`Nhập – xuất – tồn thành phẩm kỳ ${per(d.period)}`, ['Mã', 'Tên', 'ĐVT', 'Tồn đầu', 'Nhập', 'Xuất', 'Tồn cuối'], d.finished.map(k => [k.code, k.name, k.unit, nf(k.open_qty), nf(k.in_qty), nf(k.out_qty), h('b', {}, nf(k.close_qty))]), 'Nhập = kho xác nhận nhập thành phẩm / nhập mua; xuất = giao hàng, chuyển đổi'));
}

async function pageCostsBase(root, mode) {
  const [d, filt] = await Promise.all([api('/api/accounting/costs?period=' + accf.period), accFilters(false)]);
  if (mode === 'wip') {
    const rows = d.rows.filter(r => r.wip_cost > 0);
    return put(root, filt, card('Chi phí sản xuất dở dang', d.method, h('div', { class: 'kpis' }, [['Tổng chi phí lũy kế', d.totals.actual], ['Đã chuyển thành phẩm', d.totals.finished], ['Dở dang cuối kỳ', d.totals.wip]].map(([l, v]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', {}, money(v)))))),
      section('Dở dang theo lệnh', ['Lệnh', 'Sản phẩm', 'Trạng thái', 'Đạt QC', 'Bộ đang dở', 'Đã nhập kho', 'Giá thành đơn vị', 'Chi phí lũy kế', 'Đã chuyển TP', 'Dở dang', ''], rows.map(r => [r.code, r.sku_name, r.status_label, nf(r.qc_pass), nf(r.wip_qty), nf(r.imported),
        r.unit_cost == null ? '—' : money(r.unit_cost), money(r.actual_total), money(r.finished_cost), h('b', {}, money(r.wip_cost)), btn('Hồ sơ', () => dossierPanel(r.id))])));
  }
  put(root, filt, card(`Tập hợp chi phí sản xuất (lũy kế đến hết kỳ ${per(d.period)})`, 'Định mức tính theo sản lượng đạt QC thực tế; vật tư theo phiếu đã ký nhận; nhân công theo tiền công đã duyệt',
    pad(h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Khoản mục', 'Định mức', 'Thực tế', 'Chênh lệch'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, d.by_element.map(e => h('tr', {}, h('td', {}, e.label), h('td', { class: 'num' }, e.key === 'chung' ? '—' : money(e.standard)), h('td', { class: 'num' }, money(e.actual)), h('td', { class: 'num' }, e.key === 'chung' ? '—' : money(e.actual - e.standard)))),
        h('tr', {}, h('td', {}, h('b', {}, 'Cộng')), h('td', { class: 'num' }, money(d.totals.standard)), h('td', { class: 'num' }, h('b', {}, money(d.totals.actual))), h('td', { class: 'num' }, money(d.totals.variance))))))),
    section('Chi phí theo lệnh', ['Lệnh', 'Sản phẩm', 'NVL', 'Bao bì', 'Vật tư phụ', 'Nhân công', 'Chung', 'Thực tế', 'Định mức', 'Chênh lệch', 'Giá thành ĐV', ''], d.rows.map(r => [r.code, r.sku_name, ...['nvl', 'bao_bi', 'vat_tu_phu', 'nhan_cong', 'chung'].map(k => money(r.elements.find(e => e.key === k).actual)),
      h('b', {}, money(r.actual_total)), money(r.standard_total), h('span', { class: r.variance_total > r.standard_total * 0.05 ? 'risk qua_han' : '' }, money(r.variance_total)), r.unit_cost == null ? '—' : money(r.unit_cost), btn('Hồ sơ', () => dossierPanel(r.id))]),
      'Vật tư phụ: tạm tính theo định mức thực tế bình quân các chu kỳ — chưa đủ dữ liệu thì ghi "tạm tính / chưa xác định", không coi là 0'));
}
const pageCosts = (root) => pageCostsBase(root, 'all');
const pageWipCost = (root) => pageCostsBase(root, 'wip');

async function pagePools(root) {
  const rows = await api('/api/cost-pools');
  const f = h('form', { class: 'form-grid' }, field('Kỳ', h('input', { name: 'period', type: 'month', value: ym(), required: true })), field('Loại chi phí', select('kind', [['dien_nuoc', 'Điện, nước'], ['khau_hao', 'Khấu hao máy móc'], ['chung', 'Chi phí sản xuất chung khác'], ['khac', 'Khác']])),
    field('Số tiền (đ)', h('input', { name: 'amount', type: 'number', min: 0, required: true })), field('Tiêu thức phân bổ', select('basis', [['san_luong', 'Theo sản lượng đạt QC'], ['tien_cong', 'Theo tiền công đã duyệt'], ['vat_tu', 'Theo chi phí vật tư']])),
    field('Diễn giải', h('input', { name: 'note' })), submitBtn('Thêm khoản chi phí'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), '/api/cost-pools', formObj(f), r => `Đã thêm ${r.code}`)) render(); });
  const preview = (p) => () => openPanel('Phân bổ ' + p.code, async (body, close) => {
    const pv = await api(`/api/cost-pools/${p.id}/preview`);
    put(body, h('p', { class: 'muted small' }, `${p.kind_label} ${money(p.amount)} — ${p.basis_label}, kỳ ${per(p.period)}`),
      pv.length ? h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Lệnh', 'Giá trị tiêu thức', 'Số phân bổ'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, pv.map(r => h('tr', {}, h('td', {}, r.order_code), h('td', { class: 'num' }, nf(r.basis_value)), h('td', { class: 'num' }, money(r.amount))))))
        : h('p', { class: 'empty' }, 'Kỳ này chưa có số liệu theo tiêu thức đã chọn.'),
      pv.length && canDo('account') ? h('div', { style: 'margin-top:10px' }, btn('Xác nhận phân bổ', async (e) => { if (await tx(e.currentTarget, `/api/cost-pools/${p.id}/allocate`, {}, r => `Đã phân bổ cho ${r.orders} lệnh`)) { close(); render(); } }, true)) : null);
  });
  const unalloc = (p) => async (e) => { const reason = prompt('Lý do hủy phân bổ:'); if (!reason) return; if (await tx(e.currentTarget, `/api/cost-pools/${p.id}/unallocate`, { reason }, 'Đã hủy phân bổ')) render(); };
  put(root, card('Phân bổ chi phí sản xuất chung', 'Điện nước, khấu hao, chi phí chung — phân bổ cho các lệnh có phát sinh trong kỳ; kỳ đã khóa không phân bổ lại', canDo('account') ? f : null),
    section('Các khoản chi phí', ['Mã', 'Kỳ', 'Loại', 'Số tiền', 'Tiêu thức', 'Số lệnh', 'Trạng thái', ''], rows.map(p => [p.code, per(p.period), p.kind_label, money(p.amount), p.basis_label, p.orders || '—', p.status === 'da_phan_bo' ? 'Đã phân bổ' : 'Chưa phân bổ',
      p.status === 'chua_phan_bo' ? btn('Xem & phân bổ', preview(p), true) : canDo('account') ? btn('Hủy phân bổ', unalloc(p)) : ''])));
}

// ----- MISA -----
const misaf = { type: 'nhap_kho', map: 'vat_tu' };
async function pageMisaExport(root) {
  const [pv, mp, batches] = await Promise.all([api(`/api/misa/preview?doc_type=${misaf.type}&period=${accf.period}`), api('/api/misa/map?type=' + misaf.map), api('/api/misa/batches')]);
  const types = { nhap_kho: 'Phiếu nhập kho vật tư', xuat_kho: 'Phiếu xuất kho vật tư', nhap_tp: 'Phiếu nhập kho thành phẩm', xuat_ban: 'Phiếu xuất bán hàng', tien_cong: 'Bảng tiền công sản xuất' };
  const notSent = pv.rows.filter(r => r.status === 'chua_chuyen');
  const exp = async (e) => {
    if (!notSent.length) return toast('Không còn chứng từ chưa chuyển', true);
    if (pv.missing_maps.length && !confirm(`Còn ${pv.missing_maps.length} mã chưa ánh xạ MISA (sẽ dùng mã nội bộ). Vẫn xuất?`)) return;
    try { const r = await api('/api/misa/export', { method: 'POST', key: newKey(), body: { doc_type: misaf.type, period: accf.period } }); downloadXlsx(r.file_name, r.columns, r.rows, types[misaf.type]); toast(`Đã xuất ${r.batch}: trạng thái "đã chuyển"`); render(); } catch (err) { toast(err.message, true); }
    void e;
  };
  const redownload = (b) => async () => { try { const r = await api(`/api/misa/batches/${b.id}/file`); downloadXlsx(r.file_name, r.columns, r.rows, b.label); } catch (err) { toast(err.message, true); } };
  const mapInputs = mp.rows.map(r => [r, h('input', { value: r.misa_code || '', placeholder: 'Mã bên MISA', style: 'width:160px', 'aria-label': 'Mã MISA ' + r.code })]);
  const saveMap = async (e) => { try { const r = await api('/api/misa/map', { method: 'PUT', body: { object_type: misaf.map, rows: mapInputs.map(([r0, i]) => ({ local_code: r0.code, misa_code: i.value })) } }); toast(`Đã lưu ${r.saved} mã`); render(); } catch (err) { toast(err.message, true); } void e; };
  const filt = await accFilters(false);
  put(root, filt,
    h('section', { class: 'card filters' }, field('Loại chứng từ', select('t', Object.entries(types), misaf.type, { onchange: (e) => { misaf.type = e.target.value; render(); } }))),
    card(`${pv.label} kỳ ${per(pv.period)}`, `${notSent.length}/${pv.rows.length} dòng chưa chuyển. Cột theo biểu mẫu nhập khẩu thường dùng — đối chiếu với mẫu của phiên bản MISA đang dùng trước khi nhập.`,
      pad(pv.missing_maps.length ? h('p', { class: 'risk nguy_co', style: 'display:block' }, `Chưa ánh xạ: ${pv.missing_maps.slice(0, 8).join(', ')}${pv.missing_maps.length > 8 ? '…' : ''}`) : null,
        pv.locked ? h('p', { class: 'muted small' }, 'Kỳ đã khóa — vẫn xuất được dữ liệu, không sửa được chứng từ.') : null,
        h('div', { style: 'display:flex;gap:8px;margin:8px 0' }, canDo('account') ? btn(`Xuất Excel ${notSent.length} dòng chưa chuyển`, exp, true) : null),
        h('div', { class: 'scroll' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, pv.columns.concat(['Trạng thái']).map(x => h('th', { scope: 'col' }, x)))),
          h('tbody', {}, pv.rows.slice(0, 200).map(r => h('tr', { class: r.status === 'chua_chuyen' ? '' : 'muted' }, ...r.row.map(v => h('td', {}, typeof v === 'number' ? nf(v) : v)), h('td', {}, r.status_label)))))))),
    section('Các lô đã xuất', ['Lô', 'Loại', 'Kỳ', 'Số chứng từ', 'Đã đối chiếu', 'Chênh lệch', 'Người xuất', 'Lúc', ''], batches.map(b => [b.code, b.label, per(b.period), b.doc_count, b.reconciled, b.diffs, b.created_by_name, dmy(b.created_at.slice(0, 10)), btn('Tải lại file', redownload(b))]),
      'Chứng từ đã chuyển không xuất lại (chống chuyển trùng); tải lại file của lô cũ không đổi trạng thái'),
    card('Bảng ánh xạ mã ERP ↔ MISA', 'Mỗi mã MISA chỉ ứng với một mã nội bộ', h('div', { class: 'filters', style: 'padding:0 14px' }, field('Danh mục', select('m', Object.entries(mp.types), misaf.map, { onchange: (e) => { misaf.map = e.target.value; render(); } }))),
      pad(h('div', { class: 'scroll', style: 'max-height:420px' }, h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Mã nội bộ', 'Tên', 'Mã MISA'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, mapInputs.map(([r, i]) => h('tr', {}, h('td', {}, r.code), h('td', {}, r.name), h('td', {}, canDo('account') ? i : (r.misa_code || '—'))))))),
        canDo('account') ? h('div', { style: 'margin-top:8px' }, btn('Lưu ánh xạ', saveMap, true)) : null),
      h('p', { class: 'muted small', style: 'padding:0 14px 14px' }, 'Kết nối tự động qua API: chỉ triển khai sau khi kiểm tra tài liệu kỹ thuật, quyền truy cập và khả năng tích hợp của phiên bản MISA công ty đang dùng.')));
}
async function pageMisaRecon(root) {
  const st = misaf.st || '';
  const rows = await api('/api/misa/docs?' + new URLSearchParams(Object.entries({ status: st, period: accf.period }).filter(([, v]) => v)));
  const mark = (d, status) => async (e) => { const note = status === 'chenh_lech' ? prompt('Nội dung chênh lệch (số MISA, số ERP, nguyên nhân):') : (prompt('Ghi chú (không bắt buộc):') ?? ''); if (status === 'chenh_lech' && !note) return;
    if (await tx(e.currentTarget, `/api/misa/docs/${d.id}/reconcile`, { status, note }, 'Đã ghi kết quả đối chiếu')) render(); };
  const filt = await accFilters(false);
  put(root, filt, h('section', { class: 'card filters' }, field('Trạng thái', select('s', [['', 'Tất cả'], ['da_chuyen', 'Đã chuyển'], ['da_doi_chieu', 'Đã đối chiếu'], ['chenh_lech', 'Có chênh lệch']], st, { onchange: (e) => { misaf.st = e.target.value; render(); } }))),
    section('Đối chiếu dữ liệu với MISA', ['Loại', 'Số chứng từ', 'Kỳ', 'Lô xuất', state.me.sensitive ? 'Giá trị' : '', 'Trạng thái', 'Ghi chú', ''], rows.map(d => [d.label, d.doc_code, per(d.period), d.batch_code, d.amount != null ? money(d.amount) : '',
      h('span', { class: 'pill ' + (d.status === 'da_doi_chieu' ? 'ok' : d.status === 'chenh_lech' ? 'p0' : 'p1') }, d.status_label), h('span', { class: 'wrap small' }, d.note || ''),
      canDo('account') ? h('div', { class: 'actions' }, btn('Khớp', mark(d, 'da_doi_chieu'), true), btn('Có chênh lệch', mark(d, 'chenh_lech'))) : '']),
      'Chỉ ghi kết quả đối chiếu; không tự sửa hay ghi đè số liệu. Điều chỉnh phải qua chứng từ được duyệt.'));
}

async function pageLockPeriods(root) {
  const holder = h('div', {}), chk = await api('/api/accounting/period-check?period=' + accf.period).catch(() => null);
  await pagePeriods(holder);
  const filt = await accFilters(false);
  put(root, filt, chk ? card(`Kiểm tra trước khi khóa kỳ ${per(chk.period)}`, 'Khóa kỳ: không ghi / sửa chứng từ có ngày trong kỳ; điều chỉnh phải mở kỳ theo quy trình',
    h('div', { class: 'kpis' }, [['Phiếu kho chờ ký nhận', chk.pending_moves], ['Tiền công chờ nghiệm thu', chk.pending_labor], ['Chi phí chung chưa phân bổ', chk.unallocated_pools], ['Chứng từ chênh lệch MISA', chk.misa_diffs]]
      .map(([l, v]) => h('div', { class: 'kpi' + (v ? ' warn' : '') }, h('span', { class: 'muted small' }, l), h('b', {}, nf(v))))),
    pad(h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Loại chứng từ', 'Tổng', 'Chưa chuyển MISA'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, chk.misa.map(m => h('tr', {}, h('td', {}, m.label), h('td', { class: 'num' }, nf(m.total)), h('td', { class: 'num' }, m.not_sent ? h('b', {}, nf(m.not_sent)) : '0'))))))) : null,
    ...holder.childNodes);
}
