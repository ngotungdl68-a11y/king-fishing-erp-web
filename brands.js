'use strict';
// V2.11 — 09. Đối tác & Gia công → Danh mục thương hiệu (danh mục tập trung) + form "+ Thêm thương hiệu mới" dùng lại ở mọi màn hình.
// Dùng chung h(), api(), put(), field(), fieldH(), select(), tx(), openPanel(), card(), pad(), btn(), dmy(), state, render.

let BRF = { q: '', kind: '', status: '', active: '1' };
const BR_KIND = { noi_bo: 'Công ty (nội bộ)', oem: 'Khách hàng (OEM)' };
const BR_APPR = { cho_duyet: ['Chờ duyệt', 'p1'], da_duyet: ['Đã duyệt', 'ok'], tu_choi: ['Từ chối', 'p0'] };
const brApprPill = (s) => { const [l, c] = BR_APPR[s] || [s, '']; return h('span', { class: 'pill ' + c }, l); };
const BR_FIELD = { tao_moi: 'Tạo mới', name: 'Tên', short_name: 'Tên viết tắt', code: 'Mã thương hiệu', kind: 'Phân loại', owner_customer_id: 'Chủ sở hữu (đối tác)', owner_type: 'Loại chủ sở hữu', owner_name: 'Chủ sở hữu',
  manager_id: 'Người phụ trách', note: 'Ghi chú', logo: 'Logo', valid_from: 'Ngày hiệu lực', valid_to: 'Thời hạn', phe_duyet: 'Phê duyệt', trang_thai: 'Hoạt động', quyen_su_dung: 'Quyền sử dụng', ho_so: 'Hồ sơ pháp lý' };
const readFile = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });

// Form "+ Thêm thương hiệu mới": mở ngay tại màn hình đang làm (không mở trang khác, không mất dữ liệu đang nhập).
// Thương hiệu mới luôn vào Danh mục thương hiệu tập trung ở trạng thái "Chờ duyệt".
function brandNewForm({ kind, owner_customer_id, onCreated, onCancel } = {}) {
  const box = h('div', { class: 'brand-new' });
  (async () => {
    const [partners, meta, people] = await Promise.all([api('/api/partners?kind=khach_hang').catch(() => []), api('/api/production/meta').catch(() => ({ skus: [] })), api('/api/people').catch(() => [])]);
    // Gợi ý theo hàng hóa sản xuất của công ty: nhóm sản phẩm + tên thành phẩm trong danh mục (không dùng gợi ý tự nhớ của trình duyệt)
    const GROUP = { theo: 'Thẻo buộc sẵn', truc: 'Trục buộc sẵn', phao: 'Phao câu' };
    const prodList = 'br-prod-' + Math.random().toString(36).slice(2), userList = 'br-user-' + Math.random().toString(36).slice(2);
    // Chỉ gợi ý nhóm sản phẩm (lấy theo các nhóm đang có thành phẩm): Phao câu, Thẻo buộc sẵn, Trục buộc sẵn…
    const prodOpts = [...new Set(meta.skus.filter(k => k.product_group && (!k.kind || k.kind === 'thanh_pham')).map(k => GROUP[k.product_group] || k.product_group))];
    if (!prodOpts.length) prodOpts.push(...Object.values(GROUP));
    const name = h('input', { autocomplete: 'off', name: 'name', required: true, maxlength: 60, placeholder: 'VD: Câu Đài Việt' });
    const short = h('input', { autocomplete: 'off', name: 'short_name', maxlength: 20, placeholder: 'VD: CĐV' });
    const kindSel = select('kind', Object.entries(BR_KIND), kind || 'noi_bo');
    const owner = select('owner_customer_id', [['', '— Chọn khách / đối tác —']].concat(partners.map(c => [c.id, `${c.name}${c.is_oem ? ' (OEM)' : ''}`])), owner_customer_id || null);
    const ownerBox = field('Chủ sở hữu thương hiệu (khách / đối tác) *', owner);
    const product = h('input', { name: 'product', list: prodList, autocomplete: 'off', placeholder: 'VD: Phao câu, Thẻo buộc sẵn, Trục buộc sẵn…' });
    const requester = h('input', { name: 'requester', list: userList, autocomplete: 'off', value: (state.me.user && state.me.user.full_name) || '', placeholder: 'VD: Lê Thị Mai — Quản lý nhóm phao' });
    const note = h('input', { name: 'note', autocomplete: 'off', placeholder: 'VD: Dòng phao nano mới cho đại lý miền Tây, in thương hiệu trên tem và hộp 10 cái' });
    const lists = [h('datalist', { id: prodList }, ...prodOpts.map(v => h('option', { value: v }))), h('datalist', { id: userList }, ...people.map(u => h('option', { value: u.full_name })))];
    const simBox = h('div', { class: 'sim-warn', hidden: true });
    const confirm = h('input', { type: 'checkbox' });
    const sync = () => { const oem = kindSel.value === 'oem'; ownerBox.hidden = !oem; owner.required = oem; };
    kindSel.addEventListener('change', sync); sync();
    const checkSim = async () => {
      if (!name.value.trim()) { simBox.hidden = true; return; }
      const s = await api(`/api/brands/similar?name=${encodeURIComponent(name.value)}&short_name=${encodeURIComponent(short.value)}`).catch(() => []);
      simBox.hidden = !s.length; confirm.checked = false;
      put(simBox, h('b', {}, 'Có thương hiệu tên tương tự — kiểm tra để tránh tạo trùng: '), s.map(x => `${x.name} (${x.uid}${x.active ? '' : ', ngừng dùng'})`).join('; '),
        h('label', { style: 'display:flex;gap:6px;align-items:center;margin-top:6px;flex-direction:row' }, confirm, 'Tôi đã kiểm tra, đây là thương hiệu khác'));
    };
    name.addEventListener('change', checkSim); short.addEventListener('change', checkSim);
    const sub = h('button', { class: 'btn create', type: 'button' }, 'Gửi đề nghị thương hiệu');
    sub.addEventListener('click', async () => {
      if (!name.value.trim()) return toast('Nhập tên thương hiệu.', true);
      if (kindSel.value === 'oem' && !owner.value) return toast('Chọn chủ sở hữu thương hiệu.', true);
      if (!product.value.trim()) return toast('Nhập "Dùng cho sản phẩm".', true);
      const fullNote = [`Sản phẩm: ${product.value.trim()}`, requester.value.trim() && `Người đề nghị: ${requester.value.trim()}`, note.value.trim()].filter(Boolean).join(' · ');
      const body = { name: name.value, short_name: short.value, kind: kindSel.value, owner_customer_id: owner.value || null, note: fullNote, confirm_similar: confirm.checked };
      const r = await tx(sub, '/api/brands', body, r => `Đã gửi đề nghị thương hiệu ${r.name} (${r.uid}) — chờ duyệt. Được lưu nháp, chưa phát hành lệnh chính thức.`);
      if (r && onCreated) onCreated(r);
    });
    put(box, h('div', { class: 'bm-head' }, h('b', {}, '+ Thêm thương hiệu mới'), h('span', { class: 'muted small' }, 'Ghi vào Danh mục thương hiệu tập trung, chờ người khác duyệt. Không gõ tên thương hiệu tự do ở các phiếu khác.'),
        onCancel ? btn('Đóng', onCancel) : null),
      h('div', { class: 'form-grid' }, fieldH('Tên thương hiệu *', name, 'Đúng như in trên tem, hộp'), fieldH('Tên viết tắt', short, ''), field('Phân loại', kindSel), ownerBox,
        fieldH('Dùng cho sản phẩm *', product, 'Chọn nhóm sản phẩm sẽ in thương hiệu: Phao câu, Thẻo buộc sẵn, Trục buộc sẵn'),
        fieldH('Người đề nghị', requester, 'Tự điền tên bạn; đổi nếu đề nghị thay người khác'),
        h('label', { style: 'grid-column:1/-1' }, 'Ghi chú thêm', note), simBox, ...lists),
      h('div', { style: 'margin-top:8px' }, sub));
  })().catch(e => toast(e.message, true));
  return box;
}

// ----- Trang Danh mục thương hiệu -----
async function pageBrands(root) {
  const d = await api('/api/brands?' + new URLSearchParams(BRF));
  const set = (k) => (e) => { BRF[k] = e.target.value; if (k !== 'q') render(); };
  const q = h('input', { type: 'search', value: BRF.q, placeholder: 'Tên, mã, mã định danh…', oninput: set('q'), onkeydown: (e) => { if (e.key === 'Enter') render(); } });
  const newBox = h('div', { hidden: true, style: 'padding:0 14px 14px' });
  const openNew = () => { newBox.hidden = false; put(newBox, brandNewForm({ onCreated: (r) => { render(); brandDetail(r.id); }, onCancel: () => { newBox.hidden = true; } })); };
  put(root,
    card('Danh mục thương hiệu', 'Danh mục dùng chung cho khách hàng, thành phẩm, định mức, kế hoạch, lệnh sản xuất, giá — không tạo thương hiệu riêng ở từng phân hệ. Không xóa, chỉ ngừng sử dụng.',
      h('div', { class: 'filters', style: 'padding:0 14px 10px' }, field('Tìm', q), field('Phân loại', select('k', [['', 'Tất cả']].concat(Object.entries(BR_KIND)), BRF.kind, { onchange: set('kind') })),
        field('Phê duyệt', select('s', [['', 'Tất cả']].concat(Object.entries(BR_APPR).map(([k, [l]]) => [k, l])), BRF.status, { onchange: set('status') })),
        field('Hoạt động', select('a', [['1', 'Đang dùng'], ['0', 'Ngừng dùng'], ['', 'Tất cả']], BRF.active, { onchange: set('active') })),
        h('div', { style: 'display:flex;align-items:flex-end;gap:8px' }, btn('Tìm', () => render()), d.perms.propose ? btn('+ Thêm thương hiệu mới', openNew, true) : null)),
      newBox),
    section('Thương hiệu', ['Logo', 'Mã định danh', 'Mã', 'Tên thương hiệu', 'Phân loại', 'Chủ sở hữu', 'Đối tác được phép', 'Thời hạn', 'Phụ trách', 'Phê duyệt', 'Đang dùng', ''],
      d.rows.map(b => [b.logo ? h('img', { class: 'br-logo', src: `data:,`, alt: '', 'data-id': b.id }) : h('span', { class: 'br-logo-ph' }, (b.short_name || b.name).slice(0, 3)),
        b.uid, b.code, h('div', {}, h('b', {}, b.name), b.short_name ? h('div', { class: 'muted small' }, 'Viết tắt: ' + b.short_name) : null, b.active ? null : h('span', { class: 'pill off' }, 'Ngừng dùng')),
        BR_KIND[b.kind], b.owner_customer_name || b.owner_name || '—',
        h('span', { class: 'small' }, b.partners.filter(p => p.relation_label !== 'Chủ sở hữu').map(p => `${p.customer_name}${p.valid_to ? ' (đến ' + dmy(p.valid_to) + ')' : ''}${p.valid_now ? '' : ' — hết hạn'}`).join('; ') || '—'),
        b.valid_to ? dmy(b.valid_to) : 'Không thời hạn', b.manager_name || '—', brApprPill(b.approval_status),
        h('span', { class: 'small' }, `${b.usage.skus} SP · ${b.usage.orders} lệnh`), btn('Mở', () => brandDetail(b.id))])));
  // tải logo sau (không gửi ảnh trong danh sách)
  for (const img of root.querySelectorAll('img.br-logo')) api('/api/brands/' + img.dataset.id).then(x => { if (x.logo) img.src = x.logo; }).catch(() => {});
}

// ----- Hồ sơ một thương hiệu: thông tin, sửa (có lý do), phê duyệt, ngừng / dùng lại, quyền sử dụng, hồ sơ pháp lý, lịch sử -----
const brandDetail = (id) => openPanel('Hồ sơ thương hiệu', async (body, close) => {
  const [b, partners, people] = await Promise.all([api('/api/brands/' + id), api('/api/partners?kind=khach_hang').catch(() => []), api('/api/people').catch(() => [])]);
  const reload = () => { close(); brandDetail(id); };
  const act = async (path, payload, msg, el) => { if (await tx(el, path, payload, msg)) reload(); };
  const info = h('dl', { class: 'kv' }, ...[['Mã định danh (cố định)', b.uid], ['Mã thương hiệu', b.code], ['Tên', b.name], ['Tên viết tắt', b.short_name || '—'], ['Phân loại', BR_KIND[b.kind]],
    ['Chủ sở hữu', b.owner_customer_name || b.owner_name || '—'], ['Người phụ trách', b.manager_name || '—'], ['Hiệu lực', `${b.valid_from ? dmy(b.valid_from) : '—'} → ${b.valid_to ? dmy(b.valid_to) : 'không thời hạn'}`],
    ['Phê duyệt', h('span', {}, brApprPill(b.approval_status), b.approved_by_name ? ` ${b.approved_by_name}` : '', b.reject_reason ? ` — ${b.reject_reason}` : '')], ['Hoạt động', b.active ? 'Đang dùng' : 'Ngừng dùng'],
    ['Đề nghị bởi', `${b.created_by_name || '—'}${b.created_at ? ' · ' + dmy(b.created_at.slice(0, 10)) : ''}`], ['Đang dùng ở', `${b.usage.skus} sản phẩm · ${b.usage.plans} dòng kế hoạch · ${b.usage.orders} lệnh · ${b.usage.materials} bao bì / tem`],
    ['Ghi chú', b.note || '—']].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
  const parts = [h('div', { style: 'display:flex;gap:12px;align-items:center' }, b.logo ? h('img', { src: b.logo, alt: 'Logo ' + b.name, class: 'br-logo big' }) : null, h('h3', { style: 'margin:0' }, b.name)), info];
  // Phê duyệt (người duyệt khác người đề nghị)
  if (b.can_approve) parts.push(h('div', { class: 'actions', style: 'margin:8px 0' }, btn('Duyệt thương hiệu', (e) => act(`/api/brands/${id}/approve`, {}, 'Đã duyệt thương hiệu', e.currentTarget), true),
    btn('Từ chối', (e) => { const reason = prompt('Lý do từ chối:'); if (reason) act(`/api/brands/${id}/approve`, { decision: 'tu_choi', reason }, 'Đã từ chối', e.currentTarget); })));
  else if (b.approval_status === 'cho_duyet') parts.push(h('p', { class: 'muted small' }, b.perms.approve ? 'Bạn là người đề nghị — người khác có quyền phê duyệt sẽ duyệt.' : 'Chờ người có quyền phê duyệt.'));
  if (b.perms.deactivate) parts.push(h('div', { style: 'margin:6px 0' }, btn(b.active ? 'Ngừng sử dụng' : 'Dùng lại', (e) => { const reason = prompt(b.active ? 'Lý do ngừng sử dụng:' : 'Lý do dùng lại:'); if (reason) act(`/api/brands/${id}/active`, { active: !b.active, reason }, b.active ? 'Đã ngừng sử dụng (dữ liệu cũ giữ nguyên)' : 'Đã dùng lại', e.currentTarget); })));
  // Sửa thông tin
  if (b.can_edit) {
    const logoIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
    const f = h('form', { class: 'form-grid' }, fieldH('Tên thương hiệu', h('input', { name: 'name', value: b.name, maxlength: 60 }), 'Đổi tên được lưu lịch sử; chứng từ đã phát hành giữ tên cũ'),
      field('Tên viết tắt', h('input', { name: 'short_name', value: b.short_name || '' })),
      fieldH('Mã thương hiệu', h('input', { name: 'code', value: b.code, disabled: b.has_transactions }), b.has_transactions ? 'Đã có kế hoạch / lệnh: không đổi mã' : ''),
      field('Phân loại', select('kind', Object.entries(BR_KIND), b.kind, b.has_transactions ? { disabled: true } : {})),
      field('Chủ sở hữu (khách / đối tác)', select('owner_customer_id', [['', 'Công ty']].concat(partners.map(c => [c.id, c.name])), b.owner_customer_id, b.has_transactions ? { disabled: true } : {})),
      field('Người phụ trách', select('manager_id', [['', '—']].concat(people.map(u => [u.id, u.full_name])), b.manager_id)),
      b.perms.legal ? field('Ngày hiệu lực', h('input', { name: 'valid_from', type: 'date', value: b.valid_from || '' })) : null,
      b.perms.legal ? field('Thời hạn sử dụng', h('input', { name: 'valid_to', type: 'date', value: b.valid_to || '' })) : null,
      fieldH('Logo', logoIn, 'PNG / JPG / WEBP, tối đa 300 KB'), h('label', { style: 'grid-column:1/-1' }, 'Ghi chú', h('input', { name: 'note', value: b.note || '' })),
      fieldH('Lý do thay đổi', h('input', { name: 'reason', placeholder: 'Bắt buộc khi đổi tên / mã / phân loại / chủ sở hữu thương hiệu đã duyệt' }), ''), submitBtn('Lưu thay đổi'));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const x = formObj(f);
      for (const el of f.querySelectorAll('[disabled]')) delete x[el.name];
      if (logoIn.files[0]) { if (logoIn.files[0].size > 300000) return toast('Logo tối đa 300 KB.', true); x.logo = await readFile(logoIn.files[0]); }
      if (await tx(f.querySelector('button[type=submit]'), '/api/brands/' + id, x, 'Đã lưu (có lịch sử thay đổi)')) reload(); });
    parts.push(h('details', {}, h('summary', {}, 'Sửa thông tin thương hiệu'), f));
  }
  // Quyền sử dụng / đối tác liên quan
  const canRight = b.perms.edit || b.perms.legal;
  const pf = h('form', { class: 'form-grid' }, field('Khách hàng / đối tác', select('customer_id', partners.map(c => [c.id, c.name]))), field('Quan hệ', select('relation', [['duoc_phep', 'Được phép sử dụng'], ['so_huu', 'Chủ sở hữu']])),
    field('Hiệu lực từ', h('input', { name: 'valid_from', type: 'date' })), field('Đến ngày', h('input', { name: 'valid_to', type: 'date' })), field('Căn cứ (hợp đồng, giấy phép)', h('input', { name: 'note' })), submitBtn('Cấp / cập nhật quyền'));
  pf.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(pf.querySelector('button[type=submit]'), `/api/brands/${id}/partners`, formObj(pf), 'Đã cập nhật quyền sử dụng')) reload(); });
  parts.push(h('div', { class: 'g-sec' }, h('h3', {}, 'Khách hàng / đối tác liên quan và quyền sử dụng'),
    h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Khách / đối tác', 'Quan hệ', 'Hiệu lực', 'Căn cứ', 'Tình trạng', ''].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, b.partners.length ? b.partners.map(p => h('tr', { class: p.active ? '' : 'muted' }, h('td', {}, p.customer_name), h('td', {}, p.relation_label), h('td', {}, `${p.valid_from ? dmy(p.valid_from) : '—'} → ${p.valid_to ? dmy(p.valid_to) : 'không thời hạn'}`), h('td', { class: 'small' }, p.note || '—'),
        h('td', {}, !p.active ? 'Đã thu hồi' : p.valid_now ? h('span', { class: 'pill ok' }, 'Còn hiệu lực') : h('span', { class: 'pill p0' }, 'Hết hạn')),
        h('td', {}, p.active && canRight ? btn('Thu hồi', (e) => { const reason = prompt('Lý do thu hồi quyền:'); if (reason) act(`/api/brands/partners/${p.id}/stop`, { reason }, 'Đã thu hồi', e.currentTarget); }) : ''))) : [h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'Chưa có đối tác liên quan.'))])),
    canRight ? h('details', {}, h('summary', {}, 'Cấp quyền sử dụng cho khách / đối tác'), pf) : null));
  // Hồ sơ pháp lý
  if (b.can_see_docs) {
    const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,application/pdf' });
    const df = h('form', { class: 'form-grid' }, field('Loại hồ sơ', select('kind', [['ho_so_dang_ky', 'Hồ sơ đăng ký nhãn hiệu'], ['van_bang', 'Văn bằng bảo hộ'], ['quyen_su_dung', 'Giấy phép / hợp đồng quyền sử dụng'], ['khac', 'Tài liệu khác']])),
      field('Tên hồ sơ *', h('input', { name: 'title', required: true })), field('Số hồ sơ / số văn bằng', h('input', { name: 'number' })), field('Ngày cấp', h('input', { name: 'issued_date', type: 'date' })),
      field('Ngày hết hạn', h('input', { name: 'expiry_date', type: 'date' })), field('Đường dẫn tài liệu', h('input', { name: 'url', placeholder: 'https://…' })), fieldH('Hoặc tệp (≤ 2 MB)', file, 'Ảnh hoặc PDF'), submitBtn('Thêm hồ sơ'));
    df.addEventListener('submit', async (e) => { e.preventDefault(); const x = formObj(df); if (file.files[0]) { if (file.files[0].size > 2e6) return toast('Tệp tối đa 2 MB — dùng đường dẫn.', true); x.data_url = await readFile(file.files[0]); }
      if (await tx(df.querySelector('button[type=submit]'), `/api/brands/${id}/docs`, x, 'Đã thêm hồ sơ')) reload(); });
    parts.push(h('div', { class: 'g-sec' }, h('h3', {}, 'Hồ sơ pháp lý'),
      h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Loại', 'Hồ sơ', 'Số', 'Ngày cấp', 'Hết hạn', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, b.docs.length ? b.docs.map(x => h('tr', {}, h('td', {}, x.kind_label), h('td', {}, x.url || x.data_url ? h('a', { href: x.url || x.data_url, target: '_blank', rel: 'noopener' }, x.title) : x.title), h('td', {}, x.number || '—'),
          h('td', {}, x.issued_date ? dmy(x.issued_date) : '—'), h('td', {}, x.expiry_date ? dmy(x.expiry_date) : '—'),
          h('td', {}, b.perms.legal ? select('st', [['hien_hanh', 'Hiện hành'], ['can_cap_nhat', 'Cần cập nhật'], ['an', 'Ẩn']], x.status, { onchange: (e) => act(`/api/brands/docs/${x.id}`, { status: e.target.value }, 'Đã đổi trạng thái hồ sơ', null) }) : x.status === 'hien_hanh' ? 'Hiện hành' : 'Cần cập nhật')))
          : [h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'Chưa có hồ sơ.'))])),
      b.perms.legal ? h('details', {}, h('summary', {}, 'Thêm hồ sơ pháp lý'), df) : null));
  } else parts.push(h('p', { class: 'muted small' }, `Hồ sơ pháp lý: ${b.doc_count} tài liệu (chỉ người quản lý hồ sơ pháp lý xem được).`));
  // Lịch sử thay đổi
  parts.push(h('div', { class: 'g-sec' }, h('h3', {}, 'Lịch sử thay đổi'), h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Thời gian', 'Người', 'Nội dung', 'Trước', 'Sau', 'Lý do'].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, b.history.map(x => h('tr', {}, h('td', {}, x.at.slice(0, 16).replace('T', ' ')), h('td', {}, x.user_name || '—'), h('td', {}, BR_FIELD[x.field] || x.field), h('td', { class: 'small' }, x.old_value || '—'), h('td', { class: 'small' }, x.new_value || '—'), h('td', { class: 'small' }, x.reason || '—')))))));
  put(body, ...parts);
});

// ----- Hồ sơ khách hàng: thương hiệu liên quan (chọn từ danh mục, không gõ tự do) -----
const customerBrandsPanel = (c) => openPanel('Thương hiệu của ' + c.name, async (body, close) => {
  const d = await api('/api/brands?active=1');
  const mine = d.rows.filter(b => b.owner_customer_id === c.id || b.partners.some(p => p.customer_id === c.id));
  const reload = () => { close(); customerBrandsPanel(c); };
  const canRight = d.perms.edit || d.perms.legal;
  const f = h('form', { class: 'form-grid' }, field('Thương hiệu (chọn trong danh mục)', select('brand', d.rows.filter(b => !mine.includes(b)).map(b => [b.id, `${b.name} (${b.uid})${b.approval_status === 'cho_duyet' ? ' — chờ duyệt' : ''}`]))),
    field('Quan hệ', select('relation', [['duoc_phep', 'Được phép sử dụng'], ['so_huu', 'Chủ sở hữu']])), field('Đến ngày', h('input', { name: 'valid_to', type: 'date' })), field('Căn cứ', h('input', { name: 'note' })), submitBtn('Liên kết thương hiệu'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const x = formObj(f); if (await tx(f.querySelector('button[type=submit]'), `/api/brands/${x.brand}/partners`, { customer_id: c.id, relation: x.relation, valid_to: x.valid_to, note: x.note }, 'Đã liên kết')) reload(); });
  const newBox = h('div', { hidden: true });
  put(body, h('p', { class: 'muted small' }, 'Một khách hàng có thể có nhiều thương hiệu. Chủ sở hữu thương hiệu có thể khác khách đặt hàng — khách đặt hàng phải được cấp quyền sử dụng.'),
    h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Thương hiệu', 'Quan hệ', 'Hiệu lực đến', 'Phê duyệt', ''].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, mine.length ? mine.map(b => { const p = b.partners.find(x => x.customer_id === c.id); return h('tr', {}, h('td', {}, b.name), h('td', {}, b.owner_customer_id === c.id ? 'Chủ sở hữu' : (p ? p.relation_label : '')), h('td', {}, p && p.valid_to ? dmy(p.valid_to) : 'Không thời hạn'), h('td', {}, brApprPill(b.approval_status)), h('td', {}, btn('Mở', () => brandDetail(b.id)))); })
        : [h('tr', {}, h('td', { colspan: 5, class: 'muted' }, 'Chưa có thương hiệu.'))])),
    canRight ? h('details', {}, h('summary', {}, 'Liên kết thương hiệu có sẵn'), f) : null,
    d.perms.propose ? h('div', { style: 'margin-top:8px' }, btn('+ Thêm thương hiệu mới', () => { newBox.hidden = false; put(newBox, brandNewForm({ kind: c.is_oem ? 'oem' : 'noi_bo', owner_customer_id: c.is_oem ? c.id : null, onCreated: reload, onCancel: () => { newBox.hidden = true; } })); })) : null,
    newBox);
});
