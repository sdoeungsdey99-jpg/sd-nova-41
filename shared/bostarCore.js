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
      .replace(/^(លោក|អ្នកគ្រូ|កញ្ញា)\s+/g, '')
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

  async function fetchTeam27Payments(sheetId) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('Team 27')}&t=${Date.now()}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const grid = parseCsv(await res.text());

    let hdrIdx = -1, cCyc = -1, cMem = -1, cDue = -1, cPaid = -1, cRem = -1;
    for (let r = 0; r < Math.min(grid.length, 15); r++) {
      const low = grid[r].map(c => c.toLowerCase());
      const mi = low.findIndex(c => c.includes('សមាជិក') || c.includes('member'));
      const pi = low.findIndex(c => c.includes('បានទូទាត់') || c.includes('បានបង់') || c.includes('paid'));
      if (mi !== -1 && pi !== -1) {
        hdrIdx = r; cMem = mi; cPaid = pi;
        cCyc = low.findIndex(c => c.includes('វគ្គ') || c.includes('cycle'));
        cDue = low.findIndex(c => c.includes('ត្រូវបង់') || c.includes('cost'));
        cRem = low.findIndex(c => c.includes('នៅសល់') || c.includes('remaining'));
        break;
      }
    }

    const parsed = [];
    if (hdrIdx !== -1) {
      for (let r = hdrIdx + 1; r < grid.length; r++) {
        const name = String(grid[r][cMem] || '').trim();
        if (!name || name.includes('សរុប') || name.toLowerCase() === 'total') continue;
        parsed.push({
          cycle: cCyc !== -1 ? String(grid[r][cCyc] || '').trim() : '',
          member: name,
          due: cDue !== -1 ? parseCurrency(grid[r][cDue]) : 0,
          paid: parseCurrency(grid[r][cPaid]),
          remaining: cRem !== -1 ? parseCurrency(grid[r][cRem]) : 0
        });
      }
    }
    return parsed;
  }

  async function exportElementAsPdf(paperEl, fileName, options = {}) {
    if (!paperEl || typeof html2canvas === 'undefined' || !global.jspdf || !global.jspdf.jsPDF) {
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
    document.body.appendChild(clone);

    try {
      const imgs = Array.from(clone.querySelectorAll('img'));
      await Promise.all(imgs.map(img => (
        img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })
      )));

      const canvas = await html2canvas(clone, { scale: 2, useCORS: true, backgroundColor: '#ffffff', width: 540, windowWidth: 540 });
      const imgData = canvas.toDataURL('image/png');
      const { jsPDF } = global.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const imgW = pageW - margin * 2;
      const imgH = (canvas.height * imgW) / canvas.width;

      let heightLeft = imgH;
      let position = margin;
      pdf.addImage(imgData, 'PNG', margin, position, imgW, imgH);
      heightLeft -= (pageH - margin * 2);
      while (heightLeft > 2) {
        position = heightLeft - imgH + margin;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', margin, position, imgW, imgH);
        heightLeft -= (pageH - margin * 2);
      }

      const safeName = String(fileName || 'BOSTAR_INVOICE.pdf');
      if (options.preferShare && navigator.share && navigator.canShare) {
        try {
          const blob = pdf.output('blob');
          const file = new File([blob], safeName, { type: 'application/pdf' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: safeName });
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
    exportElementAsPdf
  };
})(typeof window !== 'undefined' ? window : globalThis);
