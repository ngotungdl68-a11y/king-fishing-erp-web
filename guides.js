'use strict';
// V2.9: nút "? Hướng dẫn" trên mọi màn hình, Trung tâm hướng dẫn, hướng dẫn theo vị trí, thông báo thay đổi & xác nhận, tài liệu đào tạo.

const VIDEO_LABEL = { chua_co: 'Chưa có video', hien_hanh: 'Video hiện hành', can_cap_nhat: 'Video cũ — cần cập nhật, không dùng làm hướng dẫn hiện hành' };
const CAT_LABEL_TB = { ky_thuat: 'Kỹ thuật', chat_luong: 'Chất lượng', vat_tu: 'Quản lý vật tư', tai_chinh: 'Tài chính', quy_trinh: 'Quy trình / giao diện' };
const gList = (title, arr, ordered) => arr && arr.length ? h('div', { class: 'g-sec' }, h('h3', {}, title), h(ordered ? 'ol' : 'ul', {}, arr.map(x => h('li', {}, x)))) : null;
const guideMeta = (g) => h('div', { class: 'g-meta' },
  h('span', {}, `Mã ${g.code}`), h('span', {}, g.module_name), h('span', {}, `Chức năng ${g.function_version}`), h('span', {}, `Hướng dẫn phiên bản ${g.version}`), h('span', {}, `Cập nhật ${dmy(g.updated_at.slice(0, 10))}`),
  h('span', { class: g.reviewed ? 'pill ok' : 'pill p1', title: g.reviewed ? `Kiểm tra: ${g.reviewed_by_name}` : 'Đang là bản hiện hành, chờ quản lý xác nhận đã kiểm tra' }, g.reviewed ? 'Đã kiểm tra' : 'Chờ kiểm tra'));
function guideBody(g, opts = {}) {
  return h('div', { class: 'guide' },
    guideMeta(g),
    g.incomplete ? h('p', { class: 'risk nguy_co', style: 'display:block;margin:8px 0' }, 'Chưa hoàn thiện: ' + g.incomplete) : null,
    h('p', { class: 'g-purpose' }, g.purpose),
    h('p', { class: 'muted small' }, 'Áp dụng cho: ' + g.role_labels.join(', ')),
    gList('Trước khi làm', g.before), gList('Các bước thực hiện', g.steps, true), gList('Sau khi làm', g.after),
    gList('Checklist công việc', g.checklist), gList('Điều kiện / quy tắc', g.conditions),
    g.video_url && g.video_status !== 'can_cap_nhat' ? h('p', {}, h('a', { href: g.video_url, target: '_blank', rel: 'noopener' }, 'Xem video hướng dẫn')) : g.video_status === 'can_cap_nhat' ? h('p', { class: 'muted small' }, VIDEO_LABEL.can_cap_nhat) : null,
    g.related_guides && g.related_guides.length ? h('div', { class: 'g-sec' }, h('h3', {}, 'Nghiệp vụ liên quan'), h('div', { class: 'g-rel' }, g.related_guides.map(r => h('a', { href: '#/' + r.route, onclick: () => opts.close && opts.close() }, r.title)))) : null,
    h('p', { class: 'muted small' }, `Nội dung thay đổi lần này: ${g.change_note} · Người cập nhật: ${g.updated_by_name}`),
    opts.full ? null : h('div', { style: 'display:flex;gap:8px;margin-top:10px' }, h('a', { class: 'btn', href: '#/huong-dan', onclick: () => opts.close && opts.close() }, 'Trung tâm hướng dẫn'), h('a', { class: 'btn', href: '#/huong-dan-vi-tri', onclick: () => opts.close && opts.close() }, 'Hướng dẫn theo vị trí')));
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

// ----- Trung tâm hướng dẫn -----
const gcf = { q: '', module: '', role: '' };
async function pageGuideCenter(root) {
  const d = await api('/api/guides?' + new URLSearchParams(Object.entries(gcf).filter(([, v]) => v)));
  const set = (k) => (e) => { gcf[k] = e.target.value; if (k !== 'q') render(); };
  const q = h('input', { value: gcf.q, placeholder: 'Gõ từ khóa: đóng hộp, tiền công, MISA…', oninput: set('q'), onkeydown: (e) => { if (e.key === 'Enter') render(); } });
  const byMod = {};
  for (const g of d.rows) (byMod[g.module] = byMod[g.module] || []).push(g);
  put(root,
    h('section', { class: 'card filters' }, field('Tìm hướng dẫn', q), field('Nhóm chức năng', select('m', [['', 'Tất cả']].concat(Object.entries(d.modules).sort((x, y) => x[0].localeCompare(y[0]))), gcf.module, { onchange: set('module') })),
      field('Vị trí nhân sự', select('r', [['', 'Tất cả']].concat(Object.entries(d.roles)), gcf.role, { onchange: set('role') })), h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn', type: 'button', onclick: () => render() }, 'Tìm'))),
    ...Object.keys(byMod).sort().map(m => h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, d.modules[m]), h('span', { class: 'muted small' }, byMod[m].length + ' hướng dẫn')),
      h('div', { class: 'scroll' }, h('table', { class: 'mini cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Hướng dẫn', 'Áp dụng cho', 'Chức năng', 'Bản HD', 'Cập nhật', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, byMod[m].map(g => h('tr', {}, h('td', {}, g.code), h('td', {}, h('a', { href: '#', onclick: (e) => { e.preventDefault(); guideDetail(g.code); } }, g.title), g.incomplete ? h('span', { class: 'pill p1', style: 'margin-left:6px' }, 'Chưa hoàn thiện') : null),
          h('td', { class: 'wrap small' }, g.role_labels.slice(0, 4).join(', ') + (g.role_labels.length > 4 ? '…' : '')), h('td', {}, g.function_version), h('td', {}, 'v' + g.version), h('td', {}, dmy(g.updated_at.slice(0, 10))),
          h('td', {}, h('span', { class: g.reviewed ? 'pill ok' : 'pill p1' }, g.reviewed ? 'Đã kiểm tra' : 'Chờ kiểm tra')), h('td', {}, h('a', { class: 'btn', href: '#/' + g.route }, 'Mở màn hình'))))))))),
    d.rows.length ? null : h('section', { class: 'card' }, h('p', { class: 'empty' }, 'Không tìm thấy hướng dẫn phù hợp.')));
}
const guideDetail = (code) => openPanel('Hướng dẫn ' + code, async (body, close) => {
  const d = await api('/api/guides/' + code), g = d.current;
  const edit = () => {
    const ta = (k, rows) => h('textarea', { name: k, rows: rows || 4, style: 'width:100%' }, (g[k] || []).join('\n'));
    const f = h('form', { class: 'form-grid' },
      h('label', { style: 'grid-column:1/-1' }, 'Mục đích', h('input', { name: 'purpose', value: g.purpose || '' })),
      h('label', { style: 'grid-column:1/-1' }, 'Các bước thực hiện (mỗi dòng một bước) *', ta('steps', 6)),
      h('label', {}, 'Trước khi làm', ta('before')), h('label', {}, 'Sau khi làm', ta('after')), h('label', {}, 'Checklist', ta('checklist')), h('label', {}, 'Điều kiện / quy tắc', ta('conditions')),
      h('label', {}, 'Đường dẫn video', h('input', { name: 'video_url', value: g.video_url || '' })), h('label', {}, 'Trạng thái video', select('video_status', Object.entries(VIDEO_LABEL), g.video_status)),
      h('label', { style: 'grid-column:1/-1' }, 'Phần chưa hoàn thiện (nếu có)', h('input', { name: 'incomplete', value: g.incomplete || '' })),
      h('label', { style: 'grid-column:1/-1' }, 'Nội dung thay đổi của phiên bản này *', h('input', { name: 'change_note', required: true })),
      h('div', {}, h('button', { class: 'btn primary', type: 'submit' }, 'Lưu phiên bản mới')));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await tx(f.querySelector('button[type=submit]'), `/api/guides/${code}/versions`, Object.fromEntries(new FormData(f)), r => `Đã lưu hướng dẫn phiên bản ${r.version}`)) { close(); guideDetail(code); } });
    put(body, f);
  };
  const review = (v) => async (e) => { if (await tx(e.currentTarget, `/api/guides/${code}/versions/${v.id}/review`, {}, 'Đã xác nhận kiểm tra')) { close(); guideDetail(code); } };
  const restore = (v) => async (e) => { const reason = prompt(`Khôi phục nội dung phiên bản ${v.version}? Ghi lý do:`); if (!reason) return; if (await tx(e.currentTarget, `/api/guides/${code}/versions/${v.id}/restore`, { reason }, r => `Đã khôi phục thành phiên bản ${r.version}`)) { close(); guideDetail(code); } };
  put(body, guideBody(g, { close, full: true }),
    h('div', { style: 'display:flex;gap:8px;margin:10px 0' }, h('a', { class: 'btn', href: '#/' + g.route, onclick: close }, 'Mở màn hình'),
      d.can_manage ? h('button', { class: 'btn', type: 'button', onclick: edit }, 'Cập nhật hướng dẫn') : null,
      d.can_manage && !g.reviewed ? h('button', { class: 'btn primary', type: 'button', onclick: review(d.history.find(v => v.version_id === g.version_id)) }, 'Xác nhận đã kiểm tra') : null),
    h('div', { class: 'g-sec' }, h('h3', {}, 'Lịch sử phiên bản'), h('table', { class: 'mini' }, h('thead', {}, h('tr', {}, ['Bản', 'Ngày', 'Chức năng', 'Nội dung thay đổi', 'Người cập nhật', 'Kiểm tra', 'Trạng thái', ''].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, d.history.map(v => h('tr', {}, h('td', {}, 'v' + v.version), h('td', {}, dmy(v.updated_at.slice(0, 10))), h('td', {}, v.function_version), h('td', { class: 'wrap' }, v.change_note), h('td', {}, v.updated_by_name),
        h('td', {}, v.reviewed ? v.reviewed_by_name : '—'), h('td', {}, v.status === 'hieu_luc' ? 'Hiện hành' : 'Lưu trữ'), h('td', {}, d.can_manage && v.status !== 'hieu_luc' ? h('button', { class: 'btn', type: 'button', onclick: restore(v) }, 'Khôi phục') : '')))))));
});

// ----- Hướng dẫn theo vị trí -----
let rgRole = '';
async function pageRoleGuides(root) {
  const d = await api('/api/role-guides/' + (rgRole || state.role));
  const sec = (t, arr) => arr.length ? h('div', { class: 'kpi', style: 'min-width:240px;flex:1' }, h('b', { style: 'font-size:15px' }, t), h('ul', { style: 'margin:6px 0 0;padding-left:18px' }, arr.map(x => h('li', {}, x)))) : null;
  put(root,
    h('section', { class: 'card filters' }, field('Vị trí nhân sự', select('r', Object.entries(d.roles), d.role, { onchange: (e) => { rgRole = e.target.value; render(); } }))),
    card(`Việc hằng ngày — ${d.role_label}`, 'Checklist công việc theo ca', h('div', { class: 'kpis' }, sec('Đầu ca', d.day), sec('Trong ca', d.shift), sec('Cuối ca / cuối kỳ', d.end))),
    section('Màn hình chính của vị trí', ['Màn hình', 'Mục đích', 'Bản HD', ''], d.main.map(g => [h('a', { href: '#', onclick: (e) => { e.preventDefault(); guideDetail(g.code); } }, g.title), h('span', { class: 'small' }, g.purpose), 'v' + g.version, h('a', { class: 'btn', href: '#/' + g.route }, 'Mở màn hình')])),
    d.others.length ? section('Hướng dẫn khác áp dụng cho vị trí', ['Màn hình', 'Nhóm', ''], d.others.map(g => [h('a', { href: '#', onclick: (e) => { e.preventDefault(); guideDetail(g.code); } }, g.title), g.module_name, h('a', { class: 'btn', href: '#/' + g.route }, 'Mở màn hình')])) : null);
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
