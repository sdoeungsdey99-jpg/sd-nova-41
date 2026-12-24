/**
 * Bostar Desktop ERP — Full Parity Actions & Modals
 * 1. New Order Modal (Buy 4 Get 1 Bonus, Seller Autocomplete, USD/THB/KHR, Stock $24/$19, Bech_Nora_Emmi, App Assistant, Telegram Copy)
 * 2. New Expense Modal (Quick Chips, Categories, Payment Account, USD/KHR auto-conversion @ 4,100)
 * 3. Edit Profile Modal (Synced with sd_profile_data)
 * 4. Thai COD & Bank Detail Drilldown Modals
 */
(function () {
  const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwqkRTMiXXrPGzJM1v6s1q3R69iBabUZ6XRWNqfpme7lrQoop-lbZrNXkHuXewpV0eD/exec';
  const BOSTAR_TRACK_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbzGLHc2-bPoKyfjo2jb2Rv2MymxXG7uqvDtgGiv2fQ6FD5Hqz4AbIAUTHrFwGLFqWT-/exec';
  const COMPANY_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSd_hP30dqB-F5gCV44AuxcftgmoDjo5zzkN-NSMiK-1rDEqPQ/formResponse';
  const KHR_RATE = 4100;
  const THB_RATE = 35;

  const LEADERS = [
    'Bech_Nora', 'Bech_Nora_Emmi', 'Sdey_Sdoeung', 'Hou_Yarith', 'Hem_Chanthy',
    'Sroeun_Leanghak', 'Bech_Udom', 'V_Thida', 'V_Thida_Emmi', 'N_Somrith', 'N_Somrith_Emmi'
  ];

  const EXPENSE_CATEGORIES = [
    'Boost Ads / ផ្សព្វផ្សាយ',
    'ហូបចុក & ប្រចាំថ្ងៃ',
    'ថ្លៃដឹកជញ្ជូន & ប្រេងសាំង',
    'ស្តុកទំនិញ & វេចខ្ចប់',
    'បុគ្គលិក & កម្រៃជើងសា',
    'ផ្សេងៗ'
  ];

  const EXPENSE_ACCOUNTS = [
    'ABA Main (USD)', 'ABA Boosting', 'ABA Stock', 'ACLEDA (USD)', 'កាបូបក្រៅ (USD)', 'កាបូបក្រៅ (KHR)'
  ];

  const QUICK_EXPENSES = [
    { label: 'Boost Page', cat: 'Boost Ads / ផ្សព្វផ្សាយ', acc: 'ABA Boosting' },
    { label: 'ថ្លៃដឹកជញ្ជូន', cat: 'ថ្លៃដឹកជញ្ជូន & ប្រេងសាំង', acc: 'កាបូបក្រៅ (USD)' },
    { label: 'អាហារថ្ងៃត្រង់', cat: 'ហូបចុក & ប្រចាំថ្ងៃ', acc: 'កាបូបក្រៅ (KHR)' },
    { label: 'ប្រេងសាំង', cat: 'ថ្លៃដឹកជញ្ជូន & ប្រេងសាំង', acc: 'កាបូបក្រៅ (USD)' }
  ];

  const DELIVERY_OPTIONS = [
    'VET (COD)', 'J&T (COD)', 'Grab / ដឹកផ្ទាល់', 'Thai COD', 'ផ្ញើតាមឡាន', 'មកយកផ្ទាល់'
  ];

  const state = {
    assistantActive: false,
    prevTeam: 'Bech_Nora',
    orderSubmitted: false
  };

  function fmtOffsetDate(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }

  function getProfileObj() {
    try {
      const raw = localStorage.getItem('sd_profile_data');
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch (_) { return {}; }
  }

  function getDefaultSellerName() {
    const p = getProfileObj();
    if (p && p.name && p.name !== 'សមាជិក Bostar') return p.name;
    return '';
  }

  function cleanPersonName(val) {
    return String(val || '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/្ត/g, '្ដ')
      .replace(/^\d+\s+/g, '')
      .replace(/^(លោកគ្រូ|អ្នកគ្រូ|លោក|កញ្ញា)\s+/g, '')
      .trim()
      .toLowerCase();
  }

  function getDesktopAssistantAccess() {
    try {
      if (localStorage.getItem('sd_master_admin_authenticated') === 'true') {
        return { canUse: true, unrestricted: true, managerName: '', allowedCleans: null };
      }
      const p = getProfileObj();
      const rawName = (p && p.name && p.name !== 'សមាជិក Bostar') ? String(p.name).trim() : '';
      const myClean = cleanPersonName(rawName);
      if (!myClean) return { canUse: false, unrestricted: false, managerName: '', allowedCleans: new Set() };

      const h = (window.DataService && DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : {};
      const directors = Array.isArray(h.directors) ? h.directors : [];
      const managers = Array.isArray(h.managers) ? h.managers : [];
      const leaders = Array.isArray(h.leaders) ? h.leaders : [];
      const members = Array.isArray(h.members) ? h.members : [];

      const matchItem = (item) => {
        const k = cleanPersonName(item && (item.km || item.name));
        const e = cleanPersonName(item && (item.en || item.latin));
        return Boolean((k && k === myClean) || (e && e === myClean));
      };

      const matchedMgr = managers.find(matchItem);
      if (matchedMgr) {
        const mgrKm = String(matchedMgr.km || rawName).trim();
        const mgrClean = cleanPersonName(mgrKm);
        const myLeaderCleans = leaders
          .filter(l => cleanPersonName(l.manager) === mgrClean || cleanPersonName(l.km) === mgrClean)
          .map(l => cleanPersonName(l.km))
          .filter(Boolean);
        const allowedCleans = new Set([mgrClean, myClean, ...myLeaderCleans]);
        members.forEach(m => {
          const mLead = cleanPersonName(m.leader);
          if (mLead === mgrClean || myLeaderCleans.includes(mLead)) {
            if (m.km) allowedCleans.add(cleanPersonName(m.km));
            if (m.en || m.latin) allowedCleans.add(cleanPersonName(m.en || m.latin));
          }
        });
        allowedCleans.delete('');
        return { canUse: true, unrestricted: false, managerName: mgrKm, allowedCleans };
      }

      const matchedDir = directors.find(matchItem);
      if (matchedDir) {
        return { canUse: true, unrestricted: true, managerName: '', allowedCleans: null };
      }

      return { canUse: false, unrestricted: false, managerName: '', allowedCleans: new Set() };
    } catch (_) {
      return { canUse: false, unrestricted: false, managerName: '', allowedCleans: new Set() };
    }
  }

  function getAllHierarchySellers(onlyAllowedSet = null) {
    const h = (window.DataService && DataService.data && DataService.data.teamHierarchy) ? DataService.data.teamHierarchy : {};
    const list = [];
    const seen = new Set();
    [...(h.members || []), ...(h.leaders || []), ...(h.managers || [])].forEach(item => {
      const km = String(item.km || '').trim();
      if (!km || seen.has(km)) return;
      if (onlyAllowedSet && !onlyAllowedSet.has(cleanPersonName(km))) return;
      seen.add(km);
      list.push({ km, latin: String(item.latin || item.en || '').trim(), leader: String(item.leader || item.manager || '').trim() });
    });
    return list;
  }

  function isPureEmmi(d) {
    if (window.BostarCore && typeof window.BostarCore.isPureEmmiOrder === 'function') {
      return window.BostarCore.isPureEmmiOrder(d);
    }
    return (Number(d.emmi) || 0) > 0 &&
      (Number(d.yl) || 0) === 0 && (Number(d.ylp) || 0) === 0 &&
      (Number(d.kn) || 0) === 0 && (Number(d.pdo) || 0) === 0 && (Number(d.sgp) || 0) === 0;
  }

  function getScriptUrl() {
    try { return localStorage.getItem('sd_apps_script_url') || DEFAULT_APPS_SCRIPT_URL; } catch (_) { return DEFAULT_APPS_SCRIPT_URL; }
  }

  function getSafeWebhookSheetId() {
    const ADMIN_MASTER_ID = '1Qu70irzkvKyYN49eoquTModvm33WT5ZEyTTjUFoEbWU';
    const BOSTAR_MASTER_ID = '1yTLq_EepGZfxv_lR8cmTeWWVULgP6ADUkB6uZX2eNA4';
    const TEMPLATE_ID = '1a7aqCSKWRGKuBiV8BoaNlJFT9Uarfx9ijoV5hLH-Beg';
    const raw = (window.DataService && typeof DataService.getActiveSheetId === 'function')
      ? String(DataService.getActiveSheetId() || '').trim()
      : '';
    if (!raw || raw === 'DEMO_MODE' || raw.length < 16 || raw === TEMPLATE_ID || raw === BOSTAR_MASTER_ID) return '';
    const isAdmin = (typeof localStorage !== 'undefined' && localStorage.getItem('sd_master_admin_authenticated') === 'true');
    if (raw === ADMIN_MASTER_ID && !isAdmin) return '';
    return raw;
  }

  function showModal(title, html) {
    const bd = document.getElementById('erp-modal') || document.getElementById('erp-modal-backdrop');
    const t = document.getElementById('erp-modal-title');
    const b = document.getElementById('erp-modal-body');
    if (!bd || !b) return;
    if (t) t.textContent = title;
    b.innerHTML = html;
    bd.classList.remove('hidden');
    if (typeof initLucide === 'function') initLucide();
  }

  function closeModal() {
    const bd = document.getElementById('erp-modal') || document.getElementById('erp-modal-backdrop');
    if (bd) bd.classList.add('hidden');
  }

  function readOrderForm() {
    const v = id => (document.getElementById(id)?.value || '').trim();
    const n = id => Number(document.getElementById(id)?.value) || 0;
    const rawRev = n('do-total');
    const currency = v('do-currency') || 'USD';
    const revenueUsd = currency === 'THB' ? (rawRev / THB_RATE) : (currency === 'KHR' ? (rawRev / KHR_RATE) : rawRev);
    return {
      date: v('do-date'),
      orderId: v('do-orderid') || `#${Date.now().toString().slice(-4)}`,
      seller: v('do-seller') || getDefaultSellerName(),
      sellerPhone: v('do-seller-phone'),
      team: v('do-team') || 'Bech_Nora',
      customer: v('do-customer'),
      phone: v('do-phone'),
      location: v('do-location') || 'ភ្នំពេញ',
      delivery: v('do-delivery') || 'VET (COD)',
      codStatus: v('do-cod-status') || 'Paid',
      yl: n('do-yl'), ylp: n('do-ylp'), kn: n('do-kn'), pdo: n('do-pdo'), emmi: n('do-emmi'), sgp: n('do-sgp'),
      free: n('do-free'),
      freeProduct: v('do-free-product') || 'YL',
      currency,
      rawRev,
      revenueUsd,
      shipFee: n('do-shipfee'),
      note: v('do-note'),
      syncCompany: Boolean(document.getElementById('do-sync-company')?.checked)
    };
  }

  function updateOrderLiveSummary() {
    const d = readOrderForm();
    const teamEl = document.getElementById('do-team');
    if (teamEl) {
      if (isPureEmmi(d)) {
        if (teamEl.value !== 'Bech_Nora_Emmi') state.prevTeam = teamEl.value || 'Bech_Nora';
        teamEl.value = 'Bech_Nora_Emmi';
      } else if (teamEl.value === 'Bech_Nora_Emmi') {
        teamEl.value = (state.prevTeam && state.prevTeam !== 'Bech_Nora_Emmi') ? state.prevTeam : 'Bech_Nora';
      }
    }

    const saleBoxes = d.yl + d.ylp + d.kn + d.pdo + d.emmi + d.sgp;
    const maxBonus = Math.floor(saleBoxes / 4);
    const freeInput = document.getElementById('do-free');
    const bonusHint = document.getElementById('do-bonus-hint');
    if (freeInput && Number(freeInput.value) > maxBonus && maxBonus >= 0) {
      // Soft cap warning only; allow manual override if needed
    }
    if (bonusHint) {
      if (maxBonus > 0) {
        bonusHint.textContent = `សិទ្ធិថែមស្វ័យប្រវត្តិ (ទិញ ៤ ថែម ១)៖ អតិបរមា ${maxBonus} ប្រអប់`;
        bonusHint.style.color = 'var(--emerald-text, #10b981)';
      } else {
        const need = 4 - (saleBoxes % 4);
        bonusHint.textContent = `ទិញគ្រប់ ៤ ប្រអប់ ថែមបាន ១ ប្រអប់ (ខ្វះ ${need} ប្រអប់ទៀត)`;
        bonusHint.style.color = 'var(--text-muted)';
      }
    }

    const totalBoxes = saleBoxes + d.free;
    const stockCost = ((d.yl + d.ylp + d.kn + d.pdo + d.sgp) * 24) + (d.emmi * 19);
    const profit = d.revenueUsd - stockCost - d.shipFee;

    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setTxt('do-sum-boxes', `${totalBoxes} ប្រអប់ (${saleBoxes} លក់${d.free > 0 ? ` + ${d.free} Free` : ''})`);
    setTxt('do-sum-stock', `$${stockCost.toFixed(2)}`);
    setTxt('do-sum-rev', d.currency === 'USD' ? `$${d.revenueUsd.toFixed(2)}` : `$${d.revenueUsd.toFixed(2)} (${d.rawRev.toLocaleString()} ${d.currency})`);
    const profEl = document.getElementById('do-sum-profit');
    if (profEl) {
      profEl.textContent = `${profit >= 0 ? '+' : '-'}$${Math.abs(profit).toFixed(2)}`;
      profEl.style.color = profit >= 0 ? 'var(--emerald-text, #10b981)' : 'var(--rose-text, #f43f5e)';
    }
  }

  function updateExpenseLivePreview() {
    const amt = Number(document.getElementById('de-amount')?.value) || 0;
    const curr = document.getElementById('de-currency')?.value || 'USD';
    const usd = curr === 'KHR' ? (amt / KHR_RATE) : amt;
    const prevEl = document.getElementById('de-usd-preview');
    if (prevEl) {
      prevEl.textContent = curr === 'KHR'
        ? `≈ $${usd.toFixed(2)} USD (អត្រា 4,100 ៛/$)`
        : `$${usd.toFixed(2)} USD`;
    }
  }

  function buildTelegramText(d) {
    const team = isPureEmmi(d) ? 'Bech_Nora_Emmi' : d.team;
    const sale = d.yl + d.ylp + d.kn + d.pdo + d.emmi + d.sgp;
    const lines = [
      'មានការកុម្ម៉ង់ទំនិញថ្មីចូល', '',
      `Order Row: ${d.orderId.startsWith('#') ? d.orderId : '#' + d.orderId}`,
      `ចំនួនទិញ (Sale): ${sale} ប្រអប់`,
      `ប្រអប់ថែម (Bonus): ${d.free} ប្រអប់${d.free > 0 ? ` [${d.freeProduct}]` : ''}`,
      `សរុប (Total): ${sale + d.free} ប្រអប់`, '',
      `កាលបរិច្ឆេទ (Date): ${d.date}`,
      `ថ្នាក់ដឹកនាំ (Team): ${team}`,
      `ឈ្មោះអ្នកលក់: ${d.seller || 'ស្តី ស្តើង'}${d.sellerPhone ? ` (${d.sellerPhone})` : ''}`
    ];
    if (d.kn > 0) lines.push(`ផលិតផល [Kidney Pro]: ${d.kn}`);
    if (d.pdo > 0) lines.push(`ផលិតផល [Pro D.O]: ${d.pdo}`);
    if (d.yl > 0) lines.push(`ផលិតផល [Yong Liang]: ${d.yl}`);
    if (d.ylp > 0) lines.push(`ផលិតផល [Yong Liang Plus]: ${d.ylp}`);
    if (d.emmi > 0) lines.push(`ផលិតផល [Emmi]: ${d.emmi}`);
    if (d.sgp > 0) lines.push(`ផលិតផល [SG Pro]: ${d.sgp}`);
    lines.push(`តម្លៃ (Price): ${d.currency === 'USD' ? `$${d.revenueUsd.toFixed(2)}` : `${d.rawRev} ${d.currency} ($${d.revenueUsd.toFixed(2)})`}`);
    lines.push(`លេខអ្នកទទួល (Receiver No): ${d.phone}`);
    if (d.customer) lines.push(`ឈ្មោះអ្នកទទួល (Recipient): ${d.customer}`);
    lines.push(`អាសយដ្ឋាន (Address): ${d.location}`);
    lines.push(`ដឹកជញ្ជូនតាម (Delivery): ${d.delivery}`);
    if (d.note) lines.push(`ចំណាំ (Note): ${d.note}`);
    return lines.join('\n');
  }

  window.DesktopActions = {
    openNewOrderModal: () => {
      state.orderSubmitted = false;
      const dStr = fmtOffsetDate(0);
      const prof = getProfileObj();
      const sellerDefault = getDefaultSellerName();
      const access = getDesktopAssistantAccess();
      if (!access.canUse) state.assistantActive = false;
      const sellers = getAllHierarchySellers((state.assistantActive && !access.unrestricted) ? access.allowedCleans : null);
      const stepCard = (id, label, accent) => `
        <div style="padding:8px 6px;border-radius:12px;background:var(--bg-surface);border:1px solid var(--border-subtle);display:flex;flex-direction:column;align-items:center;gap:6px;">
          <span style="font-size:11px;font-weight:800;color:${accent || 'var(--text-primary)'};">${label}</span>
          <div style="display:flex;align-items:center;gap:4px;">
            <button type="button" onclick="DesktopActions.stepQty('${id}',-1)" style="width:24px;height:24px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-primary);font-weight:800;cursor:pointer;">−</button>
            <input id="${id}" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="mono" style="width:30px;text-align:center;font-weight:800;font-size:13px;background:transparent;border:none;color:var(--text-primary);outline:none;">
            <button type="button" onclick="DesktopActions.stepQty('${id}',1)" style="width:24px;height:24px;border-radius:8px;border:1px solid rgba(249,115,22,0.4);background:rgba(249,115,22,0.16);color:var(--orange-text);font-weight:800;cursor:pointer;">+</button>
          </div>
        </div>`;

      showModal('បញ្ចូលកុម្ម៉ង់ថ្មី (Order)', `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <datalist id="desktop-sellers-datalist">
            ${sellers.map(s => `<option value="${ERP.escapeHtml(s.km)}">${ERP.escapeHtml(s.latin || s.leader)}</option>`).join('')}
          </datalist>

          <!-- Top Bar: Quick Date + Assistant (Manager+) -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; border-bottom:1px solid var(--border-subtle);">
            <div style="display:flex; align-items:center; gap:6px;">
              <button type="button" class="filter-pill active" id="do-qday-0" onclick="DesktopActions.setQuickDate('do-date', 0, 'do-qday')">ថ្ងៃនេះ</button>
              <button type="button" class="filter-pill" id="do-qday-1" onclick="DesktopActions.setQuickDate('do-date', -1, 'do-qday')">ម្សិលមិញ</button>
              <input id="do-date" class="erp-input mono" style="width:118px; height:30px; font-size:12px;" value="${dStr}">
            </div>
            ${access.canUse ? `
            <button type="button" class="erp-btn ${state.assistantActive ? 'erp-btn-primary' : ''}" id="do-btn-assistant" onclick="DesktopActions.toggleAssistant()" style="padding:5px 10px; font-size:12px;">
              <i data-lucide="bot"></i> <span>App Assistant: ${state.assistantActive ? 'ON' : 'OFF'}</span>
            </button>` : ''}
          </div>

          <!-- Products Stepper Grid (Mobile Parity: − 0 +) -->
          <div style="padding:12px; border-radius:14px; background:var(--bg-surface-2); border:1px solid var(--border-subtle);">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
              <span style="font-size:12px; font-weight:800; color:var(--text-primary);">📦 ជ្រើសរើសផលិតផល (Emmi $19 · ផ្សេងៗ $24)</span>
              <span id="do-bonus-hint" style="font-size:11.5px; font-weight:700; color:var(--text-muted);">ទិញគ្រប់ ៤ ប្រអប់ ថែមបាន ១ ប្រអប់</span>
            </div>
            <div style="display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px;">
              ${stepCard('do-yl', 'YL')}
              ${stepCard('do-ylp', 'YL+')}
              ${stepCard('do-kn', 'KN')}
              ${stepCard('do-pdo', 'PDO')}
              ${stepCard('do-sgp', 'SG Pro')}
              ${stepCard('do-emmi', 'Emmi ($19)', '#ec4899')}
              ${stepCard('do-free', 'Free ថែម', 'var(--emerald-text)')}
              <div style="padding:8px 8px;border-radius:12px;background:var(--bg-surface);border:1px solid var(--border-subtle);display:flex;flex-direction:column;justify-content:center;gap:4px;">
                <span style="font-size:10.5px;font-weight:700;color:var(--emerald-text);text-align:center;">ប្រអប់ថែម</span>
                <select id="do-free-product" class="erp-input" style="width:100%;height:26px;padding:0 6px;font-size:11.5px;"><option value="YL">YL</option><option value="YL+">YL+</option><option value="KN">KN</option><option value="PDO">PDO</option><option value="Emmi">Emmi</option></select>
              </div>
            </div>
          </div>

          <!-- Customer & Delivery Details -->
          <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:9px;">
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">ឈ្មោះអតិថិជន</label><input id="do-customer" class="erp-input" style="width:100%;" placeholder="ឈ្មោះអ្នកទទួល"></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">លេខទូរសព្ទអ្នកទទួល *</label><input id="do-phone" class="erp-input mono" style="width:100%;" placeholder="0** *** ****"></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">អាសយដ្ឋានដឹកជញ្ជូន *</label><input id="do-location" class="erp-input" style="width:100%;" value="ភ្នំពេញ"></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">អ្នកលក់ (Seller)</label><input id="do-seller" list="desktop-sellers-datalist" class="erp-input" style="width:100%;" value="${ERP.escapeHtml(sellerDefault)}"></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">លេខអ្នកលក់</label><input id="do-seller-phone" class="erp-input mono" style="width:100%;" value="${ERP.escapeHtml(prof.phone || '')}" placeholder="0** *** ***"></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">ថ្នាក់ដឹកនាំ (Team)</label><select id="do-team" class="erp-input" style="width:100%;">${LEADERS.map(l => `<option value="${l}">${l}</option>`).join('')}</select></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">ដឹកជញ្ជូនតាម</label><select id="do-delivery" class="erp-input" style="width:100%;">${DELIVERY_OPTIONS.map(o => `<option value="${o}">${o}</option>`).join('')}</select></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">ស្ថានភាព COD</label><select id="do-cod-status" class="erp-input" style="width:100%;"><option value="Paid">ទូទាត់រួច</option><option value="Pending COD">រង់ចាំលុយ COD</option></select></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">លេខកូដកុម្ម៉ង់</label><input id="do-orderid" class="erp-input mono" style="width:100%;" placeholder="#B501"></div>
          </div>

          <!-- Pricing & Note -->
          <div style="display:grid; grid-template-columns:1.2fr 0.8fr 0.9fr 1.6fr; gap:9px;">
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">តម្លៃលក់សរុប</label><input id="do-total" type="number" step="0.01" oninput="DesktopActions.onQtyChange()" class="erp-input mono" style="width:100%;font-weight:800;" placeholder="0.00"></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">រូបិយប័ណ្ណ</label><select id="do-currency" onchange="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;"><option value="USD">USD ($)</option><option value="THB">THB (฿)</option><option value="KHR">KHR (៛)</option></select></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">ថ្លៃដឹក ($)</label><input id="do-shipfee" type="number" step="0.01" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input mono" style="width:100%;"></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">ចំណាំ (Note)</label><input id="do-note" class="erp-input" style="width:100%;" placeholder="កំណត់ចំណាំ..."></div>
          </div>

          <!-- Live Financial Summary Bar (Mobile Parity) -->
          <div style="display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; padding:11px 12px; border-radius:14px; background:var(--bg-surface-2); border:1px solid var(--border-strong);">
            <div><div style="font-size:11px; color:var(--text-muted);">ប្រអប់សរុប</div><div id="do-sum-boxes" style="font-size:13px; font-weight:800;">0 ប្រអប់</div></div>
            <div><div style="font-size:11px; color:var(--text-muted);">ថ្លៃដើមស្តុក</div><div id="do-sum-stock" class="mono" style="font-size:13.5px; font-weight:800; color:var(--gold-text);">$0.00</div></div>
            <div><div style="font-size:11px; color:var(--text-muted);">ចំណូលលក់</div><div id="do-sum-rev" class="mono" style="font-size:13.5px; font-weight:800;">$0.00</div></div>
            <div><div style="font-size:11px; color:var(--text-muted);">ចំណេញប៉ាន់ស្មាន</div><div id="do-sum-profit" class="mono" style="font-size:13.5px; font-weight:800; color:var(--emerald-text);">+$0.00</div></div>
          </div>

          <!-- Bottom Actions: Submit + Locked Telegram Copy Capsule (Mobile v69.78 Parity) -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding-top:4px;">
            <label style="display:flex; align-items:center; gap:6px; font-size:12px; cursor:pointer; color:var(--text-secondary);"><input type="checkbox" id="do-sync-company" checked> បញ្ជូនទៅក្រុមហ៊ុន (Company Form)</label>
            <div style="display:flex; align-items:center; gap:8px;">
              <button type="button" class="erp-btn" onclick="DesktopActions.closeModal()">បិទ</button>
              <button type="button" id="do-btn-submit" class="erp-btn erp-btn-primary" onclick="DesktopActions.submitOrder()" style="border-radius:999px;padding:8px 18px;font-weight:800;">
                <i data-lucide="send"></i> បញ្ជូនការកុម្ម៉ង់
              </button>
              <button type="button" id="do-btn-copy-tg" onclick="DesktopActions.copyTelegram()" disabled
                      title="សូមចុច «បញ្ជូនការកុម្ម៉ង់» ជាមុនសិន ទើបអាចចម្លងទៅ Telegram បាន"
                      style="position:relative;border-radius:999px;padding:8px 16px;font-weight:800;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-muted);opacity:0.55;cursor:not-allowed;transition:all 0.2s;">
                <i data-lucide="copy" style="width:14px;height:14px;"></i>
                <span>ចម្លង</span>
                <span style="position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:999px;background:#229ED9;border:1.5px dashed rgba(255,255,255,0.85);display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(34,158,217,0.45);">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M21.8 3.2L2.7 10.6c-1.3.5-1.3 1.3-.2 1.6l4.9 1.5 11.4-7.2c.5-.3 1-.1.6.2l-9.2 8.3-.3 4.8c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9L23.3 4.5c.3-1.3-.5-1.9-1.5-1.3z"/></svg>
                </span>
              </button>
            </div>
          </div>
        </div>`);
      updateOrderLiveSummary();
    },
    stepQty: (id, delta) => {
      const el = document.getElementById(id);
      if (!el) return;
      const next = Math.max(0, (parseInt(el.value, 10) || 0) + delta);
      el.value = String(next);
      updateOrderLiveSummary();
    },
    setQuickDate: (inputId, offsetDays, pillPrefix) => {
      const el = document.getElementById(inputId);
      if (el) el.value = fmtOffsetDate(offsetDays);
      const p0 = document.getElementById(pillPrefix + '-0');
      const p1 = document.getElementById(pillPrefix + '-1');
      if (p0) p0.classList.toggle('active', offsetDays === 0);
      if (p1) p1.classList.toggle('active', offsetDays === -1);
    },
    onQtyChange: () => updateOrderLiveSummary(),
    toggleAssistant: () => {
      const access = getDesktopAssistantAccess();
      if (!access.canUse) {
        state.assistantActive = false;
        return;
      }
      state.assistantActive = !state.assistantActive;
      const btn = document.getElementById('do-btn-assistant');
      if (btn) {
        btn.classList.toggle('erp-btn-primary', state.assistantActive);
        btn.querySelector('span').textContent = `App Assistant: ${state.assistantActive ? 'ON (Master Data)' : 'OFF'}`;
      }
      const dl = document.getElementById('desktop-sellers-datalist');
      if (dl) {
        const sellers = getAllHierarchySellers((state.assistantActive && !access.unrestricted) ? access.allowedCleans : null);
        dl.innerHTML = sellers.map(s => `<option value="${ERP.escapeHtml(s.km)}">${ERP.escapeHtml(s.latin || s.leader)}</option>`).join('');
      }
    },
    copyTelegram: () => {
      if (!state.orderSubmitted) {
        if (window.ERP) ERP.showToast('សូមចុច «បញ្ជូនការកុម្ម៉ង់» ជាមុនសិន ទើបអាចចម្លងទៅ Telegram បាន!', 'error');
        return;
      }
      const txt = buildTelegramText(readOrderForm());
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => ERP.showToast('បានចម្លងសារទៅ Telegram រួចរាល់ ✓', 'success'));
    },
    submitOrder: async () => {
      const d = readOrderForm();
      if (state.assistantActive) {
        const access = getDesktopAssistantAccess();
        if (!access.canUse) {
          state.assistantActive = false;
          if (window.ERP) ERP.showToast('⚠️ Apps Assistant អនុញ្ញាតសម្រាប់តែថ្នាក់ Manager និង Director ប៉ុណ្ណោះ!', 'error');
          return;
        }
        if (!access.unrestricted) {
          const sellerClean = cleanPersonName(d.seller);
          if (!sellerClean || !access.allowedCleans || !access.allowedCleans.has(sellerClean)) {
            if (window.ERP) ERP.showToast(`⚠️ សុវត្ថិភាព Apps Assistant៖ Manager អាចបញ្ចូលបានតែសម្រាប់សមាជិកក្នុងក្រុមរបស់ខ្លួន (${access.managerName || 'ក្រុមផ្ទាល់'}) ប៉ុណ្ណោះ!`, 'error');
            return;
          }
        }
      }
      const saleBoxes = d.yl + d.ylp + d.kn + d.pdo + d.emmi + d.sgp;
      if (saleBoxes <= 0 && d.free <= 0) {
        if (window.ERP) ERP.showToast('សូមបញ្ចូលចំនួនប្រអប់យ៉ាងតិច ១ ប្រអប់!', 'error');
        return;
      }
      if (!d.phone) {
        if (window.ERP) ERP.showToast('សូមបញ្ចូលលេខទូរសព្ទអ្នកទទួល!', 'error');
        return;
      }
      const team = isPureEmmi(d) ? 'Bech_Nora_Emmi' : d.team;
      const stockCost = ((d.yl + d.ylp + d.kn + d.pdo + d.sgp) * 24) + (d.emmi * 19);
      const profit = d.revenueUsd - stockCost - d.shipFee;
      const url = state.assistantActive ? BOSTAR_TRACK_WEBHOOK_URL : getScriptUrl();
      const finalNote = [
        state.assistantActive ? '[Apps Assistant]' : '',
        d.free > 0 ? `[Free ${d.freeProduct}:${d.free}]` : '',
        d.currency !== 'USD' ? `[${d.rawRev} ${d.currency}]` : '',
        d.note
      ].filter(Boolean).join(' ');
      const safeSheetId = getSafeWebhookSheetId();
      if (!safeSheetId) {
        if (window.ERP) ERP.showToast('សូមភ្ជាប់ Google Sheet ផ្ទាល់ខ្លួនក្នុងផ្ទាំង «កំណត់» ជាមុនសិន!', 'error');
        return;
      }
      try {
        await fetch(url, {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'addPersonalSale',
            sheetId: safeSheetId,
            orderDate: d.date, seller: d.seller, sellerPhone: d.sellerPhone, orderId: d.orderId,
            customer: d.customer || 'អតិថិជនទូទៅ', phone: d.phone, location: d.location,
            qtyYL: d.yl, qtyYLP: d.ylp, qtyKN: d.kn, qtyPDO: d.pdo, qtyEmmi: d.emmi, qtySG: d.sgp, freeQty: d.free,
            price: d.revenueUsd, totalAmount: d.revenueUsd, shipFee: d.shipFee, delivery: d.delivery,
            codStatus: d.codStatus, stock: stockCost, profit,
            note: finalNote, team
          })
        });
        if (d.syncCompany) {
          const fd = new URLSearchParams();
          fd.append('entry.2053044994', team);
          fd.append('entry.911457463', d.seller);
          fd.append('entry.1277009493', d.phone);
          fd.append('entry.1103563413', d.location);
          fd.append('entry.1292243958', String(d.revenueUsd.toFixed(2)));
          await fetch(COMPANY_FORM_URL, { method: 'POST', mode: 'no-cors', body: fd });
        }
        state.orderSubmitted = true;
        const tgBtn = document.getElementById('do-btn-copy-tg');
        if (tgBtn) {
          tgBtn.disabled = false;
          tgBtn.style.opacity = '1';
          tgBtn.style.cursor = 'pointer';
          tgBtn.style.borderColor = 'rgba(249,115,22,0.5)';
          tgBtn.style.color = 'var(--text-primary)';
        }
        const subBtn = document.getElementById('do-btn-submit');
        if (subBtn) {
          subBtn.innerHTML = '<i data-lucide="check"></i> បានបញ្ជូនរួច ✓';
          if (typeof initLucide === 'function') initLucide();
        }
        if (window.ERP) ERP.showToast('បានបញ្ជូនកុម្ម៉ង់ជោគជ័យ! ឥឡូវអាចចុច «ចម្លង» ទៅ Telegram បានហើយ ✓', 'success');
        if (window.DataService && typeof DataService.fetchData === 'function') {
          setTimeout(() => DataService.fetchData(true, true), 1200);
        }
      } catch (e) {
        if (window.ERP) ERP.showToast('បរាជ័យក្នុងការបញ្ជូន៖ ' + e.message, 'error');
      }
    },
    openNewExpenseModal: () => {
      const dStr = fmtOffsetDate(0);
      showModal('កត់ត្រាចំណាយថ្មី (Expense)', `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; border-bottom:1px solid var(--border-subtle);">
            <div style="display:flex; align-items:center; gap:6px;">
              <button type="button" class="filter-pill active" id="de-qday-0" onclick="DesktopActions.setQuickDate('de-date', 0, 'de-qday')">ថ្ងៃនេះ</button>
              <button type="button" class="filter-pill" id="de-qday-1" onclick="DesktopActions.setQuickDate('de-date', -1, 'de-qday')">ម្សិលមិញ</button>
              <input id="de-date" class="erp-input mono" style="width:118px; height:30px; font-size:12px;" value="${dStr}">
            </div>
            <div style="display:inline-flex;align-items:center;padding:2px;border-radius:999px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);gap:2px;">
              <button type="button" id="de-cur-usd" onclick="DesktopActions.setExpenseCurrency('USD')" style="padding:4px 11px;border-radius:999px;font-size:11px;font-weight:800;cursor:pointer;border:1px solid rgba(249,115,22,0.45);background:rgba(249,115,22,0.18);color:var(--orange-text);">USD ($)</button>
              <button type="button" id="de-cur-khr" onclick="DesktopActions.setExpenseCurrency('KHR')" style="padding:4px 11px;border-radius:999px;font-size:11px;font-weight:800;cursor:pointer;border:1px solid transparent;background:transparent;color:var(--text-muted);">KHR (៛)</button>
              <input type="hidden" id="de-currency" value="USD">
            </div>
          </div>

          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <span style="font-size:11.5px; color:var(--text-muted); margin-right:2px;">រហ័ស៖</span>
            ${QUICK_EXPENSES.map((q, idx) => `<button type="button" class="filter-pill" style="padding:4px 10px; font-size:11.5px;" onclick="DesktopActions.applyQuickExpense(${idx})">${q.label}</button>`).join('')}
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:4px;">ប្រភេទចំណាយ</label><select id="de-category" class="erp-input" style="width:100%;">${EXPENSE_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}</select></div>
            <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:4px;">គណនីបង់ប្រាក់</label><select id="de-account" class="erp-input" style="width:100%;">${EXPENSE_ACCOUNTS.map(a => `<option value="${a}">${a}</option>`).join('')}</select></div>
          </div>

          <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:4px;">ចំនួនទឹកប្រាក់</label><input id="de-amount" type="number" step="0.01" oninput="DesktopActions.onExpenseChange()" class="erp-input mono" style="width:100%; font-size:16px; font-weight:800;" placeholder="0.00"></div>
          <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:4px;">បរិយាយចំណាយ</label><input id="de-desc" class="erp-input" style="width:100%;" placeholder="ឧ. Boost Page, ថ្លៃបាយថ្ងៃត្រង់, ថ្លៃដឹក..."></div>
          <div><label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:4px;">កំណត់ចំណាំ (Note)</label><input id="de-note" class="erp-input" style="width:100%;" placeholder="ព័ត៌មានបន្ថែម..."></div>

          <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 14px; border-radius:12px; background:var(--bg-surface-2); border:1px solid var(--border-subtle);">
            <span style="font-size:12px; color:var(--text-muted);">គិតជាដុល្លារ (USD)៖</span>
            <strong id="de-usd-preview" class="mono" style="font-size:15px; color:var(--rose-text);">$0.00 USD</strong>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:8px; padding-top:4px;">
            <button type="button" class="erp-btn" onclick="DesktopActions.closeModal()">បិទ</button>
            <button type="button" class="erp-btn erp-btn-primary" onclick="DesktopActions.submitExpense()" style="border-radius:999px;padding:8px 18px;font-weight:800;"><i data-lucide="check"></i> រក្សាទុកចំណាយ</button>
          </div>
        </div>`);
    },
    setExpenseCurrency: (curr) => {
      const inp = document.getElementById('de-currency');
      if (inp) inp.value = curr;
      const bUsd = document.getElementById('de-cur-usd');
      const bKhr = document.getElementById('de-cur-khr');
      const isUsd = curr === 'USD';
      if (bUsd) {
        bUsd.style.borderColor = isUsd ? 'rgba(249,115,22,0.45)' : 'transparent';
        bUsd.style.background = isUsd ? 'rgba(249,115,22,0.18)' : 'transparent';
        bUsd.style.color = isUsd ? 'var(--orange-text)' : 'var(--text-muted)';
      }
      if (bKhr) {
        bKhr.style.borderColor = !isUsd ? 'rgba(249,115,22,0.45)' : 'transparent';
        bKhr.style.background = !isUsd ? 'rgba(249,115,22,0.18)' : 'transparent';
        bKhr.style.color = !isUsd ? 'var(--orange-text)' : 'var(--text-muted)';
      }
      updateExpenseLivePreview();
    },
    applyQuickExpense: (idx) => {
      const q = QUICK_EXPENSES[idx];
      if (!q) return;
      const desc = document.getElementById('de-desc');
      const cat = document.getElementById('de-category');
      const acc = document.getElementById('de-account');
      if (desc) desc.value = q.label;
      if (cat) cat.value = q.cat;
      if (acc) acc.value = q.acc;
    },
    onExpenseChange: () => updateExpenseLivePreview(),
    submitExpense: async () => {
      const date = document.getElementById('de-date')?.value || '';
      const category = document.getElementById('de-category')?.value || 'ផ្សេងៗ';
      const account = document.getElementById('de-account')?.value || 'ABA Main (USD)';
      const rawAmt = Number(document.getElementById('de-amount')?.value) || 0;
      const currency = document.getElementById('de-currency')?.value || 'USD';
      const amount = currency === 'KHR' ? Number((rawAmt / KHR_RATE).toFixed(2)) : rawAmt;
      const description = (document.getElementById('de-desc')?.value || '').trim();
      const note = (document.getElementById('de-note')?.value || '').trim();
      if (!description || amount <= 0) { if (window.ERP) ERP.showToast('សូមបំពេញបរិយាយ និងទឹកប្រាក់!', 'error'); return; }
      const fullNote = [account, currency === 'KHR' ? `${Math.round(rawAmt).toLocaleString()} ៛` : '', note].filter(Boolean).join(' · ');
      const safeSheetId = getSafeWebhookSheetId();
      if (!safeSheetId) {
        if (window.ERP) ERP.showToast('សូមភ្ជាប់ Google Sheet ផ្ទាល់ខ្លួនក្នុងផ្ទាំង «កំណត់» ជាមុនសិន!', 'error');
        return;
      }
      try {
        await fetch(getScriptUrl(), {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'addDailyExpense', sheetId: safeSheetId, date, category, account, description, amount, note: fullNote })
        });
        closeModal();
        if (window.ERP) ERP.showToast('បានរក្សាទុកចំណាយជោគជ័យ!', 'success');
        if (window.DataService && typeof DataService.fetchData === 'function') {
          setTimeout(() => DataService.fetchData(true, true), 1200);
        }
      } catch (e) {
        if (window.ERP) ERP.showToast('បរាជ័យ៖ ' + e.message, 'error');
      }
    },
    openEditProfileModal: () => {
      const p = getProfileObj();
      const curPhoto = (p.photo && String(p.photo).trim()) || (p.avatar && p.avatar !== 'bostar-logo.png' ? String(p.avatar).trim() : '');
      const previewSrc = curPhoto || 'assets/profile.png';
      showModal('កែប្រែ Profile ផ្ទាល់ខ្លួន', `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; align-items:center; gap:14px; padding:10px 12px; border-radius:14px; background:var(--surface-2, rgba(255,255,255,0.04)); border:1px solid var(--border-subtle); position:relative;">
            <img id="dp-photo-preview" src="${ERP.escapeHtml(previewSrc)}" onerror="this.src='assets/profile.png'" alt="Profile" style="width:60px; height:60px; border-radius:50%; object-fit:cover; border:2px solid var(--accent-primary, #f97316); flex-shrink:0;">
            <div style="display:flex; flex-direction:column; gap:6px; min-width:0; flex:1;">
              <div style="font-size:12px; font-weight:700; color:var(--text-primary);">រូបភាព Profile ផ្ទាល់ខ្លួន</div>
              <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                <input type="file" id="dp-photo-file" accept="image/*" style="position:absolute; width:1px; height:1px; opacity:0; overflow:hidden; pointer-events:none;" onchange="DesktopActions.handleProfilePhotoFile(this)">
                <label for="dp-photo-file" class="erp-btn erp-btn-primary" style="padding:6px 10px; font-size:11.5px; cursor:pointer; display:inline-flex; align-items:center; gap:6px; margin:0;"><i data-lucide="upload"></i> ជ្រើសរើសរូបពីកុំព្យូទ័រ</label>
                <button type="button" class="erp-btn" style="padding:6px 10px; font-size:11.5px;" onclick="DesktopActions.clearProfilePhoto()"><i data-lucide="trash-2"></i> ដករូប</button>
              </div>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ឈ្មោះពេញ (ខ្មែរ ឬ អង់គ្លេស)</label><input id="dp-name" class="erp-input" style="width:100%;" value="${ERP.escapeHtml(p.name || '')}" placeholder="ឧ. ឈ្មោះសមាជិក"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">តួនាទី (Role)</label><input id="dp-role" class="erp-input" style="width:100%;" value="${ERP.escapeHtml(p.role || p.work || '')}" placeholder="ឧ. Manager / Leader / Member"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">Bostar ID</label><input id="dp-id" class="erp-input mono" style="width:100%;" value="${ERP.escapeHtml(p.memberId || '')}" placeholder="BG-001"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">លេខទូរសព្ទ</label><input id="dp-phone" class="erp-input mono" style="width:100%;" value="${ERP.escapeHtml(p.phone || '')}" placeholder="012 345 678"></div>
          </div>
          <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ឬបិទភ្ជាប់តំណរូបភាព (URL)</label><input id="dp-photo" class="erp-input" style="width:100%;" value="${ERP.escapeHtml(curPhoto.startsWith('data:') ? '' : curPhoto)}" placeholder="https://..." oninput="const pv=document.getElementById('dp-photo-preview'); if(pv && this.value.trim()) pv.src=this.value.trim();"></div>
          <input type="hidden" id="dp-photo-dataurl" value="${curPhoto.startsWith('data:') ? ERP.escapeHtml(curPhoto) : ''}">
          <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:4px;">
            <button type="button" class="erp-btn" onclick="DesktopActions.closeModal()">បិទ</button>
            <button type="button" class="erp-btn erp-btn-primary" onclick="DesktopActions.saveProfile()"><i data-lucide="save"></i> រក្សាទុក Profile</button>
          </div>
        </div>`);
    },
    handleProfilePhotoFile: (input) => {
      const file = input && input.files && input.files[0];
      if (!file) return;
      if (!file.type || !file.type.startsWith('image/')) {
        if (window.ERP) ERP.showToast('សូមជ្រើសរើសឯកសាររូបភាព (JPG / PNG / WebP)!', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const size = 160;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          const hidden = document.getElementById('dp-photo-dataurl');
          const urlInp = document.getElementById('dp-photo');
          const pv = document.getElementById('dp-photo-preview');
          if (hidden) hidden.value = dataUrl;
          if (urlInp) urlInp.value = '';
          if (pv) pv.src = dataUrl;
        };
        img.onerror = () => {
          if (window.ERP) ERP.showToast('មិនអាចអានរូបភាពនេះបានទេ សូមសាករូប JPG/PNG ផ្សេង!', 'error');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    },
    clearProfilePhoto: () => {
      const hidden = document.getElementById('dp-photo-dataurl');
      const urlInp = document.getElementById('dp-photo');
      const pv = document.getElementById('dp-photo-preview');
      if (hidden) hidden.value = '';
      if (urlInp) urlInp.value = '';
      if (pv) pv.src = 'assets/profile.png';
    },
    saveProfile: () => {
      const p = getProfileObj();
      const name = (document.getElementById('dp-name')?.value || '').trim();
      const role = (document.getElementById('dp-role')?.value || '').trim();
      const memberId = (document.getElementById('dp-id')?.value || '').trim();
      const phone = (document.getElementById('dp-phone')?.value || '').trim();
      const urlPhoto = (document.getElementById('dp-photo')?.value || '').trim();
      const dataPhoto = (document.getElementById('dp-photo-dataurl')?.value || '').trim();
      const photo = urlPhoto || dataPhoto || '';
      const updated = { ...p, name: name || p.name || 'សមាជិក Bostar', role: role || p.role || 'BostarGroup', work: role || p.work || '', memberId, phone, photo, avatar: photo || 'bostar-logo.png' };
      const payload = JSON.stringify(updated);
      let saved = false;
      try {
        localStorage.setItem('sd_profile_data', payload);
        saved = true;
      } catch (_) {
        // Evict heavy offline sheet caches and retry saving profile photo
        try {
          localStorage.removeItem('sd_offline_master_data');
          localStorage.removeItem('sd_offline_custom_data');
          localStorage.setItem('sd_profile_data', payload);
          saved = true;
        } catch (err2) {
          if (window.ERP) ERP.showToast('រក្សាទុករូបភាពមិនបាន (Memory ពេញ) — សូមជ្រើសរូបតូចជាងនេះ!', 'error');
        }
      }
      if (!saved) return;
      if (typeof window.syncDesktopProfileBadge === 'function') window.syncDesktopProfileBadge();
      if (typeof window.syncDesktopSidebarByRole === 'function') window.syncDesktopSidebarByRole();
      closeModal();
      if (window.ERP) ERP.showToast('បានរក្សាទុក Profile ជោគជ័យ!', 'success');
      if (typeof renderCurrentView === 'function') renderCurrentView();
    },
    openThaiCodModal: () => {
      const list = (DataService.data && Array.isArray(DataService.data.pendingCodReceivables)) ? DataService.data.pendingCodReceivables : [];
      showModal(`តារាង Thai COD & Pending (${list.length})`, list.length === 0 ? '<p>មិនមានប្រាក់ COD រង់ចាំទេ</p>' : `
        <table style="width:100%; border-collapse:collapse; font-size:0.85rem;">
          <thead><tr style="border-bottom:1px solid var(--border-strong); text-align:left;"><th style="padding:6px;">ក្រុមហ៊ុន</th><th style="padding:6px;">អតិថិជន</th><th style="padding:6px; text-align:right;">ទឹកប្រាក់ ($)</th></tr></thead>
          <tbody>${list.map(x => `<tr style="border-bottom:1px solid var(--border-subtle);"><td style="padding:6px;">${x.carrier || 'COD'}</td><td style="padding:6px;">${x.customer || ''}</td><td style="padding:6px; text-align:right; font-weight:700;">$${Number(x.amount || 0).toFixed(2)}</td></tr>`).join('')}</tbody>
        </table>`);
    },
    openBankDetailModal: () => {
      const banks = (DataService.data && DataService.data.bank && Array.isArray(DataService.data.bank.accounts)) ? DataService.data.bank.accounts : [];
      showModal(`សមតុល្យធនាគារ & សាច់ប្រាក់ (${banks.length})`, banks.length === 0 ? '<p>មិនមានទិន្នន័យធនាគារទេ</p>' : `
        <div style="display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px;">
          ${banks.map(b => {
            const isKhr = String(b.name || '').includes('(KHR)');
            const valStr = isKhr ? `${Math.round(Number(b.khr || 0)).toLocaleString()} ៛` : `$${Number(b.usd || 0).toFixed(2)}`;
            return `<div class="erp-card" style="padding:12px;"><div style="font-size:12px; color:var(--text-muted);">${b.name}</div><div style="font-size:18px; font-weight:800; color:var(--text-primary);">${valStr}</div></div>`;
          }).join('')}
        </div>`);
    },
    closeModal
  };
})();
