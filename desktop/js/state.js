/**
 * Bostar Desktop ERP - Shared State, Date Filters & Utility Helpers
 */

(function () {
  const now = new Date();
  const pad2 = (n) => String(n).padStart(2, '0');
  const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const curMonthKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  const curYear = String(now.getFullYear());

  window.KH_MONTHS = [
    'មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា',
    'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'
  ];

  window.AppState = {
    currentView: 'dashboard',
    theme: localStorage.getItem('sd_theme') || 'auto',
    language: localStorage.getItem('sd_lang') || 'km',

    // Global Period Filter: 'day' | 'month' | 'year' | 'custom'
    periodFilter: 'month',
    selectedDate: todayIso,
    selectedMonthKey: curMonthKey,
    selectedYear: curYear,
    customStart: todayIso,
    customEnd: todayIso,
    calendarViewYear: now.getFullYear(),
    calendarViewMonth: now.getMonth(), // 0-11

    // View-specific states
    analyticsMonthKey: curMonthKey, // Default to current month 'YYYY-MM' (matching Mobile), null = Full Year
    analyticsTab: 'all',     // 'all' | 'business' | 'expenses'
    analyticsChartMetric: 'revenue', // 'revenue' ($) | 'boxes' (ប្រអប់)
    analyticsExpenseChartMode: 'donut', // 'trend' | 'donut'
    analyticsExpenseCategory: null,     // selected category for Donut drill-down
    profitNetBoostMode: false,          // legacy toggle
    analyticsBizMode: 'business',       // 'business' (Full Biz for Mgr+) | 'personal' (Personal Sales)
    customersTab: 'unique',  // 'unique' | 'records'
    customersSearch: '',
    expensesSearch: '',
    expensesCategory: 'ALL',
    activeTrainer: 'masya',
    ceoLessonCategory: 'all',
    expandedLessons: {},     // undefined/true = expanded by default, false = collapsed
    honorsTab: 'honors',     // 'honors' | 'benefits'
    dailyReportForm: {
      date: `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`,
      page: '',
      staff: '',
      chatTarget: 0,
      chatMistake: 0,
      callDirect: 0,
      buyNewP: 0,
      buyNewB: 0,
      buyOldP: 0,
      buyOldB: 0,
      buyFollowP: 0,
      buyFollowB: 0
    }
  };

  window.ERP = {
    escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    fmtUSD(val) {
      const n = Number(val) || 0;
      return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    fmtInt(val) {
      return (Number(val) || 0).toLocaleString('en-US');
    },

    fmtKHR(val) {
      return (Number(val) || 0).toLocaleString('en-US') + ' ៛';
    },

    isoToDDMMYYYY(iso) {
      if (!iso) return '';
      const p = String(iso).split('-');
      return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
    },

    getActivePeriodLabel() {
      const s = window.AppState;
      if (s.periodFilter === 'day') {
        return `ថ្ងៃទី ${this.isoToDDMMYYYY(s.selectedDate)}`;
      }
      if (s.periodFilter === 'month') {
        const [yr, mo] = s.selectedMonthKey.split('-');
        const mName = window.KH_MONTHS[parseInt(mo, 10) - 1] || mo;
        return `ខែ${mName} ${yr}`;
      }
      if (s.periodFilter === 'year') {
        return `ឆ្នាំ ${s.selectedYear}`;
      }
      return `${this.isoToDDMMYYYY(s.customStart)} ➔ ${this.isoToDDMMYYYY(s.customEnd)}`;
    },

    matchesPeriod(isoDate) {
      if (!isoDate) return false;
      const s = window.AppState;
      if (s.periodFilter === 'day') {
        return isoDate === s.selectedDate;
      }
      if (s.periodFilter === 'month') {
        return isoDate.startsWith(s.selectedMonthKey);
      }
      if (s.periodFilter === 'year') {
        return isoDate.startsWith(s.selectedYear);
      }
      if (s.periodFilter === 'custom') {
        return isoDate >= s.customStart && isoDate <= s.customEnd;
      }
      return true;
    },

    // Sort newest to oldest (Z-A)
    sortZA(arr) {
      return [...(arr || [])].sort((a, b) => {
        const da = a.isoDate || '';
        const db = b.isoDate || '';
        if (db !== da) return db.localeCompare(da);
        return (b.rowIndex || 0) - (a.rowIndex || 0);
      });
    },

    showToast(msg, type = 'info') {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const el = document.createElement('div');
      el.className = `toast ${type}`;
      el.textContent = msg;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
        el.style.transition = 'all 0.2s ease';
        setTimeout(() => el.remove(), 220);
      }, 2800);
    },

    copyText(text, successMsg = 'បានចម្លងរួចរាល់ ✓') {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => this.showToast(successMsg, 'success')).catch(() => {
          this.fallbackCopy(text, successMsg);
        });
      } else {
        this.fallbackCopy(text, successMsg);
      }
    },

    fallbackCopy(text, successMsg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        this.showToast(successMsg, 'success');
      } catch (_) {
        this.showToast('មិនអាចចម្លងបានទេ', 'error');
      }
      ta.remove();
    }
  };
})();
