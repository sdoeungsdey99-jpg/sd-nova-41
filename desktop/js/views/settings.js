/**
 * View 9: System Settings & Google Sheet Integration (ការកំណត់ & Google Sheet)
 * - Harmonious Light & Dark mode Warning Banner (Zero dark-stripe bug)
 * - 3-Step Visual Guide + Live Connection Test / Save / Reset
 */

window.Views = window.Views || {};

window.testSheetSyncConnection = async function () {
  const input = document.getElementById('settings-sheet-input');
  const statusBox = document.getElementById('settings-sheet-status');
  const val = input ? input.value.trim() : '';
  if (!statusBox) return;

  statusBox.innerHTML = `<div class="badge gold">កំពុងសាកល្បងតភ្ជាប់ទៅ Google Sheet...</div>`;
  try {
    const res = await DataService.testSheetConnection(val || DataService.getActiveSheetId());
    statusBox.innerHTML = `<div class="badge emerald">✓ តភ្ជាប់ជោគជ័យ! រកឃើញទិន្នន័យ Personal Sales ចំនួន ${ERP.fmtInt(res.rowCount)} ជួរ</div>`;
  } catch (err) {
    statusBox.innerHTML = `<div class="badge rose">✕ ${ERP.escapeHtml(err.message)}</div>`;
  }
};

window.saveCustomSheetConnection = async function () {
  const input = document.getElementById('settings-sheet-input');
  const val = input ? input.value.trim() : '';
  if (!val) {
    ERP.showToast('សូមបញ្ចូល Google Sheet URL ឬ ID ជាមុនសិន', 'error');
    return;
  }
  try {
    await DataService.setCustomSheetId(val);
    ERP.showToast('បានរក្សាទុក និង Sync Google Sheet ជោគជ័យ ✓', 'success');
    renderCurrentView();
  } catch (err) {
    ERP.showToast(err.message, 'error');
  }
};

window.resetMasterSheetConnection = async function () {
  await DataService.resetToMasterSheet();
  ERP.showToast('បានផ្ដាច់តំណ Google Sheet ផ្ទាល់ខ្លួនរួចរាល់', 'info');
  renderCurrentView();
};

window.saveAppsScriptUrl = function () {
  const inp = document.getElementById('settings-script-url-input');
  const val = inp ? inp.value.trim() : '';
  try {
    if (val) localStorage.setItem('sd_apps_script_url', val);
    else localStorage.removeItem('sd_apps_script_url');
  } catch (_) {}
  ERP.showToast('បានរក្សាទុក Apps Script URL ជោគជ័យ', 'success');
};

window.clearDesktopCache = function () {
  try {
    localStorage.removeItem('sd_offline_master_data');
    localStorage.removeItem('sd_offline_custom_data');
  } catch (_) {}
  ERP.showToast('បានសម្អាត Cache រួចរាល់ — កំពុងទាញទិន្នន័យថ្មី...', 'info');
  if (window.DataService && typeof DataService.fetchData === 'function') {
    DataService.fetchData(false, true);
  }
};

window.Views.settings = function () {
  const customId = DataService.getCustomSheetId();
  const activeId = DataService.getActiveSheetId();
  const hasSheet = Boolean(activeId);

  return `
    <div class="view-wrap">
      <!-- Header -->
      <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
              <span class="badge indigo">DATA INTEGRATION</span>
              <span class="badge ${hasSheet ? 'emerald' : 'rose'}">${hasSheet ? 'បានភ្ជាប់ Sheet ផ្ទាល់ខ្លួន ✓' : 'មិនទាន់ភ្ជាប់ Sheet'}</span>
            </div>
            <h2 style="font-size:1.25rem;font-weight:800;">ភ្ជាប់ Google Sheet ផ្ទាល់ខ្លួន &amp; ការកំណត់ប្រព័ន្ធ</h2>
            <p style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">គ្រប់គ្រងការ Sync ទិន្នន័យការលក់ និងចំណាយដោយផ្ទាល់ពី Google Drive របស់អ្នក</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="header-btn" onclick="DesktopActions.openEditProfileModal()">
              <i data-lucide="user-cog"></i>
              <span>កែប្រែ Profile</span>
            </button>
            <button type="button" class="header-btn" onclick="clearDesktopCache()">
              <i data-lucide="trash-2"></i>
              <span>សម្អាត Cache</span>
            </button>
            <button type="button" class="header-btn" onclick="toggleTheme()">
              <i data-lucide="${AppState.theme === 'dark' ? 'sun' : 'moon'}"></i>
              <span>${AppState.theme === 'dark' ? 'ប្តូរទៅ Light Mode' : 'ប្តូរទៅ Dark Mode'}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Clean Warning & 10-Second Solution Banner (100% Light & Dark Harmonious) -->
      <div class="hero-banner rose" style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="width:34px;height:34px;border-radius:10px;background:var(--rose-soft);border:1px solid var(--rose-border);display:inline-flex;align-items:center;justify-content:center;color:var(--rose-text);flex-shrink:0;">
            <i data-lucide="shield-alert" style="width:18px;height:18px;"></i>
          </span>
          <strong style="font-size:15px;color:var(--rose-text);">ដំណោះស្រាយបញ្ហា «បរាជ័យក្នុងការ Sync ទិន្នន័យ: Failed to fetch»</strong>
        </div>

        <p style="font-size:13px;color:var(--text-secondary);line-height:1.65;">
          កំហុស <strong style="color:var(--text-primary);">«Failed to fetch»</strong> កើតឡើងដោយសារតែ Google Sheet របស់អ្នកស្ថិតក្នុងស្ថានភាព
          <span class="badge rose mono">«Restricted (កម្រិត)»</span> ធ្វើឱ្យ Google បិទមិនឱ្យកម្មវិធីទាញទិន្នន័យបាន។
        </p>

        <div style="padding:16px;border-radius:12px;background:var(--bg-surface);border:1px solid var(--border-subtle);font-size:12.5px;line-height:1.85;">
          <div style="font-weight:800;color:var(--gold-text);margin-bottom:6px;">💡 របៀបដោះស្រាយក្នុងរយៈពេល ១០ វិនាទី៖</div>
          <div>១. បើកឯកសារ Google Sheet របស់អ្នក</div>
          <div>២. ចុចប៊ូតុង <span class="badge neutral" style="font-weight:800;">Share (ចែករំលែក)</span> នៅជ្រុងស្តាំខាងលើ</div>
          <div>៣. ត្រង់កន្លែង General access ប្តូរពី <span class="badge rose">«Restricted»</span> មកជា <span class="badge emerald">«Anyone with the link»</span> <span style="color:var(--text-muted);">(អ្នកណាដែលមានតំណភ្ជាប់)</span></div>
          <div>៤. កំណត់សិទ្ធិជា <span class="badge emerald">«Viewer (អ្នកមើល)»</span> រួចចុច Done</div>
        </div>
      </div>

      <!-- 3-Step Visual Guide -->
      <div class="grid-3">
        <div class="card card-lift">
          <span class="badge orange mono" style="margin-bottom:10px;">01</span>
          <h4 style="font-size:13.5px;font-weight:800;margin-bottom:6px;">Make a Copy Template</h4>
          <p style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">ចម្លងឯកសារ Google Sheet គំរូផ្លូវការរបស់ BostarGroup ទៅកាន់ Google Drive ផ្ទាល់ខ្លួន។</p>
          <a href="https://docs.google.com/spreadsheets/d/${DataService.TEMPLATE_SHEET_ID}/copy" target="_blank" style="font-size:12.5px;font-weight:700;color:var(--orange-text);">
            ចុច Make a Copy ➔
          </a>
        </div>

        <div class="card card-lift">
          <span class="badge emerald mono" style="margin-bottom:10px;">02</span>
          <h4 style="font-size:13.5px;font-weight:800;margin-bottom:6px;">បើកសិទ្ធិ Anyone with link</h4>
          <p style="font-size:12px;color:var(--text-muted);">កំណត់ Share ទៅ Anyone with the link (Viewer) ដើម្បីឱ្យប្រព័ន្ធអាចទាញទិន្នន័យបានដោយសុវត្ថិភាព។</p>
        </div>

        <div class="card card-lift">
          <span class="badge blue mono" style="margin-bottom:10px;">03</span>
          <h4 style="font-size:13.5px;font-weight:800;margin-bottom:6px;">បិទភ្ជាប់ Link &amp; Sync</h4>
          <p style="font-size:12px;color:var(--text-muted);">ចម្លងតំណភ្ជាប់ (Link) ឬ Sheet ID មកបិទភ្ជាប់ក្នុងប្រអប់ខាងក្រោម រួចចុច រក្សាទុក។</p>
        </div>
      </div>

      <!-- Live Connection Box -->
      <div class="card" style="display:flex;flex-direction:column;gap:14px;">
        <div class="card-title"><i data-lucide="link-2" style="color:var(--indigo);"></i> កំណត់តំណភ្ជាប់ Google Sheet របស់អ្នក</div>
        <div>
          <label class="form-label">Google Sheet URL ឬ Sheet ID (បច្ចុប្បន្ន៖ <span class="mono">${hasSheet ? ERP.escapeHtml(activeId) : 'មិនទាន់ភ្ជាប់'}</span>)</label>
          <input type="text" id="settings-sheet-input" class="form-input mono"
                 value="${ERP.escapeHtml(customId)}"
                 placeholder="https://docs.google.com/spreadsheets/d/.../edit">
        </div>
        <div id="settings-sheet-status"></div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button type="button" class="header-btn" onclick="testSheetSyncConnection()">
            <i data-lucide="activity"></i> សាកល្បងតភ្ជាប់ (Test)
          </button>
          <button type="button" class="header-btn primary" onclick="saveCustomSheetConnection()">
            <i data-lucide="save"></i> រក្សាទុក &amp; Sync
          </button>
          ${hasSheet ? `
            <button type="button" class="header-btn" onclick="resetMasterSheetConnection()">
              <i data-lucide="unlink"></i> ផ្ដាច់តំណ Sheet
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Apps Script Webhook URL Box -->
      <div class="card" style="display:flex;flex-direction:column;gap:12px;">
        <div class="card-title"><i data-lucide="webhook" style="color:var(--orange);"></i> កំណត់ Google Apps Script URL (សម្រាប់បញ្ចូលកុម្ម៉ង់ &amp; ចំណាយ)</div>
        <div>
          <label class="form-label">Apps Script Web App URL (ទុកទទេដើម្បីប្រើតំណលំនាំដើម)</label>
          <input type="text" id="settings-script-url-input" class="form-input mono"
                 value="${ERP.escapeHtml((typeof localStorage !== 'undefined' && localStorage.getItem('sd_apps_script_url')) || '')}"
                 placeholder="https://script.google.com/macros/s/.../exec">
        </div>
        <div>
          <button type="button" class="header-btn primary" onclick="saveAppsScriptUrl()">
            <i data-lucide="save"></i> រក្សាទុក Apps Script URL
          </button>
        </div>
      </div>
    </div>
  `;
};
