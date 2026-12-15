'use strict';
// Giao diện King Fishing ERP – JavaScript thuần, không cần bước build.
// Mọi quyền được kiểm tra ở máy chủ; giao diện chỉ hiển thị những gì API trả về.

const $ = (s) => document.querySelector(s);
const fmtMoney = (n) => n == null ? '' : Number(n).toLocaleString('vi-VN') + ' ₫';

// Tạo phần tử an toàn (dùng textContent, không chèn HTML thô)
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v; // chỉ dùng cho SVG tĩnh trong mã
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

const state = { me: null, role: localStorage.getItem('kf_role') || '' };

// ---------- Cấu hình cá nhân (mục 02) ----------
const DEFAULT_PREFS = { collapsed: false, kpiOpen: true, density: 1, hidden: [], order: null, filters: [], onboarding: true, onboardingSeen: false };
function prefsKey() { return 'kf_prefs_' + (state.me ? state.me.user.username : ''); }
function loadPrefs() { try { return Object.assign({}, DEFAULT_PREFS, JSON.parse(localStorage.getItem(prefsKey()) || '{}')); } catch { return { ...DEFAULT_PREFS }; } }
let prefs = { ...DEFAULT_PREFS };
// Lưu cấu hình theo tài khoản trên máy chủ (V2.3 mục 3); bản cục bộ chỉ để mở nhanh
function savePrefs() {
  try { localStorage.setItem(prefsKey(), JSON.stringify(prefs)); } catch {}
  clearTimeout(savePrefs._t);
  savePrefs._t = setTimeout(() => { api('/api/prefs/ui', { method: 'PUT', body: { value: prefs } }).catch(() => {}); }, 600);
}
async function loadServerPrefs() {
  try { const all = await api('/api/prefs'); if (all && all.ui) prefs = Object.assign({}, DEFAULT_PREFS, all.ui); state.serverPrefs = all || {}; } catch { state.serverPrefs = {}; }
}
// Bộ lọc/cột của từng màn hình, lưu theo tài khoản
function screenPrefs(key) { return (state.serverPrefs || {})[key] || {}; }
function saveScreenPrefs(key, value) {
  state.serverPrefs = state.serverPrefs || {}; state.serverPrefs[key] = value;
  clearTimeout(saveScreenPrefs['_' + key]);
  saveScreenPrefs['_' + key] = setTimeout(() => api('/api/prefs/' + key, { method: 'PUT', body: { value } }).catch(() => {}), 500);
}

function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 3200);
}

async function api(path, opts = {}) {
  const headers = { 'content-type': 'application/json' };
  if (state.role) headers['x-role'] = state.role;
  if (opts.key) headers['idempotency-key'] = opts.key;
  if (window.DEMO_API) { // bản trình diễn trên GitHub Pages: không có máy chủ
    try { return await window.DEMO_API(path, { method: opts.method || 'GET', headers, body: opts.body }); }
    catch (e) { if (e.status === 401 && path !== '/api/login') showLogin(); throw e; }
  }
  const res = await fetch(path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin' });
  if (res.status === 401 && path !== '/api/login') { showLogin(); throw new Error('Chưa đăng nhập'); }
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.text();
  if (!res.ok) { const e = new Error((data && data.error) || 'Lỗi'); e.status = res.status; e.code = data && data.code; throw e; }
  return data;
}

// ---------- Menu: 12 nhóm chức năng ----------
const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  clip: 'M8 4h8v3H8zM6 5H5v16h14V5h-1M9 12h6M9 16h4', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6', bar: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2',
  calc: 'M5 3h14v18H5zM8 7h8M8 12h2M14 12h2M8 16h2M14 16h2', tag: 'M3 12V4h8l10 10-8 8zM7 8h.01',
  file: 'M6 3h9l4 4v14H6zM9 12h6M9 16h6', lock: 'M12 2a5 5 0 0 0-5 5v3H5v11h14V10h-2V7a5 5 0 0 0-5-5zM9 10V7a3 3 0 0 1 6 0v3',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', ok: 'M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', sign: 'M4 20h16M6 16l9-9 3 3-9 9H6z'
};
const svg = (d, s = 18) => h('span', { html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>` }).firstChild;

// 12 nhóm theo đề xuất V2.2 (tên các nhóm ngoài 02 chờ chủ doanh nghiệp xác nhận)
const MENU = [
  // Mọi nhóm và mục con có hai dòng: tên + mô tả ngắn (mô tả nhóm 02 theo đặc tả; các nhóm khác chờ chủ doanh nghiệp duyệt câu chữ)
  { label: '01. Tổng quan', desc: 'Tình hình chung và việc cần xử lý', icon: I.home, subs: [
    ['Bảng điều hành', 'dieu-hanh', 'Xem nhanh sản xuất và việc chờ xử lý'],
    ['Cảnh báo & nhắc việc', 'canh-bao', 'Theo dõi và xử lý các cảnh báo'],
    ['Hồ sơ điện tử 5 tập', 'ho-so', 'Kho · quản lý nhóm · nhân viên · QC · kế toán; hồ sơ theo lệnh'],
    ['Phê duyệt chờ xử lý', 'phe-duyet', 'Lệnh, kế hoạch, chứng từ chờ duyệt'],
    ['Lịch công việc', 'lich', 'Việc và hạn xử lý theo ngày'],
    ['Hướng dẫn sử dụng', 'huong-dan', 'Hướng dẫn thiết lập và làm việc từng bước'],
    ['Thư viện biểu mẫu', 'thu-vien', '12 biểu mẫu V02, hướng dẫn V04, sơ đồ giao nhận, bìa hồ sơ, thuật ngữ']] },
  // Nhóm 02 theo V2.3, mô tả cập nhật V2.4: 10 mục con, mỗi mục hai dòng (tên + mô tả đúng bảng mục 2 của đặc tả). Không có menu "Thành phẩm" riêng.
  { label: '02. Kế hoạch & Sản xuất', desc: 'Lập kế hoạch và điều hành sản xuất', icon: I.cal, numbered: true, subs: [
    ['Kế hoạch sản xuất', 'ke-hoach', 'Sản xuất mặt hàng gì, bao nhiêu, khi nào'],
    ['Lệnh sản xuất', 'lenh-sx', 'Lập và quản lý từng lệnh sản xuất'],
    ['Lịch sản xuất', 'lich-sx', 'Sắp xếp lịch theo từng nhóm sản xuất'],
    ['Yêu cầu cấp vật tư', 'cap-vat-tu', 'Đề nghị kho cấp nguyên vật liệu'],
    ['Phân công sản xuất', 'phan-cong', 'Giao việc theo nhân viên và công đoạn'],
    ['Báo cáo sản lượng', 'bao-cao-sl', 'Ghi nhận số lượng sản xuất thực tế'],
    ['Báo cáo sản lượng ngày (BM-04)', 'bao-cao-ngay', 'Tự tổng hợp từ chứng từ; quản lý nhóm xác nhận cuối ngày'],
    ['Kiểm tra công việc hằng ngày (BM-07)', 'kiem-tra-ngay', 'Việc đầu ca / trong ca / cuối ca của quản lý nhóm'],
    ['Báo cáo tổng hợp tháng (BM-06)', 'bao-cao-thang', 'Đầu kỳ / phát sinh / cuối kỳ; chốt lưu phiên bản'],
    ['Quản lý bán thành phẩm', 'ban-thanh-pham', 'Theo dõi hàng chưa hoàn thiện'],
    ['Yêu cầu nhập thành phẩm', 'nhap-tp', 'Bàn giao sản phẩm đạt chất lượng về kho'],
    ['Tiến độ sản xuất', 'tien-do', 'Theo dõi tiến độ từng nhóm, từng lệnh'],
    ['Thống kê sản xuất', 'thong-ke', 'Tổng hợp kết quả ngày, tuần, tháng']] },
  // V2.8: nhóm 03 tách riêng từng danh mục (liên kết nhưng không trộn trên giao diện nhập liệu)
  { label: '03. Danh mục sản xuất', desc: 'Vật tư, bán thành phẩm, thành phẩm, định mức', icon: I.clip, subs: [
    ['Danh mục nguyên vật liệu', 'dm-nvl', 'Vật tư chính, phụ, bao bì; chuyển đổi hàng hóa'],
    ['Danh mục bán thành phẩm', 'dm-btp', 'Hàng làm dở có mã riêng'],
    ['Danh mục thành phẩm', 'dm-tp', 'Thành phẩm sản xuất và hàng kinh doanh'],
    ['Định mức sản phẩm (BOM)', 'san-pham', 'Phiên bản định mức, hiệu lực, người duyệt'],
    ['Quy cách đóng gói', 'dm-quy-cach', 'Hộp 10, 20 bộ và quy cách khác'],
    ['Quy chuẩn sản phẩm', 'dm-quy-chuan', 'Tiêu chí kỹ thuật và kiểm tra'],
    ['Phát triển sản phẩm mới', 'dm-spm', 'Từ ý tưởng, làm mẫu đến sản xuất']] },
  // V2.12 đợt 2: 04 và 05 có mục con (không tạo menu riêng cho từng biểu mẫu)
  { label: '04. Kho & Vật tư sản xuất', desc: 'Nhập, xuất, tồn vật tư; lô vật tư theo trạng thái chất lượng', icon: I.box, subs: [
    ['Tồn kho & phiếu kho', 'kho', 'Phiếu nhập / xuất, ký nhận, tồn vật tư và thành phẩm'],
    ['Lô vật tư theo trạng thái', 'kho-lo', 'Chờ kiểm tra, đạt, cách ly, chờ trả nhà cung cấp'],
    ['Giao nhận vật tư (BM-01A, BM-02)', 'kho-giao-nhan', 'Kho → quản lý nhóm → nhân viên'],
    ['Vật tư theo người giữ', 'kho-nguoi-giu', 'Ai đang giữ, bao nhiêu, đã dùng, còn lại; đối chiếu cuối ngày']] },
  { label: '05. Chất lượng & Hao hụt', desc: 'Kiểm tra vật tư, thành phẩm, xử lý hàng lỗi, hao hụt, tiêu chuẩn', icon: I.shield, subs: [
    ['Kiểm tra vật tư đầu vào (BM-01)', 'qc-dau-vao', 'Phiếu kiểm tra theo lô, phê duyệt, in phiếu'],
    ['Kiểm tra thành phẩm (BM-03)', 'qc-thanh-pham', 'Chờ kiểm, đạt, chờ sửa, kiểm lại, đóng gói, đủ điều kiện nhập kho; tỷ lệ lỗi'],
    ['Xử lý hàng lỗi (BM-11)', 'qc-hang-loi', 'Cách ly, phương án xử lý, sửa, thu hồi vật tư, phân bổ công sửa'],
    ['Hao hụt & chi phí chất lượng', 'qc-hao-hut', 'Đối chiếu hao hụt BM-05, tỷ lệ lỗi, chi phí lỗi'],
    ['Tiêu chuẩn chất lượng', 'qc-tieu-chuan', 'Đầu vào · thành phẩm · đóng gói; phiên bản, giám đốc ban hành'],
    ['Thông số kiểm soát', 'qc-thong-so', 'Ngưỡng lỗi, số ngày cảnh báo — giám đốc duyệt']] },
  { label: '06. Kỹ thuật & Máy móc', desc: 'Quy trình, SOP và bảo trì máy móc', icon: I.gear, route: 'may-moc' },
  // V2.9: hướng dẫn sử dụng, thông báo thay đổi, tài liệu đào tạo
  { label: '07. Nhân sự & Đào tạo', desc: 'Nhân viên, hướng dẫn, đào tạo', icon: I.users, subs: [
    ['Nhân viên & giao việc', 'giao-viec', 'Nhận và ký nhận nhiệm vụ'],
    ['Hướng dẫn theo vị trí', 'huong-dan-vi-tri', 'Việc hằng ngày, checklist của từng vị trí'],
    ['Thông báo thay đổi', 'thong-bao-thay-doi', 'Xác nhận đã đọc, kiểm tra hiểu quy trình'],
    ['Tài liệu đào tạo', 'dao-tao', 'In tài liệu theo vị trí']] },
  { label: '08. Sản lượng & Tiền công', desc: 'Sản lượng nghiệm thu và tiền công', icon: I.bar, route: 'san-luong' },
  { label: '09. Đối tác & Gia công', desc: 'Quản lý thương hiệu, đối tác và hợp đồng', icon: I.tag, subs: [
    ['Nhà cung cấp', 'dt-ncc', 'Danh mục và công nợ phải trả'],
    ['Khách hàng', 'dt-kh', 'Danh mục và công nợ phải thu'],
    ['Danh mục thương hiệu', 'dt-thuong-hieu', 'Quản lý thương hiệu công ty và đối tác'],
    ['Đề nghị mua hàng', 'dt-de-nghi-mua', 'Bộ phận đề nghị, người có thẩm quyền duyệt'],
    ['Đơn mua hàng', 'dt-don-mua', 'Đặt hàng, hàng về, nhập kho'],
    ['Giao hàng', 'dt-giao-hang', 'Xuất bán, nghiệm thu với khách'],
    ['Công nợ đối tác', 'dt-cong-no', 'Phải thu, phải trả theo chứng từ'],
    ['Hợp đồng & mẫu OEM', 'oem', 'Hợp đồng gia công, duyệt mẫu, báo giá']] },
  { label: '10. Giá thành & Giá bán', desc: 'Tính giá thành và xây dựng giá bán', icon: I.calc, route: 'gia-thanh' },
  { label: '11. Kế toán & Báo cáo', desc: 'Đối chiếu, chi phí, công nợ, MISA', icon: I.file, subs: [
    ['Đối chiếu lệnh sản xuất', 'kt-lenh', 'Hồ sơ đầy đủ của từng lệnh'],
    ['Đối chiếu nhập xuất tồn', 'kt-nxt', 'Vật tư và thành phẩm theo kỳ'],
    ['Tập hợp chi phí sản xuất', 'kt-chi-phi', 'Định mức, thực tế, chênh lệch'],
    ['Chi phí sản xuất dở dang', 'kt-do-dang', 'Dở dang và thành phẩm hoàn thành'],
    ['Phân bổ chi phí', 'kt-phan-bo', 'Điện nước, khấu hao, chi phí chung'],
    ['Công nợ phải thu', 'kt-phai-thu', 'Theo khách hàng và chứng từ'],
    ['Công nợ phải trả', 'kt-phai-tra', 'Theo nhà cung cấp và chứng từ'],
    ['Đối chiếu MISA', 'kt-doi-chieu-misa', 'Khớp hoặc chênh lệch từng chứng từ'],
    ['Xuất dữ liệu kế toán', 'kt-xuat-misa', 'Excel theo mẫu MISA, ánh xạ mã'],
    ['Khóa kỳ dữ liệu', 'ky-ke-toan', 'Kiểm tra và khóa kỳ'],
    ['Chi trả tiền công', 'chi-tra-cong', 'Phiếu chi cho tiền công đã nghiệm thu; còn phải trả']] },
  { label: '12. Hệ thống & Cài đặt', desc: 'Danh mục, tài khoản, phân quyền', icon: I.lock, subs: [
    ['Danh mục nền', 'danh-muc', 'Nhóm, kho, vật tư, khách hàng'],
    ['Tài khoản & phân quyền', 'tai-khoan', 'Người dùng, vai trò và phạm vi'],
    ['Ủy quyền phê duyệt', 'uy-quyen', 'Giao quyền duyệt có thời hạn'],
    ['Nhật ký kiểm soát', 'nhat-ky', 'Lịch sử thao tác, không sửa được'],
    ['Nhập chứng từ giấy', 'nhap-chung-tu', 'Nhập lại phiếu giấy trực tiếp / bằng Excel, chống trùng'],
    ['Chuyển đổi dữ liệu tại ngày chốt', 'chuyen-doi', 'Số dư ngày chốt — phương án A / B, đối chiếu trước / sau']] }
];
const TITLES = { 'kho': 'Tồn kho & phiếu kho', 'danh-muc': 'Danh mục nền', 'tai-khoan': 'Tài khoản & phân quyền', 'doi-mat-khau': 'Đổi mật khẩu', 'canh-bao': 'Cảnh báo & nhắc việc', 'phe-duyet': 'Phê duyệt chờ xử lý', 'uy-quyen': 'Ủy quyền phê duyệt', 'nhat-ky': 'Nhật ký kiểm soát',
  'ban-thanh-pham': 'Quản lý bán thành phẩm', 'san-luong': 'Sản lượng & Tiền công', 'ky-ke-toan': 'Khóa kỳ dữ liệu', 'giao-viec': 'Nhân viên & giao việc', 'san-pham': 'Định mức sản phẩm (BOM)', 'gia-thanh': 'Giá thành theo lệnh sản xuất', 'bao-loi': 'Báo lỗi QC' };

// Thanh thao tác dưới cùng trên điện thoại, theo vai trò (V2.1 mục 10, V2.2 mục 7)
const BOTTOM = {
  nhan_vien: [['Ký nhận VT', 'kho', I.sign], ['Báo cáo SL', 'bao-cao-sl', I.bar], ['Báo lỗi QC', 'bao-loi', I.shield], ['Bàn giao BTP', 'ban-thanh-pham', I.box], ['Việc của tôi', 'phan-cong', I.users]],
  quan_ly_xuong: [['Phân công', 'phan-cong', I.users], ['Cấp vật tư', 'cap-vat-tu', I.box], ['Nghiệm thu', 'bao-cao-sl', I.ok], ['Lệnh SX', 'lenh-sx', I.clip]],
  qc: [['Nghiệm thu', 'bao-cao-sl', I.ok], ['Bán TP', 'ban-thanh-pham', I.box], ['Lệnh SX', 'lenh-sx', I.clip], ['Tiến độ', 'tien-do', I.bar], ['Cảnh báo', 'canh-bao', I.bell]],
  giam_doc: [['Cảnh báo', 'canh-bao', I.bell], ['Phê duyệt', 'phe-duyet', I.ok], ['Báo cáo', 'thong-ke', I.file], ['Lệnh SX', 'lenh-sx', I.clip]],
  kho: [['Cấp vật tư', 'cap-vat-tu', I.box], ['Nhập TP', 'nhap-tp', I.sign], ['Tồn kho', 'kho', I.bar], ['Cảnh báo', 'canh-bao', I.bell]],
  quan_tri: [['Tài khoản', 'tai-khoan', I.users], ['Danh mục', 'danh-muc', I.file], ['Cảnh báo', 'canh-bao', I.bell], ['Ủy quyền', 'uy-quyen', I.lock]],
  ke_toan: [['Đối chiếu lệnh', 'kt-lenh', I.clip], ['Chi phí', 'kt-chi-phi', I.calc], ['Công nợ', 'kt-phai-thu', I.file], ['Xuất MISA', 'kt-xuat-misa', I.sign], ['Khóa kỳ', 'ky-ke-toan', I.lock]],
  mua_hang: [['Đề nghị mua', 'dt-de-nghi-mua', I.file], ['Đơn mua', 'dt-don-mua', I.box], ['Nhà cung cấp', 'dt-ncc', I.users], ['Công nợ', 'dt-cong-no', I.calc]],
  kinh_doanh: [['Giao hàng', 'dt-giao-hang', I.box], ['Khách hàng', 'dt-kh', I.users], ['Công nợ', 'dt-cong-no', I.calc], ['Tồn TP', 'kho', I.bar]],
  _: [['Cảnh báo', 'canh-bao', I.bell], ['Phê duyệt', 'phe-duyet', I.ok], ['Lệnh SX', 'lenh-sx', I.clip], ['Tiến độ', 'tien-do', I.bar]]
};

function route() { return (location.hash.replace(/^#\/?/, '') || 'canh-bao').split('?')[0]; }

// Menu hai dòng: tên + mô tả chữ nhỏ (khi có mô tả đã chốt). Nhóm có thể thu gọn/mở; trạng thái lưu theo tài khoản.
function renderMenu() {
  const cur = route(), ul = $('#menu'); ul.replaceChildren();
  prefs.openGroups = prefs.openGroups || {};
  for (const m of MENU) {
    const active = m.route === cur || (m.subs || []).some(s => s[1] === cur);
    const open = m.subs && (prefs.openGroups[m.label] ?? active);
    const href = '#/' + (m.route || m.subs[0][1]);
    const caption = h('span', { class: 'mtxt' }, h('span', { class: 'mname' }, m.label), m.desc ? h('small', { class: 'mdesc' }, m.desc) : null);
    const toggle = m.subs ? h('button', { class: 'mfold', type: 'button', 'aria-label': open ? 'Thu gọn nhóm' : 'Mở nhóm', 'aria-expanded': open ? 'true' : 'false',
      onclick: (e) => { e.preventDefault(); e.stopPropagation(); prefs.openGroups[m.label] = !open; savePrefs(); renderMenu(); } }, open ? '▾' : '▸') : null;
    ul.append(h('li', {}, h('a', { href, class: (active ? 'on ' : '') + (m.desc ? 'two' : ''), title: m.label + (m.desc ? ' – ' + m.desc : '') }, svg(m.icon), caption, toggle),
      open ? h('ul', { class: 'sub' }, m.subs.map(([l, r, d], i) => h('li', {}, h('a', { href: '#/' + r, class: (r === cur ? 'on ' : '') + (d ? 'two' : ''), title: d ? l + ' – ' + d : l },
        h('span', { class: 'mtxt' }, h('span', { class: 'mname' }, (m.numbered ? String(i + 1).padStart(2, '0') + '. ' : '') + l), d ? h('small', { class: 'mdesc' }, d) : null))))) : null));
  }
  const bb = $('#bottomBar'); bb.replaceChildren();
  for (const [l, r, d] of (BOTTOM[state.me.role] || BOTTOM._)) bb.append(h('a', { href: '#/' + r, class: r === cur ? 'on' : '' }, svg(d, 20), l));
  $('#shell').classList.toggle('collapsed', !!prefs.collapsed);
  $('#toggleSide').textContent = prefs.collapsed ? '»' : '« Thu gọn menu';
}

function renderHeader() {
  const me = state.me;
  $('#meName').textContent = me.user.full_name;
  $('#meScope').textContent = me.roleLabel + ' · ' + me.scope;
  $('#avatar').textContent = me.user.full_name.split(' ').slice(-2).map(w => w[0]).join('').toUpperCase();
  const sel = $('#roleSelect'); sel.replaceChildren(...me.roles.map(r => h('option', { value: r.role }, r.label)));
  sel.value = me.role;
}

// ---------- Trang: Cảnh báo ----------
const ALERT_COLS = [
  ['code', 'Mã'], ['priority_label', 'Ưu tiên'], ['group_label', 'Nhóm'], ['content', 'Nội dung'], ['target', 'Đối tượng'], ['impact', 'Mức ảnh hưởng'],
  ['workshop_code', 'Xưởng'], ['due', 'Hạn xử lý'], ['assignee_name', 'Phụ trách'], ['est_value', 'Giá trị ước tính', true], ['status', 'Trạng thái']
];
const STATUS = { moi: 'Mới', dang_xu_ly: 'Đang xử lý', cho_phe_duyet: 'Chờ phê duyệt', da_dong: 'Đã đóng', nhap: 'Nháp', cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', tu_choi: 'Từ chối',
  hieu_luc: 'Hiệu lực', het_hieu_luc: 'Hết hiệu lực', cho_ky_nhan: 'Chờ ký nhận', da_ky_nhan: 'Đã ký nhận', cho_nghiem_thu: 'Chờ nghiệm thu', da_nghiem_thu: 'Đã nghiệm thu' };
const af = { q: '', priority: '', due: '', workshop: '', group: '', page: 1 };

function dueCell(a) {
  if (a.due_in_days == null) return h('span', { class: 'muted' }, 'Không có hạn');
  if (a.due_in_days < 0) return h('span', { class: 'overdue' }, `Quá hạn ${-a.due_in_days} ngày`);
  if (a.due_in_days === 0) return h('span', { class: 'today' }, 'Hôm nay');
  return `${a.due_date.split('-').reverse().slice(0, 2).join('/')} · còn ${a.due_in_days} ngày`;
}

async function pageAlerts(root) {
  const pageSize = [20, 15, 10][prefs.density];
  document.documentElement.style.setProperty('--rowpad', ['5px', '9px', '13px'][prefs.density]);
  const qs = new URLSearchParams({ ...af, pageSize });
  const [data, workshops] = await Promise.all([api('/api/alerts?' + qs), api('/api/workshops')]);
  // Chỉ những cột máy chủ cho phép mới có trong danh sách chọn cột
  const allowed = ALERT_COLS.filter(c => !c[2] || data.sensitive);
  const order = (prefs.order || ALERT_COLS.map(c => c[0])).map(k => allowed.find(c => c[0] === k)).filter(Boolean);
  for (const c of allowed) if (!order.includes(c)) order.push(c);
  const cols = order.filter(c => !prefs.hidden.includes(c[0]));
  const rerender = () => render();
  const setF = (k) => (e) => { af[k] = e.target.value; af.page = 1; rerender(); };

  const k = data.kpi;
  const kpiCard = h('section', { class: 'card', 'aria-label': 'Chỉ số' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Chỉ số theo phạm vi: ' + state.me.scope),
      h('button', { class: 'btn link', type: 'button', onclick: () => { prefs.kpiOpen = !prefs.kpiOpen; savePrefs(); rerender(); } }, prefs.kpiOpen ? 'Thu gọn KPI' : 'Mở rộng KPI')),
    prefs.kpiOpen ? h('div', { class: 'kpis' }, [['Tổng cảnh báo', k.total, '#0B2545'], ['Khẩn cấp', k.urgent, '#B42318'], ['Quá hạn', k.overdue, '#B42318'], ['Đến hạn hôm nay', k.today, '#A4400A'], ['Chờ phê duyệt', k.waiting_approval, '#1F5FBF']]
      .map(([l, v, c]) => h('div', { class: 'kpi' }, h('span', { class: 'muted small' }, l), h('b', { style: 'color:' + c }, v)))) : null);

  const tabs = h('div', { class: 'tabs', role: 'tablist' }, [['', 'Tất cả', k.total], ...Object.entries(data.groups).map(([g, l]) => [g, l, data.groupCounts[g]])]
    .map(([g, l, n]) => h('button', { type: 'button', role: 'tab', class: 'tab' + (af.group === g ? ' on' : ''), onclick: () => { af.group = g; af.page = 1; rerender(); } }, l, h('span', { class: 'n' }, n))));

  const sel = (key, opts) => { const s = h('select', { onchange: setF(key) }, opts.map(([v, l]) => h('option', { value: v }, l))); s.value = af[key]; return s; };
  const search = h('input', { type: 'search', placeholder: 'Mã, nội dung, đối tượng…', value: af.q });
  search.addEventListener('change', setF('q'));
  const filters = h('section', { class: 'card filters', 'aria-label': 'Bộ lọc' },
    h('label', { class: 'grow' }, 'Tìm kiếm', search),
    h('label', {}, 'Mức ưu tiên', sel('priority', [['', 'Tất cả'], ['0', 'Khẩn cấp'], ['1', 'Cao'], ['2', 'Trung bình'], ['3', 'Thấp']])),
    h('label', {}, 'Hạn xử lý', sel('due', [['', 'Tất cả'], ['0', 'Quá hạn'], ['1', 'Hôm nay'], ['2', 'Còn hạn'], ['3', 'Không có hạn']])),
    h('label', {}, 'Xưởng', sel('workshop', [['', 'Trong phạm vi']].concat(workshops.map(w => [w.code, `${w.code} · ${w.name}`])))),
    h('button', { class: 'btn', type: 'button', onclick: () => { const name = prompt('Tên bộ lọc:', 'Bộ lọc ' + (prefs.filters.length + 1)); if (!name) return; prefs.filters.push({ name, f: { ...af, page: 1 } }); savePrefs(); rerender(); } }, 'Lưu bộ lọc'),
    h('button', { class: 'btn', type: 'button', onclick: () => { Object.assign(af, { q: '', priority: '', due: '', workshop: '', group: '', page: 1 }); rerender(); } }, 'Xóa lọc'),
    h('div', { class: 'saved' }, 'Bộ lọc đã lưu:', prefs.filters.length ? prefs.filters.map(s => h('button', { class: 'chip', type: 'button', onclick: () => { Object.assign(af, s.f); rerender(); } }, s.name)) : h('span', {}, 'chưa có')));

  let panelOpen = false;
  const panel = h('div', { class: 'colpanel', hidden: true }, h('p', { class: 'muted small', style: 'margin:0 4px 6px' }, 'Chỉ hiện các cột được phép xem'),
    order.map(([key, label], i) => h('div', {},
      h('input', { type: 'checkbox', id: 'c-' + key, checked: !prefs.hidden.includes(key), onchange: () => { prefs.hidden = prefs.hidden.includes(key) ? prefs.hidden.filter(x => x !== key) : prefs.hidden.concat(key); savePrefs(); rerender(); } }),
      h('label', { for: 'c-' + key }, label),
      h('button', { class: 'btn', type: 'button', 'aria-label': 'Đưa cột lên', style: 'height:28px;padding:0 8px', onclick: () => { if (!i) return; const o = order.map(c => c[0]); [o[i - 1], o[i]] = [o[i], o[i - 1]]; prefs.order = o; savePrefs(); rerender(); } }, '↑'))));

  const cell = (a, key) => {
    if (key === 'priority_label') return h('td', {}, h('span', { class: 'pill p' + a.priority }, a.priority_label));
    if (key === 'due') return h('td', {}, dueCell(a));
    if (key === 'code') return h('td', {}, h('strong', { style: 'color:#1F5FBF' }, a.code));
    if (key === 'est_value') return h('td', { class: 'num' }, fmtMoney(a.est_value));
    if (key === 'status') return h('td', { class: 'muted' }, STATUS[a.status] || a.status);
    return h('td', { class: key === 'content' ? 'wrap' : '' }, a[key] ?? '');
  };
  const table = h('table', { class: 'cards' },
    h('thead', {}, h('tr', {}, cols.map(c => h('th', { scope: 'col' }, c[1])))),
    h('tbody', {}, data.items.map(a => h('tr', {}, cols.map(c => { const td = cell(a, c[0]); td.setAttribute('data-label', c[1]); return td; })))));

  const pager = h('div', { class: 'pager' },
    h('span', {}, data.total ? `Hiển thị ${(data.page - 1) * data.pageSize + 1}–${Math.min(data.total, data.page * data.pageSize)} / ${data.total} · ${data.pageSize} dòng/trang` : '0 kết quả'),
    h('div', { style: 'display:flex;gap:4px;flex-wrap:wrap' },
      h('button', { class: 'btn', type: 'button', 'aria-label': 'Trang trước', onclick: () => { af.page = Math.max(1, data.page - 1); rerender(); } }, '‹'),
      Array.from({ length: data.pages }, (_, i) => h('button', { class: 'btn' + (i + 1 === data.page ? ' on' : ''), type: 'button', onclick: () => { af.page = i + 1; rerender(); } }, i + 1)),
      h('button', { class: 'btn', type: 'button', 'aria-label': 'Trang sau', onclick: () => { af.page = Math.min(data.pages, data.page + 1); rerender(); } }, '›')));

  const canExport = state.me.actions.includes('export');
  const listCard = h('section', { class: 'card', style: 'position:relative', 'aria-label': 'Danh sách cảnh báo' },
    h('div', { class: 'card-head' },
      h('span', { class: 'muted small', style: 'flex:1 1 260px' }, 'Sắp xếp: Khẩn cấp → Thấp · Quá hạn nhiều nhất → Hôm nay → Hạn gần → Hạn xa → Không có hạn · Mã'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Mật độ bảng' }, ['Gọn', 'Vừa', 'Rộng'].map((l, i) => h('button', { type: 'button', class: prefs.density === i ? 'on' : '', onclick: () => { prefs.density = i; af.page = 1; savePrefs(); rerender(); } }, l))),
      h('button', { class: 'btn', type: 'button', onclick: () => { panelOpen = !panelOpen; panel.hidden = !panelOpen; } }, 'Cột hiển thị'),
      canExport ? h('button', { class: 'btn', type: 'button', onclick: async () => {
        try {
          const csv = await api('/api/alerts/export.csv?' + new URLSearchParams(af));
          const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: 'canh-bao.csv' });
          document.body.append(a); a.click(); a.remove();
        } catch (err) { toast(err.message, true); }
      } }, 'Xuất Excel (CSV)') : null,
      h('button', { class: 'btn', type: 'button', onclick: () => { savePrefs(); toast('Đã lưu cấu hình cá nhân'); } }, 'Lưu cấu hình'),
      h('button', { class: 'btn link', type: 'button', onclick: () => { const f = prefs.filters; prefs = { ...DEFAULT_PREFS, filters: f }; savePrefs(); renderMenu(); rerender(); toast('Đã khôi phục mặc định'); } }, 'Khôi phục mặc định')),
    panel, h('div', { class: 'scroll' }, table), data.items.length ? null : h('p', { class: 'empty' }, 'Không có cảnh báo trong phạm vi và bộ lọc hiện tại.'), pager);

  root.replaceChildren(kpiCard, tabs, filters, listCard,
    h('p', { class: 'muted small', style: 'margin:0' }, data.sensitive ? 'KPI, số đếm theo nhóm, kết quả lọc và phân trang tính trên cùng một phạm vi dữ liệu.' : 'Vai trò này không được xem giá trị tài chính: máy chủ không trả về trường “Giá trị ước tính”.'));
}

// ---------- Trang: Phê duyệt chứng từ ----------
const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

async function pageDocs(root) {
  const docs = await api('/api/documents');
  const showValue = docs.some(d => 'value' in d);
  const act = (d, kind) => async (e) => {
    const btn = e.currentTarget; if (btn.disabled) return;
    let body = {};
    if (kind === 'reject') { const reason = prompt('Lý do từ chối (bắt buộc):'); if (!reason) return; body = { reason }; }
    if (!confirm(`${kind === 'approve' ? 'Phê duyệt' : 'Từ chối'} chứng từ ${d.code}?\n${d.title}${showValue ? '\nGiá trị: ' + fmtMoney(d.value) : ''}`)) return;
    btn.disabled = true; btn.textContent = 'Đang ghi nhận…';
    try {
      const r = await api(`/api/documents/${d.id}/${kind}`, { method: 'POST', key: d._key || (d._key = newKey()), body });
      toast(kind === 'approve' ? `Đã phê duyệt ${d.code}${r.delegation ? ' theo ủy quyền ' + r.delegation : ''}` : `Đã từ chối ${d.code}`);
      render();
    } catch (err) { toast(err.message, true); btn.disabled = false; btn.textContent = kind === 'approve' ? 'Phê duyệt' : 'Từ chối'; }
  };
  const head = ['Mã', 'Nội dung', 'Xưởng', 'Kỳ', 'Người tạo'].concat(showValue ? ['Giá trị', 'Giá vốn'] : []).concat(['Trạng thái', 'Thao tác']);
  root.replaceChildren(h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Chứng từ trong phạm vi'), h('span', { class: 'muted small' }, 'Người phê duyệt phải khác người tạo và người kiểm tra · kiểm tra hạn mức, ủy quyền, khóa kỳ tại máy chủ')),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' },
      h('thead', {}, h('tr', {}, head.map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, docs.map(d => h('tr', {},
        h('td', { 'data-label': 'Mã' }, h('strong', {}, d.code)), h('td', { class: 'wrap', 'data-label': 'Nội dung' }, d.title), h('td', { 'data-label': 'Xưởng' }, d.workshop_code), h('td', { 'data-label': 'Kỳ' }, d.period),
        h('td', { 'data-label': 'Người tạo' }, d.created_by_name),
        showValue ? h('td', { class: 'num', 'data-label': 'Giá trị' }, fmtMoney(d.value)) : null, showValue ? h('td', { class: 'num', 'data-label': 'Giá vốn' }, fmtMoney(d.cost_price)) : null,
        h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'pill ' + (d.status === 'da_duyet' ? 'ok' : d.status === 'tu_choi' ? 'p0' : d.status === 'cho_duyet' ? 'p1' : 'off') }, STATUS[d.status])),
        h('td', { 'data-label': 'Thao tác' }, d.status === 'cho_duyet' ? h('div', { style: 'display:flex;gap:6px' },
          h('button', { class: 'btn danger', type: 'button', onclick: act(d, 'reject') }, 'Từ chối'), h('button', { class: 'btn primary', type: 'button', onclick: act(d, 'approve') }, 'Phê duyệt')) : '—'))))))));
}

// ---------- Trang: Ủy quyền ----------
// V2.12.4: thêm phạm vi thẩm quyền chất lượng (ban hành tiêu chuẩn, ngoại lệ, tiêu hủy, thu hồi vắng mặt) — hạn mức tính theo số lượng
const DELEG_SCOPES = { xuat_vat_tu: 'Phê duyệt xuất vật tư', ban_hanh_tieu_chuan: 'Ban hành tiêu chuẩn chất lượng', ngoai_le_chat_luong: 'Ngoại lệ chất lượng / hủy, điều chỉnh phiếu kiểm',
  tieu_huy: 'Tiêu hủy, loại bỏ hàng và vật tư không đạt', thu_hoi_vang_mat: 'Duyệt biên bản thu hồi vật tư vắng mặt' };
const isQualityScope = (t) => t && t !== 'xuat_vat_tu';
async function pageDelegations(root) {
  const [rows, people] = await Promise.all([api('/api/delegations'), api('/api/people')]);
  const lim = h('input', { name: 'approval_limit', type: 'number', min: 0, required: true, value: 0 });
  const limLabel = h('span', {}, 'Hạn mức (₫)');
  const scope = h('select', { name: 'doc_type' }, Object.entries(DELEG_SCOPES).map(([v, t]) => h('option', { value: v }, t)));
  scope.addEventListener('change', () => { limLabel.textContent = isQualityScope(scope.value) ? 'Hạn mức số lượng mỗi lần (0 = không giới hạn)' : 'Hạn mức (₫)'; });
  const f = h('form', { class: 'form-grid' },
    h('label', {}, 'Người được ủy quyền', h('select', { name: 'to_user', required: true }, h('option', { value: '' }, '— chọn —'), people.filter(p => p.id !== state.me.user.id).map(p => h('option', { value: p.id }, p.full_name)))),
    h('label', {}, 'Phạm vi nghiệp vụ', scope),
    h('label', {}, limLabel, lim),
    h('label', {}, 'Bắt đầu', h('input', { name: 'starts_at', type: 'datetime-local', required: true })),
    h('label', {}, 'Kết thúc', h('input', { name: 'ends_at', type: 'datetime-local', required: true })),
    h('label', {}, 'Lý do', h('input', { name: 'reason', required: true })),
    h('div', { style: 'display:flex;align-items:flex-end' }, h('button', { class: 'btn primary', type: 'submit' }, 'Tạo ủy quyền')));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(f));
    v.starts_at = new Date(v.starts_at).toISOString(); v.ends_at = new Date(v.ends_at).toISOString();
    try { const r = await api('/api/delegations', { method: 'POST', body: v }); toast('Đã tạo ' + r.code); render(); } catch (err) { toast(err.message, true); }
  });
  const d = (s) => new Date(s).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  root.replaceChildren(
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Tạo ủy quyền'), h('span', { class: 'muted small' }, 'Không vượt quyền của bạn · không dùng để tự duyệt · tự hết hiệu lực khi hết hạn · thẩm quyền chất lượng chỉ giám đốc ủy quyền')), f),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Danh sách ủy quyền')),
      h('div', { class: 'scroll' }, h('table', { class: 'cards' },
        h('thead', {}, h('tr', {}, ['Mã', 'Người ủy quyền', 'Người được ủy quyền', 'Phạm vi', 'Hạn mức', 'Thời gian', 'Lý do', 'Trạng thái'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rows.map(r => h('tr', {}, h('td', { 'data-label': 'Mã' }, h('strong', {}, r.code)), h('td', { 'data-label': 'Người ủy quyền' }, r.from_name), h('td', { 'data-label': 'Người được ủy quyền' }, r.to_name),
          h('td', { 'data-label': 'Phạm vi' }, DELEG_SCOPES[r.doc_type] || r.doc_type),
          h('td', { class: 'num', 'data-label': 'Hạn mức' }, isQualityScope(r.doc_type) ? (r.approval_limit ? nf(r.approval_limit) + ' /lần' : 'Không giới hạn số lượng') : fmtMoney(r.approval_limit)),
          h('td', { 'data-label': 'Thời gian' }, d(r.starts_at) + ' – ' + d(r.ends_at)),
          h('td', { 'data-label': 'Lý do' }, r.reason), h('td', { 'data-label': 'Trạng thái' }, h('span', { class: 'pill ' + (r.status === 'hieu_luc' ? 'ok' : 'off') }, STATUS[r.status])))))))));
}

// ---------- Trang: Nhật ký ----------
async function pageAudit(root) {
  const rows = await api('/api/audit?limit=200');
  root.replaceChildren(h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Nhật ký kiểm soát'), h('span', { class: 'muted small' }, 'Chỉ đọc · không sửa, không xóa')),
    h('div', { class: 'scroll' }, h('table', { class: 'cards' },
      h('thead', {}, h('tr', {}, ['Thời gian', 'Tài khoản', 'Hành động', 'Đối tượng', 'Nội dung thay đổi', 'Lý do'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', { 'data-label': 'Thời gian' }, new Date(r.at).toLocaleString('vi-VN')), h('td', { 'data-label': 'Tài khoản' }, r.username || 'Hệ thống'),
        h('td', { 'data-label': 'Hành động' }, r.action), h('td', { 'data-label': 'Đối tượng' }, [r.object_type, r.object_code].filter(Boolean).join(' · ')),
        h('td', { class: 'wrap', 'data-label': 'Nội dung' }, r.changes || ''), h('td', { 'data-label': 'Lý do' }, r.reason || ''))))))));
}

// ---------- Trang: Giao việc / Sản lượng / Kỳ kế toán ----------
function txButton(label, url, okMsg) {
  let key = null;
  return h('button', { class: 'btn primary', type: 'button', onclick: async (e) => {
    const b = e.currentTarget; if (b.disabled) return;
    if (!confirm(label + '?')) return;
    b.disabled = true; b.textContent = 'Đang ghi nhận…'; key = key || newKey();
    try { await api(url, { method: 'POST', key }); toast(okMsg); render(); } catch (err) { toast(err.message, true); b.disabled = false; b.textContent = label; }
  } }, label);
}
async function pageTasks(root) {
  const rows = await api('/api/tasks');
  root.replaceChildren(h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Nhiệm vụ'), h('span', { class: 'muted small' }, 'Chỉ người nhận được ký nhận')),
    rows.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Nội dung', 'Trạng thái', 'Thao tác'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(t => h('tr', {}, h('td', { 'data-label': 'Mã' }, t.code), h('td', { class: 'wrap', 'data-label': 'Nội dung' }, t.title), h('td', { 'data-label': 'Trạng thái' }, STATUS[t.status]),
        h('td', { 'data-label': 'Thao tác' }, t.status === 'cho_ky_nhan' ? txButton('Ký nhận', `/api/tasks/${t.id}/sign`, 'Đã ký nhận ' + t.code) : '—')))))) : h('p', { class: 'empty' }, 'Không có nhiệm vụ.')));
}
async function pageReports(root) {
  const rows = await api('/api/reports');
  root.replaceChildren(h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Báo cáo sản lượng'), h('span', { class: 'muted small' }, 'Người báo cáo không tự nghiệm thu')),
    rows.length ? h('div', { class: 'scroll' }, h('table', { class: 'cards' }, h('thead', {}, h('tr', {}, ['Mã', 'Lệnh SX', 'Sản lượng', 'Trạng thái', 'Thao tác'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', { 'data-label': 'Mã' }, r.code), h('td', { 'data-label': 'Lệnh SX' }, r.order_code), h('td', { class: 'num', 'data-label': 'Sản lượng' }, r.quantity.toLocaleString('vi-VN')),
        h('td', { 'data-label': 'Trạng thái' }, STATUS[r.status]), h('td', { 'data-label': 'Thao tác' }, r.status === 'cho_nghiem_thu' && state.me.actions.includes('accept') ? txButton('Nghiệm thu', `/api/reports/${r.id}/accept`, 'Đã nghiệm thu ' + r.code) : '—')))))) : h('p', { class: 'empty' }, 'Không có báo cáo.')));
}
async function pagePeriods(root) {
  const rows = await api('/api/periods'); const canLock = state.me.actions.includes('lock');
  const act = (p, kind) => async () => {
    const body = {}; if (kind === 'unlock') { body.reason = prompt('Lý do mở lại kỳ (bắt buộc):'); if (!body.reason) return; }
    try { await api(`/api/periods/${p}/${kind}`, { method: 'POST', body }); toast(kind === 'lock' ? 'Đã khóa kỳ ' + p : 'Đã mở lại kỳ ' + p); render(); } catch (err) { toast(err.message, true); }
  };
  root.replaceChildren(h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Kỳ kế toán'), h('span', { class: 'muted small' }, 'Không sửa trực tiếp chứng từ thuộc kỳ đã khóa')),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Kỳ', 'Trạng thái', 'Thao tác'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(p => h('tr', {}, h('td', {}, p.period), h('td', {}, h('span', { class: 'pill ' + (p.locked ? 'off' : 'ok') }, p.locked ? 'Đã khóa' : 'Đang mở')),
        h('td', {}, canLock ? h('button', { class: 'btn', type: 'button', onclick: act(p.period, p.locked ? 'unlock' : 'lock') }, p.locked ? 'Mở lại kỳ' : 'Khóa kỳ') : '—'))))))));
}
function pageSoon(root, title) {
  root.replaceChildren(h('section', { class: 'card' }, h('p', { class: 'empty' }, `Phân hệ “${title}” sẽ triển khai sau khi bộ khung giao diện, phân quyền và logic kiểm soát dùng chung đạt kiểm thử (Quy chuẩn V2.1, mục 13).`)));
}

const PAGES = { 'kho-lo': pageLots, 'kho-nguoi-giu': pageHolders, 'kho-giao-nhan': pageHandover, 'qc-dau-vao': pageIqc, 'qc-thanh-pham': pageFgQc, 'qc-tieu-chuan': pageQualityStandards, 'qc-hang-loi': pageDefects, 'bao-cao-ngay': pageDaily, 'kiem-tra-ngay': pageChecks, 'bao-cao-thang': pageMonthly, 'chi-tra-cong': pagePayments, 'thu-vien': pageLibrary, 'nhap-chung-tu': pagePaper, 'chuyen-doi': pageConversion, 'qc-hao-hut': pageLoss, 'ho-so': pageDossier, 'qc-thong-so': pageControlParams, 'ke-hoach': pagePlans, 'lenh-sx': pageOrders, 'lich-sx': pageSchedule, 'cap-vat-tu': pageMatRequests, 'phan-cong': pageAssign, 'bao-cao-sl': pageReports2, 'bao-loi': pageReports2, 'nhap-tp': pageFgReceipts, 'ban-thanh-pham': pageWip, 'tien-do': pageProgress, 'thong-ke': pageStats, 'san-pham': pageProducts, 'phe-duyet': pageApprovalsAll, 'kho': pageStock, 'danh-muc': pageCatalog, 'tai-khoan': pageUsers, 'doi-mat-khau': pagePassword, 'canh-bao': pageAlerts, 'uy-quyen': pageDelegations, 'nhat-ky': pageAudit, 'giao-viec': pageTasks, 'san-luong': pageLabor, 'ky-ke-toan': pageLockPeriods, 'dieu-hanh': pageDashboard,
  // V2.8
  'dm-nvl': pageNvl, 'dm-btp': pageBtp, 'dm-tp': pageFinished, 'dm-quy-cach': pagePackSpecsAll, 'dm-quy-chuan': pageStandards, 'dm-spm': pageNpd,
  'dt-ncc': pageSuppliers, 'dt-kh': pageCustomers, 'dt-thuong-hieu': pageBrands, 'dt-de-nghi-mua': pagePurchaseRequests, 'dt-don-mua': pagePurchaseOrders, 'dt-giao-hang': pageDeliveries, 'dt-cong-no': pageDebtsAll,
  'gia-thanh': pageCosts, 'kt-lenh': pageOrderCheck, 'kt-nxt': pageStockLedger, 'kt-chi-phi': pageCosts, 'kt-do-dang': pageWipCost, 'kt-phan-bo': pagePools,
  'huong-dan': pageGuideCenter, 'huong-dan-vi-tri': pageRoleGuides, 'thong-bao-thay-doi': pageNotices, 'dao-tao': pageTraining,
  'kt-phai-thu': pageReceivable, 'kt-phai-tra': pagePayable, 'kt-doi-chieu-misa': pageMisaRecon, 'kt-xuat-misa': pageMisaExport };

async function render() {
  if (state.me && state.me.mustChangePassword && route() !== 'doi-mat-khau') { location.hash = '#/doi-mat-khau'; return; }
  const r = route(), root = $('#page');
  const label = TITLES[r] || (MENU.find(m => m.route === r) || MENU.flatMap(m => (m.subs || []).map(s => ({ label: s[0], route: s[1] }))).find(m => m.route === r) || { label: 'Tổng quan' }).label;
  $('#pageTitle').textContent = label;
  const parent = MENU.find(m => (m.subs || []).some(s => s[1] === r));
  $('#crumb').textContent = parent ? parent.label + ' / ' + label : label;
  renderMenu();
  if (typeof refreshNoticeBadge === 'function') refreshNoticeBadge();
  try { await (PAGES[r] ? PAGES[r](root) : pageSoon(root, label)); if (typeof showPrechecks === 'function') showPrechecks(r, root); }
  catch (e) { if (e.status !== 401) root.replaceChildren(h('section', { class: 'card' }, h('p', { class: 'empty' }, e.message))); }
}

async function boot() {
  try { state.me = await api('/api/me'); } catch { return; }
  state.role = state.me.role; localStorage.setItem('kf_role', state.role);
  prefs = loadPrefs();
  await loadServerPrefs();
  stockTab = null;
  $('#login').hidden = true; $('#shell').hidden = false;
  renderHeader();
  if (state.me.mustChangePassword && route() !== 'doi-mat-khau') { location.hash = '#/doi-mat-khau'; return; }
  await render();
  if (typeof showOnboarding === 'function' && prefs.onboarding !== false && !prefs.onboardingSeen) showOnboarding(); // V2.9 mục 11
}
function showLogin() { $('#shell').hidden = true; $('#login').hidden = false; }

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#loginError').textContent = '';
  const v = Object.fromEntries(new FormData(e.target));
  try { await api('/api/login', { method: 'POST', body: v }); state.role = ''; boot(); } catch (err) { $('#loginError').textContent = err.message; }
});
$('#roleSelect').addEventListener('change', (e) => { state.role = e.target.value; localStorage.setItem('kf_role', state.role); af.workshop = ''; boot(); });
$('#toggleSide').addEventListener('click', () => { prefs.collapsed = !prefs.collapsed; savePrefs(); renderMenu(); });
$('#helpBtn').addEventListener('click', () => openScreenGuide()); // V2.9: hướng dẫn tại màn hình
$('#logout').addEventListener('click', async () => { try { await api('/api/logout', { method: 'POST' }); } catch {} localStorage.removeItem('kf_role'); showLogin(); });
window.addEventListener('hashchange', () => { $('#shell').classList.remove('drawer'); render(); });
$('#menuBtn').addEventListener('click', () => $('#shell').classList.toggle('drawer'));
if (window.KF_DEMO) {
  const hint = $('#demoHint'); if (hint) hint.hidden = false;
  const reset = $('#demoReset'); if (reset) { reset.hidden = false; reset.addEventListener('click', async () => { if (!confirm('Đặt lại toàn bộ dữ liệu mẫu?')) return; await api('/api/demo/reset', { method: 'POST' }); localStorage.removeItem('kf_role'); location.reload(); }); }
}
boot().then(() => { if (!state.me) showLogin(); });
