/**
 * Bostar Desktop ERP — BostarGift Points & Lucky Spin Leaderboard
 */
(function () {
  window.Views = window.Views || {};
  window.Views.bostargift = function () {
    const sales = Array.isArray(DataService.masterDataSalesCache) ? DataService.masterDataSalesCache : [];
    if (!DataService.masterDataSalesCache) {
      setTimeout(() => DataService.getMasterDataSales(false).then(() => { if (AppState.currentView === 'bostargift') renderCurrentView(); }), 50);
    }

    const memberPoints = {};
    sales.forEach(o => {
      if (!o.seller || !o.isoDate) return;
      const boxes = o.qtyYL + o.qtyYLP + o.qtyKN + o.qtyPDO + o.qtyEmmi + o.qtySG;
      if (boxes <= 0) return;
      if (!memberPoints[o.seller]) memberPoints[o.seller] = { name: o.seller, orders: 0, boxes: 0, points: 0 };
      memberPoints[o.seller].orders += 1;
      memberPoints[o.seller].boxes += boxes;
      memberPoints[o.seller].points += boxes * 10;
    });

    const ranked = Object.values(memberPoints).sort((a, b) => b.points - a.points).slice(0, 50);

    return `
      <div class="erp-section-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <h2 style="font-size:1.25rem; font-weight:800; color:var(--text-primary);">BostarGift — តារាងពិន្ទុ &amp; កងវិលសំណាង</h2>
          <p style="font-size:0.8rem; color:var(--text-muted);">1 ប្រអប់ = 10 ពិន្ទុ · ទិន្នន័យផ្ទាល់ពី Master Data</p>
        </div>
        <button class="erp-btn erp-btn-primary" onclick="BostarGiftDesktop.spinQuick()"><i data-lucide="sparkles"></i> សាកបង្វិលកងវិល</button>
      </div>

      <div class="erp-card" style="padding:1rem; overflow-x:auto;">
        ${ranked.length === 0
          ? '<div style="text-align:center; padding:2rem; color:var(--text-muted);">កំពុងទាញតារាងពិន្ទុពី Master Data...</div>'
          : `<table style="width:100%; border-collapse:collapse; font-size:0.85rem;">
              <thead>
                <tr style="border-bottom:1px solid var(--border-strong); background:var(--bg-table-head); text-align:left; color:var(--text-secondary);">
                  <th style="padding:8px;">ចំណាត់ថ្នាក់</th>
                  <th style="padding:8px;">ឈ្មោះសមាជិក</th>
                  <th style="padding:8px; text-align:center;">កុម្ម៉ង់</th>
                  <th style="padding:8px; text-align:center;">ប្រអប់សរុប</th>
                  <th style="padding:8px; text-align:right;">ពិន្ទុសរុប (Pts)</th>
                </tr>
              </thead>
              <tbody>
                ${ranked.map((r, i) => `
                  <tr style="border-bottom:1px solid var(--border-subtle); color:var(--text-primary);">
                    <td style="padding:8px; font-weight:800;">#${i + 1}</td>
                    <td style="padding:8px; font-weight:700;">${r.name}</td>
                    <td style="padding:8px; text-align:center;">${r.orders}</td>
                    <td style="padding:8px; text-align:center;">${r.boxes}</td>
                    <td style="padding:8px; text-align:right; color:#d97706; font-weight:800;">${r.points.toLocaleString()} pts</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>`
        }
      </div>
    `;
  };

  window.BostarGiftDesktop = {
    spinQuick: () => {
      const prizes = ['កាហ្វេដូង', 'កាហ្វេដូង VIP', 'រង្វាន់ $5', 'ព្យាយាមម្ដងទៀត'];
      const pick = prizes[Math.floor(Math.random() * prizes.length)];
      if (window.ERP) ERP.showToast(`🎉 លទ្ធផលកងវិលសាកល្បង៖ ${pick}`, 'success');
    }
  };
})();
