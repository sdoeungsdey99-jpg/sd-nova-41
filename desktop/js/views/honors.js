/**
 * View 8: Honors & Gratitude Plaque (កាតកិត្តិយស & ការដឹងគុណ)
 * 100% Authentic SD Dashboard Leadership Roster & App Benefits
 * - Top 2 Grand Leaders: CEO Vann Sitha & Founder Bech Nora
 * - 5 Supporting Managers: Hou Yarith, Hem Chanthy, Sroeun Leanghak, Bech Udom, Sdey Sdoeung
 * - Tab Switcher: កាតកិត្តិយស | អត្ថប្រយោជន៍នៃកម្មវិធី
 * - 100% High-Contrast in both Dark & Light Mode
 */

window.Views = window.Views || {};

window.switchHonorsTab = function (tab) {
  AppState.honorsTab = tab;
  renderCurrentView();
};

const SUPPORTING_MANAGERS = [
  { name: 'លោក ហ៊ួរ យ៉ារិទ្ធ', en: 'Hou_Yarith', role: 'Manager គ្រូបង្វឹកផ្នែកលក់', photo: 'assets/leader-hou-yarith.jpg', fallback: 'assets/coach-hour-yaith.jpg' },
  { name: 'លោក ហែម ចន្ធី', en: 'Hem_Chanthy', role: 'Manager គ្រូបង្វឹកចំណេះដឹងទូទៅ', photo: 'assets/leader-hem-chanthy.jpg', fallback: 'assets/manager-hem-chanthy.jpg' },
  { name: 'លោក ស្រឿន លាងហាក់', en: 'Sroeun_Leanghak', role: 'Manager បច្ចេកទេស', photo: 'assets/leader-sroeun-leanghak.jpg', fallback: 'assets/manager-sroeun-leanghak.jpg' },
  { name: 'លោក ប៊ិច ឧត្ដម', en: 'Bech_Udom', role: 'Manager អ្នកបច្ចេកទេស', photo: 'assets/leader-bech-udom.jpg', fallback: 'assets/manager-bech-udom.jpg' },
  { name: 'លោក ស្ដី ស្ដើង', en: 'Sdey_Sdoeung', role: 'Manager បច្ចេកទេស និង អភិវឌ្ឍន៍កម្មវិធី', photo: 'assets/leader-sdey-sdoeung.jpg', fallback: 'assets/profile.png' }
];

const SALES_TEAM_BENEFITS = [
  '១. កត់ត្រាចំណាយទូទៅប្រចាំថ្ងៃ ខែ និងឆ្នាំ អមដោយក្រាហ្វិកវិភាគស្វ័យប្រវត្តិ',
  '២. កត់ត្រាការលក់ផ្ទាល់ខ្លួន និងគណនាប្រាក់ចំណេញសុទ្ធដោយស្វ័យប្រវត្តិ',
  '៣. តាមដានបញ្ជីអតិថិជនសរុប និងប្រវត្តិទិញឡើងវិញបានយ៉ាងរហ័ស',
  '៤. ប្រព័ន្ធរំលឹក Follow-up អតិថិជន (ថ្ងៃទី ៣, ៧, ១៥)',
  '៥. តាមដានលុយ COD មិនទាន់ទូទាត់ និងសមតុល្យធនាគារច្បាស់លាស់',
  '៦. គណនាសាច់ប្រាក់សុទ្ធពិតប្រាកដ (Net Cash Position)',
  '៧. ធ្វើរបាយការណ៍លក់ប្រចាំថ្ងៃ (Pages & Result) រួចចម្លងផ្ញើ Telegram ភ្លាមៗ',
  '៨. ទទួលបានព័ត៌មានប្រម៉ូសិនក្រុមហ៊ុនថ្មីៗទាន់ពេលវេលា',
  '៩. រៀនមេរៀនលក់ Sales Reset ទាំង ១០ របស់លោកអគ្គនាយកគ្រប់ពេលវេលា',
  '១០. តាមដានគោលដៅលក់ប្រចាំខែ (Monthly Target Progress)',
  '១១. ប្រើប្រាស់ Google Sheet ផ្ទាល់ខ្លួន រក្សាឯកជនភាពទិន្នន័យ ១០០%',
  '១២. គាំទ្រទាំង Light Mode & Dark Mode ងាយស្រួលអានមិនឈឺភ្នែក',
  '១៣. ស្វែងរកទិន្នន័យរហ័សទូទាំងប្រព័ន្ធដោយប្រើប្រាស់ Spotlight (⌘K)'
];

const LEADER_BENEFITS = [
  '១. តាមដានទិដ្ឋភាពរួមនៃការលក់ និងវឌ្ឍនភាពគោលដៅរបស់ក្រុមទាំងមូល',
  '២. វិភាគទិន្នន័យប្រចាំឆ្នាំ និងប្រចាំថ្ងៃ ដើម្បីរៀបចំផែនការ Boost & យុទ្ធសាស្ត្រ',
  '៣. ត្រួតពិនិត្យរបាយការណ៍ប្រចាំថ្ងៃ និងវត្តមានក្រុមការងារបានទាន់ពេល',
  '៤. ចែករំលែកមេរៀនបណ្តុះបណ្តាល និងប្រកាសប្រម៉ូសិនផ្លូវការជូនសមាជិក'
];

window.Views.honors = function () {
  const tab = AppState.honorsTab || 'honors';

  return `
    <div class="view-wrap">
      <!-- Tab Switcher -->
      <div style="display:flex;justify-content:center;">
        <div class="tab-bar">
          <button type="button" class="tab-btn ${tab === 'honors' ? 'active' : ''}" onclick="switchHonorsTab('honors')">
            <i data-lucide="award"></i> កាតកិត្តិយស
          </button>
          <button type="button" class="tab-btn ${tab === 'benefits' ? 'active' : ''}" onclick="switchHonorsTab('benefits')">
            <i data-lucide="sparkles"></i> អត្ថប្រយោជន៍នៃកម្មវិធី
          </button>
        </div>
      </div>

      ${tab === 'honors' ? `
        <!-- Hero Leadership Banner -->
        <div class="hero-banner gold" style="text-align:center;">
          <img src="assets/bostar-gold-crest.png" onerror="this.src='assets/bostar-star-logo.png'" alt="Bostar Group"
               style="width:74px;height:74px;object-fit:contain;margin:0 auto 10px;display:block;">
          <span class="badge gold mono" style="letter-spacing:0.08em;">★ BOSTAR GROUP LEADERSHIP ★</span>
          <h2 style="font-size:1.25rem;font-weight:800;color:var(--text-primary);margin-top:10px;">កាតកិត្តិយស &amp; ការដឹងគុណ</h2>
          <p style="font-size:13.5px;color:var(--text-secondary);margin-top:6px;">
            សូមថ្លែងអំណរគុណយ៉ាងជ្រាលជ្រៅចំពោះគណៈស្ថាបនិក និងថ្នាក់ដឹកនាំទាំងអស់
          </p>
        </div>

        <!-- Top 2 Grand Leaders -->
        <div class="grid-2">
          <!-- 1. CEO Vann Sitha -->
          <div class="card card-lift" style="background:var(--banner-gold-bg);border-color:var(--gold-border);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
              <span class="badge gold" style="display:inline-flex;align-items:center;gap:5px;"><i data-lucide="graduation-cap" style="width:13px;height:13px;"></i> អ្នកបណ្តុះបណ្តាល</span>
              <span class="badge gold mono">CEO</span>
            </div>
            <div style="display:flex;align-items:center;gap:18px;">
              <img src="assets/ceo-vann-sitha.jpg" onerror="this.src='assets/bostar-gold-crest.png'" alt="Vann Sitha"
                   class="avatar-sq" style="width:92px;height:92px;border:2px solid var(--gold);box-shadow:var(--shadow-md);">
              <div style="min-width:0;flex:1;">
                <h3 style="font-size:20px;font-weight:800;color:var(--text-primary);">លោកអគ្គនាយក វណ្ណ ស៊ីថា</h3>
                <div class="mono" style="font-size:12.5px;font-weight:700;color:var(--gold-text);margin-top:3px;">VANN SITHA</div>
                <div style="margin-top:10px;">
                  <span class="badge gold">អគ្គនាយកក្រុមហ៊ុន វណ្ណ ស៊ីថា ត្រេឌីង ឯ.ក</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 2. Founder Bech Nora -->
          <div class="card card-lift" style="background:var(--banner-orange-bg);border-color:var(--orange-border);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
              <span class="badge orange" style="display:inline-flex;align-items:center;gap:5px;"><i data-lucide="lightbulb" style="width:13px;height:13px;"></i> អ្នកផ្តើមគំនិតបង្កើត App</span>
              <span class="badge orange mono">FOUNDER</span>
            </div>
            <div style="display:flex;align-items:center;gap:18px;">
              <img src="assets/leader-bech-nora.jpg" onerror="this.src='assets/founder-bech-nora.jpg'" alt="Bech Nora"
                   class="avatar-sq" style="width:92px;height:92px;border:2px solid var(--orange);box-shadow:var(--shadow-md);">
              <div style="min-width:0;flex:1;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <h3 style="font-size:20px;font-weight:800;color:var(--text-primary);">លោក ប៊ិច នោរ៉ា</h3>
                  <img src="assets/gold-tick.png" onerror="this.style.display='none'" alt="Verified" style="width:20px;height:20px;object-fit:contain;">
                </div>
                <div class="mono" style="font-size:12.5px;font-weight:700;color:var(--orange-text);margin-top:3px;">BECH NORA</div>
                <div style="margin-top:10px;">
                  <span class="badge orange">ស្ថាបនិក Bostar Group</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 5 Supporting Managers -->
        <div class="card">
          <div class="card-header">
            <div class="card-title"><i data-lucide="users" style="width:16px;height:16px;color:var(--gold-text);"></i> ថ្នាក់ដឹកនាំគ្រប់គ្រងទូទៅ (Supporting Managers)</div>
            <span class="badge gold mono">5 រូប</span>
          </div>
          <div class="grid-5">
            ${SUPPORTING_MANAGERS.map(m => `
              <div style="padding:14px;border-radius:14px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);display:flex;align-items:center;gap:12px;" class="card-lift">
                <img src="${m.photo}" onerror="this.src='${m.fallback}'" alt="${ERP.escapeHtml(m.name)}"
                     class="avatar-sq" style="width:54px;height:54px;border:1.5px solid var(--border-strong);">
                <div style="min-width:0;flex:1;">
                  <div style="font-size:13px;font-weight:800;color:var(--text-primary);" class="truncate">${ERP.escapeHtml(m.name)}</div>
                  <div style="font-size:11.5px;font-weight:600;color:var(--gold-text);line-height:1.3;margin-top:2px;">${ERP.escapeHtml(m.role)}</div>
                  <div class="mono truncate" style="font-size:10px;color:var(--text-muted);margin-top:3px;">${ERP.escapeHtml(m.en)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : `
        <!-- App Benefits Tab -->
        <div class="hero-banner indigo" style="text-align:center;">
          <span class="badge indigo mono">★ BOSTARGROUP DIGITAL ERP ★</span>
          <h2 style="font-size:1.25rem;font-weight:800;margin-top:8px;">អត្ថប្រយោជន៍ និងភាពងាយស្រួល របស់កម្មវិធី BostarGroup</h2>
          <p style="font-size:13px;color:var(--text-secondary);margin-top:4px;">
            ធ្វើរបាយការណ៍លក់ ចំណាយ តាមដានអតិថិជន និងវិភាគទិន្នន័យដោយស្វ័យប្រវត្តិ — ឯកជនភាព ១០០% លើ Google Sheet ផ្ទាល់ខ្លួន
          </p>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <div class="card-title"><span class="badge emerald">ក</span> អ្នកប្រើប្រាស់ទូទៅ ឬ ក្រុមការងារលក់</div>
              <span class="badge emerald">១៣ ចំណុច</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;font-size:12.5px;">
              ${SALES_TEAM_BENEFITS.map(b => `<div style="padding:8px 10px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);">${b}</div>`).join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title"><span class="badge indigo">ខ</span> ថ្នាក់ដឹកនាំ &amp; អ្នកគ្រប់គ្រងក្រុម</div>
              <span class="badge indigo">៤ ចំណុច</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;font-size:13px;">
              ${LEADER_BENEFITS.map(b => `<div style="padding:12px 14px;border-radius:12px;background:var(--indigo-soft);border:1px solid var(--indigo-border);font-weight:600;">${b}</div>`).join('')}
            </div>
          </div>
        </div>
      `}
    </div>
  `;
};
