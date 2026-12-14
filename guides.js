'use strict';
// V2.9: nút "? Hướng dẫn" trên mọi màn hình, Trung tâm hướng dẫn, hướng dẫn theo vị trí, thông báo thay đổi & xác nhận, tài liệu đào tạo.

const VIDEO_LABEL = { chua_co: 'Chưa có video', hien_hanh: 'Video hiện hành', can_cap_nhat: 'Video cũ — cần cập nhật, không dùng làm hướng dẫn hiện hành' };
const CAT_LABEL_TB = { ky_thuat: 'Kỹ thuật', chat_luong: 'Chất lượng', vat_tu: 'Quản lý vật tư', tai_chinh: 'Tài chính', quy_trinh: 'Quy trình / giao diện' };
const gList = (title, arr, ordered) => arr && arr.length ? h('div', { class: 'g-sec' }, h('h3', {}, title), h(ordered ? 'ol' : 'ul', {}, arr.map(x => h('li', {}, x)))) : null;
const guideMeta = (g) => h('div', { class: 'g-meta' },
  h('span', {}, `Mã ${g.code}`), h('span', {}, g.module_name), h('span', {}, `Chức năng ${g.function_version}`), h('span', {}, `Hướng dẫn phiên bản ${g.version}`), h('span', {}, `Cập nhật ${dmy(g.updated_at.slice(0, 10))}`),
  h('span', { class: g.reviewed ? 'pill ok' : 'pill p1', title: g.reviewed ? `Kiểm tra: ${g.reviewed_by_name}` : 'Đang là bản hiện hành, chờ quản lý xác nhận đã kiểm tra' }, g.reviewed ? 'Đã kiểm tra' : 'Chờ kiểm tra'));
const stepItem = (x, close) => typeof x === 'string' ? x : h('span', {}, x.t, ' ', x.r ? h('a', { class: 'btn g-go', href: '#/' + x.r, onclick: () => close && close() }, 'Mở') : null);
const ATT_ICON = { hinh_anh: 'Ảnh', video: 'Video', tai_lieu: 'Tài liệu' };
function attachmentsBox(g) {
  const list = (g.attachments || []);
  if (!list.length) return null;
  return h('div', { class: 'g-sec' }, h('h3', {}, 'Hình ảnh, video, tài liệu đính kèm'), h('div', { class: 'g-att' }, list.map(a => {
    const href = a.url || a.data_url, old = a.status === 'can_cap_nhat';
    return h('div', { class: 'g-att-item' + (old ? ' old' : '') }, a.kind === 'hinh_anh' && href && !old ? h('img', { src: href, alt: a.title, loading: 'lazy' }) : null,
      h('div', {}, h('span', { class: 'pill p1' }, ATT_ICON[a.kind]), ' ', old ? h('span', {}, a.title, h('span', { class: 'muted small' }, ' — cần cập nhật, không dùng làm hướng dẫn hiện hành')) : h('a', { href, target: '_blank', rel: 'noopener', download: a.data_url ? a.title : null }, a.title)));
  })));
}
function guideBody(g, opts = {}) {
  const close = opts.close;
  return h('div', { class: 'guide' },
    guideMeta(g),
    g.incomplete ? h('p', { class: 'risk nguy_co', style: 'display:block;margin:8px 0' }, 'Chưa hoàn thiện: ' + g.incomplete) : null,
    h('p', { class: 'g-purpose' }, h('b', {}, 'Dùng để làm gì: '), g.purpose || ''),
    h('p', { class: 'muted small' }, 'Ai thực hiện: ' + g.role_labels.join(', ')),
    gList('Cần chuẩn bị trước', g.before), h('div', { class: 'g-sec' }, h('h3', {}, 'Hướng dẫn từng bước'), h('ol', {}, (g.steps || []).map(x => h('li', {}, stepItem(x, close))))),
    g.fields && g.fields.length ? h('div', { class: 'g-sec' }, h('h3', {}, 'Ý nghĩa từng ô nhập liệu'), h('table', { class: 'mini' }, h('tbody', {}, g.fields.map(([f, m]) => h('tr', {}, h('td', { style: 'width:38%' }, h('b', {}, f)), h('td', {}, m)))))) : null,
    g.example ? h('div', { class: 'g-sec' }, h('h3', {}, 'Ví dụ minh họa'), h('p', { class: 'g-example' }, g.example)) : null,
    g.errors && g.errors.length ? h('div', { class: 'g-sec' }, h('h3', {}, 'Lỗi thường gặp và cách xử lý'), h('ul', {}, g.errors.map(([e, f]) => h('li', {}, h('b', {}, e), f ? ' → ' + f : '')))) : null,
    gList('Sau khi làm', g.after), g.next ? h('div', { class: 'g-sec' }, h('h3', {}, 'Bước tiếp theo'), h('p', {}, g.next)) : null,
    gList('Checklist công việc', g.checklist), gList('Điều kiện / quy tắc', g.conditions),
    g.video_url && g.video_status !== 'can_cap_nhat' ? h('p', {}, h('a', { href: g.video_url, target: '_blank', rel: 'noopener' }, 'Xem video hướng dẫn')) : g.video_status === 'can_cap_nhat' ? h('p', { class: 'muted small' }, VIDEO_LABEL.can_cap_nhat) : null,
    attachmentsBox(g),
    g.related_guides && g.related_guides.length && g.kind === 'man_hinh' ? h('div', { class: 'g-sec' }, h('h3', {}, 'Nghiệp vụ liên quan'), h('div', { class: 'g-rel' }, g.related_guides.map(r => h('a', { href: '#/' + r.route, onclick: () => close && close() }, r.title)))) : null,
    h('p', { class: 'muted small' }, `Nội dung thay đổi lần này: ${g.change_note} · Người cập nhật: ${g.updated_by_name}`),
    opts.full ? null : h('div', { style: 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap' }, h('a', { class: 'btn', href: '#/huong-dan', onclick: () => close && close() }, 'Hướng dẫn sử dụng'), h('a', { class: 'btn', href: '#/huong-dan-vi-tri', onclick: () => close && close() }, 'Hướng dẫn theo vị trí'),
      h('span', { class: 'muted small', style: 'align-self:center' }, 'Đóng bảng này không làm mất dữ liệu bạn đang nhập.')));
}
// Nút "? Hướng dẫn" trên đầu mọi màn hình
function openScreenGuide() {
  const r = route();
  openPanel('Hướng dẫn: ' + ($('#pageTitle').textContent || ''), async (body, close) => {
    const g = await api('/api/guides/route/' + encodeURIComponent(r));
    put(body, g ? guideBody(g, { close }) : h('p', { class: 'empty' }, 'Màn hình này chưa có hướng dẫn. Đã ghi nhận cần bổ sung.'));
  });
}
async function refreshNoticeBadge() {
  try { const n = await api('/api/notices'); const b = $('#noticeBadge'); if (b) { b.textContent = n.pending ? `Thông báo thay đổi (${n.pending})` : 'Thông báo thay đổi'; b.classList.toggle('hot', n.pending > 0); } } catch { /* chưa đăng nhập */ }
}

// ----- Hướng dẫn sử dụng (nhóm 01): 10 khu vực + tra cứu tất cả -----
let gcArea = 'thiet_lap';
const gcf = { q: '', module: '', role: '' };
const STATUS_PILL = { xong: ['Đã hoàn thành', 'ok'], dang_lam: ['Đang làm dở', 'p1'], chua: ['Chưa làm', 'p0'], khong_bat_buoc: ['Không bắt buộc', 'off'], khong_ap_dung: ['Không áp dụng', 'off'] };
async function pageGuideCenter(root) {
  const AREAS = [['thiet_lap', 'Thiết lập ban đầu'], ['san_xuat', 'Quy trình sản xuất'], ['kho_vat_tu', 'Kho và vật tư'], ['chat_luong', 'Chất lượng'], ['tien_cong', 'Tiền công'], ['gia_thanh', 'Giá thành và giá bán'], ['oem', 'Gia công OEM'], ['ke_toan', 'Kế toán và MISA'], ['vi_tri', 'Theo vị trí nhân sự'], ['video', 'Video và tài liệu'], ['tat_ca', 'Tra cứu tất cả']];
  const tabs = h('div', { class: 'g-tabs', role: 'tablist' }, AREAS.map(([k, l]) => h('button', { class: 'btn' + (k === gcArea ? ' primary' : ''), type: 'button', role: 'tab', 'aria-selected': k === gcArea ? 'true' : 'false', onclick: () => { gcArea = k; render(); } }, l)));
  const onb = h('label', { class: 'small', style: 'display:inline-flex;flex-direction:row;gap:6px;align-items:center;margin:0' }, h('input', { type: 'checkbox', style: 'width:auto;min-height:0', checked: prefs.onboarding !== false, onchange: (e) => { prefs.onboarding = e.target.checked; savePrefs(); toast(e.target.checked ? 'Đã bật chế độ hướng dẫn người mới' : 'Đã tắt chế độ hướng dẫn người mới'); } }), 'Chế độ hướng dẫn người mới');
  const head = card('Hướng dẫn sử dụng', 'Hướng dẫn thiết lập và làm việc từng bước — vừa đọc vừa làm; bấm "Mở" để đi thẳng tới chức năng', pad(tabs, h('div', { style: 'display:flex;gap:10px;margin-top:10px;flex-wrap:wrap;align-items:center' }, onb, btn('Xem lại giới thiệu', () => showOnboarding(true)),
    canDo('manage_catalog') || canDo('approve') ? btn('Tạo hướng dẫn mới', createGuidePanel) : null)));
  const body = h('div', {});
  put(root, head, body);
  if (gcArea === 'thiet_lap') return renderSetup(body);
  if (gcArea === 'vi_tri') return pageRoleGuides(body);
  if (gcArea === 'video') return renderMedia(body);
  if (gcArea === 'tat_ca') return renderAllGuides(body);
  const d = await api('/api/guides?area=' + gcArea);
  const items = d.rows.filter(g => g.kind !== 'man_hinh');
  put(body, ...(gcArea === 'san_xuat' ? [await orderFlowCard()] : []),
    ...items.map(g => h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, g.title), h('span', { class: 'muted small' }, `${g.code} · bản ${g.version}`)), pad(guideBody(g, { full: true }), d.can_manage ? h('div', { style: 'margin-top:8px' }, btn('Lịch sử, cập nhật, đính kèm', () => guideDetail(g.code))) : null))),
    items.length ? null : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Chưa có hướng dẫn trong khu vực này.')));
}
async function renderSetup(body) {
  const st = await api('/api/setup-status');
  const open = new Set([st.current_no]);
  const list = h('div', {});
  const draw = () => put(list, ...st.steps.map(s => {
    const [lab, cls] = STATUS_PILL[s.status] || ['', ''];
    const det = h('div', { class: 'setup-body', hidden: !open.has(s.no) },
      h('p', {}, h('b', {}, 'Mục đích: '), s.purpose), h('p', {}, h('b', {}, 'Người chịu trách nhiệm: '), s.owner),
      gList('Điều kiện cần chuẩn bị', s.prepare), gList('Hướng dẫn thao tác', s.how, true), h('p', { class: 'g-example' }, h('b', {}, 'Ví dụ: '), s.example), h('p', {}, h('b', {}, 'Kết quả cần đạt: '), s.result),
      s.missing && s.missing.length ? h('div', { class: 'risk nguy_co', style: 'display:block' }, h('b', {}, 'Còn thiếu (theo dữ liệu thực tế): '), s.missing.join('; ')) : null,
      h('div', { style: 'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap' }, h('a', { class: 'btn primary', href: '#/' + s.route }, 'Mở chức năng'), s.guide ? btn('Xem hướng dẫn màn hình', () => guideDetail(s.guide)) : null));
    return h('div', { class: 'setup-step' + (s.no === st.current_no ? ' current' : ''), id: 'setup-' + s.no },
      h('button', { class: 'setup-head', type: 'button', 'aria-expanded': open.has(s.no) ? 'true' : 'false', onclick: () => { open.has(s.no) ? open.delete(s.no) : open.add(s.no); draw(); } },
        h('span', { class: 'setup-no' }, s.no), h('span', { class: 'setup-title' }, s.title, h('small', { class: 'muted' }, s.detail)), h('span', { class: 'pill ' + cls }, lab)), det);
  }));
  draw();
  put(body, card(`Thiết lập ban đầu — đã xong ${st.done}/${st.total} bước`, 'Trạng thái tính từ dữ liệu thật trên phần mềm; doanh nghiệp đang vận hành không phải thiết lập lại phần đã có',
    pad(h('div', { class: 'bar', style: 'margin:4px 0 10px' }, h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${st.percent}%` }))),
      st.current_no ? h('button', { class: 'btn primary', type: 'button', onclick: () => { open.add(st.current_no); draw(); document.getElementById('setup-' + st.current_no).scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, `Tiếp tục bước đang làm (bước ${st.current_no})`) : h('span', { class: 'pill ok' }, 'Đã hoàn thành thiết lập'),
      list)));
}
async function orderFlowCard() {
  const orders = (await api('/api/production/orders?pageSize=100')).items || [];
  const box = h('div', {});
  const show = async (id) => {
    if (!id) return put(box, h('p', { class: 'muted small' }, 'Chọn một lệnh để xem đang ở bước nào và bước tiếp theo.'));
    const f = await api('/api/order-flow/' + id);
    put(box, h('ol', { class: 'flow-steps' }, f.steps.map(s => { const [lab, cls] = STATUS_PILL[s.status] || ['', '']; return h('li', { class: s.no === f.next_no ? 'next' : '' },
      h('span', { class: 'pill ' + cls }, lab), ' ', h('b', {}, s.title), s.note ? h('span', { class: 'muted small' }, ' · ' + s.note) : null, s.docs.length ? h('span', { class: 'small' }, ' · ' + s.docs.join(', ')) : null,
      ' ', h('a', { class: 'btn g-go' + (s.no === f.next_no ? ' primary' : ''), href: '#/' + s.route }, s.no === f.next_no ? 'Làm bước này' : 'Mở')); })));
  };
  const sel = select('o', [['', '— Chọn lệnh —']].concat(orders.map(o => [o.id, `${o.code} · ${o.sku_name} · ${o.status_label || ''}`])), null, { onchange: (e) => show(e.target.value) });
  show(null);
  return card('Theo dõi một lệnh qua 15 bước', 'Trạng thái lấy từ chứng từ thật của lệnh; mỗi bước có nút tới đúng chức năng', pad(field('Lệnh sản xuất', sel), box));
}
async function renderMedia(body) {
  const d = await api('/api/guides');
  const rows = d.rows.flatMap(g => [...(g.attachments || []).map(a => ({ g, a })), ...(g.video_url ? [{ g, a: { kind: 'video', title: 'Video hướng dẫn', url: g.video_url, status: g.video_status === 'can_cap_nhat' ? 'can_cap_nhat' : 'hien_hanh' } }] : [])]);
  put(body, card('Video và tài liệu hướng dẫn', 'Tài liệu đính kèm của các hướng dẫn; tài liệu cũ đánh dấu "cần cập nhật" không dùng làm hướng dẫn hiện hành',
    rows.length ? pad(h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Loại', 'Tài liệu', 'Thuộc hướng dẫn', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(({ g, a }) => h('tr', {}, h('td', {}, ATT_ICON[a.kind]), h('td', {}, a.status === 'can_cap_nhat' ? a.title : h('a', { href: a.url || a.data_url, target: '_blank', rel: 'noopener' }, a.title)),
        h('td', {}, h('a', { href: '#', onclick: (e) => { e.preventDefault(); guideDetail(g.code); } }, g.title)), h('td', {}, a.status === 'can_cap_nhat' ? h('span', { class: 'pill p1' }, 'Cần cập nhật') : 'Hiện hành'))))))
      : pad(h('p', { class: 'muted' }, 'Chưa có video hoặc tài liệu đính kèm. Người có quyền mở một hướng dẫn → "Lịch sử, cập nhật, đính kèm" để thêm ảnh, video, tài liệu.'))),
    card('Tài liệu đào tạo theo vị trí', null, pad(h('a', { class: 'btn primary', href: '#/dao-tao' }, 'Mở tài liệu đào tạo (in / lưu PDF)'))));
}
async function renderAllGuides(body) {
  const d = await api('/api/guides?' + new URLSearchParams(Object.entries(gcf).filter(([, v]) => v)));
  const set = (k) => (e) => { gcf[k] = e.target.value; if (k !== 'q') render(); };
  const q = h('input', { value: gcf.q, placeholder: 'Gõ từ khóa: đóng hộp, tiền công, MISA…', oninput: set('q'), onkeydown: (e) => { if (e.key === 'Enter') render(); } });
  const byMod = {};
  for (const g of d.rows.filter(x => x.kind === 'man_hinh')) (byMod[g.module] = byMod[g.module] || []).push(g);
  const other = d.rows.filter(x => x.kind !== 'man_hinh');
  const table = (rows) => h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Hướng dẫn', 'Áp dụng cho', 'Chức năng', 'Bản HD', 'Cập nhật', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, rows.map(g => h('tr', {}, h('td', {}, g.code), h('td', {}, h('a', { href: '#', onclick: (e) => { e.preventDefault(); guideDetail(g.code); } }, g.title), g.incomplete ? h('span', { class: 'pill p1', style: 'margin-left:6px' }, 'Chưa hoàn thiện') : null, g.restricted ? h('span', { class: 'pill off', style: 'margin-left:6px' }, 'Hạn chế') : null),
      h('td', { class: 'wrap small' }, g.role_labels.slice(0, 4).join(', ') + (g.role_labels.length > 4 ? '…' : '')), h('td', {}, g.function_version), h('td', {}, 'v' + g.version), h('td', {}, dmy(g.updated_at.slice(0, 10))),
      h('td', {}, h('span', { class: g.reviewed ? 'pill ok' : 'pill p1' }, g.reviewed ? 'Đã kiểm tra' : 'Chờ kiểm tra')), h('td', {}, g.can_open ? h('a', { class: 'btn', href: '#/' + g.route }, 'Mở màn hình') : h('span', { class: 'muted small' }, 'Ngoài quyền')))))));
  put(body,
    h('section', { class: 'card filters' }, field('Tìm hướng dẫn', q), field('Nhóm chức năng', select('m', [['', 'Tất cả']].concat(Object.entries(d.modules).sort((x, y) => x[0].localeCompare(y[0]))), gcf.module, { onchange: set('module') })),
      field('Vị trí nhân sự', select('r', [['', 'Tất cả']].concat(Object.entries(d.roles)), gcf.role, { onchange: set('role') })), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn', type: 'button', onclick: () => render() }, 'Tìm'))),
    ...Object.keys(byMod).sort().map(m => h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, d.modules[m]), h('span', { class: 'muted small' }, byMod[m].length + ' hướng dẫn màn hình')), table(byMod[m]))),
    other.length ? h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Hướng dẫn quy trình và hướng dẫn công ty tự soạn'), h('span', { class: 'muted small' }, other.length + ' hướng dẫn')), table(other)) : null,
    d.rows.length ? null : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Không tìm thấy hướng dẫn phù hợp.')));
}
const createGuidePanel = () => openPanel('Tạo hướng dẫn mới', (body, close) => {
  const roleBoxes = Object.entries(GUIDE_ROLES).map(([k, l]) => h('label', { style: 'display:inline-flex;gap:4px;margin-right:10px' }, h('input', { type: 'checkbox', value: k }), l));
  const f = h('form', { class: 'form-grid' }, fieldH('Tên hướng dẫn *', h('input', { name: 'title', required: true }), 'VD: Cách vệ sinh máy cắt dây cuối ca'),
    fieldH('Khu vực', select('area', [['san_xuat', 'Quy trình sản xuất'], ['kho_vat_tu', 'Kho và vật tư'], ['chat_luong', 'Chất lượng'], ['tien_cong', 'Tiền công'], ['gia_thanh', 'Giá thành và giá bán'], ['oem', 'Gia công OEM'], ['ke_toan', 'Kế toán và MISA']]), ''),
    fieldH('Mở chức năng (đường dẫn màn hình)', h('input', { name: 'route', value: 'huong-dan' }), 'Phần cuối địa chỉ trang, VD: bao-cao-sl'),
    fieldH('Chỉ vị trí được chọn mới xem được', select('restricted', [['', 'Không — ai cũng xem được'], ['1', 'Có — hướng dẫn kỹ thuật / nội bộ']]), ''),
    h('label', { style: 'grid-column:1/-1' }, 'Dùng để làm gì', h('input', { name: 'purpose' })),
    h('label', { style: 'grid-column:1/-1' }, 'Các bước thực hiện (mỗi dòng một bước) *', h('textarea', { name: 'steps', rows: 5, required: true })),
    h('label', {}, 'Cần chuẩn bị', h('textarea', { name: 'before', rows: 3 })), h('label', {}, 'Checklist công việc', h('textarea', { name: 'checklist', rows: 3 })), h('label', {}, 'Sau khi làm', h('textarea', { name: 'after', rows: 3 })), h('label', {}, 'Ví dụ minh họa', h('textarea', { name: 'example', rows: 3 })),
    h('div', { style: 'grid-column:1/-1' }, h('div', { class: 'small' }, 'Vị trí áp dụng *'), ...roleBoxes), submitBtn('Tạo hướng dẫn'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f); b.roles = roleBoxes.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value); b.restricted = !!b.restricted;
    const r = await tx(f.querySelector('button[type=submit]'), '/api/guides', b, r2 => `Đã tạo ${r2.code} — có thể đính kèm ảnh, video, tài liệu`); if (r) { close(); guideDetail(r.code); } });
  put(body, h('p', { class: 'muted small' }, 'Công ty tự soạn hướng dẫn, không cần sửa phần mềm. Sau khi tạo có thể đính kèm ảnh, video, tài liệu và cập nhật phiên bản.'), f);
});
const guideDetail = (code) => openPanel('Hướng dẫn ' + code, async (body, close) => {
  const d = await api('/api/guides/' + code), g = d.current;
  const edit = () => {
    const ta = (k, rows) => h('textarea', { name: k, rows: rows || 4, style: 'width:100%' }, (g[k] || []).map(x => typeof x === 'string' ? x : x.t).join('\n'));
    const f = h('form', { class: 'form-grid' },
      h('label', { style: 'grid-column:1/-1' }, 'Mục đích', h('input', { name: 'purpose', value: g.purpose || '' })),
      h('label', { style: 'grid-column:1/-1' }, 'Các bước thực hiện (mỗi dòng một bước) *', ta('steps', 6)),
      h('label', {}, 'Trước khi làm', ta('before')), h('label', {}, 'Sau khi làm', ta('after')), h('label', {}, 'Checklist', ta('checklist')), h('label', {}, 'Điều kiện / quy tắc', ta('conditions')),
      h('label', {}, 'Đường dẫn video', h('input', { name: 'video_url', value: g.video_url || '' })), h('label', {}, 'Trạng thái video', select('video_status', Object.entries(VIDEO_LABEL), g.video_status)),
      h('label', { style: 'grid-column:1/-1' }, 'Ý nghĩa từng ô (mỗi dòng: Tên ô: ý nghĩa)', h('textarea', { name: 'fields', rows: 4, style: 'width:100%' }, (g.fields || []).map(([f, m]) => f + ': ' + m).join('\n'))),
      h('label', {}, 'Ví dụ minh họa', h('textarea', { name: 'example', rows: 3 }, g.example || '')), h('label', {}, 'Lỗi thường gặp (mỗi dòng: Lỗi: cách xử lý)', h('textarea', { name: 'errors', rows: 3 }, (g.errors || []).map(([f, m]) => f + ': ' + m).join('\n'))),
      h('label', {}, 'Bước tiếp theo', h('input', { name: 'next', value: g.next || '' })), h('label', {}, 'Chỉ vị trí áp dụng mới xem được', select('restricted', [['', 'Không'], ['1', 'Có (hướng dẫn kỹ thuật / nội bộ)']], g.restricted ? '1' : '')),
      h('label', { style: 'grid-column:1/-1' }, 'Phần chưa hoàn thiện (nếu có)', h('input', { name: 'incomplete', value: g.incomplete || '' })),
      h('label', { style: 'grid-column:1/-1' }, 'Nội dung thay đổi của phiên bản này *', h('input', { name: 'change_note', required: true })),
      h('div', {}, h('button', { class: 'btn primary', type: 'submit' }, 'Lưu phiên bản mới')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), `/api/guides/${code}/versions`, Object.fromEntries(new FormData(f)), r => `Đã lưu hướng dẫn phiên bản ${r.version}`)) { close(); guideDetail(code); } });
    put(body, f);
  };
  const attach = () => {
    const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp,application/pdf,video/mp4' });
    const f = h('form', { class: 'form-grid' }, fieldH('Tên tài liệu *', h('input', { name: 'title', required: true }), 'VD: Ảnh mẫu bộ thẻo đạt chuẩn'),
      fieldH('Loại', select('kind', [['hinh_anh', 'Hình ảnh'], ['video', 'Video'], ['tai_lieu', 'Tài liệu (PDF)']]), ''),
      fieldH('Đường dẫn (video YouTube, Google Drive…)', h('input', { name: 'url', placeholder: 'https://…' }), 'Dùng đường dẫn cho video hoặc tệp lớn'),
      fieldH('Hoặc chọn tệp từ máy (tối đa 2 MB)', file, 'Ảnh png/jpg, PDF hoặc video mp4 ngắn'), submitBtn('Lưu tài liệu đính kèm'));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f);
      if (file.files[0]) { if (file.files[0].size > 2e6) return toast('Tệp lớn hơn 2 MB — hãy dùng đường dẫn.', true); b.data_url = await new Promise(ok => { const rd = new FileReader(); rd.onload = () => ok(rd.result); rd.readAsDataURL(file.files[0]); }); }
      if (await tx(f.querySelector('button[type=submit]'), `/api/guides/${code}/attachments`, b, 'Đã đính kèm tài liệu')) { close(); guideDetail(code); } });
    put(body, f);
  };
  const review = (v) => async (e) => { if (await tx(e.currentTarget, `/api/guides/${code}/versions/${v.id}/review`, {}, 'Đã xác nhận kiểm tra')) { close(); guideDetail(code); } };
  const restore = (v) => async (e) => { const reason = prompt(`Khôi phục nội dung phiên bản ${v.version}? Ghi lý do:`); if (!reason) return; if (await tx(e.currentTarget, `/api/guides/${code}/versions/${v.id}/restore`, { reason }, r => `Đã khôi phục thành phiên bản ${r.version}`)) { close(); guideDetail(code); } };
  put(body, guideBody(g, { close, full: true }),
    h('div', { style: 'display:flex;gap:8px;margin:10px 0' }, g.kind === 'man_hinh' ? h('a', { class: 'btn', href: '#/' + g.route, onclick: close }, 'Mở màn hình') : null,
      d.can_manage ? h('button', { class: 'btn', type: 'button', onclick: edit }, 'Cập nhật hướng dẫn') : null,
      d.can_manage && !g.reviewed ? h('button', { class: 'btn primary', type: 'button', onclick: review(d.history.find(v => v.version_id === g.version_id)) }, 'Xác nhận đã kiểm tra') : null,
      d.can_manage ? h('button', { class: 'btn', type: 'button', onclick: attach }, 'Đính kèm ảnh, video, tài liệu') : null),
    d.can_manage && (g.attachments || []).length ? h('div', { class: 'g-sec' }, h('h3', {}, 'Quản lý tài liệu đính kèm'), h('table', { class: 'mini' }, h('tbody', {}, g.attachments.map(a => h('tr', {}, h('td', {}, ATT_ICON[a.kind]), h('td', {}, a.title), h('td', {}, a.created_by_name),
      h('td', {}, select('st', [['hien_hanh', 'Hiện hành'], ['can_cap_nhat', 'Cần cập nhật'], ['an', 'Ẩn']], a.status, { onchange: async (e) => { if (await tx(null, '/api/guides/attachments/' + a.id, { status: e.target.value }, 'Đã đổi trạng thái tài liệu')) { close(); guideDetail(code); } } }))))))) : null,
    h('div', { class: 'g-sec' }, h('h3', {}, 'Lịch sử phiên bản'), h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Bản', 'Ngày', 'Chức năng', 'Nội dung thay đổi', 'Người cập nhật', 'Kiểm tra', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, d.history.map(v => h('tr', {}, h('td', {}, 'v' + v.version), h('td', {}, dmy(v.updated_at.slice(0, 10))), h('td', {}, v.function_version), h('td', { class: 'wrap' }, v.change_note), h('td', {}, v.updated_by_name),
        h('td', {}, v.reviewed ? v.reviewed_by_name : '—'), h('td', {}, v.status === 'hieu_luc' ? 'Hiện hành' : 'Lưu trữ'), h('td', {}, d.can_manage && v.status !== 'hieu_luc' ? h('button', { class: 'btn', type: 'button', onclick: restore(v) }, 'Khôi phục') : '')))))));
});

// ----- Hướng dẫn theo vị trí -----
let rgRole = '';
async function pageRoleGuides(root) {
  const d = await api('/api/role-guides/' + (rgRole || state.role));
  const sec = (t, arr) => arr.length ? h('div', { class: 'kpi', style: 'min-width:240px;flex:1' }, h('b', { style: 'font-size:15px' }, t), h('ul', { style: 'margin:6px 0 0;padding-left:18px' }, arr.map(x => h('li', {}, x)))) : null;
  const openBtn = (g) => g.can_open ? h('a', { class: 'btn', href: '#/' + g.route }, 'Mở màn hình') : h('span', { class: 'muted small' }, 'Ngoài quyền của bạn');
  const link = (g) => h('a', { href: '#', onclick: (e) => { e.preventDefault(); guideDetail(g.code); } }, g.title);
  const mine = d.my_roles.filter(r => d.roles[r]);
  put(root,
    h('section', { class: 'card filters' }, mine.length > 1 ? h('div', { class: 'g-tabs', style: 'grid-column:1/-1' }, h('span', { class: 'small muted', style: 'align-self:center' }, 'Bạn kiêm nhiệm:'), mine.map(r => h('button', { class: 'btn' + (r === d.role ? ' primary' : ''), type: 'button', onclick: () => { rgRole = r; render(); } }, d.roles[r]))) : null,
      Object.keys(d.roles).length > mine.length ? field('Xem vị trí khác (quản lý)', select('r', Object.entries(d.roles), d.role, { onchange: (e) => { rgRole = e.target.value; render(); } })) : null),
    card(`Việc hằng ngày — ${d.role_label}`, 'Checklist công việc theo ca', h('div', { class: 'kpis' }, sec('Đầu ca', d.day), sec('Trong ca', d.shift), sec('Cuối ca / cuối kỳ', d.end))),
    section('Màn hình chính của vị trí', ['Màn hình', 'Mục đích', 'Bản HD', ''], d.main.map(g => [link(g), h('span', { class: 'small' }, g.purpose), 'v' + g.version, openBtn(g)])),
    d.processes.length ? section('Quy trình liên quan đến vị trí', ['Quy trình', 'Khu vực', ''], d.processes.map(g => [link(g), g.area_name || '', h('button', { class: 'btn', type: 'button', onclick: () => guideDetail(g.code) }, 'Xem từng bước')])) : null,
    d.others.length ? section('Hướng dẫn khác áp dụng cho vị trí', ['Màn hình', 'Nhóm', ''], d.others.map(g => [link(g), g.module_name, openBtn(g)])) : null);
}

// ----- Kiểm tra điều kiện trước khi làm (mục 9) -----
const PRECHECK_ROUTES = ['ke-hoach', 'lenh-sx', 'san-pham', 'cap-vat-tu', 'bao-cao-sl', 'nhap-tp', 'san-luong', 'kt-lenh', 'kho'];
async function showPrechecks(r, root) {
  if (!PRECHECK_ROUTES.includes(r)) return;
  let list; try { list = await api('/api/prechecks?route=' + r); } catch { return; }
  if (!list.length || route() !== r) return;
  const box = h('section', { class: 'card prechecks', role: 'status' }, pad(list.map(x => h('div', { class: 'precheck ' + x.level },
    h('span', { class: 'pill ' + (x.level === 'bat_buoc' ? 'p0' : 'p1') }, x.level === 'bat_buoc' ? 'Bắt buộc' : 'Lưu ý'), ' ', h('b', {}, x.message), h('div', { class: 'small' }, 'Nguyên nhân: ' + x.reason),
    x.route ? h('a', { class: 'btn', href: '#/' + x.route }, x.action) : null))));
  root.prepend(box);
}

// ----- Chế độ hướng dẫn người mới (mục 11) -----
async function showOnboarding(manual) {
  let d; try { d = await api('/api/my-next'); } catch { return; }
  openPanel('Chào mừng — việc tiếp theo của bạn', (body, close) => {
    const done = (off) => { prefs.onboardingSeen = true; if (off) prefs.onboarding = false; savePrefs(); close(); };
    put(body, h('p', {}, `Vị trí của bạn: ${d.roles.join(', ')}. Dưới đây là các việc nên làm tiếp theo, lấy từ dữ liệu thực tế. Bấm vào từng việc để mở đúng màn hình.`),
      d.items.length ? h('ol', { class: 'onb-list' }, d.items.map(x => h('li', {}, h('a', { href: '#/' + x.route, onclick: () => done(false) }, x.text)))) : h('p', { class: 'muted' }, 'Hiện chưa có việc nào đang chờ bạn.'),
      h('p', { class: 'small' }, 'Trên mỗi màn hình có nút "? Hướng dẫn" ở góc trên — mở ra xem cách làm mà không mất dữ liệu đang nhập. Toàn bộ hướng dẫn ở nhóm 01 → Hướng dẫn sử dụng.'),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, h('a', { class: 'btn primary', href: '#/huong-dan-vi-tri', onclick: () => done(false) }, 'Xem hướng dẫn theo vị trí'),
        btn('Bỏ qua lần này', () => done(false)), manual ? null : btn('Tắt chế độ hướng dẫn người mới', () => { done(true); toast('Bật lại trong Hướng dẫn sử dụng'); })));
  });
}

// ----- Tài liệu đào tạo (in / lưu PDF) -----
async function pageTraining(root) {
  const d = await api('/api/role-guides/' + (rgRole || state.role));
  const doc = h('div', { class: 'training-doc' },
    h('h2', {}, `TÀI LIỆU ĐÀO TẠO — ${d.role_label.toUpperCase()}`), h('p', { class: 'muted small' }, `King Fishing ERP · lập tự động từ hướng dẫn hiện hành ngày ${dmy(d.generated_at.slice(0, 10))}. Khi có thông báo thay đổi, in lại tài liệu.`),
    h('h3', {}, '1. Việc hằng ngày'), gList('Đầu ca', d.day), gList('Trong ca', d.shift), gList('Cuối ca / cuối kỳ', d.end),
    h('h3', {}, '2. Hướng dẫn từng màn hình'),
    ...[...d.main, ...d.others].map((g, i) => h('div', { class: 'tr-item' }, h('h4', {}, `2.${i + 1}. ${g.title} (${g.code} · bản ${g.version})`), guideBody(g, { full: true }))));
  put(root, h('section', { class: 'card filters' }, field('Vị trí nhân sự', select('r', Object.entries(d.roles), d.role, { onchange: (e) => { rgRole = e.target.value; render(); } })),
      h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'button', onclick: () => {
        const w = window.open('', '_blank'); if (!w) return toast('Trình duyệt chặn cửa sổ in — cho phép cửa sổ bật lên rồi thử lại', true);
        w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Tài liệu đào tạo - ${d.role_label}</title><style>body{font-family:Arial,sans-serif;font-size:12pt;max-width:800px;margin:20px auto;color:#111}h2{font-size:16pt}h3{font-size:13pt;margin-top:18px}h4{font-size:12pt;margin:14px 0 4px}.g-meta span{margin-right:10px;font-size:10pt;color:#555}.muted,.small{color:#555;font-size:10pt}li{margin:2px 0}.tr-item{page-break-inside:avoid;border-top:1px solid #ddd;padding-top:6px}a{color:#111;text-decoration:none}</style></head><body>${doc.outerHTML}</body></html>`);
        w.document.close(); setTimeout(() => w.print(), 300); } }, 'In / lưu PDF'))),
    h('section', { class: 'card' }, pad(doc)));
}

// ----- Thông báo thay đổi -----
async function pageNotices(root) {
  const d = await api('/api/notices');
  const ack = (n) => async (e) => { if (await tx(e.currentTarget, `/api/notices/${n.id}/ack`, {}, r => r.need_quiz ? 'Đã xác nhận đọc. Thông báo này cần làm bài kiểm tra.' : 'Đã xác nhận đọc và hiểu')) { render(); refreshNoticeBadge(); } };
  const quiz = (n) => () => openPanel('Kiểm tra: ' + n.title, (body, close) => {
    const f = h('form', {}, ...n.quiz.map((q, i) => h('fieldset', { style: 'margin:0 0 12px;border:1px solid var(--line,#e5e7eb);border-radius:8px;padding:10px' }, h('legend', {}, `Câu ${i + 1}. ${q.q}`),
      ...q.options.map((o, j) => h('label', { style: 'display:block;margin:4px 0' }, h('input', { type: 'radio', name: 'q' + i, value: j, required: true }), ' ' + o)))), h('button', { class: 'btn primary', type: 'submit' }, 'Nộp bài'));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const answers = n.quiz.map((q, i) => Number((f.querySelector(`input[name=q${i}]:checked`) || {}).value));
      const r = await tx(f.querySelector('button[type=submit]'), `/api/notices/${n.id}/quiz`, { answers }, null);
      if (r) { toast(r.passed ? `Đạt kiểm tra (${r.score} điểm)` : `Chưa đạt (${r.score} điểm) — đọc lại hướng dẫn và làm lại. Câu sai: ${r.wrong.map(i => i + 1).join(', ')}`, !r.passed); if (r.passed) { close(); render(); refreshNoticeBadge(); } } });
    put(body, h('p', { class: 'muted small' }, 'Trả lời đúng tất cả các câu mới đạt. Được làm lại.'), f);
  });
  const progress = (id) => () => openPanel('Tiến độ xác nhận', async (body) => {
    const p = await api(`/api/notices/${id}/progress`);
    const picks = p.users.map(u => [u, h('input', { type: 'checkbox', 'aria-label': 'Chọn ' + u.full_name })]);
    const canRetrain = ['ky_thuat', 'chat_luong', 'vat_tu', 'tai_chinh'].includes(p.notice.category);
    put(body, h('p', {}, h('b', {}, p.notice.title), ` · áp dụng ${dmy(p.notice.effective_date)}`),
      h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['', 'Nhân viên', 'Đã đọc', 'Kiểm tra', 'Học lại'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, picks.map(([u, c]) => h('tr', {}, h('td', {}, canRetrain ? c : ''), h('td', {}, u.full_name), h('td', {}, u.read_at ? dmy(u.read_at.slice(0, 10)) : h('span', { class: 'risk nguy_co' }, 'Chưa')),
          h('td', {}, !p.notice.has_quiz ? '—' : u.quiz_passed_at ? h('span', { class: 'pill ok' }, `Đạt (${u.quiz_score})`) : u.quiz_attempts ? `Chưa đạt (${u.quiz_score}) · ${u.quiz_attempts} lần` : 'Chưa làm'), h('td', {}, u.retrain_required ? 'Đang yêu cầu' : ''))))),
      canRetrain ? h('div', { style: 'margin-top:10px' }, h('button', { class: 'btn', type: 'button', onclick: async (e) => { const ids = picks.filter(([, c]) => c.checked).map(([u]) => u.id); if (!ids.length) return toast('Chọn nhân viên', true);
        const note = prompt('Nội dung yêu cầu học lại (không bắt buộc):') || ''; if (await tx(e.currentTarget, `/api/notices/${id}/retrain`, { user_ids: ids, note }, r => `Đã yêu cầu ${r.count} người học lại`)) progress(id)(); } }, 'Yêu cầu học lại')) : h('p', { class: 'muted small' }, 'Yêu cầu học lại áp dụng cho thay đổi về kỹ thuật, chất lượng, vật tư, tài chính.'));
  });
  const create = d.can_manage ? (() => {
    const roleBoxes = Object.entries(GUIDE_ROLES).map(([k, l]) => h('label', { style: 'display:inline-flex;gap:4px;margin-right:10px' }, h('input', { type: 'checkbox', value: k }), l));
    const f = h('form', { class: 'form-grid' }, fieldH('Chức năng thay đổi *', h('input', { name: 'title', required: true }), 'Tên ngắn gọn của thay đổi.', 'VD: Đổi cách nhập số hộp khi đóng gói'),
      fieldH('Loại thay đổi', select('category', Object.entries(CAT_LABEL_TB)), 'Kỹ thuật / chất lượng / vật tư / tài chính cho phép yêu cầu học lại và kiểm tra.'),
      fieldH('Ngày bắt đầu áp dụng', h('input', { name: 'effective_date', type: 'date', value: new Date().toISOString().slice(0, 10) }), ''),
      fieldH('Mã hướng dẫn liên quan', h('input', { name: 'guide_code' }), 'Mã HD-… để nhân viên mở hướng dẫn mới.', 'VD: HD-02-07'),
      h('label', { style: 'grid-column:1/-1' }, 'Nội dung trước đây *', h('textarea', { name: 'before', rows: 2, required: true })), h('label', { style: 'grid-column:1/-1' }, 'Nội dung mới *', h('textarea', { name: 'after', rows: 2, required: true })),
      h('label', { style: 'grid-column:1/-1' }, 'Cách thực hiện từ thời điểm cập nhật *', h('textarea', { name: 'how', rows: 2, required: true })),
      h('div', { style: 'grid-column:1/-1' }, h('div', { class: 'small' }, 'Vị trí nhận thông báo *'), ...roleBoxes), submitBtn('Gửi thông báo'));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const b = formObj(f); b.roles = roleBoxes.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value);
      if (await tx(f.querySelector('button[type=submit]'), '/api/notices', b, r => `Đã gửi ${r.code}`)) { render(); refreshNoticeBadge(); } });
    return card('Gửi thông báo thay đổi', 'Gửi khi chức năng hoặc quy trình thay đổi quan trọng', f);
  })() : null;
  put(root, ...d.rows.map(n => h('section', { class: 'card' + (n.done ? '' : ' notice-new') }, h('div', { class: 'card-head' }, h('h2', {}, n.title), h('span', { class: 'muted small' }, `${n.code} · ${CAT_LABEL_TB[n.category] || ''} · áp dụng từ ${dmy(n.effective_date)}`)),
      pad(n.retrain_required ? h('p', { class: 'risk qua_han', style: 'display:block' }, 'Quản lý yêu cầu bạn học lại' + (n.retrain_note ? ': ' + n.retrain_note : '')) : null,
        h('div', { class: 'tb-grid' }, h('div', {}, h('b', {}, 'Trước đây'), h('p', {}, n.before)), h('div', {}, h('b', {}, 'Từ nay'), h('p', {}, n.after)), h('div', {}, h('b', {}, 'Cách làm'), h('p', {}, n.how))),
        h('div', { class: 'actions', style: 'margin-top:8px' },
          n.route ? h('a', { class: 'btn', href: '#/' + n.route, onclick: () => setTimeout(openScreenGuide, 600) }, 'Xem hướng dẫn mới') : null,
          n.read_at ? h('span', { class: 'pill ok' }, 'Đã đọc ' + dmy(n.read_at.slice(0, 10))) : h('button', { class: 'btn primary', type: 'button', onclick: ack(n) }, 'Tôi đã đọc và hiểu'),
          n.has_quiz ? (n.quiz_passed_at ? h('span', { class: 'pill ok' }, `Đạt kiểm tra (${n.quiz_score})`) : h('button', { class: 'btn', type: 'button', onclick: quiz(n) }, 'Làm bài kiểm tra')) : null,
          d.can_manage ? h('button', { class: 'btn', type: 'button', onclick: progress(n.id) }, 'Tiến độ xác nhận') : null),
        n.has_quiz && n.read_at && !n.quiz_passed_at ? h('p', { class: 'muted small' }, 'Đã đọc chưa có nghĩa là đã thành thạo — hãy làm bài kiểm tra.') : null))),
    d.rows.length ? null : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Không có thông báo thay đổi nào cho vị trí của bạn.')), create);
}
const GUIDE_ROLES = { nhan_vien: 'Nhân viên SX', quan_ly_xuong: 'Quản lý xưởng', qc: 'QC', kho: 'Thủ kho', ke_toan: 'Kế toán', giam_doc: 'Giám đốc', mua_hang: 'Mua hàng', kinh_doanh: 'Kinh doanh', ky_thuat: 'Kỹ thuật', truong_phong: 'Trưởng bộ phận', quan_tri: 'Quản trị', pho_giam_doc: 'Phó giám đốc' };
