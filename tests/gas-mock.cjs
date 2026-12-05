// Google Apps Script mock: runs the REAL shared Code.gs (Artistry Suite Data) in Node so the app can be tested
// without touching Victor's sheet. Path to Code.gs: env CODE_GS or the shared data folder on the box.
const fs = require('fs'), vm = require('vm');
function makeEnv(initialRows, opts = {}) {
  const grid = initialRows.map(r => r.slice()); // row 0 = header
  const formats = {}, cache = new Map(), props = new Map();
  const range = (r, c, nr = 1, nc = 1) => ({
    getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (grid[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
    setValues(vals) { vals.forEach((row, i) => row.forEach((v, j) => { while (grid.length < r + i) grid.push([]); grid[r - 1 + i][c - 1 + j] = v; })); return this; },
    setValue(v) { return this.setValues([[v]]); },
    setNumberFormat(f) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) formats[(r + i) + ':' + (c + j)] = f; return this; },
  });
  const sheet = { getLastRow() { let n = grid.length; while (n > 0 && !(grid[n - 1] || []).some(v => v !== '' && v !== undefined)) n--; return n; }, getRange: range };
  const fmtDate = (d, tz, f) => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {}); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day); };
  const ss = { getSheetByName: n => n === 'Clients' ? sheet : null };
  const ctx = {
    console, JSON, Date, Math, Number, String, Object, isFinite, parseInt,
    SpreadsheetApp: { openById: () => ss, getActiveSpreadsheet: () => ss },
    CacheService: { getScriptCache: () => ({ get: k => cache.has(k) ? cache.get(k) : null, put: (k, v) => cache.set(k, v) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, v) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: fmtDate },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
  };
  vm.createContext(ctx);
  const code = fs.readFileSync(opts.codePath || process.env.CODE_GS || '/workspace/artistry-suite-data/apps-script/Code.gs', 'utf8');
  vm.runInContext(code, ctx);
  if (opts.key) props.set('ARTISTRY_KEY', opts.key);
  const call = (params) => JSON.parse(ctx.doGet({ parameter: params }).s);
  return { grid, formats, call };
}
module.exports = { makeEnv };
