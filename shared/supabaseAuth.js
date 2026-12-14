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

  let leaderNamesCache = null;

  async function fetchLeaderNames() {
    if (leaderNamesCache) return leaderNamesCache;
    const client = getClient();
    if (!client) return [];
    const { data, error } = await client.rpc('get_leader_names');
    if (error) {
      console.warn('[SDSupabase] leader names error:', error.message);
      return [];
    }
    leaderNamesCache = Array.isArray(data) ? data.map((r) => r.full_name).filter(Boolean) : [];
    return leaderNamesCache;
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
      localStorage.setItem('sd_onboarding_completed', 'true');
      if (ADMIN_ROLES.has(member.role)) {
        localStorage.setItem('sd_master_admin_authenticated', 'true');
      }
      const gate = document.getElementById('onboarding-gate');
      if (gate && !gate.classList.contains('hidden')) {
        gate.classList.add('hidden');
        if (typeof global.setDockVisible === 'function') global.setDockVisible(true);
        if (typeof global.manualReload === 'function') global.manualReload(false);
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

    const deskAdminBtn = document.getElementById('desktop-admin-btn');
    if (deskAdminBtn) {
      deskAdminBtn.style.display = (currentMember && ADMIN_ROLES.has(currentMember.role)) ? 'flex' : 'none';
    }

    const profileSub = document.getElementById('sd-profile-auth-sub');
    if (profileSub) {
      if (!currentMember) {
        profileSub.textContent = 'ចូលប្រើ / ចុះឈ្មោះ · ទិន្នន័យផ្ទាល់ខ្លួន';
      } else if (currentMember.approval_status === 'pending') {
        profileSub.textContent = `${currentMember.member_code} · រង់ចាំ Admin អនុម័ត`;
      } else {
        profileSub.textContent = `${currentMember.member_code} · ${currentMember.role} · ${currentMember.email || ''}`;
      }
    }
  }

  function getLogoSrc() {
    const isDesktopPath = global.location && global.location.pathname.indexOf('/desktop') !== -1;
    return isDesktopPath ? 'assets/bostar-gold-crest.png' : 'bostar-gold-crest.png';
  }

  function ensureModalsInjected() {
    if (!document.getElementById('sd-supabase-modal-css')) {
      const style = document.createElement('style');
      style.id = 'sd-supabase-modal-css';
      style.textContent = `
        .sd-sb-overlay {
          position: fixed; inset: 0; z-index: 99998;
          display: flex; align-items: center; justify-content: center; padding: 16px;
          background: rgba(2, 6, 23, 0.72);
          backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
          font-family: 'Kantumruy Pro', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          box-sizing: border-box;
        }
        .sd-sb-overlay.hidden { display: none !important; }
        #sd-supabase-admin-modal { z-index: 99999; }
        .sd-sb-card {
          width: 100%; max-width: 430px; border-radius: 26px;
          border: 1px solid rgba(148, 163, 184, 0.22);
          box-shadow: 0 28px 60px -12px rgba(0, 0, 0, 0.55);
          overflow: hidden; max-height: 92vh; overflow-y: auto;
          box-sizing: border-box;
        }
        .sd-sb-card-lg { max-width: 580px; display: flex; flex-direction: column; max-height: 90vh; }
        .sd-sb-card *, .sd-sb-card *::before, .sd-sb-card *::after { box-sizing: border-box; }
        .sd-sb-card .hidden { display: none !important; }
        .sd-sb-header {
          padding: 18px 20px 14px; display: flex; align-items: center; justify-content: space-between;
          gap: 12px; border-bottom: 1px solid rgba(148, 163, 184, 0.16);
        }
        .sd-sb-brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .sd-sb-logo-wrap {
          width: 42px; height: 42px; border-radius: 14px; flex-shrink: 0;
          background: linear-gradient(135deg, rgba(249,115,22,0.16), rgba(245,158,11,0.12));
          border: 1px solid rgba(249,115,22,0.32);
          display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 4px;
        }
        .sd-sb-logo-wrap img { width: 100%; height: 100%; object-fit: contain; display: block; }
        .sd-sb-title { font-size: 15.5px; font-weight: 800; line-height: 1.25; margin: 0; }
        .sd-sb-sub { font-size: 11px; opacity: 0.68; margin-top: 2px; line-height: 1.3; }
        .sd-sb-close {
          width: 34px; height: 34px; border-radius: 50%; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: rgba(148, 163, 184, 0.14); color: inherit; border: 0;
          cursor: pointer; transition: background 0.15s, transform 0.15s;
        }
        .sd-sb-close:hover { background: rgba(148, 163, 184, 0.26); }
        .sd-sb-close:active { transform: scale(0.94); }
        .sd-sb-body { padding: 18px 20px 22px; }
        .sd-sb-tabs {
          display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
          padding: 4px; border-radius: 16px; background: rgba(148, 163, 184, 0.12);
          margin-bottom: 16px;
        }
        .sd-sb-tab {
          padding: 9px 10px; border-radius: 12px; font-size: 12.5px; font-weight: 700;
          border: 0; cursor: pointer; background: transparent; color: inherit; opacity: 0.72;
          transition: all 0.18s; font-family: inherit;
        }
        .sd-sb-tab.active-login {
          background: linear-gradient(135deg, #f97316, #f59e0b); color: #ffffff; opacity: 1;
          box-shadow: 0 4px 12px rgba(249, 115, 22, 0.32);
        }
        .sd-sb-tab.active-register {
          background: linear-gradient(135deg, #0ea5e9, #2563eb); color: #ffffff; opacity: 1;
          box-shadow: 0 4px 12px rgba(14, 165, 233, 0.32);
        }
        .sd-sb-alert {
          margin-bottom: 14px; padding: 10px 14px; border-radius: 14px;
          font-size: 12px; font-weight: 600; line-height: 1.45;
        }
        .sd-sb-alert.is-error { background: rgba(244, 63, 94, 0.14); color: #f43f5e; border: 1px solid rgba(244, 63, 94, 0.28); }
        .sd-sb-alert.is-ok { background: rgba(16, 185, 129, 0.14); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.28); }
        .sd-sb-form { display: flex; flex-direction: column; gap: 13px; }
        .sd-sb-field label {
          display: block; font-size: 11.5px; font-weight: 700; opacity: 0.8; margin-bottom: 6px;
        }
        .sd-sb-input-wrap { position: relative; display: flex; align-items: center; }
        .sd-sb-card input, .sd-sb-card select {
          width: 100%; padding: 11px 14px; border-radius: 14px;
          border: 1px solid rgba(148, 163, 184, 0.28);
          background: rgba(148, 163, 184, 0.08);
          color: inherit; font-size: 13.5px; outline: none; font-family: inherit;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .sd-sb-input-wrap input { padding-right: 42px; }
        .sd-sb-card input:focus, .sd-sb-card select:focus {
          border-color: #f97316; box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.15);
        }
        .sd-sb-eye {
          position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
          width: 28px; height: 28px; border-radius: 8px; border: 0; background: transparent;
          color: inherit; opacity: 0.6; cursor: pointer; display: flex; align-items: center; justify-content: center;
        }
        .sd-sb-eye:hover { opacity: 1; background: rgba(148, 163, 184, 0.14); }
        .sd-sb-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .sd-sb-submit {
          width: 100%; padding: 12px 16px; border-radius: 14px; border: 0;
          color: #ffffff; font-size: 13.5px; font-weight: 800; cursor: pointer;
          font-family: inherit; transition: transform 0.15s, opacity 0.15s;
          margin-top: 2px;
        }
        .sd-sb-submit:active { transform: scale(0.99); }
        .sd-sb-submit:disabled { opacity: 0.65; cursor: wait; }
        .sd-sb-submit-login { background: linear-gradient(135deg, #f97316, #f59e0b); box-shadow: 0 8px 20px rgba(249, 115, 22, 0.28); }
        .sd-sb-submit-reg { background: linear-gradient(135deg, #0ea5e9, #2563eb); box-shadow: 0 8px 20px rgba(14, 165, 233, 0.28); }
        .sd-sb-footer-row {
          display: flex; align-items: center; justify-content: space-between; gap: 8px;
          padding-top: 4px; font-size: 11.5px;
        }
        .sd-sb-link {
          background: transparent; border: 0; padding: 0; color: #f97316;
          font-size: 11.5px; font-weight: 700; cursor: pointer; font-family: inherit;
        }
        .sd-sb-link:hover { text-decoration: underline; }
        .sd-sb-muted { opacity: 0.6; font-size: 11px; }
        .sd-sb-status { text-align: center; padding: 10px 4px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
        .sd-sb-status-icon {
          width: 52px; height: 52px; border-radius: 16px;
          display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800;
        }
        .sd-sb-status-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; padding-top: 6px; }
        .sd-sb-btn-soft {
          padding: 10px 12px; border-radius: 14px; border: 0; font-size: 12px; font-weight: 700;
          cursor: pointer; font-family: inherit;
        }
        .sd-sb-btn-sky { background: rgba(14, 165, 233, 0.15); color: #0ea5e9; }
        .sd-sb-btn-rose { background: rgba(244, 63, 94, 0.15); color: #f43f5e; }
        .sd-sb-admin-body { padding: 18px 20px; overflow-y: auto; display: flex; flex-direction: column; gap: 18px; font-size: 12.5px; }
        .sd-sb-hint { font-size: 10.5px; opacity: 0.62; margin-top: 4px; line-height: 1.35; }
      `;
      document.head.appendChild(style);
    }
    if (document.getElementById('sd-supabase-auth-modal')) return;

    const eyeSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
    const closeSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <!-- Auth Modal (Login / Register / Status) -->
      <div id="sd-supabase-auth-modal" class="sd-sb-overlay hidden" style="display:none;">
        <div id="sd-auth-card" class="sd-sb-card">
          <div class="sd-sb-header">
            <div class="sd-sb-brand">
              <div class="sd-sb-logo-wrap">
                <img src="${getLogoSrc()}" alt="BostarGroup" onerror="this.style.display='none'">
              </div>
              <div>
                <div class="sd-sb-title">គណនី BostarGroup</div>
                <div class="sd-sb-sub">ចូលប្រើដោយសុវត្ថិភាព · ID & Gmail</div>
              </div>
            </div>
            <button type="button" id="sd-auth-close-btn" class="sd-sb-close" title="បិទ" aria-label="បិទ">${closeSvg}</button>
          </div>

          <div class="sd-sb-body">
            <!-- Tabs -->
            <div id="sd-auth-tabs" class="sd-sb-tabs">
              <button type="button" id="sd-tab-login" class="sd-sb-tab active-login">ចូលប្រើ (Login)</button>
              <button type="button" id="sd-tab-register" class="sd-sb-tab">ចុះឈ្មោះថ្មី (Register)</button>
            </div>

            <div id="sd-auth-alert" class="sd-sb-alert hidden"></div>

            <!-- Login Form -->
            <form id="sd-login-form" class="sd-sb-form">
              <div class="sd-sb-field">
                <label for="sd-login-identifier">Gmail ឬ លេខសម្គាល់ ID របស់អ្នក</label>
                <input id="sd-login-identifier" type="text" autocomplete="username" placeholder="ឧ. name@gmail.com ឬ B0000" required />
              </div>
              <div class="sd-sb-field">
                <label for="sd-login-password">ពាក្យសម្ងាត់ (Password)</label>
                <div class="sd-sb-input-wrap">
                  <input id="sd-login-password" type="password" autocomplete="current-password" placeholder="វាយពាក្យសម្ងាត់របស់អ្នក" required />
                  <button type="button" class="sd-sb-eye" data-toggle-pw="sd-login-password" title="បង្ហាញ/លាក់ពាក្យសម្ងាត់">${eyeSvg}</button>
                </div>
              </div>
              <button type="submit" id="sd-login-submit" class="sd-sb-submit sd-sb-submit-login">ចូលប្រើប្រាស់</button>
              <div class="sd-sb-footer-row">
                <button type="button" id="sd-forgot-pw-btn" class="sd-sb-link">ភ្លេចពាក្យសម្ងាត់?</button>
                <span class="sd-sb-muted">ចងចាំការចូលប្រើលើឧបករណ៍នេះ</span>
              </div>
            </form>

            <!-- Register Form (Single clean & secure form — ZERO public ID list) -->
            <form id="sd-register-form" class="sd-sb-form hidden">
              <div class="sd-sb-field">
                <label for="sd-reg-fullname">ឈ្មោះពេញរបស់អ្នក (ភាសាខ្មែរ ឬ ឡាតាំង)</label>
                <input id="sd-reg-fullname" type="text" placeholder="ឧ. សុខ ដារ៉ា" required />
              </div>

              <div class="sd-sb-grid2">
                <div class="sd-sb-field">
                  <label for="sd-reg-member-code">លេខសម្គាល់ ID (បើមាន)</label>
                  <input id="sd-reg-member-code" type="text" placeholder="ឧ. B0000 ឬទុកទទេ" style="text-transform:uppercase;" />
                </div>
                <div class="sd-sb-field">
                  <label for="sd-reg-leader-select">ថ្នាក់ដឹកនាំ (Leader)</label>
                  <select id="sd-reg-leader-select">
                    <option value="">-- ជ្រើសរើស Leader --</option>
                  </select>
                </div>
              </div>
              <div class="sd-sb-hint">បើជាសមាជិកថ្មីមិនទាន់មាន ID សូមទុកប្រអប់ ID ទទេ — ប្រព័ន្ធនឹងបង្កើត ID ថ្មីជូនពេល Admin អនុម័ត។</div>

              <div class="sd-sb-field">
                <label for="sd-reg-email">Gmail របស់អ្នក</label>
                <input id="sd-reg-email" type="email" autocomplete="email" placeholder="name@gmail.com" required />
              </div>
              <div class="sd-sb-grid2">
                <div class="sd-sb-field">
                  <label for="sd-reg-password">ពាក្យសម្ងាត់ (≥ 6 ខ្ទង់)</label>
                  <div class="sd-sb-input-wrap">
                    <input id="sd-reg-password" type="password" minlength="6" autocomplete="new-password" placeholder="••••••" required />
                    <button type="button" class="sd-sb-eye" data-toggle-pw="sd-reg-password" title="បង្ហាញ/លាក់">${eyeSvg}</button>
                  </div>
                </div>
                <div class="sd-sb-field">
                  <label for="sd-reg-password2">បញ្ជាក់ពាក្យសម្ងាត់</label>
                  <div class="sd-sb-input-wrap">
                    <input id="sd-reg-password2" type="password" minlength="6" autocomplete="new-password" placeholder="••••••" required />
                    <button type="button" class="sd-sb-eye" data-toggle-pw="sd-reg-password2" title="បង្ហាញ/លាក់">${eyeSvg}</button>
                  </div>
                </div>
              </div>
              <button type="submit" id="sd-reg-submit" class="sd-sb-submit sd-sb-submit-reg">ផ្ញើសំណើចុះឈ្មោះ (រង់ចាំ Admin Approve)</button>
            </form>

            <!-- Pending / Logged-in View -->
            <div id="sd-auth-status-view" class="sd-sb-status hidden">
              <div id="sd-status-icon" class="sd-sb-status-icon">⏳</div>
              <div id="sd-status-title" class="sd-sb-title">កំពុងរង់ចាំ Admin អនុម័ត</div>
              <div id="sd-status-desc" class="sd-sb-sub" style="font-size:12px;"></div>
              <div class="sd-sb-status-actions">
                <button type="button" id="sd-status-refresh-btn" class="sd-sb-btn-soft sd-sb-btn-sky">ពិនិត្យម្តងទៀត</button>
                <button type="button" id="sd-status-logout-btn" class="sd-sb-btn-soft sd-sb-btn-rose">ចាកចេញ (Logout)</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Admin Approval & Online Users Modal -->
      <div id="sd-supabase-admin-modal" class="sd-sb-overlay hidden" style="display:none;">
        <div id="sd-admin-card" class="sd-sb-card sd-sb-card-lg">
          <div class="sd-sb-header">
            <div class="sd-sb-brand">
              <div class="sd-sb-logo-wrap">
                <img src="${getLogoSrc()}" alt="BostarGroup" onerror="this.style.display='none'">
              </div>
              <div>
                <div class="sd-sb-title">គ្រប់គ្រងគណនី & សមាជិក Online</div>
                <div class="sd-sb-sub">Admin / Director · Live Presence & Approval</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="sd-admin-refresh-btn" class="sd-sb-btn-soft sd-sb-btn-sky" style="padding:7px 12px;">Refresh</button>
              <button type="button" id="sd-admin-close-btn" class="sd-sb-close" title="បិទ" aria-label="បិទ">${closeSvg}</button>
            </div>
          </div>
          <div id="sd-admin-body" class="sd-sb-admin-body"></div>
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
      box.className = 'sd-sb-alert hidden';
      box.textContent = '';
      return;
    }
    box.className = 'sd-sb-alert ' + (isError ? 'is-error' : 'is-ok');
    box.textContent = msg;
  }

  async function populateRegisterDropdowns() {
    const leaders = await fetchLeaderNames();
    const leaderSel = document.getElementById('sd-reg-leader-select');
    if (leaderSel) {
      leaderSel.innerHTML = '<option value="">-- ជ្រើសរើស Leader --</option>' +
        leaders.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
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
      tabReg.className = 'sd-sb-tab active-register';
      tabLogin.className = 'sd-sb-tab';
      loginForm.classList.add('hidden');
      regForm.classList.remove('hidden');
      populateRegisterDropdowns();
    } else {
      tabLogin.className = 'sd-sb-tab active-login';
      tabReg.className = 'sd-sb-tab';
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

    document.querySelectorAll('[data-toggle-pw]').forEach((eyeBtn) => {
      eyeBtn.onclick = () => {
        const inp = document.getElementById(eyeBtn.getAttribute('data-toggle-pw'));
        if (!inp) return;
        inp.type = inp.type === 'password' ? 'text' : 'password';
      };
    });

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
          const { data: resolved, error: resErr } = await client.rpc('resolve_login_email', { p_identifier: ident.toUpperCase() });
          if (resErr || !resolved) {
            throw new Error('រកមិនឃើញគណនីដែលភ្ជាប់ជាមួយ ID នេះទេ (ឬមិនទាន់បានចុះឈ្មោះ)');
          }
          email = resolved;
        }
        const { data, error } = await client.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) {
          if (/invalid login credentials/i.test(error.message || '')) {
            throw new Error('អ៊ីមែល/ID ឬ ពាក្យសម្ងាត់មិនត្រឹមត្រូវ! សូមចុចរូបភ្នែកដើម្បីពិនិត្យពាក្យសម្ងាត់ ឬចុច "ភ្លេចពាក្យសម្ងាត់?"');
          }
          throw error;
        }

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
      let ident = document.getElementById('sd-login-identifier').value.trim();
      const client = getClient();
      if (!ident) {
        showAuthAlert('សូមវាយ Gmail ឬ ID របស់អ្នកក្នុងប្រអប់ខាងលើជាមុនសិន រួចចុចភ្លេចពាក្យសម្ងាត់', true);
        return;
      }
      if (!ident.includes('@')) {
        const { data: resolved } = await client.rpc('resolve_login_email', { p_identifier: ident.toUpperCase() });
        if (!resolved) {
          showAuthAlert('រកមិនឃើញ Gmail សម្រាប់ ID នេះទេ សូមវាយ Gmail ដោយផ្ទាល់', true);
          return;
        }
        ident = resolved;
      }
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
      const memberCode = document.getElementById('sd-reg-member-code').value.trim().toUpperCase();
      const fullName = document.getElementById('sd-reg-fullname').value.trim();
      const leaderName = document.getElementById('sd-reg-leader-select').value;
      const regMode = memberCode ? 'existing' : 'new';

      if (pw1 !== pw2) {
        showAuthAlert('ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ!', true);
        return;
      }
      if (!fullName) {
        showAuthAlert('សូមបញ្ចូលឈ្មោះពេញរបស់អ្នក!', true);
        return;
      }
      if (regMode === 'new' && !leaderName) {
        showAuthAlert('សូមជ្រើសរើសថ្នាក់ដឹកនាំ (Leader) របស់អ្នក!', true);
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
