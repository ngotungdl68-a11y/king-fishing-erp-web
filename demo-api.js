'use strict';
// CHẾ ĐỘ TRÌNH DIỄN (GitHub Pages): giả lập API ngay trong trình duyệt, dùng dữ liệu mẫu.
// Giữ nguyên các quy tắc của máy chủ thật (phân quyền, SoD, hạn mức, ủy quyền, khóa kỳ, ký nhận, chống ghi trùng)
// để xem và thử giao diện. Dữ liệu lưu trong trình duyệt của từng người; bấm "Đặt lại dữ liệu mẫu" để làm lại.
// Lưu ý: bản này KHÔNG an toàn để dùng thật vì mọi kiểm tra chạy ở trình duyệt. Bản dùng thật là kho king-fishing-erp (có máy chủ).
(function () {
  const STORE = 'kf_demo_db_v1';
  const DEMO_PASSWORD = 'demo';

  const ROLE_DEFS = {
    quan_tri: { label: 'Quản trị hệ thống', actions: ['view', 'manage_catalog', 'manage_users'], sensitive: false },
    giam_doc: { label: 'Giám đốc', actions: ['view', 'approve', 'export', 'check', 'create', 'edit_draft', 'submit', 'accept', 'manage_catalog'], sensitive: true },
    pho_giam_doc: { label: 'Phó giám đốc', actions: ['view', 'check', 'export'], sensitive: true },
    quan_ly_xuong: { label: 'Quản lý xưởng', actions: ['view', 'create', 'edit_draft', 'submit', 'check', 'accept', 'export'], sensitive: false },
    ke_toan: { label: 'Kế toán', actions: ['view', 'check', 'lock', 'export'], sensitive: true },
    kho: { label: 'Thủ kho', actions: ['view', 'create', 'edit_draft', 'submit', 'check', 'sign'], sensitive: false },
    qc: { label: 'Nhân viên QC', actions: ['view', 'create', 'sign'], sensitive: false },
    truong_phong: { label: 'Trưởng bộ phận', actions: ['view', 'create', 'edit_draft', 'submit', 'check', 'approve', 'export'], sensitive: false },
    nhan_vien: { label: 'Nhân viên sản xuất', actions: ['view', 'create', 'sign'], sensitive: false, ownOnly: true }
  };
  const SENSITIVE = ['est_value', 'cost_price', 'value', 'unit_price', 'amount'];
  const GROUPS = { vat_tu: 'Vật tư', tien_do: 'Tiến độ sản xuất', chat_luong: 'Chất lượng QC', may_moc: 'Máy móc', giao_viec: 'Giao việc', phe_duyet: 'Phê duyệt', cong_no: 'Công nợ', hop_dong_oem: 'Hợp đồng OEM' };
  const PRIORITY = ['Khẩn cấp', 'Cao', 'Trung bình', 'Thấp'];

  const nowIso = () => new Date().toISOString();
  const today = () => nowIso().slice(0, 10);
  const addDays = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d; };
  const iso = (d) => d.toISOString().slice(0, 10);
  const curPeriod = () => today().slice(0, 7);

  // ---------- Dữ liệu mẫu ----------
  function seed() {
    const db = { seq: 100, departments: [], workshops: [], warehouses: [], brands: [], customers: [], materials: [], users: [], user_roles: [],
      alerts: [], periods: [], documents: [], delegations: [], tasks: [], reports: [], stock_moves: [], audit: [], idem: {} };
    const id = () => ++db.seq;
    const add = (t, o) => { const r = { id: id(), active: 1, ...o }; db[t].push(r); return r.id; };
    const dSX = add('departments', { code: 'SX', name: 'Sản xuất' }), dKT = add('departments', { code: 'KT', name: 'Kế toán' }), dKH = add('departments', { code: 'KH', name: 'Kế hoạch' });
    add('departments', { code: 'QC', name: 'Chất lượng' });
    const X01 = add('workshops', { code: 'X01', name: 'Xưởng cần câu', department_id: dSX }), X02 = add('workshops', { code: 'X02', name: 'Xưởng máy câu', department_id: dSX }), X03 = add('workshops', { code: 'X03', name: 'Xưởng phụ kiện', department_id: dSX });
    const K01 = add('warehouses', { code: 'K01', name: 'Kho vật tư X01', workshop_id: X01 }), K02 = add('warehouses', { code: 'K02', name: 'Kho vật tư X02', workshop_id: X02 });
    db.workshops[0].warehouse_id = K01; db.workshops[1].warehouse_id = K02;
    const brand = add('brands', { code: 'KFPRO', name: 'KF Pro' });
    add('customers', { code: 'HL', name: 'Công ty Hải Long', is_oem: 1, brand_id: brand });
    const user = (username, full_name, o = {}) => add('users', { username, full_name, must_change_password: 0, ...o });
    const hung = user('hung', 'Trần Minh Hùng'), ha = user('ha', 'Lê Thu Hà'), bao = user('bao', 'Phạm Quốc Bảo'), tung = user('tung', 'Võ Thanh Tùng'), chau = user('chau', 'Đỗ Minh Châu'), an = user('an', 'Nguyễn Văn An'), admin = user('admin', 'Quản trị hệ thống');
    db.workshops[0].manager_id = tung;
    const role = (user_id, r, o = {}) => add('user_roles', { user_id, role: r, workshop_id: null, department_id: null, approval_limit: 0, valid_from: null, valid_to: null, ...o });
    role(hung, 'giam_doc', { approval_limit: 500000000 }); role(hung, 'quan_ly_xuong', { workshop_id: X01, department_id: dSX }); role(hung, 'ke_toan', { department_id: dKT });
    role(ha, 'pho_giam_doc'); role(bao, 'truong_phong', { department_id: dKH, approval_limit: 30000000 }); role(tung, 'quan_ly_xuong', { workshop_id: X01, department_id: dSX });
    role(chau, 'ke_toan', { department_id: dKT }); role(chau, 'kho', { workshop_id: X01 }); role(an, 'nhan_vien', { workshop_id: X01 }); role(admin, 'quan_tri');
    const cur = curPeriod(), pd = new Date(); pd.setUTCDate(1); pd.setUTCMonth(pd.getUTCMonth() - 1); const prev = iso(pd).slice(0, 7);
    db.periods.push({ period: prev, locked: 1 }, { period: cur, locked: 0 });
    const doc = (code, title, ws, value, period, status, by, checked) => add('documents', { code, doc_type: 'xuat_vat_tu', title, workshop_id: ws, value, cost_price: Math.round(value * 0.82), period, status, created_by: by, checked_by: checked || null });
    doc('PX-0018', 'Xuất cước PE 0.3 mm cho LSX-024', X01, 86500000, cur, 'cho_duyet', hung, chau);
    doc('PX-0031', 'Xuất khoen inox cho LSX-031', X01, 42000000, cur, 'cho_duyet', tung, chau);
    doc('PX-0035', 'Xuất ống carbon cho LSX-035', X02, 25000000, cur, 'cho_duyet', tung, null);
    doc('PX-0040', 'Xuất phụ kiện đóng gói', X01, 600000000, cur, 'cho_duyet', tung, chau);
    doc('PX-0009', 'Xuất cước tháng trước', X01, 12000000, prev, 'nhap', tung, null);
    add('delegations', { code: 'UQ-001', from_user: hung, to_user: ha, reason: 'Đi công tác', starts_at: addDays(-3).toISOString(), ends_at: addDays(7).toISOString(), doc_type: 'xuat_vat_tu', workshop_id: null, approval_limit: 100000000, status: 'hieu_luc', created_at: addDays(-3).toISOString() });
    add('delegations', { code: 'UQ-002', from_user: hung, to_user: bao, reason: 'Đi công tác', starts_at: addDays(-12).toISOString(), ends_at: addDays(-5).toISOString(), doc_type: 'xuat_vat_tu', workshop_id: null, approval_limit: 100000000, status: 'hieu_luc', created_at: addDays(-12).toISOString() });
    add('tasks', { code: 'NV-001', title: 'Ký nhận 1.200 cuộn cước PE', workshop_id: X01, assigned_by: tung, assignee_id: an, status: 'cho_ky_nhan' });
    add('reports', { code: 'SL-311', order_code: 'LSX-024', quantity: 420, workshop_id: X01, reported_by: an, status: 'cho_nghiem_thu' });
    add('reports', { code: 'SL-312', order_code: 'LSX-031', quantity: 180, workshop_id: X01, reported_by: tung, status: 'cho_nghiem_thu' });
    const mat = (code, name, unit, group_name, min_stock, unit_price) => add('materials', { code, name, unit, group_name, min_stock, unit_price });
    const mC = mat('CUOC-PE03', 'Cước PE 0.3 mm', 'cuộn', 'Cước', 500, 18000), mK = mat('KHOEN-INOX', 'Khoen inox', 'cái', 'Phụ kiện', 2000, 1200), mO = mat('ONG-CARBON27', 'Ống carbon 2.7 m', 'cây', 'Phôi cần', 200, 95000), mE = mat('KEO-EPOXY', 'Keo epoxy', 'kg', 'Hóa chất', 20, 210000);
    const yymm = cur.replace('-', '').slice(2);
    const mv = (code, move_type, warehouse_id, material_id, quantity, unit_price, created_by, receiver_id, status) => add('stock_moves', { code, move_type, warehouse_id, material_id, quantity, unit_price, period: cur, ref: 'Tồn đầu kỳ', note: null, created_by, receiver_id, status, signed_at: status === 'da_ky_nhan' ? nowIso() : null, created_at: nowIso() });
    mv(`PN-${yymm}-0001`, 'nhap', K01, mC, 3400, 18000, tung, chau, 'da_ky_nhan'); mv(`PN-${yymm}-0002`, 'nhap', K01, mK, 15000, 1200, tung, chau, 'da_ky_nhan');
    mv(`PN-${yymm}-0003`, 'nhap', K01, mE, 15, 210000, tung, chau, 'da_ky_nhan'); mv(`PN-${yymm}-0004`, 'nhap', K02, mO, 640, 95000, tung, chau, 'da_ky_nhan');
    mv(`PX-${yymm}-0001`, 'xuat', K01, mC, 1200, 18000, chau, an, 'cho_ky_nhan');
    const TPL = { vat_tu: ['Thiếu vật tư cho lệnh sản xuất', 'LSX-', 'Dừng chuyền dự kiến 4 giờ'], tien_do: ['Lệnh sản xuất chậm tiến độ', 'LSX-', 'Chậm giao 1 lô hàng'],
      chat_luong: ['Tỷ lệ lỗi QC vượt ngưỡng 3%', 'Công đoạn quấn khoen ', 'Tăng hàng làm lại'], may_moc: ['Máy đến hạn bảo trì định kỳ', 'Máy ép M-', 'Rủi ro dừng máy'],
      giao_viec: ['Nhiệm vụ đã giao chưa ký nhận', 'NV-', 'Chậm khởi động công việc'], phe_duyet: ['Chứng từ chờ phê duyệt quá thời hạn', 'PX-', 'Chưa xuất được vật tư'],
      cong_no: ['Công nợ khách hàng quá hạn thanh toán', 'KH Hải Long – HĐ ', 'Ảnh hưởng dòng tiền'], hop_dong_oem: ['Hợp đồng OEM sắp đến hạn giao', 'OEM-', 'Nguy cơ phạt hợp đồng'] };
    const gs = Object.keys(TPL), OFF = [-5, -2, 0, 1, 3, -1, 7, null, 0, -9, 2, 14, null], PRS = [0, 1, 2, 1, 3, 2, 0, 2, 1, 3, 1, 2], STS = ['moi', 'dang_xu_ly', 'cho_phe_duyet', 'dang_xu_ly'];
    const WSS = [X01, X02, X03], PEOPLE = [an, ha, bao, chau, tung];
    for (let i = 0; i < 46; i++) {
      const g = gs[i % 8], t = TPL[g], off = OFF[i % 13];
      add('alerts', { code: 'CB-' + (1001 + i), group_code: g, priority: PRS[i % 12], content: t[0], target: t[1] + (10 + i), impact: t[2], workshop_id: WSS[(i * 5) % 3], assignee_id: PEOPLE[(i * 3) % 5], due_date: off === null ? null : iso(addDays(off)), status: STS[i % 4], est_value: ((i * 37) % 90 + 10) * 1000000, resolved: 0 });
    }
    return db;
  }

  let db;
  try { db = JSON.parse(localStorage.getItem(STORE)); } catch { db = null; }
  if (!db) db = seed();
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(db)); } catch {} };
  save();

  // ---------- Tiện ích ----------
  class Err extends Error { constructor(status, message, code) { super(message); this.status = status; this.code = code; } }
  const byId = (t, i) => db[t].find(r => r.id === Number(i));
  const userById = (i) => byId('users', i);
  const nextId = () => ++db.seq;
  const audit = (user, action, object_type, object_code, changes, reason) => db.audit.push({ id: nextId(), at: nowIso(), user_id: user ? user.id : null, username: user ? user.username : null, action, object_type, object_code, changes: changes == null ? null : (typeof changes === 'string' ? changes : JSON.stringify(changes)), reason: reason || null });
  const isActive = (r) => (!r.valid_from || r.valid_from <= today()) && (!r.valid_to || r.valid_to >= today());
  const activeRoles = (uid) => db.user_roles.filter(r => r.user_id === uid && isActive(r) && ROLE_DEFS[r.role]);
  const strip = (ctx, row) => { if (!row || ctx.sensitive) return row; const o = { ...row }; SENSITIVE.forEach(f => delete o[f]); return o; };
  const can = (ctx, a) => ctx.actions.has(a);
  const need = (ctx, a) => { if (!can(ctx, a)) throw new Err(403, 'Không có quyền thực hiện thao tác này.', 'FORBIDDEN'); };
  const wsCode = (i) => (byId('workshops', i) || {}).code;
  const periodLocked = (p) => (db.periods.find(x => x.period === p) || {}).locked;

  function ctxFor(user, role) {
    const roles = activeRoles(user.id);
    if (!roles.length) throw new Err(403, 'Tài khoản chưa được cấp vai trò còn hiệu lực.');
    const cur = roles.find(r => r.role === role) || roles[0], def = ROLE_DEFS[cur.role];
    return { user: { id: user.id, username: user.username, full_name: user.full_name }, roles, role: cur.role, roleLabel: def.label, actions: new Set(def.actions), sensitive: !!def.sensitive, ownOnly: !!def.ownOnly, workshopId: cur.workshop_id };
  }
  const inScope = (ctx, wsId, ownerId) => (!ctx.workshopId || wsId === ctx.workshopId) && (!ctx.ownOnly || ownerId == null || ownerId === ctx.user.id);

  function expireDelegations() {
    for (const d of db.delegations) if (d.status === 'hieu_luc' && d.ends_at < nowIso()) { d.status = 'het_hieu_luc'; audit(null, 'uy_quyen_het_hieu_luc', 'delegation', d.code, { status: 'hieu_luc → het_hieu_luc' }, 'Hết thời hạn'); }
  }
  function ownLimit(uid, doc) {
    let best = -1;
    for (const r of activeRoles(uid)) { if (!ROLE_DEFS[r.role].actions.includes('approve')) continue; if (r.workshop_id && r.workshop_id !== doc.workshop_id) continue; best = Math.max(best, r.approval_limit || 0); }
    return best;
  }
  function decide(ctx, doc) {
    if (doc.status !== 'cho_duyet') throw new Err(409, 'Chứng từ không ở trạng thái chờ duyệt.', 'INVALID_STATE');
    if (periodLocked(doc.period)) throw new Err(423, `Kỳ ${doc.period} đã khóa. Điều chỉnh phải qua quy trình phê duyệt mở kỳ.`, 'PERIOD_LOCKED');
    if (doc.created_by === ctx.user.id) throw new Err(403, 'Người phê duyệt phải khác người tạo chứng từ. Không được dùng quyền kiêm nhiệm để tự duyệt.', 'SOD_SELF_APPROVAL');
    if (doc.checked_by === ctx.user.id) throw new Err(403, 'Người kiểm tra không được đồng thời phê duyệt chứng từ.', 'SOD_CHECKER');
    const own = ownLimit(ctx.user.id, doc);
    if (own >= doc.value) return null;
    const n = nowIso();
    const d = db.delegations.find(d => d.to_user === ctx.user.id && d.status === 'hieu_luc' && d.starts_at <= n && d.ends_at >= n && d.doc_type === doc.doc_type
      && (!d.workshop_id || d.workshop_id === doc.workshop_id) && d.approval_limit >= doc.value && d.from_user !== doc.created_by && ownLimit(d.from_user, doc) >= doc.value);
    if (d) return d;
    if (own >= 0) throw new Err(403, `Vượt hạn mức phê duyệt (${own.toLocaleString('vi-VN')} ₫ < ${doc.value.toLocaleString('vi-VN')} ₫). Chuyển người có thẩm quyền khác.`, 'OVER_LIMIT');
    throw new Err(403, 'Không có quyền phê duyệt chứng từ này (kể cả qua ủy quyền còn hiệu lực).', 'NO_PERMISSION');
  }
  function idem(ctx, key, fn) {
    if (!key) throw new Err(400, 'Thiếu Idempotency-Key.', 'NO_IDEMPOTENCY_KEY');
    const k = ctx.user.id + ':' + key;
    if (db.idem[k]) { const p = db.idem[k]; if (p.status >= 400) throw new Err(p.status, p.body.error, p.body.code); return p.body; }
    try { const body = fn(); db.idem[k] = { status: 200, body }; return body; }
    catch (e) { if (e instanceof Err) { db.idem[k] = { status: e.status, body: { error: e.message, code: e.code } }; audit(ctx.user, 'tu_choi_he_thong', 'giao_dich', null, { code: e.code }, e.message); } throw e; }
  }

  // ---------- Cảnh báo ----------
  const dayDiff = (due) => due ? Math.round((Date.parse(due + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000) : null;
  const bucket = (d) => d === null ? 3 : d < 0 ? 0 : d === 0 ? 1 : 2;
  const cmp = (a, b) => a.priority - b.priority || a.due_bucket - b.due_bucket || ((a.due_bucket === 0 || a.due_bucket === 2) ? a.due_in_days - b.due_in_days : 0) || a.code.localeCompare(b.code);
  function scopedAlerts(ctx, q) {
    const text = String(q.q || '').trim().toLowerCase();
    return db.alerts.filter(a => !a.resolved && inScope(ctx, a.workshop_id, ctx.ownOnly ? a.assignee_id : null) && (!ctx.ownOnly || a.assignee_id === ctx.user.id)).map(a => {
      const d = dayDiff(a.due_date);
      return { ...a, workshop_code: wsCode(a.workshop_id), assignee_name: (userById(a.assignee_id) || {}).full_name, due_in_days: d, due_bucket: bucket(d), priority_label: PRIORITY[a.priority], group_label: GROUPS[a.group_code] };
    }).filter(a => (q.priority == null || q.priority === '' || a.priority === Number(q.priority)) && (q.due == null || q.due === '' || a.due_bucket === Number(q.due)) && (!q.workshop || a.workshop_code === q.workshop) && (!text || `${a.code} ${a.content} ${a.target}`.toLowerCase().includes(text)));
  }

  // ---------- Kho ----------
  const scopedWh = (ctx) => db.warehouses.filter(w => w.active && (!ctx.workshopId || w.workshop_id === ctx.workshopId)).map(w => w.id);
  function balanceOf(whId, matId) {
    let on = 0, res = 0;
    for (const s of db.stock_moves) if (s.warehouse_id === whId && s.material_id === matId) {
      if (s.status === 'da_ky_nhan') on += s.move_type === 'nhap' ? s.quantity : -s.quantity;
      if (s.status === 'cho_ky_nhan' && s.move_type === 'xuat') res += s.quantity;
    }
    return { onHand: on, reserved: res, available: on - res };
  }
  function checkMin(wh, mat) {
    const b = balanceOf(wh.id, mat.id); if (!(mat.min_stock > 0) || b.onHand >= mat.min_stock) return;
    const target = `${mat.code} · ${wh.code}`;
    if (db.alerts.some(a => a.group_code === 'vat_tu' && a.target === target && !a.resolved)) return;
    db.alerts.push({ id: nextId(), code: 'CB-' + (2001 + db.alerts.length), group_code: 'vat_tu', priority: 1, content: `Tồn kho dưới định mức: còn ${b.onHand} / ${mat.min_stock} ${mat.unit}`, target, impact: 'Nguy cơ thiếu vật tư cho sản xuất', workshop_id: wh.workshop_id, assignee_id: null, due_date: null, status: 'moi', est_value: null, resolved: 0 });
  }

  // ---------- Danh mục ----------
  const CATS = {
    departments: { label: 'Bộ phận', fields: { code: 'code', name: 'text' } },
    workshops: { label: 'Xưởng sản xuất', fields: { code: 'code', name: 'text', department_id: 'ref', manager_id: 'ref', warehouse_id: 'ref' }, scope: 'id' },
    warehouses: { label: 'Kho', fields: { code: 'code', name: 'text', workshop_id: 'ref' }, scope: 'workshop_id' },
    materials: { label: 'Vật tư', fields: { code: 'code', name: 'text', unit: 'text', group_name: 'opt', min_stock: 'num', unit_price: 'money' } },
    brands: { label: 'Thương hiệu', fields: { code: 'code', name: 'text' } },
    customers: { label: 'Khách hàng', fields: { code: 'code', name: 'text', is_oem: 'bool', brand_id: 'ref' } }
  };
  function cleanCat(def, b, partial) {
    const o = {};
    for (const [f, k] of Object.entries(def.fields)) {
      if (!(f in b)) { if (!partial && (k === 'code' || k === 'text')) throw new Err(400, `Thiếu trường ${f}.`); continue; }
      let v = b[f];
      if (k === 'code') { v = String(v || '').trim().toUpperCase(); if (!/^[A-Z0-9._-]{1,30}$/.test(v)) throw new Err(400, 'Mã chỉ gồm chữ, số, dấu . _ - (tối đa 30 ký tự).'); }
      else if (k === 'text') { v = String(v || '').trim(); if (!v) throw new Err(400, `Trường ${f} không hợp lệ.`); }
      else if (k === 'opt') v = v ? String(v).trim() : null;
      else if (k === 'num' || k === 'money') { v = v === '' || v == null ? (k === 'num' ? 0 : null) : Number(v); if (v != null && (!(v >= 0))) throw new Err(400, `Trường ${f} phải là số không âm.`); if (k === 'money' && v != null) v = Math.round(v); }
      else if (k === 'bool') v = Number(v) ? 1 : 0;
      else if (k === 'ref') v = v ? Number(v) : null;
      o[f] = v;
    }
    return o;
  }

  // ---------- Bộ định tuyến ----------
  let session = (() => { try { return Number(sessionStorage.getItem('kf_demo_uid')) || null; } catch { return null; } })();

  function handle(method, path, body, headers) {
    const [p, qs] = path.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    const m = (re) => p.match(re);
    let r;

    if (method === 'POST' && p === '/api/login') {
      const u = db.users.find(x => x.username === String(body.username || '').trim().toLowerCase() && x.active);
      const pw = u && (u.demo_password || DEMO_PASSWORD);
      if (!u || String(body.password || '') !== pw) { audit(u || null, 'dang_nhap_that_bai', 'user', String(body.username || '')); throw new Err(401, `Sai tên đăng nhập hoặc mật khẩu. (Bản trình diễn: mật khẩu là "${DEMO_PASSWORD}")`); }
      session = u.id; try { sessionStorage.setItem('kf_demo_uid', u.id); } catch {}
      audit(u, 'dang_nhap', 'user', u.username); return { ok: true };
    }
    if (method === 'POST' && p === '/api/logout') { session = null; try { sessionStorage.removeItem('kf_demo_uid'); } catch {} return { ok: true }; }
    if (method === 'POST' && p === '/api/demo/reset') { db = seed(); return { ok: true }; }

    const user = session && db.users.find(u => u.id === session && u.active);
    if (!user) throw new Err(401, 'Chưa đăng nhập.');
    const ctx = ctxFor(user, headers['x-role']);
    expireDelegations();

    // Tài khoản
    if (method === 'GET' && p === '/api/me') {
      const ws = ctx.workshopId ? byId('workshops', ctx.workshopId) : null;
      return { user: ctx.user, role: ctx.role, roleLabel: ctx.roleLabel, actions: [...ctx.actions], sensitive: ctx.sensitive, mustChangePassword: !!user.must_change_password,
        scope: ctx.ownOnly ? 'Dữ liệu của tôi' : ws ? `Xưởng ${ws.code} · ${ws.name}` : 'Toàn bộ phạm vi được cấp',
        roles: ctx.roles.map(r => ({ role: r.role, label: ROLE_DEFS[r.role].label, workshop_id: r.workshop_id, approval_limit: r.approval_limit, valid_to: r.valid_to })) };
    }
    if (method === 'GET' && p === '/api/workshops') { need(ctx, 'view'); return db.workshops.filter(w => w.active && (!ctx.workshopId || w.id === ctx.workshopId)).map(w => ({ id: w.id, code: w.code, name: w.name })); }

    // Cảnh báo
    if (method === 'GET' && p === '/api/alerts') {
      need(ctx, 'view');
      const base = scopedAlerts(ctx, q), rows = base.filter(a => !q.group || a.group_code === q.group).sort(cmp);
      const pageSize = Math.min(Math.max(Number(q.pageSize) || 15, 5), 100), pages = Math.max(1, Math.ceil(rows.length / pageSize)), page = Math.min(Math.max(Number(q.page) || 1, 1), pages);
      return { kpi: { total: base.length, urgent: base.filter(a => a.priority === 0).length, overdue: base.filter(a => a.due_bucket === 0).length, today: base.filter(a => a.due_bucket === 1).length, waiting_approval: base.filter(a => a.status === 'cho_phe_duyet').length },
        groups: GROUPS, groupCounts: Object.fromEntries(Object.keys(GROUPS).map(g => [g, base.filter(a => a.group_code === g).length])), total: rows.length, page, pages, pageSize, sensitive: ctx.sensitive,
        items: rows.slice((page - 1) * pageSize, page * pageSize).map(a => strip(ctx, a)) };
    }
    if (method === 'GET' && p === '/api/alerts/export.csv') {
      need(ctx, 'export');
      const rows = scopedAlerts(ctx, q).filter(a => !q.group || a.group_code === q.group).sort(cmp).map(a => strip(ctx, a));
      const cols = ['code', 'priority_label', 'group_label', 'content', 'target', 'impact', 'workshop_code', 'due_date', 'assignee_name', 'status'].concat(ctx.sensitive ? ['est_value'] : []);
      const esc = v => v == null ? '' : `"${String(v).replace(/"/g, '""')}"`;
      audit(ctx.user, ctx.sensitive ? 'xuat_du_lieu_nhay_cam' : 'xuat_bao_cao', 'alerts', rows.length + ' dòng');
      return '﻿' + cols.join(',') + '\n' + rows.map(r => cols.map(c => esc(r[c])).join(',')).join('\n');
    }

    // Chứng từ
    const docOut = (d) => ({ ...d, created_by_name: userById(d.created_by).full_name, workshop_code: wsCode(d.workshop_id) });
    const docInScope = (d) => d && inScope(ctx, d.workshop_id, d.created_by) && (!ctx.ownOnly || d.created_by === ctx.user.id);
    if (method === 'GET' && p === '/api/documents') { need(ctx, 'view'); return db.documents.filter(docInScope).sort((a, b) => b.code.localeCompare(a.code)).map(d => strip(ctx, docOut(d))); }
    if ((r = m(/^\/api\/documents\/(\d+)\/(approve|reject)$/)) && method === 'POST') {
      return idem(ctx, headers['idempotency-key'], () => {
        const d = byId('documents', r[1]); if (!docInScope(d)) throw new Err(404, 'Không tìm thấy chứng từ trong phạm vi được cấp.', 'NOT_FOUND');
        if (r[2] === 'reject') {
          const reason = String(body.reason || '').trim(); if (!reason) throw new Err(400, 'Phải nhập lý do từ chối.', 'REASON_REQUIRED');
          decide(ctx, d); d.status = 'tu_choi'; audit(ctx.user, 'tu_choi', 'document', d.code, { status: 'cho_duyet → tu_choi' }, reason); return { ok: true, status: 'tu_choi' };
        }
        const via = decide(ctx, d); d.status = 'da_duyet'; d.approved_by = ctx.user.id; d.approved_via_delegation = via ? via.id : null;
        audit(ctx.user, 'phe_duyet', 'document', d.code, { status: 'cho_duyet → da_duyet', delegation: via ? via.code : null });
        return { ok: true, status: 'da_duyet', delegation: via ? via.code : null };
      });
    }

    // Kỳ kế toán
    if (method === 'GET' && p === '/api/periods') { need(ctx, 'view'); return [...db.periods].sort((a, b) => b.period.localeCompare(a.period)); }
    if ((r = m(/^\/api\/periods\/([\d-]+)\/(lock|unlock)$/)) && method === 'POST') {
      need(ctx, 'lock'); const pr = db.periods.find(x => x.period === r[1]); if (!pr) throw new Err(404, 'Không có kỳ này.');
      if (r[2] === 'unlock') { const reason = String(body.reason || '').trim(); if (!reason) throw new Err(400, 'Mở lại kỳ phải có lý do và được lưu nhật ký.'); pr.locked = 0; audit(ctx.user, 'mo_lai_ky', 'period', pr.period, null, reason); }
      else { pr.locked = 1; audit(ctx.user, 'khoa_ky', 'period', pr.period); }
      return { ok: true };
    }

    // Ủy quyền
    if (method === 'GET' && p === '/api/delegations') {
      need(ctx, 'view');
      return db.delegations.filter(d => d.from_user === ctx.user.id || d.to_user === ctx.user.id || ctx.role === 'giam_doc').sort((a, b) => b.code.localeCompare(a.code))
        .map(d => ({ ...d, from_name: userById(d.from_user).full_name, to_name: userById(d.to_user).full_name }));
    }
    if (method === 'POST' && p === '/api/delegations') {
      const to = Number(body.to_user), limit = Math.round(Number(body.approval_limit) || 0);
      if (!to || to === ctx.user.id || !userById(to)) throw new Err(400, 'Người được ủy quyền phải là người khác (nhập đúng ID).');
      if (!body.reason || !body.starts_at || !body.ends_at || body.ends_at <= body.starts_at) throw new Err(400, 'Thiếu lý do hoặc thời gian không hợp lệ.');
      const own = ownLimit(ctx.user.id, { workshop_id: null });
      if (own < 0) throw new Err(403, 'Bạn không có quyền phê duyệt để ủy quyền.', 'NO_PERMISSION');
      if (limit > own) throw new Err(403, 'Hạn mức ủy quyền vượt quá hạn mức của người ủy quyền.', 'OVER_DELEGATOR_LIMIT');
      const code = 'UQ-' + String(db.delegations.length + 1).padStart(3, '0');
      db.delegations.push({ id: nextId(), code, from_user: ctx.user.id, to_user: to, reason: String(body.reason), starts_at: body.starts_at, ends_at: body.ends_at, doc_type: body.doc_type || 'xuat_vat_tu', workshop_id: null, approval_limit: limit, status: 'hieu_luc', created_at: nowIso() });
      audit(ctx.user, 'uy_quyen', 'delegation', code, { to_user: to, limit }, body.reason); return { ok: true, code };
    }

    // Giao việc, sản lượng
    if (method === 'GET' && p === '/api/tasks') { need(ctx, 'view'); return db.tasks.filter(t => inScope(ctx, t.workshop_id) && (!ctx.ownOnly || t.assignee_id === ctx.user.id)); }
    if ((r = m(/^\/api\/tasks\/(\d+)\/sign$/)) && method === 'POST') return idem(ctx, headers['idempotency-key'], () => {
      const t = byId('tasks', r[1]); if (!t) throw new Err(404, 'Không tìm thấy nhiệm vụ.');
      if (t.assignee_id !== ctx.user.id) throw new Err(403, 'Chỉ người nhận được ký nhận. Người giao không được xác nhận thay.', 'NOT_ASSIGNEE');
      if (t.status !== 'cho_ky_nhan') throw new Err(409, 'Nhiệm vụ đã được ký nhận.');
      t.status = 'da_ky_nhan'; audit(ctx.user, 'ky_nhan', 'task', t.code); return { ok: true };
    });
    if (method === 'GET' && p === '/api/reports') { need(ctx, 'view'); return db.reports.filter(x => inScope(ctx, x.workshop_id) && (!ctx.ownOnly || x.reported_by === ctx.user.id)); }
    if ((r = m(/^\/api\/reports\/(\d+)\/accept$/)) && method === 'POST') return idem(ctx, headers['idempotency-key'], () => {
      if (!can(ctx, 'accept')) throw new Err(403, 'Vai trò hiện tại không có quyền nghiệm thu.');
      const x = byId('reports', r[1]); if (!x || !inScope(ctx, x.workshop_id)) throw new Err(404, 'Không tìm thấy báo cáo trong phạm vi được cấp.');
      if (x.reported_by === ctx.user.id) throw new Err(403, 'Người báo cáo sản lượng không được tự nghiệm thu.', 'SOD_SELF_ACCEPT');
      if (x.status !== 'cho_nghiem_thu') throw new Err(409, 'Báo cáo đã được nghiệm thu.');
      x.status = 'da_nghiem_thu'; x.accepted_by = ctx.user.id; audit(ctx.user, 'nghiem_thu', 'production_report', x.code, { quantity: x.quantity }); return { ok: true };
    });

    // Nhật ký
    if (method === 'GET' && p === '/api/audit') {
      if (!['giam_doc', 'ke_toan', 'pho_giam_doc'].includes(ctx.role)) throw new Err(403, 'Không có quyền xem nhật ký kiểm soát.');
      return [...db.audit].reverse().slice(0, Math.min(Number(q.limit) || 100, 500));
    }

    // Danh mục
    if (method === 'GET' && p === '/api/catalog') { need(ctx, 'view'); return Object.entries(CATS).map(([key, c]) => ({ key, label: c.label, fields: Object.keys(c.fields).filter(f => ctx.sensitive || c.fields[f] !== 'money') })); }
    if ((r = m(/^\/api\/catalog\/(\w+)$/))) {
      const def = CATS[r[1]]; if (!def) throw new Err(404, 'Không có danh mục này.');
      if (method === 'GET') {
        need(ctx, 'view'); const all = q.all === '1' && can(ctx, 'manage_catalog');
        return db[r[1]].filter(x => (all || x.active) && (!def.scope || !ctx.workshopId || x[def.scope] === ctx.workshopId)).sort((a, b) => a.code.localeCompare(b.code)).map(x => strip(ctx, x));
      }
      if (method === 'POST') {
        need(ctx, 'manage_catalog'); const v = cleanCat(def, body, false); if (!ctx.sensitive) delete v.unit_price;
        if (db[r[1]].some(x => x.code === v.code)) throw new Err(409, 'Mã đã tồn tại.', 'DUPLICATE_CODE');
        const row = { id: nextId(), active: 1, ...v }; db[r[1]].push(row); audit(ctx.user, 'tao_danh_muc', r[1], v.code, v); return { ok: true, id: row.id };
      }
    }
    if ((r = m(/^\/api\/catalog\/(\w+)\/(\d+)$/)) && method === 'PATCH') {
      need(ctx, 'manage_catalog'); const def = CATS[r[1]]; const row = def && byId(r[1], r[2]); if (!row) throw new Err(404, 'Không tìm thấy bản ghi.');
      const v = cleanCat(def, body, true); if (!ctx.sensitive) delete v.unit_price; if ('active' in body) v.active = body.active ? 1 : 0;
      if (v.code && db[r[1]].some(x => x.code === v.code && x.id !== row.id)) throw new Err(409, 'Mã đã tồn tại.', 'DUPLICATE_CODE');
      Object.assign(row, v); audit(ctx.user, v.active === 0 ? 'ngung_danh_muc' : 'sua_danh_muc', r[1], row.code, v); return { ok: true };
    }

    // Người dùng & vai trò
    if (method === 'GET' && p === '/api/roles') return Object.entries(ROLE_DEFS).map(([key, d]) => ({ key, label: d.label, actions: d.actions, sensitive: d.sensitive }));
    if (method === 'GET' && p === '/api/people') return db.users.filter(u => u.active).map(u => ({ id: u.id, full_name: u.full_name })).sort((a, b) => a.full_name.localeCompare(b.full_name));
    if (method === 'GET' && p === '/api/users') {
      need(ctx, 'manage_users');
      return db.users.map(u => ({ id: u.id, username: u.username, full_name: u.full_name, active: u.active, position: u.position, must_change_password: u.must_change_password,
        department_name: (byId('departments', u.department_id) || {}).name, workshop_code: wsCode(u.workshop_id),
        roles: db.user_roles.filter(x => x.user_id === u.id).map(x => ({ ...x, label: ROLE_DEFS[x.role].label, workshop_code: wsCode(x.workshop_id) })) })).sort((a, b) => a.username.localeCompare(b.username));
    }
    const tempPw = () => Math.random().toString(36).slice(2, 10);
    if (method === 'POST' && p === '/api/users') {
      need(ctx, 'manage_users'); const username = String(body.username || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new Err(400, 'Tên đăng nhập 3–40 ký tự: chữ thường, số, dấu . _ -');
      if (!String(body.full_name || '').trim()) throw new Err(400, 'Thiếu họ tên.');
      if (db.users.some(u => u.username === username)) throw new Err(409, 'Tên đăng nhập đã tồn tại.');
      const pw = tempPw(); const u = { id: nextId(), username, full_name: String(body.full_name).trim(), position: body.position || null, department_id: Number(body.department_id) || null, workshop_id: Number(body.workshop_id) || null, active: 1, must_change_password: 1, demo_password: pw };
      db.users.push(u); audit(ctx.user, 'tao_tai_khoan', 'user', username); return { ok: true, id: u.id, temp_password: pw };
    }
    if ((r = m(/^\/api\/users\/(\d+)$/)) && method === 'PATCH') {
      need(ctx, 'manage_users'); const u = userById(r[1]); if (!u) throw new Err(404, 'Không tìm thấy tài khoản.');
      if (u.id === ctx.user.id && 'active' in body) throw new Err(403, 'Không tự khóa hoặc mở tài khoản của chính mình.');
      if ('active' in body) u.active = body.active ? 1 : 0; audit(ctx.user, u.active ? 'mo_tai_khoan' : 'khoa_tai_khoan', 'user', u.username); return { ok: true };
    }
    if ((r = m(/^\/api\/users\/(\d+)\/reset-password$/)) && method === 'POST') {
      need(ctx, 'manage_users'); const u = userById(r[1]); if (!u) throw new Err(404, 'Không tìm thấy tài khoản.');
      u.demo_password = tempPw(); u.must_change_password = 1; audit(ctx.user, 'cap_lai_mat_khau', 'user', u.username); return { ok: true, temp_password: u.demo_password };
    }
    if ((r = m(/^\/api\/users\/(\d+)\/roles$/)) && method === 'POST') {
      need(ctx, 'manage_users'); const u = userById(r[1]);
      if (Number(r[1]) === ctx.user.id) throw new Err(403, 'Không được tự cấp hoặc thay đổi quyền của chính mình.', 'SELF_ELEVATION');
      if (!u) throw new Err(404, 'Không tìm thấy tài khoản.'); if (!ROLE_DEFS[body.role]) throw new Err(400, 'Vai trò không hợp lệ.');
      const limit = Math.max(0, Math.round(Number(body.approval_limit) || 0));
      if (limit > 0 && !ROLE_DEFS[body.role].actions.includes('approve')) throw new Err(400, 'Vai trò này không có quyền phê duyệt nên không đặt hạn mức.');
      if (body.valid_from && body.valid_to && body.valid_to < body.valid_from) throw new Err(400, 'Thời hạn hiệu lực không hợp lệ.');
      const row = { id: nextId(), user_id: u.id, role: body.role, workshop_id: Number(body.workshop_id) || null, department_id: Number(body.department_id) || null, approval_limit: limit, valid_from: body.valid_from || null, valid_to: body.valid_to || null };
      db.user_roles.push(row); audit(ctx.user, 'thay_doi_quyen', 'user', u.username, { them_vai_tro: body.role, approval_limit: limit }, body.reason); return { ok: true, id: row.id };
    }
    if ((r = m(/^\/api\/users\/(\d+)\/roles\/(\d+)$/)) && method === 'DELETE') {
      need(ctx, 'manage_users');
      if (Number(r[1]) === ctx.user.id) throw new Err(403, 'Không được tự thay đổi quyền của chính mình.', 'SELF_ELEVATION');
      const i = db.user_roles.findIndex(x => x.id === Number(r[2]) && x.user_id === Number(r[1])); if (i < 0) throw new Err(404, 'Không tìm thấy vai trò.');
      const [x] = db.user_roles.splice(i, 1); audit(ctx.user, 'thay_doi_quyen', 'user', userById(r[1]).username, { thu_hoi_vai_tro: x.role }, body.reason); return { ok: true };
    }
    if (method === 'POST' && p === '/api/me/password') {
      if (String(body.old_password || '') !== (user.demo_password || DEMO_PASSWORD)) throw new Err(400, 'Mật khẩu hiện tại không đúng.');
      if (String(body.new_password || '').length < 8) throw new Err(400, 'Mật khẩu mới tối thiểu 8 ký tự.');
      user.demo_password = String(body.new_password); user.must_change_password = 0; audit(ctx.user, 'doi_mat_khau', 'user', user.username); return { ok: true };
    }

    // Vật tư & kho
    if (method === 'GET' && p === '/api/stock/balance') {
      need(ctx, 'view'); const ids = scopedWh(ctx), seen = {};
      for (const s of db.stock_moves) if (ids.includes(s.warehouse_id)) seen[s.warehouse_id + ':' + s.material_id] = [s.warehouse_id, s.material_id];
      return Object.values(seen).map(([w, mId]) => {
        const wh = byId('warehouses', w), mt = byId('materials', mId), b = balanceOf(w, mId);
        return strip(ctx, { warehouse_id: w, warehouse_code: wh.code, warehouse_name: wh.name, material_id: mId, material_code: mt.code, material_name: mt.name, unit: mt.unit, min_stock: mt.min_stock, unit_price: mt.unit_price,
          on_hand: b.onHand, reserved: b.reserved, available: b.available, below_min: mt.min_stock > 0 && b.onHand < mt.min_stock, amount: mt.unit_price == null ? null : Math.round(b.onHand * mt.unit_price) });
      }).filter(x => !q.warehouse || x.warehouse_code === q.warehouse).sort((a, b) => (a.warehouse_code + a.material_code).localeCompare(b.warehouse_code + b.material_code));
    }
    if (method === 'GET' && p === '/api/stock/moves') {
      need(ctx, 'view'); const ids = scopedWh(ctx);
      return db.stock_moves.filter(s => ids.includes(s.warehouse_id) && (!ctx.ownOnly || s.receiver_id === ctx.user.id || s.created_by === ctx.user.id) && (!q.type || s.move_type === q.type) && (!q.status || s.status === q.status))
        .sort((a, b) => b.id - a.id).map(s => { const mt = byId('materials', s.material_id); return strip(ctx, { ...s, warehouse_code: byId('warehouses', s.warehouse_id).code, material_code: mt.code, material_name: mt.name, unit: mt.unit,
          created_by_name: userById(s.created_by).full_name, receiver_name: userById(s.receiver_id).full_name, amount: s.unit_price == null ? null : Math.round(s.quantity * s.unit_price), can_sign: s.status === 'cho_ky_nhan' && s.receiver_id === ctx.user.id }); });
    }
    if (method === 'POST' && p === '/api/stock/moves') {
      need(ctx, 'create');
      return idem(ctx, headers['idempotency-key'], () => {
        if (!['nhap', 'xuat'].includes(body.move_type)) throw new Err(400, 'Loại phiếu phải là nhập hoặc xuất.');
        const qty = Number(body.quantity); if (!(qty > 0)) throw new Err(400, 'Số lượng phải lớn hơn 0.');
        const wh = byId('warehouses', body.warehouse_id); if (!wh || !scopedWh(ctx).includes(wh.id)) throw new Err(404, 'Kho không tồn tại hoặc ngoài phạm vi được cấp.');
        const mt = byId('materials', body.material_id); if (!mt || !mt.active) throw new Err(404, 'Vật tư không tồn tại hoặc đã ngừng sử dụng.');
        const rc = userById(body.receiver_id); if (!rc || !rc.active) throw new Err(400, 'Người nhận không hợp lệ.');
        if (rc.id === ctx.user.id) throw new Err(403, 'Người lập phiếu (người giao) phải khác người nhận.', 'SOD_SAME_PERSON');
        const period = curPeriod(); if (periodLocked(period)) throw new Err(423, `Kỳ ${period} đã khóa.`);
        if (body.move_type === 'xuat') { const b = balanceOf(wh.id, mt.id); if (b.available < qty) throw new Err(409, `Không đủ tồn khả dụng: còn ${b.available} ${mt.unit} (đã trừ ${b.reserved} đang chờ xuất).`, 'INSUFFICIENT_STOCK'); }
        const price = ctx.sensitive && body.unit_price ? Math.round(Number(body.unit_price)) : mt.unit_price;
        const prefix = (body.move_type === 'nhap' ? 'PN-' : 'PX-') + period.replace('-', '').slice(2) + '-';
        const code = prefix + String(db.stock_moves.filter(s => s.code.startsWith(prefix)).length + 1).padStart(4, '0');
        db.stock_moves.push({ id: nextId(), code, move_type: body.move_type, warehouse_id: wh.id, material_id: mt.id, quantity: qty, unit_price: price, period, ref: body.ref || null, note: body.note || null, created_by: ctx.user.id, receiver_id: rc.id, status: 'cho_ky_nhan', signed_at: null, created_at: nowIso() });
        audit(ctx.user, 'tao_chung_tu', 'stock_move', code, { loai: body.move_type, kho: wh.code, vat_tu: mt.code, so_luong: qty }); return { ok: true, code };
      });
    }
    if ((r = m(/^\/api\/stock\/moves\/(\d+)\/(sign|cancel)$/)) && method === 'POST') return idem(ctx, headers['idempotency-key'], () => {
      const s = byId('stock_moves', r[1]); if (!s) throw new Err(404, 'Không tìm thấy phiếu.');
      if (r[2] === 'cancel') {
        if (s.created_by !== ctx.user.id) throw new Err(403, 'Chỉ người lập phiếu được hủy phiếu chưa ký nhận.');
        if (s.status !== 'cho_ky_nhan') throw new Err(409, 'Chỉ hủy được phiếu đang chờ ký nhận.');
        const reason = String(body.reason || '').trim(); if (!reason) throw new Err(400, 'Phải nhập lý do hủy.');
        s.status = 'da_huy'; audit(ctx.user, 'huy_chung_tu', 'stock_move', s.code, null, reason); return { ok: true };
      }
      if (s.receiver_id !== ctx.user.id) throw new Err(403, 'Chỉ người nhận được ký nhận. Người giao không được xác nhận thay.', 'NOT_RECEIVER');
      if (s.status !== 'cho_ky_nhan') throw new Err(409, 'Phiếu đã được ký nhận hoặc đã hủy.');
      if (periodLocked(s.period)) throw new Err(423, `Kỳ ${s.period} đã khóa.`);
      if (s.move_type === 'xuat' && balanceOf(s.warehouse_id, s.material_id).onHand < s.quantity) throw new Err(409, 'Tồn thực tế không đủ.');
      s.status = 'da_ky_nhan'; s.signed_at = nowIso(); audit(ctx.user, 'ky_nhan', 'stock_move', s.code, { so_luong: s.quantity });
      checkMin(byId('warehouses', s.warehouse_id), byId('materials', s.material_id)); return { ok: true };
    });

    throw new Err(404, 'Không có chức năng này trong bản trình diễn.');
  }

  window.KF_DEMO = { password: DEMO_PASSWORD };
  window.DEMO_API = async function (path, opts = {}) {
    const headers = {}; for (const [k, v] of Object.entries(opts.headers || {})) headers[k.toLowerCase()] = v;
    try {
      const out = handle(opts.method || 'GET', path, opts.body || {}, headers);
      save();
      return JSON.parse(JSON.stringify(out));
    } catch (e) {
      save();
      if (e instanceof Err) { const err = new Error(e.message); err.status = e.status; err.code = e.code; throw err; }
      console.error(e); const err = new Error('Lỗi trong bản trình diễn.'); err.status = 500; throw err;
    }
  };
})();
