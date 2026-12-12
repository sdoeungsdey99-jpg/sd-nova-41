/**
 * v68.86 Unified Picker Standard (Desktop)
 * Automatically upgrades every native <select> and <input type="date"> into the
 * same Khmer custom popover standard used on Mobile (trigger + chevron + orange check / calendar).
 * Works with dynamically re-rendered views through MutationObserver and fires a real
 * 'change' event so existing inline onchange="..." handlers keep working untouched.
 */
(function () {
  'use strict';
  const KM_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
  let openKey = null;
  let menuEl = null;

  function closeMenu() {
    openKey = null;
    if (menuEl) { menuEl.remove(); menuEl = null; }
    document.querySelectorAll('.sd-pk-trigger.open').forEach(b => b.classList.remove('open'));
  }

  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmt(v) {
    if (!v || v.indexOf('-') < 0) return '—';
    const p = v.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  function place(btn, menu, minW) {
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect();
    const w = Math.max(minW || 0, r.width);
    menu.style.minWidth = w + 'px';
    let left = r.left;
    if (left + menu.offsetWidth > window.innerWidth - 8) left = window.innerWidth - 8 - menu.offsetWidth;
    if (left < 8) left = 8;
    let top = r.bottom + 6;
    if (top + menu.offsetHeight > window.innerHeight - 8) top = Math.max(8, r.top - 6 - menu.offsetHeight);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }

  function makeMenu(extraStyle) {
    const m = document.createElement('div');
    m.className = 'sd-pk-menu';
    m.style.cssText = 'position:fixed;z-index:99999;' + (extraStyle || '');
    m.addEventListener('click', e => e.stopPropagation());
    return m;
  }

  function lucide() { if (window.lucide && window.lucide.createIcons) window.lucide.createIcons(); }

  /* ---------------- SELECT ---------------- */
  function enhanceSelect(sel) {
    if (sel.dataset.sdPk || sel.classList.contains('hidden') || sel.closest('[data-sd-pk-skip]')) return;
    if (sel.offsetParent === null && !sel.closest('.erp-modal, .modal, #erp-modal-root')) {
      // still enhance hidden-by-layout selects lazily next pass
    }
    sel.dataset.sdPk = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sd-pk-trigger';
    btn.style.cssText = sel.getAttribute('style') || '';
    btn.disabled = sel.disabled;
    if (sel.disabled) btn.style.opacity = '0.75';
    btn.innerHTML = '<span class="sd-pk-label"></span><i data-lucide="chevron-down" class="sd-pk-chev"></i>';
    sel.style.display = 'none';
    sel.parentNode.insertBefore(btn, sel);

    const label = btn.querySelector('.sd-pk-label');
    const sync = () => {
      const o = sel.options[sel.selectedIndex];
      label.textContent = o ? o.textContent.trim() : '—';
    };
    sync();
    sel.addEventListener('change', sync);
    sel._sdPkSync = sync;

    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      if (btn.disabled) return;
      const key = 'sel:' + (sel.id || Array.prototype.indexOf.call(document.querySelectorAll('select'), sel));
      if (openKey === key) { closeMenu(); return; }
      closeMenu();
      openKey = key;
      btn.classList.add('open');
      const m = makeMenu('max-height:300px;overflow-y:auto;');
      m.classList.add('sd-pk-list');
      Array.prototype.forEach.call(sel.options, (o, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        const isSel = i === sel.selectedIndex;
        b.className = 'sd-pk-item' + (isSel ? ' selected' : '');
        b.innerHTML = '<span class="sd-pk-item-text"></span>' + (isSel ? '<i data-lucide="check" style="width:14px;height:14px;"></i>' : '');
        b.querySelector('.sd-pk-item-text').textContent = o.textContent.trim();
        b.addEventListener('click', e => {
          e.stopPropagation();
          sel.selectedIndex = i;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          sync();
          closeMenu();
        });
        m.appendChild(b);
      });
      place(btn, m, 150);
      menuEl = m;
      lucide();
    });
  }

  /* ---------------- DATE ---------------- */
  function enhanceDate(inp) {
    if (inp.dataset.sdPk || inp.closest('[data-sd-pk-skip]')) return;
    inp.dataset.sdPk = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sd-pk-trigger sd-pk-date mono';
    btn.style.cssText = inp.getAttribute('style') || '';
    btn.innerHTML = '<i data-lucide="calendar" class="sd-pk-cal"></i><span class="sd-pk-label"></span><i data-lucide="chevron-down" class="sd-pk-chev"></i>';
    inp.style.display = 'none';
    inp.parentNode.insertBefore(btn, inp);
    const label = btn.querySelector('.sd-pk-label');
    const sync = () => { label.textContent = fmt(inp.value); };
    sync();
    inp.addEventListener('change', sync);
    // programmatic .value changes: cheap polling guard
    let last = inp.value;
    setInterval(() => { if (!document.body.contains(inp)) return; if (inp.value !== last) { last = inp.value; sync(); } }, 500);

    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      const key = 'date:' + (inp.id || 'x' + Math.random());
      if (openKey && openKey.indexOf('date:') === 0 && menuEl && menuEl._owner === inp) { closeMenu(); return; }
      closeMenu();
      openKey = key;
      btn.classList.add('open');
      const base = inp.value && inp.value.indexOf('-') > 0 ? inp.value : iso(new Date());
      const p = base.split('-');
      const st = { y: parseInt(p[0], 10), m: parseInt(p[1], 10) };
      const m = makeMenu('width:288px;padding:14px;');
      m._owner = inp;
      m.classList.add('sd-pk-cal-menu');
      const render = () => {
        const first = new Date(st.y, st.m - 1, 1).getDay();
        const dim = new Date(st.y, st.m, 0).getDate();
        const today = iso(new Date());
        let days = '';
        for (let i = 0; i < first; i++) days += '<div></div>';
        for (let d = 1; d <= dim; d++) {
          const v = st.y + '-' + String(st.m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
          const cls = 'cal-day' + (v === today && v !== inp.value ? ' today' : '') + (v === inp.value ? ' selected' : '');
          days += '<button type="button" class="' + cls + '" data-iso="' + v + '">' + d + '</button>';
        }
        m.innerHTML =
          '<div class="cal-header"><button type="button" class="icon-btn" style="width:28px;height:28px;" data-nav="-1">‹</button>' +
          '<span>ខែ' + KM_MONTHS[st.m - 1] + ' ' + st.y + '</span>' +
          '<button type="button" class="icon-btn" style="width:28px;height:28px;" data-nav="1">›</button></div>' +
          '<div class="cal-weekdays"><span>អា</span><span>ច</span><span>អ</span><span>ព</span><span>ព្រ</span><span>សុ</span><span>ស</span></div>' +
          '<div class="cal-grid">' + days + '</div>';
        m.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', e => {
          e.stopPropagation();
          st.m += parseInt(b.getAttribute('data-nav'), 10);
          if (st.m < 1) { st.m = 12; st.y--; }
          if (st.m > 12) { st.m = 1; st.y++; }
          render();
        }));
        m.querySelectorAll('[data-iso]').forEach(b => b.addEventListener('click', e => {
          e.stopPropagation();
          inp.value = b.getAttribute('data-iso');
          last = inp.value;
          inp.dispatchEvent(new Event('change', { bubbles: true }));
          sync();
          closeMenu();
        }));
      };
      render();
      place(btn, m, 288);
      menuEl = m;
      lucide();
    });
  }

  function scan(root) {
    (root || document).querySelectorAll('select').forEach(enhanceSelect);
    (root || document).querySelectorAll('input[type="date"]').forEach(enhanceDate);
    lucide();
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; scan(document); });
  }

  document.addEventListener('click', closeMenu);
  window.addEventListener('scroll', e => { if (menuEl && e.target && menuEl.contains(e.target)) return; closeMenu(); }, true);
  window.addEventListener('resize', closeMenu);
  document.addEventListener('DOMContentLoaded', () => {
    scan(document);
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  });
  window.SDUnifiedPickers = { scan, close: closeMenu };
})();
