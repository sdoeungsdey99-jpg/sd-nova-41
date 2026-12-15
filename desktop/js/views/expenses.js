/**
 * View 4: Master Expenses (តារាងប្រតិបត្តិការចំណាយជាក់ស្តែង)
 * Strictly filtered by selected date/period, sorted Z-A (newest first), sticky header,
 * high-contrast Light & Dark mode colors.
 */

window.Views = window.Views || {};

window.handleExpensesSearch = function (val) {
  AppState.expensesSearch = val;
  renderCurrentView();
  const inp = document.getElementById('expenses-search-input');
  if (inp) {
    inp.focus();
    inp.setSelectionRange(val.length, val.length);
  }
};

window.handleExpensesCategory = function (val) {
  AppState.expensesCategory = val;
  renderCurrentView();
};

window.handleEditDesktopExpense = function (supaId) {
  const list = (DataService.data || {}).expenses || [];
  const item = list.find(e => e._supabaseId === supaId);
  if (!item || !window.SDSupabaseData) return;
  window.SDSupabaseData.openExpenseEditModal(item, async () => {
    if (typeof DataService.fetchData === 'function') await DataService.fetchData(true, false);
    if (typeof window.renderCurrentView === 'function') window.renderCurrentView();
  });
};

window.Views.expenses = function () {
  const rawExpenses = (DataService.data || {}).expenses || [];
  const periodFiltered = ERP.sortZA(rawExpenses.filter(e => ERP.matchesPeriod(e.isoDate)));
  const periodLabel = ERP.getActivePeriodLabel();

  const categories = Array.from(new Set(periodFiltered.map(e => e.category).filter(Boolean)));
  const q = (AppState.expensesSearch || '').trim().toLowerCase();
  const catFilter = AppState.expensesCategory || 'ALL';

  const displayed = periodFiltered.filter(e => {
    if (catFilter !== 'ALL' && e.category !== catFilter) return false;
    if (q) {
      return (e.description || '').toLowerCase().includes(q) ||
             (e.category || '').toLowerCase().includes(q) ||
             (e.note || '').toLowerCase().includes(q);
    }
    return true;
  });

  const totalAmount = displayed.reduce((sum, e) => sum + (e.amount || 0), 0);
  const avgAmount = displayed.length > 0 ? totalAmount / displayed.length : 0;

  return `
    <div class="view-wrap">
      <!-- KPI Row -->
      <div class="grid-3">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">ចំណាយសរុប (${ERP.escapeHtml(periodLabel)})</span>
            <span class="kpi-icon rose"><i data-lucide="wallet"></i></span>
          </div>
          <div class="kpi-value" style="color:var(--rose-text);">${ERP.fmtUSD(totalAmount)}</div>
          <div class="kpi-sub">បង្ហាញតាមកាលបរិច្ឆេទដែលបានជ្រើសរើស</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">ចំនួនប្រតិបត្តិការ</span>
            <span class="kpi-icon blue"><i data-lucide="list-ordered"></i></span>
          </div>
          <div class="kpi-value">${ERP.fmtInt(displayed.length)} <span style="font-size:14px;color:var(--text-muted);font-weight:600;">ដង</span></div>
          <div class="kpi-sub">${categories.length} ប្រភេទចំណាយ</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">ចំណាយជាមធ្យម / ប្រតិបត្តិការ</span>
            <span class="kpi-icon gold"><i data-lucide="calculator"></i></span>
          </div>
          <div class="kpi-value" style="color:var(--gold-text);">${ERP.fmtUSD(avgAmount)}</div>
          <div class="kpi-sub" style="color:var(--gold-text);font-weight:700;">ការចំណាយជាមធ្យមរាល់ដង</div>
        </div>
      </div>

      <!-- Expenses Table Card -->
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">
              <i data-lucide="receipt" style="color:var(--rose);"></i>
              <span>តារាងប្រតិបត្តិការចំណាយជាក់ស្តែង</span>
              <span class="badge orange">${ERP.escapeHtml(periodLabel)}</span>
            </div>
            <div class="card-subtitle">តម្រៀបពីថ្មីទៅចាស់ (Z-A)</div>
          </div>

          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <select class="form-input" style="width:190px;" onchange="handleExpensesCategory(this.value)">
              <option value="ALL" ${catFilter === 'ALL' ? 'selected' : ''}>គ្រប់ប្រភេទចំណាយ</option>
              ${categories.map(c => `<option value="${ERP.escapeHtml(c)}" ${catFilter === c ? 'selected' : ''}>${ERP.escapeHtml(c)}</option>`).join('')}
            </select>
            <input type="text" id="expenses-search-input" class="form-input" style="width:230px;"
                   placeholder="ស្វែងរកបរិយាយចំណាយ..."
                   value="${ERP.escapeHtml(AppState.expensesSearch)}"
                   oninput="handleExpensesSearch(this.value)">
          </div>
        </div>

        <div class="erp-table-wrap">
          <table class="erp-table">
            <thead>
              <tr>
                <th style="width:52px;">#</th>
                <th>កាលបរិច្ឆេទ</th>
                <th>បរិយាយចំណាយ</th>
                <th>ប្រភេទ</th>
                <th class="text-right">ទឹកប្រាក់ ($)</th>
                <th>សម្គាល់</th>
                <th style="width:64px;text-align:center;">កែប្រែ</th>
              </tr>
            </thead>
            <tbody>
              ${displayed.map((e, idx) => `
                <tr>
                  <td class="mono" style="color:var(--text-muted);">${idx + 1}</td>
                  <td class="mono">${ERP.escapeHtml(e.date)} ${e.time ? `<span style="color:var(--text-muted);font-size:11px;">${ERP.escapeHtml(e.time)}</span>` : ''}</td>
                  <td style="font-weight:700;">${ERP.escapeHtml(e.description || '—')}</td>
                  <td><span class="badge neutral">${ERP.escapeHtml(e.category)}</span></td>
                  <td class="text-right mono" style="font-weight:800;color:var(--rose-text);">${ERP.fmtUSD(e.amount)}</td>
                  <td style="color:var(--text-muted);">${ERP.escapeHtml(e.note || '—')}</td>
                  <td style="text-align:center;">
                    ${e._supabaseId ? `<button type="button" class="erp-btn" style="padding:4px 8px;font-size:11px;" onclick="handleEditDesktopExpense('${ERP.escapeHtml(e._supabaseId)}')" title="កែប្រែ ឬលុប"><i data-lucide="pencil" style="width:13px;height:13px;"></i></button>` : '—'}
                  </td>
                </tr>
              `).join('') || `
                <tr>
                  <td colspan="7" class="empty-state">
                    មិនមានប្រតិបត្តិការចំណាយសម្រាប់ ${ERP.escapeHtml(periodLabel)} ឡើយ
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
