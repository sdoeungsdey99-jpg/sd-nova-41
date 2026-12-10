/**
 * Bostar Desktop ERP — Full Parity Actions & Modals (Nova 4.1 Formulas, Desktop Layout)
 * 1. New Order Modal (Live Stock Cost $24/$19, Profit Calc, Bech_Nora_Emmi auto-routing, App Assistant, Telegram Copy)
 * 2. New Expense Modal (Categories, USD/KHR auto-conversion @ 4,100)
 * 3. Thai COD Schedule & Bank Detail Drilldown Modals
 */
(function () {
  const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwqkRTMiXXrPGzJM1v6s1q3R69iBabUZ6XRWNqfpme7lrQoop-lbZrNXkHuXewpV0eD/exec';
  const BOSTAR_TRACK_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbzGLHc2-bPoKyfjo2jb2Rv2MymxXG7uqvDtgGiv2fQ6FD5Hqz4AbIAUTHrFwGLFqWT-/exec';
  const COMPANY_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSd_hP30dqB-F5gCV44AuxcftgmoDjo5zzkN-NSMiK-1rDEqPQ/formResponse';
  const KHR_RATE = 4100;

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

  const DELIVERY_OPTIONS = [
    'VET (COD)', 'J&T (COD)', 'Grab / ដឹកផ្ទាល់', 'Thai COD', 'ផ្ញើតាមឡាន', 'មកយកផ្ទាល់'
  ];

  const state = {
    assistantActive: false,
    prevTeam: 'Bech_Nora'
  };

  function getDefaultSellerName() {
    try {
      const raw = localStorage.getItem('sd_profile_data');
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.name && p.name !== 'សមាជិក Bostar') return p.name;
      }
    } catch (_) {}
    return 'ស្តី ស្តើង';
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
    return {
      date: v('do-date'),
      orderId: v('do-orderid') || `#${Date.now().toString().slice(-4)}`,
      seller: v('do-seller') || getDefaultSellerName(),
      team: v('do-team') || 'Bech_Nora',
      customer: v('do-customer'),
      phone: v('do-phone'),
      location: v('do-location') || 'ភ្នំពេញ',
      delivery: v('do-delivery') || 'VET (COD)',
      codStatus: v('do-cod-status') || 'Paid',
      yl: n('do-yl'), ylp: n('do-ylp'), kn: n('do-kn'), pdo: n('do-pdo'), emmi: n('do-emmi'), sgp: n('do-sgp'), free: n('do-free'),
      price: n('do-price'),
      shipFee: n('do-shipfee'),
      totalUsd: n('do-total'),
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
    const totalBoxes = saleBoxes + d.free;
    const stockCost = ((d.yl + d.ylp + d.kn + d.pdo + d.sgp) * 24) + (d.emmi * 19);
    const revenue = d.totalUsd > 0 ? d.totalUsd : d.price;
    const profit = revenue - stockCost - d.shipFee;

    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setTxt('do-sum-boxes', `${totalBoxes} ប្រអប់ (${saleBoxes} លក់${d.free > 0 ? ` + ${d.free} Free` : ''})`);
    setTxt('do-sum-stock', `$${stockCost.toFixed(2)}`);
    setTxt('do-sum-rev', `$${revenue.toFixed(2)}`);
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
      '🔔 មានការកុម្មង់ទំនិញថ្មីចូល 🔔', '',
      `🆔 Order Row: ${d.orderId.startsWith('#') ? d.orderId : '#' + d.orderId}`,
      `📦 ចំនួនទិញ (Sale): ${sale} ប្រអប់`,
      `🎁 ប្រអប់ថែម (Bonus): ${d.free} ប្រអប់`,
      `🚚 សរុប(Total): ${sale + d.free} ប្រអប់`, '',
      `▪️ កាលបរិច្ឆេទ(Date): ${d.date}`,
      `▪️ ថ្នាក់ដឹកនាំ(Team): ${team}`,
      `▪️ ឈ្មោះអ្នកលក់: ${d.seller || 'ស្តី ស្តើង'}`
    ];
    if (d.kn > 0) lines.push(`▪️ ផលិតផល(Product) [Kidney Pro]: ${d.kn}`);
    if (d.pdo > 0) lines.push(`▪️ ផលិតផល(Product) [Pro D.O]: ${d.pdo}`);
    if (d.yl > 0) lines.push(`▪️ ផលិតផល(Product) [Yong Liang]: ${d.yl}`);
    if (d.ylp > 0) lines.push(`▪️ ផលិតផល(Product) [Yong Liang Plus]: ${d.ylp}`);
    if (d.emmi > 0) lines.push(`▪️ ផលិតផល(Product) [Emmi]: ${d.emmi}`);
    if (d.sgp > 0) lines.push(`▪️ ផលិតផល(Product) [SG Pro]: ${d.sgp}`);
    if (d.free > 0) lines.push(`🎁 ប្រអប់ថែម (Bonus) [Free]: ${d.free}`);
    lines.push(`▪️ តម្លៃ(Price): ${d.totalUsd || d.price || 0}`);
    lines.push(`▪️ លេខអ្នកទទួល(Receiver No): ${d.phone}`);
    if (d.customer) lines.push(`▪️ ឈ្មោះអ្នកទទួល(Recipient): ${d.customer}`);
    lines.push(`▪️ អាសយដ្ឋាន(Address): ${d.location}`);
    lines.push(`▪️ ដឹកជញ្ជូនតាម(Delivery): ${d.delivery}`);
    if (d.note) lines.push(`▪️ ចំណាំ(Note): ${d.note}`);
    return lines.join('\n');
  }

  window.DesktopActions = {
    openNewOrderModal: () => {
      const today = new Date();
      const dStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
      const sellerDefault = getDefaultSellerName();
      showModal('បញ្ចូលកុម្ម៉ង់ថ្មី (Nova 4.1 Formula)', `
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; border-bottom:1px solid var(--border-subtle);">
            <button type="button" class="erp-btn ${state.assistantActive ? 'erp-btn-primary' : ''}" id="do-btn-assistant" onclick="DesktopActions.toggleAssistant()">
              <i data-lucide="bot"></i> <span>App Assistant: ${state.assistantActive ? 'ON (Master Data)' : 'OFF'}</span>
            </button>
            <button type="button" class="erp-btn" onclick="DesktopActions.copyTelegram()">
              <i data-lucide="copy"></i> Copy សារ Telegram
            </button>
          </div>

          <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:10px;">
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">កាលបរិច្ឆេទ</label><input id="do-date" class="erp-input" style="width:100%;" value="${dStr}"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">លេខកូដកុម្ម៉ង់</label><input id="do-orderid" class="erp-input" style="width:100%;" placeholder="#B501"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ថ្នាក់ដឹកនាំ (Team)</label><select id="do-team" class="erp-input" style="width:100%;">${LEADERS.map(l => `<option value="${l}">${l}</option>`).join('')}</select></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">អ្នកលក់ (Seller)</label><input id="do-seller" class="erp-input" style="width:100%;" value="${sellerDefault}"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ឈ្មោះអតិថិជន</label><input id="do-customer" class="erp-input" style="width:100%;" placeholder="ឈ្មោះអ្នកទទួល"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">លេខទូរសព្ទ</label><input id="do-phone" class="erp-input" style="width:100%;" placeholder="012 345 678"></div>
          </div>

          <div style="padding:12px; border-radius:10px; background:var(--bg-surface-2); border:1px solid var(--border-subtle);">
            <div style="font-size:12px; font-weight:700; color:var(--text-muted); margin-bottom:8px;">ចំនួនប្រអប់ផលិតផល (Emmi $19 · ផ្សេងៗ $24)</div>
            <div style="display:grid; grid-template-columns:repeat(7, minmax(0,1fr)); gap:8px;">
              <div><label style="font-size:11.5px; display:block; margin-bottom:3px;">YL</label><input id="do-yl" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%; text-align:center;"></div>
              <div><label style="font-size:11.5px; display:block; margin-bottom:3px;">YL+</label><input id="do-ylp" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%; text-align:center;"></div>
              <div><label style="font-size:11.5px; display:block; margin-bottom:3px;">KN</label><input id="do-kn" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%; text-align:center;"></div>
              <div><label style="font-size:11.5px; display:block; margin-bottom:3px;">PDO</label><input id="do-pdo" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%; text-align:center;"></div>
              <div><label style="font-size:11.5px; color:#db2777; font-weight:700; display:block; margin-bottom:3px;">Emmi</label><input id="do-emmi" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%; text-align:center;"></div>
              <div><label style="font-size:11.5px; display:block; margin-bottom:3px;">SG</label><input id="do-sgp" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%; text-align:center;"></div>
              <div><label style="font-size:11.5px; color:var(--emerald-text); display:block; margin-bottom:3px;">Free</label><input id="do-free" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%; text-align:center;"></div>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:10px;">
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">តម្លៃលក់សរុប ($)</label><input id="do-total" type="number" step="0.01" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;" placeholder="0.00"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ថ្លៃដឹកជញ្ជូន ($)</label><input id="do-shipfee" type="number" step="0.01" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ស្ថានភាព COD</label><select id="do-cod-status" class="erp-input" style="width:100%;"><option value="Paid">ទូទាត់រួច (Paid)</option><option value="Pending COD">រង់ចាំលុយ (Pending COD)</option></select></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">អាសយដ្ឋាន</label><input id="do-location" class="erp-input" style="width:100%;" value="ភ្នំពេញ"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ដឹកជញ្ជូនតាម</label><select id="do-delivery" class="erp-input" style="width:100%;">${DELIVERY_OPTIONS.map(o => `<option value="${o}">${o}</option>`).join('')}</select></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ចំណាំ (Note)</label><input id="do-note" class="erp-input" style="width:100%;" placeholder="កំណត់ចំណាំ..."></div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; padding:12px; border-radius:10px; background:var(--bg-surface-2); border:1px solid var(--border-strong);">
            <div><div style="font-size:11.5px; color:var(--text-muted);">ប្រអប់សរុប</div><div id="do-sum-boxes" style="font-size:13.5px; font-weight:800;">0 ប្រអប់</div></div>
            <div><div style="font-size:11.5px; color:var(--text-muted);">ថ្លៃដើមស្តុក</div><div id="do-sum-stock" class="mono" style="font-size:14px; font-weight:800; color:var(--gold-text);">$0.00</div></div>
            <div><div style="font-size:11.5px; color:var(--text-muted);">ចំណូលលក់</div><div id="do-sum-rev" class="mono" style="font-size:14px; font-weight:800;">$0.00</div></div>
            <div><div style="font-size:11.5px; color:var(--text-muted);">ចំណេញប៉ាន់ស្មាន</div><div id="do-sum-profit" class="mono" style="font-size:14px; font-weight:800; color:var(--emerald-text);">+$0.00</div></div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <label style="display:flex; align-items:center; gap:6px; font-size:12.5px; cursor:pointer;"><input type="checkbox" id="do-sync-company"> Sync ទៅ Company Form (BostarGroup)</label>
            <div style="display:flex; gap:8px;">
              <button type="button" class="erp-btn" onclick="DesktopActions.closeModal()">បិទ</button>
              <button type="button" class="erp-btn erp-btn-primary" onclick="DesktopActions.submitOrder()"><i data-lucide="check"></i> រក្សាទុកកុម្ម៉ង់</button>
            </div>
          </div>
        </div>`);
      updateOrderLiveSummary();
    },
    onQtyChange: () => updateOrderLiveSummary(),
    toggleAssistant: () => {
      state.assistantActive = !state.assistantActive;
      const btn = document.getElementById('do-btn-assistant');
      if (btn) {
        btn.classList.toggle('erp-btn-primary', state.assistantActive);
        btn.querySelector('span').textContent = `App Assistant: ${state.assistantActive ? 'ON (Master Data)' : 'OFF'}`;
      }
    },
    copyTelegram: () => {
      const txt = buildTelegramText(readOrderForm());
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => ERP.showToast('បាន Copy សារ Telegram រួចរាល់!', 'success'));
    },
    submitOrder: async () => {
      const d = readOrderForm();
      const saleBoxes = d.yl + d.ylp + d.kn + d.pdo + d.emmi + d.sgp;
      if (saleBoxes <= 0 && d.free <= 0) {
        if (window.ERP) ERP.showToast('សូមបញ្ចូលចំនួនប្រអប់យ៉ាងតិច ១ ប្រអប់!', 'error');
        return;
      }
      const team = isPureEmmi(d) ? 'Bech_Nora_Emmi' : d.team;
      const stockCost = ((d.yl + d.ylp + d.kn + d.pdo + d.sgp) * 24) + (d.emmi * 19);
      const revenue = d.totalUsd > 0 ? d.totalUsd : d.price;
      const profit = revenue - stockCost - d.shipFee;
      const url = state.assistantActive ? BOSTAR_TRACK_WEBHOOK_URL : getScriptUrl();
      try {
        await fetch(url, {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'addPersonalSale',
            orderDate: d.date, seller: d.seller, orderId: d.orderId,
            customer: d.customer || 'អតិថិជនទូទៅ', phone: d.phone, location: d.location,
            qtyYL: d.yl, qtyYLP: d.ylp, qtyKN: d.kn, qtyPDO: d.pdo, qtyEmmi: d.emmi, qtySG: d.sgp, freeQty: d.free,
            price: revenue, totalAmount: revenue, shipFee: d.shipFee, delivery: d.delivery,
            codStatus: d.codStatus, stock: stockCost, profit,
            note: state.assistantActive ? `[Apps Assistant] ${d.note}` : d.note,
            team
          })
        });
        if (d.syncCompany) {
          const fd = new URLSearchParams();
          fd.append('entry.2053044994', team);
          fd.append('entry.911457463', d.seller);
          fd.append('entry.1277009493', d.phone);
          fd.append('entry.1103563413', d.location);
          fd.append('entry.1292243958', String(revenue || 0));
          await fetch(COMPANY_FORM_URL, { method: 'POST', mode: 'no-cors', body: fd });
        }
        closeModal();
        if (window.ERP) ERP.showToast('បានបញ្ជូនទិន្នន័យកុម្ម៉ង់ជោគជ័យ!', 'success');
        if (window.DataService && typeof DataService.fetchData === 'function') {
          setTimeout(() => DataService.fetchData(true, true), 1200);
        }
      } catch (e) {
        if (window.ERP) ERP.showToast('បរាជ័យក្នុងការបញ្ជូន៖ ' + e.message, 'error');
      }
    },
    openNewExpenseModal: () => {
      const today = new Date();
      const dStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
      showModal('កត់ត្រាចំណាយថ្មី (Nova 4.1 Formula)', `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">កាលបរិច្ឆេទ</label><input id="de-date" class="erp-input" style="width:100%;" value="${dStr}"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ប្រភេទចំណាយ (Category)</label><select id="de-category" class="erp-input" style="width:100%;">${EXPENSE_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}</select></div>
          </div>
          <div style="display:grid; grid-template-columns:2fr 1fr; gap:10px;">
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">ចំនួនទឹកប្រាក់</label><input id="de-amount" type="number" step="0.01" oninput="DesktopActions.onExpenseChange()" class="erp-input" style="width:100%;" placeholder="0.00"></div>
            <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">រូបិយប័ណ្ណ</label><select id="de-currency" onchange="DesktopActions.onExpenseChange()" class="erp-input" style="width:100%;"><option value="USD">USD ($)</option><option value="KHR">KHR (៛)</option></select></div>
          </div>
          <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">បរិយាយចំណាយ</label><input id="de-desc" class="erp-input" style="width:100%;" placeholder="ឧ. Boost Page, ថ្លៃបាយថ្ងៃត្រង់, ថ្លៃដឹក..."></div>
          <div><label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:4px;">កំណត់ចំណាំ (Note)</label><input id="de-note" class="erp-input" style="width:100%;" placeholder="ព័ត៌មានបន្ថែម..."></div>
          <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; border-radius:10px; background:var(--bg-surface-2); border:1px solid var(--border-subtle);">
            <span style="font-size:12px; color:var(--text-muted);">គិតជាដុល្លារ (USD)៖</span>
            <strong id="de-usd-preview" class="mono" style="font-size:14px; color:var(--rose-text);">$0.00 USD</strong>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="erp-btn" onclick="DesktopActions.closeModal()">បិទ</button>
            <button type="button" class="erp-btn erp-btn-primary" onclick="DesktopActions.submitExpense()"><i data-lucide="check"></i> រក្សាទុកចំណាយ</button>
          </div>
        </div>`);
    },
    onExpenseChange: () => updateExpenseLivePreview(),
    submitExpense: async () => {
      const date = document.getElementById('de-date')?.value || '';
      const category = document.getElementById('de-category')?.value || 'ផ្សេងៗ';
      const rawAmt = Number(document.getElementById('de-amount')?.value) || 0;
      const currency = document.getElementById('de-currency')?.value || 'USD';
      const amount = currency === 'KHR' ? Number((rawAmt / KHR_RATE).toFixed(2)) : rawAmt;
      const description = (document.getElementById('de-desc')?.value || '').trim();
      const note = (document.getElementById('de-note')?.value || '').trim();
      if (!description || amount <= 0) { if (window.ERP) ERP.showToast('សូមបំពេញបរិយាយ និងទឹកប្រាក់!', 'error'); return; }
      try {
        await fetch(getScriptUrl(), {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'addDailyExpense', date, category, description, amount, note: currency === 'KHR' ? `${note ? note + ' · ' : ''}${Math.round(rawAmt).toLocaleString()} ៛` : note })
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
