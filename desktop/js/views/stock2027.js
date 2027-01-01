/**
 * Bostar Desktop ERP — គ្រប់គ្រងស្តុក (គ្រប់គ្រងស្តុក ២០២៧)
 * Shared 100% logic & localStorage keys with SD Nova 4.1 mobile:
 * - Emmi = $19/box, all other products (KN, PDO, YL, YL+, SG) = $24/box
 * - No return deductions (by Order Date)
 * - 4-Day Cycle (Method 1: 01-04, 05-08, ..., 29-end of month)
 * - Reads payment status from personal Google Sheet "Team 27" (sd_team27_sheet_id)
 * - Summary BOSTAR INVOICE + PDF Export
 */
(function () {
  const DEFAULT_SHEET_ID = '1yTLq_EepGZfxv_lR8cmTeWWVULgP6ADUkB6uZX2eNA4';
  const COST_STANDARD = 24;
  const COST_EMMI = 19;

  const def = (window.BostarCore && typeof window.BostarCore.getCurrentCycleDefaults === 'function')
    ? window.BostarCore.getCurrentCycleDefaults()
    : (() => {
        const d = new Date();
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return { year: d.getFullYear(), month: d.getMonth() + 1, cycle: Math.min(8, Math.ceil(d.getDate() / 4)), dateIso: iso };
      })();

  const FALLBACK_LEADERS = [
    { km: 'លោក ស្ដី ស្ដើង', manager: 'លោក ស្ដី ស្ដើង' },
    { km: 'លោក ស្រឿន លាងហាក់', manager: 'លោក ស្រឿន លាងហាក់' },
    { km: 'លោក ហ៊ួរ យ៉ារិទ្ធ', manager: 'លោក ហ៊ួរ យ៉ារិទ្ធ' },
    { km: 'លោក ហែម ចន្ធី', manager: 'លោក ហែម ចន្ធី' },
    { km: 'អ្នកគ្រូ ម៉ិច ច័ន្ទសុជាតា', manager: 'លោក ប៊ិច នោរ៉ា' },
    { km: 'លោក និន ណែត', manager: 'លោក ប៊ិច ឧត្តម' },
    { km: 'លោក ប៊ិច ឧត្តម', manager: 'លោក ប៊ិច ឧត្តម' },
    { km: 'អ្នកគ្រូ សូត្រ ម៉ាស់យ៉ា', manager: 'លោក ហែម ចន្ធី' },
    { km: 'លោក ពុធ ធារ៉ា', manager: 'លោក ប៊ិច នោរ៉ា' },
    { km: 'លោក ប៊ិច នោរ៉ា', manager: 'លោក ប៊ិច នោរ៉ា' },
    { km: 'អ្នកគ្រូ វន ស្រីនិច', manager: 'លោក ហ៊ួរ យ៉ារិទ្ធ' },
    { km: 'លោក យឹម សីហា', manager: 'លោក ហែម ចន្ធី' }
  ];

  const s27 = {
    mode: 'cycle',      // 'daily' | 'cycle' | 'monthly'
    scope: 'leader',    // 'leader' | 'manager'
    selectedLeader: '',
    year: def.year,
    month: def.month,
    cycle: def.cycle,
    dateIso: def.dateIso,
    expandedMembers: new Set(),
    payments: [],
    invoiceConfig: null,
    paymentsLoaded: false,
    loading: false,
    summary: { rows: [], periodLabel: '', leaderLabel: '' },
    verify: {
      mode: 'cycle',
      year: def.year,
      month: def.month,
      cycle: def.cycle,
      dateIso: def.dateIso,
      member: '',
      query: ''
    }
  };

  function cleanKhmer(name) {
    if (window.BostarCore && typeof window.BostarCore.cleanKhmerTitlePrefix === 'function') {
      return window.BostarCore.cleanKhmerTitlePrefix(name);
    }
    return String(name || '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/្ត/g, '្ដ')
      .replace(/^\d+\s*/, '')
      .replace(/^(លោកគ្រូ|អ្នកគ្រូ|លោក|កញ្ញា)\s+/g, '')
      .trim();
  }

  function getSheetId() {
    try {
      const saved = localStorage.getItem('sd_team27_sheet_id');
      if (saved && saved.trim() && saved.trim() !== DEFAULT_SHEET_ID) return saved.trim();
      if (typeof getActiveSheetId === 'function') {
        const active = getActiveSheetId();
        if (active && active !== 'DEMO_MODE' && String(active).trim()) return String(active).trim();
      }
      const custom = localStorage.getItem('sd_custom_sheet_id');
      if (custom && custom.trim()) return custom.trim();
    } catch (_) {}
    return DEFAULT_SHEET_ID;
  }

  function parseCurrency(val) {
    const s = String(val || '').replace(/[^0-9,.-]/g, '').trim();
    if (!s) return 0;
    if (s.includes(',') && !s.includes('.')) return Number(s.replace(',', '.')) || 0;
    return Number(s.replace(/,/g, '')) || 0;
  }

  function parseCsv(text) {
    const rows = [];
    let row = [], cell = '', inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cell += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(cell.trim()); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = []; cell = '';
      } else cell += ch;
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell.trim());
      if (row.some(c => c !== '')) rows.push(row);
    }
    return rows;
  }

  function getCycleBounds(year, month, cycleIdx) {
    const lastDay = new Date(year, month, 0).getDate();
    const startDay = cycleIdx <= 7 ? (cycleIdx - 1) * 4 + 1 : 29;
    const endDay = cycleIdx <= 7 ? Math.min(cycleIdx * 4, lastDay) : lastDay;
    const mm = String(month).padStart(2, '0');
    return {
      startDay,
      endDay,
      label: `${String(startDay).padStart(2, '0')}-${String(endDay).padStart(2, '0')}/${mm}/${year} (វគ្គ ${cycleIdx})`
    };
  }

  function getOwnLeaderDefault(leaders, members, managers = [], directors = []) {
    let profName = '';
    try {
      const raw = localStorage.getItem('sd_profile_data');
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.name && p.name !== 'សមាជិក Bostar') profName = p.name;
      }
    } catch (_) {}
    const isAdmin = (typeof localStorage !== 'undefined' && localStorage.getItem('sd_master_admin_authenticated') === 'true');
    const myClean = cleanKhmer(profName || '').toLowerCase();
    const isDir = Boolean(myClean) && (directors || []).some(d => cleanKhmer(d.km || d.name || '').toLowerCase() === myClean);
    const isMgr = Boolean(myClean) && (managers || []).some(m => cleanKhmer(m.km || m.name || '').toLowerCase() === myClean);
    const isDirectorOrAdmin = isAdmin || isDir;
    const isMgrOrAbove = isDirectorOrAdmin || isMgr;
    const exactL = myClean ? leaders.find(l => cleanKhmer(l.km).toLowerCase() === myClean || cleanKhmer(l.km).toLowerCase().includes(myClean)) : null;
    if (exactL) return { leader: exactL.km.trim(), selfName: profName || exactL.km.trim(), isMemberOnly: !isMgrOrAbove, isMgrOrAbove, isDirectorOrAdmin };
    const mem = myClean ? members.find(m => cleanKhmer(m.km).toLowerCase() === myClean || cleanKhmer(m.km).toLowerCase().includes(myClean)) : null;
    if (mem && mem.leader) {
      const matchedL = leaders.find(l => cleanKhmer(l.km) === cleanKhmer(mem.leader));
      return {
        leader: matchedL ? matchedL.km.trim() : mem.leader.trim(),
        selfName: mem.km.trim(),
        isMemberOnly: !isMgrOrAbove,
        isMgrOrAbove,
        isDirectorOrAdmin
      };
    }
    return { leader: leaders[0] ? leaders[0].km.trim() : '', selfName: profName, isMemberOnly: !isMgrOrAbove, isMgrOrAbove, isDirectorOrAdmin };
  }

  function isMemberInScopeForDate(m, refDateIso) {
    const st = String((m && m.status) || '').trim();
    const isTransferred = st.includes('ប្ដូរក្រុម') || st.includes('ប្តូរក្រុម');
    const td = String((m && m.transferDate) || '').trim();
    if (!refDateIso) return !isTransferred;
    if (isTransferred) return Boolean(td && refDateIso < td);
    if (td) return refDateIso >= td;
    return true;
  }

  function getScopedMembers(selectedLeader, scope, hierarchy, refDateIso) {
    const members = Array.isArray(hierarchy.members) ? hierarchy.members : [];
    const leaders = Array.isArray(hierarchy.leaders) ? hierarchy.leaders : [];
    const targetClean = cleanKhmer(selectedLeader);
    const refIso = refDateIso || new Date().toISOString().slice(0, 10);
    const set = new Set();
    if (scope === 'manager') {
      const myLeads = leaders.filter(l => cleanKhmer(l.manager) === targetClean || cleanKhmer(l.km) === targetClean);
      const lCleans = myLeads.map(l => cleanKhmer(l.km));
      lCleans.forEach(c => { if (c) set.add(c); });
      members.forEach(m => {
        if (!isMemberInScopeForDate(m, refIso)) return;
        const ml = cleanKhmer(m.leader);
        if (ml === targetClean || lCleans.includes(ml)) {
          if (m.km) set.add(cleanKhmer(m.km));
        }
      });
    } else {
      if (targetClean) set.add(targetClean);
      members.forEach(m => {
        if (!isMemberInScopeForDate(m, refIso)) return;
        if (cleanKhmer(m.leader) === targetClean && m.km) set.add(cleanKhmer(m.km));
      });
    }
    return set;
  }

  function filterByActivePeriod(list, periodLabel) {
    if (!Array.isArray(list) || list.length === 0) return [];
    if (periodLabel && s27.mode === 'cycle') {
      const short = periodLabel.split(' ')[0];
      const mKey = `${String(s27.month).padStart(2, '0')}/${s27.year}`;
      return list.filter(p => {
        const cStr = p.cycleAuto || p.cycle || '';
        if (!cStr) return true;
        if (p.monthKey && p.monthKey !== mKey) return false;
        return cStr.includes(short) || cStr.includes(`វគ្គ ${s27.cycle}`);
      });
    } else if (s27.mode === 'daily' && s27.dateIso) {
      return list.filter(p => !p.isoDate || p.isoDate === s27.dateIso);
    } else if (s27.mode === 'monthly') {
      const mKey = `${String(s27.month).padStart(2, '0')}/${s27.year}`;
      return list.filter(p => !(p.monthKey || p.cycle) || (p.monthKey === mKey) || String(p.cycle || '').includes(mKey));
    }
    return list;
  }

  function findPaid(memberName, periodLabel) {
    const target = cleanKhmer(memberName).toLowerCase();
    const byMember = (s27.payments || []).filter(p => {
      if (p.isCompanyPayment) return false;
      const pc = cleanKhmer(p.member).toLowerCase();
      return pc === target || pc.includes(target) || target.includes(pc);
    });
    const matched = filterByActivePeriod(byMember, periodLabel);
    return matched.reduce((acc, x) => acc + (Number(x.paid) || 0), 0);
  }

  function findCompanyPaid(periodLabel) {
    const companyRows = (s27.payments || []).filter(p => p.isCompanyPayment === true);
    const matched = filterByActivePeriod(companyRows, periodLabel);
    return matched.reduce((acc, x) => acc + (Number(x.paid) || 0), 0);
  }

  async function ensureDataLoaded(force = false) {
    if (s27.loading) return;
    s27.loading = true;
    try {
      const hasHier = DataService.data && DataService.data.teamHierarchy && Array.isArray(DataService.data.teamHierarchy.leaders) && DataService.data.teamHierarchy.leaders.length > 0;
      if (!hasHier && typeof DataService.fetchData === 'function') {
        await DataService.fetchData(true, false).catch(() => {});
      }
      await DataService.getMasterDataSales(force);
      const sheetId = getSheetId();
      if (window.BostarCore && typeof window.BostarCore.fetchTeam27Payments === 'function') {
        s27.payments = await window.BostarCore.fetchTeam27Payments(sheetId);
        if (typeof window.BostarCore.fetchInvoiceConfig === 'function') {
          s27.invoiceConfig = await window.BostarCore.fetchInvoiceConfig(sheetId);
        }
        s27.paymentsLoaded = true;
      } else {
        const ctrl = new AbortController();
        const tm = setTimeout(() => ctrl.abort(), 10000);
        const res = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('Team 27')}&t=${Date.now()}`, { signal: ctrl.signal });
        clearTimeout(tm);
        if (res.ok) {
          const grid = parseCsv(await res.text());
          let hdrIdx = -1, cCyc = -1, cMem = -1, cPaid = -1;
          for (let r = 0; r < Math.min(grid.length, 15); r++) {
            const low = grid[r].map(c => c.toLowerCase());
            const mi = low.findIndex(c => c.includes('សមាជិក') || c.includes('member'));
            const pi = low.findIndex(c => c.includes('បានទូទាត់') || c.includes('បានបង់') || c.includes('paid'));
            if (mi !== -1 && pi !== -1) {
              hdrIdx = r; cMem = mi; cPaid = pi;
              cCyc = low.findIndex(c => c.includes('វគ្គ') || c.includes('cycle'));
              break;
            }
          }
          const parsed = [];
          if (hdrIdx !== -1) {
            for (let r = hdrIdx + 1; r < grid.length; r++) {
              const name = String(grid[r][cMem] || '').trim();
              if (!name || name.includes('សរុប') || name.toLowerCase() === 'total') continue;
              parsed.push({ cycle: cCyc !== -1 ? String(grid[r][cCyc] || '').trim() : '', member: name, paid: parseCurrency(grid[r][cPaid]) });
            }
          }
          s27.payments = parsed;
          s27.paymentsLoaded = true;
        }
      }
    } catch (_) {}
    s27.loading = false;
    if (AppState.currentView === 'stock2027') renderCurrentView();
  }

  window.Views = window.Views || {};
  window.Views.stock2027 = function () {
    const rawHier = (DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : { leaders: [], members: [] };
    const hierarchy = {
      leaders: (Array.isArray(rawHier.leaders) && rawHier.leaders.length > 0) ? rawHier.leaders : FALLBACK_LEADERS,
      members: Array.isArray(rawHier.members) ? rawHier.members : []
    };
    const mgrSet = new Set();
    (Array.isArray(hierarchy.managers) ? hierarchy.managers : []).forEach(m => {
      const nm = String(m.km || m.name || '').trim();
      if (nm) mgrSet.add(nm);
    });
    hierarchy.leaders.forEach(l => {
      const nm = String(l.manager || '').trim();
      if (nm) mgrSet.add(nm);
    });
    const allManagers = Array.from(mgrSet);
    const own = getOwnLeaderDefault(hierarchy.leaders, hierarchy.members, hierarchy.managers || [], hierarchy.directors || []);
    const selfCleanMgr = cleanKhmer(own.selfName || own.leader).toLowerCase();
    const matchedOwnMgr = allManagers.find(n => {
      const c = cleanKhmer(n).toLowerCase();
      return c && selfCleanMgr && (c === selfCleanMgr || c.includes(selfCleanMgr) || selfCleanMgr.includes(c));
    }) || '';
    let leaders = allManagers;
    if (!own.isDirectorOrAdmin) {
      if (own.isMgrOrAbove) {
        leaders = matchedOwnMgr ? [matchedOwnMgr] : allManagers.slice(0, 1);
      } else {
        leaders = own.leader ? [own.leader] : allManagers.slice(0, 1);
      }
    } else if (matchedOwnMgr) {
      leaders = [matchedOwnMgr, ...allManagers.filter(n => n !== matchedOwnMgr)];
    }
    const isPersonalOnly = !own.isMgrOrAbove;
    const lockLeaderSelect = !own.isDirectorOrAdmin || leaders.length <= 1;
    if (isPersonalOnly) {
      if (own.leader) s27.selectedLeader = own.leader;
      s27.scope = 'self';
    } else {
      s27.scope = 'manager';
      if (!s27.selectedLeader || !leaders.includes(s27.selectedLeader)) {
        s27.selectedLeader = (matchedOwnMgr && leaders.includes(matchedOwnMgr)) ? matchedOwnMgr : (leaders[0] || '');
      }
    }

    if ((!DataService.masterDataSalesCache || !s27.paymentsLoaded || hierarchy.members.length === 0) && !s27.loading) {
      setTimeout(() => ensureDataLoaded(false), 50);
    }

    const sales = Array.isArray(DataService.masterDataSalesCache) ? DataService.masterDataSalesCache : [];

    let periodLabel = '';
    let bounds = null;
    let periodRefIso = '';
    if (s27.mode === 'daily') {
      const p = s27.dateIso.split('-');
      periodLabel = p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : s27.dateIso;
      periodRefIso = s27.dateIso;
    } else if (s27.mode === 'cycle') {
      bounds = getCycleBounds(s27.year, s27.month, s27.cycle);
      periodLabel = bounds.label;
      periodRefIso = `${s27.year}-${String(s27.month).padStart(2, '0')}-${String(bounds.startDay).padStart(2, '0')}`;
    } else {
      periodLabel = `ខែ ${String(s27.month).padStart(2, '0')}/${s27.year}`;
      periodRefIso = `${s27.year}-${String(s27.month).padStart(2, '0')}-01`;
    }
    const scoped = hierarchy.members.length > 0 ? getScopedMembers(s27.selectedLeader, s27.scope, hierarchy, periodRefIso) : new Set();

    const memberMap = {};
    sales.forEach(o => {
      if (!o.isoDate || o.isoDate.length < 10) return;
      if (s27.mode === 'daily') { if (o.isoDate !== s27.dateIso) return; }
      else {
        const oy = Number(o.isoDate.slice(0, 4)), om = Number(o.isoDate.slice(5, 7)), od = Number(o.isoDate.slice(8, 10));
        if (oy !== s27.year || om !== s27.month) return;
        if (s27.mode === 'cycle' && bounds && (od < bounds.startDay || od > bounds.endDay)) return;
      }
      const seller = String(o.seller || '').trim();
      if (!seller) return;
      if (isPersonalOnly && own.selfName) {
        const myClean = cleanKhmer(own.selfName).toLowerCase();
        const sLower = cleanKhmer(seller).toLowerCase();
        if (sLower !== myClean && !sLower.includes(myClean) && !myClean.includes(sLower)) return;
      } else {
        if (scoped.size > 0 && !scoped.has(cleanKhmer(seller))) return;
      }

      const qty = o.qtyYL + o.qtyYLP + o.qtyKN + o.qtyPDO + o.qtyEmmi + o.qtySG;
      if (qty <= 0 && o.freeQty <= 0) return;
      const cost = ((o.qtyYL + o.qtyYLP + o.qtyKN + o.qtyPDO + o.qtySG) * COST_STANDARD) + (o.qtyEmmi * COST_EMMI);

      if (!memberMap[seller]) {
        memberMap[seller] = { member: seller, orders: 0, qty: 0, free: 0, cost: 0, yl: 0, ylp: 0, kn: 0, pdo: 0, emmi: 0, sg: 0, dailyMap: {} };
      }
      const m = memberMap[seller];
      m.orders += 1; m.qty += qty; m.free += o.freeQty; m.cost += cost;
      m.yl += o.qtyYL; m.ylp += o.qtyYLP; m.kn += o.qtyKN; m.pdo += o.qtyPDO; m.emmi += o.qtyEmmi; m.sg += o.qtySG;

      if (!m.dailyMap[o.isoDate]) {
        m.dailyMap[o.isoDate] = { iso: o.isoDate, label: `${o.isoDate.slice(8, 10)}/${o.isoDate.slice(5, 7)}`, orders: 0, qty: 0, free: 0, cost: 0, kn: 0, pdo: 0, yl: 0, ylp: 0, emmi: 0, sg: 0 };
      }
      const dm = m.dailyMap[o.isoDate];
      dm.orders += 1; dm.qty += qty; dm.free += o.freeQty; dm.cost += cost;
      dm.kn += o.qtyKN; dm.pdo += o.qtyPDO; dm.yl += o.qtyYL; dm.ylp += o.qtyYLP; dm.emmi += o.qtyEmmi; dm.sg += o.qtySG;
    });

    const selfClean = cleanKhmer(own.selfName).toLowerCase();
    const rows = Object.values(memberMap).map(item => {
      const paid = findPaid(item.member, periodLabel);
      const remaining = Math.max(0, item.cost - paid);
      const dailyList = Object.values(item.dailyMap).sort((a, b) => a.iso.localeCompare(b.iso));
      const isSelf = Boolean(selfClean && cleanKhmer(item.member).toLowerCase().includes(selfClean));
      return { ...item, paid, remaining, dailyList, isSelf };
    }).sort((a, b) => (a.isSelf !== b.isSelf ? (a.isSelf ? -1 : 1) : b.cost - a.cost));

    const totBoxes = rows.reduce((s, r) => s + r.qty, 0);
    const totOrders = rows.reduce((s, r) => s + r.orders, 0);
    const totCost = rows.reduce((s, r) => s + r.cost, 0);
    const totCompanyPaid = findCompanyPaid(periodLabel);
    const totLeaderRem = Math.max(0, totCost - totCompanyPaid);
    const isLeaderFullyPaid = totCost > 0 && totLeaderRem <= 0;
    s27.summary = { rows, periodLabel, leaderLabel: s27.selectedLeader || 'ទាំងអស់', companyPaid: totCompanyPaid };

    return `
      <div class="view-wrap">
      <div class="erp-section-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
            <h2 style="font-size:1.25rem; font-weight:800;">${isPersonalOnly ? 'ថ្លៃដើមត្រូវទូទាត់' : 'គ្រប់គ្រងស្តុក & ទូទាត់'}</h2>
            <span class="badge orange mono" style="font-size:0.76rem; padding:4px 10px;">
              <i data-lucide="calendar" style="width:13px;height:13px;"></i> ${periodLabel}
            </span>
          </div>
          <p style="font-size:0.8rem; opacity:0.75; margin-top:2px;">ថ្លៃដើមតាមវគ្គ · BostarApps</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center;">
          ${isPersonalOnly ? '' : `
            <select class="erp-input" ${lockLeaderSelect ? 'disabled style="opacity:0.75; cursor:not-allowed;"' : ''} onchange="Stock2027Desktop.setLeader(this.value)">
              ${leaders.map(l => `<option value="${l}" ${l === s27.selectedLeader ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
            <button class="erp-btn" style="color:var(--emerald-text); border-color:var(--emerald-border); background:var(--emerald-soft); font-weight:700;" onclick="Stock2027Desktop.openVerifyModal()" title="ពិនិត្យកុម្ម៉ង់ក្នុង BostarApps"><i data-lucide="search-check"></i> ពិនិត្យ</button>
            <button class="erp-btn erp-btn-primary" onclick="Stock2027Desktop.openInvoice(null)"><i data-lucide="file-text"></i> វិក្កយបត្រ PDF</button>
          `}
        </div>
      </div>

      <!-- Zone 2: Liquid Glass Date Bar (Mode Capsule + Natural Order តូច → ធំ + ‹ › Steppers) -->
      <div class="erp-card" style="padding:0.8rem 1rem; display:flex; flex-wrap:wrap; gap:0.85rem; align-items:center; justify-content:space-between;">
        <div class="tab-bar" role="tablist" aria-label="របៀបមើលកាលបរិច្ឆេទ">
          <button type="button" class="tab-btn ${s27.mode === 'daily' ? 'active' : ''}" onclick="Stock2027Desktop.setMode('daily')">
            <i data-lucide="calendar-days"></i> ប្រចាំថ្ងៃ
          </button>
          <button type="button" class="tab-btn ${s27.mode === 'cycle' ? 'active' : ''}" onclick="Stock2027Desktop.setMode('cycle')">
            <i data-lucide="repeat"></i> ${s27.year >= 2027 ? 'វគ្គ ៤ ថ្ងៃ' : 'វគ្គ ៥ ថ្ងៃ'}
          </button>
          <button type="button" class="tab-btn ${s27.mode === 'monthly' ? 'active' : ''}" onclick="Stock2027Desktop.setMode('monthly')">
            <i data-lucide="calendar-range"></i> ប្រចាំខែ
          </button>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.45rem; align-items:center;">
          <button type="button" class="erp-btn" style="width:36px; padding:0;" onclick="Stock2027Desktop.stepPeriod(-1)" title="រយៈពេលមុន">
            <i data-lucide="chevron-left"></i>
          </button>
          ${s27.mode === 'daily'
            ? `<input type="date" class="erp-input mono" style="width:148px;" value="${s27.dateIso}" onchange="Stock2027Desktop.setDate(this.value)">`
            : `${s27.mode === 'cycle' ? `<select class="erp-input" style="width:136px;" onchange="Stock2027Desktop.setCycle(this.value)">${Array.from({length: (s27.year >= 2027 ? (new Date(s27.year, s27.month, 0).getDate() <= 28 ? 7 : 8) : 6)}, (_, i) => i + 1).map(c=>{ const b = window.BostarCore ? window.BostarCore.get4DayCycleBoundsMethod1(s27.year, s27.month, c) : null; const rng = b ? ` (${String(b.startDay).padStart(2,'0')}-${String(b.endDay).padStart(2,'0')})` : ''; return `<option value="${c}" ${s27.cycle===c?'selected':''}>វគ្គ ${c}${rng}</option>`; }).join('')}</select>` : ''}
               <select class="erp-input" style="width:98px;" onchange="Stock2027Desktop.setMonth(this.value)">${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${s27.month===i+1?'selected':''}>ខែ ${String(i+1).padStart(2,'0')}</option>`).join('')}</select>
               <select class="erp-input mono" style="width:86px; text-align:center;" onchange="Stock2027Desktop.setYear(this.value)"><option value="2026" ${s27.year===2026?'selected':''}>2026</option><option value="2027" ${s27.year===2027?'selected':''}>2027</option></select>`
          }
          <button type="button" class="erp-btn" style="width:36px; padding:0;" onclick="Stock2027Desktop.stepPeriod(1)" title="រយៈពេលបន្ទាប់">
            <i data-lucide="chevron-right"></i>
          </button>
          <button type="button" class="erp-btn" style="font-size:0.76rem; padding:0 11px;" onclick="Stock2027Desktop.jumpToday()" title="ត្រឡប់មកថ្ងៃនេះ">
            ថ្ងៃនេះ
          </button>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(${isPersonalOnly ? 2 : 4}, minmax(0,1fr)); gap:16px;">
        <div class="erp-card" style="padding:1rem;"><div style="font-size:0.82rem; color:var(--text-muted); font-weight:600;">ចេញពីស្តុក</div><div class="kpi-value" style="font-size:1.75rem; font-weight:800; color:var(--text-primary); margin:4px 0;">${totBoxes} <span style="font-size:0.82rem; font-weight:600; color:var(--text-muted);">ប្រអប់</span></div><div style="font-size:0.8rem; color:var(--text-secondary);">${totOrders} កុម្ម៉ង់</div></div>
        <div class="erp-card" style="padding:1rem;"><div style="font-size:0.82rem; color:#d97706; font-weight:600;">ថ្លៃដើមត្រូវបង់</div><div class="kpi-value" style="font-size:1.75rem; font-weight:800; color:#d97706; margin:4px 0;">$${totCost.toFixed(2)}</div><div style="font-size:0.8rem; color:var(--text-muted);">BostarApps</div></div>
        ${isPersonalOnly ? '' : `
        <div class="erp-card" style="padding:1rem;"><div style="font-size:0.82rem; color:#059669; font-weight:600;">បានទូទាត់</div><div class="kpi-value" style="font-size:1.75rem; font-weight:800; color:#059669; margin:4px 0;">$${totCompanyPaid.toFixed(2)}</div><div style="font-size:0.8rem; color:var(--text-muted);">Team 27</div></div>
        <div class="erp-card" style="padding:1rem;">
          <div style="font-size:0.82rem; color:${isLeaderFullyPaid ? '#059669' : (totCost <= 0 ? 'var(--text-muted)' : '#e11d48')}; font-weight:600;">${isLeaderFullyPaid ? 'ទូទាត់រួចរាល់' : 'ថ្លៃដើមនៅខ្វះ'}</div>
          <div class="kpi-value" style="font-size:${isLeaderFullyPaid ? '1.35rem' : '1.75rem'}; font-weight:800; color:${isLeaderFullyPaid ? '#059669' : (totCost <= 0 ? 'var(--text-secondary)' : '#e11d48')}; margin:4px 0;">${isLeaderFullyPaid ? 'បង់គ្រប់ ✓' : `$${totLeaderRem.toFixed(2)}`}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">Manager</div>
        </div>`}
      </div>

      <div class="erp-card" style="padding:1rem; overflow-x:auto;">
        ${rows.length === 0
          ? `<div style="text-align:center; padding:2rem; font-size:0.9rem; color:var(--text-muted);">${s27.loading ? '<i data-lucide="loader-2" class="spin"></i>' : `មិនមានទិន្នន័យសម្រាប់ ${periodLabel} ទេ`}</div>`
          : `<table class="erp-table" style="width:100%; border-collapse:collapse; font-size:0.88rem;">
              <thead>
                <tr style="border-bottom:1px solid var(--border-strong); background:var(--bg-table-head); text-align:left; color:var(--text-secondary);">
                  <th style="padding:10px 8px;">NO</th>
                  <th style="padding:10px 8px;">${isPersonalOnly ? 'ឈ្មោះ' : 'សមាជិក (ប៉ះមើលតាមថ្ងៃ)'}</th>
                  <th style="padding:10px 8px; text-align:center;">កុម្ម៉ង់</th>
                  <th style="padding:10px 8px; text-align:center;">ប្រអប់</th>
                  <th style="padding:10px 8px; text-align:right;">ត្រូវបង់ ($)</th>
                  ${isPersonalOnly ? '' : `<th style="padding:10px 8px; text-align:right;">បានទូទាត់ ($)</th>
                  <th style="padding:10px 8px; text-align:right;">នៅសល់ ($)</th>
                  <th style="padding:10px 8px; text-align:center;">វិក្កយបត្រ</th>`}
                </tr>
              </thead>
              <tbody>
                ${rows.map((r, i) => {
                  const exp = isPersonalOnly || s27.expandedMembers.has(r.member);
                  const safe = r.member.replace(/'/g, "\\'");
                  return `
                    <tr style="border-bottom:1px solid var(--border-subtle); cursor:pointer; color:var(--text-primary);" onclick="Stock2027Desktop.toggleMember('${safe}')">
                      <td style="padding:9px 8px; color:var(--text-muted);">${i + 1}</td>
                      <td style="padding:9px 8px; font-weight:700;">${r.member} ${r.isSelf ? '<span style="color:#0284c7; font-size:0.75rem;">(ខ្ញុំ)</span>' : ''} ${(!isPersonalOnly && r.emmi > 0) ? `<span style="color:#db2777; font-size:0.75rem;">Emmi:${r.emmi}</span>` : ''}</td>
                      <td style="padding:9px 8px; text-align:center;">${r.orders}</td>
                      <td style="padding:9px 8px; text-align:center; font-weight:700;">${r.qty}</td>
                      <td style="padding:9px 8px; text-align:right; color:#d97706; font-weight:700;">$${r.cost.toFixed(2)}</td>
                      ${isPersonalOnly ? '' : `<td style="padding:9px 8px; text-align:right; color:#059669; font-weight:700;">$${r.paid.toFixed(2)}</td>
                      <td style="padding:9px 8px; text-align:right; color:${r.remaining > 0 ? '#e11d48' : 'var(--text-muted)'}; font-weight:700;">$${r.remaining.toFixed(2)}</td>
                      <td style="padding:9px 8px; text-align:center;" onclick="event.stopPropagation();"><button class="erp-btn" onclick="Stock2027Desktop.openInvoice('${safe}')"><i data-lucide="file-text"></i></button></td>`}
                    </tr>
                    ${exp ? `<tr data-no-sort="1"><td colspan="${isPersonalOnly ? 5 : 8}" style="padding:8px 14px; background:var(--bg-surface-2); border-bottom:1px solid var(--border-subtle); color:var(--text-secondary);">
                      ${r.dailyList.map(d => `<div style="display:flex; justify-content:space-between; padding:4px 0; font-size:0.8rem; border-bottom:1px dashed var(--border-subtle);"><span><b style="color:var(--text-primary);">${d.label}</b> · ${d.orders} ដង · <b style="color:var(--text-primary);">${d.qty}</b> ប្រអប់</span><span>${[d.kn?`KN:${d.kn}`:'', d.pdo?`PDO:${d.pdo}`:'', d.yl?`YL:${d.yl}`:'', d.ylp?`YL+:${d.ylp}`:'', d.emmi?`Emmi:${d.emmi}`:'', d.sg?`SG:${d.sg}`:'', d.free?`Free:${d.free}`:''].filter(Boolean).join(' · ')}</span></div>`).join('')}
                    </td></tr>` : ''}
                  `;
                }).join('')}
              </tbody>
            </table>`
        }
      </div>
      </div>
    `;
  };

  window.Stock2027Desktop = {
    setLeader: (v) => { s27.selectedLeader = v; renderCurrentView(); },
    setScope: (v) => { s27.scope = v; renderCurrentView(); },
    setMode: (v) => { s27.mode = v; renderCurrentView(); },
    setDate: (v) => { s27.dateIso = v; renderCurrentView(); },
    refreshData: () => { ensureDataLoaded(true); },
    setYear: (v) => {
      s27.year = Number(v);
      const maxCyc = s27.year >= 2027 ? (new Date(s27.year, s27.month, 0).getDate() <= 28 ? 7 : 8) : 6;
      if (s27.cycle > maxCyc) s27.cycle = maxCyc;
      renderCurrentView();
    },
    setMonth: (v) => {
      s27.month = Number(v);
      const maxCyc = s27.year >= 2027 ? (new Date(s27.year, s27.month, 0).getDate() <= 28 ? 7 : 8) : 6;
      if (s27.cycle > maxCyc) s27.cycle = maxCyc;
      renderCurrentView();
    },
    setCycle: (v) => { s27.cycle = Number(v); renderCurrentView(); },
    stepPeriod: (delta) => {
      if (s27.mode === 'daily') {
        const d = new Date(`${s27.dateIso}T00:00:00`);
        if (!isNaN(d.getTime())) {
          d.setDate(d.getDate() + delta);
          s27.dateIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          s27.year = d.getFullYear();
          s27.month = d.getMonth() + 1;
          s27.cycle = Math.min(8, Math.ceil(d.getDate() / 4));
        }
      } else if (s27.mode === 'cycle') {
        let c = s27.cycle + delta;
        let m = s27.month;
        let y = s27.year;
        if (c < 1) { c = 8; m -= 1; if (m < 1) { m = 12; y = Math.max(2026, y - 1); } }
        else if (c > 8) { c = 1; m += 1; if (m > 12) { m = 1; y = Math.min(2027, y + 1); } }
        s27.cycle = c; s27.month = m; s27.year = y;
      } else {
        let m = s27.month + delta;
        let y = s27.year;
        if (m < 1) { m = 12; y = Math.max(2026, y - 1); }
        else if (m > 12) { m = 1; y = Math.min(2027, y + 1); }
        s27.month = m; s27.year = y;
      }
      renderCurrentView();
    },
    jumpToday: () => {
      const now = new Date();
      s27.year = now.getFullYear();
      s27.month = now.getMonth() + 1;
      s27.cycle = Math.min(8, Math.ceil(now.getDate() / 4));
      s27.dateIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      renderCurrentView();
    },
    toggleMember: (m) => { if (s27.expandedMembers.has(m)) s27.expandedMembers.delete(m); else s27.expandedMembers.add(m); renderCurrentView(); },
    configureSheet: () => {
      const cur = getSheetId();
      const val = prompt('សូមបញ្ចូល Link Google Sheet ឬ Sheet ID (Tab "Team 27")៖', cur);
      if (val === null) return;
      const m = String(val).match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
      localStorage.setItem('sd_team27_sheet_id', (m ? m[1] : val.trim()) || DEFAULT_SHEET_ID);
      ensureDataLoaded(true);
    },
    openInvoice: (memberName) => {
      const modal = document.getElementById('erp-modal');
      const titleEl = document.getElementById('erp-modal-title');
      const bodyEl = document.getElementById('erp-modal-body');
      if (!modal || !bodyEl) return;
      const { rows, periodLabel, leaderLabel, companyPaid } = s27.summary;
      let profileName = '';
      try {
        const raw = localStorage.getItem('sd_profile_data');
        if (raw) {
          const p = JSON.parse(raw);
          if (p && p.name && p.name !== 'សមាជិក Bostar') profileName = p.name;
        }
      } catch (_) {}
      const invoiceHtml = (window.BostarCore && typeof window.BostarCore.buildInvoiceHtml === 'function')
        ? window.BostarCore.buildInvoiceHtml({ rows, periodLabel, leaderLabel, memberTarget: memberName || null, logoSrc: 'assets/bostar-gold-emblem.jpg', profileName, invoiceConfig: s27.invoiceConfig || null, issuedByLabel: 'BostarWeb', companyPaid: Number.isFinite(Number(companyPaid)) ? Number(companyPaid) : null })
        : '';
      if (titleEl) titleEl.textContent = 'BOSTAR INVOICE';
      const safeLabel = String(memberName || 'Team').replace(/'/g, "\\'");
      const filteredRows = memberName ? (rows || []).filter(r => r.member === memberName) : (rows || []);
      const hasUnpaid = filteredRows.some(r => (Number(r.remaining) || 0) > 0);
      bodyEl.innerHTML = `
        <div style="display:flex; justify-content:flex-end; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
          <button class="erp-btn" onclick="Stock2027Desktop.copyCaption('check')">ចម្លងសារពិនិត្យ</button>
          ${hasUnpaid ? `<button class="erp-btn" style="color:#e11d48; border-color:rgba(225,29,72,0.35);" onclick="Stock2027Desktop.copyCaption('remind')">ចម្លងសាររំលឹក</button>` : ''}
          <button class="erp-btn erp-btn-primary" onclick="Stock2027Desktop.downloadPDF('${safeLabel}')">ទាញយក PDF</button>
        </div>
        <div id="desktop-invoice-paper" style="background:#fff; color:#0f172a; padding:20px; border-radius:8px;">
          ${invoiceHtml}
        </div>`;
      modal.classList.remove('hidden');
      initLucide();
    },
    copyCaption: (stage) => {
      const raw = String((s27.summary && s27.summary.periodLabel) || '').trim();
      const m = raw.match(/^(.+?)\s*\((វគ្គ\s*\d+)\)$/);
      const periodText = m ? `${m[2]} (${m[1].trim()})` : raw;
      const leaderLabel = (s27.summary && s27.summary.leaderLabel) ? String(s27.summary.leaderLabel).replace(/^ក្រុម\s*/, '').trim() : '';
      const profName = (typeof window.getDesktopProfile === 'function' && window.getDesktopProfile()?.name) || '';
      const verifierName = (leaderLabel && !leaderLabel.includes('ទាំងអស់')) ? leaderLabel : (profName || 'Manager');
      const text = (stage === 'remind')
        ? `🔔 រំលឹកទូទាត់ថ្លៃដើម · ${periodText}\nសូមរំលឹកបង/ប្អូនដែលនៅខ្វះថ្លៃដើម សូមមេត្តារៀបចំទូទាត់តាមវិក្កយបត្រផងណា។ សូមអរគុណដល់សមាជិកដែលបានទូទាត់រួចរាល់ 🙏\nផ្ទៀងផ្ទាត់ដោយ៖ ${verifierName}`
        : `📄 វិក្កយបត្រថ្លៃដើម · ${periodText}\nសូមបង/ប្អូនជួយពិនិត្យផ្ទៀងផ្ទាត់ចំនួនប្រអប់ និងទឹកប្រាក់ក្នុងវិក្កយបត្រ ប្រសិនបើមានចំណុចណាខុសឆ្គងសូមជូនដំណឹងមកវិញផងណា។ សូមអរគុណ 🙏\nផ្ទៀងផ្ទាត់ដោយ៖ ${verifierName}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          if (typeof ERP !== 'undefined' && typeof ERP.showToast === 'function') {
            ERP.showToast(stage === 'remind' ? 'បានចម្លងសាររំលឹក!' : 'បានចម្លងសារពិនិត្យ!', 'success');
          }
        }).catch(() => {});
      }
    },
    downloadPDF: async (label) => {
      const paper = document.getElementById('desktop-invoice-paper');
      const fileName = `BOSTAR_INVOICE_${String(label).replace(/\s+/g, '_')}.pdf`;
      try {
        if (window.BostarCore && typeof window.BostarCore.exportElementAsPdf === 'function') {
          const res = await window.BostarCore.exportElementAsPdf(paper, fileName, { preferShare: false });
          if (res && res.ok) {
            if (window.ERP) ERP.showToast(`បានរក្សាទុក ${fileName} រួចរាល់!`, 'success');
            return;
          }
        }
      } catch (err) {
        console.error('Desktop PDF export error:', err);
        if (window.ERP) ERP.showToast('មានបញ្ហាក្នុងការបង្កើត PDF — សូមព្យាយាមម្តងទៀត', 'error');
        return;
      }
      window.print();
    },

    // =========================================================
    // 🔍 ពិនិត្យកុម្ម៉ង់ BostarApps (Manager+ Verification Modal)
    // =========================================================
    openVerifyModal: async () => {
      const modal = document.getElementById('erp-modal');
      const titleEl = document.getElementById('erp-modal-title');
      const bodyEl = document.getElementById('erp-modal-body');
      const dialog = document.getElementById('erp-modal-dialog');
      if (!modal || !bodyEl) return;

      // Sync initial period from main Stock 2027 view
      s27.verify.mode = s27.mode || 'cycle';
      s27.verify.year = s27.year;
      s27.verify.month = s27.month;
      s27.verify.cycle = s27.cycle;
      s27.verify.dateIso = s27.dateIso;
      s27.verify.member = '';
      s27.verify.query = '';

      if (dialog) dialog.style.maxWidth = '920px';
      if (titleEl) {
        titleEl.textContent = 'ពិនិត្យកុម្ម៉ង់ BostarApps';
        titleEl.style.cursor = 'pointer';
        titleEl.title = 'ចុចដើម្បីអូសទៅកំពូលវិញ';
        titleEl.onclick = () => {
          const b = document.getElementById('erp-modal-body');
          if (b) b.scrollTo({ top: 0, behavior: 'smooth' });
        };
      }

      if (!DataService.masterDataSalesCache || DataService.masterDataSalesCache.length === 0) {
        await ensureDataLoaded(false);
      }

      modal.classList.remove('hidden');
      Stock2027Desktop.renderVerifyModal();
    },

    setVerifyMode: (mode) => {
      s27.verify.mode = (mode === 'daily' || mode === 'monthly') ? mode : 'cycle';
      Stock2027Desktop.renderVerifyModal();
    },
    setVerifyDate: (val) => { s27.verify.dateIso = val || s27.verify.dateIso; Stock2027Desktop.renderVerifyModal(); },
    setVerifyYear: (val) => { s27.verify.year = Number(val) || s27.verify.year; Stock2027Desktop.renderVerifyModal(); },
    setVerifyMonth: (val) => { s27.verify.month = Number(val) || s27.verify.month; Stock2027Desktop.renderVerifyModal(); },
    setVerifyCycle: (val) => { s27.verify.cycle = Number(val) || 1; Stock2027Desktop.renderVerifyModal(); },
    setVerifyMember: (val) => { s27.verify.member = val || ''; Stock2027Desktop.renderVerifyRowsOnly(); },
    setVerifyQuery: (val) => { s27.verify.query = String(val || ''); Stock2027Desktop.renderVerifyRowsOnly(); },
    refreshVerifyData: async () => {
      await ensureDataLoaded(true);
      Stock2027Desktop.renderVerifyModal();
      if (window.ERP && typeof ERP.showToast === 'function') {
        ERP.showToast('បានផ្ទៀងផ្ទាត់ទិន្នន័យ BostarApps រួចរាល់!', 'success');
      }
    },

    renderVerifyModal: () => {
      const bodyEl = document.getElementById('erp-modal-body');
      if (!bodyEl) return;
      const v = s27.verify;
      const vRefIso = v.mode === 'daily'
        ? v.dateIso
        : `${v.year}-${String(v.month).padStart(2, '0')}-${v.mode === 'cycle' ? String(getCycleBounds(v.year, v.month, v.cycle).startDay).padStart(2, '0') : '01'}`;
      const hierarchy = (DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : { leaders: [], members: [] };
      const scopedSet = getScopedMembers(s27.selectedLeader, 'manager', hierarchy, vRefIso);
      const scopedMembers = Array.from(scopedSet).sort((a, b) => a.localeCompare(b, 'km'));
      const vMaxCyc = v.year >= 2027 ? (new Date(v.year, v.month, 0).getDate() <= 28 ? 7 : 8) : 6;
      if (v.cycle > vMaxCyc) v.cycle = vMaxCyc;
      const cycleOptions = Array.from({length: vMaxCyc}, (_, i) => i + 1).map(c => {
        const b = getCycleBounds(v.year, v.month, c);
        const rng = ` (${String(b.startDay).padStart(2, '0')}-${String(b.endDay).padStart(2, '0')})`;
        return `<option value="${c}" ${v.cycle === c ? 'selected' : ''}>វគ្គ ${c}${rng}</option>`;
      }).join('');

      bodyEl.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; padding:10px 12px; border-radius:12px; border:1px solid var(--border-subtle); background:var(--bg-subtle, rgba(148,163,184,0.08));">
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
              <button class="erp-btn ${v.mode === 'daily' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setVerifyMode('daily')">ប្រចាំថ្ងៃ</button>
              <button class="erp-btn ${v.mode === 'cycle' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setVerifyMode('cycle')">${v.year >= 2027 ? 'វគ្គ ៤ ថ្ងៃ' : 'វគ្គ ៥ ថ្ងៃ'}</button>
              <button class="erp-btn ${v.mode === 'monthly' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setVerifyMode('monthly')">ប្រចាំខែ</button>
              ${v.mode === 'daily'
                ? `<input type="date" class="erp-input" style="width:142px;" value="${v.dateIso}" onchange="Stock2027Desktop.setVerifyDate(this.value)">`
                : `<select class="erp-input" style="width:82px;" onchange="Stock2027Desktop.setVerifyYear(this.value)"><option value="2026" ${v.year === 2026 ? 'selected' : ''}>2026</option><option value="2027" ${v.year === 2027 ? 'selected' : ''}>2027</option></select>
                   <select class="erp-input" style="width:90px;" onchange="Stock2027Desktop.setVerifyMonth(this.value)">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${v.month === i + 1 ? 'selected' : ''}>ខែ ${String(i + 1).padStart(2, '0')}</option>`).join('')}</select>
                   ${v.mode === 'cycle' ? `<select class="erp-input" style="width:130px;" onchange="Stock2027Desktop.setVerifyCycle(this.value)">${cycleOptions}</select>` : ''}`
              }
            </div>
            <button class="erp-btn" onclick="Stock2027Desktop.refreshVerifyData()" title="ផ្ទៀងផ្ទាត់ទិន្នន័យ"><i data-lucide="refresh-cw"></i> ផ្ទៀងផ្ទាត់</button>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
            <select id="desktop-verify-member" class="erp-input" style="min-width:170px;" onchange="Stock2027Desktop.setVerifyMember(this.value)">
              <option value="">សមាជិកទាំងអស់</option>
              ${scopedMembers.map(m => `<option value="${m.replace(/"/g, '&quot;')}" ${v.member === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
            <input type="search" id="desktop-verify-search" class="erp-input" style="flex:1; min-width:220px;"
                   placeholder="លេខ, ទីតាំង, Row ID, ..."
                   value="${String(v.query || '').replace(/"/g, '&quot;')}"
                   oninput="Stock2027Desktop.setVerifyQuery(this.value)"
                   autocomplete="off" spellcheck="false">
          </div>

          <div id="desktop-verify-status" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:0.82rem; font-weight:600; padding:0 2px;"></div>

          <div style="border:1px solid var(--border-subtle); border-radius:12px; overflow:hidden;">
            <table class="erp-table" style="width:100%; border-collapse:collapse; font-size:0.84rem;">
              <thead>
                <tr style="border-bottom:1px solid var(--border-strong); background:var(--bg-table-head); color:var(--text-secondary); text-align:left;">
                  <th style="padding:9px 10px; width:74px;">Row</th>
                  <th style="padding:9px 10px; width:96px;">ថ្ងៃទី</th>
                  <th style="padding:9px 10px;">អ្នកលក់</th>
                  <th style="padding:9px 10px; width:175px; text-align:right;">លេខទូរស័ព្ទ</th>
                </tr>
              </thead>
              <tbody id="desktop-verify-tbody"></tbody>
            </table>
          </div>
        </div>
      `;
      Stock2027Desktop.renderVerifyRowsOnly();
      initLucide();
    },

    renderVerifyRowsOnly: () => {
      const tbody = document.getElementById('desktop-verify-tbody');
      const statusEl = document.getElementById('desktop-verify-status');
      const bodyEl = document.getElementById('erp-modal-body');
      if (!tbody) return;
      if (bodyEl) bodyEl.scrollTop = 0;

      const v = s27.verify;
      const esc = (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const hierarchy = (DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : { leaders: [], members: [] };

      let startIso = '', endIso = '', periodDesc = '';
      if (v.mode === 'daily') {
        startIso = v.dateIso; endIso = v.dateIso;
        const p = String(v.dateIso || '').split('-');
        periodDesc = p.length === 3 ? `ថ្ងៃ ${p[2]}/${p[1]}/${p[0]}` : v.dateIso;
      } else if (v.mode === 'monthly') {
        const lastD = new Date(v.year, v.month, 0).getDate();
        startIso = `${v.year}-${String(v.month).padStart(2, '0')}-01`;
        endIso = `${v.year}-${String(v.month).padStart(2, '0')}-${String(lastD).padStart(2, '0')}`;
        periodDesc = `ខែ ${String(v.month).padStart(2, '0')}/${v.year}`;
      } else {
        const b = getCycleBounds(v.year, v.month, v.cycle);
        startIso = `${v.year}-${String(v.month).padStart(2, '0')}-${String(b.startDay).padStart(2, '0')}`;
        endIso = `${v.year}-${String(v.month).padStart(2, '0')}-${String(b.endDay).padStart(2, '0')}`;
        periodDesc = b.label;
      }
      const scopedSet = getScopedMembers(s27.selectedLeader, 'manager', hierarchy, startIso);
      const scopedLower = new Set(Array.from(scopedSet).map(x => cleanKhmer(x).toLowerCase()));

      const allSales = Array.isArray(DataService.masterDataSalesCache) ? DataService.masterDataSalesCache : [];
      const groupOrders = allSales.filter(o => {
        if (!o) return false;
        const iso = String(o.isoDate || '').slice(0, 10);
        if (!iso || iso < startIso || iso > endIso) return false;
        const sc = cleanKhmer(o.seller || '').toLowerCase();
        if (!sc) return false;
        if (scopedLower.size > 0 && !scopedLower.has(sc)) return false;
        return true;
      });

      const dayPhoneCounts = new Map();
      groupOrders.forEach(o => {
        const d = String(o.phone || '').replace(/\D/g, '');
        const iso = String(o.isoDate || '').slice(0, 10);
        if (d.length >= 7) {
          const k = `${iso}|${d}`;
          dayPhoneCounts.set(k, (dayPhoneCounts.get(k) || 0) + 1);
        }
      });

      const qRaw = String(v.query || '').trim();
      const qLower = qRaw.toLowerCase();
      const qCleanSeller = cleanKhmer(qRaw).toLowerCase();
      const qDigits = qRaw.replace(/\D/g, '');
      const selMemberLower = cleanKhmer(v.member || '').toLowerCase();

      const filtered = groupOrders.filter(o => {
        const sc = cleanKhmer(o.seller || '').toLowerCase();
        if (selMemberLower && sc !== selMemberLower) return false;
        if (!qRaw) return true;
        const phoneDigits = String(o.phone || '').replace(/\D/g, '');
        if (qDigits && qDigits.length >= 2 && phoneDigits.includes(qDigits)) return true;
        if (qCleanSeller && sc.includes(qCleanSeller)) return true;
        if (String(o.seller || '').toLowerCase().includes(qLower)) return true;
        if (String(o.location || '').toLowerCase().includes(qLower)) return true;
        const rowStr = `#${o.sheetRow || o.no || ''}`;
        if (rowStr.toLowerCase().includes(qLower) || String(o.sheetRow || '').includes(qLower)) return true;
        if (String(o.orderId || '').toLowerCase().includes(qLower)) return true;
        if (String(o.date || '').toLowerCase().includes(qLower) || String(o.isoDate || '').toLowerCase().includes(qLower)) return true;
        // Match product names / codes (KN, PDO, YL, YL+, Emmi, SG, Free)
        const prodTokens = [];
        if (Number(o.qtyKN) > 0) prodTokens.push('kn');
        if (Number(o.qtyPDO) > 0) prodTokens.push('pdo');
        if (Number(o.qtyYL) > 0) prodTokens.push('yl');
        if (Number(o.qtyYLP) > 0) prodTokens.push('yl+', 'ylplus');
        if (Number(o.qtyEmmi) > 0) prodTokens.push('emmi', 'អេមមី');
        if (Number(o.qtySG) > 0) prodTokens.push('sg', 's.g');
        if (Number(o.freeQty) > 0) prodTokens.push('free', 'ថែម');
        if (prodTokens.some(t => t === qLower || (qLower.length >= 2 && t.includes(qLower)))) return true;
        return false;
      }).sort((a, b) => {
        const da = String(a.isoDate || ''), db = String(b.isoDate || '');
        if (db !== da) return db.localeCompare(da);
        return (Number(b.sheetRow) || 0) - (Number(a.sheetRow) || 0);
      });

      let totalBoxes = 0;
      let dupCount = 0;
      filtered.forEach(o => {
        totalBoxes += (Number(o.qtyYL) || 0) + (Number(o.qtyYLP) || 0) + (Number(o.qtyKN) || 0) +
                      (Number(o.qtyPDO) || 0) + (Number(o.qtyEmmi) || 0) + (Number(o.qtySG) || 0);
        const d = String(o.phone || '').replace(/\D/g, '');
        const iso = String(o.isoDate || '').slice(0, 10);
        if (d.length >= 7 && (dayPhoneCounts.get(`${iso}|${d}`) || 0) > 1) dupCount += 1;
      });

      if (statusEl) {
        const dupHtml = dupCount > 0 ? `<span style="color:#d97706;">⚠️ ស្ទួន ${dupCount} ជួរ</span>` : `<span style="color:var(--text-muted);">${esc(periodDesc)}</span>`;
        if (qRaw) {
          statusEl.innerHTML = filtered.length > 0
            ? `<span style="color:#059669;">✓ រកឃើញ ${filtered.length} កុម្ម៉ង់ (${totalBoxes} ប្រអប់) ក្នុង BostarApps</span>${dupHtml}`
            : `<span style="color:#e11d48;">✕ មិនទាន់ឃើញ «${esc(qRaw)}» ក្នុង ${esc(periodDesc)} ទេ</span>${dupHtml}`;
        } else {
          statusEl.innerHTML = `<span>សរុប <strong style="font-variant-numeric:tabular-nums;">${filtered.length}</strong> កុម្ម៉ង់ · <strong style="color:#d97706; font-variant-numeric:tabular-nums;">${totalBoxes}</strong> ប្រអប់</span>${dupHtml}`;
        }
      }

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:2rem; color:var(--text-muted);">មិនទាន់មានកុម្ម៉ង់ក្នុង ${esc(periodDesc)} សម្រាប់ក្រុមនេះទេ</td></tr>`;
        return;
      }

      const highlightPhone = (rawPhone) => {
        const safe = esc(rawPhone || '—');
        if (!qDigits || qDigits.length < 3 || !rawPhone) return safe;
        try {
          const pat = qDigits.split('').map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\-\\.]*');
          const m = String(rawPhone).match(new RegExp(`(${pat})`));
          if (!m) return safe;
          return `${esc(String(rawPhone).slice(0, m.index))}<span style="color:#059669; font-weight:800; text-decoration:underline;">${esc(m[1])}</span>${esc(String(rawPhone).slice(m.index + m[1].length))}`;
        } catch (_) { return safe; }
      };

      const buildInlineProducts = (o) => {
        const p = [];
        if (Number(o.qtyKN) > 0) p.push(`<span style="color:#0284c7;">KN:${Number(o.qtyKN)}</span>`);
        if (Number(o.qtyPDO) > 0) p.push(`<span style="color:#4f46e5;">PDO:${Number(o.qtyPDO)}</span>`);
        if (Number(o.qtyYL) > 0) p.push(`<span style="color:#d97706;">YL:${Number(o.qtyYL)}</span>`);
        if (Number(o.qtyYLP) > 0) p.push(`<span style="color:#ea580c;">YL+:${Number(o.qtyYLP)}</span>`);
        if (Number(o.qtyEmmi) > 0) p.push(`<span style="color:#db2777;">Emmi:${Number(o.qtyEmmi)}</span>`);
        if (Number(o.qtySG) > 0) p.push(`<span style="color:#0d9488;">SG:${Number(o.qtySG)}</span>`);
        if (Number(o.freeQty) > 0) p.push(`<span style="color:#059669;">Free:${Number(o.freeQty)}</span>`);
        return p.join('<span style="color:var(--text-muted);">, </span>');
      };

      tbody.innerHTML = filtered.slice(0, 300).map(o => {
        const rowNum = o.sheetRow || o.no || '';
        const rowLabel = rowNum ? `#${rowNum}` : '—';
        const rawOid = String(o.orderId || '').trim();
        const showOid = rawOid && rawOid !== `#${rowNum}` && rawOid !== String(rowNum) && !/^#\d+$/.test(rawOid);
        const iso = String(o.isoDate || '').slice(0, 10);
        const ddmm = iso.length === 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : String(o.date || '—').slice(0, 5);
        const boxes = (Number(o.qtyYL) || 0) + (Number(o.qtyYLP) || 0) + (Number(o.qtyKN) || 0) +
                      (Number(o.qtyPDO) || 0) + (Number(o.qtyEmmi) || 0) + (Number(o.qtySG) || 0);
        const digits = String(o.phone || '').replace(/\D/g, '');
        const hits = digits.length >= 7 ? (dayPhoneCounts.get(`${iso}|${digits}`) || 1) : 1;
        const dupBadge = hits > 1
          ? `<span style="margin-left:6px; padding:1px 6px; border-radius:6px; background:rgba(245,158,11,0.18); border:1px solid rgba(245,158,11,0.4); color:#d97706; font-size:0.72rem; font-weight:700;">ស្ទួន ${hits}x</span>`
          : '';
        const prodsHtml = buildInlineProducts(o);
        const locRaw = String(o.location || '').trim();

        return `
          <tr style="border-bottom:1px solid var(--border-subtle); vertical-align:top;">
            <td style="padding:9px 10px; font-family:ui-monospace,monospace; font-weight:700; color:#d97706;">
              <div>${esc(rowLabel)}</div>
              ${showOid ? `<div style="font-size:0.72rem; color:var(--text-muted); font-weight:500;">${esc(rawOid)}</div>` : ''}
            </td>
            <td style="padding:9px 10px;">
              <div style="font-family:ui-monospace,monospace; font-weight:600;">${esc(ddmm)}</div>
              ${boxes > 0 ? `<div style="font-size:0.75rem; font-weight:700; color:#d97706; margin-top:2px;"><span style="font-family:ui-monospace,monospace;">${boxes}</span> ប្រអប់</div>` : ''}
            </td>
            <td style="padding:9px 10px;">
              <div style="font-weight:700; color:var(--text-primary);">${esc(cleanKhmer(o.seller || '') || o.seller || '—')}${dupBadge}</div>
              ${prodsHtml ? `<div style="font-family:ui-monospace,monospace; font-size:0.76rem; font-weight:600; margin-top:2px;">${prodsHtml}</div>` : ''}
            </td>
            <td style="padding:9px 10px; text-align:right;">
              <div style="font-family:ui-monospace,monospace; font-weight:600;">${highlightPhone(o.phone || '—')}</div>
              ${locRaw ? `<div style="font-size:0.75rem; color:#0284c7; margin-top:2px;">📍 ${esc(locRaw)}</div>` : ''}
            </td>
          </tr>
        `;
      }).join('');
    }
  };
})();
