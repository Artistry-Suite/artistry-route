// Google Apps Script mock: runs the REAL shared Code.gs (Artistry Suite Data) in Node so the app can be tested
// without touching Victor's sheet. Path to Code.gs: env CODE_GS or the shared data folder on the box.
const fs = require('fs'), vm = require('vm');
function makeEnv(initialRows, opts = {}) {
  const grid = initialRows.map(r => r.slice()); // row 0 = header
  const formats = {}, cache = new Map(), props = new Map();
  const rangeFor = (grid) => (r, c, nr = 1, nc = 1) => ({
    getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (grid[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
    setValues(vals) { vals.forEach((row, i) => row.forEach((v, j) => { while (grid.length < r + i) grid.push([]); grid[r - 1 + i][c - 1 + j] = v; })); return this; },
    setValue(v) { return this.setValues([[v]]); },
    setNumberFormat(f) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) formats[(r + i) + ':' + (c + j)] = f; return this; },
    clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { if (grid[r - 1 + i]) grid[r - 1 + i][c - 1 + j] = ''; } return this; },
    setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; },
  });
  const mkSheet = (grid) => ({ grid, setFrozenRows() { return this; }, getLastRow() { let n = grid.length; while (n > 0 && !(grid[n - 1] || []).some(v => v !== '' && v !== undefined)) n--; return n; }, getRange: rangeFor(grid) });
  const sheet = mkSheet(grid);
  const tabs = { Clients: sheet };
  const fmtDate = (d, tz, f) => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {}); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day); };
  const ss = { getSheetByName: n => tabs[n] || null, insertSheet: n => { const t = mkSheet([]); tabs[n] = t; return t; } };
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
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).s);
  return { grid, formats, call, post, tabs, tab: n => (tabs[n] ? tabs[n].grid : null) };
}
module.exports = { makeEnv };
