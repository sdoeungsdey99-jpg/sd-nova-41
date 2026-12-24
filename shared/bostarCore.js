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
    const qYL = Number(order.qtyYL) || 0;
    const qYLP = Number(order.qtyYLP) || 0;
    const qKN = Number(order.qtyKN) || 0;
    const qPDO = Number(order.qtyPDO) || 0;
    const qSG = Number(order.qtySG) || 0;
    const qEmmi = Number(order.qtyEmmi) || 0;
    return ((qYL + qYLP + qKN + qPDO + qSG) * COST_STANDARD) + (qEmmi * COST_EMMI);
  }

  function get4DayCycleBoundsMethod1(year, month, cycleIdx) {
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

  function getCurrentCycleDefaults(now = new Date()) {
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const cycle = day <= 28 ? Math.ceil(day / 4) : 8;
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
    const cyc = d <= 28 ? Math.ceil(d / 4) : 8;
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

    // Clone offscreen at configurable width (default 540px for Invoice; 820px for wide A4 reports)
    const renderWidth = Number(options.renderWidth) || 540;
    const renderScale = Number(options.scale) || (renderWidth > 600 ? 2.4 : 3.2);
    const skipInvoiceTweaks = !!options.skipInvoiceTweaks;

    const clone = paperEl.cloneNode(true);
    clone.style.position = 'fixed';
    clone.style.left = '-99999px';
    clone.style.top = '0';
    clone.style.width = `${renderWidth}px`;
    clone.style.maxWidth = `${renderWidth}px`;
    clone.style.transform = 'none';
    clone.style.transformOrigin = 'top left';
    clone.style.margin = '0';
    clone.style.border = 'none';
    clone.style.boxShadow = 'none';
    clone.style.borderRadius = '0';
    clone.style.background = '#ffffff';
    clone.style.color = '#0f172a';
    if (!skipInvoiceTweaks) {
      clone.style.padding = '20px';
    }
    clone.style.boxSizing = 'border-box';
    clone.style.fontFamily = "'Plus Jakarta Sans', 'Kantumruy Pro', Arial, sans-serif";
    // Compensate html2canvas downward Khmer baseline shift in Invoice PDF export without altering live UI preview
    if (!skipInvoiceTweaks) {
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
    }
    document.body.appendChild(clone);

    try {
      const imgs = Array.from(clone.querySelectorAll('img'));
      await Promise.all(imgs.map(img => (
        img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })
      )));

      const canvas = await html2canvas(clone, {
        scale: renderScale,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: renderWidth,
        windowWidth: renderWidth,
        scrollX: 0,
        scrollY: 0
      });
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

  function buildPagesReportPdfHTML({ entries = [], periodLabel = '', scopeLabel = '' } = {}) {
    const esc = (s) => String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

    const toIsoSortKey = (r, dateStr) => {
      const raw = String(r.isoDate || '').trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
      const m = String(dateStr || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      return '';
    };

    const norm = (Array.isArray(entries) ? entries : []).map(r => {
      const dateStr = r.ddmmyyyy || r.date || r.isoDate || '—';
      const isoKey = toIsoSortKey(r, dateStr);
      const page = String(r.page || r.pageName || '—').trim() || '—';
      const seller = String(r.reporter || r.seller || r.staff || '—').trim() || '—';
      const target = num(r.chatTarget);
      const mistake = num(r.chatMistake);
      const chatTotal = num(r.chatTotal) || (target + mistake);
      const calls = num(r.callDirect != null ? r.callDirect : r.calls);
      const newP = num(r.buyNewP);
      const newB = num(r.buyNewB);
      const oldP = num(r.buyOldP);
      const oldB = num(r.buyOldB);
      const fwP = num(r.buyFollowP);
      const fwB = num(r.buyFollowB);
      const buyers = num(r.totalOrders) || (newP + oldP + fwP);
      const boxes = num(r.totalBoxes) || (newB + oldB + fwB);
      const closePct = target > 0 ? (buyers / target) * 100 : 0;
      return { dateStr, isoDate: isoKey, page, seller, target, mistake, chatTotal, calls, newP, newB, oldP, oldB, fwP, fwB, buyers, boxes, closePct };
    }).sort((a, b) => {
      const byDate = (b.isoDate || '').localeCompare(a.isoDate || '');
      if (byDate !== 0) return byDate;
      const byBoxes = b.boxes - a.boxes;
      if (byBoxes !== 0) return byBoxes;
      return a.page.localeCompare(b.page);
    });

    const tot = norm.reduce((a, r) => {
      a.target += r.target; a.mistake += r.mistake; a.chatTotal += r.chatTotal; a.calls += r.calls;
      a.newP += r.newP; a.newB += r.newB; a.oldP += r.oldP; a.oldB += r.oldB;
      a.fwP += r.fwP; a.fwB += r.fwB; a.buyers += r.buyers; a.boxes += r.boxes;
      return a;
    }, { target: 0, mistake: 0, chatTotal: 0, calls: 0, newP: 0, newB: 0, oldP: 0, oldB: 0, fwP: 0, fwB: 0, buyers: 0, boxes: 0 });

    const targetPct = tot.chatTotal > 0 ? ((tot.target / tot.chatTotal) * 100).toFixed(1) : '0.0';
    const mistakePct = tot.chatTotal > 0 ? ((tot.mistake / tot.chatTotal) * 100).toFixed(1) : '0.0';
    const callPct = tot.target > 0 ? ((tot.calls / tot.target) * 100).toFixed(1) : '0.0';
    const closingPct = tot.target > 0 ? ((tot.buyers / tot.target) * 100).toFixed(1) : '0.0';

    // Section 3: Page-by-page aggregation
    const pageMap = new Map();
    norm.forEach(r => {
      const cur = pageMap.get(r.page) || { page: r.page, count: 0, target: 0, mistake: 0, chatTotal: 0, calls: 0, buyers: 0, boxes: 0 };
      cur.count += 1; cur.target += r.target; cur.mistake += r.mistake; cur.chatTotal += r.chatTotal;
      cur.calls += r.calls; cur.buyers += r.buyers; cur.boxes += r.boxes;
      pageMap.set(r.page, cur);
    });
    const pageList = Array.from(pageMap.values()).sort((a, b) => (b.boxes - a.boxes) || (b.target - a.target));

    const pageSummaryHtml = pageList.length >= 2 ? `
      <div style="font-size:12px;font-weight:800;color:#0f172a;margin:16px 0 8px;display:flex;align-items:center;gap:6px;">
        <span style="display:inline-block;width:4px;height:14px;border-radius:2px;background:#ea580c;"></span>
        សង្ខេបប្រៀបធៀបតាមផេក (Page-by-Page Comparison)
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:11px;border:1px solid #cbd5e1;">
        <thead>
          <tr style="background:#0f172a;color:#ffffff;">
            <th style="padding:7px 8px;text-align:left;">ឈ្មោះផេក</th>
            <th style="padding:7px 6px;text-align:center;">របាយការណ៍</th>
            <th style="padding:7px 6px;text-align:center;">គោលដៅ</th>
            <th style="padding:7px 6px;text-align:center;">ប៉ះដៃ (%)</th>
            <th style="padding:7px 6px;text-align:center;">ខលផ្ទាល់</th>
            <th style="padding:7px 6px;text-align:center;">ភ្ញៀវទិញ</th>
            <th style="padding:7px 6px;text-align:center;">ប្រអប់សរុប</th>
            <th style="padding:7px 6px;text-align:center;">អត្រាបិទ %</th>
          </tr>
        </thead>
        <tbody>
          ${pageList.map((p, idx) => {
            const pMistake = p.chatTotal > 0 ? ((p.mistake / p.chatTotal) * 100).toFixed(1) : '0.0';
            const pClose = p.target > 0 ? ((p.buyers / p.target) * 100).toFixed(1) : '0.0';
            const closeCol = Number(pClose) >= 28 ? '#059669' : '#d97706';
            return `
              <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};border-bottom:1px solid #e2e8f0;">
                <td style="padding:6px 8px;font-weight:700;text-align:left;">${esc(p.page)}</td>
                <td style="padding:6px;text-align:center;font-family:monospace;">${p.count}</td>
                <td style="padding:6px;text-align:center;font-family:monospace;">${p.target}</td>
                <td style="padding:6px;text-align:center;font-family:monospace;">${p.mistake} (${pMistake}%)</td>
                <td style="padding:6px;text-align:center;font-family:monospace;">${p.calls}</td>
                <td style="padding:6px;text-align:center;font-family:monospace;">${p.buyers}</td>
                <td style="padding:6px;text-align:center;font-family:monospace;font-weight:800;color:#ea580c;">${p.boxes}</td>
                <td style="padding:6px;text-align:center;font-family:monospace;font-weight:800;color:${closeCol};">${pClose}%</td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    ` : '';

    // Section 5: Auto Insights
    const bestPage = pageList[0];
    const dayMap = new Map();
    norm.forEach(r => {
      const cur = dayMap.get(r.dateStr) || { dateStr: r.dateStr, boxes: 0, target: 0 };
      cur.boxes += r.boxes; cur.target += r.target;
      dayMap.set(r.dateStr, cur);
    });
    const bestDay = Array.from(dayMap.values()).sort((a, b) => b.boxes - a.boxes)[0];
    const sources = [
      { label: 'ភ្ញៀវថ្មី', val: tot.newB },
      { label: 'ភ្ញៀវចាស់', val: tot.oldB },
      { label: 'Follow Up', val: tot.fwB }
    ].sort((a, b) => b.val - a.val);
    const topSrc = sources[0];
    const topSrcPct = tot.boxes > 0 ? ((topSrc.val / tot.boxes) * 100).toFixed(1) : '0.0';

    const now = new Date();
    const pad2 = (n) => String(n).padStart(2, '0');
    const genAt = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

    return `
      <div id="pages-report-pdf-paper" style="padding:26px 28px;background:#ffffff;color:#0f172a;font-family:'Battambang','Kantumruy Pro',sans-serif;width:820px;box-sizing:border-box;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:16px;gap:12px;">
          <div>
            <div style="font-size:18px;font-weight:900;color:#0f172a;">BOSTAR <span style="color:#ea580c;">PAGE REPORT</span></div>
            <div style="font-size:11.5px;color:#475569;margin-top:2px;">របាយការណ៍វិភាគឆាត និងលទ្ធផលលក់តាមផេក (A4 Analytical PDF)</div>
          </div>
          <div style="text-align:right;font-size:11px;color:#475569;line-height:1.6;">
            <div>រយៈពេល៖ <strong style="color:#0f172a;">${esc(periodLabel || 'ទាំងអស់')}</strong></div>
            <div>ផេក / វិសាលភាព៖ <strong style="color:#0f172a;">${esc(scopeLabel || 'ទាំងអស់')}</strong></div>
            <div>ទាញយកថ្ងៃទី៖ <span style="font-family:monospace;">${genAt}</span></div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px;">
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;background:#f8fafc;">
            <div style="font-size:10px;color:#64748b;font-weight:700;">ឆាតសរុប (Total Chats)</div>
            <div style="font-size:19px;font-weight:900;font-family:monospace;color:#0f172a;margin:3px 0 2px;">${tot.chatTotal}</div>
            <div style="font-size:10px;color:#475569;">គោលដៅ <strong>${tot.target}</strong> (${targetPct}%) · ប៉ះដៃ <strong>${tot.mistake}</strong></div>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;background:#f8fafc;">
            <div style="font-size:10px;color:#64748b;font-weight:700;">ខលផ្ទាល់ (Direct Calls)</div>
            <div style="font-size:19px;font-weight:900;font-family:monospace;color:#0f172a;margin:3px 0 2px;">${tot.calls}</div>
            <div style="font-size:10px;color:#475569;">អត្រាខល/គោលដៅ៖ <strong>${callPct}%</strong></div>
          </div>
          <div style="border:1px solid #fed7aa;border-radius:10px;padding:10px 12px;background:#fff7ed;">
            <div style="font-size:10px;color:#9a3412;font-weight:700;">ប្រអប់លក់សរុប (Boxes)</div>
            <div style="font-size:19px;font-weight:900;font-family:monospace;color:#ea580c;margin:3px 0 2px;">${tot.boxes}</div>
            <div style="font-size:10px;color:#475569;">ថ្មី <strong>${tot.newB}</strong> · ចាស់ <strong>${tot.oldB}</strong> · Follow <strong>${tot.fwB}</strong></div>
          </div>
          <div style="border:1px solid #a7f3d0;border-radius:10px;padding:10px 12px;background:#ecfdf5;">
            <div style="font-size:10px;color:#065f46;font-weight:700;">អត្រាបិទការលក់ (Closing)</div>
            <div style="font-size:19px;font-weight:900;font-family:monospace;color:#059669;margin:3px 0 2px;">${closingPct}%</div>
            <div style="font-size:10px;color:#475569;">ភ្ញៀវទិញ <strong>${tot.buyers}</strong> / គោលដៅ <strong>${tot.target}</strong></div>
          </div>
        </div>

        ${pageSummaryHtml}

        <div style="font-size:12px;font-weight:800;color:#0f172a;margin:16px 0 8px;display:flex;align-items:center;gap:6px;">
          <span style="display:inline-block;width:4px;height:14px;border-radius:2px;background:#ea580c;"></span>
          តារាងរបាយការណ៍លម្អិតតាមថ្ងៃ (${norm.length} របាយការណ៍)
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:10.5px;border:1px solid #cbd5e1;table-layout:auto;">
          <thead>
            <tr style="background:#0f172a;color:#ffffff;white-space:nowrap;">
              <th style="padding:7px 6px;text-align:left;width:74px;">ថ្ងៃទី</th>
              <th style="padding:7px 6px;text-align:left;">ឈ្មោះផេក</th>
              <th style="padding:7px 6px;text-align:left;width:96px;">អ្នកលក់</th>
              <th style="padding:7px 4px;text-align:center;width:48px;">គោលដៅ</th>
              <th style="padding:7px 4px;text-align:center;width:44px;">ប៉ះដៃ</th>
              <th style="padding:7px 4px;text-align:center;width:36px;">ខល</th>
              <th style="padding:7px 4px;text-align:center;width:54px;">ថ្មី (ន/ប)</th>
              <th style="padding:7px 4px;text-align:center;width:54px;">ចាស់ (ន/ប)</th>
              <th style="padding:7px 4px;text-align:center;width:48px;">Follow</th>
              <th style="padding:7px 4px;text-align:center;width:44px;">ប្រអប់</th>
              <th style="padding:7px 4px;text-align:center;width:48px;">បិទ %</th>
            </tr>
          </thead>
          <tbody>
            ${norm.map((r, idx) => {
              const closeCol = r.closePct >= 28 ? '#059669' : '#d97706';
              return `
                <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};border-bottom:1px solid #e2e8f0;">
                  <td style="padding:6px;font-family:monospace;text-align:left;white-space:nowrap;">${esc(r.dateStr)}</td>
                  <td style="padding:6px;font-weight:700;text-align:left;word-break:break-word;">${esc(r.page)}</td>
                  <td style="padding:6px;text-align:left;word-break:break-word;">${esc(r.seller)}</td>
                  <td style="padding:6px 4px;text-align:center;font-family:monospace;white-space:nowrap;">${r.target}</td>
                  <td style="padding:6px 4px;text-align:center;font-family:monospace;white-space:nowrap;">${r.mistake}</td>
                  <td style="padding:6px 4px;text-align:center;font-family:monospace;white-space:nowrap;">${r.calls}</td>
                  <td style="padding:6px 4px;text-align:center;font-family:monospace;white-space:nowrap;">${r.newP}/${r.newB}</td>
                  <td style="padding:6px 4px;text-align:center;font-family:monospace;white-space:nowrap;">${r.oldP}/${r.oldB}</td>
                  <td style="padding:6px 4px;text-align:center;font-family:monospace;white-space:nowrap;">${r.fwP}/${r.fwB}</td>
                  <td style="padding:6px 4px;text-align:center;font-family:monospace;font-weight:800;color:#ea580c;white-space:nowrap;">${r.boxes}</td>
                  <td style="padding:6px 4px;text-align:center;font-family:monospace;font-weight:800;color:${closeCol};white-space:nowrap;">${r.closePct.toFixed(1)}%</td>
                </tr>`;
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="background:#fff7ed;border-top:2px solid #ea580c;font-weight:900;">
              <td colspan="3" style="padding:8px 6px;text-align:left;">សរុបរួម (${norm.length} របាយការណ៍)</td>
              <td style="padding:8px 4px;text-align:center;font-family:monospace;">${tot.target}</td>
              <td style="padding:8px 4px;text-align:center;font-family:monospace;">${tot.mistake}</td>
              <td style="padding:8px 4px;text-align:center;font-family:monospace;">${tot.calls}</td>
              <td style="padding:8px 4px;text-align:center;font-family:monospace;">${tot.newP}/${tot.newB}</td>
              <td style="padding:8px 4px;text-align:center;font-family:monospace;">${tot.oldP}/${tot.oldB}</td>
              <td style="padding:8px 4px;text-align:center;font-family:monospace;">${tot.fwP}/${tot.fwB}</td>
              <td style="padding:8px 4px;text-align:center;font-family:monospace;color:#ea580c;font-size:12px;">${tot.boxes}</td>
              <td style="padding:8px 4px;text-align:center;font-family:monospace;color:#059669;">${closingPct}%</td>
            </tr>
          </tfoot>
        </table>

        <div style="margin-top:14px;padding:11px 14px;border-radius:10px;background:#f0f9ff;border:1px solid #bae6fd;font-size:11px;color:#0c4a6e;line-height:1.7;">
          <strong>💡 សង្ខេបវិភាគស្វ័យប្រវត្តិ (Auto Insight)៖</strong><br/>
          ${bestPage ? `• <strong>ផេកលេចធ្លោបំផុត៖</strong> ${esc(bestPage.page)} (${bestPage.boxes} ប្រអប់ · អត្រាបិទ ${bestPage.target > 0 ? ((bestPage.buyers / bestPage.target) * 100).toFixed(1) : '0.0'}%)<br/>` : ''}
          ${bestDay ? `• <strong>ថ្ងៃលក់ខ្ពស់បំផុត៖</strong> ${esc(bestDay.dateStr)} (${bestDay.boxes} ប្រអប់ · ឆាតគោលដៅ ${bestDay.target})<br/>` : ''}
          • <strong>គុណភាពឆាត៖</strong> ឆាតគោលដៅ ${targetPct}% · ឆាតប៉ះដៃ ${mistakePct}% · ប្រភពលក់ច្រើនជាងគេ៖ <strong>${topSrc.label} (${topSrcPct}%)</strong>
        </div>

        <div style="margin-top:12px;display:flex;justify-content:space-between;font-size:10px;color:#64748b;">
          <span>BostarGroup ERP — របាយការណ៍ផេកស្វ័យប្រវត្តិសម្រាប់ការវិភាគ</span>
          <span>ទាញយកថ្ងៃទី ${genAt}</span>
        </div>
      </div>
    `;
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
    buildPagesReportPdfHTML
  };
})(typeof window !== 'undefined' ? window : globalThis);
