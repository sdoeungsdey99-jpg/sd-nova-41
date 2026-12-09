/**
 * Bostar Desktop ERP — រចនាសម្ព័ន្ធក្រុម BostarGroup (Team Hierarchy View)
 */
(function () {
  let searchQ = '';

  window.Views = window.Views || {};
  window.Views.hierarchy = function () {
    const h = (DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : {};
    const directors = Array.isArray(h.directors) ? h.directors : [];
    const managers = Array.isArray(h.managers) ? h.managers : [];
    const leaders = Array.isArray(h.leaders) ? h.leaders : [];
    const members = Array.isArray(h.members) ? h.members : [];
    const q = searchQ.trim().toLowerCase();

    const filteredMembers = q
      ? members.filter(m =>
          String(m.km || '').toLowerCase().includes(q) ||
          String(m.latin || '').toLowerCase().includes(q) ||
          String(m.leader || '').toLowerCase().includes(q) ||
          String(m.bostarId || '').toLowerCase().includes(q)
        )
      : members;

    return `
      <div class="erp-section-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <h2 style="font-size:1.25rem; font-weight:800; color:var(--text-primary);">រចនាសម្ព័ន្ធក្រុម BostarGroup</h2>
          <p style="font-size:0.8rem; color:var(--text-muted);">Director (${directors.length}) · Manager (${managers.length}) · Leader (${leaders.length}) · Member (${members.length})</p>
        </div>
        <div style="display:flex; gap:0.5rem; align-items:center;">
          <input class="erp-input" style="min-width:240px;" placeholder="ស្វែងរកឈ្មោះ, Bostar ID, Leader..." value="${searchQ}" oninput="HierarchyDesktop.setSearch(this.value)">
          <button class="erp-btn" onclick="DesktopActions.openBankDetailModal()"><i data-lucide="landmark"></i> ធនាគារ</button>
          <button class="erp-btn" onclick="DesktopActions.openThaiCodModal()"><i data-lucide="truck"></i> Thai COD</button>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:0.75rem; margin-bottom:1rem;">
        ${managers.map(m => `
          <div class="erp-card" style="padding:1rem;">
            <div style="font-size:0.72rem; color:#d97706; font-weight:700;">${m.role || 'Manager'}</div>
            <div style="font-size:1rem; font-weight:800; color:var(--text-primary); margin-top:2px;">${m.km || ''}</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">${m.latin || ''}</div>
            <div style="margin-top:8px; font-size:0.78rem; color:var(--text-secondary);">Leader: <b>${m.leaderCount || 0}</b> · សមាជិក: <b>${m.memberCount || 0}</b> · ប្រអប់: <b>${m.boxes || 0}</b></div>
          </div>
        `).join('')}
      </div>

      <div class="erp-card" style="padding:1rem; overflow-x:auto;">
        <h3 style="font-size:0.95rem; font-weight:700; margin-bottom:0.75rem; color:var(--text-primary);">បញ្ជីសមាជិក (${filteredMembers.length} នាក់)</h3>
        <table style="width:100%; border-collapse:collapse; font-size:0.85rem;">
          <thead>
            <tr style="border-bottom:1px solid var(--border-strong); background:var(--bg-table-head); text-align:left; color:var(--text-secondary);">
              <th style="padding:8px;">Bostar ID</th>
              <th style="padding:8px;">ឈ្មោះ (ខ្មែរ)</th>
              <th style="padding:8px;">ឈ្មោះឡាតាំង</th>
              <th style="padding:8px;">សមាជិករបស់ Leader</th>
              <th style="padding:8px; text-align:center;">កុម្ម៉ង់</th>
              <th style="padding:8px; text-align:center;">ប្រអប់</th>
            </tr>
          </thead>
          <tbody>
            ${filteredMembers.map((m, i) => `
              <tr style="border-bottom:1px solid var(--border-subtle); color:var(--text-primary);">
                <td style="padding:8px; font-family:monospace; color:var(--text-muted);">${m.bostarId || `M-${i+1}`}</td>
                <td style="padding:8px; font-weight:700;">${m.km || ''}</td>
                <td style="padding:8px; color:var(--text-secondary);">${m.latin || ''}</td>
                <td style="padding:8px;"><span class="badge blue">${m.leader || ''}</span></td>
                <td style="padding:8px; text-align:center;">${m.orders || 0}</td>
                <td style="padding:8px; text-align:center; font-weight:700;">${m.boxes || 0}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  };

  window.HierarchyDesktop = {
    setSearch: (v) => { searchQ = v; renderCurrentView(); }
  };
})();
