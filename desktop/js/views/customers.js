/**
 * View 3: Customers & Personal Sales (បញ្ជីអតិថិជន & ប្រតិបត្តិការលក់)
 * Pure Khmer column headers (Zero mixed FB Name/Seller), Sticky Table Header, Z-A Newest First,
 * 2 Tabs (Unique Customers / Personal Sales), Google Sheet direct button, Customer History Modal.
 */

window.Views = window.Views || {};

function buildUniqueCustomers(sales) {
  const map = new Map();
  const sorted = ERP.sortZA(sales);

  for (const s of sorted) {
    const phoneClean = (s.phone || '').replace(/\s+/g, '');
    const key = phoneClean || (s.customer || 'អតិថិជនទូទៅ').toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: s.customer || 'អតិថិជនទូទៅ',
        phone: s.phone || '—',
        location: s.location || '—',
        seller: s.seller || '—',
        lastDate: s.date,
        lastIsoDate: s.isoDate,
        totalBoxes: 0,
        totalSpent: 0,
        orders: []
      });
    }
    const c = map.get(key);
    c.totalBoxes += (s.totalBoxQty || 0);
    c.totalSpent += (s.totalAmount || 0);
    c.orders.push(s);
  }
  return Array.from(map.values());
}

window.switchCustomersTab = function (tab) {
  AppState.customersTab = tab;
  renderCurrentView();
};

window.handleCustomersSearch = function (val) {
  AppState.customersSearch = val;
  renderCurrentView();
  const inp = document.getElementById('customers-search-input');
  if (inp) {
    inp.focus();
    inp.setSelectionRange(val.length, val.length);
  }
};

window.openCustomerHistoryModal = function (encodedKey) {
  const key = decodeURIComponent(encodedKey);
  const allCustomers = buildUniqueCustomers((DataService.data || {}).personalSales || []);
  const cust = allCustomers.find(c => c.key === key);
  if (!cust) return;

  openErpModal(
    `<i data-lucide="user-check" style="color:var(--orange);"></i> <span>ប្រវត្តិទិញរបស់ ${ERP.escapeHtml(cust.name)}</span>`,
    `
      <div class="grid-3" style="margin-bottom:16px;">
        <div style="padding:12px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
          <div style="font-size:11px;color:var(--text-muted);">លេខទូរស័ព្ទ</div>
          <div class="mono" style="font-weight:800;margin-top:3px;">${ERP.escapeHtml(cust.phone)}</div>
        </div>
        <div style="padding:12px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
          <div style="font-size:11px;color:var(--text-muted);">ចំនួនប្រអប់សរុប</div>
          <div class="mono" style="font-weight:800;color:var(--orange-text);margin-top:3px;">${ERP.fmtInt(cust.totalBoxes)} ប្រអប់ (${cust.orders.length} ដង)</div>
        </div>
        <div style="padding:12px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">
          <div style="font-size:11px;color:var(--text-muted);">ទឹកប្រាក់ទិញសរុប</div>
          <div class="mono" style="font-weight:800;color:var(--emerald-text);margin-top:3px;">${ERP.fmtUSD(cust.totalSpent)}</div>
        </div>
      </div>

      <div class="erp-table-wrap" style="max-height:360px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th>កាលបរិច្ឆេទ</th>
              <th>លេខកុម្ម៉ង់</th>
              <th>ផលិតផល</th>
              <th class="text-center">ប្រអប់</th>
              <th class="text-right">តម្លៃសរុប</th>
              <th>ស្ថានភាព COD</th>
              <th style="width:48px;"></th>
            </tr>
          </thead>
          <tbody>
            ${cust.orders.map(o => `
              <tr>
                <td class="mono">${ERP.escapeHtml(o.date)}</td>
                <td class="mono" style="font-weight:700;">${ERP.escapeHtml(o.orderId)}</td>
                <td>${ERP.escapeHtml(o.product)}</td>
                <td class="text-center mono" style="font-weight:700;">${ERP.fmtInt(o.totalBoxQty)}</td>
                <td class="text-right mono" style="font-weight:700;color:var(--emerald-text);">${ERP.fmtUSD(o.totalAmount)}</td>
                <td><span class="badge ${String(o.codStatus).includes('ទូទាត់រួច') || String(o.codStatus).includes('បានទូទាត់') ? 'emerald' : 'gold'}">${ERP.escapeHtml(o.codStatus)}</span></td>
                <td>${o._supabaseId ? `<button type="button" onclick="window._editDesktopPersonalOrder('${ERP.escapeHtml(o._supabaseId)}')" class="erp-btn" style="padding:3px 7px;font-size:11px;" title="កែប្រែ / លុប">✏️</button>` : ''}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `
  );
};

window.Views.customers = function () {
  const allSales = ERP.sortZA((DataService.data || {}).personalSales || []);
  const allCustomers = buildUniqueCustomers(allSales);
  const q = (AppState.customersSearch || '').trim().toLowerCase();
  const tab = AppState.customersTab || 'unique';
  const sheetUrl = `https://docs.google.com/spreadsheets/d/${DataService.getActiveSheetId()}/edit`;

  const repeatCount = allCustomers.filter(c => c.orders.length > 1).length;
  const repeatPct = allCustomers.length ? ((repeatCount / allCustomers.length) * 100).toFixed(1) : '0.0';

  const filteredCustomers = q
    ? allCustomers.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.seller.toLowerCase().includes(q)
      )
    : allCustomers;

  const filteredSales = q
    ? allSales.filter(s =>
        (s.customer || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.orderId || '').toLowerCase().includes(q) ||
        (s.location || '').toLowerCase().includes(q) ||
        (s.seller || '').toLowerCase().includes(q)
      )
    : allSales;

  return `
    <div class="view-wrap">
      <!-- Top Summary KPIs -->
      <div class="grid-3">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">អតិថិជនសរុប</span>
            <span class="kpi-icon blue"><i data-lucide="users"></i></span>
          </div>
          <div class="kpi-value">${ERP.fmtInt(allCustomers.length)} <span style="font-size:14px;color:var(--text-muted);font-weight:600;">នាក់</span></div>
          <div class="kpi-sub">រៀបពីថ្មីទៅចាស់ (Z-A)</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">អតិថិជនទិញឡើងវិញ</span>
            <span class="kpi-icon emerald"><i data-lucide="repeat"></i></span>
          </div>
          <div class="kpi-value" style="color:var(--emerald-text);">${ERP.fmtInt(repeatCount)} <span style="font-size:14px;font-weight:700;">នាក់</span></div>
          <div class="kpi-sub" style="color:var(--blue-text);">${repeatPct}% នៃអតិថិជនសរុប</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">ប្រតិបត្តិការលក់សរុប</span>
            <span class="kpi-icon orange"><i data-lucide="shopping-bag"></i></span>
          </div>
          <div class="kpi-value">${ERP.fmtInt(allSales.length)} <span style="font-size:14px;color:var(--text-muted);font-weight:600;">កុម្ម៉ង់</span></div>
          <div class="kpi-sub">ទិន្នន័យផ្ទាល់ពី Google Sheet</div>
        </div>
      </div>

      <!-- Main Table Card -->
      <div class="card">
        <div class="card-header">
          <div class="tab-bar">
            <button type="button" class="tab-btn ${tab === 'unique' ? 'active' : ''}" onclick="switchCustomersTab('unique')">
              <i data-lucide="users"></i> អតិថិជនសរុប (${ERP.fmtInt(filteredCustomers.length)})
            </button>
            <button type="button" class="tab-btn ${tab === 'records' ? 'active' : ''}" onclick="switchCustomersTab('records')">
              <i data-lucide="table-2"></i> ប្រតិបត្តិការលក់ (${ERP.fmtInt(filteredSales.length)})
            </button>
          </div>

          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <input type="text" id="customers-search-input" class="form-input" style="width:260px;"
                   placeholder="ស្វែងរកឈ្មោះ, លេខទូរស័ព្ទ, លេខកុម្ម៉ង់..."
                   value="${ERP.escapeHtml(AppState.customersSearch)}"
                   oninput="handleCustomersSearch(this.value)">
            <a href="${sheetUrl}" target="_blank" class="header-btn emerald">
              <i data-lucide="external-link"></i> បើក Google Sheet
            </a>
          </div>
        </div>

        <div class="erp-table-wrap">
          ${tab === 'unique' ? `
            <table class="erp-table">
              <thead>
                <tr>
                  <th style="width:50px;">#</th>
                  <th>កាលបរិច្ឆេទ</th>
                  <th>ឈ្មោះអតិថិជន</th>
                  <th>លេខទូរស័ព្ទ</th>
                  <th>អ្នកលក់</th>
                  <th>ទីតាំងដឹកជញ្ជូន</th>
                  <th class="text-center">ចំនួនប្រអប់</th>
                  <th class="text-right">ទឹកប្រាក់សរុប ($)</th>
                  <th class="text-center">ប្រវត្តិទិញ</th>
                </tr>
              </thead>
              <tbody>
                ${filteredCustomers.slice(0, 200).map((c, idx) => `
                  <tr>
                    <td class="mono" style="color:var(--text-muted);">${idx + 1}</td>
                    <td class="mono">${ERP.escapeHtml(c.lastDate)}</td>
                    <td style="font-weight:700;">${ERP.escapeHtml(c.name)}</td>
                    <td class="mono">${ERP.escapeHtml(c.phone)}</td>
                    <td>${ERP.escapeHtml(c.seller)}</td>
                    <td style="max-width:200px;" class="truncate">${ERP.escapeHtml(c.location)}</td>
                    <td class="text-center mono" style="font-weight:700;">${ERP.fmtInt(c.totalBoxes)}</td>
                    <td class="text-right mono" style="font-weight:800;color:var(--emerald-text);">${ERP.fmtUSD(c.totalSpent)}</td>
                    <td class="text-center">
                      <button type="button" class="badge orange" onclick="openCustomerHistoryModal('${encodeURIComponent(c.key)}')">
                        មើល (${c.orders.length} ដង)
                      </button>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="9" class="empty-state">មិនមានទិន្នន័យអតិថិជនឡើយ</td></tr>'}
              </tbody>
            </table>
          ` : `
            <table class="erp-table">
              <thead>
                <tr>
                  <th style="width:50px;">#</th>
                  <th>កាលបរិច្ឆេទ</th>
                  <th>លេខកុម្ម៉ង់</th>
                  <th>ឈ្មោះអតិថិជន</th>
                  <th>អ្នកលក់</th>
                  <th>ទីតាំងដឹកជញ្ជូន</th>
                  <th>លេខទូរស័ព្ទ</th>
                  <th class="text-center">ចំនួនប្រអប់</th>
                  <th class="text-right">តម្លៃសរុប ($)</th>
                  <th class="text-right">ចំណេញ ($)</th>
                  <th>ស្ថានភាព COD</th>
                  <th style="width:48px;"></th>
                </tr>
              </thead>
              <tbody>
                ${filteredSales.slice(0, 250).map((s, idx) => {
                  const isPaid = String(s.codStatus).includes('ទូទាត់រួច') || String(s.codStatus).includes('បានទូទាត់');
                  return `
                    <tr>
                      <td class="mono" style="color:var(--text-muted);">${idx + 1}</td>
                      <td class="mono">${ERP.escapeHtml(s.date)}</td>
                      <td class="mono" style="font-weight:700;color:var(--orange-text);">${ERP.escapeHtml(s.orderId)}</td>
                      <td style="font-weight:700;">${ERP.escapeHtml(s.customer)}</td>
                      <td>${ERP.escapeHtml(s.seller)}</td>
                      <td style="max-width:180px;" class="truncate">${ERP.escapeHtml(s.location)}</td>
                      <td class="mono">${ERP.escapeHtml(s.phone)}</td>
                      <td class="text-center mono" style="font-weight:700;">${ERP.fmtInt(s.totalBoxQty)}</td>
                      <td class="text-right mono" style="font-weight:800;color:var(--emerald-text);">${ERP.fmtUSD(s.totalAmount)}</td>
                      <td class="text-right mono" style="font-weight:700;color:var(--gold-text);">${ERP.fmtUSD(s.profit)}</td>
                      <td><span class="badge ${isPaid ? 'emerald' : 'gold'}">${ERP.escapeHtml(s.codStatus)}</span></td>
                      <td>${s._supabaseId ? `<button type="button" onclick="window._editDesktopPersonalOrder('${ERP.escapeHtml(s._supabaseId)}')" class="erp-btn" style="padding:3px 7px;font-size:11px;" title="កែប្រែ / លុប">✏️</button>` : ''}</td>
                    </tr>
                  `;
                }).join('') || '<tr><td colspan="12" class="empty-state">មិនមានទិន្នន័យការលក់ឡើយ</td></tr>'}
              </tbody>
            </table>
          `}
        </div>
      </div>
    </div>
  `;
};

window._editDesktopPersonalOrder = function (supabaseId) {
  const list = (DataService.data && DataService.data.personalSales) || [];
  const item = list.find((o) => o._supabaseId === supabaseId);
  if (!item || !window.SDSupabaseData) return;
  window.SDSupabaseData.openOrderEditModal(item, async () => {
    if (typeof DataService.fetchAllData === 'function') await DataService.fetchAllData(true);
    if (window.ERP && typeof ERP.renderCurrentView === 'function') ERP.renderCurrentView();
  });
};
