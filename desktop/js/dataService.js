/**
 * Bostar Desktop ERP v2.1 — Unified Google Sheets Data Service
 * 100% Compatible with SD Dashboard's Data Engine, Tab GIDs, Currency Rules,
 * and shared localStorage keys (sd_*) for seamless future Mobile + Desktop unification.
 */

const MASTER_SDOEUNG_SHEET_ID = '1Qu70irzkvKyYN49eoquTModvm33WT5ZEyTTjUFoEbWU';
const TEAM_HIERARCHY_SHEET_ID = '1yTLq_EepGZfxv_lR8cmTeWWVULgP6ADUkB6uZX2eNA4';
const TEMPLATE_SHEET_ID = '1a7aqCSKWRGKuBiV8BoaNlJFT9Uarfx9ijoV5hLH-Beg';

const TAB_GIDS = {
  PERSONAL_SALES: '1802751802',
  DAILY_EXPENSES: '1413782774',
  BANK_BALANCE: '1381982614',
  TEAM_SALES: '608899183',
  TEAM_HIERARCHY: '1865868146',
  BOSTAR_TRACK: '1127553691',
  DAILY_REPORT: '1381931511',
  TEAM_NAME: '1003915514',
  MASTER_DATA: '0'
};

// Shared SD Dashboard localStorage keys (zero migration when unifying Mobile + Desktop)
const KEYS = {
  CUSTOM_SHEET: 'sd_custom_sheet_id',
  CACHE_MASTER: 'sd_offline_master_data',
  CACHE_CUSTOM: 'sd_offline_custom_data',
  CACHE_SUPABASE: 'sd_offline_supabase_data'
};

function extractSheetId(input) {
  if (!input) return '';
  const s = String(input).trim();
  const match = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : s;
}

function getActiveSheetId() {
  try {
    const isMasterAdminAuthed = (typeof localStorage !== 'undefined' && localStorage.getItem('sd_master_admin_authenticated') === 'true');
    const custom = (typeof localStorage !== 'undefined') ? localStorage.getItem(KEYS.CUSTOM_SHEET) : null;
    if (custom && custom.trim().length > 15 && custom.trim() !== TEMPLATE_SHEET_ID && custom.trim() !== TEAM_HIERARCHY_SHEET_ID && (custom.trim() !== MASTER_SDOEUNG_SHEET_ID || isMasterAdminAuthed)) {
      return custom.trim();
    }
    if (isMasterAdminAuthed) {
      return MASTER_SDOEUNG_SHEET_ID;
    }
  } catch (_) {}
  return '';
}

function cleanNumber(val) {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleaned = String(val).replace(/[$,฿៛\s]/g, '');
  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
}

function formatToDDMMYYYY(dateStr) {
  if (!dateStr) return '';
  const s = String(dateStr).trim();

  const gMatch = s.match(/Date\((\d+),(\d+),(\d+)/);
  if (gMatch) {
    const yr = gMatch[1];
    const mo = String(parseInt(gMatch[2], 10) + 1).padStart(2, '0');
    const dy = String(parseInt(gMatch[3], 10)).padStart(2, '0');
    return `${dy}/${mo}/${yr}`;
  }

  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[3].padStart(2, '0')}/${isoMatch[2].padStart(2, '0')}/${isoMatch[1]}`;
  }

  const slashMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (slashMatch) {
    const p1 = parseInt(slashMatch[1], 10);
    const p2 = parseInt(slashMatch[2], 10);
    const yr = slashMatch[3];
    let dy, mo;
    if (p2 > 12) {
      dy = String(p2).padStart(2, '0');
      mo = String(p1).padStart(2, '0');
    } else {
      dy = String(p1).padStart(2, '0');
      mo = String(p2).padStart(2, '0');
    }
    return `${dy}/${mo}/${yr}`;
  }
  return s;
}

function ddmmyyyyToIso(ddmmyyyy) {
  if (!ddmmyyyy) return '';
  const clean = String(ddmmyyyy).trim().replace(/-/g, '/');
  const parts = clean.split('/');
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    }
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  }
  return '';
}

function parseCSV(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const rows = [];
  for (const line of lines) {
    if (!line && rows.length > 0) continue;
    const row = [];
    let inQuotes = false;
    let cur = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === ',' && !inQuotes) {
        row.push(cur);
        cur = '';
      } else {
        cur += c;
      }
    }
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

async function fetchWithTimeout(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGVizJson(param, sheetNameFallback, sheetIdOverride = null, force = false) {
  const sheetId = sheetIdOverride || getActiveSheetId();
  const query = isNaN(param) ? `sheet=${encodeURIComponent(param)}` : `gid=${param}`;
  const cb = force ? `&_t=${Date.now()}&_r=${Math.random().toString(36).slice(2, 7)}` : `&_t=${Date.now()}`;
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&headers=0&${query}${cb}`;

  let res = null;
  let lastErr = null;
  try { res = await fetchWithTimeout(url); } catch (e) { lastErr = e; }

  if ((!res || !res.ok) && sheetNameFallback) {
    const fbUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&headers=0&sheet=${encodeURIComponent(sheetNameFallback)}${cb}`;
    try { res = await fetchWithTimeout(fbUrl); } catch (e) { lastErr = e; }
  }

  if (!res || !res.ok) {
    throw lastErr || new Error(`HTTP ${res ? res.status : 'Network'} (${param})`);
  }
  const text = await res.text();
  const match = text.match(/google\.visualization\.Query\.setResponse\((.*)\);/);
  if (!match || !match[1]) throw new Error(`Invalid GViz JSON (${param})`);
  return JSON.parse(match[1]);
}

async function fetchGVizCsv(param, sheetNameFallback, sheetIdOverride = null, force = false) {
  const sheetId = sheetIdOverride || getActiveSheetId();
  const query = isNaN(param) ? `sheet=${encodeURIComponent(param)}` : `gid=${param}`;
  const cb = force ? `&_t=${Date.now()}&_r=${Math.random().toString(36).slice(2, 7)}` : `&_t=${Date.now()}`;
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&headers=0&${query}${cb}`;

  let res = null;
  let lastErr = null;
  try { res = await fetchWithTimeout(url); } catch (e) { lastErr = e; }

  if ((!res || !res.ok) && sheetNameFallback) {
    const fbUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(sheetNameFallback)}${cb}`;
    try { res = await fetchWithTimeout(fbUrl); } catch (e) { lastErr = e; }
  }

  if (!res || !res.ok) {
    if (lastErr) throw lastErr;
    return [];
  }
  const text = await res.text();
  if (!text || text.trim().startsWith('<!DOCTYPE html>')) return [];
  return parseCSV(text);
}

// Cambodia KHR/USD vs Thailand THB Currency Sanity Check (Exact SD Dashboard Rule)
function normalizeSaleCurrency(location, deliveryMethod, rawPrice, rawTotalAmount, totalBoxQty) {
  const locLower = (location || '').toLowerCase();
  const delivLower = (deliveryMethod || '').toLowerCase();
  const hasThaiChars = /[\u0E00-\u0E7F]/.test(location || '');
  const isExplicitThailand = (
    locLower.includes('ថៃ') || locLower.includes('thai') ||
    locLower.includes('bangkok') || locLower.includes('chonburi') ||
    locLower.includes('rayong') || delivLower.includes('thai') || hasThaiChars
  ) && !locLower.includes('កំពង់') && !locLower.includes('ភ្នំពេញ') &&
       !locLower.includes('កណ្តាល') && !locLower.includes('សៀមរាប') &&
       !locLower.includes('បាត់ដំបង') && !locLower.includes('ពោធិ៍សាត់') &&
       !locLower.includes('បន្ទាយមានជ័យ') && !locLower.includes('ព្រៃវែង');

  let thaiBaht = 0;
  let riel = 0;
  let currencyType = 'USD';
  let totalAmount = rawTotalAmount;

  if (isExplicitThailand) {
    if (rawPrice >= 500 && rawPrice <= 100000) {
      thaiBaht = rawPrice;
      currencyType = 'THB';
    }
  } else {
    if (rawPrice >= 100000) {
      riel = rawPrice;
      currencyType = 'KHR';
      totalAmount = rawPrice / 4000;
    } else if (rawPrice === 36000 || rawPrice === 18000) {
      riel = rawPrice === 36000 ? 360000 : 180000;
      currencyType = 'KHR';
      totalAmount = rawPrice === 36000 ? 90 : 45;
    } else if (rawPrice >= 10000 && rawPrice < 100000) {
      riel = rawPrice * 10;
      currencyType = 'KHR';
      totalAmount = riel / 4000;
    } else {
      currencyType = 'USD';
      if (totalAmount > 500) {
        totalAmount = totalBoxQty > 0 ? totalBoxQty * 45 : (rawPrice >= 40 ? rawPrice : 90);
      } else if (totalAmount === 0 && rawPrice >= 40) {
        totalAmount = rawPrice;
      }
    }
  }
  return { thaiBaht, riel, currencyType, totalAmount };
}

function getEmptyData() {
  return {
    personalSales: [],
    bostarTrackSales: [],
    expenses: [],
    dailyReportEntries: [],
    checkInEntries: [],
    monthlyTargets: {},
    pendingCodReceivables: [],
    bank: {
      pureUsdTotal: 0,
      pureKhrTotal: 0,
      accounts: [],
      netCashPosition: {
        totalActualCash: 0,
        pendingCodReceivables: 0,
        totalLiquidAssets: 0,
        totalAccountsPayable: 0,
        netCashPositionFinal: 0,
        healthStatus: '✅ សុវត្ថិភាពខ្ពស់',
        coverageRatio: '—'
      },
      payables: []
    },
    teamLeaders: [],
    teamLeadersByMonth: {},
    teamMembers: [],
    teamHierarchy: { members: [], leaders: [], managers: [], directors: [] },
    targetsByMonth: {},
    boostByMonth: {},
    recentBoostEntries: [],
    meta: { totalSalesCount: 0, totalExpensesCount: 0, totalTeamMembersCount: 0 }
  };
}

function loadCachedData() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('sd_supabase_member_code')) {
      const sbRaw = localStorage.getItem(KEYS.CACHE_SUPABASE);
      if (sbRaw) {
        const parsed = JSON.parse(sbRaw);
        if (parsed && Array.isArray(parsed.personalSales)) return parsed;
      }
    }
    const activeId = getActiveSheetId();
    if (!activeId) return null;
    const key = activeId === MASTER_SDOEUNG_SHEET_ID ? KEYS.CACHE_MASTER : KEYS.CACHE_CUSTOM;
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.personalSales)) return parsed;
    }
  } catch (_) {}
  return null;
}

window.DataService = {
  MASTER_SHEET_ID: MASTER_SDOEUNG_SHEET_ID,
  TEAM_HIERARCHY_SHEET_ID,
  TEMPLATE_SHEET_ID,
  data: loadCachedData() || getEmptyData(),
  isLoading: false,
  error: null,
  lastFetched: null,
  listeners: [],
  masterDataSalesCache: null,
  teamNameCodesCache: null,

  subscribe(fn) {
    if (typeof fn === 'function') this.listeners.push(fn);
  },

  notify() {
    this.listeners.forEach(fn => {
      try { fn(this); } catch (e) { console.error(e); }
    });
  },

  getActiveSheetId() {
    return getActiveSheetId();
  },

  getCustomSheetId() {
    try { return (localStorage.getItem(KEYS.CUSTOM_SHEET) || '').trim(); } catch (_) { return ''; }
  },

  isMasterSheet() {
    return getActiveSheetId() === MASTER_SDOEUNG_SHEET_ID;
  },

  async testSheetConnection(input) {
    const id = extractSheetId(input);
    if (!id || id.length < 15) throw new Error('សូមបញ្ចូលតំណ ឬលេខសម្គាល់ទិន្នន័យឱ្យបានត្រឹមត្រូវ');
    const gviz = await fetchGVizJson('Personal Sales', 'Personal Sales', id, true);
    const rows = (gviz && gviz.table && gviz.table.rows) ? Math.max(0, gviz.table.rows.length - 1) : 0;
    return { ok: true, sheetId: id, rowCount: rows };
  },

  async setCustomSheetId(input) {
    const id = extractSheetId(input);
    if (!id || id.length < 15) throw new Error('លេខសម្គាល់ទិន្នន័យមិនត្រឹមត្រូវ');
    if (id === TEMPLATE_SHEET_ID) {
      throw new Error('នេះជាឯកសារគំរូដើម! សូមចុច Make a Copy ទុកក្នុង Google Drive ផ្ទាល់ខ្លួនជាមុនសិន។');
    }
    if (id === TEAM_HIERARCHY_SHEET_ID) {
      throw new Error('នេះជាទិន្នន័យក្រុមហ៊ុន! សូមបញ្ចូលតំណទិន្នន័យផ្ទាល់ខ្លួនរបស់អ្នក។');
    }
    localStorage.setItem(KEYS.CUSTOM_SHEET, id);
    localStorage.removeItem(KEYS.CACHE_CUSTOM);
    return await this.fetchData(false, true);
  },

  async resetToMasterSheet() {
    localStorage.removeItem(KEYS.CUSTOM_SHEET);
    return await this.fetchData(false, true);
  },

  async fetchData(silent = false, forceRefresh = false) {
    const hasSupabase = Boolean(typeof window !== 'undefined' && window.SDSupabaseData && window.SDSupabaseData.isApprovedUser());
    const activeId = getActiveSheetId();
    if (!activeId && !hasSupabase) {
      const hasCachedSbSession = Boolean(typeof localStorage !== 'undefined' && localStorage.getItem('sd_supabase_member_code'));
      this.isLoading = false;
      if (!hasCachedSbSession || !this.data) {
        this.data = getEmptyData();
      }
      this.error = null;
      this.notify();
      return this.data;
    }

    if (forceRefresh) {
      this.masterDataSalesCache = null;
      this.teamNameCodesCache = null;
    }

    if (!silent) {
      this.isLoading = true;
      this.error = null;
      this.notify();
    }

    try {
      const isMaster = activeId === MASTER_SDOEUNG_SHEET_ID;
      let personalErr = null;

      // Parallel fetch: Supabase + Company Official Sheet tabs (+ optional Personal Sheet if linked)
      const sbPromise = hasSupabase
        ? Promise.all([
            window.SDSupabaseData.fetchExpenses(),
            window.SDSupabaseData.fetchOrders({ saleType: 'personal' }),
            window.SDSupabaseData.fetchBankAccounts ? window.SDSupabaseData.fetchBankAccounts() : Promise.resolve([]),
            window.SDSupabaseData.fetchMonthlyTargets ? window.SDSupabaseData.fetchMonthlyTargets() : Promise.resolve([]),
            window.SDSupabaseData.fetchDailyReports ? window.SDSupabaseData.fetchDailyReports({ limit: 300 }) : Promise.resolve([]),
            window.SDSupabaseData.fetchBoostSpends ? window.SDSupabaseData.fetchBoostSpends() : Promise.resolve([])
          ]).catch(sbErr => {
            console.warn('[Desktop DataService] Supabase parallel fetch warning:', sbErr);
            return null;
          })
        : Promise.resolve(null);

      let [
        sbBundle,
        psGviz,
        expRows,
        bankRows,
        teamSalesRows,
        hierarchyRows,
        bostarTrackRows,
        monthlyTargetsRows,
        reportRows,
        attendanceRows
      ] = await Promise.all([
        sbPromise,
        (!activeId || hasSupabase) ? Promise.resolve(null) : fetchGVizJson(isMaster ? TAB_GIDS.PERSONAL_SALES : 'Personal Sales', 'Personal Sales', activeId, forceRefresh).catch(e => { personalErr = e; return null; }),
        (!activeId || hasSupabase) ? Promise.resolve([]) : fetchGVizCsv(isMaster ? TAB_GIDS.DAILY_EXPENSES : 'Daily Expenses', 'Daily Expenses', activeId, forceRefresh).catch(e => { if (!personalErr) personalErr = e; return []; }),
        (!activeId) ? Promise.resolve([]) : fetchGVizCsv(TAB_GIDS.BANK_BALANCE, 'Bank & Cash Balance', activeId, forceRefresh).catch(() => []),
        (!activeId) ? Promise.resolve([]) : fetchGVizCsv(TAB_GIDS.TEAM_SALES, 'Team Sales', activeId, forceRefresh).catch(() => []),
        fetchGVizCsv(TAB_GIDS.TEAM_HIERARCHY, 'Team Hierarchy', TEAM_HIERARCHY_SHEET_ID, forceRefresh).catch(() => []),
        fetchGVizCsv(TAB_GIDS.BOSTAR_TRACK, 'BostarTrack', TEAM_HIERARCHY_SHEET_ID, forceRefresh).catch(() => []),
        fetchGVizCsv('Monthly Targets', 'Monthly Targets', TEAM_HIERARCHY_SHEET_ID, forceRefresh).catch(() => []),
        fetchGVizCsv(TAB_GIDS.DAILY_REPORT, 'Report', TEAM_HIERARCHY_SHEET_ID, forceRefresh).catch(() => []),
        fetchGVizCsv('Check in', 'Check in', TEAM_HIERARCHY_SHEET_ID, forceRefresh).catch(() => [])
      ]);

      if (hasSupabase && activeId && Array.isArray(sbBundle)) {
        const needPsFallback = !Array.isArray(sbBundle[1]) || sbBundle[1].length === 0;
        const needExpFallback = !Array.isArray(sbBundle[0]) || sbBundle[0].length === 0;
        if (needPsFallback || needExpFallback) {
          const [fbPs, fbExp] = await Promise.all([
            needPsFallback ? fetchGVizJson(isMaster ? TAB_GIDS.PERSONAL_SALES : 'Personal Sales', 'Personal Sales', activeId, forceRefresh).catch(() => null) : Promise.resolve(psGviz),
            needExpFallback ? fetchGVizCsv(isMaster ? TAB_GIDS.DAILY_EXPENSES : 'Daily Expenses', 'Daily Expenses', activeId, forceRefresh).catch(() => []) : Promise.resolve(expRows)
          ]);
          psGviz = fbPs;
          expRows = fbExp;
        }
      }

      const isFileProtocol = (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:');
      if (!hasSupabase && !psGviz && expRows.length === 0 && reportRows.length === 0) {
        throw new Error(
          isFileProtocol
            ? 'Browser បិទទិន្នន័យលើ file:// — សូមបើកតាម http://localhost:8090'
            : ((personalErr && personalErr.message) || 'បរាជ័យក្នុងការ Sync ទិន្នន័យ')
        );
      }

      // 1. Personal Sales
      const personalSales = [];
      const psRows = (psGviz && psGviz.table && Array.isArray(psGviz.table.rows)) ? psGviz.table.rows : [];
      const colsCount = (psGviz && psGviz.table && Array.isArray(psGviz.table.cols)) ? psGviz.table.cols.length : 0;
      const hdrCells = (psRows[0] && Array.isArray(psRows[0].c)) ? psRows[0].c : [];
      const col11Hdr = String((hdrCells[11] && hdrCells[11].v) || '').toLowerCase();
      const col12Hdr = String((hdrCells[12] && hdrCells[12].v) || '').toLowerCase();
      const isNewLayout = colsCount >= 25 || col11Hdr.includes('s.g') || col11Hdr.includes('sg') || col12Hdr.includes('emmi') || col11Hdr.includes('emmi');

      for (let i = 1; i < psRows.length; i++) {
        const cells = psRows[i].c;
        if (!cells) continue;
        const getCell = (idx) => (idx < cells.length && cells[idx] && cells[idx].v !== null && cells[idx].v !== undefined) ? cells[idx].v : '';

        const dateRaw = String(getCell(0) || '').trim();
        if (!dateRaw || dateRaw.toLowerCase() === 'order date') continue;
        const date = formatToDDMMYYYY(dateRaw);
        const isoDate = ddmmyyyyToIso(date);
        if (!date || !isoDate) continue;

        const customer = String(getCell(2) || 'អតិថិជនទូទៅ').trim();
        const seller = String(getCell(3) || 'ស្តី ស្តើង').trim();
        const orderId = String(getCell(4) || `#${i}`).trim();
        const location = String(getCell(5) || '').trim();
        const phone = String(getCell(6) || '').trim();

        let qtyYL = 0, qtyYLP = 0, qtyKN = 0, qtyPDO = 0, qtyEmmi = 0, qtySG = 0, freeQty = 0;
        let rawPrice = 0, rawTotalAmount = 0, shipFee = 0, deliveryMethod = '', codStatus = '', profit = 0, note = '', stock = 0, paymentDate = '';

        if (isNewLayout) {
          qtyYL = cleanNumber(getCell(7));
          qtyYLP = cleanNumber(getCell(8));
          qtyKN = cleanNumber(getCell(9));
          qtyPDO = cleanNumber(getCell(10));
          qtyEmmi = cleanNumber(getCell(11));
          qtySG = cleanNumber(getCell(12));
          freeQty = cleanNumber(getCell(13));
          rawPrice = cleanNumber(getCell(14));
          rawTotalAmount = cleanNumber(getCell(15));
          shipFee = cleanNumber(getCell(16));
          deliveryMethod = String(getCell(17) || 'មិនបញ្ជាក់').trim();
          codStatus = String(getCell(18) || 'មិនទាន់ទូទាត់').trim();
          stock = cleanNumber(getCell(19));
          paymentDate = formatToDDMMYYYY(getCell(20));
          profit = cleanNumber(getCell(21));
          note = String(getCell(22) || '').trim();
        } else {
          qtyYL = cleanNumber(getCell(7));
          qtyYLP = cleanNumber(getCell(8));
          qtyKN = cleanNumber(getCell(9));
          qtyPDO = cleanNumber(getCell(10));
          freeQty = cleanNumber(getCell(11));
          rawPrice = cleanNumber(getCell(12));
          rawTotalAmount = cleanNumber(getCell(13));
          shipFee = cleanNumber(getCell(14));
          deliveryMethod = String(getCell(15) || 'មិនបញ្ជាក់').trim();
          codStatus = String(getCell(16) || 'មិនទាន់ទូទាត់').trim();
          stock = cleanNumber(getCell(17));
          paymentDate = formatToDDMMYYYY(getCell(18));
          profit = cleanNumber(getCell(19));
          note = String(getCell(20) || '').trim();
          if (note.includes('[SG Pro]')) { qtySG = freeQty; freeQty = 0; }
        }

        if (note.includes('Apps Assistant')) continue;

        const rewardQty = cleanNumber(getCell(isNewLayout ? 23 : 21));
        const isReward = rewardQty > 0 || note.includes('លក់រង្វាន់');
        const isReturn = note.includes('លក់អីវ៉ាន់ត្រឡប់');
        let totalBoxQty = qtyYL + qtyYLP + qtyKN + qtyPDO + qtyEmmi + qtySG + freeQty;
        if (rewardQty > 0) totalBoxQty = rewardQty;

        const prodParts = [];
        if (qtySG > 0) prodParts.push(qtySG > 1 ? `SG Pro (${qtySG})` : 'SG Pro');
        if (qtyEmmi > 0) prodParts.push(qtyEmmi > 1 ? `Emmi (${qtyEmmi})` : 'Emmi');
        if (qtyKN > 0) prodParts.push(qtyKN > 1 ? `KN (${qtyKN})` : 'KN');
        if (qtyPDO > 0) prodParts.push(qtyPDO > 1 ? `PDO (${qtyPDO})` : 'PDO');
        if (qtyYL > 0) prodParts.push(qtyYL > 1 ? `YL (${qtyYL})` : 'YL');
        if (qtyYLP > 0) prodParts.push(qtyYLP > 1 ? `YLP (${qtyYLP})` : 'YLP');
        if (freeQty > 0) prodParts.push(`Free (${freeQty})`);

        const cur = normalizeSaleCurrency(location, deliveryMethod, rawPrice, rawTotalAmount, totalBoxQty);

        personalSales.push({
          rowIndex: i, date, isoDate, orderId, customer, seller, location, phone,
          qtyYL, qtyYLP, qtyKN, qtyPDO, qtyEmmi, qtySG, freeQty, totalBoxQty,
          product: prodParts.join(', ') || 'ទំនិញ',
          price: rawPrice, thaiBaht: cur.thaiBaht, riel: cur.riel, currencyType: cur.currencyType,
          totalAmount: cur.totalAmount, shipFee, deliveryMethod, codStatus, stock, paymentDate, profit, note,
          isReward, isReturn
        });
      }

      // 2. Daily Expenses
      const expenses = [];
      for (let i = 1; i < expRows.length; i++) {
        const r = expRows[i];
        if (!r || r.length < 4) continue;
        const dateRaw = String(r[0] || '').trim();
        if (!dateRaw || dateRaw.toLowerCase() === 'date') continue;
        const date = formatToDDMMYYYY(dateRaw);
        const isoDate = ddmmyyyyToIso(date);
        if (!date || !isoDate) continue;
        const timeMatch = dateRaw.match(/(\d{1,2}:\d{2}(?:\s*[AP]M)?)/i);
        expenses.push({
          rowIndex: i, date, isoDate,
          time: timeMatch ? timeMatch[1] : '',
          description: String(r[1] || '').trim(),
          category: String(r[2] || 'ផ្សេងៗ').trim(),
          amount: cleanNumber(r[3]),
          note: String(r[4] || '').trim()
        });
      }

      // 3. Bank & Cash Balance, Pending COD, Payables
      const accounts = [], payables = [], pendingCodReceivables = [];
      let pureUsdTotal = 0, pureKhrTotal = 0;
      const netCashPosition = {
        totalActualCash: 0, pendingCodReceivables: 0, totalLiquidAssets: 0,
        totalAccountsPayable: 0, netCashPositionFinal: 0,
        healthStatus: '✅ សុវត្ថិភាពខ្ពស់', coverageRatio: '—'
      };
      let inCodSection = false;
      const defaultBankNames = [
        'ABA Main (USD)', 'ABA (KHR)', 'ABA Boosting', 'ABA Stock',
        'ABA Saving កូនរៀន', 'ABA Reserve / Safety', 'ACLEDA (USD)',
        'ACLEDA (KHR)', 'កាបូបក្រៅ (USD)', 'កាបូបក្រៅ (KHR)'
      ];
      for (let i = 0; i < bankRows.length; i++) {
        const r = bankRows[i];
        if (!r || r.length < 2) continue;
        const rowStr = r.join(' ');
        if (rowStr.includes('Accounts Receivable') || rowStr.includes('Pending COD') || rowStr.includes('ក្រុមហ៊ុនដឹកជញ្ជូន')) {
          inCodSection = true;
        }
        const noInt = parseInt(String(r[0] || '').trim(), 10);
        if (r.length > 4) {
          const label = String(r[4] || '').trim();
          const val8 = cleanNumber(r[8]);
          const raw8 = String(r[8] || '').trim();
          if (label) {
            if (label.includes('សរុបសាច់ប្រាក់ជាក់ស្តែង') || label.includes('Total Cash')) netCashPosition.totalActualCash = val8;
            else if (label.includes('លុយ COD') || label.includes('Receivables')) netCashPosition.pendingCodReceivables = val8;
            else if (label.includes('ទ្រព្យសកម្មរាវ') || label.includes('Total Liquid Assets')) netCashPosition.totalLiquidAssets = val8;
            else if (label.includes('សរុបបំណុលត្រូវទូទាត់') || label.includes('Accounts Payable')) netCashPosition.totalAccountsPayable = val8;
            else if (label.includes('សាច់ប្រាក់សុទ្ធពិតប្រាកដ') || label.includes('Net Cash Position')) netCashPosition.netCashPositionFinal = val8;
            else if (label.includes('សន្ទស្សន៍សុខភាព') || label.includes('Cash Health')) netCashPosition.healthStatus = raw8 || '✅ សុវត្ថិភាពខ្ពស់';
            else if (label.includes('សមាមាត្រទូទាត់') || label.includes('Coverage Ratio')) netCashPosition.coverageRatio = raw8 || '—';
          } else if (!inCodSection && r.length > 8 && !isNaN(noInt) && noInt >= 1 && noInt <= 7) {
            if (noInt === 1) netCashPosition.totalActualCash = val8;
            else if (noInt === 2) netCashPosition.pendingCodReceivables = val8;
            else if (noInt === 3) netCashPosition.totalLiquidAssets = val8;
            else if (noInt === 4) netCashPosition.totalAccountsPayable = val8;
            else if (noInt === 5) netCashPosition.netCashPositionFinal = val8;
            else if (noInt === 6 && raw8) netCashPosition.healthStatus = raw8;
            else if (noInt === 7 && raw8) netCashPosition.coverageRatio = raw8;
          }
        }
        if (!inCodSection) {
          const rawName = String(r[1] || '').trim();
          if (!isNaN(noInt) && noInt >= 1 && noInt <= 10 && !rawName.startsWith('សរុប')) {
            const name = rawName || defaultBankNames[noInt - 1] || `គណនី #${noInt}`;
            const usd = cleanNumber(r[2]);
            const khr = cleanNumber(r[3]);
            accounts.push({ no: noInt, name, usd, khr });
            if (!name.includes('(KHR)')) pureUsdTotal += usd;
            else pureKhrTotal += khr;
          }
        } else {
          if (!isNaN(noInt) && noInt >= 1) {
            const amt = cleanNumber(r[5]);
            const customer = String(r[3] || '').trim();
            const status = String(r[6] || '').trim();
            if (amt > 0 || customer || status) {
              pendingCodReceivables.push({
                no: noInt, date: formatToDDMMYYYY(r[1]),
                carrier: String(r[2] || 'Thai COD').trim(),
                customer: customer || 'អតិថិជន COD',
                qtyBoxes: String(r[4] || '—').trim(),
                amount: amt, status: status || 'រង់ចាំទូទាត់'
              });
            }
          }
          if (r.length > 8) {
            const pNo = parseInt(String(r[7] || '').trim(), 10);
            const title = String(r[8] || '').trim();
            const amount = cleanNumber(r[10]);
            if (!isNaN(pNo) && title && amount > 0) {
              payables.push({ pNo, title, noteTag: String(r[9] || '').trim(), amount });
            }
          }
        }
      }
      if (!netCashPosition.totalAccountsPayable && payables.length > 0) {
        netCashPosition.totalAccountsPayable = payables.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      }

      // 4. Team Sales & Boost by Month
      const monthIndices = [
        { month: 1, targetRow: 3, startDayRow: 4, endDayRow: 34 },
        { month: 2, targetRow: 35, startDayRow: 36, endDayRow: 63 },
        { month: 3, targetRow: 64, startDayRow: 65, endDayRow: 95 },
        { month: 4, targetRow: 96, startDayRow: 97, endDayRow: 126 },
        { month: 5, targetRow: 127, startDayRow: 128, endDayRow: 158 },
        { month: 6, targetRow: 159, startDayRow: 160, endDayRow: 189 },
        { month: 7, targetRow: 190, startDayRow: 191, endDayRow: 221 },
        { month: 8, targetRow: 222, startDayRow: 223, endDayRow: 253 },
        { month: 9, targetRow: 254, startDayRow: 255, endDayRow: 284 },
        { month: 10, targetRow: 285, startDayRow: 286, endDayRow: 316 },
        { month: 11, targetRow: 317, startDayRow: 318, endDayRow: 347 },
        { month: 12, targetRow: 348, startDayRow: 349, endDayRow: 379 }
      ];
      const teamLeadersByMonth = {}, boostByMonth = {}, targetsByMonth = {};
      if (Array.isArray(teamSalesRows) && teamSalesRows.length > 300) {
        for (const m of monthIndices) {
          const tRow = teamSalesRows[m.targetRow] || [];
          let sdeyBoost = 0;
          for (let ri = m.startDayRow; ri <= m.endDayRow && ri < teamSalesRows.length; ri++) {
            sdeyBoost += cleanNumber((teamSalesRows[ri] || [])[1]);
          }
          boostByMonth[m.month] = sdeyBoost;
          targetsByMonth[m.month] = {
            sdey: cleanNumber(tRow[3]) || 150,
            sothey: cleanNumber(tRow[11]) || 100,
            rasung: cleanNumber(tRow[19]) || 50
          };
          const makeLeader = (name, tIdx, bIdx, oIdx, boostVal = 0) => {
            const targetGoal = cleanNumber(tRow[tIdx]) || 100;
            const totalBoxes = cleanNumber(tRow[bIdx]) || 0;
            return {
              name, boost: boostVal, orders: cleanNumber(tRow[oIdx]) || 0,
              totalBoxes, targetGoal,
              targetPercent: targetGoal > 0 ? Math.min(100, (totalBoxes / targetGoal) * 100).toFixed(1) : '0.0'
            };
          };
          teamLeadersByMonth[m.month] = [
            makeLeader('ស្តី ស្តើង', 3, 7, 8, sdeyBoost),
            makeLeader('ឆេង សុធី', 11, 15, 16, 0),
            makeLeader('ឆេង រ៉ាស៊ុង', 19, 23, 24, 0)
          ];
        }
      }
      if (!netCashPosition.totalAccountsPayable && payables.length > 0) {
        netCashPosition.totalAccountsPayable = payables.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      }
      const curMo = (new Date()).getMonth() + 1;
      const teamLeaders = teamLeadersByMonth[curMo] || teamLeadersByMonth[11] || [];

      // 5. Team Hierarchy + Monthly Targets + BostarTrack
      const teamMembers = [], teamLeadersList = [], teamManagersList = [], teamDirectorsList = [];
      for (let i = 1; i < hierarchyRows.length; i++) {
        const r = hierarchyRows[i];
        if (!r) continue;
        const km = String(r[1] || '').trim();
        if (km && !km.includes('ឈ្មោះ')) teamMembers.push({ no: parseInt(r[0], 10) || (teamMembers.length + 1), km, en: String(r[2] || km).trim(), leader: String(r[3] || '').trim(), orders: cleanNumber(r[4]), boxes: cleanNumber(r[5]) });
        if (r.length > 8 && String(r[8] || '').trim() && !String(r[8]).includes('ឈ្មោះ')) teamLeadersList.push({ km: String(r[8]).trim(), en: String(r[9] || r[8]).trim(), role: String(r[10] || 'Leader').trim(), manager: String(r[11] || '').trim(), members: cleanNumber(r[12]), orders: cleanNumber(r[13]), boxes: cleanNumber(r[14]) });
        if (r.length > 17 && String(r[17] || '').trim() && !String(r[17]).includes('ឈ្មោះ')) teamManagersList.push({ km: String(r[17]).trim(), en: String(r[18] || r[17]).trim(), role: String(r[19] || 'Manager').trim(), dept: String(r[20] || '').trim(), leaders: cleanNumber(r[21]), members: cleanNumber(r[22]), orders: cleanNumber(r[23]), boxes: cleanNumber(r[24]) });
        if (r.length > 27 && String(r[27] || '').trim() && !String(r[27]).includes('ឈ្មោះ')) teamDirectorsList.push({ km: String(r[27]).trim(), en: String(r[28] || r[27]).trim(), role: String(r[29] || 'Director').trim(), orders: cleanNumber(r[30]), boxes: cleanNumber(r[31]) });
      }

      const monthlyTargets = {};
      for (let i = 3; i < monthlyTargetsRows.length; i++) {
        const r = monthlyTargetsRows[i];
        if (!r || r.length < 7) continue;
        const km = String(r[2] || '').trim();
        const target = cleanNumber(r[6]);
        if (km && target > 0) monthlyTargets[km] = target;
      }

      const bostarTrackSales = [];
      for (let i = 1; i < bostarTrackRows.length; i++) {
        const r = bostarTrackRows[i];
        if (!r || r.length < 3) continue;
        const dateRaw = String(r[0] || '').trim();
        if (!dateRaw || dateRaw.toLowerCase() === 'order date') continue;
        const date = formatToDDMMYYYY(dateRaw);
        const isoDate = ddmmyyyyToIso(date);
        if (!isoDate) continue;
        const qtyYL = cleanNumber(r[3]), qtyYLP = cleanNumber(r[4]), qtyKN = cleanNumber(r[5]), qtyPDO = cleanNumber(r[6]);
        const totalBoxQty = r.length >= 13 ? (cleanNumber(r[10]) || (qtyYL + qtyYLP + qtyKN + qtyPDO)) : (cleanNumber(r[8]) || (qtyYL + qtyYLP + qtyKN + qtyPDO));
        bostarTrackSales.push({ rowIndex: i, date, isoDate, seller: String(r[1] || '').trim(), orderId: String(r[2] || `#${i}`).trim(), totalBoxQty });
      }

      // 6. Official Pages Daily Report Tab ("Report")
      const dailyReportEntries = [];
      for (let i = 1; i < reportRows.length; i++) {
        const r = reportRows[i];
        if (!r || r.length < 5) continue;
        const dateRaw = String(r[0] || '').trim();
        if (!dateRaw || dateRaw.toLowerCase().includes('date') || dateRaw.includes('កាលបរិច្ឆេទ')) continue;
        const ddmmyyyy = formatToDDMMYYYY(dateRaw);
        const isoDate = ddmmyyyyToIso(ddmmyyyy);
        if (!ddmmyyyy || !isoDate) continue;
        const page = String(r[2] || '').trim();
        const reporter = String(r[4] || '').trim();
        if (!page && !reporter) continue;
        dailyReportEntries.push({
          rowIndex: i, ddmmyyyy, isoDate, time: String(r[1] || '9:00 PM').trim(),
          page, team: String(r[3] || 'BostarGroup').trim(), reporter, status: String(r[5] || 'បញ្ចប់').trim(),
          chatTotal: cleanNumber(r[6]), chatMistake: cleanNumber(r[7]), chatTarget: cleanNumber(r[8]),
          callDirect: cleanNumber(r[9]), followLeads: cleanNumber(r[10]),
          totalOrders: cleanNumber(r[11]), totalBoxes: cleanNumber(r[12]),
          buyNewP: cleanNumber(r[13]), buyNewB: cleanNumber(r[14]),
          buyOldP: cleanNumber(r[15]), buyOldB: cleanNumber(r[16]),
          buyFollowP: cleanNumber(r[17]), buyFollowB: cleanNumber(r[18]),
          challenges: String(r[19] || '').trim()
        });
      }

      // 7. Attendance Entries (Tab "Check in" in Team Hierarchy Sheet)
      const checkInEntries = [];
      for (let i = 1; i < attendanceRows.length; i++) {
        const r = attendanceRows[i];
        if (!r || r.length < 3) continue;
        const dateRaw = String(r[0] || '').trim();
        if (!dateRaw || dateRaw.toLowerCase().includes('date') || dateRaw.includes('កាលបរិច្ឆេទ')) continue;
        const date = formatToDDMMYYYY(dateRaw);
        const isoDate = ddmmyyyyToIso(date);
        if (!isoDate) continue;
        const staffId = String(r[1] || `BS-${String(i).padStart(3, '0')}`).trim();
        const name = String(r[2] || '').trim();
        if (!name || staffId === '#ERROR!') continue;
        checkInEntries.push({
          rowIndex: i, date, isoDate,
          staffId,
          name,
          role: String(r[3] || '').trim(),
          checkIn: String(r[4] || '—').trim() || '—',
          checkOut: String(r[5] || '—').trim() || '—',
          duration: String(r[6] || '').trim(),
          status: String(r[7] || 'Present').trim() || 'Present',
          note: String(r[10] || r[9] || '').trim()
        });
      }

      let finalSales = (hasSupabase && Array.isArray(sbBundle)) ? [] : (personalSales.length > 0 ? personalSales : (this.data.personalSales || []));
      let finalExpenses = (hasSupabase && Array.isArray(sbBundle)) ? [] : (expenses.length > 0 ? expenses : (this.data.expenses || []));
      const boostByYearMonth = {};
      if (Array.isArray(sbBundle)) {
        try {
          const [sbExpenses, sbPersonal, sbBanks, sbTargets, sbReports, sbBoosts] = sbBundle;
          const sheetBackupBoost = { ...boostByMonth };
          if (hasSupabase) {
            const curY = String(new Date().getFullYear());
            Object.keys(sheetBackupBoost).forEach(mKey => {
              const mNum = parseInt(mKey, 10);
              const val = Math.max(0, Number(sheetBackupBoost[mKey] || 0));
              if (mNum >= 1 && mNum <= 12 && val > 0) {
                const ym = `${curY}-${String(mNum).padStart(2, '0')}`;
                boostByYearMonth[ym] = val;
              }
            });
          }
          if (Array.isArray(sbBoosts)) {
            const curY = String(new Date().getFullYear());
            sbBoosts.forEach(b => {
              if (!b || !b.year_month) return;
              const ym = String(b.year_month).trim();
              const amt = Math.max(0, Number(b.amount_usd || 0));
              boostByYearMonth[ym] = amt;
              if (ym.startsWith(curY + '-')) {
                const mNum = parseInt(ym.split('-')[1], 10);
                if (mNum >= 1 && mNum <= 12) boostByMonth[mNum] = amt;
              }
            });
          }
          if (Array.isArray(sbExpenses)) finalExpenses = (sbExpenses.length > 0 || !activeId) ? sbExpenses : expenses;
          if (Array.isArray(sbPersonal)) finalSales = (sbPersonal.length > 0 || !activeId) ? sbPersonal : personalSales;
          if (Array.isArray(sbTargets) && sbTargets.length > 0) {
            const now = new Date();
            const curY = now.getFullYear();
            const curM = now.getMonth() + 1;
            monthlyTargets._byMonth = monthlyTargets._byMonth || {};
            sbTargets.forEach((t) => {
              if (!t || !t.full_name) return;
              const boxes = Number(t.target_boxes || 0);
              if (boxes <= 0) return;
              const ym = `${t.target_year}-${String(t.target_month).padStart(2, '0')}`;
              const cleanKm = String(t.full_name).replace('លោក ', '').replace('អ្នកគ្រូ ', '').trim();
              monthlyTargets._byMonth[`${cleanKm}|${ym}`] = boxes;
              if (Number(t.target_year) === curY && Number(t.target_month) === curM) {
                monthlyTargets[t.full_name] = boxes;
                monthlyTargets[cleanKm] = boxes;
              }
            });
          }
          if (Array.isArray(sbReports) && sbReports.length > 0 && window.SDSupabaseData.mapDailyReportsToAppEntries) {
            const mappedReports = window.SDSupabaseData.mapDailyReportsToAppEntries(sbReports);
            const repKey = (e) => `${e.isoDate}|${String(e.page || '').trim().toLowerCase()}|${String(e.reporter || '').replace('លោក ', '').replace('អ្នកគ្រូ ', '').trim().toLowerCase()}`;
            const repMap = new Map();
            dailyReportEntries.forEach((e) => repMap.set(repKey(e), e));
            mappedReports.forEach((e) => repMap.set(repKey(e), e));
            dailyReportEntries.length = 0;
            repMap.forEach((v) => dailyReportEntries.push(v));
          }
          if (Array.isArray(sbBanks)) {
            if (accounts.length === 0) {
              defaultBankNames.forEach((nm, idx) => {
                accounts.push({ no: idx + 1, name: nm, usd: 0, khr: 0 });
              });
            }
            sbBanks.forEach(sb => {
              const existing = accounts.find(a => a.no === sb.no);
              if (existing) {
                existing.name = sb.name || existing.name;
                existing.usd = sb.usd;
                existing.khr = sb.khr;
                existing._supabaseId = sb._supabaseId;
              } else {
                accounts.push(sb);
              }
            });
            accounts.sort((a, b) => (a.no || 0) - (b.no || 0));
            pureUsdTotal = accounts.reduce((s, a) => s + (!String(a.name || '').includes('(KHR)') ? (Number(a.usd) || 0) : 0), 0);
            pureKhrTotal = accounts.reduce((s, a) => s + (String(a.name || '').includes('(KHR)') ? (Number(a.khr) || 0) : 0), 0);
            if (netCashPosition) {
              netCashPosition.totalActualCash = pureUsdTotal + Math.round((pureKhrTotal / 4100) * 100) / 100;
            }
          }
        } catch (sbErr) {
          console.warn('[Desktop DataService] Supabase fetch warning:', sbErr);
        }
      }
      if (!netCashPosition.totalAccountsPayable && payables.length > 0) {
        netCashPosition.totalAccountsPayable = payables.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      }

      this.data = {
        personalSales: finalSales,
        bostarTrackSales,
        expenses: finalExpenses,
        dailyReportEntries,
        checkInEntries,
        monthlyTargets,
        pendingCodReceivables,
        bank: { pureUsdTotal, pureKhrTotal, accounts, netCashPosition, payables },
        teamLeaders,
        teamLeadersByMonth,
        teamMembers,
        teamHierarchy: { members: teamMembers, leaders: teamLeadersList, managers: teamManagersList, directors: teamDirectorsList },
        targetsByMonth,
        boostByMonth,
        boostByYearMonth,
        boostByMonth,
        recentBoostEntries: [],
        meta: {
          totalSalesCount: finalSales.length,
          totalExpensesCount: finalExpenses.length,
          totalTeamMembersCount: teamMembers.length
        }
      };

      try {
        const lightCache = { ...this.data, bostarTrackSales: [] };
        if (hasSupabase) {
          localStorage.setItem(KEYS.CACHE_SUPABASE, JSON.stringify(lightCache));
        } else if (activeId) {
          localStorage.setItem(isMaster ? KEYS.CACHE_MASTER : KEYS.CACHE_CUSTOM, JSON.stringify(lightCache));
        }
      } catch (_) {}

      this.lastFetched = new Date();
      this.isLoading = false;
      this.error = null;
      this.notify();
      return this.data;
    } catch (err) {
      console.error('[Bostar ERP DataService] Sync error:', err);
      this.isLoading = false;
      this.error = err.message || 'បរាជ័យក្នុងការ Sync ទិន្នន័យ: Failed to fetch';
      this.notify();
      return this.data;
    }
  },

  async getMasterDataSales(forceRefresh = false) {
    if (!forceRefresh && this.masterDataSalesCache && Array.isArray(this.masterDataSalesCache) && this.masterDataSalesCache.length > 0) {
      return this.masterDataSalesCache;
    }
    const hasSb = Boolean(typeof window !== 'undefined' && window.SDSupabaseData && window.SDSupabaseData.isApprovedUser());
    const [rows, sbOrders] = await Promise.all([
      fetchGVizCsv('0', 'Master Data', TEAM_HIERARCHY_SHEET_ID, forceRefresh).catch(() => []),
      hasSb ? window.SDSupabaseData.fetchOrders({ saleType: 'company' }).catch(() => []) : Promise.resolve([])
    ]);
    const sales = [];
    if (Array.isArray(rows) && rows.length > 1) {
      const hdrRow = rows[0].map(h => String(h || '').trim().toLowerCase());
      const isSheet26Col = rows[0].length >= 24 || hdrRow.some(h => h.includes('emmi') || h === 's.g' || h === 'sg');
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r || r.length < 7) continue;
        const dateRaw = String(r[0] || '').trim();
        if (!dateRaw || dateRaw.toLowerCase() === 'order date') continue;
        const ddmmyyyy = formatToDDMMYYYY(dateRaw);
        const isoDate = ddmmyyyyToIso(ddmmyyyy);
        if (!ddmmyyyy || !isoDate) continue;

        const is26Col = isSheet26Col || (r.length >= 24);
        const qtyYL = cleanNumber(r[7]);
        const qtyYLP = cleanNumber(r[8]);
        const qtyKN = cleanNumber(r[9]);
        const qtyPDO = cleanNumber(r[10]);
        const qtyEmmi = is26Col ? cleanNumber(r[11]) : 0;
        const qtySG = is26Col ? cleanNumber(r[12]) : 0;
        const freeQty = is26Col ? cleanNumber(r[13]) : cleanNumber(r[11]);

        sales.push({
          _saleType: 'company',
          rowIndex: i,
          sheetRow: i + 1,
          no: String(r[1] || i),
          customer: String(r[2] || 'អតិថិជនទូទៅ').trim(),
          orderId: String(r[4] || `#${i}`).trim(),
          date: ddmmyyyy,
          isoDate,
          seller: String(r[3] || '').trim(),
          location: String(r[5] || '').trim(),
          phone: String(r[6] || '').trim(),
          qtyYL,
          qtyYLP,
          qtyKN,
          qtyPDO,
          qtyEmmi,
          qtySG,
          freeQty
        });
      }
    }
    if (Array.isArray(sbOrders) && sbOrders.length > 0) {
      if (sales.length === 0) {
        this.masterDataSalesCache = sbOrders;
        return sbOrders;
      }
      const byRowNo = new Map();
      const byBostarId = new Map();
      sales.forEach((s, idx) => {
        byRowNo.set(Number(s.sheetRow) - 1, idx);
        byRowNo.set(Number(s.sheetRow), idx);
        if (s.orderId && /^#?B\d+/i.test(s.orderId)) {
          byBostarId.set(s.orderId.replace(/^#/, '').toUpperCase(), idx);
        }
      });
      sbOrders.forEach((sbo) => {
        const cleanOid = String(sbo.orderId || '').replace(/^#/, '').toUpperCase();
        let matchIdx = (cleanOid && byBostarId.has(cleanOid)) ? byBostarId.get(cleanOid) : undefined;
        if (matchIdx === undefined && sbo._legacyRowNo != null && byRowNo.has(Number(sbo._legacyRowNo))) {
          matchIdx = byRowNo.get(Number(sbo._legacyRowNo));
        }
        if (matchIdx !== undefined) {
          const target = sales[matchIdx];
          target._supabaseId = sbo._supabaseId;
          if (sbo.source === 'app' || sbo._updatedBy) {
            if (sbo.customer) target.customer = sbo.customer;
            if (sbo.phone) target.phone = sbo.phone;
            if (sbo.location) target.location = sbo.location;
          }
        } else if (sbo.source === 'app') {
          sales.push({ ...sbo, _saleType: 'company' });
        }
      });
    }
    if (sales.length > 0) this.masterDataSalesCache = sales;
    return sales;
  }
};
