/**
 * Bostar Desktop ERP — រចនាសម្ព័ន្ធក្រុម BostarGroup (4-Tier Executive Hierarchy Standard)
 * Mirrors Mobile SD Nova 4.1 hierarchy: Director -> Managers -> Leaders -> Members
 */
(function () {
  let searchQ = '';
  let selectedManager = 'ALL';
  let selectedLeader = 'ALL';
  let showInactive = false;

  function isActiveMember(m) {
    const st = String((m && m.status) || '').trim();
    return !st || st === 'សកម្ម';
  }

  function cleanTitle(s) {
    return (window.BostarCore && typeof window.BostarCore.cleanKhmerTitlePrefix === 'function')
      ? window.BostarCore.cleanKhmerTitlePrefix(s)
      : String(s || '').replace(/^(លោក|អ្នកគ្រូ|កញ្ញា)\s+/g, '').trim();
  }

  function normName(s) {
    return cleanTitle(s).toLowerCase().replace(/\s+/g, '');
  }

  function getSellerStats(m, sellerStats) {
    const nKm = normName(m.km);
    const nLat = normName(m.latin);
    let orders = 0, boxes = 0;
    for (const key in sellerStats) {
      const nk = normName(key);
      if (key === m.km || key === m.latin || (nKm && (nk === nKm || nk.includes(nKm) || nKm.includes(nk))) || (nLat && nk === nLat)) {
        orders += sellerStats[key].orders;
        boxes += sellerStats[key].boxes;
      }
    }
    return { orders, boxes };
  }

  window.Views = window.Views || {};
  window.Views.hierarchy = function () {
    const h = (DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : {};
    const directors = Array.isArray(h.directors) ? h.directors : [];
    const managers = Array.isArray(h.managers) ? h.managers : [];
    const leaders = Array.isArray(h.leaders) ? h.leaders : [];
    const members = Array.isArray(h.members) ? h.members : [];
    const q = searchQ.trim().toLowerCase();

    // Sync 100% with Mobile SD Nova 4.1: read BostarTrack sales filtered by active period
    const allSales = (DataService.data && Array.isArray(DataService.data.bostarTrackSales)) ? DataService.data.bostarTrackSales : [];
    const periodSales = allSales.filter(s => ERP.matchesPeriod(s.isoDate));
    const sellerStats = {};
    let totalPeriodBoxes = 0;
    periodSales.forEach(s => {
      const boxes = Number(s.totalBoxQty || s.boxes || 0);
      totalPeriodBoxes += boxes;
      const key = String(s.seller || '').trim();
      if (!key) return;
      if (!sellerStats[key]) sellerStats[key] = { orders: 0, boxes: 0 };
      sellerStats[key].orders += 1;
      sellerStats[key].boxes += boxes;
    });

    const getMemberStat = (m) => getSellerStats(m, sellerStats);
    const leaderStats = {};
    leaders.forEach(l => {
      const lKey = cleanTitle(l.km);
      const under = members.filter(m => cleanTitle(m.leader) === lKey || (lKey && cleanTitle(m.leader).includes(lKey)));
      let orders = 0, boxes = 0;
      if (under.length > 0) {
        under.forEach(m => { const st = getMemberStat(m); orders += st.orders; boxes += st.boxes; });
      } else {
        const st = getSellerStats({ km: l.km, latin: l.latin }, sellerStats);
        orders = st.orders; boxes = st.boxes;
      }
      leaderStats[lKey] = { orders, boxes };
    });

    const getManagerStat = (mg) => {
      const mKey = cleanTitle(mg.km);
      const mgLeaders = leaders.filter(l => cleanTitle(l.manager) === mKey || (mKey && cleanTitle(l.manager).includes(mKey)));
      let orders = 0, boxes = 0;
      mgLeaders.forEach(l => {
        const ls = leaderStats[cleanTitle(l.km)] || { orders: 0, boxes: 0 };
        orders += ls.orders;
        boxes += ls.boxes;
      });
      return { orders, boxes };
    };

    const filteredLeaders = selectedManager === 'ALL'
      ? leaders
      : leaders.filter(l => cleanTitle(l.manager) === cleanTitle(selectedManager));

    const activeMembersTotal = members.filter(isActiveMember).length;
    const inactiveMembersTotal = members.length - activeMembersTotal;

    const filteredMembers = members.filter(m => {
      if (!showInactive && !isActiveMember(m)) return false;
      if (selectedManager !== 'ALL') {
        const mLead = cleanTitle(m.leader);
        const underMgr = filteredLeaders.some(l => cleanTitle(l.km) === mLead);
        if (!underMgr && mLead !== cleanTitle(selectedManager)) return false;
      }
      if (selectedLeader !== 'ALL' && cleanTitle(m.leader) !== cleanTitle(selectedLeader)) return false;
      if (q) {
        return String(m.km || '').toLowerCase().includes(q) ||
          String(m.latin || '').toLowerCase().includes(q) ||
          String(m.leader || '').toLowerCase().includes(q) ||
          String(m.bostarId || '').toLowerCase().includes(q);
      }
      return true;
    }).map(m => {
      const st = getMemberStat(m);
      return { ...m, _orders: st.orders, _boxes: st.boxes };
    }).sort((a, b) => b._boxes - a._boxes || b._orders - a._orders);

    return `
      <div class="view-wrap">
      <div class="erp-section-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <h2 style="font-size:1.25rem; font-weight:800; color:var(--text-primary);">រចនាសម្ព័ន្ធក្រុម BostarGroup</h2>
          <p style="font-size:0.82rem; color:var(--text-muted);">${ERP.getActivePeriodLabel()} · Director (${directors.length}) · Manager (${managers.length}) · Leader (${leaders.length}) · សមាជិកសកម្ម (${activeMembersTotal}/${members.length})</p>
        </div>
        <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
          ${inactiveMembersTotal > 0 ? `<button type="button" class="erp-btn ${showInactive ? 'erp-btn-primary' : ''}" style="height:34px; font-size:0.78rem;" onclick="HierarchyDesktop.toggleShowInactive()">${showInactive ? 'បង្ហាញតែសកម្ម' : `មើលទាំងអស់ (+${inactiveMembersTotal})`}</button>` : ''}
          <input class="erp-input" style="min-width:220px;" placeholder="ស្វែងរកឈ្មោះ, Bostar ID..." value="${searchQ}" oninput="HierarchyDesktop.setSearch(this.value)">
        </div>
      </div>

      <!-- Tier 1: Director -->
      ${directors.length > 0 ? `
      <div class="erp-card" style="padding:1rem; border-color:rgba(245,158,11,0.35);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <div>
            <span style="font-size:0.72rem; font-weight:800; color:#f59e0b; text-transform:uppercase;">កម្រិតទី ១ · ${directors[0].role || 'Director'}</span>
            <div style="font-size:1.1rem; font-weight:800; color:var(--text-primary); margin-top:2px;">${directors[0].km || ''} <span style="font-size:0.85rem; color:var(--text-muted); font-weight:600;">(${directors[0].latin || ''})</span></div>
          </div>
          <div style="display:flex; gap:1rem; font-size:0.85rem; color:var(--text-secondary);">
            <span>កុម្ម៉ង់សរុប: <b style="color:var(--text-primary);">${periodSales.length}</b></span>
            <span>ប្រអប់សរុប: <b style="color:#f59e0b;">${totalPeriodBoxes}</b></span>
          </div>
        </div>
      </div>` : ''}

      <!-- Tier 2: Managers (Clickable Filter) -->
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <span style="font-size:0.8rem; font-weight:700; color:var(--text-secondary);">កម្រិតទី ២ · Managers (${managers.length})</span>
          ${selectedManager !== 'ALL' ? `<button class="erp-btn" style="height:28px; font-size:0.75rem;" onclick="HierarchyDesktop.selectManager('ALL')">បង្ហាញទាំងអស់</button>` : ''}
        </div>
        <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:0.75rem;">
          ${managers.map(m => {
            const active = selectedManager === m.km;
            const safeM = String(m.km || '').replace(/'/g, "\\'");
            const mst = getManagerStat(m);
            return `
              <div class="erp-card" onclick="HierarchyDesktop.selectManager('${safeM}')" style="padding:0.9rem; cursor:pointer; border-color:${active ? '#f59e0b' : 'var(--border-subtle)'}; background:${active ? 'rgba(245,158,11,0.08)' : 'var(--bg-surface)'};">
                <div style="font-size:0.72rem; color:#f59e0b; font-weight:700;">${m.role || 'Manager'}</div>
                <div style="font-size:0.95rem; font-weight:800; color:var(--text-primary); margin-top:2px;">${m.km || ''}</div>
                <div style="font-size:0.75rem; color:var(--text-muted);">${m.responsibility || m.latin || ''}</div>
                <div style="margin-top:8px; font-size:0.78rem; color:var(--text-secondary);">Leader: <b>${m.leaderCount || 0}</b> · សមាជិក: <b>${m.memberCount || 0}</b> · ប្រអប់: <b style="color:#f59e0b;">${mst.boxes}</b></div>
              </div>`;
          }).join('')}
        </div>
      </div>

      <!-- Tier 3: Leaders Pills -->
      <div class="erp-card" style="padding:0.85rem;">
        <div style="font-size:0.8rem; font-weight:700; color:var(--text-secondary); margin-bottom:0.5rem;">កម្រិតទី ៣ · Leaders (${filteredLeaders.length})</div>
        <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
          <button class="erp-btn ${selectedLeader === 'ALL' ? 'erp-btn-primary' : ''}" style="height:30px; font-size:0.78rem;" onclick="HierarchyDesktop.selectLeader('ALL')">ទាំងអស់</button>
          ${filteredLeaders.map(l => {
            const safeL = String(l.km || '').replace(/'/g, "\\'");
            const lst = leaderStats[cleanTitle(l.km)] || { boxes: 0 };
            return `<button class="erp-btn ${selectedLeader === l.km ? 'erp-btn-primary' : ''}" style="height:30px; font-size:0.78rem;" onclick="HierarchyDesktop.selectLeader('${safeL}')">${l.km} (${lst.boxes})</button>`;
          }).join('')}
        </div>
      </div>

      <!-- Tier 4: Members Table -->
      <div class="erp-card" style="padding:1rem; overflow-x:auto;">
        <h3 style="font-size:0.95rem; font-weight:700; margin-bottom:0.75rem; color:var(--text-primary);">កម្រិតទី ៤ · សមាជិក (${filteredMembers.length} នាក់)</h3>
        <table class="erp-table" style="width:100%; font-size:0.85rem;">
          <thead>
            <tr>
              <th>Bostar ID</th>
              <th>ឈ្មោះ (ខ្មែរ)</th>
              <th>ឈ្មោះឡាតាំង</th>
              <th>សមាជិករបស់ Leader</th>
              <th class="text-center">កុម្ម៉ង់</th>
              <th class="text-center">ប្រអប់</th>
            </tr>
          </thead>
          <tbody>
            ${filteredMembers.map((m, i) => `
              <tr>
                <td style="font-family:monospace; color:var(--text-muted);">${m.bostarId || `M-${i+1}`}</td>
                <td style="font-weight:700; color:var(--text-primary);">
                  ${m.km || ''}
                  ${!isActiveMember(m) ? ` <span class="badge ${String(m.status || '').includes('ប្ដូរ') || String(m.status || '').includes('ប្តូរ') ? 'indigo' : 'rose'}" style="margin-left:4px;font-size:10px;">${ERP.escapeHtml(m.status)}</span>` : ''}
                </td>
                <td style="color:var(--text-secondary);">${m.latin || ''}</td>
                <td><span class="badge blue">${m.leader || ''}</span></td>
                <td class="text-center">${m._orders}</td>
                <td class="text-center" style="font-weight:700; color:#f59e0b;">${m._boxes}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      </div>
    `;
  };

  window.HierarchyDesktop = {
    setSearch: (v) => { searchQ = v; renderCurrentView(); },
    selectManager: (m) => { selectedManager = (selectedManager === m && m !== 'ALL') ? 'ALL' : m; selectedLeader = 'ALL'; renderCurrentView(); },
    selectLeader: (l) => { selectedLeader = (selectedLeader === l && l !== 'ALL') ? 'ALL' : l; renderCurrentView(); },
    toggleShowInactive: () => { showInactive = !showInactive; renderCurrentView(); }
  };
})();
