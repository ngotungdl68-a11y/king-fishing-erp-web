'use strict';
// Bộ chọn ngày / kỳ bằng tiếng Việt (ngày/tháng/năm), không phụ thuộc ngôn ngữ trình duyệt.
// Tự thay mọi <input type="date"> và <input type="month">: ô gốc giữ tên và giá trị chuẩn YYYY-MM-DD / YYYY-MM
// (để biểu mẫu và máy chủ không đổi), người dùng chỉ thấy và gõ dạng dd/mm/yyyy hoặc mm/yyyy.
(function () {
  const pad = (n) => String(n).padStart(2, '0');
  const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const toText = (v, kind) => {
    if (!v) return '';
    const [y, m, d] = v.split('-');
    return kind === 'month' ? `Tháng ${m}/${y}` : `${d}/${m}/${y}`;
  };
  // Nhận "13/12/2026", "13-12-26", "13122026"; kỳ: "12/2026", "12-26"
  function parse(text, kind) {
    const t = String(text || '').replace(/^\s*(tháng|thang|th)\s*/i, '').trim();
    if (!t) return '';
    const p = t.split(/[\/\-. ]+/).filter(Boolean);
    let d, m, y;
    if (kind === 'month') {
      if (p.length === 1 && /^\d{6}$/.test(p[0])) { m = +p[0].slice(0, 2); y = +p[0].slice(2); } else { m = +p[0]; y = +p[1]; }
      if (y < 100) y += 2000;
      if (!(m >= 1 && m <= 12 && y >= 1900 && y <= 2200)) return null;
      return `${y}-${pad(m)}`;
    }
    if (p.length === 1 && /^\d{8}$/.test(p[0])) { d = +p[0].slice(0, 2); m = +p[0].slice(2, 4); y = +p[0].slice(4); } else { d = +p[0]; m = +p[1]; y = +p[2]; }
    if (!y) y = new Date().getFullYear();
    if (y < 100) y += 2000;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (!(m >= 1 && m <= 12) || dt.getUTCDate() !== d) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  }

  let openPop = null;
  const closePop = () => { if (openPop) { openPop.remove(); openPop = null; } };
  document.addEventListener('mousedown', (e) => { if (openPop && !openPop.contains(e.target) && !e.target.closest('.vd-btn')) closePop(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });

  function setValue(orig, text, v) {
    orig.value = v; text.value = toText(v, orig.dataset.vdKind); text.classList.remove('vd-bad');
    orig.dispatchEvent(new Event('input', { bubbles: true })); orig.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function showPicker(orig, text, anchor) {
    closePop();
    const kind = orig.dataset.vdKind, today = new Date();
    const cur = orig.value ? orig.value.split('-').map(Number) : [today.getFullYear(), today.getMonth() + 1, today.getDate()];
    let vy = cur[0], vm = cur[1];
    const pop = document.createElement('div');
    pop.className = 'vd-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', kind === 'month' ? 'Chọn kỳ' : 'Chọn ngày');
    const draw = () => {
      pop.replaceChildren();
      const head = document.createElement('div'); head.className = 'vd-head';
      const btn = (label, aria, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; };
      const title = document.createElement('strong');
      if (kind === 'month') {
        title.textContent = 'Năm ' + vy;
        head.append(btn('‹', 'Năm trước', () => { vy--; draw(); }), title, btn('›', 'Năm sau', () => { vy++; draw(); }));
        pop.append(head);
        const grid = document.createElement('div'); grid.className = 'vd-months';
        for (let m = 1; m <= 12; m++) {
          const b = btn('Tháng ' + m, `Tháng ${m} năm ${vy}`, () => { setValue(orig, text, `${vy}-${pad(m)}`); closePop(); text.focus(); });
          if (orig.value === `${vy}-${pad(m)}`) b.className = 'on';
          if (vy === today.getFullYear() && m === today.getMonth() + 1) b.classList.add('today');
          grid.append(b);
        }
        pop.append(grid);
      } else {
        title.textContent = `Tháng ${vm}/${vy}`;
        head.append(btn('‹', 'Tháng trước', () => { if (--vm < 1) { vm = 12; vy--; } draw(); }), title, btn('›', 'Tháng sau', () => { if (++vm > 12) { vm = 1; vy++; } draw(); }));
        pop.append(head);
        const grid = document.createElement('div'); grid.className = 'vd-days';
        for (const w of WD) { const s = document.createElement('span'); s.className = 'wd'; s.textContent = w; grid.append(s); }
        const first = (new Date(Date.UTC(vy, vm - 1, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(vy, vm, 0)).getUTCDate();
        for (let i = 0; i < first; i++) grid.append(document.createElement('span'));
        const tIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
        for (let d = 1; d <= n; d++) {
          const iso = `${vy}-${pad(vm)}-${pad(d)}`;
          const b = btn(String(d), `Ngày ${d} tháng ${vm} năm ${vy}`, () => { setValue(orig, text, iso); closePop(); text.focus(); });
          if ((orig.min && iso < orig.min) || (orig.max && iso > orig.max)) b.disabled = true;
          if (iso === orig.value) b.className = 'on';
          if (iso === tIso) b.classList.add('today');
          grid.append(b);
        }
        pop.append(grid);
      }
      const foot = document.createElement('div'); foot.className = 'vd-foot';
      foot.append(btn('Xóa', 'Xóa giá trị', () => { setValue(orig, text, ''); closePop(); }),
        btn(kind === 'month' ? 'Tháng này' : 'Hôm nay', kind === 'month' ? 'Chọn tháng này' : 'Chọn hôm nay', () => {
          const v = kind === 'month' ? `${today.getFullYear()}-${pad(today.getMonth() + 1)}` : `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
          setValue(orig, text, v); closePop();
        }));
      pop.append(foot);
    };
    draw();
    document.body.append(pop);
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, hgt = pop.offsetHeight;
    let left = r.left + window.scrollX, top = r.bottom + window.scrollY + 4;
    if (left + w > window.scrollX + document.documentElement.clientWidth - 8) left = window.scrollX + document.documentElement.clientWidth - w - 8;
    if (r.bottom + hgt + 8 > window.innerHeight && r.top > hgt) top = r.top + window.scrollY - hgt - 4;
    pop.style.left = Math.max(8, left) + 'px'; pop.style.top = top + 'px';
    openPop = pop;
  }

  function upgrade(orig) {
    if (orig.dataset.vdKind) return;
    const kind = orig.type === 'month' ? 'month' : 'date';
    orig.dataset.vdKind = kind;
    const required = orig.required, ph = kind === 'month' ? 'Tháng mm/yyyy' : 'ngày/tháng/năm';
    // Giữ ô gốc (tên, giá trị chuẩn, sự kiện onchange đã gắn) nhưng ẩn đi
    orig.type = 'hidden'; orig.required = false;
    const wrap = document.createElement('span'); wrap.className = 'vd';
    const text = document.createElement('input');
    text.type = 'text'; text.inputMode = 'numeric'; text.placeholder = ph; text.autocomplete = 'off';
    text.value = toText(orig.value, kind); text.required = required;
    text.setAttribute('aria-label', (orig.closest('label') ? orig.closest('label').firstChild.textContent : ph) + ' (' + ph + ')');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'vd-btn'; b.setAttribute('aria-label', kind === 'month' ? 'Mở bảng chọn kỳ' : 'Mở lịch chọn ngày');
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>';
    b.addEventListener('click', () => (openPop ? closePop() : showPicker(orig, text, wrap)));
    text.addEventListener('change', () => {
      const v = parse(text.value, kind);
      if (v === null) { text.classList.add('vd-bad'); text.setCustomValidity(kind === 'month' ? 'Nhập kỳ dạng tháng/năm, ví dụ 12/2026' : 'Nhập ngày dạng ngày/tháng/năm, ví dụ 13/12/2026'); text.reportValidity(); return; }
      text.setCustomValidity(''); setValue(orig, text, v);
    });
    text.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); showPicker(orig, text, wrap); } });
    orig.after(wrap); wrap.append(text, b);
  }

  const scan = (root) => { if (root.querySelectorAll) root.querySelectorAll('input[type=date],input[type=month]').forEach(upgrade); };
  new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches('input[type=date],input[type=month]')) upgrade(n); else scan(n); } })
    .observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => scan(document));
  // Hiển thị kỳ/tuần dạng tiếng Việt: "2026-12" → "Tháng 12/2026", "2026-W49" → "Tuần 49/2026", "2026-12-13" → "13/12/2026"
  window.viPeriod = (p) => {
    if (!p) return '';
    let x;
    if ((x = /^(\d{4})-(\d{2})$/.exec(p))) return `Tháng ${+x[2]}/${x[1]}`;
    if ((x = /^(\d{4})-W(\d{2})$/.exec(p))) return `Tuần ${+x[2]}/${x[1]}`;
    if ((x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p))) return `${x[3]}/${x[2]}/${x[1]}`;
    return p;
  };
})();
