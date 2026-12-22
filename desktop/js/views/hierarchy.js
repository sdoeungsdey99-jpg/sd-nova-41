/**
 * Bostar Desktop ERP — រចនាសម្ព័ន្ធក្រុម BostarGroup (4-Tier Executive Hierarchy Standard)
 * Mirrors Mobile SD Nova 4.1 hierarchy: Director -> Managers -> Leaders -> Members
 * Optimized: Period-cached BostarTrack aggregation + O(1) in-place table updates (<2ms)
 */
(function () {
  let searchQ = '';
  let selectedManager = 'ALL';
  let selectedLeader = 'ALL';
  let showInactive = false;

  // Period stats cache (invalidated when data or period changes)
  let _cacheSig = '';
  let _cachedStats = null;

  function isActiveMember(m) {
    const st = String((m && m.status) || '').trim();
    return !st || st === 'សកម្ម';
  }

  function cleanTitle(s) {
    return (window.BostarCore && typeof window.BostarCore.cleanKhmerTitlePrefix === 'function')
      ? window.BostarCore.cleanKhmerTitlePrefix(s)
      : String(s || '').replace(/^(លោកគ្រូ|អ្នកគ្រូ|លោក|កញ្ញា)\s+/g, '').trim();
  }

  function normName(s) {
    return cleanTitle(s).replace(/្ត/g, '្ដ').toLowerCase().replace(/\s+/g, '');
  }

  function getPeriodSignature() {
    const s = window.AppState || {};
    const d = (window.DataService && DataService.data) ? DataService.data : {};
    const len = Array.isArray(d.bostarTrackSales) ? d.bostarTrackSales.length : 0;
    const mLen = (d.teamHierarchy && Array.isArray(d.teamHierarchy.members)) ? d.teamHierarchy.members.length : 0;
    return `${s.periodFilter}|${s.selectedDate}|${s.selectedMonthKey}|${s.selectedYear}|${s.customStart}|${s.customEnd}|${len}|${mLen}`;
  }

  function computePeriodStats() {
    const sig = getPeriodSignature();
    if (_cachedStats && _cacheSig === sig) return _cachedStats;

    const h = (DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : {};
    const directors = Array.isArray(h.directors) ? h.directors : [];
    const managers = Array.isArray(h.managers) ? h.managers : [];
    const leaders = Array.isArray(h.leaders) ? h.leaders : [];
    const members = Array.isArray(h.members) ? h.members : [];

    const allSales = (DataService.data && Array.isArray(DataService.data.bostarTrackSales)) ? DataService.data.bostarTrackSales : [];
    const periodSales = allSales.filter(s => ERP.matchesPeriod(s.isoDate));

    // Pre-normalized map for O(1) lookup
    const sellerByNorm = new Map();
    let totalPeriodBoxes = 0;
    for (let i = 0; i < periodSales.length; i++) {
      const s = periodSales[i];
      const boxes = Number(s.totalBoxQty || s.boxes || 0);
      totalPeriodBoxes += boxes;
      const nk = normName(s.seller);
      if (!nk) continue;
      let entry = sellerByNorm.get(nk);
      if (!entry) {
        entry = { orders: 0, boxes: 0, items: [] };
        sellerByNorm.set(nk, entry);
      }
      entry.orders += 1;
      entry.boxes += boxes;
      entry.items.push({ d: s.isoDate || '', b: boxes });
    }

    const activeMemberNormSet = new Set(members.filter(isActiveMember).map(m => normName(m.km)).filter(Boolean));
    const sellerNormKeys = Array.from(sellerByNorm.keys());
    const lookupSeller = (km, latin, memObj) => {
      const nKm = normName(km);
      const nLat = normName(latin);
      const stStr = String((memObj && memObj.status) || '').trim();
      const isTransferredRow = stStr.includes('ប្ដូរក្រុម') || stStr.includes('ប្តូរក្រុម');
      const transferDate = String((memObj && memObj.transferDate) || '').trim();
      if (isTransferredRow && !transferDate && nKm && activeMemberNormSet.has(nKm)) {
        return { orders: 0, boxes: 0 };
      }

      const sumEntry = (entry) => {
        if (transferDate && Array.isArray(entry.items)) {
          let o = 0, b = 0;
          for (let i = 0; i < entry.items.length; i++) {
            const it = entry.items[i];
            const ok = isTransferredRow ? (it.d && it.d < transferDate) : (!it.d || it.d >= transferDate);
            if (ok) { o += 1; b += it.b; }
          }
          return { orders: o, boxes: b };
        }
        return { orders: entry.orders, boxes: entry.boxes };
      };

      if (nKm && sellerByNorm.has(nKm)) return sumEntry(sellerByNorm.get(nKm));
      if (nLat && sellerByNorm.has(nLat)) return sumEntry(sellerByNorm.get(nLat));
      let orders = 0, boxes = 0;
      if (nKm) {
        for (let i = 0; i < sellerNormKeys.length; i++) {
          const nk = sellerNormKeys[i];
          if (nk.includes(nKm) || nKm.includes(nk)) {
            const st = sumEntry(sellerByNorm.get(nk));
            orders += st.orders;
            boxes += st.boxes;
          }
        }
      }
      return { orders, boxes };
    };

    const enrichedMembers = members.map(m => {
      const st = lookupSeller(m.km, m.latin || m.en, m);
      return {
        ...m,
        _orders: st.orders,
        _boxes: st.boxes,
        _leaderClean: cleanTitle(m.leader),
        _searchHay: `${m.km || ''} ${m.latin || m.en || ''} ${m.leader || ''} ${m.bostarId || ''}`.toLowerCase()
      };
    });

    const leaderStats = {};
    leaders.forEach(l => {
      const lKey = cleanTitle(l.km);
      const under = enrichedMembers.filter(m => m._leaderClean === lKey || (lKey && m._leaderClean.includes(lKey)));
      let orders = 0, boxes = 0;
      if (under.length > 0) {
        under.forEach(m => { orders += m._orders; boxes += m._boxes; });
      } else {
        const st = lookupSeller(l.km, l.latin || l.en);
        orders = st.orders; boxes = st.boxes;
      }
      leaderStats[lKey] = { orders, boxes };
    });

    const managerStats = {};
    managers.forEach(mg => {
      const mKey = cleanTitle(mg.km);
      const mgLeaders = leaders.filter(l => cleanTitle(l.manager) === mKey || (mKey && cleanTitle(l.manager).includes(mKey)));
      let orders = 0, boxes = 0;
      mgLeaders.forEach(l => {
        const ls = leaderStats[cleanTitle(l.km)] || { orders: 0, boxes: 0 };
        orders += ls.orders;
        boxes += ls.boxes;
      });
      managerStats[mg.km] = { orders, boxes };
    });

    _cacheSig = sig;
    _cachedStats = {
      directors, managers, leaders, enrichedMembers,
      periodSalesCount: periodSales.length,
      totalPeriodBoxes,
      leaderStats, managerStats
    };
    return _cachedStats;
  }

  function getFilteredMembers(stats) {
    const q = searchQ.trim().toLowerCase();
    const selMgrClean = selectedManager !== 'ALL' ? cleanTitle(selectedManager) : '';
    const selLdrClean = selectedLeader !== 'ALL' ? cleanTitle(selectedLeader) : '';
    const filteredLeaders = selectedManager === 'ALL'
      ? stats.leaders
      : stats.leaders.filter(l => cleanTitle(l.manager) === selMgrClean);
    const mgrLeaderSet = selectedManager !== 'ALL'
      ? new Set(filteredLeaders.map(l => cleanTitle(l.km)))
      : null;

    return stats.enrichedMembers.filter(m => {
      if (!showInactive && !isActiveMember(m)) return false;
      if (mgrLeaderSet && !mgrLeaderSet.has(m._leaderClean) && m._leaderClean !== selMgrClean) return false;
      if (selLdrClean && m._leaderClean !== selLdrClean) return false;
      if (q && !m._searchHay.includes(q)) return false;
      return true;
    }).sort((a, b) => b._boxes - a._boxes || b._orders - a._orders);
  }

  function renderMemberRowsHtml(filteredMembers) {
    if (!filteredMembers.length) {
      return `<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:var(--text-muted);">មិនមានសមាជិកត្រូវនឹងការស្វែងរកទេ</td></tr>`;
    }
    return filteredMembers.map((m, i) => `
      <tr style="${isActiveMember(m) ? '' : 'opacity:0.68;'}">
        <td style="font-family:monospace; color:var(--text-muted);">${ERP.escapeHtml(m.bostarId || `M-${i + 1}`)}</td>
        <td style="font-weight:700; color:var(--text-primary);">
          ${ERP.escapeHtml(m.km || '')}
          ${!isActiveMember(m) ? ` <span class="badge ${String(m.status || '').includes('ប្ដូរ') || String(m.status || '').includes('ប្តូរ') ? 'indigo' : 'rose'}" style="margin-left:4px;font-size:10px;">${ERP.escapeHtml(m.status)}</span>` : ''}
        </td>
        <td style="color:var(--text-secondary);">${ERP.escapeHtml(m.latin || m.en || '')}</td>
        <td><span class="badge blue">${ERP.escapeHtml(m.leader || '')}</span></td>
        <td class="text-center">${m._orders}</td>
        <td class="text-center" style="font-weight:700; color:#f59e0b;">${m._boxes}</td>
      </tr>
    `).join('');
  }

  function updateMembersTableInPlace() {
    const tbody = document.getElementById('hierarchy-members-tbody');
    if (!tbody) {
      renderCurrentView();
      return;
    }
    const stats = computePeriodStats();
    const filteredMembers = getFilteredMembers(stats);
    tbody.innerHTML = renderMemberRowsHtml(filteredMembers);

    const countEl = document.getElementById('hierarchy-members-heading');
    if (countEl) {
      countEl.textContent = `កម្រិតទី ៤ · ${showInactive ? 'សមាជិកក្រុម' : 'សមាជិកសកម្ម'} (${filteredMembers.length} នាក់)`;
    }
    const btnActive = document.getElementById('hierarchy-btn-active');
    const btnAll = document.getElementById('hierarchy-btn-all');
    if (btnActive && btnAll) {
      btnActive.classList.toggle('active', !showInactive);
      btnAll.classList.toggle('active', showInactive);
    }
  }

  window.Views = window.Views || {};
  window.Views.hierarchy = function () {
    const stats = computePeriodStats();
    const { directors, managers, leaders, enrichedMembers, periodSalesCount, totalPeriodBoxes, leaderStats, managerStats } = stats;

    const activeMembersTotal = enrichedMembers.filter(isActiveMember).length;
    const inactiveMembersTotal = enrichedMembers.length - activeMembersTotal;

    const filteredLeaders = selectedManager === 'ALL'
      ? leaders
      : leaders.filter(l => cleanTitle(l.manager) === cleanTitle(selectedManager));

    const filteredMembers = getFilteredMembers(stats);

    return `
      <div class="view-wrap">
      <div class="erp-section-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <h2 style="font-size:1.25rem; font-weight:800; color:var(--text-primary);">រចនាសម្ព័ន្ធក្រុម BostarGroup</h2>
          <p style="font-size:0.82rem; color:var(--text-muted);">${ERP.getActivePeriodLabel()} · Director (${directors.length}) · Manager (${managers.length}) · Leader (${leaders.length}) · សមាជិកសកម្ម (${activeMembersTotal}/${enrichedMembers.length})</p>
        </div>
        <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
          ${inactiveMembersTotal > 0 ? `
            <div class="tab-bar" style="padding:3px;">
              <button type="button" id="hierarchy-btn-active" class="tab-btn ${!showInactive ? 'active' : ''}" style="height:28px; padding:0 12px; font-size:0.78rem;" onclick="HierarchyDesktop.setShowInactive(false)">សមាជិកសកម្ម</button>
              <button type="button" id="hierarchy-btn-all" class="tab-btn ${showInactive ? 'active' : ''}" style="height:28px; padding:0 12px; font-size:0.78rem;" onclick="HierarchyDesktop.setShowInactive(true)">សមាជិកក្រុម</button>
            </div>
          ` : ''}
          <input class="erp-input" style="min-width:220px;" placeholder="ស្វែងរកឈ្មោះ, Bostar ID..." value="${ERP.escapeHtml(searchQ)}" oninput="HierarchyDesktop.setSearch(this.value)">
        </div>
      </div>

      <!-- Tier 1: Director -->
      ${directors.length > 0 ? `
      <div class="erp-card" style="padding:1rem; border-color:rgba(245,158,11,0.35);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <div>
            <span style="font-size:0.72rem; font-weight:800; color:#f59e0b; text-transform:uppercase;">កម្រិតទី ១ · ${ERP.escapeHtml(directors[0].role || 'Director')}</span>
            <div style="font-size:1.1rem; font-weight:800; color:var(--text-primary); margin-top:2px;">${ERP.escapeHtml(directors[0].km || '')} <span style="font-size:0.85rem; color:var(--text-muted); font-weight:600;">(${ERP.escapeHtml(directors[0].latin || directors[0].en || '')})</span></div>
          </div>
          <div style="display:flex; gap:1rem; font-size:0.85rem; color:var(--text-secondary);">
            <span>កុម្ម៉ង់សរុប: <b style="color:var(--text-primary);">${ERP.fmtInt(periodSalesCount)}</b></span>
            <span>ប្រអប់សរុប: <b style="color:#f59e0b;">${ERP.fmtInt(totalPeriodBoxes)}</b></span>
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
            const mst = managerStats[m.km] || { orders: 0, boxes: 0 };
            const lCount = m.leaders ?? m.leaderCount ?? 0;
            const mCount = m.members ?? m.memberCount ?? 0;
            return `
              <div class="erp-card" onclick="HierarchyDesktop.selectManager('${safeM}')" style="padding:0.9rem; cursor:pointer; border-color:${active ? '#f59e0b' : 'var(--border-subtle)'}; background:${active ? 'rgba(245,158,11,0.08)' : 'var(--bg-surface)'};">
                <div style="font-size:0.72rem; color:#f59e0b; font-weight:700;">${ERP.escapeHtml(m.role || 'Manager')}</div>
                <div style="font-size:0.95rem; font-weight:800; color:var(--text-primary); margin-top:2px;">${ERP.escapeHtml(m.km || '')}</div>
                <div style="font-size:0.75rem; color:var(--text-muted);">${ERP.escapeHtml(m.dept || m.responsibility || m.latin || m.en || '')}</div>
                <div style="margin-top:8px; font-size:0.78rem; color:var(--text-secondary);">Leader: <b>${lCount}</b> · សមាជិកសកម្ម: <b>${mCount}</b> · ប្រអប់: <b style="color:#f59e0b;">${ERP.fmtInt(mst.boxes)}</b></div>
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
            return `<button class="erp-btn ${selectedLeader === l.km ? 'erp-btn-primary' : ''}" style="height:30px; font-size:0.78rem;" onclick="HierarchyDesktop.selectLeader('${safeL}')">${ERP.escapeHtml(l.km)} (${ERP.fmtInt(lst.boxes)})</button>`;
          }).join('')}
        </div>
      </div>

      <!-- Tier 4: Members Table -->
      <div class="erp-card" style="padding:1rem; overflow-x:auto;">
        <h3 id="hierarchy-members-heading" style="font-size:0.95rem; font-weight:700; margin-bottom:0.75rem; color:var(--text-primary);">កម្រិតទី ៤ · ${showInactive ? 'សមាជិកក្រុម' : 'សមាជិកសកម្ម'} (${filteredMembers.length} នាក់)</h3>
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
          <tbody id="hierarchy-members-tbody">
            ${renderMemberRowsHtml(filteredMembers)}
          </tbody>
        </table>
      </div>
      </div>
    `;
  };

  window.HierarchyDesktop = {
    setSearch: (v) => { searchQ = v; updateMembersTableInPlace(); },
    selectManager: (m) => { selectedManager = (selectedManager === m && m !== 'ALL') ? 'ALL' : m; selectedLeader = 'ALL'; renderCurrentView(); },
    selectLeader: (l) => { selectedLeader = (selectedLeader === l && l !== 'ALL') ? 'ALL' : l; renderCurrentView(); },
    setShowInactive: (val) => {
      const next = Boolean(val);
      if (showInactive === next) return;
      showInactive = next;
      updateMembersTableInPlace();
    },
    toggleShowInactive: () => { showInactive = !showInactive; updateMembersTableInPlace(); }
  };
})();
