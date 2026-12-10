/**
 * Bostar Desktop ERP — Full Parity Actions & Modals
 * 1. New Order Modal (+ Bech_Nora_Emmi auto-routing + Scoped App Assistant + Telegram Copy/Parse)
 * 2. New Expense Modal
 * 3. Thai COD Schedule & Bank Detail Drilldown Modals
 */
(function () {
  const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwqkRTMiXXrPGzJM1v6s1q3R69iBabUZ6XRWNqfpme7lrQoop-lbZrNXkHuXewpV0eD/exec';
  const BOSTAR_TRACK_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbzGLHc2-bPoKyfjo2jb2Rv2MymxXG7uqvDtgGiv2fQ6FD5Hqz4AbIAUTHrFwGLFqWT-/exec';
  const COMPANY_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSd_hP30dqB-F5gCV44AuxcftgmoDjo5zzkN-NSMiK-1rDEqPQ/formResponse';

  const LEADERS = [
    'Bech_Nora', 'Bech_Nora_Emmi', 'Sdey_Sdoeung', 'Hou_Yarith', 'Hem_Chanthy',
    'Sroeun_Leanghak', 'Bech_Udom', 'V_Thida', 'V_Thida_Emmi', 'N_Somrith', 'N_Somrith_Emmi'
  ];

  const state = {
    assistantActive: false,
    prevTeam: 'Bech_Nora'
  };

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
      seller: v('do-seller'),
      team: v('do-team') || 'Bech_Nora',
      customer: v('do-customer'),
      phone: v('do-phone'),
      location: v('do-location') || 'ភ្នំពេញ',
      delivery: v('do-delivery') || 'VET (COD)',
      yl: n('do-yl'), ylp: n('do-ylp'), kn: n('do-kn'), pdo: n('do-pdo'), emmi: n('do-emmi'), sgp: n('do-sgp'), free: n('do-free'),
      price: n('do-price'),
      totalUsd: n('do-total'),
      note: v('do-note'),
      syncCompany: Boolean(document.getElementById('do-sync-company')?.checked)
    };
  }

  function syncEmmiTeam() {
    const d = readOrderForm();
    const teamEl = document.getElementById('do-team');
    if (!teamEl) return;
    if (isPureEmmi(d)) {
      if (teamEl.value !== 'Bech_Nora_Emmi') state.prevTeam = teamEl.value || 'Bech_Nora';
      teamEl.value = 'Bech_Nora_Emmi';
    } else if (teamEl.value === 'Bech_Nora_Emmi') {
      teamEl.value = (state.prevTeam && state.prevTeam !== 'Bech_Nora_Emmi') ? state.prevTeam : 'Bech_Nora';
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
    lines.push(`▪️ តម្លៃ(Price): ${d.price || d.totalUsd || 0}`);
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
      showModal('បញ្ចូលកុម្ម៉ង់ថ្មី (Desktop)', `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <button type="button" class="erp-btn ${state.assistantActive ? 'erp-btn-primary' : ''}" id="do-btn-assistant" onclick="DesktopActions.toggleAssistant()">
              <i data-lucide="bot"></i> <span>App Assistant: ${state.assistantActive ? 'ON (Master Data)' : 'OFF'}</span>
            </button>
            <button type="button" class="erp-btn" onclick="DesktopActions.copyTelegram()">
              <i data-lucide="copy"></i> <span>Copy សារ Telegram</span>
            </button>
          </div>
          <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:8px;">
            <div><label style="font-size:11px; color:var(--text-muted);">ថ្ងៃខែ (DD/MM/YYYY)</label><input id="do-date" class="erp-input" style="width:100%;" value="${dStr}"></div>
            <div><label style="font-size:11px; color:var(--text-muted);">Order ID</label><input id="do-orderid" class="erp-input" style="width:100%;" placeholder="#1234"></div>
            <div><label style="font-size:11px; color:var(--text-muted);">ថ្នាក់ដឹកនាំ (Team)</label>
              <select id="do-team" class="erp-input" style="width:100%;">${LEADERS.map(l => `<option value="${l}">${l}</option>`).join('')}</select>
            </div>
            <div><label style="font-size:11px; color:var(--text-muted);">ឈ្មោះអ្នកលក់</label><input id="do-seller" class="erp-input" style="width:100%;" placeholder="ស្តី ស្តើង"></div>
            <div><label style="font-size:11px; color:var(--text-muted);">ឈ្មោះអតិថិជន</label><input id="do-customer" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:11px; color:var(--text-muted);">លេខទូរស័ព្ទ</label><input id="do-phone" class="erp-input" style="width:100%;"></div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(7, minmax(0,1fr)); gap:6px;">
            <div><label style="font-size:11px;">YL</label><input id="do-yl" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:11px;">YL+</label><input id="do-ylp" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:11px;">KN</label><input id="do-kn" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:11px;">PDO</label><input id="do-pdo" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:11px; color:#db2777;">Emmi</label><input id="do-emmi" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:11px;">SG</label><input id="do-sgp" type="number" min="0" value="0" oninput="DesktopActions.onQtyChange()" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:11px;">Free</label><input id="do-free" type="number" min="0" value="0" class="erp-input" style="width:100%;"></div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px;">
            <div><label style="font-size:11px;">ទីតាំង</label><input id="do-location" class="erp-input" style="width:100%;" value="ភ្នំពេញ"></div>
            <div><label style="font-size:11px;">ដឹកជញ្ជូន</label><input id="do-delivery" class="erp-input" style="width:100%;" value="VET (COD)"></div>
            <div><label style="font-size:11px;">តម្លៃ ($ / ប្រាក់)</label><input id="do-price" type="number" value="0" class="erp-input" style="width:100%;"></div>
            <div><label style="font-size:11px;">សរុប ($)</label><input id="do-total" type="number" value="0" class="erp-input" style="width:100%;"></div>
          </div>
          <div><label style="font-size:11px;">ចំណាំ</label><input id="do-note" class="erp-input" style="width:100%;"></div>
          <label style="display:flex; align-items:center; gap:8px; font-size:12px;">
            <input type="checkbox" id="do-sync-company"> បញ្ជូនចូល Google Form ក្រុមហ៊ុន (សូមប្រុងប្រយ័ត្ន — ទិន្នន័យពិត)
          </label>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="erp-btn" onclick="DesktopActions.closeModal()">បិទ</button>
            <button type="button" class="erp-btn erp-btn-primary" onclick="DesktopActions.submitOrder()">រក្សាទុកកុម្ម៉ង់</button>
          </div>
        </div>`);
    },
    onQtyChange: () => syncEmmiTeam(),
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
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => ERP.showToast('បាន Copy សារ Telegram (Bech_Nora_Emmi ready)!', 'success'));
    },
    submitOrder: async () => {
      const d = readOrderForm();
      const team = isPureEmmi(d) ? 'Bech_Nora_Emmi' : d.team;
      const stockCost = ((d.yl + d.ylp + d.kn + d.pdo + d.sgp) * 24) + (d.emmi * 19);
      const url = state.assistantActive ? BOSTAR_TRACK_WEBHOOK_URL : getScriptUrl();
      try {
        await fetch(url, {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'addPersonalSale',
            orderDate: d.date, seller: d.seller, orderId: d.orderId,
            customer: d.customer, phone: d.phone, location: d.location,
            qtyYL: d.yl, qtyYLP: d.ylp, qtyKN: d.kn, qtyPDO: d.pdo, qtyEmmi: d.emmi, qtySG: d.sgp, freeQty: d.free,
            price: d.price, totalAmount: d.totalUsd || d.price, delivery: d.delivery, stock: stockCost,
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
          fd.append('entry.1292243958', String(d.price || d.totalUsd || 0));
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
      showModal('កត់ត្រាចំណាយថ្មី (Desktop)', `
        <div style="display:flex; flex-direction:column; gap:10px;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <div><label style="font-size:11px;">ថ្ងៃខែ</label><input id="de-date" class="erp-input" style="width:100%;" value="${dStr}"></div>
            <div><label style="font-size:11px;">ចំនួនទឹកប្រាក់ ($)</label><input id="de-amount" type="number" step="0.01" class="erp-input" style="width:100%;" placeholder="0.00"></div>
          </div>
          <div><label style="font-size:11px;">បរិយាយ / ប្រភេទចំណាយ</label><input id="de-desc" class="erp-input" style="width:100%;" placeholder="ឧ. Boost Ads, ថ្លៃដឹក..."></div>
          <div><label style="font-size:11px;">ចំណាំ</label><input id="de-note" class="erp-input" style="width:100%;"></div>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="erp-btn" onclick="DesktopActions.closeModal()">បិទ</button>
            <button type="button" class="erp-btn erp-btn-primary" onclick="DesktopActions.submitExpense()">រក្សាទុកចំណាយ</button>
          </div>
        </div>`);
    },
    submitExpense: async () => {
      const date = document.getElementById('de-date')?.value || '';
      const amount = Number(document.getElementById('de-amount')?.value) || 0;
      const description = document.getElementById('de-desc')?.value || '';
      const note = document.getElementById('de-note')?.value || '';
      if (!description || amount <= 0) { if (window.ERP) ERP.showToast('សូមបំពេញបរិយាយ និងទឹកប្រាក់!', 'error'); return; }
      try {
        await fetch(getScriptUrl(), {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'addDailyExpense', date, description, amount, note })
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
