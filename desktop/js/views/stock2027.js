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
    : { year: 2026, month: 12, cycle: Math.min(8, Math.ceil(new Date().getDate() / 4)), dateIso: new Date().toISOString().slice(0, 10) };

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
    showAllDaily: false,
    statusFilter: 'all',
    payments: [],
    invoiceConfig: null,
    paymentsLoaded: false,
    loading: false,
    summary: { rows: [], periodLabel: '', leaderLabel: '' }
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
    const customSheet = (typeof localStorage !== 'undefined') ? (localStorage.getItem('sd_custom_sheet_id') || '') : '';
    const isAdmin = !profName || customSheet === '1Qu70irzkvKyYN49eoquTModvm33WT5ZEyTTjUFoEbWU';
    const myClean = cleanKhmer(profName || 'ស្ដី ស្ដើង').toLowerCase();
    const isDir = (directors || []).some(d => cleanKhmer(d.km || d.name || '').toLowerCase() === myClean);
    const isMgr = (managers || []).some(m => cleanKhmer(m.km || m.name || '').toLowerCase() === myClean);
    const isDirectorOrAdmin = isAdmin || isDir;
    const isMgrOrAbove = isDirectorOrAdmin || isMgr;
    const exactL = leaders.find(l => cleanKhmer(l.km).toLowerCase() === myClean || cleanKhmer(l.km).toLowerCase().includes(myClean));
    if (exactL) return { leader: exactL.km.trim(), selfName: profName || exactL.km.trim(), isMemberOnly: false, isMgrOrAbove, isDirectorOrAdmin };
    const mem = members.find(m => cleanKhmer(m.km).toLowerCase() === myClean || cleanKhmer(m.km).toLowerCase().includes(myClean));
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

  function getScopedMembers(selectedLeader, scope, hierarchy) {
    const members = Array.isArray(hierarchy.members) ? hierarchy.members : [];
    const leaders = Array.isArray(hierarchy.leaders) ? hierarchy.leaders : [];
    const targetClean = cleanKhmer(selectedLeader);
    const set = new Set();
    if (scope === 'manager') {
      const myLeads = leaders.filter(l => cleanKhmer(l.manager) === targetClean || cleanKhmer(l.km) === targetClean);
      const lCleans = myLeads.map(l => cleanKhmer(l.km));
      lCleans.forEach(c => { if (c) set.add(c); });
      members.forEach(m => {
        const ml = cleanKhmer(m.leader);
        if (ml === targetClean || lCleans.includes(ml)) {
          if (m.km) set.add(cleanKhmer(m.km));
        }
      });
    } else {
      if (targetClean) set.add(targetClean);
      members.forEach(m => {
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
    const allLeaders = Array.from(new Set(hierarchy.leaders.map(l => String(l.km || '').trim()).filter(Boolean)));
    const own = getOwnLeaderDefault(hierarchy.leaders, hierarchy.members, hierarchy.managers || [], hierarchy.directors || []);
    let leaders = allLeaders;
    if (!own.isDirectorOrAdmin) {
      if (own.isMgrOrAbove) {
        const mgrClean = cleanKhmer(own.selfName || own.leader);
        const sub = Array.from(new Set(hierarchy.leaders.filter(l => cleanKhmer(l.manager) === mgrClean || cleanKhmer(l.km) === mgrClean).map(l => String(l.km || '').trim()).filter(Boolean)));
        leaders = sub.length > 0 ? sub : (own.leader ? [own.leader] : allLeaders);
      } else {
        leaders = own.leader ? [own.leader] : allLeaders.slice(0, 1);
      }
    }
    const lockLeaderSelect = !own.isMgrOrAbove || leaders.length <= 1;
    if (own.isMemberOnly) {
      if (own.leader) s27.selectedLeader = own.leader;
      if (s27.scope !== 'self' && s27.scope !== 'leader') s27.scope = 'self';
    } else if (!own.isMgrOrAbove) {
      if (own.leader) s27.selectedLeader = own.leader;
      s27.scope = 'leader';
    } else {
      if (s27.scope === 'self') s27.scope = 'leader';
      if (!s27.selectedLeader || !leaders.includes(s27.selectedLeader)) {
        s27.selectedLeader = (own.leader && leaders.includes(own.leader)) ? own.leader : (leaders[0] || '');
      }
    }

    if ((!DataService.masterDataSalesCache || !s27.paymentsLoaded || hierarchy.members.length === 0) && !s27.loading) {
      setTimeout(() => ensureDataLoaded(false), 50);
    }

    const sales = Array.isArray(DataService.masterDataSalesCache) ? DataService.masterDataSalesCache : [];
    const scoped = hierarchy.members.length > 0 ? getScopedMembers(s27.selectedLeader, s27.scope, hierarchy) : new Set();

    let periodLabel = '';
    let bounds = null;
    if (s27.mode === 'daily') {
      const p = s27.dateIso.split('-');
      periodLabel = p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : s27.dateIso;
    } else if (s27.mode === 'cycle') {
      bounds = getCycleBounds(s27.year, s27.month, s27.cycle);
      periodLabel = bounds.label;
    } else {
      periodLabel = `ខែ ${String(s27.month).padStart(2, '0')}/${s27.year}`;
    }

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
      if (scoped.size > 0 && !scoped.has(cleanKhmer(seller))) return;
      if (own.isMemberOnly && s27.scope === 'self' && own.selfName) {
        const myClean = cleanKhmer(own.selfName).toLowerCase();
        const sLower = cleanKhmer(seller).toLowerCase();
        if (sLower !== myClean && !sLower.includes(myClean) && !myClean.includes(sLower)) return;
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

    const activeFilter = s27.statusFilter || 'all';
    const displayRows = activeFilter === 'paid'
      ? rows.filter(r => r.paid > 0)
      : (activeFilter === 'unpaid' ? rows.filter(r => r.remaining > 0) : rows);

    return `
      <div class="erp-section-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <h2 style="font-size:1.25rem; font-weight:800;">គ្រប់គ្រងស្តុក</h2>
          <p style="font-size:0.8rem; opacity:0.75;">គ្រប់គ្រងស្តុក ២០២៧ · Emmi $19 / ផ្សេងៗ $24</p>
        </div>
        <div style="display:flex; gap:0.5rem; align-items:center;">
          <button class="erp-btn" onclick="Stock2027Desktop.refreshData()" title="ទាញទិន្នន័យថ្មី"><i data-lucide="refresh-cw"></i> ទាញថ្មី</button>
          ${own.isMemberOnly ? '' : '<button class="erp-btn erp-btn-primary" onclick="Stock2027Desktop.openInvoice(null)"><i data-lucide="file-text"></i> វិក្កយបត្រ PDF</button>'}
        </div>
      </div>

      <div class="erp-card" style="padding:1rem; margin-bottom:1rem; display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center; justify-content:space-between;">
        <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center;">
          <select class="erp-input" ${lockLeaderSelect ? 'disabled style="opacity:0.75; cursor:not-allowed;"' : ''} onchange="Stock2027Desktop.setLeader(this.value)">
            ${leaders.map(l => `<option value="${l}" ${l === s27.selectedLeader ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
          ${own.isMemberOnly ? `
            <button class="erp-btn ${s27.scope === 'self' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setScope('self')">ផ្ទាល់ខ្លួន</button>
            <button class="erp-btn ${s27.scope === 'leader' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setScope('leader')">សមាជិកក្រុម</button>
          ` : (own.isMgrOrAbove ? `
            <button class="erp-btn ${s27.scope !== 'manager' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setScope('leader')">Leader</button>
            <button class="erp-btn ${s27.scope === 'manager' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setScope('manager')">Manager</button>
          ` : '')}
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center;">
          <button class="erp-btn ${s27.mode === 'daily' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setMode('daily')">ប្រចាំថ្ងៃ</button>
          <button class="erp-btn ${s27.mode === 'cycle' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setMode('cycle')">វគ្គ ៤ ថ្ងៃ</button>
          <button class="erp-btn ${s27.mode === 'monthly' ? 'erp-btn-primary' : ''}" onclick="Stock2027Desktop.setMode('monthly')">ប្រចាំខែ</button>
          ${s27.mode === 'daily'
            ? `<input type="date" class="erp-input" style="width:140px;" value="${s27.dateIso}" onchange="Stock2027Desktop.setDate(this.value)">`
            : `<select class="erp-input" style="width:84px; text-align:center;" onchange="Stock2027Desktop.setYear(this.value)"><option value="2026" ${s27.year===2026?'selected':''}>2026</option><option value="2027" ${s27.year===2027?'selected':''}>2027</option></select>
               <select class="erp-input" style="width:92px;" onchange="Stock2027Desktop.setMonth(this.value)">${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${s27.month===i+1?'selected':''}>ខែ ${String(i+1).padStart(2,'0')}</option>`).join('')}</select>
               ${s27.mode === 'cycle' ? `<select class="erp-input" style="width:124px;" onchange="Stock2027Desktop.setCycle(this.value)">${[1,2,3,4,5,6,7,8].map(c=>{ const b = window.BostarCore ? window.BostarCore.get4DayCycleBoundsMethod1(s27.year, s27.month, c) : null; const rng = b ? ` (${String(b.startDay).padStart(2,'0')}-${String(b.endDay).padStart(2,'0')})` : ''; return `<option value="${c}" ${s27.cycle===c?'selected':''}>វគ្គ ${c}${rng}</option>`; }).join('')}</select>` : ''}`
          }
        </div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:0.75rem; margin-bottom:1rem;">
        <div class="erp-card" onclick="Stock2027Desktop.onKpiTap('boxes')" style="padding:1rem; cursor:pointer; user-select:none;"><div style="font-size:0.82rem; color:var(--text-muted); font-weight:600;">ចេញពីស្តុក</div><div class="kpi-value" style="font-size:1.75rem; font-weight:800; color:var(--text-primary); margin:4px 0;">${totBoxes} <span style="font-size:0.82rem; font-weight:600; color:var(--text-muted);">ប្រអប់</span></div><div style="font-size:0.8rem; color:var(--text-secondary);">${totOrders} កុម្ម៉ង់</div></div>
        <div class="erp-card" onclick="Stock2027Desktop.onKpiTap('cost')" style="padding:1rem; cursor:pointer; user-select:none;"><div style="font-size:0.82rem; color:#d97706; font-weight:600;">ថ្លៃដើមត្រូវបង់</div><div class="kpi-value" style="font-size:1.75rem; font-weight:800; color:#d97706; margin:4px 0;">$${totCost.toFixed(2)}</div><div style="font-size:0.8rem; color:var(--text-muted);">Master Data</div></div>
        <div class="erp-card" onclick="Stock2027Desktop.onKpiTap('paid')" style="padding:1rem; cursor:pointer; user-select:none; ${activeFilter === 'paid' ? 'outline:2px solid #10b981; outline-offset:-2px;' : ''}"><div style="font-size:0.82rem; color:#059669; font-weight:600;">បានទូទាត់</div><div class="kpi-value" style="font-size:1.75rem; font-weight:800; color:#059669; margin:4px 0;">$${totCompanyPaid.toFixed(2)}</div><div style="font-size:0.8rem; color:var(--text-muted);">Team 27</div></div>
        <div class="erp-card" onclick="Stock2027Desktop.onKpiTap('unpaid')" style="padding:1rem; cursor:pointer; user-select:none; ${activeFilter === 'unpaid' ? 'outline:2px solid #f43f5e; outline-offset:-2px;' : ''}">
          <div style="font-size:0.82rem; color:${isLeaderFullyPaid ? '#059669' : (totCost <= 0 ? 'var(--text-muted)' : '#e11d48')}; font-weight:600;">${isLeaderFullyPaid ? 'ទូទាត់រួចរាល់' : 'ថ្លៃដើមនៅខ្វះ'}</div>
          <div class="kpi-value" style="font-size:${isLeaderFullyPaid ? '1.35rem' : '1.75rem'}; font-weight:800; color:${isLeaderFullyPaid ? '#059669' : (totCost <= 0 ? 'var(--text-secondary)' : '#e11d48')}; margin:4px 0;">${isLeaderFullyPaid ? 'បង់គ្រប់ ✓' : `$${totLeaderRem.toFixed(2)}`}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">Leader</div>
        </div>
      </div>

      <div class="erp-card" style="padding:1rem; overflow-x:auto;">
        ${displayRows.length === 0
          ? `<div style="text-align:center; padding:2rem; font-size:0.9rem; color:var(--text-muted);">${s27.loading ? '<i data-lucide="loader-2" class="spin"></i>' : (activeFilter === 'paid' ? 'មិនទាន់មានសមាជិកបានទូទាត់ក្នុងវគ្គនេះទេ' : (activeFilter === 'unpaid' ? 'សមាជិកទាំងអស់បានទូទាត់គ្រប់ ១០០% ហើយ!' : `មិនមានទិន្នន័យសម្រាប់ ${periodLabel} ទេ`))}</div>`
          : `<table class="erp-table" style="width:100%; border-collapse:collapse; font-size:0.88rem;">
              <thead>
                <tr style="border-bottom:1px solid var(--border-strong); background:var(--bg-table-head); text-align:left; color:var(--text-secondary);">
                  <th style="padding:10px 8px;">NO</th>
                  <th style="padding:10px 8px;">សមាជិក (ប៉ះមើលតាមថ្ងៃ)</th>
                  <th style="padding:10px 8px; text-align:center;">កុម្ម៉ង់</th>
                  <th style="padding:10px 8px; text-align:center;">ប្រអប់</th>
                  <th style="padding:10px 8px; text-align:right;">ត្រូវបង់ ($)</th>
                  <th style="padding:10px 8px; text-align:right;">បានទូទាត់ ($)</th>
                  <th style="padding:10px 8px; text-align:right;">នៅសល់ ($)</th>
                  ${own.isMemberOnly ? '' : '<th style="padding:10px 8px; text-align:center;">វិក្កយបត្រ</th>'}
                </tr>
              </thead>
              <tbody>
                ${displayRows.map((r, i) => {
                  const exp = s27.expandedMembers.has(r.member);
                  const safe = r.member.replace(/'/g, "\\'");
                  return `
                    <tr style="border-bottom:1px solid var(--border-subtle); cursor:pointer; color:var(--text-primary);" onclick="Stock2027Desktop.toggleMember('${safe}')">
                      <td style="padding:9px 8px; color:var(--text-muted);">${i + 1}</td>
                      <td style="padding:9px 8px; font-weight:700;">${r.member} ${r.isSelf ? '<span style="color:#0284c7; font-size:0.75rem;">(ខ្ញុំ)</span>' : ''} ${r.emmi > 0 ? `<span style="color:#db2777; font-size:0.75rem;">Emmi:${r.emmi}</span>` : ''}</td>
                      <td style="padding:9px 8px; text-align:center;">${r.orders}</td>
                      <td style="padding:9px 8px; text-align:center; font-weight:700;">${r.qty}</td>
                      <td style="padding:9px 8px; text-align:right; color:#d97706; font-weight:700;">${(own.isMemberOnly && !r.isSelf) ? '•••' : `$${r.cost.toFixed(2)}`}</td>
                      <td style="padding:9px 8px; text-align:right; color:#059669; font-weight:700;">${(own.isMemberOnly && !r.isSelf) ? '•••' : `$${r.paid.toFixed(2)}`}</td>
                      <td style="padding:9px 8px; text-align:right; color:${(own.isMemberOnly && !r.isSelf) ? 'var(--text-muted)' : (r.remaining > 0 ? '#e11d48' : 'var(--text-muted)')}; font-weight:700;">${(own.isMemberOnly && !r.isSelf) ? '•••' : `$${r.remaining.toFixed(2)}`}</td>
                      ${own.isMemberOnly ? '' : `<td style="padding:9px 8px; text-align:center;" onclick="event.stopPropagation();"><button class="erp-btn" onclick="Stock2027Desktop.openInvoice('${safe}')"><i data-lucide="file-text"></i></button></td>`}
                    </tr>
                    ${exp ? `<tr data-no-sort="1"><td colspan="${own.isMemberOnly ? 7 : 8}" style="padding:8px 14px; background:var(--bg-surface-2); border-bottom:1px solid var(--border-subtle); color:var(--text-secondary);">
                      ${r.dailyList.map(d => `<div style="display:flex; justify-content:space-between; padding:4px 0; font-size:0.8rem; border-bottom:1px dashed var(--border-subtle);"><span><b style="color:var(--text-primary);">${d.label}</b> · ${d.orders} ដង · <b style="color:var(--text-primary);">${d.qty}</b> ប្រអប់</span><span>${[d.kn?`KN:${d.kn}`:'', d.pdo?`PDO:${d.pdo}`:'', d.yl?`YL:${d.yl}`:'', d.ylp?`YL+:${d.ylp}`:'', d.emmi?`Emmi:${d.emmi}`:'', d.sg?`SG:${d.sg}`:'', d.free?`Free:${d.free}`:''].filter(Boolean).join(' · ')}</span></div>`).join('')}
                    </td></tr>` : ''}
                  `;
                }).join('')}
              </tbody>
            </table>`
        }
      </div>
    `;
  };

  window.Stock2027Desktop = {
    setLeader: (v) => { s27.selectedLeader = v; renderCurrentView(); },
    setScope: (v) => { s27.scope = v; renderCurrentView(); },
    setMode: (v) => { s27.mode = v; renderCurrentView(); },
    setDate: (v) => { s27.dateIso = v; renderCurrentView(); },
    refreshData: () => { ensureDataLoaded(true); },
    setYear: (v) => { s27.year = Number(v); renderCurrentView(); },
    setMonth: (v) => { s27.month = Number(v); renderCurrentView(); },
    setCycle: (v) => { s27.cycle = Number(v); renderCurrentView(); },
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
    onKpiTap: (cardType) => {
      if (cardType === 'boxes' || cardType === 'cost') {
        s27.statusFilter = 'all';
        s27.showAllDaily = !s27.showAllDaily;
        s27.expandedMembers.clear();
        if (s27.showAllDaily) {
          (s27.summary.rows || []).forEach(r => s27.expandedMembers.add(r.member));
        }
      } else if (cardType === 'paid') {
        s27.statusFilter = (s27.statusFilter === 'paid') ? 'all' : 'paid';
      } else if (cardType === 'unpaid') {
        s27.statusFilter = (s27.statusFilter === 'unpaid') ? 'all' : 'unpaid';
      }
      if (typeof ERP !== 'undefined') ERP.renderCurrentView();
    },
    copyCaption: (stage) => {
      const raw = String((s27.summary && s27.summary.periodLabel) || '').trim();
      const m = raw.match(/^(.+?)\s*\((វគ្គ\s*\d+)\)$/);
      const periodText = m ? `${m[2]} (${m[1].trim()})` : raw;
      const text = (stage === 'remind')
        ? `សូមរំលឹកបង/ប្អូនដែលមិនទាន់ទូទាត់ ${periodText} ជួយរៀបចំទូទាត់តាមវិក្កយបត្រផងណា។ សូមអរគុណដល់សមាជិកដែលបានបង់រួច — BOSTAR GROUP 🙏`
        : `សូមបង/ប្អូនជួយពិនិត្យវិក្កយបត្រ ${periodText} ខាងលើ បើត្រឹមត្រូវហើយអាចរៀបចំទូទាត់បាន។ សូមអរគុណ — BOSTAR GROUP 🙏`;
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
    }
  };
})();
