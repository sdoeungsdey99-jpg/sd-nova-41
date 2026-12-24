/**
 * View 5: Daily Sales Report (របាយការណ៍លក់ប្រចាំថ្ងៃ)
 * - Clean banner without 9:00 PM in title
 * - Clean metadata inputs (no pre-filled values, not sticky)
 * - Pill steppers (− / +) & AUTO formula: ឆាតសរុប = គោលដៅ + ប៉ះដៃ
 * - Exact Telegram Report format preview + 1-click Copy & Telegram Share
 * - Past Reports Table filtered by selected date/period with Sticky Header
 */

window.Views = window.Views || {};

function buildDailyReportMessage() {
  const f = AppState.dailyReportForm;
  const chatTarget = Math.max(0, parseInt(f.chatTarget, 10) || 0);
  const chatMistake = Math.max(0, parseInt(f.chatMistake, 10) || 0);
  const chatTotal = chatTarget + chatMistake;
  const callDirect = Math.max(0, parseInt(f.callDirect, 10) || 0);

  const buyNewP = Math.max(0, parseInt(f.buyNewP, 10) || 0);
  const buyNewB = Math.max(0, parseInt(f.buyNewB, 10) || 0);
  const buyOldP = Math.max(0, parseInt(f.buyOldP, 10) || 0);
  const buyOldB = Math.max(0, parseInt(f.buyOldB, 10) || 0);
  const buyFollowP = Math.max(0, parseInt(f.buyFollowP, 10) || 0);
  const buyFollowB = Math.max(0, parseInt(f.buyFollowB, 10) || 0);

  const totalBoxes = buyNewB + buyOldB + buyFollowB;
  const dateStr = (f.date || '').trim() || ERP.isoToDDMMYYYY(AppState.selectedDate);
  const pageStr = (f.page || '').trim() || '—';
  const staffStr = (f.staff || '').trim() || '—';

  return `🔰 របាយការណ៍លក់ប្រចាំថ្ងៃ ទី ${dateStr}
ផេក៖ ${pageStr}
អ្នកលក់៖ ${staffStr}
━━━━━━━━━━━
📊 សរុបលក់បាន៖ ${totalBoxes} ប្រអប់ 🏆

• ឆាតសរុប៖ ${chatTotal} នាក់ (គោលដៅ: ${chatTarget} | ប៉ះដៃ: ${chatMistake})
• ខលផ្ទាល់៖ ${callDirect} នាក់
+ លទ្ធផលលក់ជាក់ស្តែង:
• ភ្ញៀវថ្មីទិញ៖ ${buyNewP} នាក់ ➔ ${buyNewB} ប្រអប់
• ភ្ញៀវចាស់ទិញថែម៖ ${buyOldP} នាក់ ➔ ${buyOldB} ប្រអប់
• ភ្ញៀវបាន Follow Up៖ ${buyFollowP} នាក់ ➔ ${buyFollowB} ប្រអប់
━━━━━━━━━━━
⏰ ម៉ោងរាយការណ៍៖ ៩:០០ យប់`;
}

window.updateReportField = function (field, value) {
  if (['date', 'page', 'staff'].includes(field)) {
    AppState.dailyReportForm[field] = value;
  } else {
    AppState.dailyReportForm[field] = Math.max(0, parseInt(value, 10) || 0);
  }
  syncDailyReportLiveUI();
};

window.stepReportField = function (field, delta) {
  const cur = parseInt(AppState.dailyReportForm[field], 10) || 0;
  const next = Math.max(0, cur + delta);
  AppState.dailyReportForm[field] = next;
  const inp = document.getElementById(`rep-input-${field}`);
  if (inp) inp.value = next;
  syncDailyReportLiveUI();
};

function syncDailyReportLiveUI() {
  const f = AppState.dailyReportForm;
  const chatTotal = (parseInt(f.chatTarget, 10) || 0) + (parseInt(f.chatMistake, 10) || 0);
  const totalBoxes = (parseInt(f.buyNewB, 10) || 0) + (parseInt(f.buyOldB, 10) || 0) + (parseInt(f.buyFollowB, 10) || 0);
  const totalPeople = (parseInt(f.buyNewP, 10) || 0) + (parseInt(f.buyOldP, 10) || 0) + (parseInt(f.buyFollowP, 10) || 0);

  const chatTotalEl = document.getElementById('rep-input-chatTotal');
  if (chatTotalEl) chatTotalEl.value = chatTotal;

  const boxesEl = document.getElementById('rep-summary-boxes');
  if (boxesEl) boxesEl.textContent = totalBoxes;

  const ordersEl = document.getElementById('rep-summary-orders');
  if (ordersEl) ordersEl.textContent = totalPeople;

  const previewEl = document.getElementById('rep-telegram-preview');
  if (previewEl) previewEl.textContent = buildDailyReportMessage();
}

window.copyDailyReportText = function () {
  ERP.copyText(buildDailyReportMessage(), 'បានចម្លងរបាយការណ៍លក់រួចរាល់ ✓');
};

window.sendDailyReportTelegram = function () {
  const msg = encodeURIComponent(buildDailyReportMessage());
  window.open(`https://t.me/share/url?url=&text=${msg}`, '_blank');
};

function renderStepper(field, val) {
  return `
    <div class="stepper-pill">
      <button type="button" class="stepper-btn" onclick="stepReportField('${field}', -1)">−</button>
      <input type="number" min="0" id="rep-input-${field}" class="stepper-input"
             value="${val}" oninput="updateReportField('${field}', this.value)">
      <button type="button" class="stepper-btn" onclick="stepReportField('${field}', 1)">+</button>
    </div>
  `;
}

window.Views.daily_report = function () {
  const f = AppState.dailyReportForm;
  const chatTotal = (parseInt(f.chatTarget, 10) || 0) + (parseInt(f.chatMistake, 10) || 0);
  const totalBoxes = (parseInt(f.buyNewB, 10) || 0) + (parseInt(f.buyOldB, 10) || 0) + (parseInt(f.buyFollowB, 10) || 0);
  const totalPeople = (parseInt(f.buyNewP, 10) || 0) + (parseInt(f.buyOldP, 10) || 0) + (parseInt(f.buyFollowP, 10) || 0);

  const periodLabel = ERP.getActivePeriodLabel();
  const allReports = (DataService.data || {}).dailyReportEntries || [];
  const filteredReports = ERP.sortZA(allReports.filter(r => ERP.matchesPeriod(r.isoDate)));

  return `
    <div class="view-wrap">
      <!-- Top Hero Banner (Clean title without 9:00 PM) -->
      <div class="hero-banner emerald">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
              <span class="badge emerald">BOSTAR GROUP STANDARD FORM</span>
              <span class="badge neutral">${ERP.escapeHtml(periodLabel)}</span>
            </div>
            <h2 style="font-size:1.25rem;font-weight:800;color:var(--text-primary);">របាយការណ៍លក់ប្រចាំថ្ងៃ</h2>
            <p style="font-size:12.5px;color:var(--text-secondary);margin-top:3px;">
              ផ្ទៀងផ្ទាត់ និងសង្ខេបចំនួនឆាត គោលដៅ ប៉ះដៃ ខលផ្ទាល់ ភ្ញៀវថ្មី ភ្ញៀវចាស់ Follow Up និងប្រអប់លក់សរុប
            </p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <button type="button" class="header-btn" onclick="copyDailyReportText()">
              <i data-lucide="copy"></i> ចម្លងរបាយការណ៍
            </button>
            <button type="button" class="header-btn emerald" onclick="sendDailyReportTelegram()">
              <i data-lucide="send"></i> ផ្ញើទៅ Telegram
            </button>
          </div>
        </div>
      </div>

      <!-- Main 2-Column Workspace: Left Form | Right Live Telegram Preview -->
      <div class="grid-12">
        <!-- Left: Entry Form -->
        <div class="card col-7" style="display:flex;flex-direction:column;gap:18px;">
          <div class="card-header" style="margin-bottom:0;">
            <div class="card-title"><i data-lucide="pen-line" style="color:var(--emerald);"></i> ទម្រង់បញ្ចូលទិន្នន័យរបាយការណ៍</div>
            <span class="badge neutral mono">${ERP.escapeHtml(f.date)}</span>
          </div>

          <!-- Metadata Row (Not sticky, clean empty Page/Staff inputs) -->
          <div class="grid-3">
            <div>
              <label class="form-label">កាលបរិច្ឆេទ</label>
              <input type="text" class="form-input mono" value="${ERP.escapeHtml(f.date)}"
                     oninput="updateReportField('date', this.value)">
            </div>
            <div>
              <label class="form-label">ឈ្មោះផេក</label>
              <input type="text" class="form-input" value="${ERP.escapeHtml(f.page)}"
                     placeholder="បញ្ចូលឈ្មោះផេក..."
                     oninput="updateReportField('page', this.value)">
            </div>
            <div>
              <label class="form-label">អ្នកលក់</label>
              <input type="text" class="form-input" value="${ERP.escapeHtml(f.staff)}"
                     placeholder="បញ្ចូលឈ្មោះអ្នកលក់..."
                     oninput="updateReportField('staff', this.value)">
            </div>
          </div>

          <!-- Chat & Call Performance (with AUTO formula) -->
          <div style="padding:16px;border-radius:14px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
            <div style="font-size:13px;font-weight:800;margin-bottom:12px;color:var(--text-primary);">
              ស្ថិតិឆាត &amp; ការទាក់ទង (រូបមន្ត៖ ឆាតសរុប = គោលដៅ + ប៉ះដៃ)
            </div>
            <div class="grid-4">
              <div>
                <label class="form-label" style="color:var(--blue-text);">ឆាតសរុប (AUTO)</label>
                <div class="auto-calc-box">
                  <i data-lucide="calculator" style="width:15px;height:15px;color:var(--blue-text);flex-shrink:0;"></i>
                  <input type="number" id="rep-input-chatTotal" value="${chatTotal}" readonly>
                  <span style="font-size:9.5px;font-weight:800;color:var(--blue-text);">AUTO</span>
                </div>
              </div>
              <div>
                <label class="form-label">គោលដៅឆាត</label>
                ${renderStepper('chatTarget', f.chatTarget)}
              </div>
              <div>
                <label class="form-label">ប៉ះដៃ</label>
                ${renderStepper('chatMistake', f.chatMistake)}
              </div>
              <div>
                <label class="form-label">ខលផ្ទាល់</label>
                ${renderStepper('callDirect', f.callDirect)}
              </div>
            </div>
          </div>

          <!-- Actual Sales Volume Breakdown -->
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div style="font-size:13px;font-weight:800;color:var(--orange-text);">លទ្ធផលលក់ជាក់ស្តែង</div>

            <div class="sales-row">
              <span class="sales-row-label">ភ្ញៀវថ្មីទិញ៖</span>
              <div class="sales-row-controls">
                ${renderStepper('buyNewP', f.buyNewP)}
                <span style="font-size:12px;color:var(--text-muted);font-weight:700;">នាក់ ➔</span>
                ${renderStepper('buyNewB', f.buyNewB)}
                <span style="font-size:12px;color:var(--orange-text);font-weight:700;">ប្រអប់</span>
              </div>
            </div>

            <div class="sales-row">
              <span class="sales-row-label">ភ្ញៀវចាស់ទិញថែម៖</span>
              <div class="sales-row-controls">
                ${renderStepper('buyOldP', f.buyOldP)}
                <span style="font-size:12px;color:var(--text-muted);font-weight:700;">នាក់ ➔</span>
                ${renderStepper('buyOldB', f.buyOldB)}
                <span style="font-size:12px;color:var(--orange-text);font-weight:700;">ប្រអប់</span>
              </div>
            </div>

            <div class="sales-row">
              <span class="sales-row-label">ភ្ញៀវបាន Follow Up៖</span>
              <div class="sales-row-controls">
                ${renderStepper('buyFollowP', f.buyFollowP)}
                <span style="font-size:12px;color:var(--text-muted);font-weight:700;">នាក់ ➔</span>
                ${renderStepper('buyFollowB', f.buyFollowB)}
                <span style="font-size:12px;color:var(--orange-text);font-weight:700;">ប្រអប់</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Right: Summary + Live Telegram Preview -->
        <div class="col-5" style="display:flex;flex-direction:column;gap:16px;">
          <div class="hero-banner gold" style="padding:18px 20px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <div>
                <div style="font-size:12px;font-weight:700;color:var(--gold-text);">សរុបលក់បានថ្ងៃនេះ</div>
                <div style="font-size:30px;font-weight:800;color:var(--gold-text);margin-top:4px;" class="mono">
                  <span id="rep-summary-boxes">${totalBoxes}</span> <span style="font-size:16px;">ប្រអប់</span>
                </div>
                <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">
                  ភ្ញៀវទិញសរុប៖ <strong id="rep-summary-orders">${totalPeople}</strong> នាក់
                </div>
              </div>
              <div style="width:48px;height:48px;border-radius:14px;background:var(--gold-soft);border:1px solid var(--gold-border);display:flex;align-items:center;justify-content:center;color:var(--gold-text);">
                <i data-lucide="trophy" style="width:24px;height:24px;"></i>
              </div>
            </div>
          </div>

          <div class="card" style="flex:1;display:flex;flex-direction:column;gap:12px;">
            <div class="card-header" style="margin-bottom:0;">
              <div class="card-title"><i data-lucide="send" style="color:var(--blue);"></i> សាររៀបចំរួចសម្រាប់ Telegram</div>
              <button type="button" class="badge orange" onclick="copyDailyReportText()">ចុចចម្លង</button>
            </div>
            <div id="rep-telegram-preview" class="telegram-preview-box">${ERP.escapeHtml(buildDailyReportMessage())}</div>
          </div>
        </div>
      </div>

      <!-- Past Reports Table (Filtered by Selected Date/Period, Sticky Header) -->
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">
              <i data-lucide="history" style="color:var(--orange);"></i>
              <span>តារាងរបាយការណ៍លក់ប្រចាំថ្ងៃ</span>
              <span class="badge orange">${ERP.escapeHtml(periodLabel)}</span>
            </div>
            <div class="card-subtitle">បង្ហាញទិន្នន័យតាមកាលបរិច្ឆេទដែលបានជ្រើសរើស (${filteredReports.length} របាយការណ៍)</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="header-btn" onclick="downloadDesktopDailyReportPDF()" title="ទាញយក PDF របាយការណ៍ Pages (A4 វិភាគ)"
                    style="border-color:rgba(249,115,22,0.45);background:rgba(249,115,22,0.14);color:var(--orange-text);font-weight:700;">
              <i data-lucide="download"></i>
              <span>ទាញយក PDF</span>
            </button>
            <button type="button" class="header-btn" onclick="triggerGlobalSync()" title="ទាញទិន្នន័យថ្មី">
              <i data-lucide="refresh-cw"></i>
              <span>ទាញថ្មី</span>
            </button>
          </div>
        </div>

        <div class="erp-table-wrap">
          <table class="erp-table">
            <thead>
              <tr>
                <th style="width:48px;">#</th>
                <th>កាលបរិច្ឆេទ</th>
                <th>ឈ្មោះផេក</th>
                <th>អ្នករាយការណ៍</th>
                <th class="text-center">ឆាតសរុប</th>
                <th class="text-center">គោលដៅ / ប៉ះដៃ</th>
                <th class="text-center">ខលផ្ទាល់</th>
                <th class="text-center">កុម្ម៉ង់សរុប</th>
                <th class="text-center">ប្រអប់សរុប</th>
                <th>លម្អិតភ្ញៀវ (ថ្មី / ចាស់ / FW)</th>
              </tr>
            </thead>
            <tbody>
              ${filteredReports.map((r, idx) => `
                <tr>
                  <td class="mono" style="color:var(--text-muted);">${idx + 1}</td>
                  <td class="mono">${ERP.escapeHtml(r.ddmmyyyy)}</td>
                  <td style="font-weight:700;">${ERP.escapeHtml(r.page || '—')}</td>
                  <td>${ERP.escapeHtml(r.reporter || '—')}</td>
                  <td class="text-center mono" style="font-weight:800;color:var(--blue-text);">${ERP.fmtInt(r.chatTotal)}</td>
                  <td class="text-center mono">${ERP.fmtInt(r.chatTarget)} / ${ERP.fmtInt(r.chatMistake)}</td>
                  <td class="text-center mono">${ERP.fmtInt(r.callDirect)}</td>
                  <td class="text-center mono" style="font-weight:700;">${ERP.fmtInt(r.totalOrders)}</td>
                  <td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">${ERP.fmtInt(r.totalBoxes)}</td>
                  <td class="mono" style="font-size:11.5px;color:var(--text-secondary);">
                    ថ្មី:${r.buyNewB} | ចាស់:${r.buyOldB} | FW:${r.buyFollowB}
                  </td>
                </tr>
              `).join('') || `
                <tr>
                  <td colspan="10" class="empty-state">
                    មិនមានទិន្នន័យរបាយការណ៍សម្រាប់ ${ERP.escapeHtml(periodLabel)} ឡើយ
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
};

window._desktopPagesPdfFileName = 'BOSTAR_PAGES_REPORT.pdf';

window.closeDesktopDailyReportPdfModal = function () {
  const modal = document.getElementById('desktop-pages-pdf-modal');
  if (modal) modal.remove();
};

window.confirmDesktopDailyReportPDF = async function () {
  const paper = document.getElementById('desktop-pages-report-pdf-paper');
  const btn = document.getElementById('btn-desktop-confirm-pages-pdf');
  if (!paper || !window.BostarCore || typeof BostarCore.exportElementAsPdf !== 'function') return;
  const orig = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = 'កំពុងបង្កើត PDF...'; }
  try {
    const res = await BostarCore.exportElementAsPdf(paper, window._desktopPagesPdfFileName, { preferShare: false });
    if (res && res.ok && window.ERP) ERP.showToast('ទាញយក PDF របាយការណ៍ Pages រួចរាល់ ✓', 'success');
  } catch (e) {
    if (window.ERP) ERP.showToast('បរាជ័យក្នុងការទាញយក PDF៖ ' + e.message, 'error');
  }
  if (btn) { btn.disabled = false; btn.innerHTML = orig; }
};

window.downloadDesktopDailyReportPDF = function () {
  const periodLabel = ERP.getActivePeriodLabel();
  const allReports = (DataService.data || {}).dailyReportEntries || [];
  const filteredReports = ERP.sortZA(allReports.filter(r => ERP.matchesPeriod(r.isoDate)));
  if (!filteredReports.length) {
    if (window.ERP) ERP.showToast('មិនមានទិន្នន័យរបាយការណ៍សម្រាប់រយៈពេលនេះទេ!', 'error');
    return;
  }
  if (!window.BostarCore || typeof BostarCore.buildPagesReportPdfHTML !== 'function' || typeof BostarCore.exportElementAsPdf !== 'function') {
    if (window.ERP) ERP.showToast('ប្រព័ន្ធ PDF មិនទាន់ផ្ទុករួចរាល់ទេ!', 'error');
    return;
  }
  let profName = '';
  try {
    const raw = localStorage.getItem('sd_profile_data');
    const p = raw ? JSON.parse(raw) : {};
    if (p && p.name && p.name !== 'សមាជិក Bostar') profName = p.name;
  } catch (_) {}

  const scopeLabel = profName || 'ផេកទាំងអស់';
  window._desktopPagesPdfFileName = `BOSTAR_PAGES_REPORT_${String(periodLabel).replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;

  const existing = document.getElementById('desktop-pages-pdf-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'desktop-pages-pdf-modal';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(7,13,24,0.88);backdrop-filter:blur(8px);display:flex;flex-direction:column;overflow:hidden;';
  overlay.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 20px;background:#0B1528;border-bottom:1px solid rgba(255,255,255,0.1);flex-shrink:0;">
      <div>
        <div style="font-size:14px;font-weight:800;color:#ffffff;">BOSTAR PAGES REPORT (PDF Preview)</div>
        <div style="font-size:11px;color:#fbbf24;">${ERP.escapeHtml(periodLabel)} · ${ERP.escapeHtml(scopeLabel)}</div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <button type="button" id="btn-desktop-confirm-pages-pdf" onclick="confirmDesktopDailyReportPDF()"
          style="padding:8px 16px;border-radius:10px;border:none;background:linear-gradient(90deg,#f59e0b,#ea580c);color:#0f172a;font-weight:800;font-size:12px;cursor:pointer;">
          📥 ទាញយក PDF
        </button>
        <button type="button" onclick="closeDesktopDailyReportPdfModal()"
          style="padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.15);background:rgba(255,255,255,0.08);color:#e2e8f0;font-weight:700;font-size:12px;cursor:pointer;">
          ✕ បិទ
        </button>
      </div>
    </div>
    <div style="flex:1;overflow-y:auto;overflow-x:hidden;padding:24px;display:flex;justify-content:center;align-items:flex-start;">
      <div id="desktop-pages-report-pdf-paper" style="width:540px;max-width:100%;background:#ffffff;color:#0f172a;padding:20px;border-radius:12px;box-shadow:0 24px 60px rgba(0,0,0,0.5);box-sizing:border-box;">
        ${BostarCore.buildPagesReportPdfHTML({
          entries: filteredReports,
          periodLabel,
          scopeLabel,
          logoSrc: '../bostar-gold-emblem.jpg',
          profileName: profName
        })}
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
};
