/**
 * View 2: Performance Analytics (ផ្ទាំងវិភាគទិន្នន័យ) — 100% Mobile Parity (Desktop Edition)
 * Features:
 * - 3 Perspective Tabs: ទិដ្ឋភាពរួម (Overview) | អាជីវកម្ម (Business) | ការចំណាយ (Expenses)
 * - Year Selector (2025–2030) + Month Capsule Bar (ប្រចាំឆ្នាំ + ខែ ១ ដល់ ១២)
 * - Accounting-Standard COGS (ថ្លៃដើម) & OPEX (ថ្លៃប្រតិបត្តិការសរុប)
 * - Priority 1 Ads Payments Boost + Read-Only Manager Ledger (ភាគលាភ & ចំណាយក្រុម)
 * - Neutral Khmer Labels (លទ្ធផលលក់ផ្ទាល់ខ្លួន, លទ្ធផលអាជីវកម្ម, លទ្ធផលពីក្រុម, លទ្ធផលសរុប)
 * - Interactive SVG Expense Donut Chart + Daily Breakdown + 12-Month Grid
 */

window.Views = window.Views || {};

const DONUT_COLORS = ['#F97316', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6', '#EF4444'];
const ANALYTICS_YEARS = ['2025', '2026', '2027', '2028', '2029', '2030'];

function isAnalyticsManager() {
  return (typeof isDesktopManagerOrAbove === 'function') ? isDesktopManagerOrAbove() : false;
}

function fmtSignedUSD(val) {
  const n = Number(val) || 0;
  if (n > 0) return '+' + ERP.fmtUSD(n);
  if (n < 0) return '-' + ERP.fmtUSD(Math.abs(n));
  return '$0.00';
}

function getDesktopBoostForMonth(yearStr, mNum) {
  const data = DataService.data || {};
  const adsMap = data.adsPaymentsByMonth || {};
  const hasAdsTab = Object.keys(adsMap).length > 0;
  const ym = `${yearStr}-${String(mNum).padStart(2, '0')}`;
  if (hasAdsTab) {
    return Number(adsMap[ym]) || 0;
  }
  if (String(yearStr) !== '2026') return 0;
  const legacy = data.boostByMonth || {};
  return Number(legacy[mNum]) || 0;
}

function getDesktopManagerLedgerForMonth(yearStr, mNum) {
  const data = DataService.data || {};
  const map = data.managerLedgerByMonth || {};
  const ym = `${yearStr}-${String(mNum).padStart(2, '0')}`;
  const entry = map[ym];
  if (!entry) {
    return { dividend: 0, teamExpense: 0, netTeam: 0, note: '', hasData: false };
  }
  const dividend = Number(entry.dividend) || 0;
  const teamExpense = Number(entry.teamExpense) || 0;
  return {
    dividend,
    teamExpense,
    netTeam: Math.round((dividend - teamExpense) * 100) / 100,
    note: entry.note || '',
    hasData: Boolean(entry.hasDividend || entry.hasTeamExpense || dividend > 0 || teamExpense > 0 || entry.note)
  };
}

window.setAnalyticsTab = function (tab) {
  AppState.analyticsTab = tab;
  AppState.analyticsExpenseCategory = null;
  renderCurrentView();
};

window.selectAnalyticsMonth = function (monthKey) {
  AppState.analyticsMonthKey = monthKey;
  AppState.analyticsExpenseCategory = null;
  renderCurrentView();
};

window.setAnalyticsYear = function (yr) {
  AppState.selectedYear = String(yr);
  if (AppState.analyticsMonthKey) {
    const mo = AppState.analyticsMonthKey.split('-')[1];
    AppState.analyticsMonthKey = `${yr}-${mo}`;
  }
  AppState.analyticsExpenseCategory = null;
  renderCurrentView();
};

window.jumpToCurrentDesktopAnalyticsMonth = function () {
  const now = new Date();
  const curY = String(now.getFullYear());
  const curM = String(now.getMonth() + 1).padStart(2, '0');
  AppState.selectedYear = curY;
  AppState.analyticsMonthKey = `${curY}-${curM}`;
  AppState.analyticsExpenseCategory = null;
  renderCurrentView();
};

window.toggleAnalyticsBizMode = function () {
  if (!isAnalyticsManager()) return;
  AppState.analyticsBizMode = (AppState.analyticsBizMode === 'business') ? 'personal' : 'business';
  renderCurrentView();
};

window.toggleAnalyticsProfitMode = function () {
  window.toggleAnalyticsBizMode();
};

window.setAnalyticsExpenseChartMode = function (mode) {
  AppState.analyticsExpenseChartMode = mode;
  renderCurrentView();
};

window.setDesktopAnalyticsMetric = function (metric) {
  if (AppState.analyticsTab !== 'business') return;
  const next = (metric === 'boxes') ? 'boxes' : 'revenue';
  if (AppState.analyticsChartMetric === next) return;
  AppState.analyticsChartMetric = next;
  renderCurrentView();
};

window.toggleDesktopAnalyticsMetric = function () {
  if (AppState.analyticsTab !== 'business') return;
  window.setDesktopAnalyticsMetric(AppState.analyticsChartMetric === 'boxes' ? 'revenue' : 'boxes');
};

function renderDesktopMetricPillHtml(isBoxMetric) {
  const isEn = AppState.language === 'en';
  return `
    <div onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;padding:2px;border-radius:999px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);gap:2px;">
      <button type="button" onclick="setDesktopAnalyticsMetric('revenue')"
              style="padding:4px 11px;border-radius:999px;font-size:11px;font-weight:800;cursor:pointer;transition:all 0.15s;border:1px solid ${!isBoxMetric ? 'rgba(52,211,153,0.45)' : 'transparent'};background:${!isBoxMetric ? 'rgba(16,185,129,0.20)' : 'transparent'};color:${!isBoxMetric ? 'var(--emerald-text)' : 'var(--text-muted)'};">
        $
      </button>
      <button type="button" onclick="setDesktopAnalyticsMetric('boxes')"
              style="padding:4px 11px;border-radius:999px;font-size:11px;font-weight:800;cursor:pointer;transition:all 0.15s;border:1px solid ${isBoxMetric ? 'rgba(251,191,36,0.45)' : 'transparent'};background:${isBoxMetric ? 'rgba(245,158,11,0.20)' : 'transparent'};color:${isBoxMetric ? 'var(--gold-text)' : 'var(--text-muted)'};">
        ${isEn ? 'Box' : 'ប្រអប់'}
      </button>
    </div>
  `;
}

window.selectAnalyticsExpenseCategory = function (cat) {
  AppState.analyticsExpenseCategory = (AppState.analyticsExpenseCategory === cat) ? null : cat;
  renderCurrentView();
};

window.onAnnualMonthHover = function (monthLabel, rev, exp, bizRes, boxes) {
  const el = document.getElementById('annual-trend-hover-info');
  if (!el) return;
  el.innerHTML = `
    <span style="color:var(--orange-text);">${ERP.escapeHtml(monthLabel)}</span>
    <span>•</span>
    <span style="color:var(--emerald-text);">ចំណូល ${ERP.fmtUSD(rev)}</span>
    <span>•</span>
    <span style="color:var(--rose-text);">ចំណាយ ${ERP.fmtUSD(exp)}</span>
    <span>•</span>
    <span style="color:${bizRes >= 0 ? 'var(--blue-text)' : 'var(--rose-text)'};">លទ្ធផល ${fmtSignedUSD(bizRes)}</span>
    <span>•</span>
    <span>${ERP.fmtInt(boxes)} ប្រអប់</span>
  `;
};

window.onAnnualMonthLeave = function () {
  const el = document.getElementById('annual-trend-hover-info');
  if (!el) return;
  el.innerHTML = `<span>ដាក់ Mouse ឬចុចលើខែណាមួយ ដើម្បីមើលទិន្នន័យលម្អិតប្រចាំថ្ងៃ</span>`;
};

// Build smooth Catmull-Rom cubic Bezier SVG path through points
function buildSmoothCurvePath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

// Premium Annual Dual-Pill Bar + Animated Glowing Dashed Trend Curve (Matching Desktop Reference Video)
function renderAnnualTrendSvg(monthlyStats, tab, year) {
  const isDark = AppState.theme !== 'light';
  const isBoxMetric = (tab === 'business' && AppState.analyticsChartMetric === 'boxes');
  const showRev = tab !== 'expenses';
  const showExp = !isBoxMetric && tab !== 'business';
  const isDual = showRev && showExp;

  const W = 1120;
  const H = 300;
  const padL = 24;
  const padR = 24;
  const baselineY = 258;
  const topLabelY = 24;
  const maxBarH = 178;
  const colW = (W - padL - padR) / 12;

  let maxVal = isBoxMetric ? 1 : 100;
  monthlyStats.forEach(m => {
    if (isBoxMetric) {
      if ((m.boxes || 0) > maxVal) maxVal = m.boxes;
    } else {
      if (showRev && m.revenue > maxVal) maxVal = m.revenue;
      if (showExp && m.expense > maxVal) maxVal = m.expense;
    }
  });

  const valColor = tab === 'expenses'
    ? (isDark ? '#FB7185' : '#E11D48')
    : (isDark ? '#FBBF24' : '#D97706');
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const baseLineColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.18)';
  const curveColor = tab === 'expenses'
    ? (isDark ? '#FB7185' : '#E11D48')
    : (isDark ? '#F59E0B' : '#EA580C');

  const curvePts = [];
  const colsSvg = monthlyStats.map((m, idx) => {
    const cx = padL + idx * colW + colW / 2;
    const revH = isBoxMetric
      ? ((m.boxes || 0) > 0 ? Math.max(14, Math.round(((m.boxes || 0) / maxVal) * maxBarH)) : 10)
      : (m.revenue > 0 ? Math.max(14, Math.round((m.revenue / maxVal) * maxBarH)) : 10);
    const expH = m.expense > 0 ? Math.max(14, Math.round((m.expense / maxVal) * maxBarH)) : 8;

    const primaryVal = isBoxMetric ? (m.boxes || 0) : (tab === 'expenses' ? m.expense : m.revenue);
    const primaryH = tab === 'expenses' ? expH : revH;
    const topLabelText = isBoxMetric
      ? Math.round(primaryVal).toLocaleString('en-US')
      : ('$' + Math.round(primaryVal).toLocaleString('en-US'));
    const monthCode = `ខែ ${String(m.mNum).padStart(2, '0')}`;

    // Curve point floats gently 20px above the primary bar peak (clamped neatly below top value labels)
    const curveY = Math.max(topLabelY + 26, baselineY - primaryH - 22);
    curvePts.push({ x: cx, y: curveY });

    const barW = isDual ? 15 : 22;
    const barRx = barW / 2;
    const revX = isDual ? (cx - barW - 2.5) : (cx - barW / 2);
    const expX = isDual ? (cx + 2.5) : (cx - barW / 2);
    const revY = baselineY - revH;
    const expY = baselineY - expH;

    const revOpacity = m.revenue > 0 ? 1 : 0.38;
    const expOpacity = m.expense > 0 ? 1 : 0.28;

    return `
      <g class="annual-month-col"
         onclick="selectAnalyticsMonth('${m.monthKey}')"
         onmouseenter="onAnnualMonthHover('${monthCode} (${year})', ${m.revenue.toFixed(2)}, ${m.expense.toFixed(2)}, ${m.bizResult.toFixed(2)}, ${m.boxes})"
         onmouseleave="onAnnualMonthLeave()">
        <title>${monthCode} (${year}) — ចំណូល: ${ERP.fmtUSD(m.revenue)} | ចំណាយ: ${ERP.fmtUSD(m.expense)} | លទ្ធផល: ${fmtSignedUSD(m.bizResult)} | ${m.boxes} ប្រអប់</title>
        <rect class="col-hit-bg" x="${(cx - colW / 2 + 4).toFixed(1)}" y="4" width="${(colW - 8).toFixed(1)}" height="${H - 8}" rx="12" />

        <!-- Top Value Label -->
        <text x="${cx.toFixed(1)}" y="${topLabelY}" text-anchor="middle"
              fill="${valColor}" font-family="'JetBrains Mono', monospace"
              font-size="11.5" font-weight="800" opacity="${primaryVal > 0 ? '1' : '0.55'}">${topLabelText}</text>

        <!-- Revenue Pill Bar -->
        ${showRev ? `
          <rect class="bar-pill" x="${revX.toFixed(1)}" y="${revY.toFixed(1)}"
                width="${barW}" height="${revH}" rx="${barRx}" ry="${barRx}"
                fill="url(#annualRevGrad)" opacity="${revOpacity}" />
        ` : ''}

        <!-- Expense Pill Bar -->
        ${showExp ? `
          <rect class="bar-pill" x="${expX.toFixed(1)}" y="${expY.toFixed(1)}"
                width="${barW}" height="${expH}" rx="${barRx}" ry="${barRx}"
                fill="url(#annualExpGrad)" opacity="${expOpacity}" />
        ` : ''}

        <!-- Month Axis Label -->
        <text class="month-axis-label" x="${cx.toFixed(1)}" y="${baselineY + 26}" text-anchor="middle"
              fill="${axisColor}" font-family="'Kantumruy Pro', sans-serif"
              font-size="12" font-weight="700">${monthCode}</text>
      </g>
    `;
  }).join('');

  const curvePathD = buildSmoothCurvePath(curvePts);

  return `
    <div class="annual-trend-legend">
      <div class="annual-legend-items">
        ${showRev ? `
          <span style="display:inline-flex;align-items:center;color:var(--orange-text);">
            <span class="annual-legend-dot" style="background:linear-gradient(135deg,#FBBF24,#F97316);box-shadow:0 0 8px rgba(249,115,22,0.55);"></span>
            ចំណូល
          </span>
        ` : ''}
        ${isDual ? `<span style="color:var(--border-strong);">|</span>` : ''}
        ${showExp ? `
          <span style="display:inline-flex;align-items:center;color:var(--rose-text);">
            <span class="annual-legend-dot" style="background:linear-gradient(135deg,#FB7185,#E11D48);box-shadow:0 0 8px rgba(244,63,94,0.55);"></span>
            ចំណាយ
          </span>
        ` : ''}
      </div>
      <div id="annual-trend-hover-info" class="annual-hover-pill mono" style="display:flex;align-items:center;gap:10px;">
        ${tab === 'business' ? renderDesktopMetricPillHtml(isBoxMetric) : ''}
        <span>ដាក់ Mouse ឬចុចលើខែណាមួយ ដើម្បីមើលទិន្នន័យលម្អិតប្រចាំថ្ងៃ</span>
      </div>
    </div>

    <div class="annual-trend-wrap">
      <svg class="annual-trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="annualRevGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FBBF24" />
            <stop offset="50%" stop-color="#F97316" />
            <stop offset="100%" stop-color="#EA580C" />
          </linearGradient>
          <linearGradient id="annualExpGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FB7185" />
            <stop offset="55%" stop-color="#F43F5E" />
            <stop offset="100%" stop-color="#E11D48" />
          </linearGradient>
          <filter id="pulseDotGlow" x="-120%" y="-120%" width="340%" height="340%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <!-- Subtle Baseline -->
        <line x1="${padL}" y1="${baselineY + 1}" x2="${W - padR}" y2="${baselineY + 1}"
              stroke="${baseLineColor}" stroke-width="1" />

        <!-- Smooth Dashed Trend Curve -->
        <path id="annual-trend-curve-path" d="${curvePathD}" fill="none"
              stroke="${curveColor}" stroke-width="2" stroke-dasharray="6 6"
              stroke-linecap="round" opacity="${isDark ? '0.78' : '0.72'}" />

        <!-- 12 Month Dual-Pill Columns -->
        ${colsSvg}

        <!-- Animated Glowing Energy Pulse Dot along the Trend Curve -->
        <g filter="url(#pulseDotGlow)" style="pointer-events:none;">
          <circle r="7.5" fill="${curveColor}" opacity="0.35">
            <animateMotion dur="7.5s" repeatCount="indefinite" rotate="auto">
              <mpath href="#annual-trend-curve-path" />
            </animateMotion>
          </circle>
          <circle r="4.2" fill="#FFFBEB" stroke="${curveColor}" stroke-width="2">
            <animateMotion dur="7.5s" repeatCount="indefinite" rotate="auto">
              <mpath href="#annual-trend-curve-path" />
            </animateMotion>
          </circle>
        </g>
      </svg>
    </div>
  `;
}

window.openBoostModal = function (yearOverride) {
  const data = DataService.data || {};
  const year = String(yearOverride || AppState.selectedYear || new Date().getFullYear());
  const allEntries = Array.isArray(data.adsPaymentsEntries) ? data.adsPaymentsEntries : [];
  const yearEntries = allEntries.filter(e => (e.yearMonth || '').startsWith(`${year}-`));
  let totalActual = 0;
  let activeMonths = 0;

  const cardsHtml = window.KH_MONTHS.map((mName, idx) => {
    const mNum = idx + 1;
    const ym = `${year}-${String(mNum).padStart(2, '0')}`;
    const actual = getDesktopBoostForMonth(year, mNum);
    const mEntries = yearEntries.filter(e => e.yearMonth === ym);
    totalActual += actual;
    if (actual > 0) activeMonths++;

    const detailRows = mEntries.length > 0 ? `
      <div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border-subtle);max-height:180px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;">
        ${mEntries.slice().reverse().map(e => `
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11.5px;padding:3px 0;">
            <span class="mono" style="color:var(--text-secondary);">${ERP.escapeHtml(e.date)}</span>
            <span class="mono" style="font-weight:700;color:var(--orange-text);">${ERP.fmtUSD(e.amount)}</span>
          </div>
        `).join('')}
      </div>
    ` : '';

    if (mEntries.length > 0) {
      return `
        <details style="padding:13px 15px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
          <summary style="list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <div style="font-weight:700;font-size:13px;">ខែ${mName} ${year}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${mEntries.length} ប្រតិបត្តិការ Facebook Ads • ចុចពន្លា ▾</div>
            </div>
            <div class="mono" style="font-size:16px;font-weight:800;color:var(--orange-text);">
              ${ERP.fmtUSD(actual)}
            </div>
          </summary>
          ${detailRows}
        </details>
      `;
    }

    return `
      <div style="padding:13px 15px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;opacity:${actual > 0 ? '1' : '0.6'};">
        <div>
          <div style="font-weight:700;font-size:13px;">ខែ${mName} ${year}</div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${actual > 0 ? 'ចំណាយផ្សព្វផ្សាយជាក់ស្តែង' : 'មិនទាន់មានទិន្នន័យ'}</div>
        </div>
        <div class="mono" style="font-size:16px;font-weight:800;color:${actual > 0 ? 'var(--orange-text)' : 'var(--text-muted)'};">
          ${ERP.fmtUSD(actual)}
        </div>
      </div>
    `;
  }).join('');

  const avgPerMonth = activeMonths > 0 ? (totalActual / activeMonths) : 0;
  const yearOptions = [...new Set([...ANALYTICS_YEARS, year])].sort()
    .map(y => `<option value="${y}" ${y === year ? 'selected' : ''}>ឆ្នាំ ${y}</option>`).join('');

  openErpModal(
    `<svg style="width:18px;height:18px;flex-shrink:0;" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="deskMetaAdsHdrG" x1="6" y1="44" x2="42" y2="4" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#19D8EA"/><stop offset="48%" stop-color="#0B84FF"/><stop offset="100%" stop-color="#003ED6"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#deskMetaAdsHdrG)"/><path d="M24 11.2L34.2 34.4C34.9 36.0 33.1 37.5 31.6 36.6L24 31.8L16.4 36.6C14.9 37.5 13.1 36.0 13.8 34.4L24 11.2Z" fill="#FFFFFF"/></svg> <span>តារាងចំណាយ Boost (Ads Payments) — ឆ្នាំ ${year}</span>`,
    `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <span class="badge neutral">ប្រភព៖ Ads Payments (Google Sheet)</span>
        <select class="form-input mono" style="width:120px;height:34px;font-weight:700;" onchange="openBoostModal(this.value)">
          ${yearOptions}
        </select>
      </div>
      <div class="grid-3" style="margin-bottom:16px;">
        <div style="padding:14px;border-radius:12px;background:var(--orange-soft);border:1px solid var(--orange-border);">
          <div style="font-size:11.5px;color:var(--orange-text);font-weight:700;">សរុប Boost (${year})</div>
          <div class="mono" style="font-size:20px;font-weight:800;color:var(--orange-text);margin-top:4px;">${ERP.fmtUSD(totalActual)}</div>
        </div>
        <div style="padding:14px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
          <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;">មធ្យម / ខែ (${activeMonths} ខែ)</div>
          <div class="mono" style="font-size:20px;font-weight:800;margin-top:4px;">${ERP.fmtUSD(avgPerMonth)}</div>
        </div>
        <div style="padding:14px;border-radius:12px;background:var(--emerald-soft);border:1px solid var(--emerald-border);">
          <div style="font-size:11.5px;color:var(--emerald-text);font-weight:700;">ប្រតិបត្តិការ Ads</div>
          <div class="mono" style="font-size:20px;font-weight:800;color:var(--emerald-text);margin-top:4px;">${ERP.fmtInt(yearEntries.length)} ដង</div>
        </div>
      </div>
      <div class="grid-2">${cardsHtml}</div>
    `
  );
};

window.openManagerLedgerModal = function (yearOverride) {
  if (!isAnalyticsManager()) return;
  const year = String(yearOverride || AppState.selectedYear || new Date().getFullYear());
  let totalDiv = 0;
  let totalTeamExp = 0;

  const cardsHtml = window.KH_MONTHS.map((mName, idx) => {
    const mNum = idx + 1;
    const led = getDesktopManagerLedgerForMonth(year, mNum);
    totalDiv += led.dividend;
    totalTeamExp += led.teamExpense;
    const netTeam = led.netTeam;
    const hasData = led.hasData;

    return `
      <div style="padding:13px 15px;border-radius:12px;background:var(--bg-surface-2);border:1px solid ${hasData ? 'var(--border-strong)' : 'var(--border-subtle)'};opacity:${hasData ? '1' : '0.55'};">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <strong style="font-size:13px;">ខែ${mName} ${year}</strong>
          <span class="mono" style="font-size:14px;font-weight:800;color:${netTeam >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">${fmtSignedUSD(netTeam)}</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:11.5px;color:var(--text-secondary);">
          <span>ភាគលាភ៖ <strong class="mono" style="color:var(--emerald-text);">${ERP.fmtUSD(led.dividend)}</strong></span>
          <span>ចំណាយក្រុម៖ <strong class="mono" style="color:var(--rose-text);">${led.teamExpense > 0 ? '-' + ERP.fmtUSD(led.teamExpense) : '$0.00'}</strong></span>
        </div>
        ${led.note ? `<div style="margin-top:6px;font-size:11px;color:var(--text-muted);padding-top:6px;border-top:1px dashed var(--border-subtle);">${ERP.escapeHtml(led.note)}</div>` : ''}
      </div>
    `;
  }).join('');

  const totalNetTeam = Math.round((totalDiv - totalTeamExp) * 100) / 100;
  const yearOptions = [...new Set([...ANALYTICS_YEARS, year])].sort()
    .map(y => `<option value="${y}" ${y === year ? 'selected' : ''}>ឆ្នាំ ${y}</option>`).join('');

  openErpModal(
    `<i data-lucide="landmark" style="color:var(--emerald);"></i> <span>បញ្ជីភាគលាភ និងចំណាយក្រុម — ឆ្នាំ ${year}</span>`,
    `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <span class="badge neutral">ប្រភព៖ Manager Ledger (Google Sheet • សម្រាប់តែមើល)</span>
        <select class="form-input mono" style="width:120px;height:34px;font-weight:700;" onchange="openManagerLedgerModal(this.value)">
          ${yearOptions}
        </select>
      </div>
      <div class="grid-3" style="margin-bottom:16px;">
        <div style="padding:14px;border-radius:12px;background:var(--emerald-soft);border:1px solid var(--emerald-border);">
          <div style="font-size:11.5px;color:var(--emerald-text);font-weight:700;">ភាគលាភ (${year})</div>
          <div class="mono" style="font-size:20px;font-weight:800;color:var(--emerald-text);margin-top:4px;">${ERP.fmtUSD(totalDiv)}</div>
        </div>
        <div style="padding:14px;border-radius:12px;background:var(--rose-soft);border:1px solid var(--rose-border);">
          <div style="font-size:11.5px;color:var(--rose-text);font-weight:700;">ចំណាយក្រុម</div>
          <div class="mono" style="font-size:20px;font-weight:800;color:var(--rose-text);margin-top:4px;">${totalTeamExp > 0 ? '-' + ERP.fmtUSD(totalTeamExp) : '$0.00'}</div>
        </div>
        <div style="padding:14px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-strong);">
          <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;">លទ្ធផលពីក្រុម</div>
          <div class="mono" style="font-size:20px;font-weight:800;color:${totalNetTeam >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};margin-top:4px;">${fmtSignedUSD(totalNetTeam)}</div>
        </div>
      </div>
      <div class="grid-2">${cardsHtml}</div>
    `
  );
};

// Interactive SVG Expense Donut Chart with Clickable Slices & Category Drill-down
function renderExpenseDonutSection(expenses, scopeLabel) {
  const totalExp = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  if (totalExp <= 0) {
    return `<div class="empty-state">មិនមានទិន្នន័យចំណាយសម្រាប់ ${ERP.escapeHtml(scopeLabel)} ឡើយ</div>`;
  }

  const catMap = new Map();
  expenses.forEach(e => {
    const k = e.category || 'ផ្សេងៗ';
    if (!catMap.has(k)) catMap.set(k, { name: k, total: 0, count: 0, items: [] });
    const entry = catMap.get(k);
    entry.total += (e.amount || 0);
    entry.count += 1;
    entry.items.push(e);
  });

  const cats = Array.from(catMap.values()).sort((a, b) => b.total - a.total);
  const selectedCat = AppState.analyticsExpenseCategory;
  const activeObj = selectedCat ? cats.find(c => c.name === selectedCat) : null;

  // Build SVG Donut arcs
  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  const r = 84;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  const slicesSvg = cats.map((c, idx) => {
    const pct = c.total / totalExp;
    const dash = pct * circumference;
    const color = DONUT_COLORS[idx % DONUT_COLORS.length];
    const isSel = selectedCat === c.name;
    const opacity = selectedCat && !isSel ? 0.35 : 1;
    const strokeW = isSel ? 34 : 28;
    const seg = `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none"
              stroke="${color}" stroke-width="${strokeW}"
              stroke-dasharray="${dash} ${circumference - dash}"
              stroke-dashoffset="${-offset}"
              opacity="${opacity}"
              style="cursor:pointer;transition:all 0.2s;"
              onclick="selectAnalyticsExpenseCategory('${ERP.escapeHtml(c.name)}')">
        <title>${ERP.escapeHtml(c.name)}: ${ERP.fmtUSD(c.total)} (${(pct * 100).toFixed(1)}%)</title>
      </circle>
    `;
    offset += dash;
    return seg;
  }).join('');

  const drillItems = activeObj ? ERP.sortZA(activeObj.items) : [];

  return `
    <div class="grid-12" style="align-items:center;">
      <!-- Left: Interactive SVG Donut -->
      <div class="col-5" style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px;">
        <div style="position:relative;width:${size}px;height:${size}px;">
          <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
            ${slicesSvg}
          </svg>
          <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;pointer-events:none;padding:24px;">
            <span style="font-size:11px;color:var(--text-muted);font-weight:700;" class="truncate">${activeObj ? ERP.escapeHtml(activeObj.name) : 'ចំណាយសរុប'}</span>
            <span class="mono" style="font-size:20px;font-weight:800;color:var(--rose-text);margin-top:2px;">${ERP.fmtUSD(activeObj ? activeObj.total : totalExp)}</span>
            <span class="mono" style="font-size:11px;color:var(--text-muted);margin-top:2px;">
              ${activeObj ? ((activeObj.total / totalExp) * 100).toFixed(1) + '%' : `${expenses.length} ដង`}
            </span>
          </div>
        </div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:8px;">ចុចលើផ្នែករង្វង់ ឬប្រភេទខាងស្តាំដើម្បីមើលលម្អិត</div>
      </div>

      <!-- Right: Clickable Category Legend Grid -->
      <div class="col-7" style="display:flex;flex-direction:column;gap:8px;">
        ${cats.map((c, idx) => {
          const pct = ((c.total / totalExp) * 100).toFixed(1);
          const color = DONUT_COLORS[idx % DONUT_COLORS.length];
          const isSel = selectedCat === c.name;
          return `
            <div onclick="selectAnalyticsExpenseCategory('${ERP.escapeHtml(c.name)}')"
                 style="cursor:pointer;padding:10px 14px;border-radius:12px;background:${isSel ? 'var(--orange-soft)' : 'var(--bg-surface-2)'};border:1px solid ${isSel ? 'var(--orange-border)' : 'var(--border-subtle)'};display:flex;align-items:center;justify-content:space-between;gap:12px;transition:all 0.15s;">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                <span style="width:12px;height:12px;border-radius:50%;background:${color};flex-shrink:0;"></span>
                <div style="min-width:0;">
                  <div style="font-size:13px;font-weight:700;" class="truncate">${ERP.escapeHtml(c.name)}</div>
                  <div style="font-size:11px;color:var(--text-muted);">${c.count} ប្រតិបត្តិការ</div>
                </div>
              </div>
              <div style="text-align:right;flex-shrink:0;">
                <div class="mono" style="font-size:14px;font-weight:800;color:var(--rose-text);">${ERP.fmtUSD(c.total)}</div>
                <div class="mono" style="font-size:11px;font-weight:700;color:${color};">${pct}%</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    ${activeObj ? `
      <div style="margin-top:18px;padding-top:16px;border-top:1px solid var(--border-subtle);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <strong style="font-size:13.5px;display:inline-flex;align-items:center;gap:6px;"><i data-lucide="list-checks" style="width:15px;height:15px;color:var(--rose-text);"></i> បញ្ជីចំណាយលម្អិត — ${ERP.escapeHtml(activeObj.name)} (${drillItems.length} ដង)</strong>
          <button type="button" class="badge neutral" onclick="selectAnalyticsExpenseCategory(null)">បិទបញ្ជី ✕</button>
        </div>
        <div class="erp-table-wrap" style="max-height:300px;">
          <table class="erp-table">
            <thead>
              <tr>
                <th>កាលបរិច្ឆេទ</th>
                <th>បរិយាយចំណាយ</th>
                <th class="text-right">ទឹកប្រាក់ ($)</th>
                <th>សម្គាល់</th>
              </tr>
            </thead>
            <tbody>
              ${drillItems.map(item => `
                <tr>
                  <td class="mono">${ERP.escapeHtml(item.date)}</td>
                  <td style="font-weight:700;">${ERP.escapeHtml(item.description || '—')}</td>
                  <td class="text-right mono" style="font-weight:800;color:var(--rose-text);">${ERP.fmtUSD(item.amount)}</td>
                  <td style="color:var(--text-muted);">${ERP.escapeHtml(item.note || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : ''}
  `;
}

// Render Dynamic KPI Grid + Bottom Highlight Banner (100% Accounting & Mobile Parity)
function renderAnalyticsKpiBlock(tab, stats, scopeLabel, yearNum) {
  const isMgr = isAnalyticsManager();
  const isFullBiz = isMgr && (AppState.analyticsBizMode !== 'personal');

  const personalSalesResult = stats.personalSalesResult; // salesRev - cogs - shipFee - boost (= profit - boost)
  const netTeam = stats.netTeam;                         // dividend - teamExpense
  const bizResult = stats.bizResult;                     // personalSalesResult + netTeam
  const trueNetPocket = (isMgr ? bizResult : personalSalesResult) - stats.expense;

  if (tab === 'all') {
    if (isMgr) {
      return `
        <div class="grid-4">
          <div class="kpi-card card-lift">
            <div class="kpi-top"><span class="kpi-label">លទ្ធផលលក់ផ្ទាល់ខ្លួន</span><span class="kpi-icon blue"><i data-lucide="shopping-bag"></i></span></div>
            <div class="kpi-value" style="color:${personalSalesResult >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">${fmtSignedUSD(personalSalesResult)}</div>
            <div class="kpi-sub">ចំណូលលក់ ${ERP.fmtUSD(stats.revenue)} • ${ERP.fmtInt(stats.boxes)} ប្រអប់</div>
          </div>

          <div class="kpi-card card-lift" onclick="openManagerLedgerModal(${yearNum})" style="cursor:pointer;" title="ចុចដើម្បីមើលបញ្ជីភាគលាភ និងចំណាយក្រុម">
            <div class="kpi-top"><span class="kpi-label">ភាគលាភ</span><span class="kpi-icon emerald"><i data-lucide="landmark"></i></span></div>
            <div class="kpi-value" style="color:${netTeam >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">${fmtSignedUSD(netTeam)}</div>
            <div class="kpi-sub">ភាគលាភ ${ERP.fmtUSD(stats.dividend)} − ក្រុម ${ERP.fmtUSD(stats.teamExpense)}</div>
          </div>

          <div class="kpi-card card-lift" onclick="openManagerLedgerModal(${yearNum})" style="cursor:pointer;" title="ចុចដើម្បីមើលបញ្ជីភាគលាភ និងចំណាយក្រុម">
            <div class="kpi-top"><span class="kpi-label">លទ្ធផលអាជីវកម្ម</span><span class="kpi-icon indigo"><i data-lucide="briefcase"></i></span></div>
            <div class="kpi-value" style="color:${bizResult >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">${fmtSignedUSD(bizResult)}</div>
            <div class="kpi-sub">លក់ផ្ទាល់ខ្លួន + ភាគលាភ</div>
          </div>

          <div class="kpi-card card-lift">
            <div class="kpi-top"><span class="kpi-label">ចំណាយផ្ទាល់ខ្លួន</span><span class="kpi-icon rose"><i data-lucide="receipt"></i></span></div>
            <div class="kpi-value" style="color:var(--rose-text);">${stats.expense > 0 ? '-' + ERP.fmtUSD(stats.expense) : '$0.00'}</div>
            <div class="kpi-sub">${ERP.fmtInt(stats.expCount)} ប្រតិបត្តិការចំណាយ</div>
          </div>
        </div>

        <div class="hero-banner ${trueNetPocket >= 0 ? 'emerald' : 'rose'}" style="padding:16px 22px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <div>
              <div style="font-size:15px;font-weight:800;color:${trueNetPocket >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};display:flex;align-items:center;gap:6px;">
                <i data-lucide="wallet" style="width:16px;height:16px;"></i>
                <span>លទ្ធផលសរុប — ${ERP.escapeHtml(scopeLabel)}</span>
              </div>
              <div class="mono" style="font-size:12px;color:var(--text-secondary);margin-top:3px;">
                លទ្ធផលអាជីវកម្ម (${fmtSignedUSD(bizResult)}) − ចំណាយផ្ទាល់ខ្លួន (${ERP.fmtUSD(stats.expense)})
              </div>
            </div>
            <div class="mono" style="font-size:26px;font-weight:800;color:${trueNetPocket >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">
              ${fmtSignedUSD(trueNetPocket)}
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="grid-4">
        <div class="kpi-card card-lift">
          <div class="kpi-top"><span class="kpi-label">ចំណូលលក់ (${ERP.escapeHtml(scopeLabel)})</span><span class="kpi-icon emerald"><i data-lucide="trending-up"></i></span></div>
          <div class="kpi-value" style="color:var(--emerald-text);">${ERP.fmtUSD(stats.revenue)}</div>
          <div class="kpi-sub">${ERP.fmtInt(stats.boxes)} ប្រអប់ • ${ERP.fmtInt(stats.orders)} កុម្ម៉ង់</div>
        </div>

        <div class="kpi-card card-lift">
          <div class="kpi-top"><span class="kpi-label">ថ្លៃដើម</span><span class="kpi-icon blue"><i data-lucide="package"></i></span></div>
          <div class="kpi-value" style="color:var(--blue-text);">${stats.cogs > 0 ? '-' + ERP.fmtUSD(stats.cogs) : '$0.00'}</div>
          <div class="kpi-sub">ថ្លៃផលិតផលសរុប</div>
        </div>

        <div class="kpi-card card-lift" onclick="openBoostModal(${yearNum})" style="cursor:pointer;" title="ចុចដើម្បីមើលតារាង Boost">
          <div class="kpi-top"><span class="kpi-label">ថ្លៃប្រតិបត្តិការសរុប</span><span class="kpi-icon" style="background:rgba(14,165,233,0.20);border:1px solid rgba(56,189,248,0.35);"><svg style="width:18px;height:18px;display:block;" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M24 9.5L36.2 35.8C37.0 37.5 35.0 39.2 33.3 38.2L24 32.6L14.7 38.2C13.0 39.2 11.0 37.5 11.8 35.8L24 9.5Z" fill="#FFFFFF"/></svg></span></div>
          <div class="kpi-value" style="color:var(--gold-text);">${stats.personalOpex > 0 ? '-' + ERP.fmtUSD(stats.personalOpex) : '$0.00'}</div>
          <div class="kpi-sub">Boost ${ERP.fmtUSD(stats.boost)} + ដឹក ${ERP.fmtUSD(stats.shipFee)}</div>
        </div>

        <div class="kpi-card card-lift">
          <div class="kpi-top"><span class="kpi-label">ចំណាយផ្ទាល់ខ្លួន</span><span class="kpi-icon rose"><i data-lucide="receipt"></i></span></div>
          <div class="kpi-value" style="color:var(--rose-text);">${stats.expense > 0 ? '-' + ERP.fmtUSD(stats.expense) : '$0.00'}</div>
          <div class="kpi-sub">${ERP.fmtInt(stats.expCount)} ប្រតិបត្តិការចំណាយ</div>
        </div>
      </div>

      <div class="hero-banner ${trueNetPocket >= 0 ? 'emerald' : 'rose'}" style="padding:16px 22px;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <div>
            <div style="font-size:15px;font-weight:800;color:${trueNetPocket >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};display:flex;align-items:center;gap:6px;">
              <i data-lucide="wallet" style="width:16px;height:16px;"></i>
              <span>លទ្ធផលសរុប — ${ERP.escapeHtml(scopeLabel)}</span>
            </div>
            <div class="mono" style="font-size:12px;color:var(--text-secondary);margin-top:3px;">
              លទ្ធផលលក់ផ្ទាល់ខ្លួន (${fmtSignedUSD(personalSalesResult)}) − ចំណាយផ្ទាល់ខ្លួន (${ERP.fmtUSD(stats.expense)})
            </div>
          </div>
          <div class="mono" style="font-size:26px;font-weight:800;color:${trueNetPocket >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">
            ${fmtSignedUSD(trueNetPocket)}
          </div>
        </div>
      </div>
    `;
  }

  if (tab === 'business') {
    const avgBoxes = stats.orders > 0 ? (stats.boxes / stats.orders).toFixed(1) : '0.0';
    const shownRev = isFullBiz ? stats.totalBizRevenue : stats.revenue;
    const shownRevLabel = isFullBiz ? 'ចំណូលសរុប' : 'ចំណូលលក់';
    const shownRevSub = isFullBiz
      ? `លក់ ${ERP.fmtUSD(stats.revenue)} + ភាគលាភ ${ERP.fmtUSD(stats.dividend)}`
      : `${ERP.fmtInt(stats.boxes)} ប្រអប់ • ${ERP.fmtInt(stats.orders)} កុម្ម៉ង់`;
    const shownOpex = isFullBiz ? stats.fullBizOpex : stats.personalOpex;
    const shownOpexSub = isFullBiz
      ? `Boost ${ERP.fmtUSD(stats.boost)} + ដឹក ${ERP.fmtUSD(stats.shipFee)} + ក្រុម ${ERP.fmtUSD(stats.teamExpense)}`
      : `Boost ${ERP.fmtUSD(stats.boost)} + ដឹក ${ERP.fmtUSD(stats.shipFee)}`;
    const shownResult = isFullBiz ? bizResult : personalSalesResult;
    const shownResultLabel = isFullBiz ? 'លទ្ធផលអាជីវកម្ម' : 'លទ្ធផលលក់ផ្ទាល់ខ្លួន';

    return `
      <div class="grid-4">
        <div class="kpi-card card-lift">
          <div class="kpi-top"><span class="kpi-label">${shownRevLabel}</span><span class="kpi-icon emerald"><i data-lucide="trending-up"></i></span></div>
          <div class="kpi-value" style="color:var(--emerald-text);">${ERP.fmtUSD(shownRev)}</div>
          <div class="kpi-sub">${shownRevSub}</div>
        </div>

        <div class="kpi-card card-lift">
          <div class="kpi-top"><span class="kpi-label">ថ្លៃដើម</span><span class="kpi-icon blue"><i data-lucide="package"></i></span></div>
          <div class="kpi-value" style="color:var(--blue-text);">${stats.cogs > 0 ? '-' + ERP.fmtUSD(stats.cogs) : '$0.00'}</div>
          <div class="kpi-sub">ថ្លៃផលិតផល (${ERP.fmtInt(stats.boxes)} ប្រអប់)</div>
        </div>

        <div class="kpi-card card-lift" onclick="openBoostModal(${yearNum})" style="cursor:pointer;" title="ចុចដើម្បីមើលតារាង Boost">
          <div class="kpi-top"><span class="kpi-label">ថ្លៃប្រតិបត្តិការសរុប</span><span class="kpi-icon" style="background:rgba(14,165,233,0.20);border:1px solid rgba(56,189,248,0.35);"><svg style="width:18px;height:18px;display:block;" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M24 9.5L36.2 35.8C37.0 37.5 35.0 39.2 33.3 38.2L24 32.6L14.7 38.2C13.0 39.2 11.0 37.5 11.8 35.8L24 9.5Z" fill="#FFFFFF"/></svg></span></div>
          <div class="kpi-value" style="color:var(--gold-text);">${shownOpex > 0 ? '-' + ERP.fmtUSD(shownOpex) : '$0.00'}</div>
          <div class="kpi-sub">${shownOpexSub}</div>
        </div>

        <div class="kpi-card card-lift" ${isMgr ? 'onclick="toggleAnalyticsBizMode()" style="cursor:pointer;" title="ចុចដើម្បីប្តូររវាង លទ្ធផលអាជីវកម្ម និង លទ្ធផលលក់ផ្ទាល់ខ្លួន"' : ''}>
          <div class="kpi-top">
            <span class="kpi-label">${shownResultLabel}</span>
            ${isFullBiz ? `<span class="kpi-icon emerald" onclick="event.stopPropagation(); openManagerLedgerModal(${yearNum});" style="cursor:pointer;" title="មើលបញ្ជី Manager Ledger"><i data-lucide="landmark"></i></span>` : `<span class="kpi-icon emerald"><i data-lucide="badge-dollar-sign"></i></span>`}
          </div>
          <div class="kpi-value" style="color:${shownResult >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">${fmtSignedUSD(shownResult)}</div>
          <div class="kpi-sub">${isMgr ? 'ចុចលើកាតដើម្បីប្តូររបៀបមើល ⇄' : 'ចំណូលលក់ − ថ្លៃដើម − ប្រតិបត្តិការ'}</div>
        </div>
      </div>

      <div class="hero-banner indigo" style="padding:14px 20px;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div>
            <strong style="font-size:14px;color:var(--indigo-text);display:inline-flex;align-items:center;gap:6px;"><i data-lucide="package" style="width:15px;height:15px;"></i> ទិន្នផលលក់ — ${ERP.escapeHtml(scopeLabel)}</strong>
            <div class="mono" style="font-size:12px;color:var(--text-secondary);margin-top:2px;">លក់បាន ${ERP.fmtInt(stats.boxes)} ប្រអប់ • ${ERP.fmtInt(stats.orders)} កុម្ម៉ង់</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${isMgr ? `<button type="button" class="badge neutral" onclick="toggleAnalyticsBizMode()" style="cursor:pointer;">${isFullBiz ? 'ប្តូរទៅ៖ លក់ផ្ទាល់ខ្លួន ⇄' : 'ប្តូរទៅ៖ អាជីវកម្មសរុប ⇄'}</button>` : ''}
            <span class="badge indigo mono" style="font-size:13px;">មធ្យម ${avgBoxes} ប្រអប់ / កុម្ម៉ង់</span>
          </div>
        </div>
      </div>
    `;
  }

  // Expenses Perspective Tab
  const dailyAvg = stats.activeDays > 0 ? stats.expense / stats.activeDays : 0;
  return `
    <div class="grid-4">
      <div class="kpi-card card-lift">
        <div class="kpi-top"><span class="kpi-label">ចំណាយសរុប (${ERP.escapeHtml(scopeLabel)})</span><span class="kpi-icon rose"><i data-lucide="wallet"></i></span></div>
        <div class="kpi-value" style="color:var(--rose-text);">${ERP.fmtUSD(stats.expense)}</div>
        <div class="kpi-sub">ចំណាយផ្ទាល់ខ្លួន &amp; ប្រតិបត្តិការ</div>
      </div>

      <div class="kpi-card card-lift">
        <div class="kpi-top"><span class="kpi-label">ចំនួនប្រតិបត្តិការ</span><span class="kpi-icon blue"><i data-lucide="list-ordered"></i></span></div>
        <div class="kpi-value">${ERP.fmtInt(stats.expCount)} <span style="font-size:14px;color:var(--text-muted);font-weight:600;">ដង</span></div>
        <div class="kpi-sub">ក្នុងរយៈពេល ${stats.activeDays} ថ្ងៃ</div>
      </div>

      <div class="kpi-card card-lift">
        <div class="kpi-top"><span class="kpi-label">មធ្យមចំណាយ / ថ្ងៃ</span><span class="kpi-icon gold"><i data-lucide="calendar-clock"></i></span></div>
        <div class="kpi-value" style="color:var(--gold-text);">${ERP.fmtUSD(dailyAvg)}</div>
        <div class="kpi-sub">គិតតាមថ្ងៃដែលមានចំណាយ</div>
      </div>

      <div class="kpi-card card-lift">
        <div class="kpi-top"><span class="kpi-label">ចំណាយខ្ពស់បំផុត ១ ដង</span><span class="kpi-icon orange"><i data-lucide="arrow-up-right"></i></span></div>
        <div class="kpi-value" style="color:var(--orange-text);">${ERP.fmtUSD(stats.maxExpense)}</div>
        <div class="kpi-sub truncate">${ERP.escapeHtml(stats.maxExpenseDesc || '—')}</div>
      </div>
    </div>
  `;
}

window.Views.analytics = function () {
  const data = DataService.data || {};
  const year = AppState.selectedYear || String(new Date().getFullYear());
  const tab = AppState.analyticsTab || 'all';
  const drillKey = AppState.analyticsMonthKey; // null = Annual, 'YYYY-MM' = Month
  const expMode = AppState.analyticsExpenseChartMode || 'donut';
  const isMgr = isAnalyticsManager();

  const yearSales = (data.personalSales || []).filter(s => (s.isoDate || '').startsWith(year));
  const yearExp = (data.expenses || []).filter(e => (e.isoDate || '').startsWith(year));

  // Monthly aggregates for the selected year
  const monthlyStats = window.KH_MONTHS.map((name, i) => {
    const mNum = i + 1;
    const mKey = `${year}-${String(mNum).padStart(2, '0')}`;
    const mSales = yearSales.filter(s => (s.isoDate || '').startsWith(mKey));
    const mExp = yearExp.filter(e => (e.isoDate || '').startsWith(mKey));
    const rev = mSales.reduce((s, r) => s + (r.totalAmount || 0), 0);
    const prof = mSales.reduce((s, r) => s + (r.profit || 0), 0);
    const cogs = mSales.reduce((s, r) => s + (r.stock || 0), 0);
    const shipFee = mSales.reduce((s, r) => s + (r.shipFee || 0), 0);
    const boxes = mSales.reduce((s, r) => s + (r.totalBoxQty || 0), 0);
    const exp = mExp.reduce((s, r) => s + (r.amount || 0), 0);
    const boost = getDesktopBoostForMonth(year, mNum);
    const led = isMgr ? getDesktopManagerLedgerForMonth(year, mNum) : { dividend: 0, teamExpense: 0, netTeam: 0 };
    const personalSalesResult = prof - boost;
    const bizResult = personalSalesResult + led.netTeam;
    return {
      monthKey: mKey, mNum, label: `ខែ ${mNum}`, name,
      revenue: rev, profit: prof, cogs, shipFee, boxes, orders: mSales.length,
      expense: exp, expCount: mExp.length, boost,
      dividend: led.dividend, teamExpense: led.teamExpense, netTeam: led.netTeam,
      personalSalesResult, bizResult
    };
  });

  // Active scope data (Month or Full Year)
  const scopeSales = drillKey ? yearSales.filter(s => (s.isoDate || '').startsWith(drillKey)) : yearSales;
  const scopeExp = drillKey ? yearExp.filter(e => (e.isoDate || '').startsWith(drillKey)) : yearExp;
  const activeMonthObj = drillKey ? monthlyStats.find(m => m.monthKey === drillKey) : null;
  const scopeBoost = activeMonthObj ? activeMonthObj.boost : monthlyStats.reduce((s, m) => s + m.boost, 0);
  const scopeDividend = activeMonthObj ? activeMonthObj.dividend : monthlyStats.reduce((s, m) => s + m.dividend, 0);
  const scopeTeamExpense = activeMonthObj ? activeMonthObj.teamExpense : monthlyStats.reduce((s, m) => s + m.teamExpense, 0);
  const scopeNetTeam = Math.round((scopeDividend - scopeTeamExpense) * 100) / 100;

  let maxExpense = 0, maxExpenseDesc = '—';
  const expDaysSet = new Set();
  scopeExp.forEach(e => {
    if (e.isoDate) expDaysSet.add(e.isoDate);
    if ((e.amount || 0) > maxExpense) {
      maxExpense = e.amount || 0;
      maxExpenseDesc = e.description || e.category || '—';
    }
  });

  const scopeRevenue = scopeSales.reduce((s, r) => s + (r.totalAmount || 0), 0);
  const scopeProfit = scopeSales.reduce((s, r) => s + (r.profit || 0), 0);
  const scopeCogs = scopeSales.reduce((s, r) => s + (r.stock || 0), 0);
  const scopeShipFee = scopeSales.reduce((s, r) => s + (r.shipFee || 0), 0);
  const scopePersonalSalesResult = scopeProfit - scopeBoost;
  const scopeBizResult = scopePersonalSalesResult + scopeNetTeam;

  const scopeStats = {
    revenue: scopeRevenue,
    totalBizRevenue: scopeRevenue + scopeDividend,
    profit: scopeProfit,
    cogs: scopeCogs,
    shipFee: scopeShipFee,
    personalOpex: scopeBoost + scopeShipFee,
    fullBizOpex: scopeBoost + scopeShipFee + scopeTeamExpense,
    boxes: scopeSales.reduce((s, r) => s + (r.totalBoxQty || 0), 0),
    orders: scopeSales.length,
    expense: scopeExp.reduce((s, r) => s + (r.amount || 0), 0),
    expCount: scopeExp.length,
    boost: scopeBoost,
    dividend: scopeDividend,
    teamExpense: scopeTeamExpense,
    netTeam: scopeNetTeam,
    personalSalesResult: scopePersonalSalesResult,
    bizResult: scopeBizResult,
    activeDays: expDaysSet.size || 1,
    maxExpense,
    maxExpenseDesc
  };

  const scopeLabel = drillKey
    ? `ខែ${window.KH_MONTHS[parseInt(drillKey.split('-')[1], 10) - 1]} ${year}`
    : `ឆ្នាំ ${year}`;

  // Product mix for current scope
  const prodTotals = {
    'KN': scopeSales.reduce((s, r) => s + (r.qtyKN || 0), 0),
    'P D.O': scopeSales.reduce((s, r) => s + (r.qtyPDO || 0), 0),
    'YL': scopeSales.reduce((s, r) => s + (r.qtyYL || 0), 0),
    'YLP': scopeSales.reduce((s, r) => s + (r.qtyYLP || 0), 0),
    'Emmi': scopeSales.reduce((s, r) => s + (r.qtyEmmi || 0), 0),
    'SG Pro': scopeSales.reduce((s, r) => s + (r.qtySG || 0), 0)
  };

  // Build Daily Chart & Daily Table when Month is selected
  let mainChartSectionHtml = '';
  let detailTableHtml = '';

  if (tab === 'expenses' && expMode === 'donut') {
    mainChartSectionHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="pie-chart" style="color:var(--rose);"></i> រង្វង់ភាគរយការចំណាយតាមប្រភេទ (${ERP.escapeHtml(scopeLabel)})</div>
            <div class="card-subtitle">ប៉ះលើផ្នែករង្វង់ ឬប្រភេទដើម្បីមើលបញ្ជីចំណាយលម្អិត</div>
          </div>
          <div class="tab-bar">
            <button type="button" class="tab-btn ${expMode === 'donut' ? 'active' : ''}" onclick="setAnalyticsExpenseChartMode('donut')">រង្វង់ភាគរយ (%)</button>
            <button type="button" class="tab-btn ${expMode === 'trend' ? 'active' : ''}" onclick="setAnalyticsExpenseChartMode('trend')">និន្នាការ (Bars)</button>
          </div>
        </div>
        ${renderExpenseDonutSection(scopeExp, scopeLabel)}
      </div>
    `;
  } else if (drillKey) {
    const [yr, mo] = drillKey.split('-');
    const daysInMonth = new Date(parseInt(yr, 10), parseInt(mo, 10), 0).getDate();
    const isBoxMetric = (tab === 'business' && AppState.analyticsChartMetric === 'boxes');
    const _nowD = new Date();
    const _todayIso = `${_nowD.getFullYear()}-${String(_nowD.getMonth() + 1).padStart(2, '0')}-${String(_nowD.getDate()).padStart(2, '0')}`;
    const dailyRows = [];
    let maxBar = isBoxMetric ? 1 : 50;

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${drillKey}-${String(d).padStart(2, '0')}`;
      const dSales = scopeSales.filter(s => s.isoDate === iso);
      const dExp = scopeExp.filter(e => e.isoDate === iso);
      const rev = dSales.reduce((s, r) => s + (r.totalAmount || 0), 0);
      const prof = dSales.reduce((s, r) => s + (r.profit || 0), 0);
      const boxes = dSales.reduce((s, r) => s + (r.totalBoxQty || 0), 0);
      const exp = dExp.reduce((s, r) => s + (r.amount || 0), 0);
      if (isBoxMetric) {
        if (boxes > maxBar) maxBar = boxes;
      } else {
        if (rev > maxBar) maxBar = rev;
        if (exp > maxBar) maxBar = exp;
      }
      dailyRows.push({ day: d, iso, date: `${String(d).padStart(2, '0')}/${mo}/${yr}`, orders: dSales.length, boxes, rev, prof, exp, net: prof - exp });
    }

    const activeDailyRows = dailyRows.filter(r => r.orders > 0 || r.exp > 0).reverse();

    mainChartSectionHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="bar-chart-2" style="color:${isBoxMetric ? 'var(--gold)' : 'var(--emerald)'};"></i> ក្រាហ្វិកប្រចាំថ្ងៃ — ${ERP.escapeHtml(scopeLabel)}</div>
            <div class="card-subtitle">${tab === 'expenses' ? 'ចំណាយប្រចាំថ្ងៃ' : (tab === 'business' ? (isBoxMetric ? 'ចំនួនប្រអប់លក់ប្រចាំថ្ងៃ (ចុចលើសសរ ឬប៊ូតុង $ | ប្រអប់)' : 'ចំណូលលក់ប្រចាំថ្ងៃ (ចុចលើសសរ ឬប៊ូតុង $ | ប្រអប់)') : 'ប្រៀបធៀបចំណូលលក់ និងចំណាយប្រចាំថ្ងៃ')}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            ${tab === 'expenses' ? `
              <div class="tab-bar">
                <button type="button" class="tab-btn" onclick="setAnalyticsExpenseChartMode('donut')">រង្វង់ភាគរយ (%)</button>
                <button type="button" class="tab-btn active" onclick="setAnalyticsExpenseChartMode('trend')">និន្នាការ (Bars)</button>
              </div>
            ` : (tab === 'business' ? renderDesktopMetricPillHtml(isBoxMetric) : `
              <div class="legend-row">
                <span class="legend-item"><span class="legend-dot" style="background:var(--emerald);"></span>ចំណូល</span>
                <span class="legend-item"><span class="legend-dot" style="background:var(--rose);"></span>ចំណាយ</span>
              </div>
            `)}
          </div>
        </div>

        <div ${tab === 'business' ? 'onclick="toggleDesktopAnalyticsMetric()" title="ចុចលើសសរដើម្បីឆ្លាស់ $ ⇄ ប្រអប់"' : ''} style="overflow-x:auto;padding-top:8px;${tab === 'business' ? 'cursor:pointer;' : ''}">
          <div style="display:flex;align-items:flex-end;gap:6px;min-width:820px;height:244px;padding:20px 6px 26px;border-bottom:1px solid var(--border-subtle);">
            ${dailyRows.map(dd => {
              const isToday = dd.iso === _todayIso;
              if (isBoxMetric) {
                const boxH = dd.boxes > 0 ? Math.max(6, Math.round((dd.boxes / maxBar) * 165)) : 2;
                return `
                  <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;">
                    <div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;height:186px;">
                      <span class="mono" style="font-size:9px;font-weight:800;color:var(--gold-text);line-height:1;white-space:nowrap;">${dd.boxes > 0 ? dd.boxes : ''}</span>
                      <div title="ថ្ងៃទី ${dd.day}: ${dd.boxes} ប្រអប់ (${ERP.fmtUSD(dd.rev)})" style="width:14px;height:${boxH}px;border-radius:4px 4px 0 0;background:linear-gradient(to top,#EA580C,#FBBF24);"></div>
                    </div>
                    <span class="mono" style="font-size:10px;font-weight:${isToday ? '800' : '600'};color:${isToday ? 'var(--orange-text)' : 'var(--text-muted)'};">${dd.day}</span>
                  </div>
                `;
              }
              const revH = dd.rev > 0 ? Math.max(6, Math.round((dd.rev / maxBar) * 165)) : 2;
              const expH = dd.exp > 0 ? Math.max(6, Math.round((dd.exp / maxBar) * 165)) : 2;
              const topLbl = tab === 'expenses'
                ? (dd.exp > 0 ? '$' + Math.round(dd.exp) : '')
                : (dd.rev > 0 ? '$' + Math.round(dd.rev) : '');
              const lblCol = tab === 'expenses' ? 'var(--rose-text)' : 'var(--emerald-text)';
              return `
                <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;">
                  <div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;height:186px;">
                    <span class="mono" style="font-size:9px;font-weight:800;color:${lblCol};line-height:1;white-space:nowrap;">${topLbl}</span>
                    <div style="display:flex;align-items:flex-end;gap:2px;">
                      ${tab !== 'expenses' ? `<div title="ថ្ងៃទី ${dd.day}: ចំណូល ${ERP.fmtUSD(dd.rev)} (${dd.boxes} ប្រអប់)" style="width:10px;height:${revH}px;border-radius:4px 4px 0 0;background:linear-gradient(to top,#059669,#34D399);"></div>` : ''}
                      ${tab !== 'business' ? `<div title="ថ្ងៃទី ${dd.day}: ចំណាយ ${ERP.fmtUSD(dd.exp)}" style="width:10px;height:${expH}px;border-radius:4px 4px 0 0;background:linear-gradient(to top,#E11D48,#FB7185);"></div>` : ''}
                    </div>
                  </div>
                  <span class="mono" style="font-size:10px;font-weight:${isToday ? '800' : '600'};color:${isToday ? 'var(--orange-text)' : 'var(--text-muted)'};">${dd.day}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    detailTableHtml = `
      <div class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="table-2" style="color:var(--orange);"></i> របាយការណ៍លម្អិតប្រចាំថ្ងៃ (${ERP.escapeHtml(scopeLabel)})</div>
          <span class="badge neutral">តម្រៀបពីថ្មីទៅចាស់ (Z-A)</span>
        </div>
        <div class="erp-table-wrap" style="max-height:420px;">
          <table class="erp-table">
            <thead>
              <tr>
                <th>ថ្ងៃទី</th>
                <th class="text-center">កុម្ម៉ង់</th>
                <th class="text-center">ប្រអប់</th>
                <th class="text-right">ចំណូល ($)</th>
                <th class="text-right">លទ្ធផលលក់ ($)</th>
                <th class="text-right">ចំណាយ ($)</th>
                <th class="text-right">លទ្ធផលសរុប ($)</th>
              </tr>
            </thead>
            <tbody>
              ${activeDailyRows.map(r => `
                <tr>
                  <td class="mono" style="font-weight:700;">${r.date}</td>
                  <td class="text-center mono">${r.orders}</td>
                  <td class="text-center mono" style="font-weight:700;">${r.boxes}</td>
                  <td class="text-right mono" style="font-weight:800;color:var(--emerald-text);">${ERP.fmtUSD(r.rev)}</td>
                  <td class="text-right mono" style="color:var(--blue-text);font-weight:700;">${ERP.fmtUSD(r.prof)}</td>
                  <td class="text-right mono" style="color:var(--rose-text);font-weight:700;">${r.exp > 0 ? '-' + ERP.fmtUSD(r.exp) : '$0.00'}</td>
                  <td class="text-right mono" style="font-weight:800;color:${r.net >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">${ERP.fmtUSD(r.net)}</td>
                </tr>
              `).join('') || '<tr><td colspan="7" class="empty-state">មិនមានទិន្នន័យប្រតិបត្តិការក្នុងខែនេះទេ</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else {
    // Annual View: Full-Width Dual-Pill Animated SVG Trend
    mainChartSectionHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">
              <i data-lucide="bar-chart-3" style="color:var(--orange);"></i>
              ${tab === 'expenses' ? 'និន្នាការចំណាយប្រចាំខែ' : 'និន្នាការចំណូលលក់ប្រចាំខែ'} (${year})
            </div>
            <div class="card-subtitle">ប្រៀបធៀបសន្ទុះប្រចាំខែ ១ ដល់ ១២ (ចុចលើខែណាមួយដើម្បីមើលប្រចាំថ្ងៃ)</div>
          </div>
          ${tab === 'expenses' ? `
            <div class="tab-bar">
              <button type="button" class="tab-btn" onclick="setAnalyticsExpenseChartMode('donut')">រង្វង់ភាគរយ (%)</button>
              <button type="button" class="tab-btn active" onclick="setAnalyticsExpenseChartMode('trend')">និន្នាការ</button>
            </div>
          ` : '<span class="badge gold">Annual Trend</span>'}
        </div>
        ${renderAnnualTrendSvg(monthlyStats, tab, year)}
      </div>
    `;

    detailTableHtml = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">ទិន្នន័យសង្ខេបតាមខែ — ឆ្នាំ ${year} (ចុចលើខែដើម្បីវិភាគប្រចាំថ្ងៃ)</div>
        </div>
        <div class="grid-4">
          ${monthlyStats.map(m => {
            const net = (isMgr ? m.bizResult : m.personalSalesResult) - m.expense;
            return `
              <div onclick="selectAnalyticsMonth('${m.monthKey}')" class="card-lift"
                   style="cursor:pointer;padding:14px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                  <strong style="font-size:13px;">ខែ${m.name}</strong>
                  <span class="badge neutral">${ERP.fmtInt(m.boxes)} ប្រអប់</span>
                </div>
                <div class="mono" style="font-size:17px;font-weight:800;color:var(--emerald-text);">${ERP.fmtUSD(m.revenue)}</div>
                <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted);margin-top:6px;">
                  <span>លទ្ធផល៖ ${fmtSignedUSD(isMgr ? m.bizResult : m.personalSalesResult)}</span>
                  <span style="color:var(--rose-text);">ចំណាយ៖ ${ERP.fmtUSD(m.expense)}</span>
                </div>
                <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle);display:flex;justify-content:space-between;font-size:11px;">
                  <span style="color:var(--text-muted);">លទ្ធផលសរុប៖</span>
                  <strong class="mono" style="color:${net >= 0 ? 'var(--emerald-text)' : 'var(--rose-text)'};">${fmtSignedUSD(net)}</strong>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  return `
    <div class="view-wrap">
      <!-- Top Control Bar: Perspective Tabs + Year Selector + Month Capsule Strip -->
      <div class="card" style="padding:16px 20px;display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <!-- 3 Perspective Tabs (Matching Mobile Parity) -->
          <div class="tab-bar">
            <button type="button" class="tab-btn ${tab === 'all' ? 'active' : ''}" onclick="setAnalyticsTab('all')">
              <i data-lucide="layers"></i> ទិដ្ឋភាពរួម
            </button>
            <button type="button" class="tab-btn ${tab === 'business' ? 'active' : ''}" onclick="setAnalyticsTab('business')">
              <i data-lucide="briefcase"></i> អាជីវកម្ម
            </button>
            <button type="button" class="tab-btn ${tab === 'expenses' ? 'active' : ''}" onclick="setAnalyticsTab('expenses')">
              <i data-lucide="wallet"></i> ការចំណាយ
            </button>
          </div>

          <!-- Year Selector + Boost & Manager Ledger Buttons -->
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <select class="form-input mono" style="width:110px;height:36px;font-weight:700;" onchange="setAnalyticsYear(this.value)">
              ${[...new Set([...ANALYTICS_YEARS, String(new Date().getFullYear()), year])].sort().map(y => `<option value="${y}" ${year === y ? 'selected' : ''}>ឆ្នាំ ${y}</option>`).join('')}
            </select>
            <button type="button" class="header-btn primary" onclick="openBoostModal(${year})">
              <span style="width:18px;height:18px;border-radius:6px;background:rgba(14,165,233,0.22);border:1px solid rgba(56,189,248,0.40);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"><svg style="width:11px;height:11px;display:block;" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M24 9.5L36.2 35.8C37.0 37.5 35.0 39.2 33.3 38.2L24 32.6L14.7 38.2C13.0 39.2 11.0 37.5 11.8 35.8L24 9.5Z" fill="#FFFFFF"/></svg></span> តារាង Boost
            </button>
            ${isMgr ? `
              <button type="button" class="header-btn" onclick="openManagerLedgerModal(${year})">
                <i data-lucide="landmark"></i> ភាគលាភ &amp; ក្រុម
              </button>
            ` : ''}
          </div>
        </div>

        <!-- Month Capsule Track (ប្រចាំឆ្នាំ + ខែ ១ ដល់ ១២ + លោតទៅខែបច្ចុប្បន្ន) -->
        <div style="display:flex;align-items:center;gap:6px;overflow-x:auto;padding-bottom:2px;">
          <button type="button" onclick="jumpToCurrentDesktopAnalyticsMonth()" title="លោតទៅខែបច្ចុប្បន្ន"
                  class="filter-pill" style="white-space:nowrap;font-weight:800;border-color:var(--orange-border, rgba(249,115,22,0.4));color:var(--orange-text, #f97316);">
            ខែបច្ចុប្បន្ន
          </button>
          <button type="button" onclick="selectAnalyticsMonth(null)"
                  class="filter-pill ${!drillKey ? 'active' : ''}" style="white-space:nowrap;">
            ទាំងអស់ (${year})
          </button>
          ${monthlyStats.map(m => `
            <button type="button" onclick="selectAnalyticsMonth('${m.monthKey}')"
                    class="filter-pill ${drillKey === m.monthKey ? 'active' : ''}" style="white-space:nowrap;">
              ${m.name}
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Dynamic KPI Grid + True Net Pocket Cash / Volume Highlight -->
      ${renderAnalyticsKpiBlock(tab, scopeStats, scopeLabel, year)}

      <!-- Main Chart (Daily Bars / Annual Trend / Interactive Expense Donut) -->
      ${mainChartSectionHtml}

      <!-- Detail Breakdown (Daily Table or 12-Month Grid) -->
      ${detailTableHtml}
    </div>
  `;
};
