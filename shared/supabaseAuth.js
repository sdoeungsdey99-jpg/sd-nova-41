/**
 * SD Nova 4.1 — Shared Supabase Auth, Registration, Admin Approval & Online Presence
 * Shared across Mobile (index.html) and Desktop (desktop/index.html)
 */
(function (global) {
  'use strict';

  const SUPABASE_URL = 'https://mcwgbhfqxpgpbpenfqyf.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jd2diaGZxeHBncGJwZW5mcXlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMTMxMjIsImV4cCI6MjExMjc4OTEyMn0.EwP8Ye9SYmkb9Y8RyHkN5ycuTrJRS2nZ2WcKy-X2cWU';

  const ADMIN_ROLES = new Set(['Admin', 'Director', 'CEO', 'CO']);
  const LEADER_ROLES = new Set(['Admin', 'Director', 'CEO', 'CO', 'Manager', 'Leader']);

  let sbClient = null;
  let currentMember = null;
  let currentSessionId = null;
  let presenceChannel = null;
  let heartbeatTimer = null;
  let onlineUsersMap = {};
  let directoryCache = null;

  function getClient() {
    if (sbClient) return sbClient;
    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      console.warn('[SDSupabase] @supabase/supabase-js not loaded yet');
      return null;
    }
    sbClient = global.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'sd_nova_supabase_auth'
      }
    });
    return sbClient;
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
    console.log('[SDSupabase]', msg);
  }

  function getDeviceLabel() {
    const isDesktopPath = global.location && global.location.pathname.indexOf('/desktop') !== -1;
    const ua = (navigator.userAgent || '').toLowerCase();
    const os = /iphone|ipad/.test(ua) ? 'iOS' : (/android/.test(ua) ? 'Android' : (/mac/.test(ua) ? 'Mac' : 'PC'));
    return (isDesktopPath ? 'Desktop' : 'Mobile') + ' · ' + os;
  }

  async function fetchDirectory(force) {
    if (directoryCache && !force) return directoryCache;
    const client = getClient();
    if (!client) return [];
    const { data, error } = await client.rpc('get_registration_directory');
    if (error) {
      console.warn('[SDSupabase] directory error:', error.message);
      return [];
    }
    directoryCache = Array.isArray(data) ? data : [];
    return directoryCache;
  }

  async function fetchCurrentMemberRow() {
    const client = getClient();
    if (!client) return null;
    const { data: userData } = await client.auth.getUser();
    const uid = userData && userData.user ? userData.user.id : null;
    if (!uid) return null;

    const { data, error } = await client
      .from('members')
      .select('id, auth_user_id, member_code, full_name, email, role, leader_code, is_active, approval_status, last_seen_at')
      .eq('auth_user_id', uid)
      .maybeSingle();

    if (error) {
      console.warn('[SDSupabase] member lookup error:', error.message);
      return null;
    }
    return data || null;
  }

  async function completePendingMetadataRegistration(user) {
    if (!user || !user.user_metadata || !user.user_metadata.sd_reg_mode) return null;
    const meta = user.user_metadata;
    const client = getClient();
    if (!client) return null;
    try {
      await client.rpc('submit_member_registration', {
        p_mode: meta.sd_reg_mode,
        p_member_code: meta.sd_member_code || null,
        p_full_name: meta.sd_full_name || null,
        p_leader_code: meta.sd_leader_code || null,
        p_email: user.email || ''
      });
      return await fetchCurrentMemberRow();
    } catch (e) {
      console.warn('[SDSupabase] auto-complete registration:', e.message);
      return null;
    }
  }

  function syncLegacyIdentity(member) {
    if (!member) return;
    try {
      localStorage.setItem('sd_supabase_member_code', member.member_code || '');
      localStorage.setItem('sd_supabase_full_name', member.full_name || '');
      localStorage.setItem('sd_supabase_role', member.role || 'Member');
      localStorage.setItem('sd_last_seller', member.full_name || '');
      if (ADMIN_ROLES.has(member.role)) {
        localStorage.setItem('sd_master_admin_authenticated', 'true');
      }
    } catch (_) {}
  }

  async function startSessionAndPresence(member) {
    const client = getClient();
    if (!client || !member || member.approval_status !== 'approved' || !member.is_active) return;

    // 1. Record user_session + audit_log (once per page load)
    if (!currentSessionId) {
      try {
        const { data: sess } = await client
          .from('user_sessions')
          .insert({
            member_id: member.id,
            auth_user_id: member.auth_user_id,
            member_code: member.member_code,
            login_method: 'email_password',
            device_label: getDeviceLabel(),
            is_active: true
          })
          .select('id')
          .single();
        if (sess && sess.id) currentSessionId = sess.id;

        await client
          .from('members')
          .update({ last_login_at: new Date().toISOString(), last_seen_at: new Date().toISOString() })
          .eq('id', member.id);

        await client.from('audit_logs').insert({
          actor_code: member.member_code,
          action: 'LOGIN',
          table_name: 'user_sessions',
          record_id: sess ? sess.id : null,
          new_data: {
            full_name: member.full_name,
            role: member.role,
            device: getDeviceLabel()
          }
        });
      } catch (e) {
        console.warn('[SDSupabase] session log warning:', e.message);
      }
    }

    // 2. Heartbeat every 60s
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(async () => {
      if (!currentMember || document.hidden) return;
      const nowIso = new Date().toISOString();
      try {
        if (currentSessionId) {
          await client.from('user_sessions').update({ last_seen_at: nowIso }).eq('id', currentSessionId);
        }
        await client.from('members').update({ last_seen_at: nowIso }).eq('id', currentMember.id);
      } catch (_) {}
    }, 60000);

    // 3. Realtime Presence
    if (presenceChannel) {
      try { await client.removeChannel(presenceChannel); } catch (_) {}
    }
    presenceChannel = client.channel('bostar_online_users', {
      config: { presence: { key: member.member_code } }
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        const nextMap = {};
        Object.keys(state).forEach((k) => {
          const entries = state[k];
          if (Array.isArray(entries) && entries.length > 0) {
            nextMap[k] = entries[0];
          }
        });
        onlineUsersMap = nextMap;
        updateStatusBadges();
        renderAdminModalIfOpen();
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            member_code: member.member_code,
            full_name: member.full_name,
            role: member.role,
            device: getDeviceLabel(),
            online_at: new Date().toISOString()
          });
        }
      });
  }

  function updateStatusBadges() {
    const count = Object.keys(onlineUsersMap).length;
    const pills = document.querySelectorAll('[data-sd-auth-pill]');
    pills.forEach((el) => {
      if (!currentMember) {
        el.innerHTML = '<span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-amber-400"></span><span>ចូលគណនី</span></span>';
      } else if (currentMember.approval_status === 'pending') {
        el.innerHTML = `<span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span><span>រង់ចាំអនុម័ត (${esc(currentMember.member_code)})</span></span>`;
      } else {
        const isAdm = ADMIN_ROLES.has(currentMember.role);
        el.innerHTML = `<span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-emerald-400"></span><span>${esc(currentMember.full_name)}</span>${isAdm ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400">${count || 1} Online</span>` : ''}</span>`;
      }
    });

    const profileSub = document.getElementById('sd-profile-auth-sub');
    if (profileSub) {
      if (!currentMember) {
        profileSub.textContent = 'មិនទាន់ភ្ជាប់គណនី Supabase · ចុចដើម្បី Login / Register';
      } else if (currentMember.approval_status === 'pending') {
        profileSub.textContent = `${currentMember.member_code} · រង់ចាំ Admin អនុម័ត`;
      } else {
        profileSub.textContent = `${currentMember.member_code} · ${currentMember.role} · ${currentMember.email || ''}`;
      }
    }
  }

  function ensureModalsInjected() {
    if (!document.getElementById('sd-supabase-modal-css')) {
      const style = document.createElement('style');
      style.id = 'sd-supabase-modal-css';
      style.textContent = `
        .sd-sb-overlay { position: fixed; inset: 0; z-index: 99998; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(2,6,23,0.72); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); font-family: 'Kantumruy Pro', 'Plus Jakarta Sans', system-ui, sans-serif; }
        .sd-sb-overlay.hidden { display: none !important; }
        #sd-supabase-admin-modal { z-index: 99999; }
        .sd-sb-card { width: 100%; max-width: 28rem; border-radius: 24px; border: 1px solid rgba(148,163,184,0.2); box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); overflow: hidden; max-height: 92vh; overflow-y: auto; }
        .sd-sb-card-lg { max-width: 36rem; display: flex; flex-direction: column; max-height: 90vh; }
        .sd-sb-card .hidden { display: none !important; }
        .sd-sb-card input, .sd-sb-card select { width: 100%; box-sizing: border-box; padding: 10px 14px; border-radius: 14px; border: 1px solid rgba(148,163,184,0.28); background: rgba(148,163,184,0.08); color: inherit; font-size: 13px; outline: none; }
        .sd-sb-card input:focus, .sd-sb-card select:focus { border-color: #f97316; }
        .sd-sb-card button { cursor: pointer; font-family: inherit; border: 0; }
      `;
      document.head.appendChild(style);
    }
    if (document.getElementById('sd-supabase-auth-modal')) return;

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <!-- Auth Modal (Login / Register / Pending) -->
      <div id="sd-supabase-auth-modal" class="sd-sb-overlay hidden" style="display:none;">
        <div id="sd-auth-card" class="sd-sb-card w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden" style="max-height: 92vh; overflow-y: auto;">
          <div class="px-5 pt-5 pb-3 flex items-center justify-between border-b border-slate-500/15">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center text-white font-bold shadow">B</div>
              <div>
                <div class="text-[15px] font-bold leading-tight">គណនី BostarGroup</div>
                <div class="text-[11px] opacity-65">ID (B***) · Gmail · ឈ្មោះផ្លូវការ</div>
              </div>
            </div>
            <button type="button" id="sd-auth-close-btn" class="w-8 h-8 rounded-full flex items-center justify-center bg-slate-500/15 hover:bg-slate-500/25 text-sm font-bold" title="បិទ">✕</button>
          </div>

          <div class="p-5">
            <!-- Tabs -->
            <div id="sd-auth-tabs" class="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-500/10 mb-4">
              <button type="button" id="sd-tab-login" class="py-2 rounded-xl text-xs font-bold transition-all bg-orange-500 text-white shadow">ចូលប្រើ (Login)</button>
              <button type="button" id="sd-tab-register" class="py-2 rounded-xl text-xs font-bold transition-all opacity-75">ចុះឈ្មោះថ្មី (Register)</button>
            </div>

            <div id="sd-auth-alert" class="hidden mb-3 px-3.5 py-2.5 rounded-2xl text-xs font-medium"></div>

            <!-- Login Form -->
            <form id="sd-login-form" class="space-y-3">
              <div>
                <label class="block text-[11px] font-semibold opacity-75 mb-1">Gmail ឬ លេខសម្គាល់ ID (B***)</label>
                <input id="sd-login-identifier" type="text" autocomplete="username" placeholder="ឧ. example@gmail.com ឬ B3338" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-500/25 bg-slate-500/5 text-sm outline-none focus:border-orange-500" required />
              </div>
              <div>
                <label class="block text-[11px] font-semibold opacity-75 mb-1">ពាក្យសម្ងាត់ (Password)</label>
                <input id="sd-login-password" type="password" autocomplete="current-password" placeholder="••••••" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-500/25 bg-slate-500/5 text-sm outline-none focus:border-orange-500" required />
              </div>
              <button type="submit" id="sd-login-submit" class="w-full py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-white text-sm font-bold shadow-lg active:scale-[0.99] transition">ចូលប្រើប្រាស់</button>
              <div class="flex items-center justify-between pt-1 text-[11px] opacity-75">
                <button type="button" id="sd-forgot-pw-btn" class="hover:underline text-orange-400 font-medium">ភ្លេចពាក្យសម្ងាត់?</button>
                <span class="opacity-60">Remember Session លើឧបករណ៍នេះ</span>
              </div>
            </form>

            <!-- Register Form -->
            <form id="sd-register-form" class="hidden space-y-3">
              <div class="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-500/10">
                <button type="button" id="sd-reg-mode-existing" class="py-1.5 px-2 rounded-xl text-[11px] font-bold bg-sky-500 text-white shadow">មាន ID (B***) រួចហើយ</button>
                <button type="button" id="sd-reg-mode-new" class="py-1.5 px-2 rounded-xl text-[11px] font-bold opacity-75">សមាជិកថ្មី (គ្មាន ID)</button>
              </div>

              <div id="sd-reg-existing-wrap">
                <label class="block text-[11px] font-semibold opacity-75 mb-1">ជ្រើសរើស ID និងឈ្មោះរបស់អ្នក (Team Hierarchy)</label>
                <select id="sd-reg-member-select" class="w-full px-3 py-2.5 rounded-2xl border border-slate-500/25 bg-slate-500/5 text-sm outline-none focus:border-sky-500">
                  <option value="">កំពុងទាញបញ្ជីឈ្មោះ...</option>
                </select>
              </div>

              <div id="sd-reg-new-wrap" class="hidden space-y-3">
                <div>
                  <label class="block text-[11px] font-semibold opacity-75 mb-1">ឈ្មោះពេញ (ភាសាខ្មែរ ឬ ឡាតាំង)</label>
                  <input id="sd-reg-fullname" type="text" placeholder="ឧ. សុខ ដារ៉ា" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-500/25 bg-slate-500/5 text-sm outline-none focus:border-sky-500" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold opacity-75 mb-1">ជ្រើសរើសថ្នាក់ដឹកនាំ (Leader)</label>
                  <select id="sd-reg-leader-select" class="w-full px-3 py-2.5 rounded-2xl border border-slate-500/25 bg-slate-500/5 text-sm outline-none focus:border-sky-500">
                    <option value="">កំពុងទាញឈ្មោះ Leader...</option>
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-[11px] font-semibold opacity-75 mb-1">Gmail របស់អ្នក</label>
                <input id="sd-reg-email" type="email" autocomplete="email" placeholder="example@gmail.com" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-500/25 bg-slate-500/5 text-sm outline-none focus:border-sky-500" required />
              </div>
              <div class="grid grid-cols-2 gap-2.5">
                <div>
                  <label class="block text-[11px] font-semibold opacity-75 mb-1">ពាក្យសម្ងាត់ (យ៉ាងតិច 6 ខ្ទង់)</label>
                  <input id="sd-reg-password" type="password" minlength="6" autocomplete="new-password" placeholder="••••••" class="w-full px-3 py-2.5 rounded-2xl border border-slate-500/25 bg-slate-500/5 text-sm outline-none focus:border-sky-500" required />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold opacity-75 mb-1">បញ្ជាក់ពាក្យសម្ងាត់</label>
                  <input id="sd-reg-password2" type="password" minlength="6" autocomplete="new-password" placeholder="••••••" class="w-full px-3 py-2.5 rounded-2xl border border-slate-500/25 bg-slate-500/5 text-sm outline-none focus:border-sky-500" required />
                </div>
              </div>
              <button type="submit" id="sd-reg-submit" class="w-full py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-sm font-bold shadow-lg active:scale-[0.99] transition">ផ្ញើសំណើចុះឈ្មោះ (រង់ចាំ Admin Approve)</button>
            </form>

            <!-- Pending / Logged-in View -->
            <div id="sd-auth-status-view" class="hidden space-y-3 text-center py-2">
              <div id="sd-status-icon" class="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center text-xl font-bold">⏳</div>
              <div id="sd-status-title" class="text-base font-bold">កំពុងរង់ចាំ Admin អនុម័ត</div>
              <div id="sd-status-desc" class="text-xs opacity-75 leading-relaxed"></div>
              <div class="flex gap-2 pt-2">
                <button type="button" id="sd-status-refresh-btn" class="flex-1 py-2.5 rounded-2xl bg-sky-500/15 text-sky-400 text-xs font-bold">ពិនិត្យម្តងទៀត</button>
                <button type="button" id="sd-status-logout-btn" class="flex-1 py-2.5 rounded-2xl bg-rose-500/15 text-rose-400 text-xs font-bold">ចាកចេញ (Logout)</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Admin Approval & Online Users Modal -->
      <div id="sd-supabase-admin-modal" class="sd-sb-overlay hidden" style="display:none;">
        <div id="sd-admin-card" class="sd-sb-card sd-sb-card-lg w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col" style="max-height: 90vh;">
          <div class="px-5 py-4 flex items-center justify-between border-b border-slate-500/15 shrink-0">
            <div>
              <div class="text-[15px] font-bold">គ្រប់គ្រងគណនី & សមាជិក Online</div>
              <div class="text-[11px] opacity-65">Admin / Director · Live Presence & Approval</div>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" id="sd-admin-refresh-btn" class="px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-400 text-xs font-bold">Refresh</button>
              <button type="button" id="sd-admin-close-btn" class="w-8 h-8 rounded-full flex items-center justify-center bg-slate-500/15 text-sm font-bold">✕</button>
            </div>
          </div>
          <div id="sd-admin-body" class="p-5 overflow-y-auto space-y-5 text-xs"></div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    bindModalEvents();
    applyModalTheme();
  }

  function applyModalTheme() {
    const light = isLightMode();
    ['sd-auth-card', 'sd-admin-card'].forEach((id) => {
      const card = document.getElementById(id);
      if (!card) return;
      if (light) {
        card.style.background = '#ffffff';
        card.style.color = '#0f172a';
        card.style.borderColor = 'rgba(15,23,42,0.12)';
      } else {
        card.style.background = '#0f172a';
        card.style.color = '#f8fafc';
        card.style.borderColor = 'rgba(148,163,184,0.18)';
      }
    });
  }

  function showAuthAlert(msg, isError) {
    const box = document.getElementById('sd-auth-alert');
    if (!box) return;
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
      return;
    }
    box.className = 'mb-3 px-3.5 py-2.5 rounded-2xl text-xs font-medium ' +
      (isError ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30');
    box.textContent = msg;
    box.classList.remove('hidden');
  }

  let regMode = 'existing';

  async function populateRegisterDropdowns() {
    const list = await fetchDirectory(false);
    const memberSel = document.getElementById('sd-reg-member-select');
    const leaderSel = document.getElementById('sd-reg-leader-select');

    if (memberSel) {
      const unclaimed = list.filter((m) => !m.has_account);
      memberSel.innerHTML = '<option value="">-- ជ្រើសរើស ID & ឈ្មោះរបស់អ្នក --</option>' +
        unclaimed.map((m) => `<option value="${esc(m.member_code)}">${esc(m.member_code)} — ${esc(m.full_name)} (${esc(m.role)})</option>`).join('');
    }
    if (leaderSel) {
      const leaders = list.filter((m) => LEADER_ROLES.has(m.role));
      leaderSel.innerHTML = '<option value="">-- ជ្រើសរើស Leader របស់អ្នក --</option>' +
        leaders.map((m) => `<option value="${esc(m.full_name)}">${esc(m.full_name)} (${esc(m.member_code)})</option>`).join('');
    }
  }

  function switchAuthTab(tab) {
    const tabLogin = document.getElementById('sd-tab-login');
    const tabReg = document.getElementById('sd-tab-register');
    const loginForm = document.getElementById('sd-login-form');
    const regForm = document.getElementById('sd-register-form');
    const statusView = document.getElementById('sd-auth-status-view');
    const tabsWrap = document.getElementById('sd-auth-tabs');

    showAuthAlert('');
    if (statusView) statusView.classList.add('hidden');
    if (tabsWrap) tabsWrap.classList.remove('hidden');

    if (tab === 'register') {
      tabReg.className = 'py-2 rounded-xl text-xs font-bold transition-all bg-sky-500 text-white shadow';
      tabLogin.className = 'py-2 rounded-xl text-xs font-bold transition-all opacity-75';
      loginForm.classList.add('hidden');
      regForm.classList.remove('hidden');
      populateRegisterDropdowns();
    } else {
      tabLogin.className = 'py-2 rounded-xl text-xs font-bold transition-all bg-orange-500 text-white shadow';
      tabReg.className = 'py-2 rounded-xl text-xs font-bold transition-all opacity-75';
      regForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
    }
  }

  function showMemberStatusInModal(member) {
    const loginForm = document.getElementById('sd-login-form');
    const regForm = document.getElementById('sd-register-form');
    const statusView = document.getElementById('sd-auth-status-view');
    const tabsWrap = document.getElementById('sd-auth-tabs');
    const iconEl = document.getElementById('sd-status-icon');
    const titleEl = document.getElementById('sd-status-title');
    const descEl = document.getElementById('sd-status-desc');

    loginForm.classList.add('hidden');
    regForm.classList.add('hidden');
    tabsWrap.classList.add('hidden');
    statusView.classList.remove('hidden');

    if (member.approval_status === 'approved' && member.is_active) {
      iconEl.textContent = '✅';
      iconEl.className = 'w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center text-xl font-bold';
      titleEl.textContent = `${member.full_name} (${member.member_code})`;
      descEl.textContent = `តួនាទី៖ ${member.role} · Gmail៖ ${member.email || ''} · បានភ្ជាប់គណនីរួចរាល់`;
    } else if (member.approval_status === 'rejected') {
      iconEl.textContent = '⛔';
      iconEl.className = 'w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center text-xl font-bold';
      titleEl.textContent = 'គណនីត្រូវបានបដិសេធ ឬផ្អាក';
      descEl.textContent = 'សូមទាក់ទង Admin / Director ដើម្បីពិនិត្យឡើងវិញ។';
    } else {
      iconEl.textContent = '⏳';
      iconEl.className = 'w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center text-xl font-bold';
      titleEl.textContent = 'កំពុងរង់ចាំ Admin អនុម័ត (Pending)';
      descEl.textContent = `ID៖ ${member.member_code} · ឈ្មោះ៖ ${member.full_name} · សូមជូនដំណឹងទៅ Admin ដើម្បីចុច Approve។`;
    }
  }

  function bindModalEvents() {
    document.getElementById('sd-auth-close-btn').onclick = closeAuthModal;
    document.getElementById('sd-tab-login').onclick = () => switchAuthTab('login');
    document.getElementById('sd-tab-register').onclick = () => switchAuthTab('register');

    const btnExisting = document.getElementById('sd-reg-mode-existing');
    const btnNew = document.getElementById('sd-reg-mode-new');
    const wrapExisting = document.getElementById('sd-reg-existing-wrap');
    const wrapNew = document.getElementById('sd-reg-new-wrap');

    btnExisting.onclick = () => {
      regMode = 'existing';
      btnExisting.className = 'py-1.5 px-2 rounded-xl text-[11px] font-bold bg-sky-500 text-white shadow';
      btnNew.className = 'py-1.5 px-2 rounded-xl text-[11px] font-bold opacity-75';
      wrapExisting.classList.remove('hidden');
      wrapNew.classList.add('hidden');
    };
    btnNew.onclick = () => {
      regMode = 'new';
      btnNew.className = 'py-1.5 px-2 rounded-xl text-[11px] font-bold bg-sky-500 text-white shadow';
      btnExisting.className = 'py-1.5 px-2 rounded-xl text-[11px] font-bold opacity-75';
      wrapNew.classList.remove('hidden');
      wrapExisting.classList.add('hidden');
    };

    document.getElementById('sd-login-form').onsubmit = async (e) => {
      e.preventDefault();
      showAuthAlert('');
      const client = getClient();
      if (!client) return;

      const ident = document.getElementById('sd-login-identifier').value.trim();
      const password = document.getElementById('sd-login-password').value;
      const btn = document.getElementById('sd-login-submit');
      btn.disabled = true;
      btn.textContent = 'កំពុងផ្ទៀងផ្ទាត់...';

      try {
        let email = ident;
        if (!ident.includes('@')) {
          const { data: resolved, error: resErr } = await client.rpc('resolve_login_email', { p_identifier: ident });
          if (resErr || !resolved) {
            throw new Error('រកមិនឃើញ Gmail ដែលភ្ជាប់ជាមួយ ID នេះទេ (ឬមិនទាន់បានចុះឈ្មោះ)');
          }
          email = resolved;
        }
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;

        let member = await fetchCurrentMemberRow();
        if (!member && data.user) {
          member = await completePendingMetadataRegistration(data.user);
        }
        currentMember = member;
        if (!member) {
          throw new Error('គណនីនេះមិនទាន់បានភ្ជាប់ជាមួយ Team Hierarchy ទេ');
        }
        if (member.approval_status !== 'approved' || !member.is_active) {
          showMemberStatusInModal(member);
          updateStatusBadges();
          return;
        }
        syncLegacyIdentity(member);
        await startSessionAndPresence(member);
        updateStatusBadges();
        closeAuthModal();
        toast(`សូមស្វាគមន៍ ${member.full_name} (${member.member_code})!`);
      } catch (err) {
        showAuthAlert(err.message || 'ការចូលប្រើបរាជ័យ', true);
      } finally {
        btn.disabled = false;
        btn.textContent = 'ចូលប្រើប្រាស់';
      }
    };

    document.getElementById('sd-forgot-pw-btn').onclick = async () => {
      const ident = document.getElementById('sd-login-identifier').value.trim();
      if (!ident || !ident.includes('@')) {
        showAuthAlert('សូមវាយ Gmail របស់អ្នកក្នុងប្រអប់ខាងលើជាមុនសិន រួចចុចភ្លេចពាក្យសម្ងាត់', true);
        return;
      }
      const client = getClient();
      const { error } = await client.auth.resetPasswordForEmail(ident);
      if (error) {
        showAuthAlert(error.message, true);
      } else {
        showAuthAlert('បានផ្ញើ Link កំណត់ពាក្យសម្ងាត់ថ្មីទៅកាន់ Gmail របស់អ្នកហើយ!', false);
      }
    };

    document.getElementById('sd-register-form').onsubmit = async (e) => {
      e.preventDefault();
      showAuthAlert('');
      const client = getClient();
      if (!client) return;

      const email = document.getElementById('sd-reg-email').value.trim().toLowerCase();
      const pw1 = document.getElementById('sd-reg-password').value;
      const pw2 = document.getElementById('sd-reg-password2').value;
      const memberCode = document.getElementById('sd-reg-member-select').value;
      const fullName = document.getElementById('sd-reg-fullname').value.trim();
      const leaderName = document.getElementById('sd-reg-leader-select').value;

      if (pw1 !== pw2) {
        showAuthAlert('ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ!', true);
        return;
      }
      if (regMode === 'existing' && !memberCode) {
        showAuthAlert('សូមជ្រើសរើស ID និងឈ្មោះរបស់អ្នក!', true);
        return;
      }
      if (regMode === 'new' && (!fullName || !leaderName)) {
        showAuthAlert('សូមបញ្ចូលឈ្មោះពេញ និងជ្រើសរើស Leader!', true);
        return;
      }

      const btn = document.getElementById('sd-reg-submit');
      btn.disabled = true;
      btn.textContent = 'កំពុងបង្កើតគណនី...';

      try {
        const { data, error } = await client.auth.signUp({
          email,
          password: pw1,
          options: {
            data: {
              sd_reg_mode: regMode,
              sd_member_code: memberCode || null,
              sd_full_name: fullName || null,
              sd_leader_code: leaderName || null
            }
          }
        });
        if (error) throw error;

        if (data.session) {
          const { error: rpcErr } = await client.rpc('submit_member_registration', {
            p_mode: regMode,
            p_member_code: memberCode || null,
            p_full_name: fullName || null,
            p_leader_code: leaderName || null,
            p_email: email
          });
          if (rpcErr) throw rpcErr;
          currentMember = await fetchCurrentMemberRow();
          directoryCache = null;
          if (currentMember) {
            showMemberStatusInModal(currentMember);
          } else {
            showAuthAlert('បានផ្ញើសំណើរួចរាល់! សូមរង់ចាំ Admin អនុម័ត។', false);
          }
        } else {
          showAuthAlert('សូមបើក Gmail របស់អ្នកដើម្បីចុចបញ្ជាក់ Email រួចត្រឡប់មក Login ចូលម្តងទៀត!', false);
        }
        updateStatusBadges();
      } catch (err) {
        showAuthAlert(err.message || 'ការចុះឈ្មោះបរាជ័យ', true);
      } finally {
        btn.disabled = false;
        btn.textContent = 'ផ្ញើសំណើចុះឈ្មោះ (រង់ចាំ Admin Approve)';
      }
    };

    document.getElementById('sd-status-refresh-btn').onclick = async () => {
      currentMember = await fetchCurrentMemberRow();
      updateStatusBadges();
      if (currentMember && currentMember.approval_status === 'approved' && currentMember.is_active) {
        syncLegacyIdentity(currentMember);
        await startSessionAndPresence(currentMember);
        closeAuthModal();
        toast(`គណនី ${currentMember.full_name} ត្រូវបានអនុម័តហើយ!`);
      } else if (currentMember) {
        showMemberStatusInModal(currentMember);
      }
    };

    document.getElementById('sd-status-logout-btn').onclick = () => logout(true);
    document.getElementById('sd-admin-close-btn').onclick = closeAdminModal;
    document.getElementById('sd-admin-refresh-btn').onclick = () => renderAdminModalContent();
  }

  function openAuthModal(initialTab) {
    ensureModalsInjected();
    applyModalTheme();
    const modal = document.getElementById('sd-supabase-auth-modal');
    if (!modal) return;
    if (currentMember && currentMember.approval_status !== 'approved') {
      showMemberStatusInModal(currentMember);
    } else if (currentMember && !initialTab) {
      showMemberStatusInModal(currentMember);
    } else {
      switchAuthTab(initialTab || 'login');
    }
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  }

  function closeAuthModal() {
    const modal = document.getElementById('sd-supabase-auth-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
  }

  async function renderAdminModalContent() {
    const body = document.getElementById('sd-admin-body');
    const client = getClient();
    if (!body || !client) return;

    body.innerHTML = '<div class="text-center py-6 opacity-70">កំពុងទាញទិន្នន័យ...</div>';

    const [{ data: pending }, { data: logs }, dir] = await Promise.all([
      client.from('members').select('id, member_code, full_name, email, role, leader_code, requested_at').eq('approval_status', 'pending').order('requested_at', { ascending: false }),
      client.from('audit_logs').select('actor_code, action, new_data, created_at').in('action', ['LOGIN', 'LOGOUT', 'REGISTER', 'APPROVE']).order('created_at', { ascending: false }).limit(20),
      fetchDirectory(true)
    ]);

    const leaders = dir.filter((m) => LEADER_ROLES.has(m.role));
    const onlineArr = Object.values(onlineUsersMap);

    const onlineHtml = onlineArr.length
      ? onlineArr.map((u) => `
          <div class="flex items-center justify-between px-3 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span class="font-bold">${esc(u.full_name)}</span>
              <span class="opacity-65">(${esc(u.member_code)})</span>
            </div>
            <div class="opacity-75 text-[11px]">${esc(u.role)} · ${esc(u.device || '')}</div>
          </div>`).join('')
      : '<div class="opacity-60 px-3 py-2">មិនទាន់មានសមាជិក Online ផ្សេងទៀតទេ</div>';

    const pendingList = Array.isArray(pending) ? pending : [];
    const pendingHtml = pendingList.length
      ? pendingList.map((p) => `
          <div class="p-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-2">
            <div class="flex items-center justify-between">
              <div><span class="font-bold text-amber-400">${esc(p.member_code)}</span> · <span class="font-bold">${esc(p.full_name)}</span></div>
              <span class="text-[10px] opacity-65">${p.requested_at ? new Date(p.requested_at).toLocaleString() : ''}</span>
            </div>
            <div class="text-[11px] opacity-80">Gmail: ${esc(p.email || '—')} · Leader: ${esc(p.leader_code || '—')}</div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <select data-approve-role="${esc(p.id)}" class="px-2 py-1.5 rounded-xl border border-slate-500/25 bg-slate-500/10 text-[11px]">
                ${['Member', 'Leader', 'Manager', 'Director', 'Admin'].map((r) => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
              <select data-approve-leader="${esc(p.id)}" class="px-2 py-1.5 rounded-xl border border-slate-500/25 bg-slate-500/10 text-[11px]">
                <option value="">-- Leader --</option>
                ${leaders.map((l) => `<option value="${esc(l.full_name)}" ${p.leader_code === l.full_name ? 'selected' : ''}>${esc(l.full_name)}</option>`).join('')}
              </select>
            </div>
            <div class="flex gap-2 pt-1">
              <button type="button" onclick="window.SDSupabase._decide('${esc(p.id)}','approved')" class="flex-1 py-1.5 rounded-xl bg-emerald-500 text-white font-bold">✅ Approve</button>
              <button type="button" onclick="window.SDSupabase._decide('${esc(p.id)}','rejected')" class="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-400 font-bold">❌ Reject</button>
            </div>
          </div>`).join('')
      : '<div class="opacity-60 px-3 py-2">មិនមានសំណើរង់ចាំអនុម័តទេ</div>';

    const logList = Array.isArray(logs) ? logs : [];
    const logsHtml = logList.length
      ? logList.map((l) => `
          <div class="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-500/5">
            <div><span class="font-bold">${esc(l.action)}</span> · ${esc(l.actor_code)} ${l.new_data && l.new_data.full_name ? '(' + esc(l.new_data.full_name) + ')' : ''}</div>
            <div class="text-[10px] opacity-60">${new Date(l.created_at).toLocaleString()}</div>
          </div>`).join('')
      : '<div class="opacity-60 px-3 py-2">មិនទាន់មានប្រវត្តិ</div>';

    body.innerHTML = `
      <div class="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-between gap-3">
        <div>
          <div class="font-bold text-xs">🔄 Sync ទិន្នន័យថ្មីពី Google Sheet (Master Data)</div>
          <div class="text-[11px] opacity-75">ទាញតែជួរថ្មីៗក្រោយលេខចុងក្រោយចូល Supabase ដោយមិនស្ទួន</div>
        </div>
        <button type="button" id="sd-admin-sync-sheet-btn" class="px-3.5 py-2 rounded-xl bg-sky-500 text-white font-bold text-xs shrink-0 shadow">Sync ឥឡូវ</button>
      </div>
      <div>
        <div class="font-bold text-sm mb-2">🟢 កំពុង Online (${onlineArr.length} នាក់)</div>
        <div class="space-y-1.5">${onlineHtml}</div>
      </div>
      <div>
        <div class="font-bold text-sm mb-2">⏳ សំណើសុំបើកគណនី (${pendingList.length})</div>
        <div class="space-y-2">${pendingHtml}</div>
      </div>
      <div>
        <div class="font-bold text-sm mb-2">📜 ប្រវត្តិ Login / Register ថ្មីៗ</div>
        <div class="space-y-1">${logsHtml}</div>
      </div>
    `;

    const syncBtn = document.getElementById('sd-admin-sync-sheet-btn');
    if (syncBtn) {
      syncBtn.onclick = async () => {
        if (!global.SDSupabaseData) return;
        syncBtn.disabled = true;
        syncBtn.textContent = 'កំពុង Sync...';
        try {
          const res = await global.SDSupabaseData.syncNewOrdersFromMasterSheet();
          toast(res.synced > 0 ? `Sync ជោគជ័យ ${res.synced} ជួរថ្មី!` : 'ទិន្នន័យទាន់សម័យរួចហើយ (0 ជួរថ្មី)');
          renderAdminModalContent();
        } catch (err) {
          toast('Sync បរាជ័យ៖ ' + (err.message || err));
        } finally {
          syncBtn.disabled = false;
          syncBtn.textContent = 'Sync ឥឡូវ';
        }
      };
    }
  }

  function renderAdminModalIfOpen() {
    const modal = document.getElementById('sd-supabase-admin-modal');
    if (modal && !modal.classList.contains('hidden')) {
      renderAdminModalContent();
    }
  }

  function openAdminModal() {
    ensureModalsInjected();
    applyModalTheme();
    if (!currentMember || !ADMIN_ROLES.has(currentMember.role)) {
      toast('មុខងារនេះសម្រាប់ Admin / Director ប៉ុណ្ណោះ!');
      return;
    }
    const modal = document.getElementById('sd-supabase-admin-modal');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    renderAdminModalContent();
  }

  function closeAdminModal() {
    const modal = document.getElementById('sd-supabase-admin-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
  }

  async function decideMember(memberId, decision) {
    const client = getClient();
    if (!client) return;
    const roleEl = document.querySelector(`[data-approve-role="${memberId}"]`);
    const leaderEl = document.querySelector(`[data-approve-leader="${memberId}"]`);
    const { error } = await client.rpc('admin_decide_member', {
      p_member_id: memberId,
      p_decision: decision,
      p_role: roleEl ? roleEl.value : null,
      p_leader_code: leaderEl ? leaderEl.value : null
    });
    if (error) {
      toast('Error: ' + error.message);
      return;
    }
    toast(decision === 'approved' ? 'បានអនុម័តគណនីជោគជ័យ!' : 'បានបដិសេធគណនី!');
    renderAdminModalContent();
  }

  async function logout(skipConfirm) {
    if (!skipConfirm) {
      const ok = global.confirm('តើអ្នកពិតជាចង់ចាកចេញ (Log Out) មែនទេ?');
      if (!ok) return;
    }
    const client = getClient();
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    if (client) {
      try {
        if (presenceChannel) {
          await presenceChannel.untrack();
          await client.removeChannel(presenceChannel);
        }
        if (currentSessionId) {
          await client.from('user_sessions').update({ is_active: false, logout_at: new Date().toISOString() }).eq('id', currentSessionId);
        }
        if (currentMember) {
          await client.from('audit_logs').insert({
            actor_code: currentMember.member_code,
            action: 'LOGOUT',
            table_name: 'user_sessions',
            record_id: currentSessionId
          });
        }
        await client.auth.signOut();
      } catch (e) {
        console.warn('[SDSupabase] logout cleanup:', e.message);
      }
    }
    currentMember = null;
    currentSessionId = null;
    onlineUsersMap = {};
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (_) {}
    global.location.reload();
  }

  async function init() {
    ensureModalsInjected();
    const client = getClient();
    if (!client) return;

    const { data: sessData } = await client.auth.getSession();
    if (sessData && sessData.session) {
      let member = await fetchCurrentMemberRow();
      if (!member && sessData.session.user) {
        member = await completePendingMetadataRegistration(sessData.session.user);
      }
      currentMember = member;
      if (member && member.approval_status === 'approved' && member.is_active) {
        syncLegacyIdentity(member);
        await startSessionAndPresence(member);
      }
    }
    updateStatusBadges();

    client.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_OUT') {
        currentMember = null;
        updateStatusBadges();
      } else if (event === 'SIGNED_IN' && session && !currentMember) {
        let member = await fetchCurrentMemberRow();
        if (!member && session.user) {
          member = await completePendingMetadataRegistration(session.user);
        }
        currentMember = member;
        if (member && member.approval_status === 'approved' && member.is_active) {
          syncLegacyIdentity(member);
          await startSessionAndPresence(member);
        }
        updateStatusBadges();
      }
    });
  }

  global.SDSupabase = {
    init,
    getClient,
    getMember: () => currentMember,
    getOnlineUsers: () => Object.values(onlineUsersMap),
    isAdminOrDirector: () => Boolean(currentMember && ADMIN_ROLES.has(currentMember.role)),
    openAuthModal,
    closeAuthModal,
    openAdminModal,
    closeAdminModal,
    logout,
    _decide: decideMember
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
