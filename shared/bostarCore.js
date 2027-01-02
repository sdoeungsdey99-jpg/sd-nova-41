/**
 * BostarCore — Shared Business Logic & PDF Engine (SD Nova 4.1 Mobile + /desktop/)
 * Single Source of Truth for:
 * - Khmer Unicode normalization (្ត -> ្ដ)
 * - Pure Emmi routing (Bech_Nora_Emmi)
 * - Stock 2027 cost calculation (Emmi = $19, all others = $24, no return deductions)
 * - 4-Day Cycle (Method 1: monthly reset)
 * - Team 27 Google Sheet CSV parser
 * - Cross-platform PDF export (iPhone Share Sheet + Desktop Download)
 */
(function (global) {
  const COST_STANDARD = 24;
  const COST_EMMI = 19;

  function cleanKhmerTitlePrefix(name) {
    return String(name || '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/្ត/g, '្ដ')
      .replace(/^\d+\s*/, '')
      .replace(/^(លោកគ្រូ|អ្នកគ្រូ|លោក|កញ្ញា)\s+/g, '')
      .trim();
  }

  function isPureEmmiOrder(d) {
    if (!d) return false;
    const emmi = Number(d.qtyEmmi !== undefined ? d.qtyEmmi : d.emmi) || 0;
    if (emmi <= 0) return false;
    const otherSale =
      (Number(d.qtyYL !== undefined ? d.qtyYL : d.yl) || 0) +
      (Number(d.qtyYLP !== undefined ? d.qtyYLP : d.ylp) || 0) +
      (Number(d.qtyKN !== undefined ? d.qtyKN : d.kn) || 0) +
      (Number(d.qtyPDO !== undefined ? d.qtyPDO : d.pdo) || 0) +
      (Number(d.qtySG !== undefined ? d.qtySG : (d.qtySGP !== undefined ? d.qtySGP : d.sgp)) || 0);
    const otherBonus =
      (Number(d.bonusKN) || 0) +
      (Number(d.bonusPDO) || 0) +
      (Number(d.bonusYL) || 0) +
      (Number(d.bonusYLP) || 0) +
      (Number(d.bonusSGP) || 0);
    return otherSale === 0 && otherBonus === 0;
  }

  function calculateStock2027OrderCost(order) {
    if (!order) return 0;
    const noteStr = String(order.note || '');
    if (order.isReward || order.isReturn || noteStr.includes('ថ្នាំចាស់') || noteStr.includes('លក់អីវ៉ាន់ត្រឡប់') || noteStr.includes('លក់រង្វាន់')) {
      return 0;
    }
    const qYL = Number(order.qtyYL) || 0;
    const qYLP = Number(order.qtyYLP) || 0;
    const qKN = Number(order.qtyKN) || 0;
    const qPDO = Number(order.qtyPDO) || 0;
    const qSG = Number(order.qtySG) || 0;
    const qEmmi = Number(order.qtyEmmi) || 0;
    return ((qYL + qYLP + qKN + qPDO + qSG) * COST_STANDARD) + (qEmmi * COST_EMMI);
  }

  // VST 2027 Official Google Form Seller Whitelist (127 sellers — Shared SSOT for Mobile & Desktop)
  const VST2027_FORM_SELLER_ALIASES = {
    'ហ៊ួរ យ៉ារិទ្ធ': 'ហួរ យ៉ារិទ្ធ',
    'ម៉ិច ច័ន្ទសុជាតា': 'មុិច ច័ន្ទសុជាតា',
    'ស្តី ស្តើង': 'ស្ដី ស្ដើង',
    'ស៊ីម វត្តី': 'សុីម វត្តី',
    'ជុំ ចាន់រិទ្ធ': 'ជុំ ចាន់ រិទ្ធ',
    'នឿន សុីវលី': 'នឿន ស៊ីវលី',
    'ឃឿន ខេម៉ា': 'ឃឿន ខេមា'
  };

  const VST2027_FORM_VALID_SELLERS = new Set([
    '(អ្នកលក់ថ្មី) Bech Nora', '(អ្នកលក់ថ្មី) Chhorn Dara', '(អ្នកលក់ថ្មី) Chhoun Vireak',
    '(អ្នកលក់ថ្មី) Hong Heng Oeurn', '(អ្នកលក់ថ្មី) Long Vuthy', '(អ្នកលក់ថ្មី) Meng Samoeuk',
    '(អ្នកលក់ថ្មី) Nhem Somrith', '(អ្នកលក់ថ្មី) Sarun Chhayhor', '(អ្នកលក់ថ្មី) Sovannary',
    '(អ្នកលក់ថ្មី) Teng Toeun', '(អ្នកលក់ថ្មី) Vann Sitha', '(អ្នកលក់ថ្មី) Vann Theary',
    '(អ្នកលក់ថ្មី) Vann Thida', '(អ្នកលក់ថ្មី) Vireak & Moeuk', 'CEO',
    'កន សុធារ៉ា', 'ខឹម ស្រីលាប', 'ខែច តូរីតា', 'គិន សុធារស', 'គិន សុធី', 'គីម ឡាង', 'គឿន រក្សា',
    'ឃឿន ខេមា', 'ឃឿន ម៉ានោ', 'ឃឿន ស្រីនិ', 'ងី សុខណា', 'ងឿន គន្ធា', 'ងេន សុខា', 'ចាន់ ស្រីនាង',
    'ចាន់ ស្រីពៅ', 'ឆាំ ភឿន', 'ឆេង ចិន្តា', 'ឆេង រ៉ាស៊ុង', 'ឆេង សម្ផស្ស', 'ឆេង សុធី',
    'ជន់ ច័ន្ទវិច្ឆិកា', 'ជា វឌ្ឍនា', 'ជា ស្រីណាត់', 'ជាន ស្រីនិច', 'ជុន ថាវី', 'ជុំ ចាន់ រិទ្ធ',
    'ជៃ កាន', 'ឈន តារា', 'ឈាន ឆវី', 'ឈួន រតនា', 'ឈួន រស្មី', 'ឈួន វីរៈ', 'ឈួន វីរះ', 'ញែក សុគន្ធ',
    'ដារីយ៉ា', 'ដៀម ស្រីមុំ', 'ណាក់ ចំរើន', 'តេង តុង', 'តេង តឿន', 'ថា លីហ៊ាង', 'ទន ស្រីនិច',
    'ទូច ស្រីណែត', 'ធឿ សាវន', 'ធឿ សាវឿត', 'ធឿវ៉ាន់ធិន', 'នន់ ចាន់នោ', 'នន់ ស្រីវីន', 'និន ណែត',
    'នឿន ស៊ីវលី', 'នួន ស្រីពៅ', 'ប៉េស សៀង', 'ប៉ែន សុធាវណ្ណ', 'ប៉ែន សុធាវត្តី', 'ប៉ែន សុធាវី',
    'ប៊ិច នោរ៉ា', 'ប៊ិច ស្រីមុំ', 'ប៊ុន ស្រីភាព', 'ប្រាក់ ស្រីភា', 'ប្រាក់ម៉ៅ', 'ផង់ ម៉ារី',
    'ផាត់ ណាវី', 'ផាន សោភា', 'ពុធ ធារ៉ា', 'ពោជ ស្រីនាត', 'ភឿន កញ្ញា', 'មាស ស្រីភា',
    'មុិច ច័ន្ទសុជាតា', 'មុំចាន់នី', 'ម៉ន សីហាក់', 'ម៉ាន់ សុគន្ធលីហ្សា', 'ម៉ាន់អាន', 'ម៉េត សុខឃី',
    'យឹម និតា', 'យឹម សីហា', 'លន ធិ', 'លាស ស្រីពៅ', 'វន ស្រីនិច', 'វួច ផាន់នី', 'វ៉ាន់ ធារិទ្ធ',
    'វ៉ាន់ ធីតា', 'វ៉ាន់់ ធារី', 'សយ កុសល', 'សាត គន្ធា', 'សាត សាន់', 'សាន ស្រីណុច', 'សាប់ លក្ខិណា',
    'សារិ ច័ន្ទរា', 'សឹម សិត', 'សុខ ចរិយា', 'សុខ ឆាយ', 'សុង ស្រីណយ', 'សុង ស្រីឡែន', 'សុភា សៀវភិញ',
    'សុមុន្នី ស្រីណុច', 'សុវណ្ណរី', 'សុស ស្រីពេជ្រ', 'សុីម វត្តី', 'សូត្រ ម៉ាស់យ៉ា', 'សេង ភីរុន',
    'ស៊ីឌី', 'ស្ដី ស្ដើង', 'ស្រី ឡាត់', 'ស្រីដា', 'ស្រឿន លាងហាក់', 'ហុង ហេងអឿន', 'ហួរ យ៉ារិទ្ធ',
    'ឡុង វុទ្ធី', 'អយ ស្រីនី', 'អិត សុវណ្ណ', 'អៀម សុភី', 'អ៊ុក ចាន់រចនា', 'អ៊ុំ អ៊ីឡាង'
  ]);

  function mapSellerNameToVst2027FormOption(rawName) {
    const cleaned = String(rawName || '')
      .replace(/^(លោកស្រី|អ្នកគ្រូ|លោកគ្រូ|កញ្ញា|លោក|បង)\s*/u, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return '(អ្នកលក់ថ្មី) Bech Nora';
    const mapped = VST2027_FORM_SELLER_ALIASES[cleaned] || cleaned;
    if (VST2027_FORM_VALID_SELLERS.has(mapped)) return mapped;
    return '(អ្នកលក់ថ្មី) Bech Nora';
  }

  function is4DayCycleYear(year) {
    return (Number(year) || new Date().getFullYear()) >= 2027;
  }

  function get4DayCycleBoundsMethod1(year, month, cycleIdx) {
    const y = Number(year) || new Date().getFullYear();
    const m = Number(month) || 1;
    const lastDay = new Date(y, m, 0).getDate();
    const mm = String(m).padStart(2, '0');
    if (is4DayCycleYear(y)) {
      const safeIdx = Math.max(1, Math.min(8, Number(cycleIdx) || 1));
      const startDay = safeIdx <= 7 ? (safeIdx - 1) * 4 + 1 : 29;
      const endDay = safeIdx <= 7 ? Math.min(safeIdx * 4, lastDay) : lastDay;
      return {
        startDay,
        endDay,
        label: `${String(startDay).padStart(2, '0')}-${String(endDay).padStart(2, '0')}/${mm}/${y} (វគ្គ ${safeIdx})`
      };
    }
    const safeIdx = Math.max(1, Math.min(6, Number(cycleIdx) || 1));
    const startDay = safeIdx <= 5 ? (safeIdx - 1) * 5 + 1 : 26;
    const endDay = safeIdx <= 5 ? Math.min(safeIdx * 5, lastDay) : lastDay;
    return {
      startDay,
      endDay,
      label: `${String(startDay).padStart(2, '0')}-${String(endDay).padStart(2, '0')}/${mm}/${y} (វគ្គ ${safeIdx})`
    };
  }

  function getCurrentCycleDefaults(now = new Date()) {
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const cycle = is4DayCycleYear(year)
      ? (day <= 28 ? Math.ceil(day / 4) : 8)
      : (day <= 25 ? Math.ceil(day / 5) : 6);
    const dateIso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, cycle, dateIso };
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

  function parseTeam27DateToCycle(raw) {
    const s = String(raw || '').trim();
    let y = 0, m = 0, d = 0;
    let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (match) { y = +match[1]; m = +match[2]; d = +match[3]; }
    else {
      match = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
      if (match) {
        d = +match[1]; m = +match[2]; y = +match[3];
        if (y < 100) y += 2000;
      }
    }
    if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const cyc = is4DayCycleYear(y)
      ? (d <= 28 ? Math.ceil(d / 4) : 8)
      : (d <= 25 ? Math.ceil(d / 5) : 6);
    const b = get4DayCycleBoundsMethod1(y, m, cyc);
    const pad2 = n => String(n).padStart(2, '0');
    const isoDate = `${y}-${pad2(m)}-${pad2(d)}`;
    const monthKey = `${pad2(m)}/${y}`;
    const cycleRange = `${pad2(b.startDay)}-${pad2(b.endDay)}/${monthKey}`;
    return { isoDate, monthKey, cycleNum: cyc, cycleRange, cycleAuto: `${cycleRange} (វគ្គ ${cyc})` };
  }

  async function fetchTeam27Payments(sheetId) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('Team 27')}&t=${Date.now()}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const grid = parseCsv(await res.text());

    let hdrIdx = -1, cCyc = -1, cPayDate = -1, cMem = -1, cType = -1, cDue = -1, cPaid = -1, cRem = -1;
    for (let r = 0; r < Math.min(grid.length, 15); r++) {
      const low = grid[r].map(c => c.toLowerCase());
      const mi = low.findIndex(c => c.includes('សមាជិក') || c.includes('member') || c.includes('ឈ្មោះ'));
      let pi = low.findIndex(c => !c.includes('សរុប') && !c.includes('total') && (c.includes('បានទូទាត់') || c.includes('បានបង់') || c.includes('ទឹកប្រាក់') || c.includes('paid')));
      let ci = low.findIndex(c => !c.includes('សរុប') && (c.includes('ទូទាត់វគ្គ') || c.includes('វគ្គ') || c.includes('cycle')));
      let pdi = low.findIndex(c => !c.includes('សរុប') && (c.includes('ថ្ងៃទូទាត់') || c.includes('ថ្ងៃ') || c.includes('date')));
      let ti = low.findIndex(c => c.includes('ប្រភេទ') || c.includes('type'));

      // Fallback when Google GViz strips Date/Currency header text into ""
      if (mi !== -1 && (pi === -1 || (ci === -1 && pdi === -1)) && r + 1 < grid.length) {
        for (let scan = r + 1; scan < Math.min(grid.length, r + 6); scan++) {
          const sample = grid[scan];
          if (!sample) continue;
          for (let col = 0; col < sample.length; col++) {
            if (col === mi || col === ti || low[col]) continue;
            const val = String(sample[col] || '').trim();
            if (!val) continue;
            if (pdi === -1 && parseTeam27DateToCycle(val)) { pdi = col; continue; }
            if (ci === -1 && /វគ្គ|cycle|\d{2}-\d{2}/i.test(val)) { ci = col; continue; }
            if (pi === -1 && (/[$៛]/.test(val) || /^\d+([.,]\d+)?$/.test(val))) { pi = col; }
          }
          if (pi !== -1 && (ci !== -1 || pdi !== -1)) break;
        }
      }

      if (mi !== -1 && pi !== -1) {
        hdrIdx = r; cMem = mi; cPaid = pi; cCyc = ci; cPayDate = pdi; cType = ti;
        cDue = low.findIndex(c => c.includes('ត្រូវបង់') || c.includes('cost'));
        cRem = low.findIndex(c => c.includes('នៅសល់') || c.includes('remaining'));
        break;
      }
    }

    const parsed = [];
    if (hdrIdx !== -1) {
      for (let r = hdrIdx + 1; r < grid.length; r++) {
        const name = String(grid[r][cMem] || '').trim();
        const paymentType = cType !== -1 ? String(grid[r][cType] || '').trim() : '';
        if ((!name && !paymentType) || name.includes('សរុប') || name.toLowerCase() === 'total') continue;
        const combinedTypeCheck = `${paymentType} ${name}`.toLowerCase();
        const isCompanyPayment = combinedTypeCheck.includes('ក្រុមហ៊ុន') ||
                                 combinedTypeCheck.includes('bostar') ||
                                 combinedTypeCheck.includes('company');
        const explicitCyc = cCyc !== -1 ? String(grid[r][cCyc] || '').trim() : '';
        const rawPayDate = cPayDate !== -1 ? String(grid[r][cPayDate] || '').trim() : '';
        const dateInfo = parseTeam27DateToCycle(rawPayDate || explicitCyc);
        parsed.push({
          cycle: explicitCyc || rawPayDate,
          cycleAuto: explicitCyc ? explicitCyc : (dateInfo ? dateInfo.cycleAuto : ''),
          cycleRange: dateInfo ? dateInfo.cycleRange : '',
          isoDate: dateInfo ? dateInfo.isoDate : '',
          monthKey: dateInfo ? dateInfo.monthKey : '',
          payDate: rawPayDate || (dateInfo ? `${dateInfo.isoDate.slice(8, 10)}/${dateInfo.isoDate.slice(5, 7)}` : ''),
          member: name,
          paymentType,
          isCompanyPayment,
          due: cDue !== -1 ? parseCurrency(grid[r][cDue]) : 0,
          paid: parseCurrency(grid[r][cPaid]),
          remaining: cRem !== -1 ? parseCurrency(grid[r][cRem]) : 0
        });
      }
    }
    return parsed;
  }

  let pdfLibsPromise = null;
  function loadExternalScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  async function ensurePdfLibraries() {
    if (typeof html2canvas !== 'undefined' && global.jspdf && global.jspdf.jsPDF) return true;
    if (!pdfLibsPromise) {
      pdfLibsPromise = Promise.all([
        typeof html2canvas !== 'undefined' ? Promise.resolve() : loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'),
        (global.jspdf && global.jspdf.jsPDF) ? Promise.resolve() : loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
      ]).then(() => (typeof html2canvas !== 'undefined' && global.jspdf && global.jspdf.jsPDF))
        .catch(() => { pdfLibsPromise = null; return false; });
    }
    return pdfLibsPromise;
  }

  async function exportElementAsPdf(paperEl, fileName, options = {}) {
    if (!paperEl) return { ok: false, reason: 'missing_paper' };
    const libsReady = await ensurePdfLibraries();
    if (!libsReady || typeof html2canvas === 'undefined' || !global.jspdf || !global.jspdf.jsPDF) {
      return { ok: false, reason: 'missing_libs' };
    }
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (_) {}
    }

    // Clone offscreen at 540px so 11-12px invoice typography scales to crisp ~12pt across A4 width
    const clone = paperEl.cloneNode(true);
    clone.style.position = 'fixed';
    clone.style.left = '-99999px';
    clone.style.top = '0';
    clone.style.width = '540px';
    clone.style.maxWidth = '540px';
    clone.style.margin = '0';
    clone.style.border = 'none';
    clone.style.boxShadow = 'none';
    clone.style.borderRadius = '0';
    clone.style.background = '#ffffff';
    clone.style.color = '#0f172a';
    clone.style.padding = '20px';
    clone.style.boxSizing = 'border-box';
    clone.style.fontFamily = "'Plus Jakarta Sans', 'Kantumruy Pro', Arial, sans-serif";
    // Compensate html2canvas downward Khmer baseline shift in PDF export without altering live UI preview
    const isMobilePdf = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
    const headerLift = isMobilePdf ? '-6px' : '-2px';
    const rootWrap = clone.firstElementChild;
    const topHdr = rootWrap && rootWrap.firstElementChild;
    if (topHdr) {
      const logoImg = topHdr.querySelector('img');
      if (isMobilePdf) {
        topHdr.style.paddingBottom = '15px';
        if (logoImg) logoImg.style.marginTop = '4px';
        if (logoImg && logoImg.nextElementSibling) {
          logoImg.nextElementSibling.style.marginTop = '-4px';
          logoImg.nextElementSibling.style.paddingBottom = '4px';
        }
        if (topHdr.children && topHdr.children[1]) {
          topHdr.children[1].style.marginTop = '-4px';
          topHdr.children[1].style.paddingBottom = '4px';
        }
      } else {
        if (logoImg && logoImg.nextElementSibling) {
          logoImg.nextElementSibling.style.marginTop = headerLift;
        }
        if (topHdr.children && topHdr.children[1]) {
          topHdr.children[1].style.marginTop = headerLift;
        }
      }
    }
    const rowPadTop = isMobilePdf ? '2px' : '6px';
    const rowPadBot = isMobilePdf ? '12px' : '8px';
    const totPadTop = isMobilePdf ? '3px' : '7px';
    const totPadBot = isMobilePdf ? '11px' : '7px';
    clone.querySelectorAll('th, tbody tr:not(:last-child) td').forEach(cell => {
      cell.style.paddingTop = rowPadTop;
      cell.style.paddingBottom = rowPadBot;
      cell.style.verticalAlign = 'middle';
    });
    clone.querySelectorAll('tbody tr:last-child td').forEach(cell => {
      cell.style.paddingTop = totPadTop;
      cell.style.paddingBottom = totPadBot;
      cell.style.verticalAlign = 'middle';
    });
    clone.querySelectorAll('div').forEach(box => {
      const bg = String(box.style.background || box.style.backgroundColor || '');
      if (bg.includes('f1f5f9') || bg.includes('241, 245, 249')) {
        box.style.paddingTop = rowPadTop;
        box.style.paddingBottom = rowPadBot;
      }
    });
    document.body.appendChild(clone);

    try {
      const imgs = Array.from(clone.querySelectorAll('img'));
      await Promise.all(imgs.map(img => (
        img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })
      )));

      const canvas = await html2canvas(clone, { scale: 3.2, useCORS: true, backgroundColor: '#ffffff', width: 540, windowWidth: 540 });
      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const { jsPDF } = global.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const imgW = pageW - margin * 2;
      const imgH = (canvas.height * imgW) / canvas.width;

      let heightLeft = imgH;
      let position = margin;
      pdf.addImage(imgData, 'JPEG', margin, position, imgW, imgH);
      heightLeft -= (pageH - margin * 2);
      while (heightLeft > 2) {
        position = heightLeft - imgH + margin;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', margin, position, imgW, imgH);
        heightLeft -= (pageH - margin * 2);
      }

      const safeName = String(fileName || 'BOSTAR_INVOICE.pdf');
      if (options.preferShare && navigator.share && navigator.canShare) {
        try {
          const blob = pdf.output('blob');
          const file = new File([blob], safeName, { type: 'application/pdf' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file] });
            return { ok: true, method: 'share' };
          }
        } catch (e) {
          if (e && e.name === 'AbortError') return { ok: true, method: 'cancelled' };
        }
      }

      pdf.save(safeName);
      return { ok: true, method: 'download' };
    } finally {
      if (clone && clone.parentNode) clone.parentNode.removeChild(clone);
    }
  }

  function formatProductBreakdown(r) {
    if (!r) return 'ទំនិញ';
    const parts = [];
    if (Number(r.yl) > 0) parts.push(`YL:${r.yl}`);
    if (Number(r.ylp) > 0) parts.push(`YL+:${r.ylp}`);
    if (Number(r.kn) > 0) parts.push(`KN:${r.kn}`);
    if (Number(r.pdo) > 0) parts.push(`PDO:${r.pdo}`);
    if (Number(r.sg) > 0) parts.push(`SG:${r.sg}`);
    if (Number(r.emmi) > 0) parts.push(`<b style="color:#be185d;">Emmi:${r.emmi}</b>`);
    if (Number(r.free) > 0) parts.push(`Free:${r.free}`);
    return parts.join(', ') || 'ទំនិញ';
  }

  async function fetchInvoiceConfig(sheetId) {
    if (!sheetId) return null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent('Invoice')}&t=${Date.now()}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const grid = parseCsv(await res.text());
      if (!Array.isArray(grid) || grid.length === 0) return null;
      const cfg = {};
      for (let r = 0; r < grid.length; r++) {
        // 1. Key-Value 2-column format (Field | Value)
        const k = String(grid[r][0] || '').trim().toLowerCase();
        const v = String(grid[r][1] || '').trim();
        if (k && !k.includes('ប្រភេទព័ត៌មាន') && k !== 'field') {
          if (k.includes('company') || k.includes('ក្រុមហ៊ុន')) cfg.companyName = v;
          else if (k.includes('address') || k.includes('អាសយដ្ឋាន')) cfg.address = v;
          else if (k.includes('phone') || k.includes('tel') || k.includes('ទូរសព្ទ')) cfg.phone = v;
          else if (k.includes('email') || k.includes('mail') || k.includes('អ៊ីមែល')) cfg.email = v;
          else if (k.includes('issued') || k.includes('អ្នកចេញ')) cfg.issuedBy = v;
          else if (k.includes('signature') || k.includes('ហត្ថលេខា')) cfg.signatureName = v;
          else if (k.includes('footer') || k.includes('note') || k.includes('ចំណាំ')) cfg.footerNote = v;
        }

        // 2. Visual Invoice Sheet format (e.g. BOSTAR_INVOICE layout in Tab "Invoice")
        for (let c = 0; c < grid[r].length; c++) {
          const cell = String(grid[r][c] || '').trim();
          if (!cell) continue;
          if (!cfg.companyName && /BOSTAR\s+GROUP/i.test(cell)) {
            cfg.companyName = cell;
          } else if (!cfg.address && (/^ADDRESS:/i.test(cell) || /PHNOM\s+PENH/i.test(cell))) {
            cfg.address = cell.replace(/^ADDRESS:\s*/i, '').trim();
          } else if (/TEL:|Email:/i.test(cell)) {
            const telM = cell.match(/TEL:\s*([^|\n]+)/i);
            const mailM = cell.match(/Email:\s*([^\s|\n]+)/i);
            if (!cfg.phone && telM) cfg.phone = telM[1].trim();
            if (!cfg.email && mailM) cfg.email = mailM[1].trim();
          } else if (!cfg.issuedBy && /^(ចេញដោយ:|Issued\s*by:)/i.test(cell)) {
            cfg.issuedBy = cell.replace(/^(ចេញដោយ:|Issued\s*by:)\s*/i, '').trim();
          } else if (!cfg.signatureName && (cell.includes('ហត្ថលេខាអ្នកអនុញ្ញាត') || /Authorized\s*Signature/i.test(cell)) && r + 1 < grid.length) {
            const below = String(grid[r + 1][c] || '').trim();
            if (below) cfg.signatureName = below;
          }
        }
      }
      return Object.keys(cfg).length > 0 ? cfg : null;
    } catch (_) {
      return null;
    }
  }

  function buildInvoiceHtml({ rows = [], periodLabel = '', leaderLabel = '', memberTarget = null, logoSrc = 'bostar-gold-emblem.jpg', profileName = '', invoiceConfig = null, issuedByLabel = 'BostarApps', companyPaid = null } = {}) {
    const filtered = memberTarget ? rows.filter(r => r.member === memberTarget) : rows;
    const totalQty = filtered.reduce((s, r) => s + (Number(r.qty) || 0), 0);
    const totalCost = filtered.reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const memberPaidSum = filtered.reduce((s, r) => s + (Number(r.paid) || 0), 0);
    // Individual Member Invoice -> use member's payments; Group/Leader Invoice -> use Leader's company payments when provided
    const totalPaid = (!memberTarget && companyPaid !== null && companyPaid !== undefined && Number.isFinite(Number(companyPaid)))
      ? Number(companyPaid)
      : memberPaidSum;
    const totalRem = Math.max(0, totalCost - totalPaid);
    const isFullyPaid = totalCost > 0 && totalRem <= 0;

    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
    const periodShort = String(periodLabel || '').split(' ')[0] || periodLabel;

    const isMemberDaily = Boolean(memberTarget && filtered.length === 1 && Array.isArray(filtered[0].dailyList) && filtered[0].dailyList.length > 0);
    let lineItems = [];
    if (isMemberDaily) {
      const m = filtered[0];
      lineItems = m.dailyList.map(d => {
        const dCost = Number.isFinite(d.cost)
          ? Number(d.cost)
          : (((Number(d.yl) || 0) + (Number(d.ylp) || 0) + (Number(d.kn) || 0) + (Number(d.pdo) || 0) + (Number(d.sg) || 0)) * COST_STANDARD + (Number(d.emmi) || 0) * COST_EMMI);
        const fullDate = d.iso ? `${d.iso.slice(8, 10)}/${d.iso.slice(5, 7)}/${d.iso.slice(0, 4)}` : (d.label || periodShort);
        return { labelCol: fullDate, isNoWrap: true, productHtml: formatProductBreakdown(d), qty: Number(d.qty) || 0, cost: dCost };
      });
    } else {
      lineItems = filtered.map(r => ({
        labelCol: r.member,
        isNoWrap: true,
        productHtml: formatProductBreakdown(r),
        qty: Number(r.qty) || 0,
        cost: Number(r.cost) || 0
      }));
    }

    const col2Header = isMemberDaily ? 'ថ្ងៃទី' : 'សមាជិក';
    const cfg = invoiceConfig || {};
    const companyName = cfg.companyName || 'BOSTAR GROUP CO., LTD';
    let addressLine = cfg.address || 'Psa Stueng Meanchey Thmey, 6th Floor, Phnom Penh, Cambodia.';
    if (addressLine && /[A-Z]/.test(addressLine) && !/[a-z]/.test(addressLine)) {
      addressLine = addressLine.toLowerCase().replace(/\b([a-z0-9]+)/g, (w) => {
        if (/^\d+(st|nd|rd|th)$/.test(w)) return w;
        return w.charAt(0).toUpperCase() + w.slice(1);
      });
    }
    const phoneLine = cfg.phone || '';
    const emailLine = cfg.email || '';
    const defaultIssuer = String(profileName || leaderLabel || 'BOSTAR GROUP').trim();
    const issuedBy = issuedByLabel || 'BostarApps';
    const signatureName = cfg.signatureName || cfg.issuedBy || defaultIssuer;
    const billToLabel = memberTarget || 'សមាជិកក្រុម';
    const rawFooter = String(cfg.footerNote || '').trim();
    const footerNote = (!rawFooter || /^thank you/i.test(rawFooter))
      ? `សូមអរគុណចំពោះការទូទាត់ទាន់ពេលវេលា — ${companyName}`
      : rawFooter;

    return `
      <div style="font-family: 'Plus Jakarta Sans', 'Kantumruy Pro', Arial, sans-serif; background: #ffffff; color: #0f172a; font-size: 11px; line-height: 1.4;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; border-bottom:2px solid #0f2c59; padding-bottom:10px;">
          <div style="display:flex; align-items:center; gap:8px; min-width:0;">
            <img src="${logoSrc}" alt="Bostar" style="width:42px; height:42px; border-radius:8px; object-fit:cover; flex-shrink:0;">
            <div style="min-width:0;">
              <div style="font-weight:800; font-size:12.5px; color:#0f2c59;">${companyName}</div>
              <div style="font-size:9px; color:#475569; line-height:1.3;">${addressLine}</div>
              ${phoneLine ? `<div style="font-size:9px; color:#475569;">TEL: ${phoneLine}</div>` : ''}
              ${emailLine ? `<div style="font-size:9px; color:#475569;">Email: ${emailLine}</div>` : ''}
            </div>
          </div>
          <div style="text-align:right; flex-shrink:0;">
            <div style="font-weight:900; font-size:15.5px; color:#0f2c59; letter-spacing:0.5px;">INVOICE</div>
            <div style="font-size:10px; color:#334155;">Date: ${dateStr}</div>
            <div style="font-size:10px; color:#334155;">Bill To: <b>${billToLabel}</b></div>
            <div style="font-size:9.5px; color:#475569;">Issued by: ${issuedBy}</div>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; background:#f1f5f9; padding:7px 10px; line-height:1.35; margin-top:10px; border-radius:6px; font-size:11px; font-weight:700; gap:8px; flex-wrap:wrap;">
          <span>Grand Total: ${totalQty} boxes · ${periodLabel}</span>
          <span style="color:#0f2c59;">Amount: $${totalCost.toFixed(2)}</span>
        </div>

        <table style="width:100%; border-collapse:collapse; margin-top:10px; font-size:10.5px;">
          <thead>
            <tr style="background:#0f2c59; color:#ffffff;">
              <th style="padding:7px 4px; text-align:center; width:30px; vertical-align:middle; line-height:1.35;">ល.រ</th>
              <th style="padding:7px 6px; text-align:left; white-space:nowrap; vertical-align:middle; line-height:1.35;">${col2Header}</th>
              <th style="padding:7px 6px; text-align:left; vertical-align:middle; line-height:1.35;">ផលិតផល</th>
              <th style="padding:7px 4px; text-align:center; width:42px; white-space:nowrap; vertical-align:middle; line-height:1.35;">ចំនួន</th>
              <th style="padding:7px 6px; text-align:right; width:64px; white-space:nowrap; vertical-align:middle; line-height:1.35;">តម្លៃ</th>
            </tr>
          </thead>
          <tbody>
            ${lineItems.map((it, i) => `
              <tr style="border-bottom:1px solid #e2e8f0; background:${i % 2 === 1 ? '#f8fafc' : '#ffffff'};">
                <td style="padding:7px 4px; text-align:center; vertical-align:middle; line-height:1.35; letter-spacing:0.25px;">${i + 1}</td>
                <td style="padding:7px 6px; font-weight:700; color:#0f172a; white-space:nowrap; vertical-align:middle; line-height:1.35; letter-spacing:0.25px;">${it.labelCol}</td>
                <td style="padding:7px 6px; color:#475569; vertical-align:middle; line-height:1.35; letter-spacing:0.15px;">${it.productHtml}</td>
                <td style="padding:7px 4px; text-align:center; font-weight:700; vertical-align:middle; line-height:1.35; letter-spacing:0.25px;">${it.qty}</td>
                <td style="padding:7px 6px; text-align:right; font-weight:700; color:#0f2c59; white-space:nowrap; vertical-align:middle; line-height:1.35; letter-spacing:0.25px;">$${it.cost.toFixed(2)}</td>
              </tr>
            `).join('')}
            <tr style="background:#f8fafc; font-weight:700; border-top:2px solid #0f2c59;">
              <td colspan="3" style="padding:8px 6px; text-align:right; vertical-align:middle; line-height:1.35;">សរុបរួម (TOTAL)</td>
              <td style="padding:8px 4px; text-align:center; vertical-align:middle; line-height:1.35; letter-spacing:0.25px;">${totalQty}</td>
              <td style="padding:8px 6px; text-align:right; color:#0f2c59; white-space:nowrap; vertical-align:middle; line-height:1.35; letter-spacing:0.25px;">$${totalCost.toFixed(2)}</td>
            </tr>
            <tr style="background:#ffffff; font-weight:700; border-top:1px solid #e2e8f0;">
              <td colspan="4" style="padding:7px 6px; text-align:right; color:#475569; vertical-align:middle; line-height:1.35;">បានទូទាត់ (Paid)</td>
              <td style="padding:7px 6px; text-align:right; color:#059669; white-space:nowrap; vertical-align:middle; line-height:1.35; letter-spacing:0.25px;">$${totalPaid.toFixed(2)}</td>
            </tr>
            ${isFullyPaid ? `
            <tr style="background:#ecfdf5; font-weight:800; border-top:1px solid #a7f3d0;">
              <td colspan="4" style="padding:8px 6px; text-align:right; color:#065f46; vertical-align:middle; line-height:1.35;">ស្ថានភាព (Status)</td>
              <td style="padding:8px 6px; text-align:right; color:#059669; white-space:nowrap; vertical-align:middle; line-height:1.35;">បានទូទាត់គ្រប់ (PAID ✓)</td>
            </tr>
            ` : `
            <tr style="background:#fff1f2; font-weight:800; border-top:1px solid #fecdd3;">
              <td colspan="4" style="padding:8px 6px; text-align:right; color:#9f1239; vertical-align:middle; line-height:1.35;">នៅសល់ត្រូវទូទាត់ (Balance Due)</td>
              <td style="padding:8px 6px; text-align:right; color:#e11d48; white-space:nowrap; vertical-align:middle; line-height:1.35; letter-spacing:0.25px;">$${totalRem.toFixed(2)}</td>
            </tr>
            `}
          </tbody>
        </table>

        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:18px; font-size:10px; color:#475569;">
          <span>${footerNote}</span>
          <div style="text-align:right;">
            <div>Authorized Signature</div>
            <div style="font-weight:800; color:#0f172a; margin-top:3px;">${signatureName}</div>
          </div>
        </div>
      </div>`;
  }

  function printElementAsVectorPdf(paperEl, fileName) {
    if (!paperEl || typeof document === 'undefined' || typeof window === 'undefined') return { ok: false };
    const cleanTitle = String(fileName || 'BOSTAR_INVOICE').replace(/\.pdf$/i, '');
    const prevTitle = document.title;
    const oldRoot = document.getElementById('bostar-vector-print-root');
    const oldStyle = document.getElementById('bostar-vector-print-style');
    if (oldRoot) oldRoot.remove();
    if (oldStyle) oldStyle.remove();

    const style = document.createElement('style');
    style.id = 'bostar-vector-print-style';
    style.textContent = `
      @page { size: A4 portrait; margin: 12mm; }
      @media screen { #bostar-vector-print-root { display: none !important; } }
      @media print {
        html, body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; height: auto !important; overflow: visible !important; }
        body > *:not(#bostar-vector-print-root) { display: none !important; }
        #bostar-vector-print-root {
          display: block !important;
          width: 100% !important;
          background: #ffffff !important;
          color: #0f172a !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        #bostar-vector-print-root * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
      }
    `;
    const root = document.createElement('div');
    root.id = 'bostar-vector-print-root';
    root.innerHTML = paperEl.innerHTML;
    document.head.appendChild(style);
    document.body.appendChild(root);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.title = prevTitle;
      const r = document.getElementById('bostar-vector-print-root');
      const s = document.getElementById('bostar-vector-print-style');
      if (r) r.remove();
      if (s) s.remove();
      window.removeEventListener('afterprint', cleanup);
    };
    document.title = cleanTitle;
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1500);
    }, 60);
    return { ok: true, method: 'vector_print' };
  }

  global.BostarCore = {
    COST_STANDARD,
    COST_EMMI,
    cleanKhmerTitlePrefix,
    isPureEmmiOrder,
    calculateStock2027OrderCost,
    get4DayCycleBoundsMethod1,
    getCurrentCycleDefaults,
    parseCurrency,
    parseCsv,
    fetchTeam27Payments,
    fetchInvoiceConfig,
    exportElementAsPdf,
    printElementAsVectorPdf,
    formatProductBreakdown,
    buildInvoiceHtml,
    VST2027_FORM_VALID_SELLERS,
    mapSellerNameToVst2027FormOption
  };
})(typeof window !== 'undefined' ? window : globalThis);
