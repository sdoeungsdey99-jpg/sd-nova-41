/**
 * SD Nova 4.1 — Unified BostarGroup Cloud Account, 3-Factor Existing Member Claim,
 * New Member Registration (12 Leaders), 6-Digit Email OTP, Full-Screen Account Management & Live Online Presence
 * Shared across Mobile (index.html) and Desktop (desktop/index.html)
 */
(function (global) {
  'use strict';

  const SUPABASE_URL = 'https://mcwgbhfqxpgpbpenfqyf.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jd2diaGZxeHBncGJwZW5mcXlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMTMxMjIsImV4cCI6MjExMjc4OTEyMn0.EwP8Ye9SYmkb9Y8RyHkN5ycuTrJRS2nZ2WcKy-X2cWU';
  const ADMIN_TELEGRAM_URL = 'https://t.me/sdoeung_sd';

  const ADMIN_ROLES = new Set(['Admin', 'Director', 'CEO', 'CO']);

  let sbClient = null;
  let currentMember = null;
  let currentSessionId = null;
  let presenceChannel = null;
  let heartbeatTimer = null;
  let onlineUsersMap = {};
  let directoryCache = null;
  let leaderNamesCache = null;
  let activeAdminTab = 'online';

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
    const html = document.documentElement;
    const body = document.body;
    return Boolean(
      (html && (html.classList.contains('light-mode') || html.classList.contains('light-theme'))) ||
      (body && (body.classList.contains('light-mode') || body.classList.contains('light-theme')))
    );
  }

  function toast(msg) {
    if (typeof global.showToastNotification === 'function') {
      global.showToastNotification(msg);
      return;
    }
    if (typeof global.showToast === 'function') {
      global.showToast(msg, 'info');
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

  function getLogoSrc() {
    const isDesktopPath = global.location && global.location.pathname.indexOf('/desktop') !== -1;
    return isDesktopPath ? 'assets/bostar-gold-crest.png' : 'bostar-gold-crest.png';
  }

  function formatShortDateTime(iso) {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '—';
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      return `${dd}/${mm} · ${hh}:${mi}`;
    } catch (_) {
      return '—';
    }
  }

  async function fetchLeaderNames() {
    if (leaderNamesCache && leaderNamesCache.length > 0) return leaderNamesCache;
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
    if (error) return [];
    directoryCache = Array.isArray(data) ? data : [];
    return directoryCache;
  }

  async function fetchCurrentMemberRow() {
    const client = getClient();
    if (!client) return null;
    const { data: userRes } = await client.auth.getUser();
    const user = userRes && userRes.user;
    if (!user) return null;

    const { data, error } = await client
      .from('members')
      .select('*')
      .eq('auth_user_id', user.id)
      .maybeSingle();

    if (error) {
      console.warn('[SDSupabase] member lookup error:', error.message);
      return null;
    }
    return data || null;
  }

  async function completePendingMetadataRegistration(user) {
    const client = getClient();
    if (!client || !user || !user.user_metadata) return null;
    const meta = user.user_metadata;
    try {
      if (meta.sd_reg_mode === 'claim' && meta.sd_member_code) {
        await client.rpc('claim_existing_member_account', {
          p_member_code: meta.sd_member_code,
          p_full_name_km: meta.sd_full_name_km || '',
          p_full_name_en: meta.sd_full_name_en || '',
          p_email: user.email || ''
        });
      } else if (meta.sd_reg_mode === 'new' && meta.sd_full_name_km) {
        await client.rpc('register_new_member', {
          p_full_name_km: meta.sd_full_name_km,
          p_full_name_en: meta.sd_full_name_en || '',
          p_leader_name: meta.sd_leader_code || '',
          p_email: user.email || ''
        });
      }
    } catch (e) {
      console.warn('[SDSupabase] auto-complete registration:', e.message);
    }
    return await fetchCurrentMemberRow();
  }

  function syncLegacyIdentity(member) {
    if (!member) return;
    try {
      localStorage.removeItem('sd_demo_mode');
      localStorage.setItem('sd_supabase_member_code', member.member_code || '');
      localStorage.setItem('sd_supabase_full_name', member.full_name || '');
      localStorage.setItem('sd_supabase_full_name_en', member.full_name_en || '');
      localStorage.setItem('sd_supabase_role', member.role || 'Member');
      localStorage.setItem('sd_last_seller', member.full_name || '');
      localStorage.setItem('sd_onboarding_completed', 'true');
      if (ADMIN_ROLES.has(member.role)) {
        localStorage.setItem('sd_master_admin_authenticated', 'true');
      } else {
        localStorage.removeItem('sd_master_admin_authenticated');
      }
      const mappedExecMax = ADMIN_ROLES.has(member.role)
        ? 'director'
        : (member.role === 'Manager' ? 'manager' : (member.role === 'Leader' ? 'leader' : 'member'));
      const mappedExecActive = mappedExecMax === 'director' ? 'manager' : mappedExecMax;
      sessionStorage.setItem('sd_exec_unlocked', 'true');
      sessionStorage.setItem('sd_exec_max_role', mappedExecMax);
      sessionStorage.setItem('sd_exec_role', mappedExecActive);
      localStorage.setItem('sd_exec_max_role', mappedExecMax);
      localStorage.setItem('sd_exec_role', mappedExecActive);

      let existingProf = {};
      try {
        const raw = localStorage.getItem('sd_profile_data');
        if (raw) existingProf = JSON.parse(raw) || {};
      } catch (_) {}
      if (existingProf.memberId === 'DEMO-001' || existingProf.name === 'អ្នកសាកល្បង (Demo)') {
        existingProf = {};
      }
      const isSdey = member.member_code === 'B3338' || String(member.full_name || '').includes('ស្ដី');
      const latinUpper = String(member.full_name_en || member.role || 'BOSTARGROUP').trim().toUpperCase();
      const updatedProf = {
        ...existingProf,
        name: member.full_name,
        subtitle: latinUpper,
        memberId: member.member_code,
        role: member.role,
        avatar: existingProf.avatar && existingProf.avatar !== 'bostar-logo.png'
          ? existingProf.avatar
          : (isSdey ? 'profile.png' : 'bostar-logo.png'),
        work: (existingProf.work && existingProf.work !== 'សមាជិកសាកល្បង')
          ? existingProf.work
          : (isSdey ? 'CEO & Founder BostarGroup' : `${member.role || 'Member'} • BostarGroup`)
      };
      localStorage.setItem('sd_profile_data', JSON.stringify(updatedProf));

      if (typeof global.syncHeaderProfileUI === 'function') global.syncHeaderProfileUI();
      if (typeof global.renderProfileDrawerContent === 'function') global.renderProfileDrawerContent();

      const deskName = document.getElementById('sidebar-user-name');
      const deskRole = document.getElementById('sidebar-user-role');
      if (deskName) deskName.textContent = member.full_name;
      if (deskRole) deskRole.textContent = `${latinUpper} · ${member.member_code}`;

      const gate = document.getElementById('onboarding-gate');
      if (gate && !gate.classList.contains('hidden')) {
        gate.classList.add('hidden');
        const dock = document.getElementById('bottom-dock');
        if (dock) dock.classList.remove('hidden');
        if (typeof global.setDockVisible === 'function') global.setDockVisible(true);
        global._sdSupabaseFetchedForCode = member.member_code;
        if (typeof global.manualReload === 'function') global.manualReload(false);
        else if (global.DataService && typeof global.DataService.fetchData === 'function') global.DataService.fetchData(false, false);
      } else {
        if (global.DataService && typeof global.DataService.fetchData === 'function' && global._sdSupabaseFetchedForCode !== member.member_code) {
          global._sdSupabaseFetchedForCode = member.member_code;
          global.DataService.fetchData(Boolean(global.DataService.data), false);
        }
        if (typeof global.renderCurrentView === 'function') {
          global.renderCurrentView();
        }
      }
    } catch (e) {
      console.warn('[SDSupabase] syncLegacyIdentity warning:', e);
    }
  }

  async function startSessionAndPresence(member) {
    const client = getClient();
    if (!client || !member || member.approval_status !== 'approved' || !member.is_active) return;

    if (!currentSessionId) {
      try {
        const { data: sess } = await client
          .from('user_sessions')
          .insert({
            member_id: member.id,
            auth_user_id: member.auth_user_id,
            member_code: member.member_code,
            login_method: 'email_password',
            user_agent: navigator.userAgent.slice(0, 250),
            device_label: getDeviceLabel(),
            is_online: true
          })
          .select('id')
          .single();
        if (sess && sess.id) currentSessionId = sess.id;

        await client.from('members').update({
          last_login_at: new Date().toISOString(),
          last_seen_at: new Date().toISOString()
        }).eq('id', member.id);

        await client.from('audit_logs').insert({
          actor_code: member.member_code,
          action: 'LOGIN',
          table_name: 'members',
          record_id: member.id,
          new_data: { device: getDeviceLabel(), full_name: member.full_name }
        });
      } catch (e) {
        console.warn('[SDSupabase] session log warning:', e.message);
      }
    }

    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(async () => {
      if (!currentMember) return;
      try {
        const nowIso = new Date().toISOString();
        await client.from('members').update({ last_seen_at: nowIso }).eq('id', currentMember.id);
        if (currentSessionId) {
          await client.from('user_sessions').update({ last_seen_at: nowIso, is_online: true }).eq('id', currentSessionId);
        }
      } catch (_) {}
    }, 60000);

    if (presenceChannel) {
      try { await client.removeChannel(presenceChannel); } catch (_) {}
    }
    presenceChannel = client.channel('sd_nova_online_presence', {
      config: { presence: { key: member.member_code } }
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState() || {};
        const nextMap = {};
        Object.keys(state).forEach((k) => {
          const entries = state[k];
          if (Array.isArray(entries) && entries.length > 0) {
            nextMap[k] = entries[0];
          }
        });
        onlineUsersMap = nextMap;
        updateStatusBadges();
        const modal = document.getElementById('sd-supabase-auth-modal');
        if (modal && !modal.classList.contains('hidden') && currentMember && ADMIN_ROLES.has(currentMember.role) && activeAdminTab === 'online') {
          renderAccountManagementSection();
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            member_code: member.member_code,
            full_name: member.full_name,
            full_name_en: member.full_name_en || '',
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
        el.innerHTML = '<span>គណនី</span>';
      } else if (currentMember.approval_status === 'pending') {
        el.innerHTML = `<span>គណនី (${esc(currentMember.member_code)})</span>`;
      } else {
        const isAdm = ADMIN_ROLES.has(currentMember.role);
        el.innerHTML = `<span>គណនី${isAdm ? ` · ${count || 1} Online` : ''}</span>`;
      }
    });

    const profileSub = document.getElementById('sd-profile-auth-sub');
    if (profileSub) {
      if (!currentMember) {
        profileSub.textContent = 'ចូលប្រើ / ចុះឈ្មោះ';
      } else if (currentMember.approval_status === 'pending') {
        profileSub.textContent = `${currentMember.member_code} · រង់ចាំអនុម័ត`;
      } else {
        profileSub.textContent = `${currentMember.member_code} · ${currentMember.role}`;
      }
    }
  }

  function ensureStylesInjected() {
    if (document.getElementById('sd-supabase-modal-css')) return;
    const style = document.createElement('style');
    style.id = 'sd-supabase-modal-css';
    style.textContent = `
      .sd-sb-overlay {
        position: fixed; inset: 0; z-index: 99998;
        display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; padding: 0;
        background: #070D18;
        font-family: 'Kantumruy Pro', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        box-sizing: border-box;
      }
      .sd-sb-overlay.sd-overlay-light { background: #F8FAFC; }
      .sd-sb-overlay.hidden { display: none !important; }
      .sd-sb-card {
        width: 100%; height: 100%; max-width: 100%; max-height: 100%;
        border-radius: 0; border: 0 !important; overflow: hidden; display: flex; flex-direction: column;
        box-sizing: border-box; transition: background 0.2s, color 0.2s;
      }
      .sd-sb-header-inner, .sd-sb-body-inner {
        width: 100%; max-width: 512px; margin: 0 auto;
      }
      @media (min-width: 1024px) {
        .sd-sb-header-inner, .sd-sb-body-inner { max-width: 640px; }
      }
      .sd-sb-card.sd-theme-dark {
        background: #070D18; color: #F8FAFC;
        --sb-header-bg: rgba(11, 21, 40, 0.95);
        --sb-surface: #0F1B2E;
        --sb-surface-2: rgba(255, 255, 255, 0.06);
        --sb-border: rgba(255, 255, 255, 0.1);
        --sb-muted: #94A3B8;
        --sb-input-bg: rgba(15, 27, 46, 0.85);
      }
      .sd-sb-card.sd-theme-light {
        background: #F8FAFC; color: #0F172A;
        --sb-header-bg: rgba(255, 255, 255, 0.96);
        --sb-surface: #FFFFFF;
        --sb-surface-2: #F1F5F9;
        --sb-border: #E2E8F0;
        --sb-muted: #64748B;
        --sb-input-bg: #FFFFFF;
      }
      .sd-sb-inline-card {
        width: 100%; max-width: 400px; border-radius: 24px;
        background: rgba(15, 27, 46, 0.78); color: #F8FAFC;
        border: 1px solid rgba(255, 255, 255, 0.1);
        backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
        box-shadow: 0 24px 50px -12px rgba(0, 0, 0, 0.55);
        --sb-surface: rgba(255, 255, 255, 0.045);
        --sb-surface-2: rgba(255, 255, 255, 0.08);
        --sb-border: rgba(148, 163, 184, 0.18);
        --sb-muted: #94A3B8;
        --sb-input-bg: rgba(7, 13, 24, 0.55);
      }
      .sd-sb-card *, .sd-sb-inline-card * { box-sizing: border-box; }
      .sd-sb-card .hidden, .sd-sb-inline-card .hidden { display: none !important; }
      .sd-sb-header {
        padding: max(env(safe-area-inset-top, 0px), 12px) 12px 12px;
        border-bottom: 1px solid var(--sb-border); flex-shrink: 0;
        background: var(--sb-header-bg);
        backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
      }
      .sd-sb-header-inner {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
      }
      .sd-sb-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .sd-sb-back {
        width: 32px; height: 32px; border-radius: 12px; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center;
        background: var(--sb-surface-2); color: #fb923c; border: 1px solid var(--sb-border);
        cursor: pointer; transition: opacity 0.15s, transform 0.15s; padding: 0;
      }
      .sd-theme-light .sd-sb-back { color: #ea580c; }
      .sd-sb-back:active { transform: scale(0.95); }
      .sd-sb-logo-wrap {
        width: 32px; height: 32px; border-radius: 12px; flex-shrink: 0;
        background: rgba(249, 115, 22, 0.18);
        border: 1px solid rgba(249, 115, 22, 0.3);
        display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 4px;
      }
      .sd-sb-logo-wrap img { width: 100%; height: 100%; object-fit: contain; display: block; }
      .sd-sb-title { font-size: 14px; font-weight: 700; line-height: 1.35; margin: 0; }
      .sd-sb-sub { font-size: 11px; color: var(--sb-muted); margin-top: 2px; line-height: 1.35; }
      .sd-sb-body { padding: 12px 12px calc(28px + env(safe-area-inset-bottom, 0px)); overflow-y: auto; flex: 1; }
      .sd-sb-tabs {
        display: grid; grid-template-columns: 1fr 1fr; gap: 5px;
        padding: 4px; border-radius: 14px; background: var(--sb-surface-2);
        border: 1px solid var(--sb-border); margin-bottom: 14px;
      }
      .sd-sb-tabs-3 { grid-template-columns: repeat(3, 1fr); margin-bottom: 12px; }
      .sd-sb-tab {
        height: 36px; padding: 0 8px; border-radius: 10px; font-size: 12px; font-weight: 700;
        border: 0; cursor: pointer; background: transparent; color: var(--sb-muted);
        transition: background 0.16s, color 0.16s, box-shadow 0.16s; font-family: inherit;
        white-space: nowrap; display: flex; align-items: center; justify-content: center;
        overflow: hidden; text-overflow: ellipsis;
      }
      .sd-sb-gmail-wrap { position: relative; display: flex; align-items: center; }
      .sd-sb-gmail-wrap input { padding-right: 92px; }
      .sd-sb-send-code {
        position: absolute; right: 5px; top: 50%; transform: translateY(-50%);
        height: 30px; padding: 0 10px; border-radius: 9px; border: 0;
        background: linear-gradient(135deg, #f97316, #f59e0b); color: #ffffff;
        font-size: 11px; font-weight: 700; cursor: pointer; font-family: inherit;
        white-space: nowrap; transition: opacity 0.15s, transform 0.15s;
      }
      .sd-sb-send-code.is-sky { background: linear-gradient(135deg, #0ea5e9, #2563eb); }
      .sd-sb-send-code:disabled { opacity: 0.6; cursor: wait; }
      .sd-sb-send-code:active { transform: translateY(-50%) scale(0.96); }
      .sd-sb-otp-hint {
        margin-top: 5px; font-size: 11px; font-weight: 600; color: #10b981;
        line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .sd-sb-otp-hint.is-error { color: #f43f5e; }
      .sd-sb-tab.active-orange {
        background: linear-gradient(135deg, #f97316, #f59e0b); color: #ffffff;
        box-shadow: 0 3px 10px rgba(249, 115, 22, 0.28);
      }
      .sd-sb-tab.active-sky {
        background: linear-gradient(135deg, #0ea5e9, #2563eb); color: #ffffff;
        box-shadow: 0 3px 10px rgba(14, 165, 233, 0.28);
      }
      .sd-sb-alert {
        margin-bottom: 12px; padding: 10px 12px; border-radius: 12px;
        font-size: 11.5px; font-weight: 600; line-height: 1.45;
      }
      .sd-sb-alert.is-error { background: rgba(244, 63, 94, 0.12); color: #e11d48; border: 1px solid rgba(244, 63, 94, 0.28); }
      .sd-theme-dark .sd-sb-alert.is-error, .sd-sb-inline-card .sd-sb-alert.is-error { color: #fb7185; }
      .sd-sb-alert.is-ok { background: rgba(16, 185, 129, 0.12); color: #059669; border: 1px solid rgba(16, 185, 129, 0.28); }
      .sd-theme-dark .sd-sb-alert.is-ok, .sd-sb-inline-card .sd-sb-alert.is-ok { color: #34d399; }
      .sd-sb-tg-support {
        display: inline-flex; align-items: center; gap: 6px; margin-top: 8px;
        padding: 6px 11px; border-radius: 10px; text-decoration: none;
        background: rgba(14, 165, 233, 0.16); color: #38bdf8;
        border: 1px solid rgba(14, 165, 233, 0.3); font-size: 11px; font-weight: 700;
      }
      .sd-theme-light .sd-sb-tg-support { color: #0284c7; }
      .sd-sb-form { display: flex; flex-direction: column; gap: 11px; }
      .sd-sb-field label {
        display: block; font-size: 11.5px; font-weight: 700; margin-bottom: 5px;
      }
      .sd-sb-req { color: #f43f5e; }
      .sd-sb-input-wrap { position: relative; display: flex; align-items: center; }
      .sd-sb-card input, .sd-sb-card select, .sd-sb-inline-card input, .sd-sb-inline-card select {
        width: 100%; height: 42px; padding: 0 13px; border-radius: 12px;
        border: 1px solid var(--sb-border);
        background: var(--sb-input-bg);
        color: inherit; font-size: 13px; outline: none; font-family: inherit;
        transition: border-color 0.15s, box-shadow 0.15s;
        line-height: 40px;
      }
      .sd-sb-card select, .sd-sb-inline-card select {
        padding-right: 30px;
        -webkit-appearance: none;
        appearance: none;
        background-image: linear-gradient(45deg, transparent 50%, var(--sb-muted) 50%), linear-gradient(135deg, var(--sb-muted) 50%, transparent 50%);
        background-position: calc(100% - 16px) calc(50% + 1px), calc(100% - 11px) calc(50% + 1px);
        background-size: 5px 5px, 5px 5px;
        background-repeat: no-repeat;
      }
      .sd-sb-input-wrap input { padding-right: 40px; }
      .sd-sb-card input:focus, .sd-sb-card select:focus, .sd-sb-inline-card input:focus, .sd-sb-inline-card select:focus {
        border-color: #f97316; box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.14);
      }
      .sd-sb-eye {
        position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
        width: 28px; height: 28px; border-radius: 8px; border: 0; background: transparent;
        color: var(--sb-muted); cursor: pointer; display: flex; align-items: center; justify-content: center;
      }
      .sd-sb-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .sd-sb-submit {
        width: 100%; padding: 11.5px 16px; border-radius: 12px; border: 0;
        color: #ffffff; font-size: 13px; font-weight: 800; cursor: pointer;
        font-family: inherit; transition: transform 0.15s, opacity 0.15s; margin-top: 2px;
      }
      .sd-sb-submit:active { transform: scale(0.99); }
      .sd-sb-submit:disabled { opacity: 0.65; cursor: wait; }
      .sd-sb-submit-login { background: linear-gradient(135deg, #f97316, #f59e0b); box-shadow: 0 6px 16px rgba(249, 115, 22, 0.25); }
      .sd-sb-submit-reg { background: linear-gradient(135deg, #0ea5e9, #2563eb); box-shadow: 0 6px 16px rgba(14, 165, 233, 0.25); }
      .sd-sb-footer-row { display: flex; align-items: center; justify-content: space-between; padding-top: 2px; font-size: 11px; }
      .sd-sb-link { background: transparent; border: 0; padding: 0; color: #f97316; font-size: 11.5px; font-weight: 700; cursor: pointer; font-family: inherit; }
      .sd-sb-box {
        padding: 13px 14px; border-radius: 16px;
        background: var(--sb-surface); border: 1px solid var(--sb-border);
      }
      .sd-sb-row-item {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 10px 12px; border-radius: 13px;
        background: var(--sb-surface); border: 1px solid var(--sb-border);
      }
      .sd-sb-pill {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; white-space: nowrap;
      }
      .sd-pill-emerald { background: rgba(16, 185, 129, 0.15); color: #10b981; }
      .sd-pill-sky { background: rgba(14, 165, 233, 0.15); color: #0ea5e9; }
      .sd-pill-amber { background: rgba(245, 158, 11, 0.16); color: #f59e0b; }
      .sd-pill-rose { background: rgba(244, 63, 94, 0.15); color: #f43f5e; }
      .sd-pill-slate { background: var(--sb-surface-2); color: var(--sb-muted); }
      .sd-sb-btn-soft {
        padding: 8px 12px; border-radius: 11px; border: 1px solid var(--sb-border);
        font-size: 11.5px; font-weight: 700; cursor: pointer; font-family: inherit;
        background: var(--sb-surface-2); color: inherit;
      }
      .sd-sb-btn-sky { background: rgba(14, 165, 233, 0.14); color: #0ea5e9; border-color: rgba(14, 165, 233, 0.25); }
      .sd-sb-btn-emerald { background: #10b981; color: #ffffff; border-color: #10b981; }
      .sd-sb-btn-rose { background: rgba(244, 63, 94, 0.14); color: #f43f5e; border-color: rgba(244, 63, 94, 0.25); }
    `;
    document.head.appendChild(style);
  }

  function buildAuthFormsHTML(prefix) {
    const eyeSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
    return `
      <div id="${prefix}-tabs" class="sd-sb-tabs">
        <button type="button" id="${prefix}-tab-login" class="sd-sb-tab active-orange">ចូលប្រើ</button>
        <button type="button" id="${prefix}-tab-register" class="sd-sb-tab">ចុះឈ្មោះថ្មី</button>
      </div>

      <!-- Steady Login Form (Same field order as Register, zero jumping) -->
      <form id="${prefix}-login-form" class="sd-sb-form">
        <div class="sd-sb-grid2">
          <div class="sd-sb-field">
            <label for="${prefix}-claim-km">ឈ្មោះភាសាខ្មែរ</label>
            <input id="${prefix}-claim-km" type="text" placeholder="ឈ្មោះខ្មែរ" />
          </div>
          <div class="sd-sb-field">
            <label for="${prefix}-claim-en">ឈ្មោះអក្សរឡាតាំង</label>
            <input id="${prefix}-claim-en" type="text" placeholder="ឈ្មោះឡាតាំង" />
          </div>
        </div>

        <div class="sd-sb-field">
          <label for="${prefix}-login-ident">អត្តលេខ (ID)</label>
          <input id="${prefix}-login-ident" type="text" autocomplete="username" placeholder="B0000" style="text-transform:uppercase;" />
        </div>

        <div class="sd-sb-field">
          <label for="${prefix}-claim-email">Gmail របស់អ្នក</label>
          <div class="sd-sb-gmail-wrap">
            <input id="${prefix}-claim-email" type="email" autocomplete="email" placeholder="Gmail" />
            <button type="button" id="${prefix}-login-send-code" class="sd-sb-send-code">បញ្ជូនកូដ</button>
          </div>
          <div id="${prefix}-login-otp-hint" class="sd-sb-otp-hint hidden"></div>
        </div>

        <div class="sd-sb-field">
          <label for="${prefix}-login-pw">ពាក្យសម្ងាត់ <span class="sd-sb-req">*</span></label>
          <div class="sd-sb-input-wrap">
            <input id="${prefix}-login-pw" type="password" autocomplete="current-password" placeholder="ពាក្យសម្ងាត់" required />
            <button type="button" class="sd-sb-eye" data-toggle-pw="${prefix}-login-pw" title="បង្ហាញ/លាក់">${eyeSvg}</button>
          </div>
        </div>

        <!-- 6-Digit OTP Input (shown when code is requested) -->
        <div id="${prefix}-login-otp-wrap" class="sd-sb-field hidden">
          <label for="${prefix}-login-otp">លេខកូដបញ្ជាក់ <span class="sd-sb-req">*</span></label>
          <input id="${prefix}-login-otp" type="text" inputmode="numeric" maxlength="6" placeholder="*** ***" style="text-align:center;letter-spacing:0.25em;font-weight:800;" />
        </div>

        <div id="${prefix}-login-alert" class="sd-sb-alert hidden" style="margin-bottom:0;"></div>

        <button type="submit" id="${prefix}-login-submit" class="sd-sb-submit sd-sb-submit-login">ចូលប្រើប្រាស់</button>
        <div class="sd-sb-footer-row">
          <button type="button" id="${prefix}-forgot-btn" class="sd-sb-link">ភ្លេចពាក្យសម្ងាត់?</button>
          <span style="color:var(--sb-muted);">ចងចាំការចូលប្រើ</span>
        </div>
      </form>

      <!-- Register Form (Strictly for New Members — matching field order) -->
      <form id="${prefix}-reg-form" class="sd-sb-form hidden">
        <div class="sd-sb-grid2">
          <div class="sd-sb-field">
            <label for="${prefix}-reg-km">ឈ្មោះភាសាខ្មែរ <span class="sd-sb-req">*</span></label>
            <input id="${prefix}-reg-km" type="text" placeholder="ឈ្មោះខ្មែរ" required />
          </div>
          <div class="sd-sb-field">
            <label for="${prefix}-reg-en">ឈ្មោះអក្សរឡាតាំង <span class="sd-sb-req">*</span></label>
            <input id="${prefix}-reg-en" type="text" placeholder="ឈ្មោះឡាតាំង" required />
          </div>
        </div>

        <div class="sd-sb-field">
          <label for="${prefix}-reg-leader">ថ្នាក់ដឹកនាំ (Leader) <span class="sd-sb-req">*</span></label>
          <select id="${prefix}-reg-leader" required>
            <option value="">ជ្រើសរើស Leader</option>
          </select>
        </div>

        <div class="sd-sb-field">
          <label for="${prefix}-reg-email">Gmail របស់អ្នក <span class="sd-sb-req">*</span></label>
          <div class="sd-sb-gmail-wrap">
            <input id="${prefix}-reg-email" type="email" autocomplete="email" placeholder="Gmail" required />
            <button type="button" id="${prefix}-reg-send-code" class="sd-sb-send-code is-sky">បញ្ជូនកូដ</button>
          </div>
          <div id="${prefix}-reg-otp-hint" class="sd-sb-otp-hint hidden"></div>
        </div>

        <div class="sd-sb-grid2">
          <div class="sd-sb-field">
            <label for="${prefix}-reg-pw1">ពាក្យសម្ងាត់ <span class="sd-sb-req">*</span></label>
            <div class="sd-sb-input-wrap">
              <input id="${prefix}-reg-pw1" type="password" minlength="6" autocomplete="new-password" placeholder="••••••" required />
              <button type="button" class="sd-sb-eye" data-toggle-pw="${prefix}-reg-pw1">${eyeSvg}</button>
            </div>
          </div>
          <div class="sd-sb-field">
            <label for="${prefix}-reg-pw2">បញ្ជាក់ពាក្យសម្ងាត់ <span class="sd-sb-req">*</span></label>
            <div class="sd-sb-input-wrap">
              <input id="${prefix}-reg-pw2" type="password" minlength="6" autocomplete="new-password" placeholder="••••••" required />
              <button type="button" class="sd-sb-eye" data-toggle-pw="${prefix}-reg-pw2">${eyeSvg}</button>
            </div>
          </div>
        </div>

        <!-- 6-Digit OTP Input for New Registration -->
        <div id="${prefix}-reg-otp-wrap" class="sd-sb-field hidden">
          <label for="${prefix}-reg-otp">លេខកូដបញ្ជាក់ <span class="sd-sb-req">*</span></label>
          <input id="${prefix}-reg-otp" type="text" inputmode="numeric" maxlength="6" placeholder="*** ***" style="text-align:center;letter-spacing:0.25em;font-weight:800;" />
        </div>

        <div id="${prefix}-reg-alert" class="sd-sb-alert hidden" style="margin-bottom:0;"></div>

        <button type="submit" id="${prefix}-reg-submit" class="sd-sb-submit sd-sb-submit-reg">បង្កើតគណនីថ្មី</button>
      </form>
    `;
  }

  function wireAuthFormInstance(prefix) {
    const tabLogin = document.getElementById(`${prefix}-tab-login`);
    const tabReg = document.getElementById(`${prefix}-tab-register`);
    const loginForm = document.getElementById(`${prefix}-login-form`);
    const regForm = document.getElementById(`${prefix}-reg-form`);
    const loginAlert = document.getElementById(`${prefix}-login-alert`);
    const regAlert = document.getElementById(`${prefix}-reg-alert`);
    const identInp = document.getElementById(`${prefix}-login-ident`);
    const loginBtn = document.getElementById(`${prefix}-login-submit`);
    const regBtn = document.getElementById(`${prefix}-reg-submit`);
    const loginOtpWrap = document.getElementById(`${prefix}-login-otp-wrap`);
    const regOtpWrap = document.getElementById(`${prefix}-reg-otp-wrap`);
    if (!tabLogin || !loginForm) return;

    let pendingClaimOtpEmail = null;
    let pendingRegOtpEmail = null;

    const showOtpHint = (hintEl, msg, isErr) => {
      if (!hintEl) return;
      if (!msg) {
        hintEl.className = 'sd-sb-otp-hint hidden';
        hintEl.textContent = '';
        return;
      }
      hintEl.className = 'sd-sb-otp-hint' + (isErr ? ' is-error' : '');
      hintEl.textContent = msg;
    };

    const startSendCodeCooldown = (btn, sec = 60) => {
      if (!btn) return;
      let left = sec;
      btn.disabled = true;
      btn.textContent = `${left}s`;
      const timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(timer);
          btn.disabled = false;
          btn.textContent = 'បញ្ជូនកូដ';
        } else {
          btn.textContent = `${left}s`;
        }
      }, 1000);
    };

    const loginSendCodeBtn = document.getElementById(`${prefix}-login-send-code`);
    const loginOtpHint = document.getElementById(`${prefix}-login-otp-hint`);
    if (loginSendCodeBtn) {
      loginSendCodeBtn.onclick = async () => {
        const emailVal = (document.getElementById(`${prefix}-claim-email`).value || '').trim().toLowerCase();
        if (!emailVal || !emailVal.includes('@')) {
          showOtpHint(loginOtpHint, 'សូមបញ្ចូល Gmail ត្រឹមត្រូវជាមុនសិន', true);
          return;
        }
        const client = getClient();
        if (!client) return;
        loginSendCodeBtn.disabled = true;
        loginSendCodeBtn.textContent = '...';
        showOtpHint(loginOtpHint, '');
        try {
          const { error } = await client.auth.signInWithOtp({
            email: emailVal,
            options: { shouldCreateUser: false }
          });
          if (error) {
            const { error: resendErr } = await client.auth.resend({ type: 'signup', email: emailVal });
            if (resendErr) throw error;
          }
          pendingClaimOtpEmail = emailVal;
          if (loginOtpWrap) loginOtpWrap.classList.remove('hidden');
          showOtpHint(loginOtpHint, 'បានផ្ញើលេខកូដទៅ Gmail របស់អ្នកហើយ', false);
          startSendCodeCooldown(loginSendCodeBtn, 60);
        } catch (err) {
          loginSendCodeBtn.disabled = false;
          loginSendCodeBtn.textContent = 'បញ្ជូនកូដ';
          showOtpHint(loginOtpHint, err.message || 'ផ្ញើកូដមិនបានទេ', true);
        }
      };
    }

    const regSendCodeBtn = document.getElementById(`${prefix}-reg-send-code`);
    const regOtpHint = document.getElementById(`${prefix}-reg-otp-hint`);
    if (regSendCodeBtn) {
      regSendCodeBtn.onclick = async () => {
        const emailVal = (document.getElementById(`${prefix}-reg-email`).value || '').trim().toLowerCase();
        const pw1 = (document.getElementById(`${prefix}-reg-pw1`).value || '');
        const km = (document.getElementById(`${prefix}-reg-km`).value || '').trim();
        const en = (document.getElementById(`${prefix}-reg-en`).value || '').trim();
        const leader = (document.getElementById(`${prefix}-reg-leader`).value || '');
        if (!emailVal || !emailVal.includes('@')) {
          showOtpHint(regOtpHint, 'សូមបញ្ចូល Gmail ត្រឹមត្រូវជាមុនសិន', true);
          return;
        }
        const client = getClient();
        if (!client) return;
        regSendCodeBtn.disabled = true;
        regSendCodeBtn.textContent = '...';
        showOtpHint(regOtpHint, '');
        try {
          if (pendingRegOtpEmail === emailVal) {
            const { error: rErr } = await client.auth.resend({ type: 'signup', email: emailVal });
            if (rErr) throw rErr;
          } else {
            if (pw1.length < 6) {
              throw new Error('សូមបំពេញពាក្យសម្ងាត់ (យ៉ាងតិច 6 ខ្ទង់) ជាមុនសិន');
            }
            const { error: upErr } = await client.auth.signUp({
              email: emailVal,
              password: pw1,
              options: { data: { sd_reg_mode: 'new', sd_full_name_km: km, sd_full_name_en: en, sd_leader_code: leader } }
            });
            if (upErr) {
              const { error: rErr } = await client.auth.resend({ type: 'signup', email: emailVal });
              if (rErr) throw upErr;
            }
          }
          pendingRegOtpEmail = emailVal;
          if (regOtpWrap) regOtpWrap.classList.remove('hidden');
          showOtpHint(regOtpHint, 'បានផ្ញើលេខកូដទៅ Gmail របស់អ្នកហើយ', false);
          startSendCodeCooldown(regSendCodeBtn, 60);
        } catch (err) {
          regSendCodeBtn.disabled = false;
          regSendCodeBtn.textContent = 'បញ្ជូនកូដ';
          showOtpHint(regOtpHint, err.message || 'ផ្ញើកូដមិនបានទេ', true);
        }
      };
    }

    const showBoxAlert = (box, msg, isErr, withTelegram) => {
      if (!box) return;
      if (!msg) {
        box.className = 'sd-sb-alert hidden';
        box.innerHTML = '';
        return;
      }
      box.className = 'sd-sb-alert ' + (isErr ? 'is-error' : 'is-ok');
      const tgHtml = (isErr && withTelegram)
        ? `<div><a href="${ADMIN_TELEGRAM_URL}" target="_blank" rel="noopener noreferrer" class="sd-sb-tg-support">💬 សូមឆាតទៅអ្នកគ្រប់គ្រងកម្មវិធី (Telegram)</a></div>`
        : '';
      box.innerHTML = `<div>${esc(msg)}</div>${tgHtml}`;
    };

    const populateLeaders = async () => {
      const sel = document.getElementById(`${prefix}-reg-leader`);
      if (!sel) return;
      const leaders = await fetchLeaderNames();
      sel.innerHTML = '<option value="">ជ្រើសរើស Leader</option>' +
        leaders.map((nm) => `<option value="${esc(nm)}">${esc(nm)}</option>`).join('');
    };

    tabLogin.onclick = () => {
      showBoxAlert(loginAlert, '');
      showBoxAlert(regAlert, '');
      tabLogin.className = 'sd-sb-tab active-orange';
      tabReg.className = 'sd-sb-tab';
      regForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
    };

    tabReg.onclick = () => {
      showBoxAlert(loginAlert, '');
      showBoxAlert(regAlert, '');
      tabReg.className = 'sd-sb-tab active-sky';
      tabLogin.className = 'sd-sb-tab';
      loginForm.classList.add('hidden');
      regForm.classList.remove('hidden');
      populateLeaders();
    };

    const root = loginForm.parentElement;
    root.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
      btn.onclick = () => {
        const inp = document.getElementById(btn.getAttribute('data-toggle-pw'));
        if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
      };
    });

    loginForm.onsubmit = async (e) => {
      e.preventDefault();
      showBoxAlert(loginAlert, '');
      const client = getClient();
      if (!client) return;

      const ident = identInp.value.trim();
      const emailInput = document.getElementById(`${prefix}-claim-email`).value.trim().toLowerCase();
      const km = document.getElementById(`${prefix}-claim-km`).value.trim();
      const en = document.getElementById(`${prefix}-claim-en`).value.trim();
      const password = document.getElementById(`${prefix}-login-pw`).value;
      const otpCode = (document.getElementById(`${prefix}-login-otp`).value || '').trim();

      loginBtn.disabled = true;
      loginBtn.textContent = 'កំពុងផ្ទៀងផ្ទាត់...';

      try {
        // Step A: Complete 6-digit OTP verification if pending
        if (pendingClaimOtpEmail) {
          if (!otpCode || otpCode.length < 6) {
            throw new Error('សូមវាយលេខកូដបញ្ជាក់ ៦ ខ្ទង់ពី Gmail របស់អ្នក');
          }
          const { error: otpErr } = await client.auth.verifyOtp({
            email: pendingClaimOtpEmail,
            token: otpCode,
            type: 'signup'
          });
          if (otpErr) throw otpErr;
          const { data: claimRes, error: claimErr } = await client.rpc('claim_existing_member_account', {
            p_member_code: ident.toUpperCase(),
            p_full_name_km: km,
            p_full_name_en: en,
            p_email: pendingClaimOtpEmail
          });
          if (claimErr) throw claimErr;
          if (!claimRes || !claimRes.ok) {
            throw new Error((claimRes && claimRes.error) || 'ការភ្ជាប់គណនីបរាជ័យ');
          }
          pendingClaimOtpEmail = null;
          if (loginOtpWrap) loginOtpWrap.classList.add('hidden');
          currentMember = await fetchCurrentMemberRow();
          if (currentMember) {
            syncLegacyIdentity(currentMember);
            await startSessionAndPresence(currentMember);
            updateStatusBadges();
            closeAuthModal();
            toast('ចូលប្រើជោគជ័យ ✓');
          }
          return;
        }

        // Step B: Check if ID needs first-time 3-factor claim or standard login
        if (!ident && !emailInput) {
          throw new Error('សូមបញ្ចូល អត្តលេខ (ID) ឬ Gmail របស់អ្នក');
        }
        let status = 'has_account';
        if (ident && !ident.includes('@')) {
          const { data: st } = await client.rpc('check_member_login_status', { p_identifier: ident.toUpperCase() });
          status = st || 'not_found';
        }

        if (status === 'not_found' && !emailInput) {
          throw new Error('រកមិនឃើញលេខសម្គាល់ ID នេះក្នុងប្រព័ន្ធទេ');
        }

        if (status === 'needs_first_claim') {
          const code = ident.toUpperCase();
          if (!km || !en || !emailInput) {
            throw new Error('សម្រាប់ការចូលប្រើលើកដំបូង សូមបំពេញ ឈ្មោះខ្មែរ, ឈ្មោះឡាតាំង និង Gmail ឲ្យគ្រប់');
          }
          if (password.length < 6) {
            throw new Error('ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 ខ្ទង់');
          }

          const { data: verRes, error: verErr } = await client.rpc('verify_existing_member_identity', {
            p_member_code: code,
            p_full_name_km: km,
            p_full_name_en: en
          });
          if (verErr) throw verErr;
          if (!verRes || !verRes.ok) {
            throw new Error((verRes && verRes.error) || 'ឈ្មោះមិនត្រូវគ្នានឹងទិន្នន័យដើមទេ');
          }

          let session = null;
          const { data: upData, error: upErr } = await client.auth.signUp({
            email: emailInput,
            password,
            options: {
              data: { sd_reg_mode: 'claim', sd_member_code: code, sd_full_name_km: km, sd_full_name_en: en }
            }
          });
          if (upErr && /already registered/i.test(upErr.message || '')) {
            const { data: inData, error: inErr } = await client.auth.signInWithPassword({ email: emailInput, password });
            if (inErr) throw new Error('Gmail នេះធ្លាប់ប្រើរួចហើយ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ');
            session = inData.session;
          } else if (upErr) {
            throw upErr;
          } else {
            session = upData.session;
          }

          if (!session) {
            pendingClaimOtpEmail = emailInput;
            if (loginOtpWrap) loginOtpWrap.classList.remove('hidden');
            showOtpHint(loginOtpHint, 'បានផ្ញើលេខកូដទៅ Gmail របស់អ្នកហើយ', false);
            return;
          }

          const { data: claimRes, error: claimErr } = await client.rpc('claim_existing_member_account', {
            p_member_code: code,
            p_full_name_km: km,
            p_full_name_en: en,
            p_email: emailInput
          });
          if (claimErr) throw claimErr;
          if (!claimRes || !claimRes.ok) {
            throw new Error((claimRes && claimRes.error) || 'ការភ្ជាប់គណនីបរាជ័យ');
          }

          currentMember = await fetchCurrentMemberRow();
          if (currentMember) {
            syncLegacyIdentity(currentMember);
            await startSessionAndPresence(currentMember);
            updateStatusBadges();
            closeAuthModal();
            toast('ចូលប្រើជោគជ័យ ✓');
          }
          return;
        }

        // Step C: Standard Login (using ID or Gmail)
        let loginEmail = ident.includes('@') ? ident.toLowerCase() : '';
        if (!loginEmail && ident) {
          const { data: resolved } = await client.rpc('resolve_login_email', { p_identifier: ident.toUpperCase() });
          if (resolved) loginEmail = resolved;
        }
        if (!loginEmail && emailInput) {
          loginEmail = emailInput;
        }
        if (!loginEmail) {
          throw new Error('រកមិនឃើញគណនីសម្រាប់ ID នេះទេ');
        }

        const { data, error } = await client.auth.signInWithPassword({ email: loginEmail, password });
        if (error) {
          if (/invalid login credentials/i.test(error.message || '')) {
            throw new Error('ID/Gmail ឬ ពាក្យសម្ងាត់មិនត្រឹមត្រូវ');
          }
          throw error;
        }

        let member = await fetchCurrentMemberRow();
        if (!member && data.user) {
          member = await completePendingMetadataRegistration(data.user);
        }
        currentMember = member;
        if (!member) {
          throw new Error('គណនីនេះមិនទាន់បានភ្ជាប់ក្នុងប្រព័ន្ធទេ');
        }
        if (member.approval_status !== 'approved' || !member.is_active) {
          openAuthModal();
          updateStatusBadges();
          return;
        }
        syncLegacyIdentity(member);
        await startSessionAndPresence(member);
        updateStatusBadges();
        closeAuthModal();
        toast('ចូលប្រើជោគជ័យ ✓');
      } catch (err) {
        showBoxAlert(loginAlert, err.message || 'ការចូលប្រើបរាជ័យ', true, true);
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = pendingClaimOtpEmail ? 'បញ្ជាក់លេខកូដ & ចូលប្រើ' : 'ចូលប្រើប្រាស់';
      }
    };

    document.getElementById(`${prefix}-forgot-btn`).onclick = async () => {
      const ident = identInp.value.trim();
      const emailInput = document.getElementById(`${prefix}-claim-email`).value.trim().toLowerCase();
      const client = getClient();
      let targetEmail = emailInput || (ident.includes('@') ? ident.toLowerCase() : '');
      if (!targetEmail && ident) {
        const { data: resolved } = await client.rpc('resolve_login_email', { p_identifier: ident.toUpperCase() });
        if (resolved) targetEmail = resolved;
      }
      if (!targetEmail) {
        showBoxAlert(loginAlert, 'សូមវាយ ID ឬ Gmail ជាមុនសិន', true, true);
        return;
      }
      const { error } = await client.auth.resetPasswordForEmail(targetEmail);
      if (error) showBoxAlert(loginAlert, error.message, true, true);
      else showBoxAlert(loginAlert, 'បានផ្ញើតំណកំណត់ពាក្យសម្ងាត់ថ្មីទៅកាន់ Gmail ហើយ', false, false);
    };

    regForm.onsubmit = async (e) => {
      e.preventDefault();
      showBoxAlert(regAlert, '');
      const client = getClient();
      if (!client) return;

      const km = document.getElementById(`${prefix}-reg-km`).value.trim();
      const en = document.getElementById(`${prefix}-reg-en`).value.trim();
      const leader = document.getElementById(`${prefix}-reg-leader`).value;
      const email = document.getElementById(`${prefix}-reg-email`).value.trim().toLowerCase();
      const pw1 = document.getElementById(`${prefix}-reg-pw1`).value;
      const pw2 = document.getElementById(`${prefix}-reg-pw2`).value;
      const otpCode = (document.getElementById(`${prefix}-reg-otp`).value || '').trim();

      regBtn.disabled = true;
      regBtn.textContent = 'កំពុងបង្កើត...';

      try {
        if (pendingRegOtpEmail) {
          if (!otpCode || otpCode.length < 6) {
            throw new Error('សូមវាយលេខកូដបញ្ជាក់ ៦ ខ្ទង់ពី Gmail របស់អ្នក');
          }
          const { error: otpErr } = await client.auth.verifyOtp({
            email: pendingRegOtpEmail,
            token: otpCode,
            type: 'signup'
          });
          if (otpErr) throw otpErr;
          const { error: rpcErr } = await client.rpc('register_new_member', {
            p_full_name_km: km,
            p_full_name_en: en,
            p_leader_name: leader,
            p_email: pendingRegOtpEmail
          });
          if (rpcErr) throw rpcErr;
          pendingRegOtpEmail = null;
          if (regOtpWrap) regOtpWrap.classList.add('hidden');
          currentMember = await fetchCurrentMemberRow();
          directoryCache = null;
          updateStatusBadges();
          openAuthModal();
          return;
        }

        if (pw1 !== pw2) {
          throw new Error('ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ');
        }
        if (!km || !en || !leader) {
          throw new Error('សូមបំពេញឈ្មោះខ្មែរ ឈ្មោះឡាតាំង និងជ្រើសរើស Leader');
        }

        const { data, error } = await client.auth.signUp({
          email,
          password: pw1,
          options: {
            data: { sd_reg_mode: 'new', sd_full_name_km: km, sd_full_name_en: en, sd_leader_code: leader }
          }
        });
        if (error) throw error;

        if (data.session) {
          const { error: rpcErr } = await client.rpc('register_new_member', {
            p_full_name_km: km,
            p_full_name_en: en,
            p_leader_name: leader,
            p_email: email
          });
          if (rpcErr) throw rpcErr;
          currentMember = await fetchCurrentMemberRow();
          directoryCache = null;
          updateStatusBadges();
          openAuthModal();
        } else {
          pendingRegOtpEmail = email;
          if (regOtpWrap) regOtpWrap.classList.remove('hidden');
          showOtpHint(regOtpHint, 'បានផ្ញើលេខកូដទៅ Gmail របស់អ្នកហើយ', false);
        }
      } catch (err) {
        showBoxAlert(regAlert, err.message || 'ការចុះឈ្មោះបរាជ័យ', true, true);
      } finally {
        regBtn.disabled = false;
        regBtn.textContent = pendingRegOtpEmail ? 'បញ្ជាក់លេខកូដ & បង្កើតគណនី' : 'បង្កើតគណនីថ្មី';
      }
    };
  }

  function mountOnboardingInlineForm() {
    ensureStylesInjected();
    const mount = document.getElementById('sd-onboarding-auth-mount');
    if (!mount || mount.getAttribute('data-mounted') === '1') return;
    mount.setAttribute('data-mounted', '1');
    mount.innerHTML = `
      <div class="sd-sb-inline-card" style="margin:0 auto;">
        <div class="sd-sb-body" style="padding:16px;">
          ${buildAuthFormsHTML('sd-gate')}
        </div>
      </div>
    `;
    wireAuthFormInstance('sd-gate');
  }

  function ensureModalsInjected() {
    ensureStylesInjected();
    if (document.getElementById('sd-supabase-auth-modal')) return;

    const backSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div id="sd-supabase-auth-modal" class="sd-sb-overlay hidden" style="display:none;">
        <div id="sd-auth-card" class="sd-sb-card sd-theme-dark">
          <div class="sd-sb-header">
            <div class="sd-sb-header-inner">
              <div class="sd-sb-brand">
                <button type="button" id="sd-auth-close-btn" class="sd-sb-back" title="ត្រឡប់" aria-label="ត្រឡប់">${backSvg}</button>
                <div class="sd-sb-logo-wrap">
                  <img src="${getLogoSrc()}" alt="BostarGroup" onerror="this.style.display='none'">
                </div>
                <div>
                  <div class="sd-sb-title">គណនី</div>
                  <div id="sd-modal-header-sub" class="sd-sb-sub">BostarGroup</div>
                </div>
              </div>
            </div>
          </div>

          <div class="sd-sb-body">
            <div class="sd-sb-body-inner">
              <div id="sd-modal-guest-wrap">
                ${buildAuthFormsHTML('sd-mod')}
              </div>

              <div id="sd-modal-account-wrap" class="hidden" style="display:flex;flex-direction:column;gap:12px;">
                <div id="sd-account-summary-box"></div>
                <div id="sd-account-admin-section" class="hidden" style="display:flex;flex-direction:column;gap:10px;"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const closeBtn = document.getElementById('sd-auth-close-btn');
    if (closeBtn) closeBtn.onclick = closeAuthModal;
    wireAuthFormInstance('sd-mod');
    applyModalTheme();
  }

  function applyModalTheme() {
    const card = document.getElementById('sd-auth-card');
    const modal = document.getElementById('sd-supabase-auth-modal');
    if (!card) return;
    const light = isLightMode();
    card.classList.toggle('sd-theme-light', light);
    card.classList.toggle('sd-theme-dark', !light);
    if (modal) modal.classList.toggle('sd-overlay-light', light);
  }

  function actionBadgeHTML(action) {
    switch (action) {
      case 'LOGIN': return '<span class="sd-sb-pill sd-pill-emerald">ចូលប្រើ</span>';
      case 'CLAIM_ACCOUNT': return '<span class="sd-sb-pill sd-pill-sky">ភ្ជាប់ ID</span>';
      case 'REGISTER': return '<span class="sd-sb-pill sd-pill-amber">ចុះឈ្មោះថ្មី</span>';
      case 'APPROVE': return '<span class="sd-sb-pill sd-pill-emerald">អនុម័ត</span>';
      case 'LOGOUT': return '<span class="sd-sb-pill sd-pill-slate">ចាកចេញ</span>';
      case 'CLAIM_FAILED': return '<span class="sd-sb-pill sd-pill-rose">វាយឈ្មោះខុស</span>';
      case 'RESET_BINDING': return '<span class="sd-sb-pill sd-pill-amber">កំណត់ឡើងវិញ</span>';
      default: return `<span class="sd-sb-pill sd-pill-slate">${esc(action)}</span>`;
    }
  }

  async function renderAccountManagementSection() {
    const sec = document.getElementById('sd-account-admin-section');
    const client = getClient();
    if (!sec || !client || !currentMember || !ADMIN_ROLES.has(currentMember.role)) {
      if (sec) sec.classList.add('hidden');
      return;
    }
    sec.classList.remove('hidden');

    const [{ data: pending }, { data: logs }, leaders] = await Promise.all([
      client.from('members').select('id, member_code, full_name, full_name_en, email, role, leader_code, requested_at').eq('approval_status', 'pending').order('requested_at', { ascending: false }),
      client.from('audit_logs').select('actor_code, action, new_data, created_at').in('action', ['LOGIN', 'LOGOUT', 'REGISTER', 'CLAIM_ACCOUNT', 'CLAIM_FAILED', 'APPROVE', 'RESET_BINDING']).order('created_at', { ascending: false }).limit(25),
      fetchLeaderNames()
    ]);

    const onlineArr = Object.values(onlineUsersMap);
    const pendingList = Array.isArray(pending) ? pending : [];
    const logList = Array.isArray(logs) ? logs : [];

    let tabBody = '';
    if (activeAdminTab === 'online') {
      tabBody = onlineArr.length
        ? `<div style="display:flex;flex-direction:column;gap:7px;">` + onlineArr.map((u) => `
            <div class="sd-sb-row-item">
              <div style="min-width:0;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <span style="width:7px;height:7px;border-radius:50%;background:#10b981;flex-shrink:0;"></span>
                  <span style="font-size:12.5px;font-weight:700;">${esc(u.full_name)}</span>
                  <span class="sd-sb-pill sd-pill-slate">${esc(u.member_code)}</span>
                </div>
                <div style="font-size:10.5px;color:var(--sb-muted);margin-top:2px;">${esc((u.full_name_en || '').toUpperCase())}${u.device ? ' · ' + esc(u.device) : ''}</div>
              </div>
              <span class="sd-sb-pill sd-pill-emerald">${esc(u.role)}</span>
            </div>
          `).join('') + `</div>`
        : `<div class="sd-sb-box" style="text-align:center;font-size:12px;color:var(--sb-muted);">មិនទាន់មានសមាជិកផ្សេង Online ទេ</div>`;
    } else if (activeAdminTab === 'pending') {
      tabBody = pendingList.length
        ? `<div style="display:flex;flex-direction:column;gap:9px;">` + pendingList.map((p) => `
            <div class="sd-sb-box" style="display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <div>
                  <div style="font-size:13px;font-weight:800;">${esc(p.full_name)} <span class="sd-sb-pill sd-pill-amber">${esc(p.member_code)}</span></div>
                  <div style="font-size:11px;color:var(--sb-muted);margin-top:2px;">${esc((p.full_name_en || '').toUpperCase())} · ${esc(p.email || '')}</div>
                </div>
                <span style="font-size:10.5px;color:var(--sb-muted);">${formatShortDateTime(p.requested_at)}</span>
              </div>
              <div class="sd-sb-grid2">
                <select data-approve-role="${esc(p.id)}" style="padding:7px 10px;font-size:11.5px;">
                  ${['Member', 'Leader', 'Manager', 'Director', 'Admin'].map((r) => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${r}</option>`).join('')}
                </select>
                <select data-approve-leader="${esc(p.id)}" style="padding:7px 10px;font-size:11.5px;">
                  ${leaders.map((nm) => `<option value="${esc(nm)}" ${p.leader_code === nm ? 'selected' : ''}>${esc(nm)}</option>`).join('')}
                </select>
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" onclick="window.SDSupabase._decide('${esc(p.id)}','approved')" class="sd-sb-btn-soft sd-sb-btn-emerald" style="flex:1;">អនុម័ត</button>
                <button type="button" onclick="window.SDSupabase._decide('${esc(p.id)}','rejected')" class="sd-sb-btn-soft sd-sb-btn-rose">បដិសេធ</button>
              </div>
            </div>
          `).join('') + `</div>`
        : `<div class="sd-sb-box" style="text-align:center;font-size:12px;color:var(--sb-muted);">គ្មានសំណើរង់ចាំអនុម័តទេ</div>`;
    } else {
      tabBody = logList.length
        ? `<div style="display:flex;flex-direction:column;gap:6px;">` + logList.map((l) => {
            const nd = (l && typeof l.new_data === 'object' && l.new_data) ? l.new_data : {};
            const nameStr = nd.full_name ? `${nd.full_name} (${l.actor_code || '—'})` : (l.actor_code || '—');
            const subStr = nd.email || nd.device || (nd.input_km ? `${nd.input_km} / ${nd.input_en || ''}` : '');
            return `
              <div class="sd-sb-row-item" style="padding:9px 12px;">
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span style="font-size:12px;font-weight:700;">${esc(nameStr)}</span>
                    ${actionBadgeHTML(l.action)}
                  </div>
                  ${subStr ? `<div style="font-size:10.5px;color:var(--sb-muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(subStr)}</div>` : ''}
                </div>
                <span style="font-size:10.5px;color:var(--sb-muted);white-space:nowrap;flex-shrink:0;">${formatShortDateTime(l.created_at)}</span>
              </div>
            `;
          }).join('') + `</div>`
        : `<div class="sd-sb-box" style="text-align:center;font-size:12px;color:var(--sb-muted);">មិនទាន់មានប្រវត្តិចូលប្រើទេ</div>`;
    }

    sec.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;padding-top:4px;">
        <span style="font-size:11.5px;font-weight:800;color:var(--sb-muted);text-transform:uppercase;letter-spacing:0.03em;">គ្រប់គ្រងគណនី</span>
        <button type="button" id="sd-acc-refresh-btn" class="sd-sb-btn-soft" style="padding:4px 10px;font-size:11px;">ផ្ទុកឡើងវិញ</button>
      </div>
      <div class="sd-sb-tabs sd-sb-tabs-3" style="margin-bottom:4px;">
        <button type="button" data-adm-tab="online" class="sd-sb-tab ${activeAdminTab === 'online' ? 'active-orange' : ''}">Online (${onlineArr.length || 1})</button>
        <button type="button" data-adm-tab="pending" class="sd-sb-tab ${activeAdminTab === 'pending' ? 'active-orange' : ''}">អនុម័ត (${pendingList.length})</button>
        <button type="button" data-adm-tab="history" class="sd-sb-tab ${activeAdminTab === 'history' ? 'active-orange' : ''}">ប្រវត្តិ</button>
      </div>
      ${tabBody}
    `;

    sec.querySelectorAll('[data-adm-tab]').forEach((b) => {
      b.onclick = () => {
        activeAdminTab = b.getAttribute('data-adm-tab');
        renderAccountManagementSection();
      };
    });
    const rBtn = document.getElementById('sd-acc-refresh-btn');
    if (rBtn) rBtn.onclick = () => renderAccountManagementSection();
  }

  function renderUnifiedAccountView() {
    const guestWrap = document.getElementById('sd-modal-guest-wrap');
    const accWrap = document.getElementById('sd-modal-account-wrap');
    const summaryBox = document.getElementById('sd-account-summary-box');
    const headerSub = document.getElementById('sd-modal-header-sub');
    if (!guestWrap || !accWrap || !summaryBox) return;

    if (!currentMember) {
      accWrap.classList.add('hidden');
      guestWrap.classList.remove('hidden');
      if (headerSub) headerSub.textContent = 'ចូលប្រើ ឬ ចុះឈ្មោះសមាជិក';
      return;
    }

    guestWrap.classList.add('hidden');
    accWrap.classList.remove('hidden');

    const isAdm = ADMIN_ROLES.has(currentMember.role);
    const latin = String(currentMember.full_name_en || '').toUpperCase();
    if (headerSub) headerSub.textContent = `${currentMember.member_code} · ${currentMember.role}`;

    if (currentMember.approval_status !== 'approved' || !currentMember.is_active) {
      const isRej = currentMember.approval_status === 'rejected';
      summaryBox.innerHTML = `
        <div class="sd-sb-box" style="text-align:center;display:flex;flex-direction:column;gap:8px;padding:16px;">
          <div style="font-size:14px;font-weight:800;">${esc(currentMember.full_name)}</div>
          ${latin ? `<div style="font-size:11.5px;color:var(--sb-muted);font-weight:700;">${esc(latin)}</div>` : ''}
          <div><span class="sd-sb-pill ${isRej ? 'sd-pill-rose' : 'sd-pill-amber'}">${isRej ? 'គណនីត្រូវបានផ្អាក' : 'កំពុងរង់ចាំ Admin អនុម័ត'} · ${esc(currentMember.member_code)}</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:6px;">
            <button type="button" id="sd-acc-recheck-btn" class="sd-sb-btn-soft sd-sb-btn-sky">ពិនិត្យម្តងទៀត</button>
            <button type="button" id="sd-acc-logout-btn" class="sd-sb-btn-soft sd-sb-btn-rose">ចាកចេញ</button>
          </div>
        </div>
      `;
    } else {
      summaryBox.innerHTML = `
        <div class="sd-sb-box" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <span style="font-size:14.5px;font-weight:800;">${esc(currentMember.full_name)}</span>
              <span class="sd-sb-pill sd-pill-emerald">${esc(currentMember.role)}</span>
            </div>
            <div style="font-size:11.5px;font-weight:700;color:var(--sb-muted);margin-top:2px;">
              ${latin ? esc(latin) + ' · ' : ''}${esc(currentMember.member_code)}
            </div>
            ${currentMember.email ? `<div style="font-size:11px;color:var(--sb-muted);margin-top:2px;">${esc(currentMember.email)}</div>` : ''}
          </div>
          <button type="button" id="sd-acc-logout-btn" class="sd-sb-btn-soft sd-sb-btn-rose" style="flex-shrink:0;">ចាកចេញ</button>
        </div>
      `;
    }

    const loBtn = document.getElementById('sd-acc-logout-btn');
    if (loBtn) loBtn.onclick = () => logout(true);
    const rcBtn = document.getElementById('sd-acc-recheck-btn');
    if (rcBtn) {
      rcBtn.onclick = async () => {
        currentMember = await fetchCurrentMemberRow();
        updateStatusBadges();
        if (currentMember && currentMember.approval_status === 'approved' && currentMember.is_active) {
          syncLegacyIdentity(currentMember);
          await startSessionAndPresence(currentMember);
          closeAuthModal();
          toast('គណនីត្រូវបានអនុម័ត ✓');
        } else {
          renderUnifiedAccountView();
        }
      };
    }

    if (isAdm && currentMember.approval_status === 'approved') {
      renderAccountManagementSection();
    } else {
      const sec = document.getElementById('sd-account-admin-section');
      if (sec) sec.classList.add('hidden');
    }
  }

  function openAuthModal(initialTab) {
    ensureModalsInjected();
    applyModalTheme();
    const modal = document.getElementById('sd-supabase-auth-modal');
    if (!modal) return;
    renderUnifiedAccountView();
    if (!currentMember && initialTab) {
      const tabBtn = document.getElementById(initialTab === 'register' ? 'sd-mod-tab-register' : 'sd-mod-tab-login');
      if (tabBtn) tabBtn.click();
    }
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    if (typeof global.setDockVisible === 'function') global.setDockVisible(false);
  }

  function closeAuthModal() {
    const modal = document.getElementById('sd-supabase-auth-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
    const gate = document.getElementById('onboarding-gate');
    const drawer = document.getElementById('profile-drawer');
    const gateVisible = gate && !gate.classList.contains('hidden');
    const drawerOpen = drawer && !drawer.classList.contains('hidden');
    if (!gateVisible && !drawerOpen && typeof global.setDockVisible === 'function') {
      global.setDockVisible(true);
    }
  }

  function openAdminModal() {
    activeAdminTab = 'online';
    openAuthModal();
  }

  async function decideMember(memberId, decision) {
    const client = getClient();
    if (!client) return;
    const roleEl = document.querySelector(`[data-approve-role="${memberId}"]`);
    const leaderEl = document.querySelector(`[data-approve-leader="${memberId}"]`);
    const { error } = await client.rpc('admin_decide_member', {
      p_member_id: memberId,
      p_decision: decision,
      p_role: roleEl ? roleEl.value : 'Member',
      p_leader_code: leaderEl ? leaderEl.value : null
    });
    if (error) {
      toast('បរាជ័យ៖ ' + error.message);
      return;
    }
    directoryCache = null;
    toast(decision === 'approved' ? 'បានអនុម័តគណនី ✓' : 'បានបដិសេធគណនី ✓');
    renderAccountManagementSection();
  }

  async function logout(confirmPrompt) {
    if (confirmPrompt && !global.confirm('តើអ្នកពិតជាចង់ចាកចេញពីគណនីមែនទេ?')) {
      return;
    }
    const client = getClient();
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (client && currentMember) {
      try {
        const nowIso = new Date().toISOString();
        if (currentSessionId) {
          await client.from('user_sessions').update({ logout_at: nowIso, is_online: false }).eq('id', currentSessionId);
        }
        await client.from('members').update({ last_logout_at: nowIso }).eq('id', currentMember.id);
        await client.from('audit_logs').insert({
          actor_code: currentMember.member_code,
          action: 'LOGOUT',
          table_name: 'members',
          record_id: currentMember.id,
          new_data: { device: getDeviceLabel(), full_name: currentMember.full_name }
        });
        if (presenceChannel) {
          await presenceChannel.untrack();
          await client.removeChannel(presenceChannel);
          presenceChannel = null;
        }
      } catch (e) {
        console.warn('[SDSupabase] logout cleanup:', e.message);
      }
    }
    if (client) {
      try { await client.auth.signOut(); } catch (_) {}
    }
    currentMember = null;
    currentSessionId = null;
    onlineUsersMap = {};
    try {
      localStorage.removeItem('sd_supabase_member_code');
      localStorage.removeItem('sd_supabase_full_name');
      localStorage.removeItem('sd_supabase_full_name_en');
      localStorage.removeItem('sd_supabase_role');
      localStorage.removeItem('sd_master_admin_authenticated');
      localStorage.removeItem('sd_onboarding_completed');
      localStorage.removeItem('sd_profile_data');
      localStorage.removeItem('sd_demo_mode');
      localStorage.removeItem('sd_offline_supabase_data');
    } catch (_) {}
    global._sdSupabaseFetchedForCode = null;
    updateStatusBadges();
    closeAuthModal();
    toast('បានចាកចេញរួចរាល់ ✓');
    global.location.reload();
  }

  async function init() {
    ensureModalsInjected();
    mountOnboardingInlineForm();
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
    closeAdminModal: closeAuthModal,
    mountOnboardingInlineForm,
    logout,
    _decide: decideMember
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
