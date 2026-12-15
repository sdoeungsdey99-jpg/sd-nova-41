/**
 * SD Nova 4.1 — Shared Supabase Data, CRUD, Edit/Delete Modals & Sheet Sync
 * Shared across Mobile (index.html) and Desktop (desktop/index.html)
 */
(function (global) {
  'use strict';

  const MASTER_DATA_SHEET_ID = '1yTLq_EepGZfxv_lR8cmTeWWVULgP6ADUkB6uZX2eNA4';

  function getClient() {
    return global.SDSupabase ? global.SDSupabase.getClient() : null;
  }

  function getMember() {
    return global.SDSupabase ? global.SDSupabase.getMember() : null;
  }

  function isAdminOrDirector() {
    return global.SDSupabase ? global.SDSupabase.isAdminOrDirector() : false;
  }

  function isApprovedUser() {
    const m = getMember();
    return Boolean(m && m.approval_status === 'approved' && m.is_active);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isLightMode() {
    return document.body.classList.contains('light-theme') ||
      document.documentElement.classList.contains('light-theme') ||
      document.body.classList.contains('light-mode') ||
      document.documentElement.classList.contains('light-mode') ||
      localStorage.getItem('sd_theme') === 'light';
  }

  function toast(msg, type) {
    if (typeof global.showToastNotification === 'function') {
      global.showToastNotification(msg, type);
      return;
    }
    console.log('[SDSupabaseData]', msg);
  }

  function isoToDDMMYYYY(iso) {
    if (!iso) return '';
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return iso;
    return `${m[3]}/${m[2]}/${m[1]}`;
  }

  function normKhmerName(s) {
    return String(s || '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/្ត/g, '្ដ')
      .replace(/^(លោកគ្រូ|អ្នកគ្រូ|លោក|កញ្ញា)\s+/g, '')
      .trim()
      .toLowerCase();
  }

  const OFFICIAL_COD_STATUSES = [
    'បានដាក់ការកុម្ម៉ង់',
    'បានរៀបចំ',
    'ដល់អតិថិជន 1st',
    'ដល់អតិថិជន 2nd',
    'ដល់អតិថិជន 3rd',
    'បានទូទាត់',
    'មិនទាន់ទូទាត់',
    'សុំ Canceled',
    'ហ្វ្រី (Free)'
  ];

  async function logAudit(action, tableName, recordId, oldData, newData) {
    const client = getClient();
    const m = getMember();
    if (!client || !m) return;
    try {
      await client.from('audit_logs').insert({
        actor_code: m.member_code,
        action,
        table_name: tableName,
        record_id: recordId || null,
        old_data: oldData || null,
        new_data: newData || null
      });
    } catch (_) {}
  }

  // ==========================================
  // 1. READ (Paginated fast JSON from Supabase)
  // ==========================================
  async function fetchAllPaginated(table, buildQueryFn, pageSize = 1000) {
    const client = getClient();
    if (!client) return [];
    let q0 = client.from(table).select('*', { count: 'exact' });
    if (typeof buildQueryFn === 'function') q0 = buildQueryFn(q0);
    const { data: firstPage, error: firstErr, count } = await q0.range(0, pageSize - 1);
    if (firstErr) throw firstErr;
    if (!firstPage || firstPage.length === 0) return [];
    if (firstPage.length < pageSize || !count || count <= pageSize) return firstPage;

    const pagePromises = [];
    for (let offset = pageSize; offset < count; offset += pageSize) {
      let qPage = client.from(table).select('*');
      if (typeof buildQueryFn === 'function') qPage = buildQueryFn(qPage);
      pagePromises.push(qPage.range(offset, offset + pageSize - 1));
    }
    const results = await Promise.all(pagePromises);
    let all = firstPage.slice();
    for (const res of results) {
      if (res.error) throw res.error;
      if (Array.isArray(res.data) && res.data.length > 0) {
        all = all.concat(res.data);
      }
    }
    return all;
  }

  function mapDbOrderToApp(row) {
    const qtyYL = Number(row.qty_yl || 0);
    const qtyYLP = Number(row.qty_ylp || 0);
    const qtyKN = Number(row.qty_kn || 0);
    const qtyPDO = Number(row.qty_pdo || 0);
    const qtyEmmi = Number(row.qty_emmi || 0);
    const qtySG = Number(row.qty_sgp || 0);
    const freeQty = Number(row.free_qty || 0);
    const sumQty = qtyYL + qtyYLP + qtyKN + qtyPDO + qtyEmmi + qtySG + freeQty;

    const noteStr = String(row.note || '');
    const stockCost = Number(row.stock_cost || 0);
    const shipFee = Number(row.shipping_fee || 0);
    const totalAmount = Number(row.total_amount || 0);
    const profit = Number(row.profit != null ? row.profit : Math.max(0, totalAmount - stockCost - shipFee));

    const isReward = noteStr.includes('លក់រង្វាន់');
    const isReturn = noteStr.includes('លក់អីវ៉ាន់ត្រឡប់') || (noteStr.includes('ត្រឡប់') && stockCost === 0 && profit > 0);

    let totalBoxes = Number(row.total_boxes != null ? row.total_boxes : sumQty) || sumQty;
    if (totalBoxes === 0 && (isReward || isReturn)) {
      const mBox = noteStr.match(/(\d+)\s*ប្រអប់/);
      if (mBox) totalBoxes = parseInt(mBox[1], 10) || 0;
    }

    const prodParts = [];
    if (isReward) {
      prodParts.push(totalBoxes > 0 ? `លក់រង្វាន់ (${totalBoxes})` : 'លក់រង្វាន់');
    } else if (isReturn) {
      prodParts.push(totalBoxes > 0 ? `លក់អីវ៉ាន់ត្រឡប់ (${totalBoxes})` : 'លក់អីវ៉ាន់ត្រឡប់');
    } else {
      if (qtySG > 0) prodParts.push(qtySG > 1 ? `SG Pro (${qtySG})` : 'SG Pro');
      if (qtyEmmi > 0) prodParts.push(qtyEmmi > 1 ? `Emmi (${qtyEmmi})` : 'Emmi');
      if (qtyKN > 0) prodParts.push(qtyKN > 1 ? `KN (${qtyKN})` : 'KN');
      if (qtyPDO > 0) prodParts.push(qtyPDO > 1 ? `PDO (${qtyPDO})` : 'PDO');
      if (qtyYL > 0) prodParts.push(qtyYL > 1 ? `YL (${qtyYL})` : 'YL');
      if (qtyYLP > 0) prodParts.push(qtyYLP > 1 ? `YLP (${qtyYLP})` : 'YLP');
      if (freeQty > 0) prodParts.push(`Free (${freeQty})`);
    }
    const product = prodParts.join(', ') || 'ទំនិញ';

    const locStr = String(row.location || '');
    const isThai = locStr.includes('ថៃ') || /thai|bangkok|chonburi|rayong|[\u0E00-\u0E7F]/i.test(locStr);
    const delivMatch = noteStr.match(/\[ដឹក:\s*([^\]]+)\]/);
    const deliveryMethod = delivMatch ? delivMatch[1].trim() : (isThai ? 'Thai ✅COD' : '');

    return {
      id: row.id,
      _supabaseId: row.id,
      _saleType: row.sale_type || 'company',
      _legacyRowNo: row.legacy_row_no,
      _updatedBy: row.updated_by || '',
      sheetRow: row.legacy_row_no || '',
      no: row.legacy_row_no || '',
      recordId: row.external_order_id || ('REC-' + (row.legacy_row_no || String(row.id || '').slice(0, 6))),
      orderId: row.external_order_id || '',
      date: isoToDDMMYYYY(row.order_date),
      isoDate: row.order_date,
      cycleNum: row.cycle_num,
      seller: row.seller_code || '',
      sellerCode: row.seller_code || '',
      leaderCode: row.leader_code || '',
      customer: row.customer_name || '',
      phone: row.phone || '',
      location: locStr,
      orderType: isReward ? 'reward' : (isReturn ? 'return' : 'standard'),
      rewardQty: isReward ? totalBoxes : 0,
      isReward,
      isReturn,
      qtyYL,
      qtyYLP,
      qtyKN,
      qtyPDO,
      qtyEmmi,
      qtySG,
      qtySGP: qtySG,
      freeQty,
      totalBoxes,
      totalBoxQty: totalBoxes,
      product,
      price: totalAmount,
      thaiBaht: 0,
      riel: 0,
      currencyType: 'USD',
      totalAmount,
      stock: stockCost,
      stockCost,
      shipFee,
      shippingFee: shipFee,
      delivery: deliveryMethod,
      deliveryMethod,
      profit,
      codStatus: row.cod_status || 'បានដាក់ការកុម្ម៉ង់',
      note: noteStr,
      source: row.source || 'app'
    };
  }

  function mapDbExpenseToApp(row) {
    return {
      id: row.id,
      _supabaseId: row.id,
      _legacyRowNo: row.legacy_row_no,
      date: isoToDDMMYYYY(row.expense_date),
      isoDate: row.expense_date,
      time: row.expense_time || '',
      memberCode: row.member_code,
      description: row.description || '',
      category: row.category || 'ផ្សេងៗ',
      currency: row.currency || 'USD',
      amountOriginal: Number(row.amount_original || row.amount_usd || 0),
      amount: Number(row.amount_usd || 0),
      note: row.note || ''
    };
  }

  async function fetchOrders(opts = {}) {
    const rows = await fetchAllPaginated('orders', (q) => {
      if (opts.saleType) q = q.eq('sale_type', opts.saleType);
      if (opts.fromDate) q = q.gte('order_date', opts.fromDate);
      if (opts.toDate) q = q.lte('order_date', opts.toDate);
      return q.order('order_date', { ascending: false }).order('legacy_row_no', { ascending: false, nullsFirst: false });
    });
    return rows.map(mapDbOrderToApp);
  }

  async function fetchExpenses(opts = {}) {
    const rows = await fetchAllPaginated('expenses', (q) => {
      if (opts.year) {
        q = q.gte('expense_date', `${opts.year}-01-01`).lte('expense_date', `${opts.year}-12-31`);
      }
      return q.order('expense_date', { ascending: false }).order('legacy_row_no', { ascending: false, nullsFirst: false });
    });
    return rows.map(mapDbExpenseToApp);
  }

  async function fetchMaxBostarOrderNum() {
    const client = getClient();
    if (!client || !isApprovedUser()) return 0;
    try {
      const { data, error } = await client
        .from('orders')
        .select('external_order_id')
        .ilike('external_order_id', '%B%')
        .order('order_date', { ascending: false })
        .limit(500);
      if (error || !Array.isArray(data)) return 0;
      let maxN = 0;
      for (let i = 0; i < data.length; i++) {
        const raw = String((data[i] && data[i].external_order_id) || '').trim();
        const m = raw.match(/^#?B(\d+)$/i);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxN) maxN = n;
        }
      }
      return maxN;
    } catch (_) {
      return 0;
    }
  }

  async function fetchMembers() {
    const client = getClient();
    if (!client) return [];
    const { data, error } = await client
      .from('members')
      .select('id, member_code, full_name, email, role, leader_code, is_active, approval_status, last_seen_at')
      .order('full_name', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  // ==========================================
  // 2. CRUD (Orders, Expenses, Members)
  // ==========================================
  async function createOrder(payload) {
    const client = getClient();
    const m = getMember();
    if (!client || !m) throw new Error('សូម Login គណនី Supabase ជាមុនសិន');

    const isoDate = payload.order_date || new Date().toISOString().slice(0, 10);
    const day = parseInt(isoDate.split('-')[2] || '1', 10);
    const cycleNum = Math.min(8, Math.max(1, Math.floor((day - 1) / 4) + 1));

    const row = {
      order_date: isoDate,
      cycle_num: payload.cycle_num || cycleNum,
      external_order_id: payload.external_order_id || null,
      seller_code: payload.seller_code || m.full_name,
      leader_code: payload.leader_code || m.leader_code || null,
      customer_name: payload.customer_name || null,
      phone: payload.phone || null,
      location: payload.location || null,
      qty_yl: Number(payload.qty_yl || 0),
      qty_ylp: Number(payload.qty_ylp || 0),
      qty_kn: Number(payload.qty_kn || 0),
      qty_pdo: Number(payload.qty_pdo || 0),
      qty_emmi: Number(payload.qty_emmi || 0),
      qty_sgp: Number(payload.qty_sgp || 0),
      free_qty: Number(payload.free_qty || 0),
      total_amount: Number(payload.total_amount || 0),
      stock_cost: Number(payload.stock_cost || 0),
      shipping_fee: Number(payload.shipping_fee || 0),
      profit: Number(payload.profit || 0),
      cod_status: payload.cod_status || 'បានដាក់ការកុម្ម៉ង់',
      note: payload.note || null,
      sale_type: payload.sale_type || 'personal',
      source: 'app',
      updated_by: m.member_code
    };
    if (payload.legacy_row_no != null && Number(payload.legacy_row_no) > 0) {
      row.legacy_row_no = Number(payload.legacy_row_no);
    }

    const { data, error } = await client.from('orders').insert(row).select('*').single();
    if (error) throw error;
    await logAudit('INSERT', 'orders', data.id, null, row);
    return mapDbOrderToApp(data);
  }

  async function updateOrder(orderId, patch, oldSnapshot) {
    const client = getClient();
    const m = getMember();
    if (!client || !m) throw new Error('សូម Login គណនី Supabase ជាមុនសិន');

    const cleanPatch = Object.assign({}, patch, { updated_by: m.member_code });
    const { data, error } = await client.from('orders').update(cleanPatch).eq('id', orderId).select('*').single();
    if (error) throw error;
    await logAudit('UPDATE', 'orders', orderId, oldSnapshot || null, cleanPatch);
    return mapDbOrderToApp(data);
  }

  async function deleteOrder(orderId, oldSnapshot) {
    const client = getClient();
    const m = getMember();
    if (!client || !m) throw new Error('សូម Login គណនី Supabase ជាមុនសិន');

    const { error } = await client.from('orders').delete().eq('id', orderId);
    if (error) throw error;
    await logAudit('DELETE', 'orders', orderId, oldSnapshot || null, null);
    return true;
  }

  async function createExpense(payload) {
    const client = getClient();
    const m = getMember();
    if (!client || !m) throw new Error('សូម Login គណនី Supabase ជាមុនសិន');

    const row = {
      expense_date: payload.expense_date || new Date().toISOString().slice(0, 10),
      expense_time: payload.expense_time || new Date().toTimeString().slice(0, 5),
      member_code: m.member_code,
      description: (payload.description || '').trim() || '-',
      category: (payload.category || '').trim() || 'ហូបចុក & ប្រចាំថ្ងៃ',
      currency: payload.currency || 'USD',
      amount_original: Number(payload.amount_original || payload.amount_usd || 0),
      amount_usd: Number(payload.amount_usd || 0),
      note: payload.note || null
    };

    const { data, error } = await client.from('expenses').insert(row).select('*').single();
    if (error) throw error;
    await logAudit('INSERT', 'expenses', data.id, null, { description: row.description, amount_usd: row.amount_usd });
    return mapDbExpenseToApp(data);
  }

  async function updateExpense(expenseId, patch, oldSnapshot) {
    const client = getClient();
    const m = getMember();
    if (!client || !m) throw new Error('សូម Login គណនី Supabase ជាមុនសិន');

    const { data, error } = await client.from('expenses').update(patch).eq('id', expenseId).select('*').single();
    if (error) throw error;
    await logAudit('UPDATE', 'expenses', expenseId, oldSnapshot || null, patch);
    return mapDbExpenseToApp(data);
  }

  async function deleteExpense(expenseId, oldSnapshot) {
    const client = getClient();
    const m = getMember();
    if (!client || !m) throw new Error('សូម Login គណនី Supabase ជាមុនសិន');

    const { error } = await client.from('expenses').delete().eq('id', expenseId);
    if (error) throw error;
    await logAudit('DELETE', 'expenses', expenseId, oldSnapshot || null, null);
    return true;
  }

  // ==========================================
  // 3. ADMIN SHEET SYNC (Button, No Apps Script!)
  // ==========================================
  function parseCSVLineSafe(text) {
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(cur); cur = ''; }
        else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
        else if (ch !== '\r') cur += ch;
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur);
      rows.push(row);
    }
    return rows;
  }

  function parseSheetNum(val) {
    if (val == null) return 0;
    let t = String(val).replace(/[$\s]/g, '').trim();
    if (!t || t.startsWith('#')) return 0;
    if (t.includes(',') && t.includes('.')) t = t.replace(/,/g, '');
    else if (t.includes(',')) {
      const p = t.split(',');
      t = p[p.length - 1].length === 2 ? t.replace(',', '.') : t.replace(/,/g, '');
    }
    const n = parseFloat(t);
    return isNaN(n) ? 0 : Math.round(n * 100) / 100;
  }

  function parseSheetDate(val) {
    const s = String(val || '').trim();
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return null;
    const d = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const y = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return {
      iso: `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d
    };
  }

  async function syncNewOrdersFromMasterSheet() {
    if (!isAdminOrDirector()) throw new Error('មុខងារនេះសម្រាប់ Admin / Director ប៉ុណ្ណោះ');
    const client = getClient();
    if (!client) throw new Error('Supabase មិនទាន់ភ្ជាប់');

    // 1. Get current max legacy_row_no
    const { data: maxData, error: maxErr } = await client
      .from('orders')
      .select('legacy_row_no')
      .not('legacy_row_no', 'is', null)
      .order('legacy_row_no', { ascending: false })
      .limit(1);
    if (maxErr) throw maxErr;
    const maxRow = (maxData && maxData[0] && maxData[0].legacy_row_no) ? Number(maxData[0].legacy_row_no) : 0;

    // 2. Fetch Master Data CSV with headers=0
    const url = `https://docs.google.com/spreadsheets/d/${MASTER_DATA_SHEET_ID}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent('Master Data')}&_t=${Date.now()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('មិនអាចទាញទិន្នន័យក្រុមហ៊ុនបានទេ');
    const csvText = await res.text();
    const rows = parseCSVLineSafe(csvText);

    // Build leader lookup from members
    const members = await fetchMembers();
    const leaderBySeller = {};
    members.forEach((m) => {
      if (m.full_name) leaderBySeller[m.full_name.trim()] = m.leader_code || null;
      if (m.member_code) leaderBySeller[m.member_code.trim()] = m.leader_code || null;
    });

    const newRows = [];
    for (let idx = 1; idx < rows.length; idx++) {
      if (idx <= maxRow) continue;
      const r = rows[idx];
      if (!r || r.length < 16) continue;
      const dt = parseSheetDate(r[0]);
      if (!dt || dt.iso < '2025-01-01') continue;
      const seller = (r[3] || '').trim();
      const colEOrderId = (r[4] || '').trim();
      const fallbackRecId = (r[25] || '').trim();
      newRows.push({
        legacy_row_no: idx,
        external_order_id: colEOrderId || fallbackRecId || null,
        order_date: dt.iso,
        cycle_num: Math.min(8, Math.max(1, Math.floor((dt.day - 1) / 4) + 1)),
        seller_code: seller || 'Unknown',
        leader_code: leaderBySeller[seller] || null,
        customer_name: (r[2] || '').trim() || null,
        phone: (r[6] || '').trim() || null,
        location: (r[5] || '').trim() || null,
        qty_yl: Math.max(0, parseInt(r[7] || '0', 10) || 0),
        qty_ylp: Math.max(0, parseInt(r[8] || '0', 10) || 0),
        qty_kn: Math.max(0, parseInt(r[9] || '0', 10) || 0),
        qty_pdo: Math.max(0, parseInt(r[10] || '0', 10) || 0),
        qty_emmi: Math.max(0, parseInt(r[11] || '0', 10) || 0),
        qty_sgp: Math.max(0, parseInt(r[12] || '0', 10) || 0),
        free_qty: Math.max(0, parseInt(r[13] || '0', 10) || 0),
        total_amount: parseSheetNum(r[15]),
        shipping_fee: parseSheetNum(r[16]),
        cod_status: (r[18] || '').trim() || 'បានដាក់ការកុម្ម៉ង់',
        stock_cost: parseSheetNum(r[19]),
        profit: parseSheetNum(r[21]),
        note: (r[22] || '').trim() || null,
        sale_type: 'company',
        source: 'google_sheet_sync'
      });
    }

    if (newRows.length === 0) {
      return { synced: 0, maxRow };
    }

    for (let i = 0; i < newRows.length; i += 200) {
      const chunk = newRows.slice(i, i + 200);
      const { error: upErr } = await client.from('orders').upsert(chunk, { onConflict: 'legacy_row_no' });
      if (upErr) throw upErr;
    }

    await logAudit('INSERT', 'orders', null, null, { action: 'sheet_sync', synced_count: newRows.length, from_row: maxRow + 1 });
    return { synced: newRows.length, maxRow: maxRow + newRows.length };
  }

  // ==========================================
  // 4. UNIVERSAL iOS EDIT / DELETE MODALS
  // ==========================================
  function ensureEditModals() {
    if (document.getElementById('sd-sb-expense-edit-modal')) return;
    const div = document.createElement('div');
    div.innerHTML = `
      <div id="sd-sb-expense-edit-modal" class="hidden" style="position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,0.6);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font-family:'Kantumruy Pro','Plus Jakarta Sans',sans-serif;">
        <div id="sd-sb-exp-card" style="width:100%;max-width:360px;border-radius:24px;overflow:hidden;border:1px solid rgba(148,163,184,0.18);box-shadow:0 24px 50px -12px rgba(0,0,0,0.45);">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid rgba(148,163,184,0.16);">
            <div style="display:flex;align-items:center;gap:9px;min-width:0;">
              <div style="width:32px;height:32px;border-radius:10px;background:rgba(244,63,94,0.16);color:#f43f5e;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">✎</div>
              <div style="min-width:0;">
                <div style="font-size:13.5px;font-weight:800;line-height:1.25;">កែប្រែចំណាយ</div>
                <div style="font-size:10.5px;opacity:0.65;line-height:1.25;margin-top:1px;">កែសម្រួលរហ័ស & ឯកជន</div>
              </div>
            </div>
            <button type="button" id="sd-sb-exp-close" title="បិទ" style="width:30px;height:30px;border-radius:10px;border:1px solid rgba(148,163,184,0.2);background:rgba(148,163,184,0.1);color:inherit;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;">✕</button>
          </div>
          <form id="sd-sb-exp-form" style="padding:14px;display:flex;flex-direction:column;gap:10px;">
            <input type="hidden" id="sd-sb-exp-id" />
            <input type="hidden" id="sd-sb-exp-curr" value="USD" />
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div>
                <label style="display:block;font-size:10.5px;font-weight:700;opacity:0.75;margin-bottom:4px;">ថ្ងៃខែ</label>
                <input id="sd-sb-exp-date" type="date" required style="width:100%;height:38px;padding:0 10px;border-radius:11px;border:1px solid rgba(148,163,184,0.25);background:transparent;color:inherit;font-size:12.5px;font-family:inherit;outline:none;box-sizing:border-box;" />
              </div>
              <div>
                <label style="display:block;font-size:10.5px;font-weight:700;opacity:0.75;margin-bottom:4px;">ចំនួនទឹកប្រាក់</label>
                <div style="position:relative;display:flex;align-items:center;">
                  <input id="sd-sb-exp-amount" type="number" step="any" min="0" required style="width:100%;height:38px;padding:0 68px 0 11px;border-radius:11px;border:1px solid rgba(148,163,184,0.25);background:transparent;color:inherit;font-size:13px;font-weight:700;font-family:monospace;outline:none;box-sizing:border-box;" />
                  <div style="position:absolute;right:4px;display:flex;background:rgba(148,163,184,0.16);border-radius:8px;padding:2px;gap:2px;">
                    <button type="button" id="sd-sb-curr-usd" style="padding:3px 8px;border-radius:6px;border:0;font-size:11px;font-weight:800;cursor:pointer;background:#f43f5e;color:#fff;">$</button>
                    <button type="button" id="sd-sb-curr-khr" style="padding:3px 8px;border-radius:6px;border:0;font-size:11px;font-weight:800;cursor:pointer;background:transparent;color:inherit;">៛</button>
                  </div>
                </div>
              </div>
            </div>
            <div>
              <label style="display:block;font-size:10.5px;font-weight:700;opacity:0.75;margin-bottom:4px;">បរិយាយចំណាយ</label>
              <input id="sd-sb-exp-desc" type="text" required style="width:100%;padding:8px 11px;border-radius:11px;border:1px solid rgba(148,163,184,0.25);background:transparent;color:inherit;font-size:12.5px;font-family:inherit;outline:none;" />
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div>
                <label style="display:block;font-size:10.5px;font-weight:700;opacity:0.75;margin-bottom:4px;">ប្រភេទ</label>
                <select id="sd-sb-exp-cat" style="width:100%;padding:8px 9px;border-radius:11px;border:1px solid rgba(148,163,184,0.25);background:transparent;color:inherit;font-size:11.5px;font-family:inherit;outline:none;">
                  <option value="ហូបចុក & ប្រចាំថ្ងៃ">ហូបចុក & ប្រចាំថ្ងៃ</option>
                  <option value="ចំណាយថេរ">ចំណាយថេរ</option>
                  <option value="កម្សាន្ត & ចំណង់">កម្សាន្ត & ចំណង់</option>
                  <option value="សុខភាព & ថែទាំ">សុខភាព & ថែទាំ</option>
                  <option value="សង្គ្រោះបន្ទាន់ & ធម៌ទាន">សង្គ្រោះបន្ទាន់ & ធម៌ទាន</option>
                  <option value="ផ្សេងៗ">ផ្សេងៗ</option>
                </select>
              </div>
              <div>
                <label style="display:block;font-size:10.5px;font-weight:700;opacity:0.75;margin-bottom:4px;">កំណត់សម្គាល់</label>
                <input id="sd-sb-exp-note" type="text" placeholder="ស្រេចចិត្ត" style="width:100%;padding:8px 10px;border-radius:11px;border:1px solid rgba(148,163,184,0.25);background:transparent;color:inherit;font-size:12px;font-family:inherit;outline:none;" />
              </div>
            </div>
            <div style="display:grid;grid-template-columns:96px 1fr;gap:8px;padding-top:4px;">
              <button type="button" id="sd-sb-exp-delete" style="padding:9px 10px;border-radius:12px;border:1px solid rgba(244,63,94,0.3);background:rgba(244,63,94,0.12);color:#f43f5e;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;">លុប</button>
              <button type="submit" id="sd-sb-exp-save" style="padding:9px 14px;border-radius:12px;border:0;background:linear-gradient(135deg,#f43f5e,#f97316);color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit;box-shadow:0 6px 16px rgba(244,63,94,0.28);">រក្សាទុក</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(div);
    const modalEl = document.getElementById('sd-sb-expense-edit-modal');
    modalEl.onclick = (e) => {
      if (e.target === modalEl) { modalEl.classList.add('hidden'); modalEl.style.display = 'none'; }
    };
    document.getElementById('sd-sb-exp-close').onclick = () => {
      modalEl.classList.add('hidden'); modalEl.style.display = 'none';
    };
    const setExpCurr = (curr) => {
      document.getElementById('sd-sb-exp-curr').value = curr;
      const bUsd = document.getElementById('sd-sb-curr-usd');
      const bKhr = document.getElementById('sd-sb-curr-khr');
      if (curr === 'KHR') {
        bKhr.style.background = '#f43f5e'; bKhr.style.color = '#fff';
        bUsd.style.background = 'transparent'; bUsd.style.color = 'inherit';
      } else {
        bUsd.style.background = '#f43f5e'; bUsd.style.color = '#fff';
        bKhr.style.background = 'transparent'; bKhr.style.color = 'inherit';
      }
    };
    document.getElementById('sd-sb-curr-usd').onclick = () => setExpCurr('USD');
    document.getElementById('sd-sb-curr-khr').onclick = () => setExpCurr('KHR');
  }

  function applyEditTheme() {
    const modalEl = document.getElementById('sd-sb-expense-edit-modal');
    const card = document.getElementById('sd-sb-exp-card');
    if (!card) return;
    if (isLightMode()) {
      if (modalEl) modalEl.style.background = 'rgba(241,245,249,0.72)';
      card.style.background = '#ffffff';
      card.style.color = '#0f172a';
      card.style.borderColor = '#e2e8f0';
    } else {
      if (modalEl) modalEl.style.background = 'rgba(2,6,23,0.68)';
      card.style.background = '#0b1528';
      card.style.color = '#f8fafc';
      card.style.borderColor = 'rgba(148,163,184,0.18)';
    }
  }

  function openExpenseEditModal(expObj, onSaved) {
    if (!expObj) return;
    const isSbAuth = isApprovedUser();
    const hasSbId = Boolean(expObj._supabaseId);
    ensureEditModals();
    applyEditTheme();

    document.getElementById('sd-sb-exp-id').value = expObj._supabaseId || '';
    document.getElementById('sd-sb-exp-date').value = expObj.isoDate || '';
    document.getElementById('sd-sb-exp-amount').value = expObj.amount != null ? expObj.amount : 0;
    document.getElementById('sd-sb-exp-desc').value = expObj.description || '';
    document.getElementById('sd-sb-exp-curr').value = 'USD';
    const bUsd = document.getElementById('sd-sb-curr-usd');
    const bKhr = document.getElementById('sd-sb-curr-khr');
    if (bUsd && bKhr) {
      bUsd.style.background = '#f43f5e'; bUsd.style.color = '#fff';
      bKhr.style.background = 'transparent'; bKhr.style.color = 'inherit';
    }
    const catSel = document.getElementById('sd-sb-exp-cat');
    if (catSel) {
      if (!Array.from(catSel.options).some((o) => o.value === expObj.category) && expObj.category) {
        const opt = document.createElement('option');
        opt.value = expObj.category;
        opt.textContent = expObj.category;
        catSel.appendChild(opt);
      }
      catSel.value = expObj.category || 'ផ្សេងៗ';
    }
    document.getElementById('sd-sb-exp-note').value = expObj.note || '';

    const modal = document.getElementById('sd-sb-expense-edit-modal');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';

    document.getElementById('sd-sb-exp-form').onsubmit = async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('sd-sb-exp-save');
      saveBtn.disabled = true;
      saveBtn.textContent = '...';
      try {
        const rawAmt = parseFloat(document.getElementById('sd-sb-exp-amount').value) || 0;
        const curr = document.getElementById('sd-sb-exp-curr').value || 'USD';
        const usdAmt = curr === 'KHR' ? Math.round((rawAmt / 4000) * 100) / 100 : rawAmt;
        const patch = {
          expense_date: document.getElementById('sd-sb-exp-date').value,
          currency: curr,
          amount_original: rawAmt,
          amount_usd: usdAmt,
          description: document.getElementById('sd-sb-exp-desc').value.trim(),
          category: document.getElementById('sd-sb-exp-cat').value,
          note: document.getElementById('sd-sb-exp-note').value.trim() || null
        };
        if (hasSbId && isSbAuth) {
          await updateExpense(expObj._supabaseId, patch, { description: expObj.description, amount_usd: expObj.amount });
        } else if (isSbAuth) {
          const created = await createExpense(patch);
          if (created && created._supabaseId) expObj._supabaseId = created._supabaseId;
        }
        expObj.isoDate = patch.expense_date;
        expObj.date = isoToDDMMYYYY(patch.expense_date);
        expObj.description = patch.description;
        expObj.category = patch.category;
        expObj.amount = usdAmt;
        expObj.note = patch.note || '';
        modal.classList.add('hidden');
        modal.style.display = 'none';
        toast('រក្សាទុកជោគជ័យ ✓');
        if (typeof onSaved === 'function') onSaved('update');
      } catch (err) {
        toast('បរាជ័យ៖ ' + (err.message || err));
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'រក្សាទុក';
      }
    };

    document.getElementById('sd-sb-exp-delete').onclick = async () => {
      if (!global.confirm(`តើអ្នកពិតជាចង់លុបចំណាយ "${expObj.description}" មែនទេ?`)) return;
      try {
        if (hasSbId && isSbAuth) {
          await deleteExpense(expObj._supabaseId, { description: expObj.description, amount_usd: expObj.amount });
        }
        if (global.DataService && global.DataService.data && Array.isArray(global.DataService.data.expenses)) {
          const idx = global.DataService.data.expenses.indexOf(expObj);
          if (idx >= 0) global.DataService.data.expenses.splice(idx, 1);
        }
        modal.classList.add('hidden');
        modal.style.display = 'none';
        toast('បានលុបរួចរាល់ ✓');
        if (typeof onSaved === 'function') onSaved('delete');
      } catch (err) {
        toast('បរាជ័យ៖ ' + (err.message || err));
      }
    };
  }

  // ==========================================
  // 5. BANK ACCOUNTS (PRIVATE 100% PER OWNER)
  // ==========================================
  async function fetchBankAccounts() {
    const client = getClient();
    const member = getMember();
    if (!client || !member || !isApprovedUser()) return [];
    const { data, error } = await client
      .from('bank_accounts')
      .select('*')
      .eq('owner_member_id', member.id)
      .order('account_no', { ascending: true });
    if (error) {
      console.warn('[SDSupabaseData] fetchBankAccounts error:', error.message);
      return [];
    }
    return (data || []).map((r) => ({
      _supabaseId: r.id,
      no: Number(r.account_no),
      name: r.account_name,
      currency: r.currency || ((r.account_name || '').includes('(KHR)') ? 'KHR' : 'USD'),
      usd: Number(r.balance_usd || 0),
      khr: Number(r.balance_khr || 0),
      updated_at: r.updated_at
    }));
  }

  async function upsertBankAccount({ account_no, account_name, balance_usd, balance_khr }) {
    const client = getClient();
    const member = getMember();
    if (!client || !member || !isApprovedUser()) {
      throw new Error('សូមចូលគណនីជាមុនសិន!');
    }
    const isKhr = String(account_name || '').includes('(KHR)') || (Number(balance_khr || 0) > 0 && Number(balance_usd || 0) === 0);
    const payload = {
      owner_member_id: member.id,
      account_no: Number(account_no),
      account_name: String(account_name || `គណនីធនាគារ #${account_no}`).trim(),
      currency: isKhr ? 'KHR' : 'USD',
      balance_usd: Number(balance_usd || 0),
      balance_khr: Math.round(Number(balance_khr || 0)),
      updated_at: new Date().toISOString()
    };
    const { data, error } = await client
      .from('bank_accounts')
      .upsert(payload, { onConflict: 'owner_member_id,account_no' })
      .select()
      .single();
    if (error) throw error;
    await logAudit('UPDATE', 'bank_accounts', data.id, null, {
      account_no: payload.account_no,
      account_name: payload.account_name,
      balance_usd: payload.balance_usd,
      balance_khr: payload.balance_khr
    });
    return data;
  }

  // ==========================================
  // 6. UNIVERSAL ORDER & BANK EDIT MODALS (Compact Popup Standard — Dark & Light Mode)
  // ==========================================
  function ensurePopupStyles() {
    if (document.getElementById('sd-sb-popup-css')) return;
    const st = document.createElement('style');
    st.id = 'sd-sb-popup-css';
    st.textContent = `
      .sd-sb-popup-card {
        width: 100%; max-width: 400px; max-height: 88vh;
        border-radius: 24px; overflow: hidden;
        display: flex; flex-direction: column;
        border: 1px solid rgba(148,163,184,0.2);
        box-shadow: 0 24px 50px -12px rgba(0,0,0,0.5);
        font-family: 'Kantumruy Pro', 'Plus Jakarta Sans', -apple-system, sans-serif;
        box-sizing: border-box;
      }
      .sd-sb-popup-card * { box-sizing: border-box; }
      .sd-sb-popup-head {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 12px 14px; border-bottom: 1px solid rgba(148,163,184,0.16); flex-shrink: 0;
      }
      .sd-sb-popup-body {
        padding: 14px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px;
      }
      .sd-sb-popup-card label {
        display: block; font-size: 10.5px; font-weight: 700; opacity: 0.78; margin-bottom: 4px;
      }
      .sd-sb-popup-card input, .sd-sb-popup-card select, .sd-sb-popup-card textarea {
        width: 100%; height: 38px; padding: 0 11px; border-radius: 11px;
        border: 1px solid rgba(148,163,184,0.25); background: rgba(148,163,184,0.06);
        color: inherit; font-size: 12.5px; font-family: inherit; outline: none;
      }
      .sd-sb-popup-card input:disabled, .sd-sb-popup-card select:disabled {
        opacity: 0.52; cursor: not-allowed;
      }
      .sd-sb-popup-card input:focus, .sd-sb-popup-card select:focus {
        border-color: #f97316; box-shadow: 0 0 0 2px rgba(249,115,22,0.16);
      }
      .sd-sb-qty-grid {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
      }
      .sd-sb-qty-grid input {
        height: 34px; padding: 0 4px; text-align: center; font-family: monospace; font-weight: 700;
      }
    `;
    document.head.appendChild(st);
  }

  function ensureOrderAndBankModals() {
    ensurePopupStyles();
    if (!document.getElementById('sd-sb-order-edit-modal')) {
      const codOptsHtml = OFFICIAL_COD_STATUSES
        .map((s) => `<option value="${esc(s)}">${esc(s)}</option>`)
        .join('');
      const div = document.createElement('div');
      div.innerHTML = `
        <div id="sd-sb-order-edit-modal" class="hidden" style="position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,0.65);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);">
          <div id="sd-sb-ord-card" class="sd-sb-popup-card">
            <div class="sd-sb-popup-head">
              <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                <div style="width:32px;height:32px;border-radius:12px;background:rgba(249,115,22,0.16);color:#f97316;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">✎</div>
                <div style="min-width:0;">
                  <div id="sd-sb-ord-title" style="font-size:13.5px;font-weight:800;line-height:1.25;">កែប្រែការលក់</div>
                  <div id="sd-sb-ord-sub" style="font-size:10.5px;opacity:0.68;line-height:1.25;margin-top:1px;">អាប់ដេតទិន្នន័យផ្ទាល់</div>
                </div>
              </div>
              <button type="button" id="sd-sb-ord-close" title="បិទ" style="width:32px;height:32px;border-radius:12px;border:1px solid rgba(148,163,184,0.22);background:rgba(148,163,184,0.1);color:inherit;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">✕</button>
            </div>
            <form id="sd-sb-ord-form" class="sd-sb-popup-body">
              <input type="hidden" id="sd-sb-ord-id" />
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                  <label>ឈ្មោះអតិថិជន</label>
                  <input id="sd-sb-ord-customer" type="text" required />
                </div>
                <div>
                  <label>លេខទូរស័ព្ទ</label>
                  <input id="sd-sb-ord-phone" type="tel" placeholder="0** *** ****" />
                </div>
              </div>
              <div>
                <label>ទីតាំង / អាសយដ្ឋាន</label>
                <input id="sd-sb-ord-location" type="text" />
              </div>
              <div id="sd-sb-ord-qty-wrap">
                <label>បរិមាណទំនិញ (ប្រអប់)</label>
                <div class="sd-sb-qty-grid">
                  <div><label style="text-align:center;font-size:9.5px;">YL</label><input id="sd-sb-qty-yl" type="number" min="0" step="1" /></div>
                  <div><label style="text-align:center;font-size:9.5px;">YLP</label><input id="sd-sb-qty-ylp" type="number" min="0" step="1" /></div>
                  <div><label style="text-align:center;font-size:9.5px;">KN</label><input id="sd-sb-qty-kn" type="number" min="0" step="1" /></div>
                  <div><label style="text-align:center;font-size:9.5px;">PDO</label><input id="sd-sb-qty-pdo" type="number" min="0" step="1" /></div>
                  <div><label style="text-align:center;font-size:9.5px;">Emmi</label><input id="sd-sb-qty-emmi" type="number" min="0" step="1" /></div>
                  <div><label style="text-align:center;font-size:9.5px;">S.G</label><input id="sd-sb-qty-sgp" type="number" min="0" step="1" /></div>
                  <div style="grid-column:span 2;"><label style="text-align:center;font-size:9.5px;">Free (ថែម)</label><input id="sd-sb-qty-free" type="number" min="0" step="1" /></div>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                  <label>ទឹកប្រាក់សរុប ($)</label>
                  <input id="sd-sb-ord-amount" type="number" step="0.01" min="0" style="font-family:monospace;font-weight:700;" />
                </div>
                <div>
                  <label>ថ្លៃដឹក ($)</label>
                  <input id="sd-sb-ord-ship" type="number" step="0.25" min="0" style="font-family:monospace;" />
                </div>
              </div>
              <div>
                <label>ស្ថានភាព COD</label>
                <select id="sd-sb-ord-status">${codOptsHtml}</select>
              </div>
              <div>
                <label>កំណត់សម្គាល់</label>
                <input id="sd-sb-ord-note" type="text" placeholder="ស្រេចចិត្ត" />
              </div>
              <div id="sd-sb-ord-actions" style="display:flex;gap:8px;padding-top:4px;">
                <button type="button" id="sd-sb-ord-delete" style="padding:9px 12px;border-radius:12px;border:1px solid rgba(244,63,94,0.3);background:rgba(244,63,94,0.12);color:#f43f5e;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;">លុប</button>
                <button type="submit" id="sd-sb-ord-save" style="flex:1;padding:9px 14px;border-radius:12px;border:0;background:linear-gradient(135deg,#f97316,#f59e0b);color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit;box-shadow:0 6px 16px rgba(249,115,22,0.28);">រក្សាទុក</button>
              </div>
            </form>
          </div>
        </div>
      `;
      document.body.appendChild(div);
      const ordModal = document.getElementById('sd-sb-order-edit-modal');
      ordModal.onclick = (e) => {
        if (e.target === ordModal) { ordModal.classList.add('hidden'); ordModal.style.display = 'none'; }
      };
      document.getElementById('sd-sb-ord-close').onclick = () => {
        ordModal.classList.add('hidden'); ordModal.style.display = 'none';
      };
    }

    if (!document.getElementById('sd-sb-bank-edit-modal')) {
      const div2 = document.createElement('div');
      div2.innerHTML = `
        <div id="sd-sb-bank-edit-modal" class="hidden" style="position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,0.65);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);">
          <div id="sd-sb-bank-card" class="sd-sb-popup-card" style="max-width:360px;">
            <div class="sd-sb-popup-head">
              <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                <div style="width:32px;height:32px;border-radius:12px;background:rgba(59,130,246,0.16);color:#3b82f6;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">🏦</div>
                <div style="min-width:0;">
                  <div id="sd-sb-bank-title" style="font-size:13.5px;font-weight:800;line-height:1.25;">កែប្រែសមតុល្យធនាគារ</div>
                  <div style="font-size:10.5px;opacity:0.68;line-height:1.25;margin-top:1px;">ទិន្នន័យផ្ទាល់ខ្លួន · ឯកជន ១០០%</div>
                </div>
              </div>
              <button type="button" id="sd-sb-bank-close" title="បិទ" style="width:32px;height:32px;border-radius:12px;border:1px solid rgba(148,163,184,0.22);background:rgba(148,163,184,0.1);color:inherit;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">✕</button>
            </div>
            <form id="sd-sb-bank-form" class="sd-sb-popup-body">
              <input type="hidden" id="sd-sb-bank-no" />
              <div>
                <label>ឈ្មោះគណនីធនាគារ / កាបូប</label>
                <input id="sd-sb-bank-name" type="text" required />
              </div>
              <div>
                <label>សមតុល្យ USD ($)</label>
                <input id="sd-sb-bank-usd" type="number" step="any" min="0" style="font-family:monospace;font-weight:700;" />
              </div>
              <div>
                <label>សមតុល្យ KHR (៛)</label>
                <input id="sd-sb-bank-khr" type="number" step="100" min="0" style="font-family:monospace;font-weight:700;" />
              </div>
              <button type="submit" id="sd-sb-bank-save" style="margin-top:4px;width:100%;padding:10px 14px;border-radius:12px;border:0;background:linear-gradient(135deg,#2563eb,#4f46e5);color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit;box-shadow:0 6px 16px rgba(37,99,235,0.28);">រក្សាទុក</button>
            </form>
          </div>
        </div>
      `;
      document.body.appendChild(div2);
      const bankModal = document.getElementById('sd-sb-bank-edit-modal');
      bankModal.onclick = (e) => {
        if (e.target === bankModal) { bankModal.classList.add('hidden'); bankModal.style.display = 'none'; }
      };
      document.getElementById('sd-sb-bank-close').onclick = () => {
        bankModal.classList.add('hidden'); bankModal.style.display = 'none';
      };
    }
  }

  function applyCardTheme(cardId, overlayId) {
    const card = document.getElementById(cardId);
    const overlay = overlayId ? document.getElementById(overlayId) : null;
    if (!card) return;
    if (isLightMode()) {
      if (overlay) overlay.style.background = 'rgba(241,245,249,0.72)';
      card.style.background = '#ffffff';
      card.style.color = '#0f172a';
      card.style.borderColor = '#e2e8f0';
    } else {
      if (overlay) overlay.style.background = 'rgba(2,6,23,0.68)';
      card.style.background = '#0b1528';
      card.style.color = '#f8fafc';
      card.style.borderColor = 'rgba(148,163,184,0.18)';
    }
  }

  function openOrderEditModal(orderObj, onSaved) {
    if (!orderObj) return;
    // On Mobile (index.html), use the native rich #edit-order-modal standard!
    if (document.getElementById('edit-order-modal') && typeof global.openEditSalesOrderByObject === 'function') {
      global.openEditSalesOrderByObject(orderObj, onSaved);
      return;
    }
    if (!orderObj._supabaseId) {
      toast('សូមចូលគណនីជាមុនសិន');
      return;
    }
    const isCompany = orderObj._saleType === 'company';
    const isAdm = isAdminOrDirector();
    ensureOrderAndBankModals();
    applyCardTheme('sd-sb-ord-card', 'sd-sb-order-edit-modal');

    document.getElementById('sd-sb-ord-title').textContent = isCompany
      ? 'កែប្រែកុម្ម៉ង់ក្រុមហ៊ុន'
      : 'កែប្រែការលក់ផ្ទាល់ខ្លួន';
    document.getElementById('sd-sb-ord-sub').textContent = isCompany
      ? 'កែបានតែឈ្មោះ លេខទូរស័ព្ទ និងទីតាំង (លើកលែងចំនួន)'
      : 'ទិន្នន័យផ្ទាល់ខ្លួន · អាប់ដេតទាំងការលក់ និងអតិថិជន';

    document.getElementById('sd-sb-ord-id').value = orderObj._supabaseId;
    document.getElementById('sd-sb-ord-customer').value = orderObj.customer || orderObj.customer_name || '';
    document.getElementById('sd-sb-ord-phone').value = orderObj.phone || '';
    document.getElementById('sd-sb-ord-location').value = orderObj.location || '';

    const qtyFields = {
      'sd-sb-qty-yl': Number(orderObj.qtyYL || 0),
      'sd-sb-qty-ylp': Number(orderObj.qtyYLP || 0),
      'sd-sb-qty-kn': Number(orderObj.qtyKN || 0),
      'sd-sb-qty-pdo': Number(orderObj.qtyPDO || 0),
      'sd-sb-qty-emmi': Number(orderObj.qtyEmmi || 0),
      'sd-sb-qty-sgp': Number(orderObj.qtySG || orderObj.qtySGP || 0),
      'sd-sb-qty-free': Number(orderObj.freeQty || 0),
      'sd-sb-ord-amount': Number(orderObj.totalAmount != null ? orderObj.totalAmount : (orderObj.total || 0)),
      'sd-sb-ord-ship': Number(orderObj.shipFee != null ? orderObj.shipFee : (orderObj.shippingFee || 0)),
      'sd-sb-ord-note': orderObj.note || ''
    };
    Object.keys(qtyFields).forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.value = qtyFields[id];
        el.disabled = isCompany;
      }
    });

    const statusSel = document.getElementById('sd-sb-ord-status');
    if (statusSel) {
      const st = orderObj.codStatus || orderObj.cod_status || 'បានដាក់ការកុម្ម៉ង់';
      if (!Array.from(statusSel.options).some((o) => o.value === st)) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        statusSel.appendChild(opt);
      }
      statusSel.value = st;
      statusSel.disabled = isCompany;
    }

    const saveBtn = document.getElementById('sd-sb-ord-save');
    const delBtn = document.getElementById('sd-sb-ord-delete');
    if (saveBtn) saveBtn.style.display = '';
    if (delBtn) {
      delBtn.style.display = (!isCompany || isAdm) ? '' : 'none';
      delBtn.textContent = isCompany ? 'លុប (Canceled)' : 'លុប';
    }

    const modal = document.getElementById('sd-sb-order-edit-modal');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';

    document.getElementById('sd-sb-ord-form').onsubmit = async (e) => {
      e.preventDefault();
      saveBtn.disabled = true;
      saveBtn.textContent = '...';
      try {
        let patch;
        if (isCompany) {
          // Rule 4: Company Orders allow editing ONLY customer name, phone, location (except quantities)
          patch = {
            customer_name: document.getElementById('sd-sb-ord-customer').value.trim(),
            phone: document.getElementById('sd-sb-ord-phone').value.trim(),
            location: document.getElementById('sd-sb-ord-location').value.trim()
          };
        } else {
          const qty_yl = Math.max(0, parseInt(document.getElementById('sd-sb-qty-yl').value || '0', 10) || 0);
          const qty_ylp = Math.max(0, parseInt(document.getElementById('sd-sb-qty-ylp').value || '0', 10) || 0);
          const qty_kn = Math.max(0, parseInt(document.getElementById('sd-sb-qty-kn').value || '0', 10) || 0);
          const qty_pdo = Math.max(0, parseInt(document.getElementById('sd-sb-qty-pdo').value || '0', 10) || 0);
          const qty_emmi = Math.max(0, parseInt(document.getElementById('sd-sb-qty-emmi').value || '0', 10) || 0);
          const qty_sgp = Math.max(0, parseInt(document.getElementById('sd-sb-qty-sgp').value || '0', 10) || 0);
          const free_qty = Math.max(0, parseInt(document.getElementById('sd-sb-qty-free').value || '0', 10) || 0);
          const total_amount = parseFloat(document.getElementById('sd-sb-ord-amount').value) || 0;
          const shipping_fee = parseFloat(document.getElementById('sd-sb-ord-ship').value) || 0;
          const stock_cost = ((qty_yl + qty_ylp + qty_kn + qty_pdo + qty_sgp) * 24.0) + (qty_emmi * 19.0);
          const profit = Math.max(0, total_amount - stock_cost - shipping_fee);
          patch = {
            customer_name: document.getElementById('sd-sb-ord-customer').value.trim(),
            phone: document.getElementById('sd-sb-ord-phone').value.trim(),
            location: document.getElementById('sd-sb-ord-location').value.trim(),
            qty_yl,
            qty_ylp,
            qty_kn,
            qty_pdo,
            qty_emmi,
            qty_sgp,
            free_qty,
            total_amount,
            shipping_fee,
            stock_cost,
            profit,
            cod_status: document.getElementById('sd-sb-ord-status').value,
            note: document.getElementById('sd-sb-ord-note').value.trim() || null
          };
        }
        await updateOrder(orderObj._supabaseId, patch, { customer: orderObj.customer, totalAmount: orderObj.totalAmount });
        modal.classList.add('hidden');
        modal.style.display = 'none';
        toast('រក្សាទុកជោគជ័យ ✓');
        if (typeof onSaved === 'function') onSaved('update', patch);
      } catch (err) {
        toast('បរាជ័យ៖ ' + (err.message || err));
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'រក្សាទុក';
      }
    };

    delBtn.onclick = async () => {
      if (isCompany && !isAdm) return;
      const label = orderObj.customer || orderObj.customer_name || 'អតិថិជន';
      const promptMsg = isCompany
        ? `លុបជួរកុម្ម៉ង់ Canceled របស់ "${label}" មែនទេ?`
        : `លុបការលក់របស់ "${label}" មែនទេ?`;
      if (!global.confirm(promptMsg)) return;
      try {
        await deleteOrder(orderObj._supabaseId, { customer: label, sale_type: orderObj._saleType, total: orderObj.totalAmount });
        modal.classList.add('hidden');
        modal.style.display = 'none';
        toast('បានលុបរួចរាល់ ✓');
        if (typeof onSaved === 'function') onSaved('delete');
      } catch (err) {
        toast('បរាជ័យ៖ ' + (err.message || err));
      }
    };
  }

  function openBankEditModal(accObj, onSaved) {
    if (!isApprovedUser()) {
      toast('សូមចូលគណនីជាមុនសិន');
      return;
    }
    if (document.getElementById('edit-bank-modal') && typeof global.openEditBankAccountModal === 'function') {
      global.openEditBankAccountModal(accObj.no, onSaved);
      return;
    }
    ensureOrderAndBankModals();
    applyCardTheme('sd-sb-bank-card', 'sd-sb-bank-edit-modal');

    document.getElementById('sd-sb-bank-no').value = accObj.no || 1;
    document.getElementById('sd-sb-bank-title').textContent = accObj.name || 'កែប្រែសមតុល្យធនាគារ';
    document.getElementById('sd-sb-bank-name').value = accObj.name || '';
    document.getElementById('sd-sb-bank-usd').value = Number(accObj.usd || 0);
    document.getElementById('sd-sb-bank-khr').value = Number(accObj.khr || 0);

    const modal = document.getElementById('sd-sb-bank-edit-modal');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';

    document.getElementById('sd-sb-bank-form').onsubmit = async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('sd-sb-bank-save');
      saveBtn.disabled = true;
      saveBtn.textContent = '...';
      try {
        const res = await upsertBankAccount({
          account_no: parseInt(document.getElementById('sd-sb-bank-no').value, 10) || 1,
          account_name: document.getElementById('sd-sb-bank-name').value.trim(),
          balance_usd: parseFloat(document.getElementById('sd-sb-bank-usd').value) || 0,
          balance_khr: parseFloat(document.getElementById('sd-sb-bank-khr').value) || 0
        });
        modal.classList.add('hidden');
        modal.style.display = 'none';
        toast('រក្សាទុកជោគជ័យ ✓');
        if (typeof onSaved === 'function') onSaved(res);
      } catch (err) {
        toast('បរាជ័យ៖ ' + (err.message || err));
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'រក្សាទុក';
      }
    };
  }

  // ==========================================
  // 7. MONTHLY TARGETS & 9PM DAILY REPORTS (OWN-ROW EDITABLE BY ALL MEMBERS)
  // ==========================================
  async function fetchMonthlyTargets(year) {
    const client = getClient();
    if (!client || !isApprovedUser()) return [];
    let q = client.from('monthly_targets').select('*').order('target_month', { ascending: true });
    if (year) q = q.eq('target_year', Number(year));
    const { data, error } = await q;
    if (error) {
      console.warn('[SDSupabaseData] fetchMonthlyTargets error:', error.message);
      return [];
    }
    return data || [];
  }

  async function upsertMyMonthlyTarget({ year, month, targetBoxes, targetRevenue, note }) {
    const client = getClient();
    const member = getMember();
    if (!client || !member || !isApprovedUser()) throw new Error('សូមចូលគណនីជាមុនសិន!');
    const payload = {
      member_id: member.id,
      member_code: member.member_code,
      full_name: member.full_name,
      target_year: Number(year || new Date().getFullYear()),
      target_month: Number(month || (new Date().getMonth() + 1)),
      target_boxes: Math.max(0, Math.round(Number(targetBoxes || 0))),
      target_revenue: Math.max(0, Number(targetRevenue || 0)),
      note: note ? String(note).trim() : null,
      updated_at: new Date().toISOString()
    };
    const { data, error } = await client
      .from('monthly_targets')
      .upsert(payload, { onConflict: 'member_id,target_year,target_month' })
      .select()
      .single();
    if (error) throw error;
    await logAudit('UPDATE', 'monthly_targets', data.id, null, {
      year: payload.target_year,
      month: payload.target_month,
      target_boxes: payload.target_boxes
    });
    return data;
  }

  async function fetchDailyReports(opts = {}) {
    const client = getClient();
    if (!client || !isApprovedUser()) return [];
    let q = client.from('daily_reports').select('*').order('report_date', { ascending: false }).limit(opts.limit || 200);
    if (opts.reportDate) q = q.eq('report_date', opts.reportDate);
    if (opts.onlyMine) {
      const m = getMember();
      if (m) q = q.eq('member_id', m.id);
    }
    const { data, error } = await q;
    if (error) {
      console.warn('[SDSupabaseData] fetchDailyReports error:', error.message);
      return [];
    }
    return data || [];
  }

  function mapDailyReportsToAppEntries(rows) {
    const out = [];
    (rows || []).forEach((row) => {
      if (!row || !row.report_date) return;
      const iso = String(row.report_date).slice(0, 10);
      const parts = iso.split('-');
      const ddmmyyyy = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
      const pages = Array.isArray(row.pages_json) && row.pages_json.length > 0
        ? row.pages_json
        : [{
            date: ddmmyyyy,
            page: 'Bostar Store',
            reporter: row.full_name || '',
            totalOrders: Number(row.total_orders || 0),
            totalBoxes: Number(row.total_boxes || 0)
          }];
      pages.forEach((p) => {
        if (!p) return;
        out.push({
          _supabaseReportId: row.id,
          _memberId: row.member_id,
          _memberCode: row.member_code,
          rawDate: ddmmyyyy,
          ddmmyyyy,
          isoDate: iso,
          time: String(p.time || '9:00 PM'),
          page: String(p.page || 'Bostar Store').trim(),
          team: String(p.team || row.leader_name || 'BostarGroup').trim(),
          reporter: String(row.full_name || p.reporter || '').trim(),
          status: String(p.status || 'បញ្ចប់'),
          chatTotal: Number(p.chatTotal || 0),
          chatMistake: Number(p.chatMistake || 0),
          chatTarget: Number(p.chatTarget || 0),
          callDirect: Number(p.callDirect || 0),
          followLeads: String(p.followLeads || ''),
          totalOrders: Number(p.totalOrders != null ? p.totalOrders : (row.total_orders || 0)),
          totalBoxes: Number(p.totalBoxes != null ? p.totalBoxes : (row.total_boxes || 0)),
          buyNewP: Number(p.buyNewP || 0),
          buyNewB: Number(p.buyNewB || 0),
          buyOldP: Number(p.buyOldP || 0),
          buyOldB: Number(p.buyOldB || 0),
          buyFollowP: Number(p.buyFollowP || 0),
          buyFollowB: Number(p.buyFollowB || 0),
          challenges: String(p.challenges || row.note || '')
        });
      });
    });
    return out;
  }

  async function upsertMyDailyReport({ reportDate, totalBoxes, totalOrders, totalRevenue, boostSpend, pagesJson, note }) {
    const client = getClient();
    const member = getMember();
    if (!client || !member || !isApprovedUser()) throw new Error('សូមចូលគណនីជាមុនសិន!');
    const iso = reportDate || new Date().toISOString().slice(0, 10);

    // Merge incoming page entries with any existing pages submitted on the same day by this member
    let mergedPages = Array.isArray(pagesJson) ? pagesJson.slice() : [];
    try {
      const { data: existingRow } = await client
        .from('daily_reports')
        .select('pages_json')
        .eq('member_id', member.id)
        .eq('report_date', iso)
        .maybeSingle();
      if (existingRow && Array.isArray(existingRow.pages_json) && existingRow.pages_json.length > 0 && mergedPages.length > 0) {
        const pageMap = new Map();
        existingRow.pages_json.forEach((ep) => {
          if (ep && ep.page) pageMap.set(String(ep.page).trim().toLowerCase(), ep);
        });
        mergedPages.forEach((np) => {
          if (np) pageMap.set(String(np.page || 'Bostar Store').trim().toLowerCase(), { ...np, reporter: member.full_name });
        });
        mergedPages = Array.from(pageMap.values());
      }
    } catch (_) {}

    const sumBoxes = mergedPages.length > 0
      ? mergedPages.reduce((s, p) => s + (Number(p && p.totalBoxes) || 0), 0)
      : Number(totalBoxes || 0);
    const sumOrders = mergedPages.length > 0
      ? mergedPages.reduce((s, p) => s + (Number(p && (p.totalOrders != null ? p.totalOrders : p.totalBoxes)) || 0), 0)
      : Number(totalOrders || 0);

    const payload = {
      member_id: member.id,
      member_code: member.member_code,
      full_name: member.full_name,
      leader_name: member.leader_code || null,
      report_date: iso,
      total_boxes: Math.max(0, Math.round(sumBoxes)),
      total_orders: Math.max(0, Math.round(sumOrders)),
      total_revenue: Math.max(0, Number(totalRevenue || 0)),
      boost_spend: Math.max(0, Number(boostSpend || 0)),
      pages_json: mergedPages,
      note: note ? String(note).trim() : null,
      updated_at: new Date().toISOString()
    };
    const { data, error } = await client
      .from('daily_reports')
      .upsert(payload, { onConflict: 'member_id,report_date' })
      .select()
      .single();
    if (error) throw error;
    await logAudit('UPDATE', 'daily_reports', data.id, null, {
      report_date: iso,
      total_boxes: payload.total_boxes,
      total_orders: payload.total_orders
    });
    return data;
  }

  async function fetchBoostSpends(opts = {}) {
    const client = getClient();
    const m = getMember();
    if (!client || !isApprovedUser() || !m || !m.member_code) return [];
    let q = client
      .from('boost_spend')
      .select('id, spend_date, year_month, member_code, page_name, amount_usd, plan_usd, note, updated_at');
    if (!opts.allMembers) {
      q = q.eq('member_code', m.member_code);
    }
    const { data, error } = await q.order('year_month', { ascending: true });
    if (error) {
      console.warn('[SDSupabaseData] fetchBoostSpends warning:', error);
      return [];
    }
    return data || [];
  }

  async function upsertBoostSpend({ year, month, amountUsd, planUsd, note }) {
    const client = getClient();
    const m = getMember();
    if (!client || !isApprovedUser() || !m || !m.member_code) {
      throw new Error('សូម Login គណនី Supabase ជាមុនសិន');
    }
    const y = parseInt(year, 10) || new Date().getFullYear();
    const mo = Math.min(12, Math.max(1, parseInt(month, 10) || (new Date().getMonth() + 1)));
    const ym = `${y}-${String(mo).padStart(2, '0')}`;
    const spendDate = `${ym}-01`;
    const amt = Math.max(0, Number(amountUsd || 0));

    const { data: existingList, error: findErr } = await client
      .from('boost_spend')
      .select('id, amount_usd, plan_usd')
      .eq('member_code', m.member_code)
      .eq('year_month', ym)
      .limit(1);
    if (findErr) throw findErr;

    const existing = Array.isArray(existingList) && existingList[0] ? existingList[0] : null;
    if (existing) {
      const updates = {
        amount_usd: amt,
        updated_at: new Date().toISOString()
      };
      if (planUsd !== undefined && planUsd !== null) updates.plan_usd = Math.max(0, Number(planUsd || 0));
      if (note !== undefined) updates.note = note ? String(note).trim() : null;
      const { data, error } = await client
        .from('boost_spend')
        .update(updates)
        .eq('id', existing.id)
        .select()
        .single();
      if (error) throw error;
      await logAudit('UPDATE', 'boost_spend', data.id, { amount_usd: existing.amount_usd }, { year_month: ym, amount_usd: amt });
      return data;
    }

    const row = {
      spend_date: spendDate,
      year_month: ym,
      member_code: m.member_code,
      amount_usd: amt,
      plan_usd: Math.max(0, Number(planUsd || 0)),
      note: note ? String(note).trim() : null
    };
    const { data, error } = await client
      .from('boost_spend')
      .insert(row)
      .select()
      .single();
    if (error) throw error;
    await logAudit('INSERT', 'boost_spend', data.id, null, { year_month: ym, amount_usd: amt });
    return data;
  }

  // ==========================================
  // 5. ATTENDANCE & REALTIME SYNC
  // ==========================================
  async function fetchAttendanceLogs(opts = {}) {
    const client = getClient();
    const m = getMember();
    if (!client || !isApprovedUser() || !m || !m.member_code) return [];
    let q = client
      .from('attendance')
      .select('id, att_date, member_code, check_in_at, check_out_at, status, verify_method, leave_reason, approved_by, updated_at');
    if (!opts.allMembers) {
      q = q.eq('member_code', m.member_code);
    }
    const { data, error } = await q.order('att_date', { ascending: false }).limit(opts.limit || 200);
    if (error) {
      console.warn('[SDSupabaseData] fetchAttendanceLogs warning:', error);
      return [];
    }
    return data || [];
  }

  async function upsertAttendanceLog({ attDate, status, verifyMethod, checkInAt, checkOutAt, leaveReason }) {
    const client = getClient();
    const m = getMember();
    if (!client || !isApprovedUser() || !m || !m.member_code) {
      throw new Error('សូម Login គណនី Supabase ជាមុនសិន');
    }
    const isoDate = (attDate && /^\d{4}-\d{2}-\d{2}/.test(attDate)) ? attDate.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const { data: existingList, error: findErr } = await client
      .from('attendance')
      .select('id, check_in_at, check_out_at')
      .eq('member_code', m.member_code)
      .eq('att_date', isoDate)
      .limit(1);
    if (findErr) throw findErr;

    const existing = Array.isArray(existingList) && existingList[0] ? existingList[0] : null;
    if (existing) {
      const updates = {
        status: status || 'present',
        verify_method: verifyMethod || 'app',
        updated_at: new Date().toISOString()
      };
      if (checkInAt) updates.check_in_at = checkInAt;
      if (checkOutAt) updates.check_out_at = checkOutAt;
      if (leaveReason !== undefined) updates.leave_reason = leaveReason ? String(leaveReason).trim() : null;
      const { data, error } = await client
        .from('attendance')
        .update(updates)
        .eq('id', existing.id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const row = {
      att_date: isoDate,
      member_code: m.member_code,
      status: status || 'present',
      verify_method: verifyMethod || 'app',
      check_in_at: checkInAt || null,
      check_out_at: checkOutAt || null,
      leave_reason: leaveReason ? String(leaveReason).trim() : null
    };
    const { data, error } = await client
      .from('attendance')
      .insert(row)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  let _realtimeChannel = null;
  let _realtimeDebounce = null;
  function initRealtimeSync(onDataChanged) {
    const client = getClient();
    if (!client || !isApprovedUser() || typeof onDataChanged !== 'function') return null;
    if (_realtimeChannel) return _realtimeChannel;

    const triggerDebounced = (payload) => {
      clearTimeout(_realtimeDebounce);
      _realtimeDebounce = setTimeout(() => {
        try {
          onDataChanged(payload || {});
        } catch (err) {
          console.warn('[Realtime] callback warn:', err);
        }
      }, 1500);
    };

    try {
      _realtimeChannel = client
        .channel('sd-nova-live-sync')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => triggerDebounced({ table: 'orders' }))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_reports' }, () => triggerDebounced({ table: 'daily_reports' }))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'boost_spend' }, () => triggerDebounced({ table: 'boost_spend' }))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, () => triggerDebounced({ table: 'attendance' }))
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log('[SDSupabaseData] Realtime live sync active ✓');
          }
        });
    } catch (err) {
      console.warn('[SDSupabaseData] Realtime init warning:', err);
    }
    return _realtimeChannel;
  }

  function stopRealtimeSync() {
    clearTimeout(_realtimeDebounce);
    const client = getClient();
    if (_realtimeChannel && client && typeof client.removeChannel === 'function') {
      try { client.removeChannel(_realtimeChannel); } catch (_) {}
    }
    _realtimeChannel = null;
  }

  async function backupAllSheetDataToSupabase(appData, onProgress) {
    const client = getClient();
    const m = getMember();
    if (!client || !isApprovedUser() || !m || !m.member_code) {
      throw new Error('សូម Login គណនី Supabase ជាមុនសិន');
    }
    const report = { personalSales: 0, expenses: 0, banks: 0, boosts: 0, reports: 0, companyOrders: 0 };
    const prog = (msg) => { if (typeof onProgress === 'function') try { onProgress(msg); } catch (_) {} };
    const d = appData || {};

    // 1. Personal Sales -> public.orders (sale_type = 'personal')
    if (Array.isArray(d.personalSales) && d.personalSales.length > 0) {
      prog('កំពុងពិនិត្យ Personal Sales...');
      const existingPersonal = await fetchOrders({ saleType: 'personal' });
      const existingKeys = new Set(existingPersonal.map(o =>
        `${o.isoDate || ''}|${String(o.customer || '').trim().toLowerCase()}|${Number(o.totalAmount || 0).toFixed(2)}|${String(o.orderId || '').trim()}`
      ));
      const toInsert = [];
      for (const o of d.personalSales) {
        if (!o || o._supabaseId) continue;
        const isoDate = o.isoDate || (o.date && /^\d{2}\/\d{2}\/\d{4}$/.test(o.date) ? `${o.date.slice(6, 10)}-${o.date.slice(3, 5)}-${o.date.slice(0, 2)}` : '');
        if (!isoDate) continue;
        const k = `${isoDate}|${String(o.customer || '').trim().toLowerCase()}|${Number(o.totalAmount || 0).toFixed(2)}|${String(o.orderId || '').trim()}`;
        if (existingKeys.has(k)) continue;
        existingKeys.add(k);
        const day = parseInt(isoDate.split('-')[2] || '1', 10);
        toInsert.push({
          order_date: isoDate,
          cycle_num: Math.min(8, Math.max(1, Math.floor((day - 1) / 4) + 1)),
          external_order_id: o.orderId || o.recordId || null,
          seller_code: o.seller || m.full_name || m.member_code,
          leader_code: m.leader_code || null,
          customer_name: (o.customer || '').trim() || 'អតិថិជន',
          phone: (o.phone || '').trim() || null,
          location: (o.location || '').trim() || null,
          qty_yl: Math.max(0, Number(o.qtyYL || 0)),
          qty_ylp: Math.max(0, Number(o.qtyYLP || 0)),
          qty_kn: Math.max(0, Number(o.qtyKN || 0)),
          qty_pdo: Math.max(0, Number(o.qtyPDO || 0)),
          qty_emmi: Math.max(0, Number(o.qtyEmmi || 0)),
          qty_sgp: Math.max(0, Number(o.qtySG || o.qtySGP || 0)),
          free_qty: Math.max(0, Number(o.freeQty || 0)),
          total_amount: Number(o.totalAmount || 0),
          stock_cost: Number(o.stock || o.stockCost || 0),
          shipping_fee: Number(o.shipFee || o.shippingFee || 0),
          profit: Number(o.profit || 0),
          cod_status: o.codStatus || 'បានដាក់ការកុម្ម៉ង់',
          note: o.note || null,
          sale_type: 'personal',
          source: 'sheet_backup',
          updated_by: m.member_code
        });
      }
      for (let i = 0; i < toInsert.length; i += 100) {
        const chunk = toInsert.slice(i, i + 100);
        const { error } = await client.from('orders').insert(chunk);
        if (error) throw error;
        report.personalSales += chunk.length;
      }
    }

    // 2. Daily Expenses -> public.expenses
    if (Array.isArray(d.expenses) && d.expenses.length > 0) {
      prog('កំពុងពិនិត្យចំណាយ...');
      const existingExp = await fetchExpenses();
      const expKeys = new Set(existingExp.map(e =>
        `${e.isoDate || ''}|${String(e.description || '').trim().toLowerCase()}|${Number(e.amount || 0).toFixed(2)}`
      ));
      const expInsert = [];
      for (const e of d.expenses) {
        if (!e || e._supabaseId) continue;
        const isoDate = e.isoDate || (e.date && /^\d{2}\/\d{2}\/\d{4}$/.test(e.date) ? `${e.date.slice(6, 10)}-${e.date.slice(3, 5)}-${e.date.slice(0, 2)}` : '');
        if (!isoDate) continue;
        const k = `${isoDate}|${String(e.description || '').trim().toLowerCase()}|${Number(e.amount || 0).toFixed(2)}`;
        if (expKeys.has(k)) continue;
        expKeys.add(k);
        expInsert.push({
          expense_date: isoDate,
          expense_time: e.time || '12:00',
          member_code: m.member_code,
          description: (e.description || '').trim() || '-',
          category: (e.category || '').trim() || 'ហូបចុក & ប្រចាំថ្ងៃ',
          currency: e.currency || 'USD',
          amount_original: Number(e.amountOriginal || e.amount || 0),
          amount_usd: Number(e.amount || 0),
          note: e.note || null
        });
      }
      for (let i = 0; i < expInsert.length; i += 100) {
        const chunk = expInsert.slice(i, i + 100);
        const { error } = await client.from('expenses').insert(chunk);
        if (error) throw error;
        report.expenses += chunk.length;
      }
    }

    // 3. Bank Accounts -> public.bank_accounts
    if (d.bank && Array.isArray(d.bank.accounts) && d.bank.accounts.length > 0) {
      prog('កំពុង Back up គណនីធនាគារ...');
      for (const acc of d.bank.accounts) {
        if (!acc || !acc.no) continue;
        await upsertBankAccount({
          account_no: Number(acc.no),
          account_name: acc.name || `គណនី #${acc.no}`,
          balance_usd: Number(acc.usd || 0),
          balance_khr: Number(acc.khr || 0)
        });
        report.banks++;
      }
    }

    // 4. Boost Ads -> public.boost_spend
    const boostMap = d.boostByYearMonth || {};
    const existingBoosts = await fetchBoostSpends();
    const existingYm = new Set(existingBoosts.map(b => String(b.year_month || '').trim()));
    for (const [ym, amt] of Object.entries(boostMap)) {
      const val = Number(amt || 0);
      if (val > 0 && !existingYm.has(ym) && /^\d{4}-\d{2}$/.test(ym)) {
        const [y, mo] = ym.split('-');
        await upsertBoostSpend({ year: Number(y), month: Number(mo), amountUsd: val, note: 'Sheet Backup' });
        report.boosts++;
      }
    }

    // 5. Company Master Data (Admin/Director only)
    if (isAdminOrDirector()) {
      prog('កំពុង Back up ទិន្នន័យក្រុមហ៊ុន...');
      try {
        const syncRes = await syncNewOrdersFromMasterSheet();
        report.companyOrders = Number((syncRes && syncRes.synced) || 0);
      } catch (e) {
        console.warn('[Backup] Master Data sync warn:', e);
      }
    }

    await logAudit('INSERT', 'orders', null, null, { action: 'full_sheet_backup', ...report });
    return report;
  }

  global.SDSupabaseData = {
    OFFICIAL_COD_STATUSES,
    isApprovedUser,
    isAdminOrDirector,
    fetchOrders,
    fetchExpenses,
    fetchMaxBostarOrderNum,
    fetchMembers,
    fetchBankAccounts,
    upsertBankAccount,
    fetchMonthlyTargets,
    upsertMyMonthlyTarget,
    fetchDailyReports,
    mapDailyReportsToAppEntries,
    upsertMyDailyReport,
    fetchBoostSpends,
    upsertBoostSpend,
    fetchAttendanceLogs,
    upsertAttendanceLog,
    initRealtimeSync,
    stopRealtimeSync,
    backupAllSheetDataToSupabase,
    createOrder,
    updateOrder,
    deleteOrder,
    createExpense,
    updateExpense,
    deleteExpense,
    syncNewOrdersFromMasterSheet,
    openExpenseEditModal,
    openOrderEditModal,
    openBankEditModal
  };
})(window);
