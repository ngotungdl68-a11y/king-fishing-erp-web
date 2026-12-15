'use strict';
// Các phân hệ: Danh mục nền, Tài khoản & phân quyền, Vật tư & Kho, Đổi mật khẩu.
// Dùng chung h(), api(), toast(), state, fmtMoney, newKey từ app.js (nạp sau file này; chỉ gọi khi chạy).

const FIELD_LABELS = {
  code: 'Mã', name: 'Tên', unit: 'Đơn vị', group_name: 'Nhóm', min_stock: 'Tồn tối thiểu', unit_price: 'Đơn giá',
  department_id: 'Bộ phận', manager_id: 'Người phụ trách', warehouse_id: 'Kho', workshop_id: 'Xưởng', is_oem: 'Khách OEM', brand_id: 'Thương hiệu',
  leader_id: 'Người quản lý', scope_note: 'Phạm vi công việc', product_group: 'Quy trình kỹ thuật', parent_id: 'Thuộc nhóm (nếu là tổ)', team_id: 'Nhóm sản xuất', note: 'Ghi chú',
  category: 'Nhóm vật tư', consume_method: 'Cách tính tiêu hao', use_unit: 'Đơn vị sử dụng', conv_factor: 'Hệ số quy đổi (1 ĐV nhập = ? ĐV dùng)', function: 'Chức năng kho', location: 'Vị trí', owner: 'Chủ sở hữu', keeper_id: 'Người chịu trách nhiệm'
};
// Lựa chọn cố định (máy chủ kiểm tra lại)
const ENUMS = {
  function: [['vat_tu', 'Kho vật tư sản xuất'], ['thanh_pham', 'Kho thành phẩm'], ['ban_thanh_pham', 'Khu bán thành phẩm'], ['kinh_doanh', 'Kho hàng kinh doanh'], ['oem', 'Kho hàng OEM của khách']],
  product_group: [['theo', 'Thẻo'], ['truc', 'Trục'], ['phao', 'Phao']],
  category: [['chinh', 'NVL chính (lưỡi, cước…)'], ['phu', 'Vật tư phụ tiêu hao (keo, dây dù…)'], ['bao_bi', 'Bao bì (hộp, tem, mã vạch…)'], ['ban_thanh_pham', 'Bán thành phẩm']],
  kind: [['khach_hang', 'Khách hàng'], ['ncc', 'Nhà cung cấp'], ['ca_hai', 'Cả hai']],
  consume_method: [['dinh_muc', 'Theo định mức từng bộ'], ['chu_ky', 'Theo chu kỳ sử dụng'], ['dong_goi', 'Theo số hộp khi đóng gói']]
};
const REF_SOURCE = { department_id: 'departments', workshop_id: 'workshops', warehouse_id: 'warehouses', brand_id: 'brands', manager_id: 'people', leader_id: 'people', keeper_id: 'people', parent_id: 'teams', team_id: 'teams' };
const MOVE_STATUS = { cho_ky_nhan: ['Chờ ký nhận', 'p1'], da_ky_nhan: ['Đã ký nhận', 'ok'], da_huy: ['Đã hủy', 'off'], nhan_thieu: ['Nhận thiếu', 'p1'], tu_choi: ['Từ chối', 'off'], chuyen_doi: ['Ghi nhận lô tồn chuyển đổi (không đổi tồn)', 'off'] };

function put(root, ...kids) { root.replaceChildren(...kids.flat().filter(k => k != null && k !== false)); }
function field(label, input) { return h('label', {}, label, input); }
function select(name, options, value, extra = {}) {
  const s = h('select', { name, ...extra }, options.map(([v, l]) => h('option', { value: v }, l)));
  if (value != null) s.value = String(value);
  return s;
}
async function loadRefs(fields) {
  const out = {};
  for (const f of fields) {
    const src = REF_SOURCE[f]; if (!src) continue;
    const rows = src === 'people' ? await api('/api/people') : await api('/api/catalog/' + src);
    out[f] = rows.map(r => [r.id, r.code ? `${r.code} · ${r.name}` : r.full_name]);
  }
  return out;
}

// ---------- Danh mục nền ----------
let catalogTab = 'workshops';
async function pageCatalog(root) {
  const cats = await api('/api/catalog');
  const cat = cats.find(c => c.key === catalogTab) || cats[0];
  const canEdit = state.me.actions.includes('manage_catalog');
  const [rows, refs] = await Promise.all([api(`/api/catalog/${cat.key}${canEdit ? '?all=1' : ''}`), loadRefs(cat.fields)]);
  const shownFields = cat.fields.filter(f => !(f === 'workshop_id' && (refs[f] || []).length <= 1 && cat.key !== 'workshops'));
  const refName = (f, v) => { const o = (refs[f] || []).find(x => String(x[0]) === String(v)); return o ? o[1] : ''; };
  let editing = null;

  const form = h('form', { class: 'form-grid' });
  const buildForm = (row) => {
    editing = row;
    form.replaceChildren(...cat.fields.map(f => {
      const v = row ? row[f] : '';
      // Một địa điểm sản xuất: không bắt chọn Xưởng cho nhóm/kho (máy chủ tự gắn) — V2.4
      if (f === 'workshop_id' && (refs[f] || []).length <= 1 && ['teams', 'warehouses', 'machines'].includes(cat.key)) return h('input', { type: 'hidden', name: f, value: v || ((refs[f] || [])[0] || [''])[0] });
      if (ENUMS[f]) return field(FIELD_LABELS[f], select(f, (f === 'product_group' ? [['', '— (tổ: theo nhóm) —']] : []).concat(ENUMS[f]), v ?? ''));
      if (f === 'parent_id') return field(FIELD_LABELS[f], select(f, [['', '— Đây là nhóm sản xuất —']].concat((refs[f] || []).filter(o => !row || String(o[0]) !== String(row.id))), v ?? ''));
      if (REF_SOURCE[f]) return field(FIELD_LABELS[f], select(f, [['', '— Không —']].concat(refs[f] || []), v ?? ''));
      if (f === 'is_oem') return field(FIELD_LABELS[f], select(f, [['0', 'Không'], ['1', 'Có']], v ? 1 : 0));
      const num = ['min_stock', 'unit_price'].includes(f);
      return field(FIELD_LABELS[f] || f, h('input', { name: f, value: v ?? '', type: num ? 'number' : 'text', min: num ? 0 : null, step: num ? 'any' : null, required: ['code', 'name', 'unit'].includes(f) }));
    }), h('div', { style: 'display:flex;gap:8px;align-items:flex-end' },
      h('button', { class: 'btn primary', type: 'submit' }, row ? 'Lưu thay đổi' : 'Thêm mới'),
      row ? h('button', { class: 'btn', type: 'button', onclick: () => buildForm(null) }, 'Hủy sửa') : null));
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    try {
      if (editing) await api(`/api/catalog/${cat.key}/${editing.id}`, { method: 'PATCH', body: v });
      else await api(`/api/catalog/${cat.key}`, { method: 'POST', body: v });
      toast(editing ? 'Đã lưu' : 'Đã thêm ' + v.code); render();
    } catch (err) { toast(err.message, true); }
  });
  buildForm(null);

  const toggle = (r) => async () => {
    try { await api(`/api/catalog/${cat.key}/${r.id}`, { method: 'PATCH', body: { active: r.active ? 0 : 1 } }); toast(r.active ? 'Đã ngừng sử dụng ' + r.code : 'Đã dùng lại ' + r.code); render(); }
    catch (err) { toast(err.message, true); }
  };
  const cell = (r, f) => {
    if (ENUMS[f]) return (ENUMS[f].find(x => x[0] === r[f]) || ['', r[f] || ''])[1];
    if (REF_SOURCE[f]) return refName(f, r[f]);
    if (f === 'is_oem') return r[f] ? 'Có' : '';
    if (f === 'unit_price') return fmtMoney(r[f]);
    return r[f] ?? '';
  };

  put(root, 
    h('div', { class: 'tabs', role: 'tablist' }, cats.map(c => h('button', { type: 'button', role: 'tab', class: 'tab' + (c.key === cat.key ? ' on' : ''), onclick: () => { catalogTab = c.key; render(); } }, c.label))),
    canEdit ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Thêm / sửa ' + cat.label.toLowerCase()), h('span', { class: 'muted small' }, 'Mã không trùng · không xóa, chỉ ngừng sử dụng · mọi thay đổi ghi nhật ký')), form) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, cat.label), h('span', { class: 'muted small' }, rows.length + ' bản ghi')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' },
        h('thead', {}, h('tr', {}, shownFields.map(f => h('th', { scope: 'col' }, FIELD_LABELS[f] || f)), h('th', { scope: 'col' }, 'Trạng thái'), canEdit ? h('th', { scope: 'col' }, 'Thao tác') : null)),
        h('tbody', {}, rows.map(r => h('tr', {},
          shownFields.map(f => h('td', { 'data-label': FIELD_LABELS[f] || f, class: f === 'unit_price' || f === 'min_stock' ? 'num' : '' }, f === 'code' ? h('strong', {}, r[f]) : cell(r, f))),
          h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'pill ' + (r.active ? 'ok' : 'off') }, r.active ? 'Đang dùng' : 'Ngừng')),
          canEdit ? h('td', { 'data-label': 'Thao tác' }, h('div', { style: 'display:flex;gap:6px' },
            h('button', { class: 'btn', type: 'button', onclick: () => { buildForm(r); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Sửa'),
            h('button', { class: 'btn', type: 'button', onclick: toggle(r) }, r.active ? 'Ngừng' : 'Dùng lại'))) : null)))))),
    rows.length ? null : h('p', { class: 'empty' }, 'Chưa có dữ liệu.'),
    cat.key === 'teams' ? await teamMembersCard() : null);
}

// Nhóm sản xuất (V2.4): người quản lý, nhân viên (một người có thể thuộc nhiều nhóm, làm nhiều công đoạn), máy móc, công đoạn, định mức năng suất.
// Phân bổ có thời hạn; kết thúc phân bổ thay vì xóa để giữ lịch sử.
async function teamMembersCard() {
  const [teams, people] = await Promise.all([api('/api/production/teams'), api('/api/people')]);
  const can = state.me.actions.includes('manage_catalog') || (state.me.actions.includes('submit'));
  const f = h('form', { class: 'form-grid' }, field('Nhóm / tổ', select('team', teams.map(t => [t.id, (t.parent_id ? '— ' : '') + t.name]))), field('Nhân viên', select('user_id', people.map(p => [p.id, p.full_name]))),
    field('Từ ngày', h('input', { name: 'valid_from', type: 'date', value: new Date().toISOString().slice(0, 10) })), field('Đến ngày (để trống = chưa hết)', h('input', { name: 'valid_to', type: 'date' })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Phân bổ vào nhóm')));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); try { await api(`/api/production/teams/${v.team}/members`, { method: 'POST', key: newKey(), body: v }); toast('Đã phân bổ'); render(); } catch (err) { toast(err.message, true); } });
  const end = (t, m) => async () => { try { await api(`/api/production/teams/${t.id}/members/${m.id}/end`, { method: 'POST', key: newKey(), body: {} }); toast('Đã kết thúc phân bổ'); render(); } catch (err) { toast(err.message, true); } };
  const setNorm = (t, st) => async (e) => {
    const v = Number(e.target.value); if (!(v > 0)) return;
    try { await api(`/api/production/teams/${t.id}/norms`, { method: 'POST', key: newKey(), body: { stage_id: st.id, qty_per_shift: v } }); toast(`Đã lưu định mức ${st.name}: ${v.toLocaleString('vi-VN')}/ca`); } catch (err) { toast(err.message, true); }
  };
  const PG = Object.fromEntries(ENUMS.product_group);
  return [...teams.filter(t => !t.parent_id).map(t => {
    const subs = teams.filter(x => x.parent_id === t.id);
    return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, `${t.name}`), h('span', { class: 'muted small' }, `Mã ${t.code} · quy trình ${PG[t.product_group] || t.product_group || '—'} · quản lý ${t.leader_name || '—'}${subs.length ? ' · tổ: ' + subs.map(x => x.name).join(', ') : ''}`)),
      h('div', { class: 'grp-grid' },
        h('div', {}, h('h3', {}, 'Nhân viên'), h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' },
          [t, ...subs].flatMap(x => x.members.filter(m => m.active).map(m => h('span', { class: 'chip', style: 'display:inline-flex;align-items:center;gap:6px' }, m.full_name + (x.parent_id ? ` (${x.name})` : ''),
            can ? h('button', { class: 'btn link', type: 'button', style: 'height:auto;padding:0', title: 'Kết thúc phân bổ', onclick: end(x, m) }, '×') : null)))),
          h('p', { class: 'muted small' }, 'Đã kết thúc: ' + ([t, ...subs].flatMap(x => x.members.filter(m => !m.active).map(m => `${m.full_name} (đến ${dmyVi(m.valid_to)})`)).join(', ') || '—'))),
        h('div', {}, h('h3', {}, 'Máy móc'), t.machines.length ? h('ul', { class: 'plain' }, t.machines.map(x => h('li', {}, `${x.code} · ${x.name}`))) : h('p', { class: 'muted small' }, 'Chưa khai báo (thêm ở danh mục Máy móc).')),
        h('div', {}, h('h3', {}, 'Công đoạn và định mức năng suất (sản lượng / ca)'),
          h('table', { class: 'mini' }, h('tbody', {}, t.stages.map(st => { const n = t.norms.find(x => x.stage_id === st.id);
            return h('tr', {}, h('td', {}, `${st.seq}. ${st.name}${st.is_final ? ' (cuối)' : ''}`), h('td', { class: 'num' }, can ? h('input', { type: 'number', min: 1, step: 'any', value: n ? n.qty_per_shift : '', placeholder: '—', style: 'width:110px;height:30px', 'aria-label': 'Định mức ' + st.name, onchange: setNorm(t, st) }) : (n ? n.qty_per_shift.toLocaleString('vi-VN') : '—'))); }))))));
  }), can ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phân bổ nhân viên vào nhóm / tổ'), h('span', { class: 'muted small' }, 'Một nhân viên có thể thuộc nhiều nhóm và làm nhiều công đoạn; công đoạn cụ thể giao trong Phân công sản xuất')), f) : null];
}
const dmyVi = (d) => d ? d.split('-').reverse().join('/') : '';

// ---------- Tài khoản & phân quyền ----------
async function pageUsers(root) {
  if (!state.me.actions.includes('manage_users')) { put(root, h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Chỉ vai trò Quản trị hệ thống được quản lý tài khoản và phân quyền.'))); return; }
  const [users, roles, workshops, departments] = await Promise.all([api('/api/users'), api('/api/roles'), api('/api/catalog/workshops'), api('/api/catalog/departments')]);
  const wsOpts = [['', 'Toàn công ty']].concat(workshops.map(w => [w.id, `${w.code} · ${w.name}`]));
  const depOpts = [['', '— Không —']].concat(departments.map(d => [d.id, d.name]));
  const secret = h('div', { hidden: true, class: 'card', style: 'padding:12px 14px;background:#FFF8E8;border-color:#F0D38C' });
  const showSecret = (who, pw) => {
    secret.hidden = false;
    secret.replaceChildren(h('strong', {}, `Mật khẩu tạm của ${who}: `), h('code', { style: 'font-size:15px;user-select:all' }, pw),
      h('p', { class: 'muted small', style: 'margin:6px 0 0' }, 'Chỉ hiện một lần. Gửi riêng cho người dùng; họ sẽ phải đổi mật khẩu khi đăng nhập lần đầu.'));
  };

  const create = h('form', { class: 'form-grid' },
    field('Tên đăng nhập', h('input', { name: 'username', required: true, placeholder: 'vd: nguyenvana' })),
    field('Họ tên', h('input', { name: 'full_name', required: true })),
    field('Chức vụ', h('input', { name: 'position' })),
    field('Bộ phận', select('department_id', depOpts)),
    field('Xưởng', select('workshop_id', wsOpts)),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Tạo tài khoản')));
  create.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(create));
    try { const r = await api('/api/users', { method: 'POST', body: v }); await render(); root.prepend(secret); showSecret(v.username, r.temp_password); }
    catch (err) { toast(err.message, true); }
  });

  const grant = h('form', { class: 'form-grid' },
    field('Tài khoản', select('user_id', users.filter(u => u.id !== state.me.user.id).map(u => [u.id, `${u.username} · ${u.full_name}`]))),
    field('Vai trò', select('role', roles.map(r => [r.key, r.label]))),
    field('Xưởng (phạm vi)', select('workshop_id', wsOpts)),
    field('Bộ phận', select('department_id', depOpts)),
    field('Hạn mức phê duyệt (₫)', h('input', { name: 'approval_limit', type: 'number', min: 0, value: 0 })),
    field('Hiệu lực từ', h('input', { name: 'valid_from', type: 'date' })),
    field('Đến', h('input', { name: 'valid_to', type: 'date' })),
    field('Lý do', h('input', { name: 'reason' })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Cấp vai trò')));
  grant.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(grant));
    try { await api(`/api/users/${v.user_id}/roles`, { method: 'POST', body: v }); toast('Đã cấp vai trò'); render(); } catch (err) { toast(err.message, true); }
  });

  const revoke = (u, r) => async () => {
    const reason = prompt(`Thu hồi vai trò "${r.label}" của ${u.username}? Nhập lý do:`); if (!reason) return;
    try { await api(`/api/users/${u.id}/roles/${r.id}`, { method: 'DELETE', body: { reason } }); toast('Đã thu hồi'); render(); } catch (err) { toast(err.message, true); }
  };
  const act = (u, kind) => async () => {
    try {
      if (kind === 'reset') { const r = await api(`/api/users/${u.id}/reset-password`, { method: 'POST' }); await render(); root.prepend(secret); showSecret(u.username, r.temp_password); }
      else { await api(`/api/users/${u.id}`, { method: 'PATCH', body: { active: u.active ? 0 : 1 } }); toast(u.active ? 'Đã khóa ' + u.username : 'Đã mở ' + u.username); render(); }
    } catch (err) { toast(err.message, true); }
  };
  const self = (u) => u.id === state.me.user.id;
  const today = new Date().toISOString().slice(0, 10);

  put(root, 
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tạo tài khoản'), h('span', { class: 'muted small' }, 'Hệ thống sinh mật khẩu tạm')), create),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Cấp vai trò'), h('span', { class: 'muted small' }, 'Không tự cấp quyền cho chính mình · hạn mức chỉ cho vai trò có quyền duyệt · mọi thay đổi ghi nhật ký')), grant),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tài khoản'), h('span', { class: 'muted small' }, users.length + ' tài khoản')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' },
        h('thead', {}, h('tr', {}, ['Tài khoản', 'Họ tên', 'Bộ phận / Xưởng', 'Vai trò (phạm vi · hạn mức · hiệu lực)', 'Trạng thái', 'Thao tác'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, users.map(u => h('tr', {},
          h('td', { 'data-label': 'Tài khoản' }, h('strong', {}, u.username)),
          h('td', { 'data-label': 'Họ tên' }, u.full_name, u.position ? h('div', { class: 'muted small' }, u.position) : null),
          h('td', { 'data-label': 'Bộ phận / Xưởng' }, [u.department_name, u.workshop_code].filter(Boolean).join(' · ')),
          h('td', { class: 'wrap', 'data-label': 'Vai trò' }, h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px' }, u.roles.map(r => {
            const expired = r.valid_to && r.valid_to < today;
            return h('span', { class: 'pill ' + (expired ? 'off' : 'p2'), style: 'display:inline-flex;align-items:center;gap:4px' },
              [r.label, r.workshop_code, r.approval_limit ? fmtMoney(r.approval_limit) : null, r.valid_to ? 'đến ' + r.valid_to : null].filter(Boolean).join(' · '),
              self(u) ? null : h('button', { type: 'button', 'aria-label': 'Thu hồi vai trò', onclick: revoke(u, r), style: 'border:none;background:none;cursor:pointer;color:inherit;font-weight:700;padding:0 2px' }, '×'));
          }), u.roles.length ? null : h('span', { class: 'muted small' }, 'Chưa có vai trò'))),
          h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'pill ' + (u.active ? 'ok' : 'off') }, u.active ? (u.must_change_password ? 'Chờ đổi mật khẩu' : 'Hoạt động') : 'Đã khóa')),
          h('td', { 'data-label': 'Thao tác' }, self(u) ? h('span', { class: 'muted small' }, 'Tài khoản của bạn') : h('div', { style: 'display:flex;gap:6px' },
            h('button', { class: 'btn', type: 'button', onclick: act(u, 'reset') }, 'Cấp lại mật khẩu'),
            h('button', { class: 'btn' + (u.active ? ' danger' : ''), type: 'button', onclick: act(u, 'toggle') }, u.active ? 'Khóa' : 'Mở khóa'))))))))));
}

// ---------- Vật tư & Kho ----------
let stockTab = null;
async function pageStock(root) {
  // Nhân viên sản xuất: mở thẳng danh sách phiếu cần ký nhận
  if (!stockTab) stockTab = state.me.role === 'nhan_vien' ? 'phieu' : 'ton';
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, [['ton', 'Tồn vật tư'], ['tp', 'Tồn thành phẩm'], ['phieu', 'Phiếu nhập / xuất']].map(([k, l]) =>
    h('button', { type: 'button', role: 'tab', class: 'tab' + (stockTab === k ? ' on' : ''), onclick: () => { stockTab = k; render(); } }, l)));

  // Kho thành phẩm: dùng chung phiếu "Yêu cầu nhập thành phẩm" đã được kho xác nhận (nhóm 02 ↔ nhóm 04), không lập phiếu lần hai
  if (stockTab === 'tp') {
    const rows = await api('/api/stock/fg-balance');
    put(root, tabs, h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tồn thành phẩm'), h('span', { class: 'muted small' }, 'Chỉ hàng đạt QC, đã được kho xác nhận nhập. Hàng OEM thuộc khách, không khả dụng bán. Bán thành phẩm xem tại nhóm 02 · mục 07.')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Kho', 'SKU', 'Sản phẩm', 'ĐVT', 'Thương hiệu', 'Đã nhập (tồn)', 'Hàng OEM của khách', 'Khả dụng bán', 'Số phiếu'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rows.map(r => h('tr', {}, h('td', { 'data-label': 'Kho' }, r.warehouse_code), h('td', { 'data-label': 'SKU' }, h('strong', {}, r.sku_code)), h('td', { 'data-label': 'Sản phẩm' }, r.sku_name), h('td', { 'data-label': 'ĐVT' }, r.unit),
          h('td', { 'data-label': 'Thương hiệu' }, r.brand_name || '—'), h('td', { class: 'num', 'data-label': 'Tồn' }, r.on_hand.toLocaleString('vi-VN')),
          h('td', { class: 'num', 'data-label': 'OEM' }, r.oem_owned ? `${r.oem_owned.toLocaleString('vi-VN')} (${r.oem_customers || ''})` : '0'), h('td', { class: 'num', 'data-label': 'Khả dụng bán' }, h('strong', {}, r.available_sale.toLocaleString('vi-VN'))),
          h('td', { class: 'num', 'data-label': 'Số phiếu' }, r.receipts)))))), rows.length ? null : h('p', { class: 'empty' }, 'Chưa có thành phẩm nhập kho trong phạm vi được cấp.')));
    return;
  }
  if (stockTab === 'ton') {
    const rows = await api('/api/stock/balance');
    const money = rows.some(r => 'amount' in r);
    const head = ['Kho', 'Mã vật tư', 'Tên vật tư', 'ĐVT', 'Tồn thực tế', 'Đang chờ xuất', 'Khả dụng', 'Tối thiểu'].concat(money ? ['Đơn giá', 'Giá trị tồn'] : []);
    const low = rows.filter(r => r.below_min).length;
    put(root, tabs,
      h('section', { class: 'card' }, h('div', { class: 'kpis' },
        [['Mặt hàng đang tồn', rows.length, '#0B2545'], ['Dưới định mức', low, low ? '#B42318' : '#0B2545']]
          .concat(money ? [['Giá trị tồn kho', fmtMoney(rows.reduce((a, r) => a + (r.amount || 0), 0)), '#0B2545']] : [])
          .map(([l, v, c]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', { style: 'color:' + c }, v))))),
      h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tồn kho theo kho'), h('span', { class: 'muted small' }, 'Chỉ tính phiếu đã ký nhận · khả dụng = tồn − phiếu xuất đang chờ')),
        h('div', { class: 'scroll' }, h('table', { class: 'cards' },
          h('thead', {}, h('tr', {}, head.map(x => h('th', { scope: 'col' }, x)))),
          h('tbody', {}, rows.map(r => h('tr', {},
            h('td', { 'data-label': 'Kho' }, r.warehouse_code), h('td', { 'data-label': 'Mã' }, h('strong', {}, r.material_code)), h('td', { 'data-label': 'Tên' }, r.material_name), h('td', { 'data-label': 'ĐVT' }, r.unit),
            h('td', { class: 'num', 'data-label': 'Tồn' }, h('span', { class: r.below_min ? 'overdue' : '' }, r.on_hand.toLocaleString('vi-VN'))),
            h('td', { class: 'num', 'data-label': 'Chờ xuất' }, r.reserved.toLocaleString('vi-VN')), h('td', { class: 'num', 'data-label': 'Khả dụng' }, r.available.toLocaleString('vi-VN')),
            h('td', { class: 'num', 'data-label': 'Tối thiểu' }, r.min_stock.toLocaleString('vi-VN')),
            money ? h('td', { class: 'num', 'data-label': 'Đơn giá' }, fmtMoney(r.unit_price)) : null, money ? h('td', { class: 'num', 'data-label': 'Giá trị' }, fmtMoney(r.amount)) : null))))),
        rows.length ? null : h('p', { class: 'empty' }, 'Chưa có tồn kho trong phạm vi được cấp.')));
    return;
  }

  const canCreate = state.me.actions.includes('create') && state.me.role !== 'nhan_vien';
  const [moves, warehouses, materials, people] = await Promise.all([api('/api/stock/moves'), canCreate ? api('/api/catalog/warehouses') : [], canCreate ? api('/api/catalog/materials') : [], canCreate ? api('/api/people') : []]);
  moves.sort((a, b) => (b.can_sign ? 1 : 0) - (a.can_sign ? 1 : 0)); // phiếu chờ mình ký lên đầu
  const money = moves.some(m => 'unit_price' in m) || state.me.sensitive;
  let formKey = newKey();
  // V2.9 mục 4: tạo danh mục không tạo tồn kho; tồn phát sinh qua phiếu nhập có ghi rõ nguồn
  const [partnersAll, ordersAll] = canCreate ? await Promise.all([api('/api/partners').catch(() => []), api('/api/production/orders?pageSize=100').then(r => r.items).catch(() => [])]) : [[], []];
  const SRC = [['ton_dau_ky', 'Nhập tồn đầu kỳ (chỉ một lần cho mỗi vật tư / kho)'], ['mua_ngoai', 'Nhập mua ngoài (ghi số hóa đơn / đơn mua)'], ['khach_gia_cong', 'NVL khách hàng gia công cung cấp'], ['btp_tu_san_xuat', 'Bán thành phẩm tự sản xuất'], ['chuyen_noi_bo', 'Chuyển từ kho kinh doanh nội bộ'], ['khac', 'Nhập khác (ghi rõ ở Ghi chú)']];
  const srcSel = select('source', SRC), ownerSel = select('owner_customer_id', [['', '—']].concat(partnersAll.filter(p => p.kind !== 'ncc').map(p => [p.id, `${p.code} · ${p.name}`]))), orderSel = select('order_id', [['', '—']].concat(ordersAll.map(o => [o.id, `${o.code} · ${o.sku_name}`])));
  const srcHint = h('small', { class: 'fhint' });
  const HINT = { ton_dau_ky: 'Dùng khi bắt đầu dùng phần mềm, nhập số tồn thực tế đang có. Đã có phiếu nhập/xuất của vật tư này tại kho thì không nhập lại.', mua_ngoai: 'Nên lập qua 09 → Đơn mua hàng → Hàng về để tự ghi công nợ phải trả.',
    khach_gia_cong: 'Vật tư thuộc sở hữu khách gia công (OEM), không tính vào giá vốn của công ty.', btp_tu_san_xuat: 'Chọn lệnh sản xuất đã tạo ra bán thành phẩm này.', chuyen_noi_bo: 'Phải lập tại 03 → Danh mục nguyên vật liệu → "Chuyển hàng kinh doanh sang nguyên vật liệu".', khac: 'Ghi rõ lý do ở ô Ghi chú.' };
  const typeSel = select('move_type', [['xuat', 'Phiếu xuất'], ['nhap', 'Phiếu nhập']]);
  const srcBox = h('label', { class: 'fh' }, 'Loại nhập kho', srcSel, srcHint), ownerBox = field('Khách hàng sở hữu vật tư', ownerSel), orderBox = field('Lệnh sản xuất tạo bán thành phẩm', orderSel);
  // Nhập mua ngoài: chọn nhà cung cấp → chỉ còn các mã hàng (đúng size) đã liên kết với nhà cung cấp đó
  const supSel = select('supplier_id', [['', '— Chọn nhà cung cấp —']].concat(partnersAll.filter(p => p.kind === 'ncc').map(p => [p.id, `${p.code} · ${p.name}`]))), supBox = field('Nhà cung cấp', supSel);
  const matSel = select('material_id', materials.map(m => [m.id, `${m.code} · ${m.name} (${m.unit})`]));
  const fillMat = async () => {
    const buy = typeSel.value === 'nhap' && srcSel.value === 'mua_ngoai';
    if (!buy || !supSel.value) { const v = matSel.value; matSel.replaceChildren(...materials.map(m => h('option', { value: m.id }, `${m.code} · ${m.name} (${m.unit})`))); matSel.value = v; return; }
    const d = await api(`/api/suppliers/${supSel.value}/items`).catch(() => ({ items: [] }));
    matSel.replaceChildren(...d.items.filter(i => i.active).map(i => h('option', { value: i.material_id }, `${i.material_code} · ${i.material_name} (${i.unit})${i.supplier_item_code ? ' — mã NCC ' + i.supplier_item_code : ''}`)));
  };
  const syncSrc = () => { const nhap = typeSel.value === 'nhap'; srcBox.hidden = !nhap; ownerBox.hidden = !nhap || srcSel.value !== 'khach_gia_cong'; orderBox.hidden = !nhap || srcSel.value !== 'btp_tu_san_xuat';
    supBox.hidden = !nhap || srcSel.value !== 'mua_ngoai'; srcHint.textContent = HINT[srcSel.value] || ''; fillMat(); };
  typeSel.addEventListener('change', syncSrc); srcSel.addEventListener('change', syncSrc); supSel.addEventListener('change', fillMat);
  const form = h('form', { class: 'form-grid' },
    field('Loại phiếu', typeSel), srcBox, supBox, ownerBox, orderBox,
    field('Kho', select('warehouse_id', warehouses.map(w => [w.id, `${w.code} · ${w.name}`]))),
    field('Vật tư (mã hàng đúng size)', matSel),
    field('Số lượng', h('input', { name: 'quantity', type: 'number', min: 0, step: 'any', required: true })),
    money ? field('Đơn giá (₫, để trống = theo danh mục)', h('input', { name: 'unit_price', type: 'number', min: 0 })) : null,
    field('Người nhận (ký nhận)', select('receiver_id', people.filter(p => p.id !== state.me.user.id).map(p => [p.id, p.full_name]))),
    field('Chứng từ liên quan', h('input', { name: 'ref', placeholder: 'vd: LSX-024' })),
    fieldH('Mã lô nhà cung cấp (phiếu nhập)', h('input', { name: 'supplier_lot', placeholder: 'lô in trên hàng' }), 'Ghi đúng mã lô nhà cung cấp in trên hàng / phiếu giao; phần mềm không tự thay.'),
    fieldH('Mã lô vật tư (nội bộ)', h('input', { name: 'lot_no', placeholder: 'vd: L2612-01' }), 'Phiếu nhập: chỉ ghi khi công ty đặt mã riêng (trống = dùng mã lô nhà cung cấp, không có thì tự đặt). Phiếu xuất: trống = tự lấy lô đạt chất lượng cũ trước.'),
    fieldH('Số phiếu giấy (nếu có)', h('input', { name: 'paper_no' }), 'Phiếu đã lập trên giấy: ghi số để chống nhập trùng.'),
    field('Ghi chú', h('input', { name: 'note' })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Lập phiếu')));
  syncSrc();
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = form.querySelector('button[type=submit]'); if (btn.disabled) return;
    const v = Object.fromEntries(new FormData(form)); if (v.move_type !== 'nhap') { delete v.source; delete v.owner_customer_id; delete v.order_id; delete v.supplier_id; }
    btn.disabled = true; btn.textContent = 'Đang ghi nhận…';
    try { const r = await api('/api/stock/moves', { method: 'POST', key: formKey, body: v }); formKey = newKey(); toast('Đã lập ' + r.code + ', chờ người nhận ký'); render(); }
    catch (err) { toast(err.message, true); btn.disabled = false; btn.textContent = 'Lập phiếu'; }
  });

  const keys = {};
  const sign = (m) => async (e) => {
    const b = e.currentTarget; if (b.disabled) return;
    if (!confirm(`Ký nhận ${m.code}?\n${m.material_name}: ${m.quantity.toLocaleString('vi-VN')} ${m.unit}\nNgười giao: ${m.created_by_name}`)) return;
    b.disabled = true; b.textContent = 'Đang ghi nhận…';
    try { await api(`/api/stock/moves/${m.id}/sign`, { method: 'POST', key: keys[m.id] || (keys[m.id] = newKey()) }); toast('Đã ký nhận ' + m.code); render(); }
    catch (err) { toast(err.message, true); b.disabled = false; b.textContent = 'Ký nhận'; }
  };
  const cancel = (m) => async () => {
    const reason = prompt('Lý do hủy phiếu ' + m.code + ':'); if (!reason) return;
    try { await api(`/api/stock/moves/${m.id}/cancel`, { method: 'POST', key: newKey(), body: { reason } }); toast('Đã hủy ' + m.code); render(); } catch (err) { toast(err.message, true); }
  };
  const head = ['Số phiếu', 'Loại', 'Kho', 'Vật tư', 'Số lượng'].concat(money ? ['Thành tiền'] : []).concat(['Người lập', 'Người nhận', 'Trạng thái', 'Thao tác']);
  put(root, tabs,
    canCreate ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Lập phiếu kho'), h('span', { class: 'muted small' }, 'Người nhận phải khác người lập · xuất không vượt tồn khả dụng · tồn kho chỉ thay đổi khi người nhận ký')), form) : null,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Phiếu nhập / xuất'), h('span', { class: 'muted small' }, moves.length + ' phiếu')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' },
        h('thead', {}, h('tr', {}, head.map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, moves.map(m => h('tr', {},
          h('td', { 'data-label': 'Số phiếu' }, h('strong', {}, m.code)), h('td', { 'data-label': 'Loại' }, m.move_type === 'nhap' ? h('span', {}, 'Nhập', m.source && m.source !== 'khac' ? h('div', { class: 'muted small' }, ({ ton_dau_ky: 'Tồn đầu kỳ', mua_ngoai: 'Mua ngoài', chuyen_noi_bo: 'Chuyển nội bộ', khach_gia_cong: 'Hàng khách gia công', btp_tu_san_xuat: 'BTP tự sản xuất', tra_lai_sx: 'Trả lại từ sản xuất' })[m.source] || '') : null) : 'Xuất'), h('td', { 'data-label': 'Kho' }, m.warehouse_code),
          h('td', { class: 'wrap', 'data-label': 'Vật tư' }, m.material_name), h('td', { class: 'num', 'data-label': 'Số lượng' }, `${m.quantity.toLocaleString('vi-VN')} ${m.unit}`),
          money ? h('td', { class: 'num', 'data-label': 'Thành tiền' }, fmtMoney(m.amount)) : null,
          h('td', { 'data-label': 'Người lập' }, m.created_by_name), h('td', { 'data-label': 'Người nhận' }, m.receiver_name),
          h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'pill ' + (MOVE_STATUS[m.status] || ['', 'off'])[1] }, (MOVE_STATUS[m.status] || [m.status])[0])),
          h('td', { 'data-label': 'Thao tác' }, h('div', { style: 'display:flex;gap:6px' },
            m.can_sign ? h('button', { class: 'btn primary', type: 'button', onclick: sign(m) }, 'Ký nhận') : null,
            m.status === 'cho_ky_nhan' && m.created_by === state.me.user.id ? h('button', { class: 'btn', type: 'button', onclick: cancel(m) }, 'Hủy') : null,
            !m.can_sign && !(m.status === 'cho_ky_nhan' && m.created_by === state.me.user.id) ? '—' : null))))))),
      moves.length ? null : h('p', { class: 'empty' }, 'Chưa có phiếu.')));
}

// ---------- Đổi mật khẩu ----------
async function pagePassword(root) {
  const f = h('form', { class: 'form-grid' },
    field('Mật khẩu hiện tại', h('input', { name: 'old_password', type: 'password', required: true, autocomplete: 'current-password' })),
    field('Mật khẩu mới (tối thiểu 8 ký tự)', h('input', { name: 'new_password', type: 'password', required: true, minlength: 8, autocomplete: 'new-password' })),
    field('Nhập lại mật khẩu mới', h('input', { name: 'confirm', type: 'password', required: true, autocomplete: 'new-password' })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Đổi mật khẩu')));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(f));
    if (v.new_password !== v.confirm) return toast('Hai lần nhập mật khẩu mới không khớp.', true);
    try { await api('/api/me/password', { method: 'POST', body: v }); toast('Đã đổi mật khẩu'); state.me.mustChangePassword = false; location.hash = '#/canh-bao'; }
    catch (err) { toast(err.message, true); }
  });
  put(root, h('section', { class: 'card', style: 'max-width:720px' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Đổi mật khẩu'), state.me.mustChangePassword ? h('span', { class: 'today' }, 'Bạn cần đổi mật khẩu tạm trước khi dùng hệ thống') : null), f));
}
