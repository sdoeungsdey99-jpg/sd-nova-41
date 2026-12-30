/**
 * Bostar Desktop ERP v2.0 — Main Application Controller
 * Handles routing, theme, global date/calendar filters, live Google Sheets sync,
 * Spotlight (⌘K) search, and modal orchestration.
 */

const VIEW_TITLES = {
  dashboard: { km: 'ផ្ទាំងទិន្នន័យថ្នាក់ដឹកនាំ', en: 'Executive Dashboard' },
  analytics: { km: 'ផ្ទាំងវិភាគទិន្នន័យ', en: 'Performance Analytics' },
  customers: { km: 'បញ្ជីអតិថិជន & ការលក់', en: 'Customers & Sales' },
  stock2027: { km: 'គ្រប់គ្រងស្តុក & ទូទាត់', en: 'Stock & Payables' },
  expenses: { km: 'តារាងចំណាយជាក់ស្តែង', en: 'Master Expenses' },
  daily_report: { km: 'របាយការណ៍លក់ប្រចាំថ្ងៃ', en: 'Daily Sales Report' },
  attendance: { km: 'កត់ត្រាវត្តមានក្រុមការងារ', en: 'HR Attendance' },
  hierarchy: { km: 'រចនាសម្ព័ន្ធក្រុម BostarGroup', en: 'Executive Team Hierarchy' },
  learning: { km: 'ឯកសារ និងមេរៀន', en: 'Documents & Lessons' },
  honors: { km: 'កាតកិត្តិយស & ការដឹងគុណ', en: 'Honors & Gratitude' },
  settings: { km: 'ការកំណត់ & Google Sheet', en: 'Settings & Sheet Sync' }
};

window.getDesktopUserRole = function () {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('sd_master_admin_authenticated') === 'true') {
      return 'director';
    }
    const raw = localStorage.getItem('sd_profile_data');
    const p = raw ? JSON.parse(raw) : {};
    const name = String((p && p.name) || '').trim();
    const clean = (s) => String(s || '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/្ត/g, '្ដ').replace(/^\d+\s*/g, '').replace(/^(លោកគ្រូ|អ្នកគ្រូ|លោក|កញ្ញា)\s+/g, '').trim().toLowerCase();
    const myClean = clean(name);
    if (!myClean || myClean.includes('សមាជិក bost')) return 'member';

    const h = (window.DataService && DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : {};
    const matchPool = (arr) => (arr || []).some(e => {
      const ek = clean(e && (e.km || e.name));
      const ee = clean(e && (e.en || e.latin));
      return (ek && (ek === myClean || ek.includes(myClean) || myClean.includes(ek))) ||
             (ee && (ee === myClean || ee.includes(myClean) || myClean.includes(ee)));
    });
    if (matchPool(h.directors)) return 'director';
    if (matchPool(h.managers)) return 'manager';
    if (matchPool(h.leaders)) return 'leader';
    return 'member';
  } catch (_) {
    return 'member';
  }
};

window.isDesktopManagerOrAbove = function () {
  const role = window.getDesktopUserRole();
  return role === 'director' || role === 'manager';
};

window.syncDesktopSidebarByRole = function () {
  const role = window.getDesktopUserRole();
  const isMgrPlus = role === 'director' || role === 'manager';
  const isLeaderPlus = isMgrPlus || role === 'leader';

  // Stock Payables (stock2027) matches Mobile: visible for all members (own payables) & Manager+ (full team)
  const stockBtn = document.querySelector('#sidebar-nav .nav-item[data-view="stock2027"]');
  const hierBtn = document.querySelector('#sidebar-nav .nav-item[data-view="hierarchy"]');
  if (stockBtn) stockBtn.style.display = '';
  if (hierBtn) hierBtn.style.display = isLeaderPlus ? '' : 'none';
  if (typeof window.applyDesktopLanguageUI === 'function') window.applyDesktopLanguageUI();

  if (AppState.currentView === 'hierarchy' && !isLeaderPlus) {
    window.switchView('dashboard');
  } else if (typeof window.updateSidebarLiquidPill === 'function') {
    requestAnimationFrame(() => window.updateSidebarLiquidPill(false));
  }
};

function initLucide() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    try { window.lucide.createIcons(); } catch (_) {}
  }
}

// ============================================================================
// GLASSY SIDEBAR — ELASTIC LIQUID PILL & COLLAPSED RAIL TOOLTIPS
// ============================================================================
let _pillStretchTimer = null;
let _lastPillY = null;

window.updateSidebarLiquidPill = function (animate = true) {
  const nav = document.getElementById('sidebar-nav');
  const pill = document.getElementById('sidebar-liquid-pill');
  if (!nav || !pill) return;
  const activeBtn = nav.querySelector('.nav-item.active');
  if (!activeBtn || activeBtn.offsetParent === null) {
    pill.style.opacity = '0';
    return;
  }

  const targetX = activeBtn.offsetLeft;
  const targetY = activeBtn.offsetTop;
  const targetW = activeBtn.offsetWidth;
  const targetH = activeBtn.offsetHeight;

  if (!animate || _lastPillY === null) {
    pill.style.transition = 'none';
    pill.style.width = `${targetW}px`;
    pill.style.height = `${targetH}px`;
    pill.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(1, 1)`;
    pill.style.opacity = '1';
    void pill.offsetWidth;
    pill.style.transition = '';
    _lastPillY = targetY;
    return;
  }

  const dist = Math.abs(targetY - _lastPillY);
  const stretchY = dist > 20 ? Math.min(1.26, 1.08 + dist / 420) : 1.04;
  const stretchX = dist > 20 ? 0.96 : 0.99;

  if (_pillStretchTimer) clearTimeout(_pillStretchTimer);
  pill.classList.add('is-stretching');
  pill.style.width = `${targetW}px`;
  pill.style.height = `${targetH}px`;
  pill.style.opacity = '1';
  pill.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(${stretchX}, ${stretchY})`;

  _pillStretchTimer = setTimeout(() => {
    pill.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(1, 1)`;
    pill.classList.remove('is-stretching');
  }, 150);

  _lastPillY = targetY;
};

function initGlassySidebar() {
  const sb = document.getElementById('sidebar');
  const tooltip = document.getElementById('sidebar-rail-tooltip');
  if (!sb) return;

  // Restore saved collapsed preference
  try {
    if (localStorage.getItem('sd_desktop_sidebar_collapsed') === '1') {
      sb.classList.add('collapsed');
    }
  } catch (_) {}

  // Floating glass tooltip on hover when collapsed (or on edge toggle)
  if (tooltip) {
    const showTip = (el) => {
      const isEdge = el.id === 'sidebar-edge-toggle';
      if (!isEdge && !sb.classList.contains('collapsed')) return;
      const isEn = AppState.language === 'en';
      let text = '';
      if (isEdge) {
        const isCol = sb.classList.contains('collapsed');
        text = isEn ? (isCol ? 'Expand' : 'Collapse') : (isCol ? 'ពន្លា' : 'បង្រួម');
      } else {
        const lbl = el.querySelector('.nav-label');
        text = (lbl && lbl.textContent.trim()) ||
          el.getAttribute(isEn ? 'data-tooltip-en' : 'data-tooltip-km') ||
          el.getAttribute('title') || '';
      }
      if (!text) return;
      const rect = el.getBoundingClientRect();
      tooltip.textContent = text;
      tooltip.style.left = `${Math.round(rect.right + 12)}px`;
      tooltip.style.top = `${Math.round(rect.top + rect.height / 2)}px`;
      tooltip.classList.add('visible');
    };

    const hideTip = () => {
      tooltip.classList.remove('visible');
    };

    sb.querySelectorAll('.nav-item, .sidebar-search-btn, .sidebar-theme-row, .sidebar-mobile-btn, .user-profile-badge, #sidebar-edge-toggle').forEach(el => {
      el.addEventListener('mouseenter', () => showTip(el));
      el.addEventListener('mouseleave', hideTip);
      el.addEventListener('click', hideTip);
    });

    const nav = document.getElementById('sidebar-nav');
    if (nav) nav.addEventListener('scroll', hideTip, { passive: true });
  }

  window.addEventListener('resize', () => {
    window.updateSidebarLiquidPill(false);
    window.syncAllLiquidCapsules(false);
  });
}

// ============================================================================
// LIQUID GLASS SEGMENTED CAPSULE PILL ENGINE (Video #2: Filter Bar & All Tabs)
// ============================================================================
const _liquidCapsuleCache = new Map();

window.syncAllLiquidCapsules = function (animate = true) {
  const viewKey = (window.AppState && AppState.currentView) || 'root';
  const bars = document.querySelectorAll('#global-filter-bar .filter-pills, #main-content .tab-bar');

  bars.forEach((bar, idx) => {
    const isFilter = bar.classList.contains('filter-pills');
    const activeBtn = bar.querySelector(isFilter ? '.filter-pill.active' : '.tab-btn.active');
    let pill = bar.querySelector(':scope > .liquid-capsule-pill');
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'liquid-capsule-pill';
      pill.setAttribute('aria-hidden', 'true');
      bar.insertBefore(pill, bar.firstChild);
    }
    bar.classList.add('has-liquid-pill');

    if (!activeBtn || activeBtn.offsetParent === null) {
      pill.style.opacity = '0';
      return;
    }

    const barRect = bar.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const borderL = parseFloat(getComputedStyle(bar).borderLeftWidth) || 0;
    const borderT = parseFloat(getComputedStyle(bar).borderTopWidth) || 0;
    const targetX = btnRect.left - barRect.left - borderL;
    const targetY = btnRect.top - barRect.top - borderT;
    const targetW = btnRect.width;
    const targetH = btnRect.height;

    const cacheKey = isFilter ? '__global_filter_pills__' : `${viewKey}:tabbar:${idx}`;
    const prev = _liquidCapsuleCache.get(cacheKey);
    const moved = prev && (Math.abs(prev.x - targetX) > 2 || Math.abs(prev.w - targetW) > 2);

    if (animate && moved) {
      // Start at previous coordinates (works seamlessly even after innerHTML re-render!)
      pill.style.transition = 'none';
      pill.style.width = `${prev.w}px`;
      pill.style.height = `${prev.h}px`;
      pill.style.transform = `translate3d(${prev.x}px, ${prev.y}px, 0) scale(1, 1)`;
      pill.style.opacity = '1';
      void pill.offsetWidth;
      pill.style.transition = '';

      // Mid-flight refractive liquid glass lens stretch
      const dist = Math.abs(targetX - prev.x);
      const sx = Math.min(1.16, 1.05 + dist / 650);
      const sy = 1.08;
      if (pill._glideTimer) clearTimeout(pill._glideTimer);
      pill.classList.add('is-gliding');
      pill.style.width = `${targetW}px`;
      pill.style.height = `${targetH}px`;
      pill.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(${sx}, ${sy})`;

      pill._glideTimer = setTimeout(() => {
        pill.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(1, 1)`;
        pill.classList.remove('is-gliding');
      }, 170);
    } else {
      pill.style.transition = 'none';
      pill.style.width = `${targetW}px`;
      pill.style.height = `${targetH}px`;
      pill.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(1, 1)`;
      pill.style.opacity = '1';
      void pill.offsetWidth;
      pill.style.transition = '';
    }

    _liquidCapsuleCache.set(cacheKey, { x: targetX, y: targetY, w: targetW, h: targetH });
  });
};

// ============================================================================
// NAVIGATION & RENDERING
// ============================================================================
window.switchView = function (viewName) {
  if (!window.Views || !window.Views[viewName]) viewName = 'dashboard';
  AppState.currentView = viewName;

  document.querySelectorAll('#sidebar-nav .nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  requestAnimationFrame(() => window.updateSidebarLiquidPill(true));

  const titleEl = document.getElementById('top-view-title');
  if (titleEl) {
    const lang = AppState.language === 'en' ? 'en' : 'km';
    if (viewName === 'stock2027' && typeof isDesktopManagerOrAbove === 'function' && !isDesktopManagerOrAbove()) {
      titleEl.textContent = lang === 'en' ? 'Stock Payables' : 'ថ្លៃដើមត្រូវទូទាត់';
    } else {
      titleEl.textContent = (VIEW_TITLES[viewName] && VIEW_TITLES[viewName][lang]) || viewName;
    }
  }

  // Show Global Date Filter Bar on data-driven views (hide on Analytics since it has its own Year + Month bar)
  const filterBar = document.getElementById('global-filter-bar');
  if (filterBar) {
    const hideFilter = ['analytics', 'stock2027', 'learning', 'honors', 'settings'].includes(viewName);
    filterBar.classList.toggle('hidden', hideFilter);
  }

  renderCurrentView();

  const main = document.getElementById('main-content');
  if (main) main.scrollTop = 0;
};

window.renderCurrentView = function () {
  const container = document.getElementById('main-content');
  if (!container) return;
  const renderer = window.Views && window.Views[AppState.currentView];
  if (typeof renderer === 'function') {
    container.innerHTML = renderer();
  }
  updateFilterBarUI();
  initLucide();
  requestAnimationFrame(() => window.syncAllLiquidCapsules(true));
};

let _sidebarResizeTimer = null;
window.toggleSidebar = function () {
  const sb = document.getElementById('sidebar');
  if (!sb) return;
  const pill = document.getElementById('sidebar-liquid-pill');
  const tip = document.getElementById('sidebar-rail-tooltip');
  if (tip) tip.classList.remove('visible');

  // Pause heavy main-content re-renders while sidebar smoothly morphs width
  document.body.classList.add('sidebar-resizing');
  if (pill) pill.style.opacity = '0';

  const collapsed = sb.classList.toggle('collapsed');
  try { localStorage.setItem('sd_desktop_sidebar_collapsed', collapsed ? '1' : '0'); } catch (_) {}

  const finishResize = () => {
    document.body.classList.remove('sidebar-resizing');
    window.updateSidebarLiquidPill(false);
    window.syncAllLiquidCapsules(false);
  };

  if (_sidebarResizeTimer) clearTimeout(_sidebarResizeTimer);
  const onEnd = (e) => {
    if (e.target !== sb || e.propertyName !== 'width') return;
    sb.removeEventListener('transitionend', onEnd);
    if (_sidebarResizeTimer) clearTimeout(_sidebarResizeTimer);
    finishResize();
  };
  sb.addEventListener('transitionend', onEnd);
  _sidebarResizeTimer = setTimeout(() => {
    sb.removeEventListener('transitionend', onEnd);
    finishResize();
  }, 300);
};

// ============================================================================
// THEME & LANGUAGE (Clean Dark / Light Separation)
// ============================================================================
function isResolvedLightMode() {
  return (AppState.theme === 'light') ||
    (AppState.theme === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
}

function applyTheme() {
  const isLight = isResolvedLightMode();
  const isEn = AppState.language === 'en';
  document.documentElement.classList.toggle('light-mode', isLight);

  const hdrIcon = document.getElementById('header-theme-icon');
  if (hdrIcon) {
    hdrIcon.setAttribute('data-lucide', isLight ? 'sun' : 'moon');
  }
  const hdrLabel = document.getElementById('header-theme-label');
  if (hdrLabel) {
    hdrLabel.textContent = isLight
      ? (isEn ? 'Light' : 'ផ្ទៃភ្លឺ')
      : (isEn ? 'Dark' : 'ផ្ទៃងងឹត');
  }
  initLucide();
}

if (window.matchMedia) {
  try {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
      if (AppState.theme === 'auto') applyTheme();
    });
  } catch (_) {}
}

window.toggleTheme = function () {
  const nextTheme = isResolvedLightMode() ? 'dark' : 'light';
  AppState.theme = nextTheme;
  try { localStorage.setItem('sd_theme', AppState.theme); } catch (_) {}
  applyTheme();
  renderCurrentView();
  if (window.ERP && ERP.showToast) {
    ERP.showToast(nextTheme === 'dark' ? 'បានប្តូរទៅ Dark Mode (ផ្ទៃងងឹត)' : 'បានប្តូរទៅ Light Mode (ផ្ទៃភ្លឺ)', 'info');
  }
};

window.syncDesktopProfileBadge = function () {
  let prof = {};
  try {
    const raw = localStorage.getItem('sd_profile_data');
    if (raw) prof = JSON.parse(raw) || {};
  } catch (_) {}
  const nameEl = document.getElementById('sidebar-user-name');
  const roleEl = document.getElementById('sidebar-user-role');
  const avatarEl = document.getElementById('sidebar-user-avatar');
  const name = (prof.name && prof.name.trim()) ? prof.name.trim() : 'សមាជិក Bostar';
  const role = (prof.role || prof.work || '').trim() || 'BostarGroup';
  if (nameEl) nameEl.textContent = name;
  if (roleEl) roleEl.textContent = role;
  if (avatarEl) {
    const customImg = (prof.photo && String(prof.photo).trim()) || (prof.avatar && prof.avatar !== 'bostar-logo.png' ? String(prof.avatar).trim() : '');
    if (customImg) {
      avatarEl.src = customImg;
    } else if (name.includes('ស្ដី') || name.includes('ស្តី')) {
      avatarEl.src = 'assets/leader-sdey-sdoeung.jpg';
    } else {
      avatarEl.src = 'assets/profile.png';
    }
  }
  if (typeof window.syncDesktopSidebarByRole === 'function') window.syncDesktopSidebarByRole();
};

window.applyDesktopLanguageUI = function () {
  const isEn = AppState.language === 'en';
  const isMgrPlus = (typeof isDesktopManagerOrAbove === 'function') ? isDesktopManagerOrAbove() : true;
  const navMap = {
    dashboard: isEn ? 'Dashboard' : 'ទំព័រដើម',
    analytics: isEn ? 'Analytics' : 'វិភាគទិន្នន័យ',
    customers: isEn ? 'Customers & Sales' : 'អតិថិជន & ការលក់',
    stock2027: isMgrPlus ? (isEn ? 'Stock & Payables' : 'គ្រប់គ្រងស្តុក & ទូទាត់') : (isEn ? 'Stock Payables' : 'ថ្លៃដើមត្រូវទូទាត់'),
    expenses: isEn ? 'Expenses' : 'ការចំណាយ',
    daily_report: isEn ? 'Daily Report' : 'របាយការណ៍ប្រចាំថ្ងៃ',
    attendance: isEn ? 'Attendance' : 'វត្តមានក្រុម',
    hierarchy: isEn ? 'Team Structure' : 'រចនាសម្ព័ន្ធក្រុម',
    learning: isEn ? 'Lessons & Docs' : 'មេរៀន & ឯកសារ',
    honors: isEn ? 'Honors' : 'កាតកិត្តិយស',
    settings: isEn ? 'Settings' : 'ការកំណត់'
  };
  document.querySelectorAll('#sidebar-nav .nav-item').forEach(btn => {
    const v = btn.dataset.view;
    const lbl = btn.querySelector('.nav-label');
    if (lbl && navMap[v]) lbl.textContent = navMap[v];
  });
  const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  setTxt('hdr-btn-order', isEn ? 'Order' : 'កុម្ម៉ង់');
  setTxt('hdr-btn-expense', isEn ? 'Expense' : 'ចំណាយ');
  setTxt('sidebar-search-label', isEn ? 'Search pages...' : 'ស្វែងរកទំព័រ...');
  const isLightNow = isResolvedLightMode();
  setTxt('header-theme-label', isLightNow ? (isEn ? 'Light' : 'ផ្ទៃភ្លឺ') : (isEn ? 'Dark' : 'ផ្ទៃងងឹត'));
  setTxt('sidebar-mobile-label', isEn ? 'Mobile Mode' : 'ទម្រង់ទូរស័ព្ទ (Mobile)');
  const flag = document.getElementById('lang-flag');
  const code = document.getElementById('lang-code');
  if (flag) flag.textContent = isEn ? '🇬🇧' : '🇰🇭';
  if (code) code.textContent = isEn ? 'EN' : 'KH';
};

window.toggleLanguage = function () {
  AppState.language = AppState.language === 'km' ? 'en' : 'km';
  try { localStorage.setItem('sd_lang', AppState.language); } catch (_) {}
  window.applyDesktopLanguageUI();
  switchView(AppState.currentView);
  ERP.showToast(AppState.language === 'en' ? 'Switched to English' : 'បានប្តូរភាសាជា ភាសាខ្មែរ', 'info');
};

// ============================================================================
// GLOBAL DATE / PERIOD FILTER & MINI CALENDAR POPOVERS
// ============================================================================
function closeAllFilterPopovers() {
  ['day', 'month', 'year', 'custom'].forEach(k => {
    const el = document.getElementById(`popover-${k}`);
    if (el) el.classList.add('hidden');
  });
}

window.toggleFilterPopover = function (kind, event) {
  if (event) event.stopPropagation();
  const target = document.getElementById(`popover-${kind}`);
  if (!target) return;
  const wasHidden = target.classList.contains('hidden');
  closeAllFilterPopovers();
  if (wasHidden) {
    if (kind === 'day') renderDayCalendarPopover(target);
    else if (kind === 'month') renderMonthPopover(target);
    else if (kind === 'year') renderYearPopover(target);
    else if (kind === 'custom') renderCustomRangePopover(target);
    target.classList.remove('hidden');
    initLucide();
  }
};

function renderDayCalendarPopover(el) {
  const y = AppState.calendarViewYear;
  const m = AppState.calendarViewMonth; // 0-11
  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  let daysHtml = '';
  for (let i = 0; i < firstDay; i++) {
    daysHtml += '<div></div>';
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isSel = AppState.periodFilter === 'day' && AppState.selectedDate === iso;
    const isToday = iso === todayIso;
    daysHtml += `<button type="button" class="cal-day ${isToday ? 'today' : ''} ${isSel ? 'selected' : ''}" onclick="selectPeriodDay('${iso}')">${d}</button>`;
  }

  el.innerHTML = `
    <div class="cal-header">
      <button type="button" class="icon-btn" style="width:28px;height:28px;" onclick="shiftCalendarMonth(-1, event)">‹</button>
      <span>ខែ${window.KH_MONTHS[m]} ${y}</span>
      <button type="button" class="icon-btn" style="width:28px;height:28px;" onclick="shiftCalendarMonth(1, event)">›</button>
    </div>
    <div class="cal-weekdays">
      <span>អា</span><span>ច</span><span>អ</span><span>ព</span><span>ព្រ</span><span>សុ</span><span>ស</span>
    </div>
    <div class="cal-grid">${daysHtml}</div>
    <div class="cal-quick-row">
      <button type="button" class="cal-quick-btn" onclick="selectQuickDay(0)"><i data-lucide="sun" style="width:13px;height:13px;vertical-align:-2px;margin-right:4px;"></i>ថ្ងៃនេះ</button>
      <button type="button" class="cal-quick-btn" onclick="selectQuickDay(-1)"><i data-lucide="moon" style="width:13px;height:13px;vertical-align:-2px;margin-right:4px;"></i>ម្សិលមិញ</button>
    </div>
  `;
  initLucide();
}

window.shiftCalendarMonth = function (delta, event) {
  if (event) event.stopPropagation();
  AppState.calendarViewMonth += delta;
  if (AppState.calendarViewMonth < 0) {
    AppState.calendarViewMonth = 11;
    AppState.calendarViewYear -= 1;
  } else if (AppState.calendarViewMonth > 11) {
    AppState.calendarViewMonth = 0;
    AppState.calendarViewYear += 1;
  }
  const el = document.getElementById('popover-day');
  if (el) renderDayCalendarPopover(el);
};

window.selectQuickDay = function (offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  selectPeriodDay(iso);
};

window.selectPeriodDay = function (iso) {
  AppState.periodFilter = 'day';
  AppState.selectedDate = iso;
  AppState.dailyReportForm.date = ERP.isoToDDMMYYYY(iso);
  closeAllFilterPopovers();
  renderCurrentView();
};

function renderMonthPopover(el) {
  const yr = String(AppState.monthPopoverYear || AppState.selectedYear || new Date().getFullYear());
  AppState.monthPopoverYear = parseInt(yr, 10);
  el.innerHTML = `
    <div class="cal-header">
      <button type="button" class="icon-btn" style="width:28px;height:28px;" onclick="shiftMonthPopoverYear(-1, event)">‹</button>
      <span>ឆ្នាំ ${yr}</span>
      <button type="button" class="icon-btn" style="width:28px;height:28px;" onclick="shiftMonthPopoverYear(1, event)">›</button>
    </div>
    <div class="month-grid">
      ${window.KH_MONTHS.map((name, i) => {
        const num = String(i + 1).padStart(2, '0');
        const key = `${yr}-${num}`;
        const active = AppState.periodFilter === 'month' && AppState.selectedMonthKey === key;
        return `<button type="button" class="month-btn ${active ? 'active' : ''}" onclick="selectPeriodMonth('${key}')"><span class="mono" style="font-size:10px;opacity:0.7;display:block;">${num}</span>${name}</button>`;
      }).join('')}
    </div>
  `;
}

window.shiftMonthPopoverYear = function (delta, event) {
  if (event) event.stopPropagation();
  const base = parseInt(AppState.monthPopoverYear || AppState.selectedYear || new Date().getFullYear(), 10);
  AppState.monthPopoverYear = base + delta;
  const el = document.getElementById('popover-month');
  if (el) renderMonthPopover(el);
};

window.selectPeriodMonth = function (monthKey) {
  AppState.periodFilter = 'month';
  AppState.selectedMonthKey = monthKey;
  AppState.selectedYear = monthKey.split('-')[0];
  closeAllFilterPopovers();
  renderCurrentView();
};

function renderYearPopover(el) {
  const maxYr = Math.max(2030, new Date().getFullYear() + 2);
  const years = [];
  for (let y = 2025; y <= maxYr; y++) years.push(String(y));
  el.innerHTML = `
    <div style="font-size:12.5px;font-weight:800;margin-bottom:10px;text-align:center;">ជ្រើសរើសឆ្នាំ</div>
    <div class="grid-2" style="gap:8px;">
      ${years.map(y => {
        const active = AppState.periodFilter === 'year' && AppState.selectedYear === y;
        return `<button type="button" class="month-btn mono ${active ? 'active' : ''}" onclick="selectPeriodYear('${y}')">${y}</button>`;
      }).join('')}
    </div>
  `;
}

window.selectPeriodYear = function (yr) {
  AppState.periodFilter = 'year';
  AppState.selectedYear = yr;
  closeAllFilterPopovers();
  renderCurrentView();
};

let desktopCustomRangeState = {
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(), // 0-11
  draftStart: '',
  draftEnd: '',
  step: 'start',
  initializedOpen: false
};

function renderCustomRangePopover(el, keepDraft = false) {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (!keepDraft) {
    desktopCustomRangeState.draftStart = AppState.customStart || todayIso;
    desktopCustomRangeState.draftEnd = AppState.customEnd || desktopCustomRangeState.draftStart;
    const anchor = desktopCustomRangeState.draftEnd || desktopCustomRangeState.draftStart || todayIso;
    const parts = anchor.split('-');
    desktopCustomRangeState.calYear = parseInt(parts[0], 10);
    desktopCustomRangeState.calMonth = parseInt(parts[1], 10) - 1;
    desktopCustomRangeState.step = 'start';
  }

  const y = desktopCustomRangeState.calYear;
  const m = desktopCustomRangeState.calMonth;
  const sIso = desktopCustomRangeState.draftStart;
  const eIso = desktopCustomRangeState.draftEnd;
  const step = desktopCustomRangeState.step;

  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  let daysHtml = '';
  for (let i = 0; i < firstDay; i++) daysHtml += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isStartOrEnd = (sIso && iso === sIso) || (eIso && iso === eIso);
    const isInRange = sIso && eIso && iso > sIso && iso < eIso;
    const isToday = iso === todayIso;
    const midStyle = isInRange ? 'background:var(--orange-soft);color:var(--orange-text);border-radius:8px;font-weight:700;' : '';
    daysHtml += `<button type="button" class="cal-day ${isToday && !isStartOrEnd && !isInRange ? 'today' : ''} ${isStartOrEnd ? 'selected' : ''}" style="${midStyle}" onclick="selectDesktopCustomRangeDay('${iso}', event)">${d}</button>`;
  }

  const sDisp = sIso ? ERP.isoToDDMMYYYY(sIso) : 'រើសថ្ងៃ...';
  const eDisp = eIso ? ERP.isoToDDMMYYYY(eIso) : 'រើសថ្ងៃបញ្ចប់...';

  el.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:6px;padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid var(--border-subtle);">
      <button type="button" onclick="setDesktopCustomRangeStep('start', event)" style="text-align:left;padding:6px 8px;border-radius:10px;cursor:pointer;background:${step === 'start' ? 'var(--orange-soft)' : 'var(--bg-subtle)'};border:1px solid ${step === 'start' ? 'var(--orange-border)' : 'var(--border-subtle)'};">
        <span style="display:block;font-size:10px;font-weight:700;color:${step === 'start' ? 'var(--orange-text)' : 'var(--text-muted)'};">ចាប់ពីថ្ងៃទី</span>
        <span class="mono" style="display:block;font-size:11.5px;font-weight:800;color:var(--text-primary);">${sDisp}</span>
      </button>
      <span style="color:var(--orange-text);font-weight:800;font-size:12px;">→</span>
      <button type="button" onclick="setDesktopCustomRangeStep('end', event)" style="text-align:left;padding:6px 8px;border-radius:10px;cursor:pointer;background:${step === 'end' ? 'var(--orange-soft)' : 'var(--bg-subtle)'};border:1px solid ${step === 'end' ? 'var(--orange-border)' : 'var(--border-subtle)'};">
        <span style="display:block;font-size:10px;font-weight:700;color:${step === 'end' ? 'var(--orange-text)' : 'var(--text-muted)'};">ដល់ថ្ងៃទី</span>
        <span class="mono" style="display:block;font-size:11.5px;font-weight:800;color:${eIso ? 'var(--text-primary)' : 'var(--orange-text)'};">${eDisp}</span>
      </button>
    </div>
    <div class="cal-header">
      <button type="button" class="icon-btn" style="width:28px;height:28px;" onclick="shiftDesktopCustomMonth(-1, event)">‹</button>
      <span>ខែ${window.KH_MONTHS[m]} ${y}</span>
      <button type="button" class="icon-btn" style="width:28px;height:28px;" onclick="shiftDesktopCustomMonth(1, event)">›</button>
    </div>
    <div class="cal-weekdays">
      <span>អា</span><span>ច</span><span>អ</span><span>ព</span><span>ព្រ</span><span>សុ</span><span>ស</span>
    </div>
    <div class="cal-grid">${daysHtml}</div>
    <div style="display:flex;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border-subtle);">
      <button type="button" class="header-btn" style="flex:1;justify-content:center;" onclick="closeAllFilterPopovers()">បោះបង់</button>
      <button type="button" class="header-btn primary" style="flex:1;justify-content:center;" onclick="applyCustomPeriodRange()">យល់ព្រម</button>
    </div>
  `;
}

window.setDesktopCustomRangeStep = function (step, event) {
  if (event) event.stopPropagation();
  desktopCustomRangeState.step = step;
  const iso = step === 'start' ? desktopCustomRangeState.draftStart : desktopCustomRangeState.draftEnd;
  if (iso && iso.includes('-')) {
    const p = iso.split('-');
    desktopCustomRangeState.calYear = parseInt(p[0], 10);
    desktopCustomRangeState.calMonth = parseInt(p[1], 10) - 1;
  }
  const el = document.getElementById('popover-custom');
  if (el) renderCustomRangePopover(el, true);
};

window.shiftDesktopCustomMonth = function (delta, event) {
  if (event) event.stopPropagation();
  desktopCustomRangeState.calMonth += delta;
  if (desktopCustomRangeState.calMonth < 0) {
    desktopCustomRangeState.calMonth = 11;
    desktopCustomRangeState.calYear -= 1;
  } else if (desktopCustomRangeState.calMonth > 11) {
    desktopCustomRangeState.calMonth = 0;
    desktopCustomRangeState.calYear += 1;
  }
  const el = document.getElementById('popover-custom');
  if (el) renderCustomRangePopover(el, true);
};

window.selectDesktopCustomRangeDay = function (iso, event) {
  if (event) event.stopPropagation();
  if (desktopCustomRangeState.step === 'start' || !desktopCustomRangeState.draftStart) {
    desktopCustomRangeState.draftStart = iso;
    desktopCustomRangeState.draftEnd = '';
    desktopCustomRangeState.step = 'end';
  } else {
    if (iso < desktopCustomRangeState.draftStart) {
      desktopCustomRangeState.draftEnd = desktopCustomRangeState.draftStart;
      desktopCustomRangeState.draftStart = iso;
    } else {
      desktopCustomRangeState.draftEnd = iso;
    }
    desktopCustomRangeState.step = 'start';
  }
  const el = document.getElementById('popover-custom');
  if (el) renderCustomRangePopover(el, true);
};

window.applyCustomPeriodRange = function () {
  const s = desktopCustomRangeState.draftStart;
  const e = desktopCustomRangeState.draftEnd || s;
  if (!s) return;
  AppState.periodFilter = 'custom';
  AppState.customStart = s <= e ? s : e;
  AppState.customEnd = s <= e ? e : s;
  closeAllFilterPopovers();
  renderCurrentView();
};

function updateFilterBarUI() {
  const pf = AppState.periodFilter;
  ['day', 'month', 'year', 'custom'].forEach(k => {
    const btn = document.getElementById(`filter-btn-${k}`);
    if (btn) btn.classList.toggle('active', pf === k);
  });

  const dayLbl = document.getElementById('filter-day-label');
  if (dayLbl) {
    dayLbl.textContent = pf === 'day' ? `ថ្ងៃទី ${ERP.isoToDDMMYYYY(AppState.selectedDate)}` : 'ថ្ងៃទី';
  }

  const moLbl = document.getElementById('filter-month-label');
  if (moLbl) {
    if (pf === 'month') {
      const [yr, mo] = AppState.selectedMonthKey.split('-');
      moLbl.textContent = `ខែ${window.KH_MONTHS[parseInt(mo, 10) - 1] || mo} ${yr}`;
    } else {
      moLbl.textContent = 'ខែ';
    }
  }

  const yrLbl = document.getElementById('filter-year-label');
  if (yrLbl) yrLbl.textContent = pf === 'year' ? `ឆ្នាំ ${AppState.selectedYear}` : 'ឆ្នាំ';

  const cuLbl = document.getElementById('filter-custom-label');
  if (cuLbl) {
    cuLbl.textContent = pf === 'custom'
      ? `${ERP.isoToDDMMYYYY(AppState.customStart)} ➔ ${ERP.isoToDDMMYYYY(AppState.customEnd)}`
      : 'ជ្រើសរើស';
  }
}

// ============================================================================
// GOOGLE SHEETS LIVE SYNC STATUS
// ============================================================================
function updateSyncIndicator(ds) {
  const dot = document.getElementById('sync-status-dot');
  const txt = document.getElementById('sync-status-text');
  const icon = document.getElementById('sync-icon');

  if (ds.isLoading) {
    if (dot) dot.className = 'sync-dot loading';
    if (txt) txt.textContent = 'កំពុងទាញទិន្នន័យពី Google Sheet...';
    if (icon) icon.classList.add('spin');
  } else if (ds.error) {
    if (dot) dot.className = 'sync-dot error';
    if (txt) txt.textContent = ds.error;
    if (icon) icon.classList.remove('spin');
  } else {
    if (dot) dot.className = 'sync-dot';
    const count = (ds.data && ds.data.personalSales) ? ds.data.personalSales.length : 0;
    const tStr = ds.lastFetched ? ds.lastFetched.toLocaleTimeString('km-KH', { hour: '2-digit', minute: '2-digit' }) : 'រួចរាល់';
    if (txt) txt.textContent = `Sync ជោគជ័យ (${ERP.fmtInt(count)} កុម្ម៉ង់ • ${tStr})`;
    if (icon) icon.classList.remove('spin');
  }
}

window.triggerGlobalSync = async function () {
  await DataService.fetchData(false, true);
  if (AppState.currentView === 'stock2027' && window.Stock2027Desktop && typeof Stock2027Desktop.refreshData === 'function') {
    Stock2027Desktop.refreshData();
  }
  if (!DataService.error) {
    ERP.showToast('បានទាញទិន្នន័យថ្មីពី Google Sheet រួចរាល់ ✓', 'success');
  } else {
    ERP.showToast(DataService.error, 'error');
  }
};

// ============================================================================
// UNIVERSAL MODAL & SPOTLIGHT SEARCH (⌘K)
// ============================================================================
window.openErpModal = function (titleHtml, bodyHtml) {
  const modal = document.getElementById('erp-modal');
  const title = document.getElementById('erp-modal-title');
  const body = document.getElementById('erp-modal-body');
  if (!modal || !title || !body) return;
  title.innerHTML = titleHtml;
  body.innerHTML = bodyHtml;
  modal.classList.remove('hidden');
  initLucide();
};

window.closeErpModal = function () {
  const modal = document.getElementById('erp-modal');
  if (modal) modal.classList.add('hidden');
};

window.openSpotlightModal = function () {
  const m = document.getElementById('spotlight-modal');
  const inp = document.getElementById('spotlight-input');
  if (!m) return;
  m.classList.remove('hidden');
  if (inp) {
    inp.value = '';
    setTimeout(() => inp.focus(), 30);
  }
  handleSpotlightInput('');
};

window.closeSpotlightModal = function () {
  const m = document.getElementById('spotlight-modal');
  if (m) m.classList.add('hidden');
};

window.handleSpotlightInput = function (query) {
  const box = document.getElementById('spotlight-results');
  if (!box) return;
  const q = (query || '').trim().toLowerCase();
  const isMgrPlus = (typeof isDesktopManagerOrAbove === 'function') ? isDesktopManagerOrAbove() : true;

  const quickPages = [
    { view: 'dashboard', badge: 'ផ្ទាំង', badgeCls: 'blue', title: 'ទំព័រដើម (Executive Dashboard)', sub: 'ទិដ្ឋភាពរួម លក់ ចំណេញ & ស្ថានភាពសាច់ប្រាក់', right: '↵', keys: 'dashboard home ទំព័រដើម' },
    { view: 'stock2027', badge: 'ស្តុក', badgeCls: 'orange', title: isMgrPlus ? 'គ្រប់គ្រងស្តុក & ទូទាត់' : 'ថ្លៃដើមត្រូវទូទាត់', sub: 'ថ្លៃដើមតាមវគ្គ ៤ ថ្ងៃ & វិក្កយបត្រ PDF', right: '↵', keys: 'stock 2027 invoice គ្រប់គ្រងស្តុក ថ្លៃដើម វគ្គ វិក្កយបត្រ' },
    { view: 'customers', badge: 'លក់', badgeCls: 'emerald', title: 'អតិថិជន & ការលក់', sub: 'បញ្ជីការកុម្ម៉ង់ និងព័ត៌មានអតិថិជន', right: '↵', keys: 'customers sales order អតិថិជន លក់ កុម្ម៉ង់' },
    { view: 'analytics', badge: 'វិភាគ', badgeCls: 'gold', title: 'វិភាគទិន្នន័យ', sub: 'ក្រាហ្វិក និងស្ថិតិប្រចាំខែ (មករា–ធ្នូ)', right: '↵', keys: 'analytics chart វិភាគ ក្រាហ្វិក' },
    { view: 'attendance', badge: 'វត្តមាន', badgeCls: 'blue', title: 'វត្តមានក្រុម', sub: 'Check-in / Check-out ប្រចាំថ្ងៃ', right: '↵', keys: 'attendance checkin វត្តមាន' },
    { view: 'hierarchy', badge: 'ក្រុម', badgeCls: 'emerald', title: 'រចនាសម្ព័ន្ធក្រុម', sub: 'តារាង Manager, Leader & សមាជិក', right: '↵', keys: 'hierarchy team រចនាសម្ព័ន្ធ ក្រុម សមាជិក' },
    { view: 'expenses', badge: 'ចំណាយ', badgeCls: 'rose', title: 'ការចំណាយ', sub: 'តារាងចំណាយជាក់ស្តែង', right: '↵', keys: 'expenses ចំណាយ' }
  ];

  if (!q) {
    window._lastSpotlightResults = quickPages;
    box.innerHTML = quickPages.map((r, i) => `
      <div class="spotlight-item" onclick="executeSpotlightResult(${i})">
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="badge ${r.badgeCls}">${r.badge}</span>
            <strong style="font-size:13px;" class="truncate">${ERP.escapeHtml(r.title)}</strong>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${ERP.escapeHtml(r.sub)}</div>
        </div>
        <strong class="mono" style="font-size:12px;color:var(--text-muted);flex-shrink:0;">${ERP.escapeHtml(r.right)}</strong>
      </div>
    `).join('');
    return;
  }

  const data = DataService.data || {};
  const results = [];

  // 1. Matching Pages / Views
  quickPages.forEach(p => {
    if (p.title.toLowerCase().includes(q) || p.keys.toLowerCase().includes(q)) {
      results.push(p);
    }
  });

  // 2. Matching Team Members / Leaders / Managers
  const h = data.teamHierarchy || {};
  const seenMembers = new Set();
  [...(h.managers || []), ...(h.leaders || []), ...(h.members || [])].forEach(m => {
    const nm = String(m.km || m.name || '').trim();
    const en = String(m.en || '').trim();
    if (!nm || seenMembers.has(nm)) return;
    if (nm.toLowerCase().includes(q) || en.toLowerCase().includes(q) || String(m.id || '').toLowerCase().includes(q)) {
      seenMembers.add(nm);
      results.push({
        view: 'stock2027',
        badge: 'សមាជិក',
        badgeCls: 'orange',
        title: nm,
        sub: `${m.leader ? `ក្រុម: ${m.leader}` : (m.role || 'BostarGroup')}${en ? ` • ${en}` : ''}`,
        right: 'ស្តុក ↵'
      });
    }
  });

  // 3. Matching Customers & Orders (auto-fills Customers search!)
  (data.personalSales || []).forEach(s => {
    if (
      (s.customer || '').toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q) ||
      (s.orderId || '').toLowerCase().includes(q) ||
      (s.location || '').toLowerCase().includes(q)
    ) {
      results.push({
        view: 'customers',
        searchPrefill: s.orderId || s.customer || '',
        badge: 'ការលក់',
        badgeCls: 'emerald',
        title: `${s.customer || 'អតិថិជន'} ${s.orderId ? `(${s.orderId})` : ''}`,
        sub: `${s.date || ''} • ${s.phone || '—'} • ${s.location || '—'}`,
        right: ERP.fmtUSD(s.totalAmount || 0)
      });
    }
  });

  // 4. Matching Expenses
  (data.expenses || []).forEach(e => {
    if ((e.description || '').toLowerCase().includes(q) || (e.category || '').toLowerCase().includes(q)) {
      results.push({
        view: 'expenses',
        badge: 'ចំណាយ',
        badgeCls: 'rose',
        title: e.description || e.category,
        sub: `${e.date} • ${e.category}`,
        right: ERP.fmtUSD(e.amount)
      });
    }
  });

  if (!results.length) {
    window._lastSpotlightResults = [];
    box.innerHTML = '<div class="spotlight-empty">រកមិនឃើញទិន្នន័យដែលត្រូវនឹងពាក្យគន្លឹះនេះទេ</div>';
    return;
  }

  const sliced = results.slice(0, 25);
  window._lastSpotlightResults = sliced;
  box.innerHTML = sliced.map((r, i) => `
    <div class="spotlight-item" onclick="executeSpotlightResult(${i})">
      <div style="min-width:0;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="badge ${r.badgeCls}">${r.badge}</span>
          <strong style="font-size:13px;" class="truncate">${ERP.escapeHtml(r.title)}</strong>
        </div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${ERP.escapeHtml(r.sub)}</div>
      </div>
      <strong class="mono" style="font-size:13px;flex-shrink:0;">${ERP.escapeHtml(r.right)}</strong>
    </div>
  `).join('');
};

window.executeSpotlightResult = function (idx) {
  const list = window._lastSpotlightResults || [];
  const item = list[idx];
  if (!item) return;
  closeSpotlightModal();
  if (item.view === 'customers' && item.searchPrefill) {
    AppState.customersSearch = item.searchPrefill;
  }
  switchView(item.view);
};

document.addEventListener('keydown', (e) => {
  const m = document.getElementById('spotlight-modal');
  if (e.key === 'Enter' && m && !m.classList.contains('hidden')) {
    if (window._lastSpotlightResults && window._lastSpotlightResults.length > 0) {
      e.preventDefault();
      executeSpotlightResult(0);
    }
  }
});

// ============================================================================
// BOOTSTRAP
// ============================================================================
document.addEventListener('click', (e) => {
  if (!e.target.closest('.filter-dropdown-wrap')) {
    closeAllFilterPopovers();
  }
  const th = e.target.closest('.erp-table thead th');
  if (th) {
    const table = th.closest('table');
    const tbody = table && table.querySelector('tbody');
    if (!tbody) return;
    const rows = Array.from(tbody.querySelectorAll('tr')).filter(r => !r.querySelector('.empty-state') && !r.dataset.noSort);
    if (rows.length < 2) return;
    const idx = Array.from(th.parentNode.children).indexOf(th);
    const asc = th.dataset.sortDir !== 'asc';
    Array.from(th.parentNode.children).forEach(h => { delete h.dataset.sortDir; h.classList.remove('sort-asc', 'sort-desc'); });
    th.dataset.sortDir = asc ? 'asc' : 'desc';
    th.classList.add(asc ? 'sort-asc' : 'sort-desc');
    const parseVal = (cell) => {
      const txt = (cell ? cell.textContent : '').trim();
      const numStr = txt.replace(/[$,៛,\s%]/g, '');
      if (numStr !== '' && !isNaN(Number(numStr))) return { isNum: true, v: Number(numStr) };
      return { isNum: false, v: txt.toLowerCase() };
    };
    rows.sort((a, b) => {
      const av = parseVal(a.children[idx]);
      const bv = parseVal(b.children[idx]);
      if (av.isNum && bv.isNum) return asc ? av.v - bv.v : bv.v - av.v;
      return asc ? String(av.v).localeCompare(String(bv.v)) : String(bv.v).localeCompare(String(av.v));
    });
    rows.forEach(r => tbody.appendChild(r));
  }
});

if (window.ERP) {
  window.ERP.exportTableCsv = function (fileName, tableSelector = '.erp-table') {
    const table = document.querySelector(tableSelector);
    if (!table) {
      if (typeof ERP.showToast === 'function') ERP.showToast('មិនមានតារាងសម្រាប់ទាញយកទេ', 'error');
      return;
    }
    const esc = (s) => `"${String(s || '').replace(/\s+/g, ' ').trim().replace(/"/g, '""')}"`;
    const lines = [];
    const ths = Array.from(table.querySelectorAll('thead th')).map(th => esc(th.textContent));
    if (ths.length) lines.push(ths.join(','));
    const trs = Array.from(table.querySelectorAll('tbody tr')).filter(r => !r.querySelector('.empty-state'));
    if (trs.length === 0) {
      if (typeof ERP.showToast === 'function') ERP.showToast('មិនមានទិន្នន័យសម្រាប់ Export ទេ', 'error');
      return;
    }
    trs.forEach(tr => {
      const tds = Array.from(tr.children).map(td => esc(td.textContent));
      lines.push(tds.join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${String(fileName || 'BOSTAR_EXPORT').replace(/\.csv$/i, '')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (typeof ERP.showToast === 'function') ERP.showToast(`បានទាញយក ${a.download} (${trs.length} ជួរ) រួចរាល់!`, 'success');
  };
}

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSpotlightModal();
  } else if (e.key === 'Escape') {
    closeSpotlightModal();
    closeErpModal();
    closeAllFilterPopovers();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  initGlassySidebar();
  if (typeof window.syncDesktopProfileBadge === 'function') window.syncDesktopProfileBadge();
  if (typeof window.syncDesktopSidebarByRole === 'function') window.syncDesktopSidebarByRole();
  if (typeof window.applyDesktopLanguageUI === 'function') window.applyDesktopLanguageUI();
  initLucide();

  let hasAutoJumpedPeriod = false;
  DataService.subscribe((ds) => {
    if (!hasAutoJumpedPeriod && ds.data && Array.isArray(ds.data.personalSales) && ds.data.personalSales.length > 0) {
      hasAutoJumpedPeriod = true;
      const inCurrent = ds.data.personalSales.filter(s => ERP.matchesPeriod(s.isoDate));
      if (inCurrent.length === 0) {
        const latest = ERP.sortZA(ds.data.personalSales)[0];
        if (latest && latest.isoDate && latest.isoDate.length >= 7) {
          AppState.periodFilter = 'month';
          AppState.selectedMonthKey = latest.isoDate.slice(0, 7);
          AppState.selectedYear = latest.isoDate.slice(0, 4);
          AppState.selectedDate = latest.isoDate;
        }
      }
    }
    updateSyncIndicator(ds);
    if (typeof window.syncDesktopSidebarByRole === 'function') window.syncDesktopSidebarByRole();
    renderCurrentView();
  });

  switchView('dashboard');
  DataService.fetchData(false, false);

  // Desktop Offline / Online Status Indicator
  let netHideTimer = null;
  function syncErpNetworkBanner(reconnected) {
    const bar = document.getElementById('erp-network-banner');
    const txt = document.getElementById('erp-network-text');
    if (!bar || !txt) return;
    if (netHideTimer) { clearTimeout(netHideTimer); netHideTimer = null; }
    if (navigator.onLine === false) {
      bar.classList.remove('hidden', 'is-online');
      bar.style.display = 'flex';
      txt.textContent = 'គ្មានការភ្ជាប់អ៊ីនធឺណិត · កំពុងបង្ហាញទិន្នន័យចុងក្រោយ';
    } else if (reconnected) {
      bar.classList.remove('hidden');
      bar.classList.add('is-online');
      bar.style.display = 'flex';
      txt.textContent = 'ភ្ជាប់អ៊ីនធឺណិតឡើងវិញហើយ · កំពុងទាញទិន្នន័យថ្មី...';
      netHideTimer = setTimeout(() => {
        bar.classList.add('hidden');
        bar.style.display = 'none';
      }, 2400);
    } else {
      bar.classList.add('hidden');
      bar.style.display = 'none';
    }
  }
  window.addEventListener('offline', () => syncErpNetworkBanner(false));
  window.addEventListener('online', () => {
    syncErpNetworkBanner(true);
    DataService.fetchData(false, false);
  });
  syncErpNetworkBanner(false);
});
