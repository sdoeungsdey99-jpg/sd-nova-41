/**
 * View 1: Executive Dashboard (ផ្ទាំងទិន្នន័យថ្នាក់ដឹកនាំ)
 */

window.Views = window.Views || {};

window.Views.dashboard = function () {
  const data = DataService.data || {};
  const sales = (data.personalSales || []).filter(s => ERP.matchesPeriod(s.isoDate));
  const expenses = (data.expenses || []).filter(e => ERP.matchesPeriod(e.isoDate));
  const bank = data.bank || {};
  const net = bank.netCashPosition || {};
  const accounts = bank.accounts || [];
  const payables = bank.payables || [];
  // Single Source of Truth: Pull Pending COD 100% from Personal Sales (never mix Bank tab)
  const validPendingStatuses = ['បានដាក់ការកុម្ម៉ង់', 'បានដាក់ការកុម្មង់', 'បានរៀបចំ', 'ដល់អតិថិជន 1st', 'ដល់អតិថិជន 2nd', 'ដល់អតិថិជន 3rd', 'មិនទាន់ទូទាត់'];
  const pendingCod = (data.personalSales || [])
    .filter(o => {
      const delivL = String(o.deliveryMethod || '').toLowerCase();
      if ((delivL.includes('thai') || delivL.includes('ថៃ')) && (delivL.includes('❌') || delivL.includes('no cod') || delivL.includes('មិន'))) return false;
      const st = String(o.codStatus || '').trim();
      if (!st || st.includes('បានទូទាត់') || st.includes('Canceled') || st.includes('ហ្វ្រី') || st.toLowerCase().includes('free')) return false;
      return validPendingStatuses.some(v => st.includes(v));
    })
    .map(o => ({
      date: o.date || '',
      customer: o.customer || 'អតិថិជន',
      carrier: o.deliveryMethod || 'COD',
      qtyBoxes: `${o.totalBoxQty || 1} ប្រអប់`,
      amount: Number(o.totalAmount) || 0,
      status: o.codStatus || ''
    }));
  const teamLeaders = data.teamLeaders || [];

  const totalBoxes = sales.reduce((sum, s) => sum + (s.totalBoxQty || 0), 0);
  const totalRevenue = sales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
  const totalProfit = sales.reduce((sum, s) => sum + (s.profit || 0), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const periodLabel = ERP.getActivePeriodLabel();

  // Smart Executive Pulse Metrics (Live Current 4-Day Cycle Stock Cost + Today Attendance)
  const cycleDef = (window.BostarCore && typeof window.BostarCore.getCurrentCycleDefaults === 'function')
    ? window.BostarCore.getCurrentCycleDefaults()
    : (() => {
        const now = new Date();
        const y = now.getFullYear();
        return { year: y, month: now.getMonth() + 1, cycle: y >= 2027 ? Math.min(8, Math.floor((now.getDate() - 1) / 4) + 1) : Math.min(6, Math.floor((now.getDate() - 1) / 5) + 1) };
      })();
  const cycleBounds = (window.BostarCore && typeof window.BostarCore.get4DayCycleBoundsMethod1 === 'function')
    ? window.BostarCore.get4DayCycleBoundsMethod1(cycleDef.year, cycleDef.month, cycleDef.cycle)
    : { startDay: 1, endDay: 4, label: `វគ្គ ${cycleDef.cycle}` };
  const cycleShortLabel = `វគ្គ ${cycleDef.cycle} (${String(cycleBounds.startDay).padStart(2, '0')}-${String(cycleBounds.endDay).padStart(2, '0')}/${String(cycleDef.month).padStart(2, '0')})`;

  const isMgrPlus = (typeof isDesktopManagerOrAbove === 'function') ? isDesktopManagerOrAbove() : false;
  const masterSales = Array.isArray(DataService.masterDataSalesCache) && DataService.masterDataSalesCache.length > 0
    ? DataService.masterDataSalesCache
    : null;
  if (!masterSales && !window._desktopDashCycleFetching && typeof DataService.getMasterDataSales === 'function') {
    window._desktopDashCycleFetching = true;
    DataService.getMasterDataSales(false).then(() => {
      window._desktopDashCycleFetching = false;
      if (AppState.currentView === 'dashboard') ERP.renderCurrentView();
    }).catch(() => { window._desktopDashCycleFetching = false; });
  }

  const cleanDashName = (s) => String(s || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/្ត/g, '្ដ')
    .replace(/^\d+\s*/g, '')
    .replace(/^(លោកគ្រូ|អ្នកគ្រូ|លោក|កញ្ញា)\s+/g, '')
    .trim()
    .toLowerCase();

  let dashProfName = '';
  try {
    const rawProf = localStorage.getItem('sd_profile_data');
    if (rawProf) {
      const parsedProf = JSON.parse(rawProf);
      if (parsedProf && parsedProf.name && parsedProf.name !== 'សមាជិក Bostar') {
        dashProfName = String(parsedProf.name).trim();
      }
    }
  } catch (_) {}
  const myCleanDash = cleanDashName(dashProfName);

  let scopedTeamSet = null;
  if (masterSales && isMgrPlus) {
    const hier = data.teamHierarchy || {};
    const hLeaders = Array.isArray(hier.leaders) ? hier.leaders : [];
    const hMembers = Array.isArray(hier.members) ? hier.members : [];
    const hManagers = Array.isArray(hier.managers) ? hier.managers : [];
    const selectedMgrRaw = (window.Stock2027State && window.Stock2027State.selectedLeader)
      || (() => {
        if (myCleanDash) {
          const matchedMgr = hManagers.find(m => {
            const mc = cleanDashName(m.km || m.name);
            return mc && (mc === myCleanDash || mc.includes(myCleanDash) || myCleanDash.includes(mc));
          });
          if (matchedMgr) return matchedMgr.km || matchedMgr.name;
        }
        return (hManagers[0] && (hManagers[0].km || hManagers[0].name)) || dashProfName || '';
      })();
    const targetMgrClean = cleanDashName(selectedMgrRaw);
    if (targetMgrClean) {
      scopedTeamSet = new Set([targetMgrClean]);
      const myLeads = hLeaders.filter(l => cleanDashName(l.manager) === targetMgrClean || cleanDashName(l.km) === targetMgrClean);
      const lCleans = myLeads.map(l => cleanDashName(l.km)).filter(Boolean);
      lCleans.forEach(c => scopedTeamSet.add(c));
      hMembers.forEach(m => {
        const ml = cleanDashName(m.leader);
        if (ml === targetMgrClean || lCleans.includes(ml)) {
          const mc = cleanDashName(m.km);
          if (mc) scopedTeamSet.add(mc);
        }
      });
    }
  }

  const cycleSource = masterSales || (data.personalSales || []);
  const currentCycleStockCost = cycleSource.reduce((sum, o) => {
    const iso = String(o.isoDate || '').trim();
    if (!iso || iso.length < 10) return sum;
    if (Number(iso.slice(0, 4)) !== cycleDef.year || Number(iso.slice(5, 7)) !== cycleDef.month) return sum;
    const od = Number(iso.slice(8, 10));
    if (od < cycleBounds.startDay || od > cycleBounds.endDay) return sum;
    if (o.isReward || o.isReturn || (o.note && (o.note.includes('រង្វាន់') || o.note.includes('ត្រឡប់') || o.note.includes('ថ្នាំចាស់')))) return sum;
    if (masterSales) {
      const sellerClean = cleanDashName(o.seller);
      if (!sellerClean) return sum;
      if (isMgrPlus) {
        if (scopedTeamSet && scopedTeamSet.size > 0 && !scopedTeamSet.has(sellerClean)) return sum;
      } else {
        if (!myCleanDash || (sellerClean !== myCleanDash && !sellerClean.includes(myCleanDash) && !myCleanDash.includes(sellerClean))) return sum;
      }
    }
    const std = (Number(o.qtyYL) || 0) + (Number(o.qtyYLP) || 0) + (Number(o.qtyKN) || 0) + (Number(o.qtyPDO) || 0) + (Number(o.qtySG) || 0);
    const emmi = Number(o.qtyEmmi) || 0;
    return sum + (std * 24) + (emmi * 19);
  }, 0);

  const _nowLocal = new Date();
  const todayIso = `${_nowLocal.getFullYear()}-${String(_nowLocal.getMonth() + 1).padStart(2, '0')}-${String(_nowLocal.getDate()).padStart(2, '0')}`;
  const todayAttCount = (data.attendance || []).filter(a => String(a.isoDate || '') === todayIso).length;
  const codTotalAmt = pendingCod.reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // Box 3: Gross Profit ↔ Net Result (subtract Boost when period is Month or Year, matching Mobile)
  const canToggleProfit = (AppState.periodFilter === 'month' || AppState.periodFilter === 'year');
  const isNetResultMode = canToggleProfit && Boolean(AppState.profitNetBoostMode);
  let activeBoostForPeriod = 0;
  if (canToggleProfit) {
    const adsMap = data.adsPaymentsByMonth || {};
    const hasAdsTab = Object.keys(adsMap).length > 0;
    const legacyBoost = data.boostByMonth || {};
    if (AppState.periodFilter === 'month' && AppState.selectedMonthKey) {
      const [yStr, mStr] = String(AppState.selectedMonthKey).split('-');
      const mNum = parseInt(mStr, 10);
      activeBoostForPeriod = hasAdsTab
        ? (Number(adsMap[AppState.selectedMonthKey]) || 0)
        : (yStr === '2026' ? (Number(legacyBoost[mNum]) || 0) : 0);
    } else if (AppState.periodFilter === 'year' && AppState.selectedYear) {
      const yrPrefix = `${AppState.selectedYear}-`;
      activeBoostForPeriod = hasAdsTab
        ? Object.keys(adsMap).filter(k => k.startsWith(yrPrefix)).reduce((s, k) => s + (Number(adsMap[k]) || 0), 0)
        : (String(AppState.selectedYear) === '2026' ? Object.values(legacyBoost).reduce((s, v) => s + (Number(v) || 0), 0) : 0);
    }
  }
  const displayedProfit = isNetResultMode ? (totalProfit - activeBoostForPeriod) : totalProfit;
  const profitCardTitle = isNetResultMode ? 'លទ្ធផលសម្រេច (ដក Boost)' : 'ចំណេញដុល (Gross Profit)';
  const hasConnectedSheet = Boolean(window.DataService && typeof DataService.getActiveSheetId === 'function' && DataService.getActiveSheetId());

  // Month-over-Month Growth Badges (when viewing a specific month)
  let momBoxesBadge = '', momRevBadge = '', momProfBadge = '', momExpBadge = '';
  if (AppState.periodFilter === 'month' && AppState.selectedMonthKey && AppState.selectedMonthKey.includes('-')) {
    const [cy, cm] = AppState.selectedMonthKey.split('-').map(Number);
    const py = cm === 1 ? cy - 1 : cy;
    const pm = cm === 1 ? 12 : cm - 1;
    const prevKey = `${py}-${String(pm).padStart(2, '0')}`;
    const prevSales = (data.personalSales || []).filter(s => String(s.isoDate || '').startsWith(prevKey));
    const prevExp = (data.expenses || []).filter(e => String(e.isoDate || '').startsWith(prevKey));
    const fmtDelta = (cur, prev, invertGood = false) => {
      if (!prev || prev <= 0) return '';
      const pct = ((cur - prev) / prev) * 100;
      const up = pct >= 0;
      const good = invertGood ? !up : up;
      const cls = good ? 'emerald' : 'rose';
      return `<span class="badge ${cls}" style="margin-left:6px;">${up ? '+' : ''}${pct.toFixed(1)}% vs ខែមុន</span>`;
    };
    momBoxesBadge = fmtDelta(totalBoxes, prevSales.reduce((s, r) => s + (r.totalBoxQty || 0), 0));
    momRevBadge = fmtDelta(totalRevenue, prevSales.reduce((s, r) => s + (r.totalAmount || 0), 0));
    momProfBadge = fmtDelta(totalProfit, prevSales.reduce((s, r) => s + (r.profit || 0), 0));
    momExpBadge = fmtDelta(totalExpenses, prevExp.reduce((s, r) => s + (r.amount || 0), 0), true);
  }

  const _mNow = _nowLocal.getMonth() + 1;
  const _dNow = _nowLocal.getDate();
  const _isXmas = (_mNow === 12 && _dNow >= 24 && _dNow <= 26);
  const _isNewYear = ((_mNow === 12 && _dNow === 31) || (_mNow === 1 && _dNow <= 2));
  const desktopSeasonalHtml = (_isXmas || _isNewYear) ? (() => {
    const flakes = Array.from({ length: 18 }, (_, i) => {
      const left = ((i * 37 + 7) % 96) + 2;
      const dur = (8.0 + (i % 5) * 1.8).toFixed(1);
      const negDelay = (-((i * 1.45) % 12)).toFixed(2);
      const drift = ((i % 2 === 0 ? 1 : -1) * (14 + (i % 4) * 6)) + 'px';
      const glyph = _isXmas ? (i % 3 === 0 ? '❄' : '•') : (i % 2 === 0 ? '✦' : '•');
      const size = _isXmas ? (i % 3 === 0 ? (10 + (i % 3) * 2) : (6 + (i % 3) * 1.5)) : (i % 2 === 0 ? (9 + (i % 3) * 2) : (5 + (i % 2) * 2));
      const op = (0.28 + (i % 4) * 0.11).toFixed(2);
      return `<span class="desk-seasonal-flake" style="left:${left}%;--drift:${drift};--op:${op};font-size:${size}px;animation-duration:${dur}s;animation-delay:${negDelay}s;">${glyph}</span>`;
    }).join('');
    return `<div id="desktop-seasonal-overlay" class="desk-seasonal-overlay ${_isXmas ? 'is-xmas' : 'is-newyear'}" aria-hidden="true">${flakes}</div>`;
  })() : '';

  return `
    ${desktopSeasonalHtml}
    <div class="view-wrap">
      ${!hasConnectedSheet ? `
        <div class="hero-banner orange" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:14px 18px;">
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="width:38px;height:38px;border-radius:12px;background:rgba(249,115,22,0.18);border:1px solid rgba(249,115,22,0.35);display:inline-flex;align-items:center;justify-content:center;color:var(--orange-text);flex-shrink:0;">
              <i data-lucide="link-2" style="width:18px;height:18px;"></i>
            </span>
            <div>
              <div style="font-size:14px;font-weight:800;color:var(--text-primary);">សូមស្វាគមន៍មកកាន់ Bostar Desktop ERP!</div>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">សូមភ្ជាប់ Google Sheet ផ្ទាល់ខ្លួនរបស់អ្នក ដើម្បីមើលទិន្នន័យលក់ ចំណាយ និងគណនីរបស់អ្នក។</div>
            </div>
          </div>
          <button type="button" class="header-btn primary" onclick="switchView('settings')">
            <i data-lucide="settings"></i>
            <span>ភ្ជាប់ Google Sheet ផ្ទាល់ខ្លួន ➔</span>
          </button>
        </div>
      ` : ''}
      <!-- Smart Executive Pulse Bar (1-Row Live Status & Quick Jump) -->
      <div class="erp-card" style="padding:10px 14px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; background:var(--bg-surface);">
        <div style="display:flex; align-items:center; gap:8px; font-size:12px; font-weight:700; color:var(--text-primary);">
          <span style="width:8px; height:8px; border-radius:999px; background:#10b981; box-shadow:0 0 8px rgba(16,185,129,0.65); display:inline-block;"></span>
          <span>សង្ខេបរហ័ស</span>
        </div>
        <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
          <button type="button" class="erp-btn" style="padding:5px 11px; font-size:12px;" onclick="switchView('stock2027')">
            <i data-lucide="calendar-range" style="width:14px;height:14px;color:var(--orange);"></i>
            <span>${ERP.escapeHtml(cycleShortLabel)}</span>
          </button>
          <button type="button" class="erp-btn" style="padding:5px 11px; font-size:12px;" onclick="switchView('stock2027')">
            <i data-lucide="layers" style="width:14px;height:14px;color:#d97706;"></i>
            <span>${isMgrPlus ? 'ថ្លៃដើមស្តុកវគ្គនេះ' : 'ថ្លៃដើមវគ្គនេះ'}: <strong class="mono" style="color:#d97706;">${ERP.fmtUSD(currentCycleStockCost)}</strong></span>
          </button>
          <button type="button" class="erp-btn" style="padding:5px 11px; font-size:12px;" onclick="switchView('customers')">
            <i data-lucide="truck" style="width:14px;height:14px;color:var(--blue-text);"></i>
            <span>COD រង់ចាំ: <strong class="mono" style="color:var(--blue-text);">${pendingCod.length}</strong> (${ERP.fmtUSD(codTotalAmt)})</span>
          </button>
          <button type="button" class="erp-btn" style="padding:5px 11px; font-size:12px;" onclick="switchView('attendance')">
            <i data-lucide="clock-check" style="width:14px;height:14px;color:var(--emerald-text);"></i>
            <span>វត្តមានថ្ងៃនេះ: <strong class="mono" style="color:var(--emerald-text);">${todayAttCount}</strong></span>
          </button>
        </div>
      </div>

      <!-- KPI Row -->
      <div class="grid-4">
        <div class="kpi-card card-lift">
          <div class="kpi-top">
            <span class="kpi-label">ចំនួនលក់សរុប (${ERP.escapeHtml(periodLabel)})</span>
            <span class="kpi-icon orange"><i data-lucide="package"></i></span>
          </div>
          <div class="kpi-value">${ERP.fmtInt(totalBoxes)} <span style="font-size:15px;color:var(--text-muted);font-weight:600;">ប្រអប់</span></div>
          <div class="kpi-sub">កុម្ម៉ង់សរុប ${ERP.fmtInt(sales.length)} វិក្កយបត្រ${momBoxesBadge}</div>
        </div>

        <div class="kpi-card card-lift">
          <div class="kpi-top">
            <span class="kpi-label">ចំណូលលក់សរុប</span>
            <span class="kpi-icon emerald"><i data-lucide="trending-up"></i></span>
          </div>
          <div class="kpi-value" style="color:var(--emerald-text);">${ERP.fmtUSD(totalRevenue)}</div>
          <div class="kpi-sub">មធ្យម ${sales.length ? ERP.fmtUSD(totalRevenue / sales.length) : '$0.00'} / កុម្ម៉ង់${momRevBadge}</div>
        </div>

        <div class="kpi-card card-lift" ${canToggleProfit ? `onclick="AppState.profitNetBoostMode=!AppState.profitNetBoostMode; renderCurrentView();" style="cursor:pointer;" title="${isNetResultMode ? 'ចុចដើម្បីបង្ហាញចំណេញដុល' : 'ចុចដើម្បីបង្ហាញលទ្ធផលសម្រេច (ដក Boost)'}"` : ''}>
          <div class="kpi-top">
            <span class="kpi-label">${profitCardTitle}</span>
            <span class="kpi-icon ${displayedProfit < 0 ? 'rose' : 'gold'}"><i data-lucide="coins"></i></span>
          </div>
          <div class="kpi-value" style="color:${displayedProfit < 0 ? 'var(--rose-text)' : 'var(--gold-text)'};">${ERP.fmtUSD(displayedProfit)}</div>
          <div class="kpi-sub">${isNetResultMode ? `Boost ${ERP.fmtUSD(activeBoostForPeriod)} · ចុចមើលចំណេញដុល` : `អត្រាចំណេញ ${totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : '0.0'}%${canToggleProfit ? ' · ចុចដក Boost' : ''}`}${momProfBadge}</div>
        </div>

        <div class="kpi-card card-lift">
          <div class="kpi-top">
            <span class="kpi-label">ចំណាយសរុប</span>
            <span class="kpi-icon rose"><i data-lucide="receipt"></i></span>
          </div>
          <div class="kpi-value" style="color:var(--rose-text);">${ERP.fmtUSD(totalExpenses)}</div>
          <div class="kpi-sub">${ERP.fmtInt(expenses.length)} ប្រតិបត្តិការចំណាយ${momExpBadge}</div>
        </div>
      </div>

      <!-- Financial Position Row -->
      <div class="grid-2">
        <!-- Pure Cash Card -->
        <div class="card card-lift">
          <div class="card-header">
            <div>
              <div class="card-title"><i data-lucide="landmark" style="color:var(--emerald);"></i> ទឹកប្រាក់ដែលមាន (Pure Cash)</div>
              <div class="card-subtitle">ABA + ACLEDA + កាបូបក្រៅ</div>
            </div>
            <span class="badge emerald">Live Balance</span>
          </div>

          <div class="grid-2" style="margin-bottom:16px;">
            <div style="padding:14px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">ដុល្លារសុទ្ធ (USD)</div>
              <div style="font-size:22px;font-weight:800;color:var(--emerald-text);margin-top:4px;" class="mono">${ERP.fmtUSD(bank.pureUsdTotal || 0)}</div>
            </div>
            <div style="padding:14px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">រៀលសុទ្ធ (KHR)</div>
              <div style="font-size:22px;font-weight:800;color:var(--blue-text);margin-top:4px;" class="mono">${ERP.fmtKHR(bank.pureKhrTotal || 0)}</div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;max-height:220px;overflow-y:auto;">
            ${accounts.length ? accounts.map(a => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);font-size:12.5px;">
                <span style="font-weight:600;">${ERP.escapeHtml(a.name)}</span>
                <span class="mono" style="font-weight:700;color:${a.name.includes('(KHR)') ? 'var(--blue-text)' : 'var(--emerald-text)'};">
                  ${a.name.includes('(KHR)') ? ERP.fmtKHR(a.khr) : ERP.fmtUSD(a.usd)}
                </span>
              </div>
            `).join('') : '<div class="empty-state" style="padding:20px;">មិនទាន់មានទិន្នន័យគណនីធនាគារ</div>'}
          </div>
        </div>

        <!-- Net Cash Position Card -->
        <div class="card card-lift">
          <div class="card-header">
            <div>
              <div class="card-title"><i data-lucide="shield-check" style="color:var(--gold);"></i> សង្ខេបស្ថាពរហិរញ្ញវត្ថុ</div>
              <div class="card-subtitle">Net Cash Position &amp; Liquidity</div>
            </div>
            <span class="badge gold" style="display:inline-flex;align-items:center;gap:4px;"><i data-lucide="shield-check" style="width:13px;height:13px;"></i> ${ERP.escapeHtml(String(net.healthStatus || 'សុវត្ថិភាពខ្ពស់').replace(/^✅\s*/, ''))}</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:8px 0;border-bottom:1px solid var(--border-subtle);">
              <span style="color:var(--text-secondary);">សរុបសាច់ប្រាក់ជាក់ស្តែង</span>
              <strong class="mono">${ERP.fmtUSD(net.totalActualCash || bank.pureUsdTotal || 0)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:8px 0;border-bottom:1px solid var(--border-subtle);">
              <span style="color:var(--text-secondary);">លុយ COD រង់ចាំទូទាត់</span>
              <strong class="mono" style="color:var(--blue-text);">+ ${ERP.fmtUSD(codTotalAmt)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:13px;padding:8px 0;border-bottom:1px solid var(--border-subtle);">
              <span style="color:var(--text-secondary);">សរុបទ្រព្យសកម្មរាវ</span>
              <strong class="mono">${ERP.fmtUSD(net.totalLiquidAssets || 0)}</strong>
            </div>
            <div onclick="switchView('stock2027')" style="display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:8px 6px;margin:0 -6px;border-radius:8px;border-bottom:1px solid var(--border-subtle);cursor:pointer;transition:background 0.15s;" onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='transparent'" title="ចុចដើម្បីបើកផ្ទាំងគ្រប់គ្រងស្តុក & ទូទាត់">
              <span style="color:var(--text-secondary);display:flex;align-items:center;gap:6px;">ថ្លៃដើមត្រូវទូទាត់ <span class="badge orange" style="font-size:10px;padding:1px 6px;">${ERP.escapeHtml(cycleShortLabel)}</span></span>
              <strong class="mono" style="color:var(--rose-text);">- ${ERP.fmtUSD(currentCycleStockCost)}</strong>
            </div>
            <div style="margin-top:6px;padding:14px 16px;border-radius:12px;background:var(--banner-emerald-bg);border:1px solid var(--emerald-border);display:flex;align-items:center;justify-content:space-between;">
              <span style="font-weight:800;font-size:13.5px;">(=) ទឹកប្រាក់សុទ្ធពិតប្រាកដ</span>
              <span class="mono" style="font-size:22px;font-weight:800;color:var(--emerald-text);">${ERP.fmtUSD(net.netCashPositionFinal || 0)}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Team Sales Targets + Pending COD / Payables -->
      <div class="grid-2">
        <!-- Team Sales Targets -->
        <div class="card card-lift">
          <div class="card-header">
            <div>
              <div class="card-title"><i data-lucide="target" style="color:var(--orange);"></i> គោលដៅលក់តាមក្រុម</div>
              <div class="card-subtitle">តាមដានវឌ្ឍនភាពប្រចាំខែ</div>
            </div>
            <span class="badge orange">${teamLeaders.length} ក្រុម</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:14px;">
            ${teamLeaders.length ? teamLeaders.map(t => `
              <div style="padding:12px 14px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                  <strong style="font-size:13.5px;">${ERP.escapeHtml(t.name)}</strong>
                  <span class="mono" style="font-size:12.5px;font-weight:800;color:var(--gold-text);">${ERP.fmtInt(t.totalBoxes)} / ${ERP.fmtInt(t.targetGoal)} ប្រអប់ (${t.targetPercent}%)</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, Number(t.targetPercent) || 0)}%;"></div></div>
                <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:11.5px;color:var(--text-muted);">
                  <span>កុម្ម៉ង់សរុប៖ ${ERP.fmtInt(t.orders)}</span>
                  <span>នៅសល់៖ ${ERP.fmtInt(Math.max(0, (t.targetGoal || 0) - (t.totalBoxes || 0)))} ប្រអប់</span>
                </div>
              </div>
            `).join('') : '<div class="empty-state">មិនទាន់មានទិន្នន័យគោលដៅក្រុម</div>'}
          </div>
        </div>

        <!-- Pending COD & Payables -->
        <div class="card card-lift">
          <div class="card-header">
            <div>
              <div class="card-title"><i data-lucide="clock" style="color:var(--blue);"></i> លុយ COD មិនទាន់ទូទាត់ &amp; បំណុល</div>
              <div class="card-subtitle">Accounts Receivable &amp; Payable</div>
            </div>
            <span class="badge blue">${pendingCod.length} COD • ${payables.length} បំណុល</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;max-height:260px;overflow-y:auto;">
            ${pendingCod.slice(0, 8).map(c => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);font-size:12.5px;">
                <div>
                  <div style="font-weight:700;">${ERP.escapeHtml(c.customer)}</div>
                  <div style="font-size:11px;color:var(--text-muted);">${ERP.escapeHtml(c.date)} • ${ERP.escapeHtml(c.carrier)} • ${ERP.escapeHtml(c.qtyBoxes)}</div>
                </div>
                <span class="mono" style="font-weight:800;color:var(--blue-text);">${ERP.fmtUSD(c.amount)}</span>
              </div>
            `).join('')}
            ${payables.map(p => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border-radius:10px;background:var(--rose-soft);border:1px solid var(--rose-border);font-size:12.5px;">
                <div>
                  <div style="font-weight:700;color:var(--rose-text);">${ERP.escapeHtml(p.title)}</div>
                  <div style="font-size:11px;color:var(--text-muted);">${ERP.escapeHtml(p.noteTag || 'បំណុលត្រូវទូទាត់')}</div>
                </div>
                <span class="mono" style="font-weight:800;color:var(--rose-text);">${ERP.fmtUSD(p.amount)}</span>
              </div>
            `).join('')}
            ${(!pendingCod.length && !payables.length) ? '<div class="empty-state">មិនមានលុយ COD ឬបំណុលរង់ចាំឡើយ ✓</div>' : ''}
          </div>
        </div>
      </div>
    </div>
  `;
};
