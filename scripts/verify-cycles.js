#!/usr/bin/env node
/**
 * Bostar Automated Cross-Edition Cycle & Integrity Verifier (v68.93)
 * Guards against accidental cross-edition leakage between:
 *  - SD Nova 4.1 (4-day cycles / 8 cycles per month)
 *  - SD Dashboard (5-day cycles / 6 cycles per month — read-only check)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const NOVA_DIR = path.resolve(__dirname, '..');
const SD_DIR = path.resolve(NOVA_DIR, '..', 'SD Dashboard');

let failures = 0;
function check(cond, msg) {
  if (!cond) {
    console.error('  [FAIL]', msg);
    failures++;
  } else {
    console.log('  [PASS]', msg);
  }
}

function loadBostarCore(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.self = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox.window.BostarCore || sandbox.globalThis.BostarCore;
}

console.log('=== 1. SD Nova 4.1 JS Syntax & Build Artifacts ===');
const novaJsFiles = [
  'app.js', 'app.min.js', 'dataService.js',
  'shared/bostarCore.js', 'shared/gynecologyBook.js',
  'desktop/js/app.js', 'desktop/js/state.js', 'desktop/js/unifiedPickers.js',
  'desktop/js/views/dashboard.js', 'desktop/js/views/stock2027.js',
  'desktop/js/views/learning.js', 'desktop/js/views/dailyReport.js',
  'desktop/js/views/honors.js', 'desktop/js/views/settings.js'
];
for (const rel of novaJsFiles) {
  const full = path.join(NOVA_DIR, rel);
  if (!fs.existsSync(full)) {
    check(false, `Missing file: ${rel}`);
    continue;
  }
  try {
    execFileSync(process.execPath, ['-c', full], { stdio: 'pipe' });
  } catch (e) {
    check(false, `Syntax error in ${rel}: ${e.message}`);
  }
}
check(failures === 0, `All ${novaJsFiles.length} Nova JS files passed node -c syntax check`);

const ver = JSON.parse(fs.readFileSync(path.join(NOVA_DIR, 'version.json'), 'utf8')).version;
const novaHtml = fs.readFileSync(path.join(NOVA_DIR, 'index.html'), 'utf8');
const novaApp = fs.readFileSync(path.join(NOVA_DIR, 'app.js'), 'utf8');
check(fs.existsSync(path.join(NOVA_DIR, 'styles.tailwind.css')), 'styles.tailwind.css exists');
check(!novaHtml.includes('cdn.tailwindcss.com'), 'No runtime cdn.tailwindcss.com in Nova index.html');
check(novaHtml.includes(`app.min.js?v=${ver}`), `Nova index.html loads app.min.js?v=${ver}`);
check(novaApp.includes(`const CURRENT_APP_VERSION = '${ver}';`), `CURRENT_APP_VERSION matches ${ver}`);
check(novaApp.includes("const DEFAULT_ACCOUNTING_TG_BOT_TOKEN = '';"), 'Unused Accounting Telegram Bot Token is empty');

// Runtime VM Execution Check on Mobile Bundle (Catches any top-level ReferenceError/TypeError before deploy!)
(function verifyMobileRuntimeBoot() {
  const noopEl = () => ({
    addEventListener() {}, removeEventListener() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    style: { setProperty() {} },
    querySelector() { return null; }, querySelectorAll() { return []; },
    appendChild() {}, setAttribute() {}, getAttribute() { return null; }, remove() {}
  });
  const storage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
  const sb = {
    console: { log() {}, warn() {}, error() {}, info() {} },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    requestAnimationFrame: () => 1, URL, URLSearchParams, encodeURIComponent, decodeURIComponent,
    parseInt, parseFloat, isNaN, isFinite, Math, Date, JSON, Object, Array, String, Number, Boolean, Set, Map, RegExp, Error, Promise,
    Uint8Array, ArrayBuffer, TextEncoder, TextDecoder,
    addEventListener() {}, removeEventListener() {}, scrollTo() {},
    innerWidth: 390, innerHeight: 844,
    localStorage: storage, sessionStorage: storage,
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', onLine: true },
    location: { href: 'https://nova.example.com/', search: '', hash: '', pathname: '/', origin: 'https://nova.example.com', reload() {}, replace() {} },
    history: { replaceState() {}, pushState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    fetch: async () => ({ ok: true, status: 200, headers: { get() { return null; } }, json: async () => ({}), text: async () => '' }),
    Headers: typeof Headers !== 'undefined' ? Headers : class {},
    Request: typeof Request !== 'undefined' ? Request : class {},
    Response: typeof Response !== 'undefined' ? Response : class {},
    WebSocket: class { close() {} send() {} },
    AbortController: class { constructor() { this.signal = {}; } abort() {} },
    Event: class {}, CustomEvent: class {},
    IntersectionObserver: class { observe() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    alert() {}, confirm: () => true, prompt: () => null,
    document: {
      readyState: 'complete',
      documentElement: noopEl(), head: noopEl(), body: noopEl(),
      addEventListener() {}, removeEventListener() {},
      createElement: () => noopEl(),
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => []
    }
  };
  sb.window = sb; sb.globalThis = sb; sb.self = sb;
  vm.createContext(sb);
  const bootOrder = [
    'shared/bostarCore.js',
    'shared/gynecologyBook.js',
    'dataService.js',
    'app.min.js'
  ];
  let bootOk = true;
  for (const rel of bootOrder) {
    try {
      vm.runInContext(fs.readFileSync(path.join(NOVA_DIR, rel), 'utf8'), sb, { filename: rel });
    } catch (err) {
      bootOk = false;
      check(false, `Mobile runtime crash in ${rel}: ${err.message}`);
    }
  }
  check(bootOk && sb._appInitialized === true, 'Mobile bundle boots cleanly through initApp() (0 ReferenceError/TypeError)');
})();

console.log('\n=== 2. SD Nova 4.1 Smart Year-Aware Cycle Verification (<=2026: 5-Day/6-Cycle, >=2027: 4-Day/8-Cycle) ===');
const novaCore = loadBostarCore(path.join(NOVA_DIR, 'shared/bostarCore.js'));
check(Boolean(novaCore), 'Nova BostarCore loaded');
if (novaCore) {
  const c1_26 = novaCore.get4DayCycleBoundsMethod1(2026, 12, 1);
  const c6_26 = novaCore.get4DayCycleBoundsMethod1(2026, 12, 6);
  const d30_26 = novaCore.getCurrentCycleDefaults(new Date(2026, 11, 30));
  check(c1_26.startDay === 1 && c1_26.endDay === 5, `Nova 2026 Cycle 1 = 01-05 (got ${c1_26.startDay}-${c1_26.endDay})`);
  check(c6_26.startDay === 26 && c6_26.endDay === 31, `Nova 2026 Cycle 6 = 26-31 (got ${c6_26.startDay}-${c6_26.endDay})`);
  check(d30_26.cycle === 6, `Nova 2026 Day 30 -> Cycle 6 (got ${d30_26.cycle})`);

  const c1 = novaCore.get4DayCycleBoundsMethod1(2027, 1, 1);
  const c7 = novaCore.get4DayCycleBoundsMethod1(2027, 1, 7);
  const c8 = novaCore.get4DayCycleBoundsMethod1(2027, 1, 8);
  const d30 = novaCore.getCurrentCycleDefaults(new Date(2027, 0, 30));
  check(c1.startDay === 1 && c1.endDay === 4, `Nova 2027 Cycle 1 = 01-04 (got ${c1.startDay}-${c1.endDay})`);
  check(c7.startDay === 25 && c7.endDay === 28, `Nova 2027 Cycle 7 = 25-28 (got ${c7.startDay}-${c7.endDay})`);
  check(c8.startDay === 29 && c8.endDay === 31, `Nova 2027 Cycle 8 = 29-31 (got ${c8.startDay}-${c8.endDay})`);
  check(d30.cycle === 8, `Nova 2027 Day 30 -> Cycle 8 (got ${d30.cycle})`);
}
check(novaHtml.includes('វគ្គ ៤ ថ្ងៃ'), 'Nova index.html displays វគ្គ ៤ ថ្ងៃ');

if (fs.existsSync(path.join(SD_DIR, 'shared/bostarCore.js'))) {
  console.log('\n=== 3. SD Dashboard (Production) Smart Year-Aware Cycle Guard ===');
  const sdCore = loadBostarCore(path.join(SD_DIR, 'shared/bostarCore.js'));
  const sdHtml = fs.readFileSync(path.join(SD_DIR, 'index.html'), 'utf8');
  if (sdCore) {
    const sc1 = sdCore.get4DayCycleBoundsMethod1(2026, 12, 1);
    const sc6 = sdCore.get4DayCycleBoundsMethod1(2026, 12, 6);
    const sd30 = sdCore.getCurrentCycleDefaults(new Date(2026, 11, 30));
    const sc1_27 = sdCore.get4DayCycleBoundsMethod1(2027, 1, 1);
    const sc8_27 = sdCore.get4DayCycleBoundsMethod1(2027, 1, 8);
    const sd30_27 = sdCore.getCurrentCycleDefaults(new Date(2027, 0, 30));
    check(sc1.startDay === 1 && sc1.endDay === 5, `SD 2026 Cycle 1 = 01-05 (got ${sc1.startDay}-${sc1.endDay})`);
    check(sc6.startDay === 26 && sc6.endDay === 31, `SD 2026 Cycle 6 = 26-31 (got ${sc6.startDay}-${sc6.endDay})`);
    check(sd30.cycle === 6, `SD 2026 Day 30 -> Cycle 6 (got ${sd30.cycle})`);
    check(sc1_27.startDay === 1 && sc1_27.endDay === 4, `SD 2027 Cycle 1 = 01-04 (got ${sc1_27.startDay}-${sc1_27.endDay})`);
    check(sc8_27.startDay === 29 && sc8_27.endDay === 31, `SD 2027 Cycle 8 = 29-31 (got ${sc8_27.startDay}-${sc8_27.endDay})`);
    check(sd30_27.cycle === 8, `SD 2027 Day 30 -> Cycle 8 (got ${sd30_27.cycle})`);
  }
  check(sdHtml.includes('វគ្គ ៤ ថ្ងៃ'), 'SD Dashboard index.html supports 2027 4-day cycles');
}

if (failures > 0) {
  console.error(`\nVERIFICATION FAILED (${failures} issue(s)).`);
  process.exit(1);
}
console.log('\nALL VERIFICATION CHECKS PASSED (0 failures).');
