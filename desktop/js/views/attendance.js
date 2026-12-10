/**
 * View 6: HR Attendance (កត់ត្រាវត្តមានក្រុមការងារ)
 * - Column header strictly: "ឈ្មោះ & ID"
 * - Filtered strictly by the selected date/period
 * - Sticky table header + clean empty state
 */

window.Views = window.Views || {};

window.Views.attendance = function () {
  const periodLabel = ERP.getActivePeriodLabel();
  const rawEntries = (DataService.data || {}).checkInEntries || [];
  const filtered = ERP.sortZA(rawEntries.filter(r => ERP.matchesPeriod(r.isoDate)));

  const isLeaveStatus = (st) => {
    const s = String(st || '').toLowerCase();
    return s.includes('ច្បាប់') || s.includes('អវត្តមាន') || s.includes('leave') || s.includes('absent');
  };
  const isLateStatus = (st) => {
    const s = String(st || '').toLowerCase();
    return s.includes('យឺត') || s.includes('late');
  };
  const presentCount = filtered.filter(r => !isLeaveStatus(r.status)).length;
  const lateCount = filtered.filter(r => isLateStatus(r.status)).length;
  const leaveCount = filtered.filter(r => isLeaveStatus(r.status)).length;

  return `
    <div class="view-wrap">
      <!-- KPI Row -->
      <div class="grid-4">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">កំណត់ត្រាសរុប</span>
            <span class="kpi-icon blue"><i data-lucide="users"></i></span>
          </div>
          <div class="kpi-value">${ERP.fmtInt(filtered.length)}</div>
          <div class="kpi-sub">${ERP.escapeHtml(periodLabel)}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">វត្តមាន (Present)</span>
            <span class="kpi-icon emerald"><i data-lucide="check-circle-2"></i></span>
          </div>
          <div class="kpi-value" style="color:var(--emerald-text);">${ERP.fmtInt(presentCount)}</div>
          <div class="kpi-sub">ចូលធ្វើការធម្មតា</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">ចូលយឺត (Late)</span>
            <span class="kpi-icon gold"><i data-lucide="clock"></i></span>
          </div>
          <div class="kpi-value" style="color:var(--gold-text);">${ERP.fmtInt(lateCount)}</div>
          <div class="kpi-sub">តាមកាលបរិច្ឆេទជ្រើសរើស</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">សុំច្បាប់ / អវត្តមាន</span>
            <span class="kpi-icon rose"><i data-lucide="calendar-x"></i></span>
          </div>
          <div class="kpi-value" style="color:var(--rose-text);">${ERP.fmtInt(leaveCount)}</div>
          <div class="kpi-sub">កំណត់ត្រាឈប់សម្រាក</div>
        </div>
      </div>

      <!-- Attendance Table -->
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">
              <i data-lucide="clock-check" style="color:var(--emerald);"></i>
              <span>តារាងវត្តមានក្រុមការងារ</span>
              <span class="badge orange">${ERP.escapeHtml(periodLabel)}</span>
            </div>
            <div class="card-subtitle">បង្ហាញទិន្នន័យតាមថ្ងៃ ឬរយៈពេលដែលបានជ្រើសរើសប៉ុណ្ណោះ</div>
          </div>
          <button type="button" class="erp-btn" onclick="ERP.exportTableCsv('BOSTAR_ATTENDANCE')"><i data-lucide="file-spreadsheet"></i> Export Excel</button>
        </div>

        <div class="erp-table-wrap">
          <table class="erp-table">
            <thead>
              <tr>
                <th style="width:52px;">#</th>
                <th>កាលបរិច្ឆេទ</th>
                <th>ឈ្មោះ &amp; ID</th>
                <th class="text-center">ម៉ោងចូល (Check-in)</th>
                <th class="text-center">ម៉ោងចេញ (Check-out)</th>
                <th class="text-center">ស្ថានភាព</th>
                <th>កំណត់ចំណាំ</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map((r, idx) => {
                const isLeave = isLeaveStatus(r.status);
                const isLate = isLateStatus(r.status);
                const badgeCls = isLeave ? 'rose' : (isLate ? 'gold' : 'emerald');
                return `
                  <tr>
                    <td class="mono" style="color:var(--text-muted);">${idx + 1}</td>
                    <td class="mono">${ERP.escapeHtml(r.date)}</td>
                    <td>
                      <div style="font-weight:700;">${ERP.escapeHtml(r.name || '—')}</div>
                      <div class="mono" style="font-size:11px;color:var(--text-muted);">${ERP.escapeHtml(r.staffId)}</div>
                    </td>
                    <td class="text-center mono" style="font-weight:700;color:var(--emerald-text);">${ERP.escapeHtml(r.checkIn)}</td>
                    <td class="text-center mono">${ERP.escapeHtml(r.checkOut)}</td>
                    <td class="text-center"><span class="badge ${badgeCls}">${ERP.escapeHtml(r.status)}</span></td>
                    <td style="color:var(--text-muted);">${ERP.escapeHtml(r.note || '—')}</td>
                  </tr>
                `;
              }).join('') || `
                <tr>
                  <td colspan="7" class="empty-state">
                    មិនមានទិន្នន័យវត្តមានសម្រាប់ ${ERP.escapeHtml(periodLabel)} ឡើយ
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
