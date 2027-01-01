// Artistry Route end-to-end tests (v1.1: + Photon autocomplete mock, FL default, right-side handle, Mike's geocode ladder)
// Artistry Route end-to-end tests (Playwright, phone viewport) against a MOCKED Apps Script endpoint.
// Run: NODE_PATH=<dir with playwright> node tests/e2e.cjs   (SHOTS=<dir> to save screenshots)
// Never calls the real script: the app is pointed at https://mock-gas.invalid/... which is intercepted here,
// and any request to script.google.com fails the run.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
const { makeEnv } = require('./gas-mock.cjs');

const ROOT = path.join(__dirname, '..');
const PORT = 8820, BASE = `http://127.0.0.1:${PORT}/`;
const MOCK_URL = 'https://mock-gas.invalid/macros/s/MOCK-DEPLOYMENT/exec';
const KEY = 'test-key-7f3a9c';
const SHOTS = process.env.SHOTS || '';
const HEADER = ['Client ID', 'Client Name', 'Street', 'City', 'State', 'Zip', 'Phone', 'Email', 'Added By', 'Date Added', 'Last Updated', 'AR Measured On', 'Estimate Date', 'Estimate Total', 'Job Type', 'Notes', 'Last Updated By'];
const CITIES = [['Palm Beach Gardens', '33410'], ['Jupiter', '33458'], ['North Palm Beach', '33408'], ['Tequesta', '33469'], ['Juno Beach', '33408'], ['West Palm Beach', '33401'], ['Wellington', '33414'], ['Lake Worth', '33460']];
const FIRST = ['Maria', 'James', 'Linda', 'Robert', 'Carmen', 'David', 'Susan', 'Luis', 'Karen', 'Thomas', 'Ana', 'Mark', 'Nancy', 'Jorge', 'Betty', 'Paul', 'Rosa', 'Kevin', 'Diane', 'Carlos'];
const LAST = ['Alvarez', 'Bennett', 'Castillo', 'Dawson', 'Estrada', 'Foster', 'Garza', 'Hughes', 'Ibarra', 'Jensen', 'Keller', 'Lozano', 'Mendez', 'Nolan', 'Ortega', 'Parker', 'Quinn', 'Reyes', 'Shaw', 'Torres'];
const STREETS = ['Oak St', 'Palm Way', 'Lighthouse Dr', 'Riverside Dr', 'Military Trl', 'Donald Ross Rd', 'Indiantown Rd', 'Prosperity Farms Rd', 'US Hwy 1', 'Seminole Blvd'];
function seedRows(n) {
  const rows = [HEADER];
  for (let i = 1; i <= n; i++) {
    const [city, zip] = CITIES[i % CITIES.length];
    rows.push([`C-${String(i).padStart(4, '0')}`, `${FIRST[i % 20]} ${LAST[(i * 7) % 20]}`, `${100 + i * 37} ${STREETS[i % 10]}`, city, 'FL', zip,
      i % 3 === 0 ? '' : `(561) 555-${String(1000 + i).slice(-4)}`, i % 4 === 0 ? '' : `client${i}@example.com`,
      'Intake', '2026-11-01', '2026-11-01', '', '', '', '', '', 'Intake']);
  }
  return rows;
}

let pass = 0, fail = 0; const results = [];
function check(name, ok, detail) { (ok ? pass++ : fail++); results.push({ name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  — ' + detail : '')); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  await sleep(800);
  const browser = await chromium.launch();
  const env = makeEnv(seedRows(40), { key: KEY });
  const sheetLog = []; let offline = false; let cloudOldScript = false; const forbidden = [];
  const geoTimes = []; const geoAsked = []; const tileMemo = new Map(); const photonLog = []; let photonFail = false, nomDown = false;

  const feat = (lon, lat, p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: Object.assign({ countrycode: 'US', state: 'Florida' }, p) });
  function photonFor(q, bbox) {
    q = q.toLowerCase(); const f = [];
    if (/hood/.test(q)) f.push(
      feat(-80.1022, 26.8642, { type: 'house', housenumber: '4410', street: 'Hood Road', city: 'Palm Beach Gardens', postcode: '33410' }),
      feat(-80.1285, 26.8653, { type: 'street', name: 'Hood Road', city: 'Palm Beach Gardens', postcode: '33418' }),
      feat(175.57, -40.35, { type: 'house', housenumber: '4410', street: 'Hood Road', city: 'Palmerston North', postcode: '4412', countrycode: 'NZ', state: 'Manawatu' }),
      ...(bbox ? [] : [feat(-122.9, 45.5, { type: 'street', name: 'Hood Road', city: 'Portland', postcode: '97201', state: 'Oregon' })]));
    if (/photon fallback/.test(q)) f.push(feat(-80.12, 26.93, { type: 'house', housenumber: '500', street: 'Photon Fallback Way', city: 'Jupiter', postcode: '33458' }));
    if (/green/.test(q)) for (let i = 0; i < 7; i++) f.push(feat(-80.1 - i / 100, 26.8, { type: 'house', housenumber: '12' + i, street: 'Green Ave ' + i, city: 'Jupiter', postcode: '33458' }));
    return { type: 'FeatureCollection', features: f };
  }
  function geoFor(q) {
    if (/nowhere|photon fallback/i.test(q)) return [];
    // Real Nominatim behaviour for Mike's address: OSM calls the area "Florida Gardens", so a query that also names "Lake Worth" finds nothing
    if (/west palm ave/i.test(q)) return /lake worth/i.test(q) ? [] : [{ lat: '26.60695', lon: '-80.16746', display_name: (/^\s*67\b/.test(q) ? '67, ' : '') + 'West Palm Avenue, Florida Gardens, Palm Beach County, Florida, 33467, United States' }];
    const CENTRES = { 'palm beach gardens': [26.8234, -80.1387], 'jupiter inlet colony': [26.9473, -80.0756], 'jupiter': [26.9342, -80.0942], 'north palm beach': [26.8176, -80.0820],
      'tequesta': [26.9709, -80.1281], 'juno beach': [26.8798, -80.0534], 'west palm beach': [26.7153, -80.0534], 'wellington': [26.6618, -80.2684], 'lake worth': [26.6168, -80.0684] };
    let h = 0; for (const c of q) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const key = Object.keys(CENTRES).find(k => q.includes(k)) || 'palm beach gardens', [la, lo] = CENTRES[key];
    return [{ lat: String(la + ((h % 1000) - 500) / 40000), lon: String(lo + (((h >> 10) % 1000) - 500) / 40000), display_name: q }];
  }
  async function newPage(opts = {}) {
    const ctx = await browser.newContext({
      viewport: opts.viewport || { width: 412, height: 915 }, deviceScaleFactor: opts.deviceScaleFactor || 2, isMobile: true, hasTouch: true, acceptDownloads: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      serviceWorkers: opts.sw ? 'allow' : 'block'
    });
    await ctx.addInitScript(() => { window.__rtNoOpen = true; window.__nomT = []; const f = window.fetch; window.fetch = function (u) { try { if (String(u).indexOf('nominatim.openstreetmap.org') >= 0) window.__nomT.push(Date.now()); } catch (e) {} return f.apply(this, arguments); }; });
    if (opts.init) await ctx.addInitScript(opts.init.fn, opts.init.arg);
    await ctx.route('https://script.google.com/**', r => { forbidden.push(r.request().url()); r.abort(); });
    await ctx.route('https://mock-gas.invalid/**', async route => {
      const u = new URL(route.request().url()); const p = Object.fromEntries(u.searchParams.entries());
      const req = route.request();
      if (req.method() === 'POST') {
        let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
        if (offline) { sheetLog.push({ method: 'POST', action: body.action, dropped: true }); return route.abort('internetdisconnected'); }
        const reply = cloudOldScript ? { ok: false, error: 'unknown action' } : env.post(body);
        sheetLog.push({ method: 'POST', action: body.action, contentType: req.headers()['content-type'] || '', body, reply });
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(reply) });
      }
      if (offline) { sheetLog.push({ ...p, dropped: true }); return route.abort('internetdisconnected'); }
      const reply = (cloudOldScript && p.action === 'loadRouteVisits') ? { ok: false, error: 'unknown action' } : env.call(p);
      sheetLog.push({ ...p, client: p.client ? JSON.parse(p.client) : undefined, reply });
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(reply) });
    });
    await ctx.route('https://photon.komoot.io/**', route => {
      const u = new URL(route.request().url()); photonLog.push({ q: u.searchParams.get('q'), params: Object.fromEntries(u.searchParams.entries()), t: Date.now() });
      if (photonFail) return route.abort('internetdisconnected');
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(photonFor(u.searchParams.get('q'), u.searchParams.has('bbox'))) });
    });
    await ctx.route('https://nominatim.openstreetmap.org/**', route => {
      if (nomDown) return route.abort('internetdisconnected');
      const q = new URL(route.request().url()).searchParams.get('q'); geoTimes.push(Date.now()); geoAsked.push(q);
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(geoFor(q)) });
    });
    await ctx.route('https://tile.openstreetmap.org/**', async route => {
      const url = route.request().url();
      if (!tileMemo.has(url)) { try { const r = await route.fetch(); tileMemo.set(url, { body: await r.body(), status: r.status() }); } catch (e) { return route.abort(); } }
      const m = tileMemo.get(url); route.fulfill({ status: m.status, contentType: 'image/png', body: m.body });
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => check('no page errors', false, e.message));
    page.on('dialog', d => d.accept());
    await page.goto(opts.base || BASE);
    return { ctx, page };
  }
  const shot = async (page, name, full) => { if (SHOTS) { await page.evaluate(() => document.getElementById('toast').classList.remove('show')); await sleep(300); await page.screenshot({ path: path.join(SHOTS, name), fullPage: !!full }); } };
  const upserts = () => sheetLog.filter(x => x.action === 'upsert' && !x.dropped);
  const lastUpsert = () => upserts().slice(-1)[0];
  const rowById = id => env.grid.find(r => r[0] === id);
  const go = async (page, btn) => { await page.click('#' + btn); await sleep(700); };
  const home = async page => { await page.click('#home-btn'); await sleep(600); };
  async function fill(page, c) {
    for (const [k, sel] of [['name', '#client'], ['street', '#street'], ['city', '#city'], ['state', '#state'], ['zip', '#zip'], ['phone', '#phone'], ['email', '#email'], ['note', '#note']]) {
      if (c[k] !== undefined) await page.fill(sel, c[k]);
    }
  }
  async function pick(page, search) {
    await page.click('#pick-btn'); await page.waitForSelector('#pick-list .pick-item'); await sleep(300);
    if (search) { await page.fill('#pick-search', search); await sleep(150); }
    await page.click('#pick-list .pick-item >> nth=0'); await sleep(150);
  }
  const syncText = page => page.textContent('#sheet-sync');
  async function waitSync(page, re, ms = 4000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await syncText(page); if (re.test(s)) return s; await sleep(100); } return await syncText(page); }
  const ls = (page, k) => page.evaluate(k => localStorage.getItem(k), k);

  /* ===== 1. Nothing configured: the app works as before ===== */
  {
    const { ctx, page } = await newPage();
    await shot(page, '01-main-screen.png');
    check('start screen logo is Routes and the version is v1.10', /Routes/i.test(await page.getAttribute('#start-logo', 'alt') || '') && (await page.textContent('#start-version')).trim() === 'v1.10');
    const title = await page.title();
    check('document title is Routes', title === 'Routes');

    check('Hub button is visible on the start/home screen', await page.isVisible('#hub-btn'));
    check('Hub button aria-label is Hub in English', (await page.getAttribute('#hub-btn', 'aria-label')) === 'Hub');
    const boxes = await page.evaluate(() => {
      const hub = document.getElementById('hub-btn').getBoundingClientRect();
      const logo = document.getElementById('start-logo').getBoundingClientRect();
      const overlap = !(hub.right <= logo.left || hub.left >= logo.right || hub.bottom <= logo.top || hub.top >= logo.bottom);
      return { hub: { x: hub.x, y: hub.y, w: hub.width, h: hub.height }, logoLeft: logo.left, overlap };
    });
    check('Hub button is 44px and does not overlap the wordmark', Math.abs(boxes.hub.w - 44) < 1 && Math.abs(boxes.hub.h - 44) < 1 && !boxes.overlap && boxes.hub.x <= 8.5, JSON.stringify(boxes));
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('route-settings') || '{}'); s.lang = 'es'; localStorage.setItem('route-settings', JSON.stringify(s)); });
    await page.reload(); await sleep(400);
    check('Hub button aria-label is Central in Spanish', (await page.getAttribute('#hub-btn', 'aria-label')) === 'Central');
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('route-settings') || '{}'); s.lang = 'en'; localStorage.setItem('route-settings', JSON.stringify(s)); });
    await page.reload(); await sleep(400);
    check('Hub stays on start after language reload (still visible)', await page.isVisible('#hub-btn'));
    const n0 = sheetLog.length;
    await go(page, 'go-planner');
    check('Hub button is hidden after leaving the start screen', await page.evaluate(() => { const s = document.getElementById('start'); return s.classList.contains('fade-out') && s.getAttribute('aria-hidden') === 'true'; }));
    check('in-app Home button is still on the app header', await page.isVisible('#home-btn') && (await page.getAttribute('#home-btn', 'aria-label')) === 'Home');
    const homeNav = await page.evaluate(async () => {
      const urls = [];
      Location.prototype.assign = function (url) { urls.push(String(url)); };
      document.getElementById('home-btn').click();
      await new Promise(r => setTimeout(r, 200));
      const start = document.getElementById('start');
      return { urls, hubVisible: await (async () => { const r = document.getElementById('hub-btn').getBoundingClientRect(); return r.width > 0 && start.style.visibility !== 'hidden' && !start.classList.contains('fade-out'); })() };
    });
    check('in-app Home returns to start and does not open the launcher', homeNav.urls.length === 0 && homeNav.hubVisible, JSON.stringify(homeNav));
    await go(page, 'go-planner');
    await page.click('#pick-btn'); await sleep(200);
    const msg = await page.textContent('#pick-status');
    check('not configured: picker explains setup and links to Settings', /isn't connected/.test(msg) && await page.isVisible('#pick-settings'), msg.slice(0, 60));
    await page.click('#pick-close');
    await fill(page, { name: 'Hand Typed', street: '12 Test Ln', city: 'Jupiter', zip: '33458' });
    await page.click('#add-btn'); await sleep(300);
    const visits = JSON.parse(await ls(page, 'route-visits'));
    check('not configured: typed client is added to Pending, no sheet calls', visits.length === 1 && visits[0].status === 'pending' && sheetLog.length === n0 && (await syncText(page)) === '');
    await home(page);
    await page.route('https://artistry-suite.github.io/**', route => route.fulfill({
      status: 200, contentType: 'text/html', body: '<!doctype html><title>Artistry Suite</title>'
    }));
    await Promise.all([
      page.waitForURL('https://artistry-suite.github.io/**', { timeout: 4000 }),
      page.click('#hub-btn')
    ]);
    check('Hub click calls location.assign with the launcher URL', page.url() === 'https://artistry-suite.github.io/' || page.url() === 'https://artistry-suite.github.io', page.url());
    await ctx.close();
  }

  /* ===== 2. Migration of an older local setting + shared key read/write ===== */
  {
    const { ctx, page } = await newPage({ init: { fn: ([u, k]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('ae-settings', JSON.stringify({ lang: 'en', sheetUrl: u, sheetKey: k })); } }, arg: [MOCK_URL, KEY] } });
    await page.reload(); await sleep(300);
    const shared = JSON.parse(await ls(page, 'artistry-suite-connection') || 'null');
    check('older local setting (Estimates ae-settings) is migrated into artistry-suite-connection', shared && shared.url === MOCK_URL && shared.key === KEY);
    const rs = await ls(page, 'route-settings');
    check('Route keeps the key only in the shared key (not in route-settings)', !rs || rs.indexOf(KEY) < 0);
    await go(page, 'go-settings');
    check('Settings reads the shared key (URL shown, key masked)', (await page.inputValue('#sheet-url')) === MOCK_URL && (await page.getAttribute('#sheet-key', 'type')) === 'password' && (await page.inputValue('#sheet-key')) === KEY);
    await page.fill('#sheet-url', MOCK_URL + '?v=2'); await sleep(100);
    const s2 = JSON.parse(await ls(page, 'artistry-suite-connection'));
    check('editing Settings writes the shared artistry-suite-connection key', s2.url === MOCK_URL + '?v=2' && s2.key === KEY);
    await page.fill('#sheet-url', MOCK_URL);
    /* wrong key */
    await page.fill('#sheet-key', 'wrong-key'); await page.click('#sheet-test'); await sleep(500);
    const bad = await page.textContent('#sheet-status');
    check('wrong key shows a clear message on Test connection', /rejected the key/.test(bad), bad);
    await page.fill('#sheet-key', KEY); await page.click('#sheet-test'); await sleep(700);
    const ok = await page.textContent('#sheet-status');
    const pinged = sheetLog.some(x => x.action === 'ping' && x.reply && x.reply.ok);
    check('Test connection uses action=ping and succeeds with the right key', /Connected/.test(ok) && pinged, ok);
    await shot(page, '08-settings.png', true);
    await ctx.close();
  }

  const connInit = { fn: ([u, k]) => { if (!localStorage.getItem('artistry-suite-connection')) localStorage.setItem('artistry-suite-connection', JSON.stringify({ url: u, key: k })); }, arg: [MOCK_URL, KEY] };

  /* ===== 3. Picker, upserts, duplicate guard, offline queue ===== */
  const { ctx, page } = await newPage({ init: connInit });
  await go(page, 'go-planner');
  await page.click('#pick-btn'); await page.waitForSelector('#pick-list .pick-item'); await sleep(400);
  const names = await page.$$eval('#pick-list .pick-item .pn', els => els.map(e => e.textContent));
  const sheetNames = env.grid.slice(1).map(r => r[1]);
  check('picker lists newest first with many rows (40)', names.length === 40 && names[0] === sheetNames[39] && names[39] === sheetNames[0], `${names[0]} … ${names[39]}`);
  await page.fill('#pick-search', 'oak st'); await sleep(150);
  const oak = await page.$$eval('#pick-list .pick-item .pn', els => els.map(e => e.textContent));
  const oakSheet = env.grid.slice(1).filter(r => /oak st/i.test(r[2])).map(r => r[1]).reverse();
  check('search results are newest first too', JSON.stringify(oak) === JSON.stringify(oakSheet), oak.join(', '));
  await page.fill('#pick-search', ''); await sleep(100);
  await shot(page, '02a-pick-client-list.png');
  await page.click('#pick-close');

  // pick a client that has no phone (every 3rd row) — C-0039
  const r39 = rowById('C-0039');
  await pick(page, r39[1]);
  const vals = await page.evaluate(() => ['client', 'street', 'city', 'state', 'zip', 'phone', 'email'].map(id => document.getElementById(id).value));
  check('picking a client prefills every field', JSON.stringify(vals) === JSON.stringify([r39[1], r39[2], r39[3], r39[4], r39[5], r39[6], r39[7]]), vals.join(' | '));
  await page.fill('#phone', '(561) 555-0139'); await page.fill('#note', 'Gate code 4412');
  let before = upserts().length;
  await page.click('#add-btn'); await waitSync(page, /Saved to sheet/);
  let u = lastUpsert();
  check('adding a missing phone sends only the phone', upserts().length === before + 1 && JSON.stringify(Object.keys(u.client).sort()) === JSON.stringify(['id', 'phone', 'updatedBy']) && u.client.id === 'C-0039' && rowById('C-0039')[6] === '(561) 555-0139', JSON.stringify(u.client));
  check('status shows "Saved to sheet"', /Saved to sheet/.test(await syncText(page)));

  // fix the city — C-0038
  await pick(page, rowById('C-0038')[1]);
  await page.fill('#city', 'Jupiter Inlet Colony'); await page.fill('#note', 'Wants a pool deck quote');
  before = upserts().length;
  await page.click('#add-btn'); await waitSync(page, /Saved to sheet/);
  u = lastUpsert();
  check('fixing the city sends only the city', upserts().length === before + 1 && JSON.stringify(Object.keys(u.client).sort()) === JSON.stringify(['city', 'id', 'updatedBy']) && rowById('C-0038')[3] === 'Jupiter Inlet Colony', JSON.stringify(u.client));

  // clearing a field doesn't wipe the sheet value — C-0037 has an email
  const email37 = rowById('C-0037')[7];
  await pick(page, rowById('C-0037')[1]);
  await page.fill('#email', ''); await page.fill('#phone', '');
  before = upserts().length;
  await page.click('#add-btn'); await waitSync(page, /Saved to sheet/);
  const sent = upserts().slice(before);
  check('clearing fields does not wipe the sheet values', rowById('C-0037')[7] === email37 && rowById('C-0037')[6] !== '' && sent.every(x => !('email' in x.client) && !('phone' in x.client)), `upserts sent: ${sent.length} (nothing changed, so no write)`);

  // new client created
  const rowsBefore = env.grid.length;
  await fill(page, { name: 'Gloria Navarro', street: '4410 Hood Rd', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '561-555-0177', email: 'gloria@example.com', note: 'Driveway repair, call first' });
  before = upserts().length;
  await page.click('#add-btn'); await waitSync(page, /Saved to sheet/);
  u = lastUpsert();
  const newRow = env.grid[env.grid.length - 1];
  const visits3 = JSON.parse(await ls(page, 'route-visits'));
  const gv = visits3.find(v => v.name === 'Gloria Navarro');
  check('a new client gets created (addedBy + updatedBy = Route, all fields)', env.grid.length === rowsBefore + 1 && !u.client.id && u.client.addedBy === 'Route' && u.client.updatedBy === 'Route' && u.client.email === 'gloria@example.com' && newRow[1] === 'Gloria Navarro' && newRow[8] === 'Route' && newRow[16] === 'Route', `${newRow[0]} ${JSON.stringify(u.client)}`);
  check('the new Client ID is stored with the visit', gv && gv.clientId === newRow[0], gv && gv.clientId);

  // duplicate guard: same name + street typed by hand (different case / spaces) with a new phone
  const r36 = rowById('C-0036');
  const rowsBefore2 = env.grid.length;
  await fill(page, { name: '  ' + r36[1].toUpperCase() + ' ', street: r36[2].replace(' ', '   ').toLowerCase(), city: '', state: '', zip: '', phone: '(561) 555-0136', email: '', note: '' });
  before = upserts().length;
  await page.click('#add-btn'); await waitSync(page, /Saved to sheet/);
  u = lastUpsert();
  check('duplicate guard: name + street match updates that row instead of adding one', env.grid.length === rowsBefore2 && u.client.id === 'C-0036' && !u.client.addedBy && rowById('C-0036')[6] === '(561) 555-0136', JSON.stringify(u.client));
  check('duplicate guard: case/spacing differences are not written over the sheet (only the phone is sent)', JSON.stringify(Object.keys(u.client).sort()) === JSON.stringify(['id', 'phone', 'updatedBy']) && rowById('C-0036')[1] === r36[1] && rowById('C-0036')[2] === r36[2], `${rowById('C-0036')[1]} / ${rowById('C-0036')[2]}`);
  const rv36 = JSON.parse(await ls(page, 'route-visits')).find(v => v.clientId === 'C-0036');
  check('duplicate guard: the visit adopts the sheet spelling and links to the Client ID', rv36 && rv36.name === r36[1] && rv36.street === r36[2], rv36 && rv36.name);

  // offline save queues, then flushes
  offline = true;
  await fill(page, { name: 'Offline Olivia', street: '77 Signal Ave', city: 'Tequesta', state: 'FL', zip: '33469', phone: '5615550190', email: '', note: 'No signal out here' });
  await page.click('#add-btn'); await waitSync(page, /Will sync/);
  const q1 = JSON.parse(await ls(page, 'route-sheet-queue'));
  check('offline save is kept on the phone and queued ("Will sync when online")', /Will sync when online/.test(await syncText(page)) && q1.length === 1 && q1[0].client.name === 'Offline Olivia' && !env.grid.some(r => r[1] === 'Offline Olivia'));
  offline = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await waitSync(page, /Saved to sheet/, 6000); await sleep(300);
  const q2 = JSON.parse(await ls(page, 'route-sheet-queue'));
  const oRow = env.grid.find(r => r[1] === 'Offline Olivia');
  check('queue flushes when back online (row created, queue empty)', q2.length === 0 && oRow && oRow[8] === 'Route' && oRow[16] === 'Route', oRow && oRow[0]);
  // queued write also flushes on next app open
  offline = true;
  await fill(page, { name: 'Reopen Ramon', street: '9 Harbor Pt', city: 'Jupiter', state: 'FL', zip: '33477', note: '' });
  await page.click('#add-btn'); await waitSync(page, /Will sync/);
  offline = false;
  await page.reload(); await sleep(2600);
  check('queued write flushes when the app is opened again', JSON.parse(await ls(page, 'route-sheet-queue')).length === 0 && env.grid.some(r => r[1] === 'Reopen Ramon'));
  // and after a successful Test connection
  offline = true;
  await go(page, 'go-planner');
  await fill(page, { name: 'Test Conn Tina', street: '31 Ocean Dr', city: 'Juno Beach', state: 'FL', zip: '33408' });
  await page.click('#add-btn'); await waitSync(page, /Will sync/);
  offline = false;
  await home(page); await go(page, 'go-settings'); await page.click('#sheet-test'); await sleep(1200);
  check('queued write flushes after a successful Test connection', JSON.parse(await ls(page, 'route-sheet-queue')).length === 0 && env.grid.some(r => r[1] === 'Test Conn Tina'));

  check('every upsert includes updatedBy = "Route"', upserts().length >= 6 && upserts().every(x => x.client.updatedBy === 'Route'), `${upserts().length} upserts`);
  check('no request ever went to script.google.com', forbidden.length === 0);

  // cached list works offline + note shown
  offline = true;
  await home(page); await go(page, 'go-planner');
  await page.click('#pick-btn'); await sleep(600);
  const cachedMsg = await page.textContent('#pick-status'); const cachedN = await page.$$eval('#pick-list .pick-item', e => e.length);
  check('offline: picker uses the saved client list and says so', /saved list/.test(cachedMsg) && cachedN >= 40, cachedMsg);
  await page.click('#pick-close'); offline = false;

  /* ===== 4. Visit lists, drag, menus, map, route, call, archive ===== */
  // fill Pending up to 6 total visits from the client list with notes + one bad address
  await fill(page, { name: 'Nowhere Ned', street: '1 Nowhere Rd', city: 'Atlantis', state: 'FL', zip: '33462', phone: '561-555-0101', note: 'Address may be wrong' });
  await page.click('#add-btn'); await sleep(600);
  let pend = await page.$$eval('#pending-list .vrow', e => e.length);
  check('Pending Visits shows one row per visit (name · address)', pend >= 8, `${pend} rows`);
  const line0 = await page.textContent('#pending-list .vrow >> nth=1');
  check('row shows client name and full address on one line', /·/.test(line0) && /FL \d{5}/.test(line0), line0.trim());
  // screenshot: route planner with client fields (picked client)
  await pick(page, rowById('C-0035')[1]); await page.fill('#note', 'Back patio, bring samples');
  await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
  await shot(page, '02-route-planner-client-fields.png');
  await page.click('#add-btn'); await sleep(500);
  // three-dot menu
  await page.locator('#pending-section').scrollIntoViewIfNeeded();
  await page.click('#pending-list .vrow >> nth=2 >> [data-menu]'); await sleep(200);
  const menuItems = await page.$$eval('#menu button', e => e.map(x => x.textContent));
  check('three-dot menu has Open / Edit and Delete', menuItems.includes('Open / Edit') && menuItems.includes('Delete'), menuItems.join(', '));
  await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(100);
  await page.click('#pending-list .vrow >> nth=2 >> [data-menu]'); await sleep(100);
  if (!(await page.isVisible('#menu'))) { await page.click('#pending-list .vrow >> nth=2 >> [data-menu]'); await sleep(150); }
  await shot(page, '03-pending-visits-menu.png');
  // Open/Edit
  await page.click('#menu button:has-text("Open / Edit")'); await sleep(500);
  check('Open / Edit loads the visit into the form', (await page.inputValue('#client')).length > 0 && (await page.textContent('#add-btn')).includes('Save Changes'));
  await page.click('#cancel-edit');

  // Touch drag (CDP touch events, like a finger on Android Chrome) from the handle into Active
  const cdp = await ctx.newCDPSession(page);
  async function touchDrag(fromSel, toSel, toOffsetY = 0) {
    const a = await page.locator(fromSel).boundingBox(); const b = await page.locator(toSel).boundingBox();
    const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, x1 = b.x + 60, y1 = b.y + b.height / 2 + toOffsetY;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= 16; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 16, y: y0 + (y1 - y0) * i / 16 }] }); await sleep(30); }
    await sleep(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500);
  }
  await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(200);
  const firstName = (await page.textContent('#pending-list .vrow >> nth=0 >> b')).trim();
  await touchDrag('#pending-list .vrow >> nth=0 >> .handle', '#active-list');
  let act = await page.$$eval('#active-list .vrow b', e => e.map(x => x.textContent));
  check('touch drag by the ⠿ handle moves a visit from Pending to Active', act.length === 1 && act[0] === firstName, act.join(', '));
  // a few more via touch
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(150);
    await touchDrag('#pending-list .vrow >> nth=0 >> .handle', '#active-list .vrow >> nth=-1', 20);
  }
  act = await page.$$eval('#active-list .vrow', e => e.length);
  check('several visits dragged into Active', act === 4, `${act} active`);
  // touch on the row body (not the handle) must not drag
  const pBefore = await page.$$eval('#pending-list .vrow', e => e.length);
  await touchDrag('#pending-list .vrow >> nth=0 >> .txt', '#active-list');
  check('dragging the row body (not the handle) does not move it', (await page.$$eval('#pending-list .vrow', e => e.length)) === pBefore);
  // move Nowhere Ned into Active via the menu (bad address -> no pin + note)
  const nedIdx = await page.$$eval('#pending-list .vrow b', e => e.findIndex(x => x.textContent === 'Nowhere Ned'));
  if (nedIdx >= 0) { await page.click(`#pending-list .vrow >> nth=${nedIdx} >> [data-menu]`); await page.click('#menu button:has-text("Move to Active")'); await sleep(300); }
  // wait for geocoding (1 req/sec) and tiles
  await page.locator('#map-section').scrollIntoViewIfNeeded();
  for (let i = 0; i < 40; i++) { const s = await page.textContent('#map-status'); if (!/Finding/.test(s)) break; await sleep(500); }
  await sleep(2500);
  const pins = await page.$$eval('#map .pin', e => e.length);
  act = await page.$$eval('#active-list .vrow', e => e.length);
  const mapStatus = await page.textContent('#map-status');
  check('map shows one pin per Active address', pins === act - 1, `${pins} pins for ${act} active (1 address not found) — "${mapStatus}"`);
  const nopin = await page.textContent('#active-list');
  check('an address that cannot be geocoded shows the row without a pin and a small note', /Not found on the map/.test(nopin));
  const nomT = await page.evaluate(() => window.__nomT); const gaps = nomT.slice(1).map((t, i) => t - nomT[i]);
  check('an unfound address is tried in several forms before giving up', geoAsked.filter(q => /nowhere/i.test(q)).length >= 3, geoAsked.filter(q => /nowhere/i.test(q)).join(' | '));
  check('Nominatim requests (measured in the browser) are spaced at least 1 second apart', gaps.length >= 3 && gaps.every(g => g >= 1050), `gaps ms: ${gaps.join(', ')}`);
  await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(400);
  await shot(page, '04-active-visits-map.png');
  await page.evaluate(() => document.getElementById('map').scrollIntoView({ block: 'center' })); await sleep(300);
  await shot(page, '04b-map-pins.png');
  await home(page); await go(page, 'go-settings'); await page.click('[data-setting="theme"][data-value="light"]'); await sleep(200);
  await home(page); await go(page, 'go-planner'); await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(1800);
  await shot(page, '09d-planner-light.png');
  await home(page); await go(page, 'go-settings'); await page.click('[data-setting="theme"][data-value="dark"]'); await sleep(200);
  await home(page); await go(page, 'go-planner'); await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(1800);
  await shot(page, '09-dark-mode-planner.png');
  // drag one out of Active -> map updates
  await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(200);
  await touchDrag('#active-list .vrow >> nth=0 >> .handle', '#pending-list .vrow >> nth=0', -10);
  await sleep(400);
  const pins2 = await page.$$eval('#map .pin', e => e.length);
  check('dragging a visit out of Active removes its pin', pins2 === pins - 1, `${pins} -> ${pins2}`);
  // geocode cache: reload, no new lookups for known addresses
  const askedBefore = geoAsked.length;
  await page.reload(); await sleep(300); await go(page, 'go-planner'); await sleep(1500);
  const newLookups = geoAsked.slice(askedBefore).filter(q => !/nowhere/i.test(q));
  check('geocoded addresses are cached (no repeat lookups after reload; only the earlier miss is retried)', newLookups.length === 0, `${newLookups.length} new lookups, ${geoAsked.length - askedBefore} incl. retry of the unfound address`);

  // call chooser
  const callBtn = page.locator('#active-list [data-call]').first();
  await callBtn.scrollIntoViewIfNeeded(); await callBtn.click(); await sleep(300);
  const telHref = await page.getAttribute('#call-phone', 'href'), voiceHref = await page.getAttribute('#call-voice', 'href');
  check('call button shows a chooser with Phone and Google Voice', await page.isVisible('#call-sheet'), `${telHref} | ${voiceHref}`);
  check('Phone uses tel:+1… and Google Voice uses an Android intent with web fallback',
    /^tel:\+1\d{10}$/.test(telHref) && /^intent:\+1\d{10}#Intent;scheme=tel;package=com\.google\.android\.apps\.googlevoice;S\.browser_fallback_url=https%3A%2F%2Fvoice\.google\.com%2Fcalls%3Fa%3Dnc%2C%252B1\d{10};end$/.test(voiceHref));
  await shot(page, '05-call-chooser.png');
  await page.click('#call-cancel'); await sleep(200);

  const smsBtn = page.locator('#active-list [data-sms]').first();
  check('text button appears next to the call button when the visit has a phone', await smsBtn.isVisible());
  await smsBtn.scrollIntoViewIfNeeded(); await smsBtn.click(); await sleep(300);
  const smsHref = await page.getAttribute('#sms-messages', 'href'), smsVoiceHref = await page.getAttribute('#sms-voice', 'href');
  check('text button shows a chooser with Messages and Google Voice', await page.isVisible('#sms-sheet') && /Messages/.test(await page.textContent('#sms-messages')), `${smsHref} | ${smsVoiceHref}`);
  check('Messages uses sms:+1… and Google Voice (Android) opens the Voice app via the /mobileapp/open intent (v1.8)',
    /^sms:\+1\d{10}$/.test(smsHref) && smsVoiceHref === 'intent://voice.google.com/mobileapp/open#Intent;scheme=https;action=android.intent.action.VIEW;package=com.google.android.apps.googlevoice;S.browser_fallback_url=https%3A%2F%2Fvoice.google.com%2Fmobileapp%2Fopen;end', `${smsHref} | ${smsVoiceHref}`);
  const phoneFlags = await page.evaluate(() => {
    const visits = JSON.parse(localStorage.getItem('route-visits') || '[]');
    return Array.from(document.querySelectorAll('#active-list .vrow')).map(row => {
      const v = visits.find(x => x.id === row.getAttribute('data-id'));
      const hasPhone = !!(v && String(v.phone || '').replace(/\D/g, ''));
      return { hasPhone, call: !!row.querySelector('[data-call]'), sms: !!row.querySelector('[data-sms]') };
    });
  });
  if (!phoneFlags.some(r => !r.hasPhone)) {
    await page.click('#sms-cancel').catch(() => {});
    await fill(page, { name: 'No Phone Nora', street: '9 Quiet Ln', city: 'Jupiter', zip: '33458', phone: '', note: '' });
    await page.click('#add-btn'); await sleep(300);
    await page.click('#pending-list .vrow:has-text("No Phone Nora") >> [data-menu]'); await page.click('#menu button:has-text("Move to Active")'); await sleep(300);
  }
  const flags2 = await page.evaluate(() => {
    const visits = JSON.parse(localStorage.getItem('route-visits') || '[]');
    return Array.from(document.querySelectorAll('#active-list .vrow')).map(row => {
      const v = visits.find(x => x.id === row.getAttribute('data-id'));
      const hasPhone = !!(v && String(v.phone || '').replace(/\D/g, ''));
      return { hasPhone, call: !!row.querySelector('[data-call]'), sms: !!row.querySelector('[data-sms]') };
    });
  });
  check('call and text buttons show only when the visit has a phone number', flags2.every(r => r.call === r.hasPhone && r.sms === r.hasPhone) && flags2.some(r => r.hasPhone) && flags2.some(r => !r.hasPhone), JSON.stringify(flags2));
  if (await page.isVisible('#sms-sheet')) await page.click('#sms-cancel');
  await sleep(200);

  // long-press on an Active row -> Archive (touch, no drag)
  await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(200);
  const archName = (await page.textContent('#active-list .vrow >> nth=0 >> b')).trim();
  const bb = await page.locator('#active-list .vrow >> nth=0 >> .txt').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bb.x + 40, y: bb.y + bb.height / 2 }] });
  await sleep(800);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250);
  const lpItems = await page.$$eval('#menu:not(.hidden) button', e => e.map(x => x.textContent));
  check('press and hold on an Active visit shows "Archive"', lpItems.length === 1 && lpItems[0] === 'Archive', lpItems.join(','));
  await shot(page, '06a-long-press-archive.png');
  await page.click('#menu button:has-text("Archive")'); await sleep(400);
  const actNames = await page.$$eval('#active-list .vrow b', e => e.map(x => x.textContent));
  const arch = JSON.parse(await ls(page, 'route-visits')).find(v => v.name === archName && v.status === 'archived');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  check('Archive removes the row and stamps the visited date', !actNames.includes(archName) && arch && arch.visited === today, arch && arch.visited);

  // Create Route: single link
  await page.locator('#route-btn').scrollIntoViewIfNeeded(); await page.click('#route-btn'); await sleep(300);
  const links1 = await page.$$eval('#route-links a.rl', e => e.map(a => a.href));
  const stops = await page.$$eval('#active-list .vrow', e => e.length);
  const L1 = new URL(links1[0]);
  check('Create Route builds one Google Maps link from the current location (no origin)', links1.length === 1 && L1.origin + L1.pathname === 'https://www.google.com/maps/dir/' && L1.searchParams.get('api') === '1' && !L1.searchParams.has('origin') && L1.searchParams.get('travelmode') === 'driving', links1[0]);
  const wp = (L1.searchParams.get('waypoints') || '').split('|').filter(Boolean);
  const activeAddrs = await page.$$eval('#active-list .vrow .addr', e => e.map(x => x.textContent.replace(/^·\s*/, '')));
  const withStreet = activeAddrs.filter(a => !/Nowhere/.test(a) || true);
  check('stops are in Active order, last one is the destination', JSON.stringify([...wp, L1.searchParams.get('destination')]) === JSON.stringify(withStreet), `${wp.length} waypoints + destination`);
  await page.evaluate(() => document.getElementById('route-links').scrollIntoView({ block: 'end' })); await sleep(300);
  await shot(page, '07-create-route.png');
  // split routes (logic) for 14 and 21 stops
  const split = await page.evaluate(() => { const s = Array.from({ length: 21 }, (_, i) => 'Stop ' + (i + 1)); return window.__rt.buildRouteLinks(s).map(l => { const u = new URL(l.url); return { origin: u.searchParams.get('origin'), dest: u.searchParams.get('destination'), wps: (u.searchParams.get('waypoints') || '').split('|').filter(Boolean).length }; }); });
  check('more than 10 stops are split into several links (≤9 waypoints each, next link starts at the previous last stop)',
    split.length === 3 && split[0].origin === null && split[0].wps === 9 && split[0].dest === 'Stop 10' && split[1].origin === 'Stop 10' && split[1].dest === 'Stop 20' && split[2].origin === 'Stop 20' && split[2].dest === 'Stop 21' && split[2].wps === 0, JSON.stringify(split));

  // Pending capacity: fill to 15 and check the block + scroll area
  let p = await page.$$eval('#pending-list .vrow', e => e.length);
  for (let i = p; i < 15; i++) { await fill(page, { name: `Filler ${i + 1}`, street: `${i + 10} Filler Ct`, city: 'Jupiter', state: 'FL', zip: '33458', note: '' }); await page.click('#add-btn'); await sleep(150); }
  await fill(page, { name: 'One Too Many', street: '16 Over Ln', city: 'Jupiter' }); await page.click('#add-btn'); await sleep(200);
  const pCount = await page.$$eval('#pending-list .vrow', e => e.length);
  const wrap = await page.evaluate(() => { const w = document.getElementById('pending-wrap'); return { client: w.clientHeight, scroll: w.scrollHeight }; });
  check('Pending holds at most 15 visits', pCount === 15 && /15 \/ 15/.test(await page.textContent('#pending-count')), `${pCount}`);
  check('about 10 rows visible, the rest scroll', wrap.scroll > wrap.client && Math.round(wrap.client / 62) === 10, JSON.stringify(wrap));
  await page.fill('#client', ''); await page.fill('#street', ''); await page.fill('#city', '');
  await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(200);
  await shot(page, '03b-pending-full-15.png');
  // split-route UI with 12 active stops (use the menu to move pending visits into Active)
  for (let i = 0; i < 9; i++) { await page.click('#pending-list .vrow >> nth=0 >> [data-menu]'); await page.click('#menu button:has-text("Move to Active")'); await sleep(120); }
  await page.click('#route-btn'); await sleep(300);
  const nLinks = await page.$$eval('#route-links a.rl', e => e.length);
  const splitMsg = await page.textContent('#route-links');
  check('with 12 Active stops the UI shows 2 route links and explains the split', nLinks === 2 && /split into 2 routes/.test(splitMsg), splitMsg.slice(0, 90));
  await page.evaluate(() => document.getElementById('route-links').scrollIntoView({ block: 'end' })); await sleep(300);
  await shot(page, '07b-route-split.png');
  for (let i = 0; i < 9; i++) { await page.click('#active-list .vrow >> nth=-1 >> [data-menu]'); await page.click('#menu button:has-text("Move to Pending")'); await sleep(120); }

  // Archive screen + restore
  // archive two more via menu so the list has history
  for (let i = 0; i < 2; i++) { await page.click('#active-list .vrow >> nth=0 >> [data-menu]'); await page.click('#menu button:has-text("Archive")'); await sleep(1100); }
  // make room in Pending for the restore
  await page.click('#pending-list .vrow >> nth=-1 >> [data-menu]'); await page.click('#menu button:has-text("Delete")'); await sleep(300);
  await home(page); await go(page, 'go-archive');
  const archRows = await page.$$eval('#archive-list .arow .n', e => e.map(x => x.textContent));
  const archVisited = await page.$$eval('#archive-list .arow .v', e => e.map(x => x.textContent));
  check('Archive lists archived visits newest first with the visited date', archRows.length === 3 && archRows[2] === archName && archVisited.every(v => /Visited/.test(v)), archRows.join(', '));
  await shot(page, '06-archive.png');
  await page.click('#archive-list [data-restore] >> nth=0'); await sleep(300);
  const restoredName = archRows[0];
  const rv = JSON.parse(await ls(page, 'route-visits')).find(v => v.name === restoredName);
  check('Restore sends the visit back to Pending', rv && rv.status === 'pending');

  // Backup excludes the key
  await home(page); await go(page, 'go-settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#backup-btn')]);
  const bpath = await dl.path(); const btxt = fs.readFileSync(bpath, 'utf8');
  const bjson = JSON.parse(btxt);
  check('backup has the visits and does NOT contain the connection key', bjson.app === 'artistry-route' && bjson.visits.length > 5 && btxt.indexOf(KEY) < 0 && btxt.indexOf('mock-gas') < 0, `${bjson.visits.length} visits, ${btxt.length} bytes`);
  const srcHasKey = ['app.js', 'index.html', 'sw.js', 'README.md'].some(f => fs.readFileSync(path.join(ROOT, f), 'utf8').includes('AKfycb'));
  check('no script URL or key in the app source', !srcHasKey);

  // Spanish + light mode screenshots
  await page.click('[data-setting="lang"][data-value="es"]'); await sleep(200);
  check('language toggle switches to Spanish', /Ajustes/.test(await page.textContent('#view-settings h2')));
  await page.click('[data-setting="lang"][data-value="en"]');
  await page.click('[data-setting="theme"][data-value="light"]'); await sleep(200);
  await shot(page, '09b-settings-light.png');
  await home(page);
  await shot(page, '09c-main-screen-light.png');
  await go(page, 'go-settings'); await page.click('[data-setting="theme"][data-value="dark"]'); await sleep(200);
  await ctx.close();


  /* ===== 4b. v1.1: right-side handle, FL default, autocomplete, Mike's address ===== */
  {
    const { ctx: c3, page: p3 } = await newPage({ init: connInit });
    await go(p3, 'go-planner');
    check('State is pre-filled with FL (and still editable)', (await p3.inputValue('#state')) === 'FL' && (await p3.getAttribute('#state', 'placeholder')) === 'FL');
    await p3.fill('#state', 'GA'); check('State can be changed', (await p3.inputValue('#state')) === 'GA'); await p3.fill('#state', 'FL');

    // --- autocomplete ---
    const n0 = photonLog.length;
    await p3.click('#street'); await p3.type('#street', '44', { delay: 40 }); await sleep(600);
    check('no suggestions before 3 characters', photonLog.length === n0 && !(await p3.isVisible('#sugg')));
    await p3.type('#street', '10 hood', { delay: 60 }); // fast typing: 7 more characters
    await p3.waitForSelector('#sugg .sugg-item', { timeout: 4000 }); await sleep(200);
    const calls = photonLog.slice(n0);
    check('suggestions are debounced (one Photon call for the whole burst of typing)', calls.length === 1 && calls[0].q === '4410 hood', `${calls.length} call(s): ${calls.map(c => c.q).join(' | ')}`);
    const pp = calls[0].params;
    check('Photon request is biased to Palm Beach Gardens, limited, and prefers Florida', pp.lat === '26.82' && pp.lon === '-80.14' && /^\d+$/.test(pp.limit) && !!pp.bbox && /photon\.komoot\.io\/api\//.test(await p3.evaluate(() => window.__rt.photonUrl ? window.__rt.photonUrl('x', 5, true) : 'https://photon.komoot.io/api/')));
    const sug = await p3.$$eval('#sugg .sugg-item', els => els.map(e => e.innerText.replace(/\n/g, ' | ')));
    check('suggestions are US only (non-US results dropped) and at most 5', sug.length >= 2 && sug.length <= 5 && sug.every(x => !/Palmerston/.test(x)), sug.join('  //  '));
    check('street-only results get the typed house number', sug.some(x => /^4410 Hood Road \| Palm Beach Gardens, FL 33418/.test(x)), sug.join(' // '));
    await shot(p3, '10-planner-address-suggestions.png');
    await p3.click('#sugg .sugg-item >> nth=0'); await sleep(200);
    const filled = await p3.evaluate(() => ['street', 'city', 'state', 'zip'].map(id => document.getElementById(id).value));
    check('tapping a suggestion fills Street, City, State (2 letters) and Zip', JSON.stringify(filled) === JSON.stringify(['4410 Hood Road', 'Palm Beach Gardens', 'FL', '33410']), filled.join(' | '));
    check('suggestion list closes after a tap', !(await p3.isVisible('#sugg')));
    await p3.fill('#client', 'Autocomplete Alex'); await p3.fill('#phone', '5615550142');
    const asked0 = geoAsked.length;
    await p3.click('#add-btn'); await waitSync(p3, /Saved to sheet/);
    let av = JSON.parse(await ls(p3, 'route-visits')).find(v => v.name === 'Autocomplete Alex');
    check('the visit stores lat/lon from the suggestion', av && Math.abs(av.lat - 26.8642) < 1e-6 && Math.abs(av.lon + 80.1022) < 1e-6 && av.geoApprox === false, JSON.stringify([av && av.lat, av && av.lon]));
    check('the sheet row gets the split address from the suggestion (state FL)', (() => { const r = env.grid.find(r => r[1] === 'Autocomplete Alex'); return r && r[2] === '4410 Hood Road' && r[3] === 'Palm Beach Gardens' && r[4] === 'FL' && r[5] === '33410'; })());
    // move to Active -> pin without any geocode request for it
    await p3.click('#pending-list .vrow:has-text("Autocomplete Alex") >> [data-menu]'); await p3.click('#menu button:has-text("Move to Active")'); await sleep(500);
    await p3.evaluate(() => document.getElementById('map').scrollIntoView({ block: 'center' })); await sleep(1200);
    check('map pin uses the stored coordinates with no separate geocode', (await p3.$$eval('#map .pin', e => e.length)) === 1 && !geoAsked.slice(asked0).some(q => /4410 hood/i.test(q)), `new geocode lookups: ${geoAsked.slice(asked0).length}`);
    // editing the street drops the stored coordinates (they no longer match)
    await p3.click('#active-list .vrow >> nth=0 >> [data-menu]'); await p3.click('#menu button:has-text("Open / Edit")'); await sleep(300);
    await p3.fill('#street', '4411 Hood Road'); await p3.click('#add-btn'); await sleep(400);
    av = JSON.parse(await ls(p3, 'route-visits')).find(v => v.name === 'Autocomplete Alex');
    check('changing the address by hand drops the stored coordinates (it is geocoded again)', av && av.lat === undefined);
    // street-only suggestion -> approximate pin flagged
    await p3.fill('#street', ''); await p3.fill('#city', ''); await p3.fill('#zip', '');
    await p3.type('#street', '77 hood', { delay: 40 }); await p3.waitForSelector('#sugg .sugg-item'); 
    await p3.click('#sugg .sugg-item:has-text("33418")'); await sleep(150);
    check('street-level suggestion keeps the typed house number', (await p3.inputValue('#street')) === '77 Hood Road' && (await p3.inputValue('#zip')) === '33418');
    // manual typing + Photon failing: nothing breaks
    photonFail = true;
    await p3.fill('#street', ''); await p3.type('#street', '500 offline st', { delay: 30 }); await sleep(900);
    check('if suggestions fail (offline) nothing breaks and no list shows', !(await p3.isVisible('#sugg')) && (await p3.inputValue('#street')) === '500 offline st');
    await p3.fill('#client', 'Typed By Hand'); await p3.fill('#city', 'Jupiter'); await p3.fill('#zip', '33458');
    await p3.click('#add-btn'); await sleep(400);
    check('manual typing still adds the visit with the sheet sync (state FL sent for a new client)', (() => { const r = env.grid.find(r => r[1] === 'Typed By Hand'); return !!r && r[4] === 'FL'; })());
    photonFail = false;
    const fl = lastUpsert(); check('new-client upsert carries state FL and updatedBy Route', fl.client.state === 'FL' && fl.client.updatedBy === 'Route');

    for (const n of ['Pending Pat', 'Pending Pam']) { await fill(p3, { name: n, street: '8 Row Test Ln', city: 'Jupiter', zip: '33458', phone: '5615550111', note: 'Row test' }); await p3.click('#add-btn'); await sleep(300); }
    // --- right-side handle (Pending + Active) ---
    await p3.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(200);
    async function handleLayout(sel) {
      return p3.evaluate(sel => { const row = document.querySelector(sel); const r = x => row.querySelector(x).getBoundingClientRect(), rr = row.getBoundingClientRect();
        const h = r('.handle'), m = r('.rbtn.more'), t = r('.txt'); return { rowRight: rr.right, rowLeft: rr.left, h: [h.left, h.right, h.width], m: [m.left, m.right], t: [t.left, t.right] }; }, sel);
    }
    const pl = await handleLayout('#pending-list .vrow');
    check('Pending: drag handle is on the RIGHT edge, ⋮ menu to its left, no overlap', pl.h[0] > pl.t[1] - 2 && pl.m[1] <= pl.h[0] + 0.5 && pl.m[0] > pl.t[0] && pl.rowRight - pl.h[1] < 6 && pl.h[2] >= 44, JSON.stringify(pl));
    await shot(p3, '11-pending-right-handle.png');
    await p3.click('#pending-list .vrow >> nth=0 >> [data-menu]'); await p3.click('#menu button:has-text("Move to Active")'); await sleep(300);
    const al = await handleLayout('#active-list .vrow');
    const calls2 = await p3.evaluate(() => {
      const row = document.querySelector('#active-list .vrow');
      const box = sel => { const el = row.querySelector(sel); return el ? el.getBoundingClientRect() : null; };
      const call = box('.rbtn.call'), sms = box('.rbtn.sms'), m = box('.rbtn.more'), h = box('.handle'), t = box('.txt');
      return { call: call && { l: call.left, r: call.right, w: call.width }, sms: sms && { l: sms.left, r: sms.right, w: sms.width }, mLeft: m.left, hLeft: h.left, txtRight: t.right };
    });
    check('Active: handle on the right, call, text, and ⋮ left of it, none overlapping',
      al.h[0] > al.t[1] - 2 && al.m[1] <= al.h[0] + 0.5 &&
      calls2.call && calls2.sms &&
      calls2.txtRight <= calls2.call.l + 2 &&
      calls2.call.r <= calls2.sms.l + 0.5 &&
      calls2.sms.r <= calls2.mLeft + 0.5 &&
      calls2.call.w >= 40 && calls2.sms.w >= 40 &&
      al.rowRight - al.h[1] < 6, JSON.stringify(Object.assign({}, al, calls2)));
    await p3.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(600);
    await shot(p3, '12-active-right-handle.png');
    // touch drag from the right-side handle
    const cdp3 = await c3.newCDPSession(p3);
    const hb = await p3.locator('#pending-list .vrow >> nth=0 >> .handle').boundingBox();
    await p3.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(300);
    const a1 = await p3.locator('#pending-list .vrow >> nth=0 >> .handle').boundingBox(), b1 = await p3.locator('#active-list').boundingBox();
    const nAct = await p3.$$eval('#active-list .vrow', e => e.length);
    await cdp3.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a1.x + a1.width / 2, y: a1.y + a1.height / 2 }] });
    for (let i = 1; i <= 16; i++) { await cdp3.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a1.x + a1.width / 2 - 100 * i / 16, y: a1.y + a1.height / 2 + (b1.y + b1.height - a1.y - a1.height / 2) * i / 16 }] }); await sleep(30); }
    await sleep(150); await cdp3.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500);
    check('touch drag from the right-side handle moves a Pending visit into Active', (await p3.$$eval('#active-list .vrow', e => e.length)) === nAct + 1);
    // long-press archive still works with the handle on the right
    await p3.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(300);
    const bb3 = await p3.locator('#active-list .vrow >> nth=0 >> .txt').boundingBox();
    await cdp3.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bb3.x + 30, y: bb3.y + bb3.height / 2 }] }); await sleep(800);
    await cdp3.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250);
    check('long-press still shows Archive (handle on the right)', (await p3.$$eval('#menu:not(.hidden) button', e => e.map(x => x.textContent))).join() === 'Archive');
    await p3.keyboard.press('Escape'); await p3.mouse.click(5, 300); await sleep(200);
    await c3.close();
  }

  {
    /* --- Mike Bergeron (C-0002 in the real sheet): 67 West Palm Ave, Lake Worth, FL 33467 --- */
    const { ctx: c4, page: p4 } = await newPage({ init: connInit });
    await go(p4, 'go-planner');
    const asked1 = geoAsked.length;
    await fill(p4, { name: 'Mike Bergeron', street: '67 West Palm Ave', city: 'Lake Worth', state: 'FL', zip: '33467', phone: '', note: 'Mike' });
    await p4.click('#add-btn'); await sleep(500);
    await p4.click('#pending-list .vrow:has-text("Mike") >> [data-menu]'); await p4.click('#menu button:has-text("Move to Active")');
    await p4.evaluate(() => document.getElementById('map').scrollIntoView({ block: 'center' }));
    for (let i = 0; i < 30 && (await p4.$$eval('#map .pin', e => e.length)) < 1; i++) await sleep(500);
    const mikeAsked = geoAsked.slice(asked1).filter(q => /west palm ave/i.test(q));
    check("Mike's address (full address misses in OSM because OSM calls the area Florida Gardens) is found by the no-city fallback", (await p4.$$eval('#map .pin', e => e.length)) === 1 && mikeAsked.length >= 2 && /lake worth/i.test(mikeAsked[0]) && !/lake worth/i.test(mikeAsked[1]), mikeAsked.join(' | '));
    const gm = JSON.parse(await ls(p4, 'route-geocode'))['67 west palm ave, lake worth, fl 33467'];
    check('and the pin is exact (house-level), cached', gm && gm.src === 'nominatim' && gm.approx === false, JSON.stringify(gm));
    // Photon fallback when Nominatim misses entirely
    await fill(p4, { name: 'Photon Fred', street: '500 Photon Fallback Way', city: 'Jupiter', state: 'FL', zip: '33458', note: '' });
    await p4.click('#add-btn'); await sleep(400);
    await p4.click('#pending-list .vrow:has-text("Photon Fred") >> [data-menu]'); await p4.click('#menu button:has-text("Move to Active")');
    for (let i = 0; i < 40 && (await p4.$$eval('#map .pin', e => e.length)) < 2; i++) await sleep(500);
    const gp = JSON.parse(await ls(p4, 'route-geocode'))['500 photon fallback way, jupiter, fl 33458'];
    check('if Nominatim misses, Photon is asked and its pin is used', (await p4.$$eval('#map .pin', e => e.length)) === 2 && gp && gp.src === 'photon', JSON.stringify(gp));
    // retry: Nominatim unreachable when added, pin appears after the phone is back online
    nomDown = true;
    await fill(p4, { name: 'Retry Rita', street: '12 Green Ave', city: 'Jupiter', state: 'FL', zip: '33458', note: '' });
    await p4.click('#add-btn'); await sleep(400);
    await p4.click('#pending-list .vrow:has-text("Retry Rita") >> [data-menu]'); await p4.click('#menu button:has-text("Move to Active")'); await sleep(3500);
    const before = await p4.$$eval('#map .pin', e => e.length);
    nomDown = false; await p4.evaluate(() => window.dispatchEvent(new Event('online')));
    for (let i = 0; i < 20 && (await p4.$$eval('#map .pin', e => e.length)) <= before; i++) await sleep(500);
    check('visits without coordinates are retried when the phone is back online (pin appears)', (await p4.$$eval('#map .pin', e => e.length)) === before + 1, `${before} -> ${await p4.$$eval('#map .pin', e => e.length)}`);
    // ...and when the app opens
    nomDown = true;
    await fill(p4, { name: 'Reopen Rex', street: '14 Green Ave', city: 'Jupiter', state: 'FL', zip: '33458', note: '' });
    await p4.click('#add-btn'); await sleep(400);
    await p4.click('#pending-list .vrow:has-text("Reopen Rex") >> [data-menu]'); await p4.click('#menu button:has-text("Move to Active")'); await sleep(3000);
    nomDown = false; await p4.reload(); await sleep(500); await go(p4, 'go-planner');
    for (let i = 0; i < 20 && (await p4.$$eval('#map .pin', e => e.length)) < 4; i++) await sleep(500);
    check('visits without coordinates are retried when the app opens (pin appears)', (await p4.$$eval('#map .pin', e => e.length)) === 4);
    await p4.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(800);
    await shot(p4, '13-mike-pin-on-map.png');
    await c4.close();
  }

  /* ===== 5. PWA: service worker + offline app shell ===== */
  {
    const { ctx: c2, page: p2 } = await newPage({ sw: true, init: connInit });
    await p2.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 8000 }).catch(() => {});
    await p2.reload(); await sleep(800);
    await c2.setOffline(true);
    await p2.reload(); await sleep(800);
    const okOffline = await p2.isVisible('#go-planner');
    check('installed app shell loads offline (service worker)', okOffline);
    await c2.setOffline(false);
    const man = await (await fetch(BASE + 'manifest.webmanifest')).json();
    check('manifest is installable (name Routes, icons 192/512 any+maskable, standalone)', man.name === 'Routes' && man.short_name === 'Routes' && man.display === 'standalone' && man.icons.length === 4);
    await c2.close();
  }


  /* ===== v1.3 preview shots: 390x844 home, light/dark, header close-up ===== */
  {
    const PREVIEW = process.env.PREVIEW || '/workspace/artistry-route-preview/v1.3';
    fs.mkdirSync(PREVIEW, { recursive: true });
    async function previewHome(theme) {
      const { ctx, page } = await newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        init: { fn: (t) => localStorage.setItem('route-settings', JSON.stringify({ lang: 'en', theme: t })), arg: theme }
      });
      await page.waitForSelector('#hub-btn', { state: 'visible' });
      await sleep(400);
      const layout = await page.evaluate(() => {
        const hub = document.getElementById('hub-btn').getBoundingClientRect();
        const logo = document.getElementById('start-logo').getBoundingClientRect();
        const overlap = !(hub.right <= logo.left || hub.left >= logo.right || hub.bottom <= logo.top || hub.top >= logo.bottom);
        return { overlap, hub: { x: hub.x, y: hub.y, w: hub.width, h: hub.height }, logoLeft: logo.left, theme: document.body.className };
      });
      const clip = { x: 0, y: 0, width: 390, height: 180 };
      await page.screenshot({ path: path.join(PREVIEW, 'home-' + theme + '.png') });
      await page.screenshot({ path: path.join(PREVIEW, 'header-closeup-' + theme + '.png'), clip });
      await ctx.close();
      return layout;
    }
    const dark = await previewHome('dark');
    const light = await previewHome('light');
    check('390px dark home: Hub does not overlap the wordmark', !dark.overlap && Math.abs(dark.hub.w - 44) < 1, JSON.stringify(dark));
    check('390px light home: Hub does not overlap the wordmark', !light.overlap && Math.abs(light.hub.w - 44) < 1 && /\blight\b/.test(light.theme), JSON.stringify(light));
    check('v1.3 preview screenshots were written', fs.existsSync(path.join(PREVIEW, 'home-dark.png')) && fs.existsSync(path.join(PREVIEW, 'home-light.png')) && fs.existsSync(path.join(PREVIEW, 'header-closeup-dark.png')));
  }


  /* ===== 6. v1.4: automatic updates ===== */
  {
    const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'route-au-'));
    fs.cpSync(ROOT, TMP, { recursive: true, filter: src => src.indexOf(path.sep + '.git') < 0 });
    const PORT2 = await new Promise((resolve, reject) => {
      const net = require('net');
      const s = net.createServer();
      s.listen(0, '127.0.0.1', () => { const port = s.address().port; s.close(() => resolve(port)); });
      s.on('error', reject);
    });
    const BASE2 = `http://127.0.0.1:${PORT2}/`;
    const srv2 = spawn('python3', ['-m', 'http.server', String(PORT2), '--bind', '127.0.0.1'], { cwd: TMP, stdio: 'ignore' });
    await sleep(700);
    const probe = await fetch(BASE2).then(r => r.text()).catch(() => '');
    if (!/id="hub-btn"/.test(probe) || !/Routes/.test(probe)) throw new Error('auto-update test server is not Routes at ' + BASE2);
    try {
    function bumpTmp(ver, cache) {
      const appP = path.join(TMP, 'app.js'), swP = path.join(TMP, 'sw.js');
      fs.writeFileSync(appP, fs.readFileSync(appP, 'utf8').replace(/var APP_VERSION = "[^"]+";/, 'var APP_VERSION = "' + ver + '";'));
      fs.writeFileSync(swP, fs.readFileSync(swP, 'utf8').replace(/const CACHE = "[^"]+";/, 'const CACHE = "' + cache + '";'));
    }
    async function waitController(page, ms) {
      await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: ms || 10000 });
    }
    async function triggerUpdate(page) {
      await page.evaluate(async () => {
        const r = await navigator.serviceWorker.getRegistration();
        if (r) await r.update();
      });
    }

    // --- first install does not reload ---
    {
      const { ctx, page } = await newPage({ sw: true, base: BASE2 });
      await waitController(page, 12000).catch(() => {});
      await sleep(2000);
      const hasCtrl = await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
      const navType = await page.evaluate(() => {
        const n = performance.getEntriesByType('navigation')[0];
        return n ? n.type : '';
      });
      check('first install does not reload (navigation type stays "navigate")', hasCtrl && navType === 'navigate', 'type=' + navType + ' controller=' + hasCtrl);
      check('no update bar on a first install', !(await page.$('#as-update-bar')));
      await ctx.close();
    }

    // --- idle page: version bump auto-applies without a manual second open ---
    {
      const { ctx, page } = await newPage({ sw: true, base: BASE2 });
      await waitController(page, 12000);
      await sleep(400);
      const before = (await page.textContent('#start-version') || '').trim();
      check('preview starts at v1.10 before the test bump', before === 'v1.10');
      let loads = 0;
      page.on('load', () => { loads++; });
      bumpTmp('v1.5-next', 'artistry-route-v1-5-next');
      await triggerUpdate(page);
      try {
        await page.waitForFunction(() => {
          const el = document.getElementById('start-version');
          return el && el.textContent.trim() === 'v1.5-next';
        }, null, { timeout: 20000 });
      } catch (e) {}
      const after = (await page.textContent('#start-version').catch(() => '') || '').trim();
      check('idle page auto-reloads to the new version without a manual reopen', after === 'v1.5-next' && loads >= 1, 'version=' + after + ' loads=' + loads);
      await sleep(2500);
      const more = loads;
      await sleep(2000);
      check('auto-reload does not loop', loads === more, 'loads grew from ' + more + ' to ' + loads);
      await ctx.close();
    }

    // --- unsaved input: show the bar instead of reloading ---
    {
      // Restore a known starting version so this context installs the bumped worker as "new"
      // Files on disk are currently v1.5-next from the previous test. Start this context on v1.4-next,
      // then bump again to v1.5-bar so controllerchange fires with unsaved work.
      const { ctx, page } = await newPage({ sw: true, base: BASE2 });
      await waitController(page, 12000);
      await go(page, 'go-planner');
      await page.fill('#client', 'Maria Test');
      check('form is treated as unsaved work', await page.evaluate(() => window.__rt.hasUnsavedWork()));
      let loads = 0;
      page.on('load', () => { loads++; });
      bumpTmp('v1.5-bar', 'artistry-route-v1-5-bar');
      await triggerUpdate(page);
      const barAppeared = await page.waitForSelector('#as-update-bar', { timeout: 20000 }).then(() => true).catch(() => false);
      const stillName = await page.inputValue('#client');
      const bar = barAppeared ? await page.$('#as-update-bar') : null;
      const barText = bar ? (await page.textContent('#as-update-bar')) : '';
      check('unsaved input keeps the page and shows the refresh bar', loads === 0 && stillName === 'Maria Test' && !!bar && /New version ready, tap to refresh/.test(barText), 'loads=' + loads + ' name=' + stillName + ' bar=' + barText);
      if (bar) {
        await Promise.all([
          page.waitForFunction(() => (document.getElementById('start-version') || {}).textContent && document.getElementById('start-version').textContent.trim() === 'v1.5-bar', null, { timeout: 15000 }),
          page.click('#as-update-bar')
        ]).catch(() => {});
        const v = (await page.textContent('#start-version').catch(() => '') || '').trim();
        check('tapping the refresh bar reloads to the new version', v === 'v1.5-bar', 'version=' + v);
      } else {
        check('tapping the refresh bar reloads to the new version', false, 'bar missing');
      }
      await ctx.close();
    }

    // --- offline navigation still loads ---
    {
      bumpTmp('v1.10', 'artistry-route-v1-10'); // back to the shipped name so ASSETS match the on-disk tree... files already have ASSETS, only CACHE/version changed
      // Use a fresh cache name already on disk? The TMP app.js may be v1.4-bar. That's fine: install that SW, then go offline and reload.
      const { ctx, page } = await newPage({ sw: true, base: BASE2, init: connInit });
      await waitController(page, 12000);
      await page.reload(); await sleep(800);
      await ctx.setOffline(true);
      await page.reload(); await sleep(800);
      const offlineStart = await page.isVisible('#go-planner');
      check('offline navigation still loads the app shell', offlineStart);
      if (offlineStart) {
        await go(page, 'go-planner');
        check('offline, the Route Planner still opens', await page.isVisible('#client'));
      } else {
        check('offline, the Route Planner still opens', false);
      }
      await ctx.setOffline(false);
      await ctx.close();
    }

    } finally {
      try { srv2.kill(); } catch (e) {}
      try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
    }
  }

  /* ===== v1.4 preview shots: refresh bar, light and dark, 390x844 ===== */
  {
    const PREVIEW = process.env.PREVIEW_V14 || '/workspace/artistry-route-preview/v1.4';
    fs.mkdirSync(PREVIEW, { recursive: true });
    async function shotBar(theme, lang, name) {
      const { ctx, page } = await newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        init: { fn: ([th, lg]) => localStorage.setItem('route-settings', JSON.stringify({ lang: lg, theme: th })), arg: [theme, lang] }
      });
      await page.waitForSelector('#go-planner', { state: 'visible' });
      await go(page, 'go-planner');
      await page.fill('#client', 'Maria Test');
      await page.evaluate(() => window.__rt.showUpdateBar());
      await sleep(400);
      const visible = await page.isVisible('#as-update-bar');
      const text = visible ? (await page.textContent('#as-update-bar')) : '';
      await page.screenshot({ path: path.join(PREVIEW, name) });
      await ctx.close();
      return { visible, text, theme };
    }
    const dark = await shotBar('dark', 'en', 'refresh-bar-dark.png');
    const light = await shotBar('light', 'en', 'refresh-bar-light.png');
    const es = await shotBar('dark', 'es', 'refresh-bar-es.png');
    check('v1.4 dark refresh-bar screenshot', dark.visible && /New version ready, tap to refresh/.test(dark.text), JSON.stringify(dark));
    check('v1.4 light refresh-bar screenshot', light.visible && /New version ready, tap to refresh/.test(light.text), JSON.stringify(light));
    check('v1.4 Spanish refresh-bar screenshot', es.visible && /Nueva versión lista, toque para actualizar/.test(es.text), JSON.stringify(es));
  }


  /* ===== v1.5 preview shots + 390px layout: text button and chooser ===== */
  {
    const PREVIEW = process.env.PREVIEW_V15 || '/workspace/artistry-route-preview/v1.5';
    fs.mkdirSync(PREVIEW, { recursive: true });
    async function setupActiveWithPhone(page) {
      await go(page, 'go-planner');
      await fill(page, { name: 'Maria Test', street: '12 Green Ave', city: 'Jupiter', zip: '33458', phone: '(561) 555-0139', note: 'Gate code 4412' });
      await page.click('#add-btn'); await sleep(300);
      await page.click('#pending-list .vrow:has-text("Maria Test") >> [data-menu]');
      await page.click('#menu button:has-text("Move to Active")'); await sleep(300);
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' }));
      await sleep(300);
    }
    async function rowLayout(page) {
      return page.evaluate(() => {
        const row = document.querySelector('#active-list .vrow');
        const box = sel => { const el = row.querySelector(sel); return el ? el.getBoundingClientRect() : null; };
        const rr = row.getBoundingClientRect(), call = box('.rbtn.call'), sms = box('.rbtn.sms'), more = box('.rbtn.more'), h = box('.handle'), t = box('.txt');
        const overlap = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
        return {
          width: rr.width,
          call: { x: call.x, y: call.y, w: call.width, h: call.height },
          sms: { x: sms.x, y: sms.y, w: sms.width, h: sms.height },
          more: { x: more.x, w: more.width },
          handle: { x: h.x, w: h.width, right: h.right },
          txtRight: t.right, rowRight: rr.right,
          overlaps: overlap(call, sms) || overlap(sms, more) || overlap(more, h) || overlap(t, call)
        };
      });
    }
    const { ctx, page } = await newPage({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
      init: { fn: () => localStorage.setItem('route-settings', JSON.stringify({ lang: 'en', theme: 'dark' })) }
    });
    await setupActiveWithPhone(page);
    const darkLay = await rowLayout(page);
    check('390px dark: call and text buttons fit with no overlap on the name or handle', !darkLay.overlaps && darkLay.sms.w >= 40 && darkLay.call.w >= 40 && darkLay.txtRight <= darkLay.call.x + 2 && darkLay.handle.right - darkLay.rowRight < 6, JSON.stringify(darkLay));
    await shot(page, 'row-buttons-dark.png');
    await page.screenshot({ path: path.join(PREVIEW, 'row-buttons-dark.png') });
    await page.click('#active-list [data-sms]'); await sleep(300);
    await page.screenshot({ path: path.join(PREVIEW, 'text-chooser-dark.png') });
    await ctx.close();

    const { ctx: cL, page: pL } = await newPage({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
      init: { fn: () => localStorage.setItem('route-settings', JSON.stringify({ lang: 'en', theme: 'light' })) }
    });
    await setupActiveWithPhone(pL);
    const lightLay = await rowLayout(pL);
    check('390px light: call and text buttons fit with no overlap on the name or handle', !lightLay.overlaps && lightLay.sms.w >= 40, JSON.stringify(lightLay));
    await pL.screenshot({ path: path.join(PREVIEW, 'row-buttons-light.png') });
    await pL.click('#active-list [data-sms]'); await sleep(300);
    await pL.screenshot({ path: path.join(PREVIEW, 'text-chooser-light.png') });
    await cL.close();

    check('v1.5 preview screenshots were written', fs.existsSync(path.join(PREVIEW, 'row-buttons-dark.png')) && fs.existsSync(path.join(PREVIEW, 'row-buttons-light.png')) && fs.existsSync(path.join(PREVIEW, 'text-chooser-dark.png')) && fs.existsSync(path.join(PREVIEW, 'text-chooser-light.png')));
  }


  /* ===== v1.6 preview: tap a visit card to expand the full address ===== */
  {
    const PREVIEW = process.env.PREVIEW_V16_ADDR || '/workspace/artistry-route-preview/v1.6-address';
    fs.mkdirSync(PREVIEW, { recursive: true });
    const visits = [
      { id: 'xa1', name: 'Maria Alvarez', street: '137 Oak St', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '(561) 555-1001', note: 'Gate code 4412', status: 'active' },
      { id: 'xa2', name: 'Mike Bergeron', street: '67 West Palm Ave', city: 'Lake Worth', state: 'FL', zip: '33467', phone: '5615551002', note: '', status: 'active' },
      { id: 'xa3', name: 'Nowhere Ned', street: '1 Nowhere Rd', city: 'Atlantis', state: 'FL', zip: '33462', phone: '', note: '', status: 'active' },
      { id: 'xa4', name: 'Street Only Sam', street: 'Hood Road', city: 'Palm Beach Gardens', state: 'FL', zip: '33418', phone: '5615551004', note: '', status: 'active' },
      { id: 'xp1', name: 'Pending Paula', street: '250 Lighthouse Dr', city: 'Jupiter', state: '', zip: '33458', phone: '5615551005', note: '', status: 'pending' },
      { id: 'xp2', name: 'Pending Pete', street: '12 Palm Way', city: 'Tequesta', state: 'FL', zip: '33469', phone: '', note: '', status: 'pending' },
      { id: 'xp3', name: 'Pending Pam', street: '9 Riverside Dr', city: 'Wellington', state: 'FL', zip: '33414', phone: '', note: '', status: 'pending' }
    ];
    const initFor = theme => ({ fn: ([vs, th]) => { localStorage.setItem('route-visits', JSON.stringify(vs)); localStorage.setItem('route-settings', JSON.stringify({ lang: 'en', theme: th })); }, arg: [visits, theme] });
    const expandedIds = (page, list) => page.$$eval(list + ' .vrow', rows => rows.filter(r => r.querySelector('.xaddr.open') && r.querySelector('.xaddr').getBoundingClientRect().height > 10).map(r => r.getAttribute('data-id')));
    const addrLines = (page, id) => page.$eval('.vrow[data-id="' + id + '"] .xaddr-in', el => Array.from(el.children).map(c => c.textContent.trim()));
    async function tap(page, cdp, sel) {
      const b = await page.locator(sel).boundingBox();
      const x = b.x + Math.min(30, b.width / 2), y = b.y + b.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await sleep(60);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(450);
    }
    async function shots(theme) {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, init: initFor(theme) });
      const cdp = await ctx.newCDPSession(page);
      await go(page, 'go-planner');
      for (let i = 0; i < 30; i++) { const s = await page.textContent('#map-status'); if (!/Finding/.test(s)) break; await sleep(500); }
      await sleep(1500);
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(300);
      check('v1.6 ' + theme + ': all cards start collapsed', (await expandedIds(page, '#active-list')).length === 0 && (await expandedIds(page, '#pending-list')).length === 0);
      await page.screenshot({ path: path.join(PREVIEW, 'collapsed-' + theme + '.png') });
      if (theme === 'dark') {
        // expand by tapping the client name
        await tap(page, cdp, '#active-list .vrow[data-id="xa1"] b');
        const ex = await expandedIds(page, '#active-list');
        check('tapping the client name in Active Visits expands that card only', ex.length === 1 && ex[0] === 'xa1', ex.join(','));
        const l1 = await addrLines(page, 'xa1');
        check('expanded card shows Street on one line, then City, FL Zip', l1[0] === '137 Oak St' && l1[1] === 'Palm Beach Gardens, FL 33410', JSON.stringify(l1));
        check('expanded card with an exact pin says "Exact pin"', l1.some(x => /Exact pin/.test(x)) && !l1.some(x => /Approximate/.test(x)), JSON.stringify(l1));
        check('aria-expanded is true on the expanded card', (await page.getAttribute('#active-list .vrow[data-id="xa1"] .txt', 'aria-expanded')) === 'true');
        const fit = await page.evaluate(() => { const el = document.querySelector('#active-list .vrow[data-id="xa1"] .xaddr-in'); const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, vw: innerWidth, scrollW: document.documentElement.scrollWidth }; });
        check('expanded address fits a 390px phone with no sideways scroll', fit.left >= 0 && fit.right <= fit.vw && fit.scrollW <= fit.vw, JSON.stringify(fit));
        await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(300);
        await page.screenshot({ path: path.join(PREVIEW, 'expanded-dark.png') });

        // approximate pin flagged
        await tap(page, cdp, '#active-list .vrow[data-id="xa4"] b');
        const l4 = await addrLines(page, 'xa4');
        check('expanded card whose pin came from a fallback is flagged "Approximate pin"', l4.some(x => /Approximate pin/.test(x)), JSON.stringify(l4));
        await tap(page, cdp, '#active-list .vrow[data-id="xa3"] b');
        const l3 = await addrLines(page, 'xa3');
        check('expanded card with no pin says "Not found on the map"', l3.some(x => /Not found on the map/.test(x)), JSON.stringify(l3));
        await tap(page, cdp, '#active-list .vrow[data-id="xa2"] b');
        const l2 = await addrLines(page, 'xa2');
        check('Mike (found by the no-city fallback, still the house number) shows the full address and an exact pin', l2[0] === '67 West Palm Ave' && l2[1] === 'Lake Worth, FL 33467' && l2.some(x => /Exact pin/.test(x)), JSON.stringify(l2));

        // tap again collapses
        await tap(page, cdp, '#active-list .vrow[data-id="xa1"] b');
        check('tapping the name again collapses the card', !(await expandedIds(page, '#active-list')).includes('xa1'));
        await tap(page, cdp, '#active-list .vrow[data-id="xa1"] b');
        await tap(page, cdp, '#active-list .vrow[data-id="xa1"] .xa-street');
        check('tapping the expanded address also collapses the card', !(await expandedIds(page, '#active-list')).includes('xa1'));

        // buttons do not toggle
        const before = await expandedIds(page, '#active-list');
        await page.click('#active-list .vrow[data-id="xa1"] [data-call]'); await sleep(300);
        const callOpen = await page.isVisible('#call-sheet');
        await page.click('#call-cancel'); await sleep(250);
        await page.click('#active-list .vrow[data-id="xa1"] [data-sms]'); await sleep(300);
        const smsOpen = await page.isVisible('#sms-sheet');
        await page.click('#sms-cancel'); await sleep(250);
        await page.click('#active-list .vrow[data-id="xa1"] [data-menu]'); await sleep(250);
        const menuOpen = await page.isVisible('#menu');
        await page.keyboard.press('Escape'); await page.mouse.click(5, 400); await sleep(250);
        await tap(page, cdp, '#active-list .vrow[data-id="xa1"] .handle');
        const after = await expandedIds(page, '#active-list');
        check('call, text, ⋮ and the drag handle still work and do not expand or collapse the card',
          callOpen && smsOpen && menuOpen && JSON.stringify(before) === JSON.stringify(after), `call=${callOpen} sms=${smsOpen} menu=${menuOpen} before=${before} after=${after}`);

        // expanded state survives a re-render (e.g. geocoding refresh)
        await page.evaluate(() => window.__rt.renderLists()); await sleep(200);
        check('expanded cards stay expanded when the lists re-render', JSON.stringify(await expandedIds(page, '#active-list')) === JSON.stringify(before), JSON.stringify(await expandedIds(page, '#active-list')));

        // long-press still archives, and does not expand
        await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(200);
        const xa2Before = (await expandedIds(page, '#active-list')).includes('xa2');
        const bb = await page.locator('#active-list .vrow[data-id="xa2"] b').boundingBox();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bb.x + 10, y: bb.y + bb.height / 2 }] });
        await sleep(800);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(300);
        const lp = await page.$$eval('#menu:not(.hidden) button', e => e.map(x => x.textContent));
        check('long-press on the client name still shows Archive', lp.join() === 'Archive', lp.join(','));
        check('long-press does not toggle the card open or closed', (await expandedIds(page, '#active-list')).includes('xa2') === xa2Before, 'expanded before=' + xa2Before);
        await page.click('#menu button:has-text("Archive")'); await sleep(400);
        const archived = JSON.parse(await ls(page, 'route-visits')).find(v => v.id === 'xa2');
        check('long-press Archive still archives the visit', archived && archived.status === 'archived');

        // a plain tap afterwards still expands (suppress flag cleared)
        await tap(page, cdp, '#active-list .vrow[data-id="xa1"] b');
        check('a normal tap after a long-press still expands', (await expandedIds(page, '#active-list')).includes('xa1'));

        // drag to reorder within Active still works and does not toggle
        await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(200);
        const order0 = await page.$$eval('#active-list .vrow', r => r.map(x => x.getAttribute('data-id')));
        const exp0 = await expandedIds(page, '#active-list');
        const a = await page.locator('#active-list .vrow >> nth=0 >> .handle').boundingBox();
        const b = await page.locator('#active-list .vrow >> nth=-1').boundingBox();
        const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, y1 = b.y + b.height - 4;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
        for (let i = 1; i <= 16; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0, y: y0 + (y1 - y0) * i / 16 }] }); await sleep(30); }
        await sleep(150);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
        const order1 = await page.$$eval('#active-list .vrow', r => r.map(x => x.getAttribute('data-id')));
        const saved = JSON.parse(await ls(page, 'route-visits')).filter(v => v.status === 'active').map(v => v.id);
        check('drag by the handle still reorders Active Visits', order1.join() !== order0.join() && order1.join() === saved.join(), order0.join() + ' -> ' + order1.join());
        check('dragging does not expand or collapse cards', JSON.stringify((await expandedIds(page, '#active-list')).sort()) === JSON.stringify(exp0.sort()), exp0.join() + ' | ' + (await expandedIds(page, '#active-list')).join());

        // Pending: same tap-to-expand; drag Pending -> Active still works
        await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(200);
        await tap(page, cdp, '#pending-list .vrow[data-id="xp1"] b');
        const pe = await expandedIds(page, '#pending-list');
        const lp1 = await addrLines(page, 'xp1');
        check('Pending Visits: tapping the name expands the full address (blank state shows FL)', pe.length === 1 && pe[0] === 'xp1' && lp1[0] === '250 Lighthouse Dr' && lp1[1] === 'Jupiter, FL 33458', pe.join() + ' ' + JSON.stringify(lp1));
        await tap(page, cdp, '#pending-list .vrow[data-id="xp1"] b');
        check('Pending Visits: tapping again collapses', (await expandedIds(page, '#pending-list')).length === 0);
        const act0 = await page.$$eval('#active-list .vrow', r => r.length);
        const h = await page.locator('#pending-list .vrow[data-id="xp2"] .handle').boundingBox();
        const t = await page.locator('#active-list').boundingBox();
        const hx = h.x + h.width / 2, hy = h.y + h.height / 2;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: hx, y: hy }] });
        for (let i = 1; i <= 16; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: hx, y: hy + (t.y + 10 - hy) * i / 16 }] }); await sleep(30); }
        await sleep(150);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
        check('drag from Pending into Active still works', (await page.$$eval('#active-list .vrow', r => r.length)) === act0 + 1);

        // Spanish labels
        await home(page); await go(page, 'go-settings'); await page.click('[data-setting="lang"][data-value="es"]'); await sleep(200);
        await home(page); await sleep(400); await go(page, 'go-planner'); await sleep(2500);
        const esTxt = await page.$$eval('.vrow .xaddr-in', els => els.map(e => e.textContent));
        check('Spanish: pin notes are translated', esTxt.some(x => /Marcador aproximado/.test(x)) && esTxt.some(x => /Marcador exacto/.test(x)), esTxt.join(' | ').slice(0, 200));
      } else {
        await tap(page, cdp, '#active-list .vrow[data-id="xa1"] b');
        await tap(page, cdp, '#active-list .vrow[data-id="xa4"] b');
        await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(400);
        check('v1.6 light: expanded cards open', (await expandedIds(page, '#active-list')).length === 2);
        await page.screenshot({ path: path.join(PREVIEW, 'expanded-light.png') });
        await tap(page, cdp, '#active-list .vrow[data-id="xa1"] b');
        await tap(page, cdp, '#active-list .vrow[data-id="xa4"] b');
        await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(400);
        await page.screenshot({ path: path.join(PREVIEW, 'collapsed-light.png') });
      }
      await ctx.close();
    }
    await shots('dark');
    await shots('light');
    check('v1.6 address screenshots were written', ['collapsed-dark.png', 'expanded-dark.png', 'collapsed-light.png', 'expanded-light.png'].every(f => fs.existsSync(path.join(PREVIEW, f))));
  }


  /* ===== v1.6 preview: "View Archive" button under Create Route ===== */
  {
    const PREVIEW = process.env.PREVIEW_V16_ADDR || '/workspace/artistry-route-preview/v1.6-address';
    fs.mkdirSync(PREVIEW, { recursive: true });
    const visits = [
      { id: 'va1', name: 'Maria Alvarez', street: '137 Oak St', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '(561) 555-1001', status: 'active' },
      { id: 'va2', name: 'Archived Andy', street: '88 Palm Way', city: 'Jupiter', state: 'FL', zip: '33458', phone: '', status: 'archived', visited: '2026-12-10', archivedAt: '2026-12-10T15:00:00.000Z' },
      { id: 'va3', name: 'Archived Ana', street: '12 Riverside Dr', city: 'Wellington', state: 'FL', zip: '33414', phone: '', status: 'archived', visited: '2026-12-11', archivedAt: '2026-12-11T15:00:00.000Z' }
    ];
    for (const [theme, lang] of [['dark', 'en'], ['light', 'en'], ['dark', 'es']]) {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
        init: { fn: ([vs, th, lg]) => { localStorage.setItem('route-visits', JSON.stringify(vs)); localStorage.setItem('route-settings', JSON.stringify({ lang: lg, theme: th })); }, arg: [visits, theme, lang] } });
      await go(page, 'go-planner');
      await sleep(800);
      const lay = await page.evaluate(() => {
        const r = document.getElementById('route-btn').getBoundingClientRect(), v = document.getElementById('view-archive-btn').getBoundingClientRect();
        const cs = getComputedStyle(document.getElementById('view-archive-btn')), rs = getComputedStyle(document.getElementById('route-btn'));
        return { below: v.top >= r.bottom - 0.5, gap: v.top - r.bottom, sameWidth: Math.abs(v.width - r.width) < 1, vLeft: v.left, vRight: v.right, vw: innerWidth,
          text: document.getElementById('view-archive-btn').textContent.trim(), visible: v.height > 0 && cs.visibility !== 'hidden',
          bg: cs.backgroundColor, border: cs.borderTopColor, borderW: cs.borderTopWidth, color: cs.color, routeBg: rs.backgroundColor, scrollW: document.documentElement.scrollWidth, light: document.body.classList.contains('light') };
      });
      check(`View Archive (${theme}/${lang}) is visible directly under Create Route, full width, fits 390px`,
        lay.visible && lay.below && lay.gap < 24 && lay.sameWidth && lay.vLeft >= 0 && lay.vRight <= lay.vw && lay.scrollW <= lay.vw && lay.text === (lang === 'es' ? 'Ver archivo' : 'View Archive'), JSON.stringify(lay));
      check(`View Archive (${theme}/${lang}) is an outline button, unlike the filled Create Route`, parseFloat(lay.borderW) >= 1 && lay.bg !== lay.routeBg && /rgba\(0, 0, 0, 0\)|transparent/.test(lay.bg), JSON.stringify({ bg: lay.bg, border: lay.border, routeBg: lay.routeBg }));
      await page.locator('#view-archive-btn').scrollIntoViewIfNeeded(); await sleep(300);
      await page.screenshot({ path: path.join(PREVIEW, `route-buttons-${theme}${lang === 'es' ? '-es' : ''}.png`) });
      if (theme === 'dark' && lang === 'en') {
        await page.click('#view-archive-btn'); await sleep(600);
        const onArchive = await page.isVisible('#view-archive') && !(await page.isVisible('#view-planner'));
        const names = await page.$$eval('#archive-list .arow .n', e => e.map(x => x.textContent));
        check('View Archive opens the Archive screen listing archived visits', onArchive && names.includes('Archived Andy') && names.includes('Archived Ana'), names.join(', '));
        await page.screenshot({ path: path.join(PREVIEW, 'view-archive-opened.png') });
        await page.click('#archive-list .arow:has-text("Archived Andy") [data-restore]'); await sleep(400);
        const andy = JSON.parse(await ls(page, 'route-visits')).find(v => v.id === 'va2');
        check('Restore from that Archive puts the visit back in Pending Visits', andy && andy.status === 'pending', andy && andy.status);
        await page.goBack(); await sleep(600);
        check('phone Back from the Archive returns to the Route Planner', (await page.isVisible('#view-planner')) && !(await page.isVisible('#view-archive')));
        const pend = await page.$$eval('#pending-list .vrow b', e => e.map(x => x.textContent));
        check('the restored visit shows in Pending Visits back in the Route Planner', pend.includes('Archived Andy'), pend.join(', '));
        await page.click('#view-archive-btn'); await sleep(500);
        await page.click('#home-btn'); await sleep(500);
        check('the Home button from the Archive still goes to the start screen (existing behavior)', await page.isVisible('#go-planner'));
      }
      await ctx.close();
    }
    check('v1.6 route-button screenshots were written', ['route-buttons-dark.png', 'route-buttons-light.png', 'route-buttons-dark-es.png'].every(f => fs.existsSync(path.join(PREVIEW, f))));
  }


  /* ===== v1.7 preview: bigger card with visit notes, right-thumb track, Google Voice text ===== */
  {
    const PREVIEW = process.env.PREVIEW_V17 || '/workspace/artistry-route-preview/v1.7';
    fs.mkdirSync(PREVIEW, { recursive: true });
    const visits = [
      { id: 'n1', name: 'Maria Alvarez', street: '137 Oak St', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '(561) 555-1001', note: 'Gate code 4412', status: 'active' },
      { id: 'n2', name: 'Mike Bergeron', street: '67 West Palm Ave', city: 'Lake Worth', state: 'FL', zip: '33467', phone: '5615551002', note: '', status: 'active' },
      { id: 'n3', name: 'Street Only Sam', street: 'Hood Road', city: 'Palm Beach Gardens', state: 'FL', zip: '33418', phone: '5615551004', note: '', status: 'active' },
      { id: 'p1', name: 'Pending Paula', street: '250 Lighthouse Dr', city: 'Jupiter', state: 'FL', zip: '33458', phone: '5615551005', note: 'Ring the side bell', status: 'pending' },
      { id: 'p2', name: 'Pending Pete', street: '12 Palm Way', city: 'Tequesta', state: 'FL', zip: '33469', phone: '', note: '', status: 'pending' },
      { id: 'a1', name: 'Archived Andy', street: '88 Palm Way', city: 'Jupiter', state: 'FL', zip: '33458', status: 'archived', visited: '2026-12-10', archivedAt: '2026-12-10T15:00:00.000Z' }
    ];
    const initFor = (theme, lang = 'en') => ({ fn: ([vs, th, lg]) => { if (!sessionStorage.getItem('seeded17')) { localStorage.setItem('route-visits', JSON.stringify(vs)); sessionStorage.setItem('seeded17', '1'); } localStorage.setItem('route-settings', JSON.stringify({ lang: lg, theme: th })); }, arg: [visits, theme, lang] });
    const noteOf = async (page, id) => (JSON.parse(await ls(page, 'route-visits')).find(v => v.id === id) || {}).note;
    const isOpen = (page, id) => page.$eval('.vrow[data-id="' + id + '"] .xaddr', el => el.classList.contains('open') && el.getBoundingClientRect().height > 10);
    async function tap(page, cdp, sel) {
      const b = await page.locator(sel).boundingBox();
      const x = b.x + Math.min(30, b.width / 2), y = b.y + b.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await sleep(60);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(450);
    }
    const shotNoToast = async (page, name) => { await page.screenshot({ path: path.join(PREVIEW, name) }); };

    // ---------- notes card, dark ----------
    {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, init: initFor('dark') });
      const cdp = await ctx.newCDPSession(page);
      await go(page, 'go-planner'); await sleep(2500);
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(300);
      await tap(page, cdp, '#active-list .vrow[data-id="n1"] b');
      const ta = page.locator('textarea.xnote[data-note-for="n1"]');
      check('v1.7: tapping a client opens the bigger card with a notes box prefilled with the existing visit note', (await isOpen(page, 'n1')) && await ta.isVisible() && (await ta.inputValue()) === 'Gate code 4412');
      const size = await page.evaluate(() => { const box = document.querySelector('.vrow[data-id="n1"] .xaddr-in').getBoundingClientRect(); const row = document.querySelector('.vrow[data-id="n2"]').getBoundingClientRect(); return { h: box.height, rowH: row.height, w: box.width }; });
      check('v1.7: the open card is bigger than a collapsed row', size.h > size.rowH, JSON.stringify(size));
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(300);
      await shotNoToast(page, 'notes-card-dark.png');

      // typing in the box does not collapse the card
      await ta.click(); await page.keyboard.press('End'); await ta.type(' / Try to visit on December 19', { delay: 10 }); await sleep(200);
      check('v1.7: tapping and typing in the notes box keeps the card open', await isOpen(page, 'n1'));
      check('v1.7: unsaved typing in an open card counts as busy for auto-update', await page.evaluate(() => window.__rt.hasUnsavedWork()));
      // tap the name again -> collapse + save
      await tap(page, cdp, '#active-list .vrow[data-id="n1"] b');
      const saved1 = await noteOf(page, 'n1');
      check('v1.7: tapping the name again closes the card and saves the note', !(await isOpen(page, 'n1')) && saved1 === 'Gate code 4412 / Try to visit on December 19', saved1);
      const rowNote = await page.$eval('.vrow[data-id="n1"] .txt .sub .note', e => e.textContent).catch(() => '');
      check('v1.7: the saved note shows on the collapsed Active row', rowNote === saved1, rowNote);
      check('v1.7: after saving, the auto-update busy check is clear again', !(await page.evaluate(() => window.__rt.noteBoxesDirty())));
      await page.reload(); await sleep(400); await go(page, 'go-planner'); await sleep(800);
      check('v1.7: the note is still there after reopening the app', (await noteOf(page, 'n1')) === saved1);

      // Saved confirmation visible
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(200);
      await tap(page, cdp, '#active-list .vrow[data-id="n2"] b');
      await page.fill('textarea.xnote[data-note-for="n2"]', 'Try to visit on December 19');
      await tap(page, cdp, '#active-list .vrow[data-id="n2"] b');
      // reopen to see the Saved mark? it shows on the card that was saved; re-open and blur instead
      await tap(page, cdp, '#active-list .vrow[data-id="n2"] b');
      check('v1.7: reopening shows the saved note', (await page.inputValue('textarea.xnote[data-note-for="n2"]')) === 'Try to visit on December 19');
      await page.click('textarea.xnote[data-note-for="n2"]'); await page.keyboard.type(' afternoon', { delay: 10 });
      await page.$eval('textarea.xnote[data-note-for="n2"]', el => el.blur()); await sleep(250);
      const mark = await page.$eval('.vrow[data-id="n2"] .xa-saved', e => ({ text: e.textContent, shown: e.classList.contains('show') }));
      check('v1.7: leaving the notes box (blur) saves and shows "Saved"', (await noteOf(page, 'n2')) === 'Try to visit on December 19 afternoon' && mark.shown && /Saved/.test(mark.text), JSON.stringify(mark));
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(200);
      await shotNoToast(page, 'notes-saved-dark.png');

      // switching to another card saves the previous one
      await page.fill('textarea.xnote[data-note-for="n2"]', 'Note B');
      await tap(page, cdp, '#active-list .vrow[data-id="n3"] b');
      check('v1.7: opening another card saves the note typed in the previous card', (await noteOf(page, 'n2')) === 'Note B' && (await isOpen(page, 'n3')));

      // pagehide / hidden saves
      await page.fill('textarea.xnote[data-note-for="n3"]', 'Note C');
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await sleep(150);
      check('v1.7: pagehide saves an open note', (await noteOf(page, 'n3')) === 'Note C');

      // navigation saves
      await page.fill('textarea.xnote[data-note-for="n3"]', 'Note D');
      await page.click('#view-archive-btn'); await sleep(500);
      check('v1.7: navigating to the Archive saves an open note', (await noteOf(page, 'n3')) === 'Note D', await noteOf(page, 'n3'));
      await page.goBack(); await sleep(500);

      // long-press on the notes box does not archive
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(200);
      const tb = await page.locator('textarea.xnote[data-note-for="n3"]').boundingBox();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tb.x + 30, y: tb.y + 20 }] });
      await sleep(800);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(300);
      check('v1.7: press and hold inside the notes box does not open Archive', !(await page.isVisible('#menu')));
      // long-press on the name still archives
      const nb = await page.locator('#active-list .vrow[data-id="n3"] b').boundingBox();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: nb.x + 10, y: nb.y + nb.height / 2 }] });
      await sleep(800);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(300);
      const lp = await page.$$eval('#menu:not(.hidden) button', e => e.map(x => x.textContent));
      check('v1.7: long-press on the name still shows Archive', lp.join() === 'Archive', lp.join(','));
      await page.keyboard.press('Escape'); await page.mouse.click(5, 400); await sleep(200);

      // Pending rows: notes box too
      await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(200);
      await tap(page, cdp, '#pending-list .vrow[data-id="p1"] b');
      const pta = page.locator('textarea.xnote[data-note-for="p1"]');
      check('v1.7: Pending card opens with its notes box prefilled', (await isOpen(page, 'p1')) && (await pta.inputValue()) === 'Ring the side bell');
      await pta.fill('Ring the side bell, dog in yard');
      await tap(page, cdp, '#pending-list .vrow[data-id="p1"] b');
      check('v1.7: closing a Pending card saves its note', !(await isOpen(page, 'p1')) && (await noteOf(page, 'p1')) === 'Ring the side bell, dog in yard', await noteOf(page, 'p1'));

      // drag still works with cards
      await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(200);
      const act0 = await page.$$eval('#active-list .vrow', r => r.length);
      const h = await page.locator('#pending-list .vrow[data-id="p2"] .handle').boundingBox();
      const t = await page.locator('#active-list').boundingBox();
      const hx = h.x + h.width / 2, hy = h.y + h.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: hx, y: hy }] });
      for (let i = 1; i <= 16; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: hx, y: hy + (t.y + 10 - hy) * i / 16 }] }); await sleep(30); }
      await sleep(150);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
      check('v1.7: drag from Pending into Active still works', (await page.$$eval('#active-list .vrow', r => r.length)) === act0 + 1);

      // note stays with the visit into the Archive
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(200);
      await page.click('#active-list .vrow[data-id="n2"] [data-menu]'); await page.click('#menu button:has-text("Archive")'); await sleep(400);
      await page.click('#view-archive-btn'); await sleep(500);
      const archTxt = await page.textContent('#archive-list');
      check('v1.7: the visit note travels with the visit to the Archive', /Note B/.test(archTxt));
      const ups = sheetLog.filter(x => x.action === 'upsert');
      check('v1.7: visit notes are not written to the client sheet', ups.every(x => !x.client || x.client.notes === undefined), `${ups.length} upserts`);
      await ctx.close();
    }

    // ---------- notes card, light + gutter screenshots; gutter checks at 360 / 390 / 412 ----------
    {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, init: initFor('light') });
      const cdp = await ctx.newCDPSession(page);
      await go(page, 'go-planner'); await sleep(2500);
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(300);
      await tap(page, cdp, '#active-list .vrow[data-id="n1"] b');
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(300);
      await shotNoToast(page, 'notes-card-light.png');
      await page.click('textarea.xnote[data-note-for="n1"]'); await page.keyboard.press('End'); await page.keyboard.type(' / Dec 19', { delay: 10 });
      await page.$eval('textarea.xnote[data-note-for="n1"]', el => el.blur()); await sleep(250);
      await shotNoToast(page, 'notes-saved-light.png');
      await tap(page, cdp, '#active-list .vrow[data-id="n1"] b');
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      await shotNoToast(page, 'gutter-planner-light.png');
      await home(page); await sleep(400);
      await shotNoToast(page, 'gutter-home-light.png');
      await ctx.close();
    }
    {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, init: initFor('dark') });
      await sleep(300);
      await shotNoToast(page, 'gutter-home-dark.png');
      await go(page, 'go-planner'); await sleep(2500);
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      await shotNoToast(page, 'gutter-planner-dark.png');
      await page.evaluate(() => document.getElementById('route-btn').scrollIntoView({ block: 'center' })); await sleep(300);
      await shotNoToast(page, 'gutter-planner-bottom-dark.png');
      await ctx.close();
    }
    for (const w of [360, 390, 412]) {
      const { ctx, page } = await newPage({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, init: initFor('dark') });
      // start screen: nothing tappable in the right strip
      const startHit = await page.evaluate(() => {
        const bad = [];
        for (let y = 10; y < innerHeight; y += 20) { const el = document.elementFromPoint(innerWidth - 15, y); if (el && el.closest('button, a, input, textarea, select')) bad.push(el.tagName); }
        const btns = Array.from(document.querySelectorAll('#start .big, #start .gear')).map(b => b.getBoundingClientRect());
        return { bad, maxRight: Math.max(...btns.map(r => r.right)), limit: innerWidth - 30, minW: Math.min(...btns.map(r => r.width)) };
      });
      check(`v1.7 ${w}px start screen: right 30px strip has nothing tappable and buttons end before it`, startHit.bad.length === 0 && startHit.maxRight <= startHit.limit + 0.5, JSON.stringify(startHit));
      await go(page, 'go-planner'); await sleep(2500);
      const g = await page.evaluate(() => {
        const limit = innerWidth - 30, bad = [], tooFar = [];
        for (let y = 5; y < innerHeight; y += 12) {
          const el = document.elementFromPoint(innerWidth - 15, y);
          if (el && (el.closest('button, a, input, textarea, select, .handle, .leaflet-container') )) bad.push((el.className || el.tagName) + '@' + y);
        }
        document.querySelectorAll('#view-planner button, #view-planner input, #view-planner .handle, #view-planner a, #map, header button').forEach(el => {
          const r = el.getBoundingClientRect(); if (r.width && r.right > limit + 0.5) tooFar.push((el.id || el.className) + ':' + Math.round(r.right));
        });
        const handles = Array.from(document.querySelectorAll('.vrow .handle')).map(h => Math.round(h.getBoundingClientRect().width));
        const cards = Array.from(document.querySelectorAll('#view-planner .s')).map(c => Math.round(c.getBoundingClientRect().right));
        const rows = Array.from(document.querySelectorAll('#active-list .vrow')).map(r => { const b = s => { const e = r.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const t = b('.txt'); return { txt: Math.round(t.width), h: Math.round(r.getBoundingClientRect().height) }; });
        return { bad, tooFar, handles, cards, rows, padRight: getComputedStyle(document.body).paddingRight, scrollW: document.documentElement.scrollWidth, vw: innerWidth, mapRight: Math.round(document.getElementById('map').getBoundingClientRect().right), limit };
      });
      check(`v1.7 ${w}px planner: right strip (30px) has no tappable elements, including the map`, g.bad.length === 0 && g.padRight === '30px', JSON.stringify({ bad: g.bad, padRight: g.padRight }));
      check(`v1.7 ${w}px planner: buttons, fields, handles, map and cards all end before the strip; no sideways scroll`, g.tooFar.length === 0 && g.mapRight <= g.limit + 0.5 && g.scrollW <= g.vw, JSON.stringify({ tooFar: g.tooFar, mapRight: g.mapRight, limit: g.limit, scrollW: g.scrollW }));
      check(`v1.7 ${w}px planner: drag handles stay wide enough (>=44px) and the name area is not cramped`, g.handles.every(x => x >= 44) && g.rows.every(r => r.txt >= 44), JSON.stringify({ handles: g.handles, rows: g.rows }));
      await home(page); await go(page, 'go-settings'); await sleep(300);
      const st = await page.evaluate(() => { const limit = innerWidth - 30; return Array.from(document.querySelectorAll('#view-settings input, #view-settings button')).map(e => e.getBoundingClientRect().right).filter(r => r > limit + 0.5).length; });
      await home(page); await go(page, 'go-archive'); await sleep(300);
      const ar = await page.evaluate(() => { const limit = innerWidth - 30; return Array.from(document.querySelectorAll('#view-archive input, #view-archive button')).map(e => e.getBoundingClientRect().right).filter(r => r > limit + 0.5).length; });
      check(`v1.7 ${w}px Settings and Archive: controls end before the right strip`, st === 0 && ar === 0, `settings=${st} archive=${ar}`);
      await ctx.close();
    }

    // ---------- Google Voice text ----------
    {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, init: initFor('dark') });
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://127.0.0.1:8820' }).catch(() => {});
      await ctx.route('https://voice.google.com/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>voice stub</p>' }));
      await go(page, 'go-planner'); await sleep(1500);
      const urls = await page.evaluate(() => ({ sms: window.__rt.voiceSmsUrl('(561) 555-1001'), intent: window.__rt.voiceSmsIntentUrl('(561) 555-1001'), call: window.__rt.voiceIntentUrl ? window.__rt.voiceIntentUrl('(561) 555-1001') : null }));
      check('v1.8: on Android the Google Voice text link is an intent aimed at the Voice app for /mobileapp/open, not /messages or smsto', urls.sms === 'intent://voice.google.com/mobileapp/open#Intent;scheme=https;action=android.intent.action.VIEW;package=com.google.android.apps.googlevoice;S.browser_fallback_url=https%3A%2F%2Fvoice.google.com%2Fmobileapp%2Fopen;end', JSON.stringify(urls));
      await page.evaluate(() => document.getElementById('active-section').scrollIntoView({ block: 'start' })); await sleep(200);
      await page.click('#active-list .vrow[data-id="n1"] [data-sms]'); await sleep(300);
      const href = await page.getAttribute('#sms-voice', 'href');
      check('v1.7: the Google Voice choice in the text chooser points to the Voice app /mobileapp/open intent (v1.8)', href === 'intent://voice.google.com/mobileapp/open#Intent;scheme=https;action=android.intent.action.VIEW;package=com.google.android.apps.googlevoice;S.browser_fallback_url=https%3A%2F%2Fvoice.google.com%2Fmobileapp%2Fopen;end', href);
      await shotNoToast(page, 'text-chooser-dark.png');
      await page.click('#sms-voice'); await sleep(800);
      await page.goBack().catch(() => {}); await sleep(500);
      const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
      check('v1.7: choosing Google Voice copies the number to the clipboard', clip === '+15615551001', `clip=${clip}`);
      await ctx.close();
    }
    check('v1.7 screenshots were written', ['notes-card-dark.png', 'notes-card-light.png', 'notes-saved-dark.png', 'notes-saved-light.png', 'gutter-planner-dark.png', 'gutter-planner-light.png'].every(f => fs.existsSync(path.join(PREVIEW, f))));
  }


  /* ===== v1.9 preview: Archive All, Save to Cloud, Load Cloud Visits, Sync from Cloud ===== */
  {
    const PREVIEW = process.env.PREVIEW_V19 || '/workspace/artistry-route-preview/v1.9';
    fs.mkdirSync(PREVIEW, { recursive: true });
    const visits = [
      { id: 'p1', name: 'Pending Paula', street: '250 Lighthouse Dr', city: 'Jupiter', state: 'FL', zip: '33458', phone: '5615551005', note: 'Ring the side bell', status: 'pending' },
      { id: 'p2', name: 'Pending Pete', street: '12 Palm Way', city: 'Tequesta', state: 'FL', zip: '33469', phone: '', note: '', status: 'pending' },
      { id: 'n1', name: 'Maria Alvarez', street: '137 Oak St', city: 'Palm Beach Gardens', state: 'FL', zip: '33410', phone: '(561) 555-1001', note: 'Gate code 4412', status: 'active', clientId: 'C-0001' },
      { id: 'n2', name: 'Mike Bergeron', street: '67 West Palm Ave', city: 'Lake Worth', state: 'FL', zip: '33467', phone: '5615551002', note: '', status: 'active' },
      { id: 'n3', name: 'Street Only Sam', street: 'Hood Road', city: 'Palm Beach Gardens', state: 'FL', zip: '33418', phone: '5615551004', note: 'Call first', status: 'active' },
      { id: 'a1', name: 'Archived Andy', street: '88 Palm Way', city: 'Jupiter', state: 'FL', zip: '33458', note: 'Old note', status: 'archived', visited: '2026-12-10', archivedAt: '2026-12-10T15:00:00.000Z' }
    ];
    const initFor = (vs, conn) => ({ fn: ([v, c, u, k]) => { if (!sessionStorage.getItem('seeded19')) { localStorage.setItem('route-visits', JSON.stringify(v)); sessionStorage.setItem('seeded19', '1'); } localStorage.setItem('route-settings', JSON.stringify({ lang: 'en', theme: 'dark' })); if (c) localStorage.setItem('artistry-suite-connection', JSON.stringify({ url: u, key: k })); }, arg: [vs, conn, MOCK_URL, KEY] });
    const V = async page => JSON.parse(await ls(page, 'route-visits') || '[]');
    const ids = (list, st) => list.filter(v => v.status === st).map(v => v.id).join(',');
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
    const shotTo = async (page, name) => { await page.evaluate(() => document.getElementById('toast').classList.remove('show')); await sleep(250); await page.screenshot({ path: path.join(PREVIEW, name) }); };
    const clientsBefore = JSON.stringify(env.grid);

    // start screen
    {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, init: initFor(visits, true) });
      check('v1.9: start screen shows a Sync from Cloud button with a cloud icon', await page.isVisible('#go-sync') && (await page.textContent('#go-sync')).trim() === 'Sync from Cloud' && (await page.$('#go-sync svg')) !== null);
      const order = await page.$$eval('.start-btns button', bs => bs.map(b => b.id).join(','));
      check('v1.9: Sync from Cloud sits with Route Planner, Archive and Settings on the start screen', order === 'go-planner,go-archive,go-settings,go-sync', order);
      await shotTo(page, 'start-screen.png');
      await go(page, 'go-planner'); await sleep(1500);
      check('v1.9: Archive All Pending and Archive All Active buttons are shown and enabled when the lists have visits', await page.isVisible('#archive-all-pending') && await page.isVisible('#archive-all-active') && !(await page.isDisabled('#archive-all-pending')) && !(await page.isDisabled('#archive-all-active')));
      await page.evaluate(() => document.getElementById('pending-section').scrollIntoView({ block: 'start' })); await sleep(300);
      await shotTo(page, 'archive-all-buttons.png');
      const bottom = await page.evaluate(() => { const m = document.getElementById('map-section'), c = document.getElementById('cloud-section'); const s = document.getElementById('cloud-save-btn'), l = document.getElementById('cloud-load-btn'); return { afterMap: !!(m.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING), lastSection: c.parentElement.lastElementChild === c || c.nextElementSibling === null, saveAboveLoad: s.getBoundingClientRect().bottom <= l.getBoundingClientRect().top + 1, icon: !!s.querySelector('svg'), saveText: s.textContent.trim(), loadText: l.textContent.trim(), right: Math.max(s.getBoundingClientRect().right, l.getBoundingClientRect().right), limit: innerWidth - 30 }; });
      check('v1.9: Save to Cloud (with cloud icon) is at the very bottom of the planner, with Load Cloud Visits directly underneath, clear of the right strip', bottom.afterMap && bottom.saveAboveLoad && bottom.icon && bottom.saveText === 'Save to Cloud' && bottom.loadText === 'Load Cloud Visits' && bottom.right <= bottom.limit + 0.5, JSON.stringify(bottom));
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(400);
      await shotTo(page, 'cloud-buttons.png');
      await go(page, 'home-btn'); await go(page, 'go-settings');
      await page.click('[data-setting="lang"][data-value="es"]'); await sleep(300);
      await go(page, 'home-btn'); await sleep(400);
      const esStart = (await page.textContent('#go-sync')).trim();
      await go(page, 'go-planner'); await sleep(800);
      const es = await page.evaluate(() => ['go-sync', 'archive-all-pending', 'archive-all-active', 'cloud-save-btn', 'cloud-load-btn'].map(id => document.getElementById(id).textContent.trim()).join(' | '));
      check('v1.9: new buttons are translated in Spanish', es.replace(/^[^|]*\|/, esStart + ' |') === 'Sincronizar desde la Nube | Archivar Todas las Pendientes | Archivar Todas las Activas | Guardar en la Nube | Cargar Visitas de la Nube', es);
      await ctx.close();
    }

    // Archive All
    {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, init: initFor(visits, true) });
      const dialogs = []; let accept = false;
      await page.evaluate(() => { window.__confirms = []; window.__accept = false; window.confirm = m => { window.__confirms.push(m); return window.__accept; }; });
      const readDialogs = async () => { const d = await page.evaluate(() => window.__confirms); dialogs.splice(0, dialogs.length, ...d); };
      const setAccept = a => page.evaluate(a => { window.__accept = a; }, a);
      await go(page, 'go-planner'); await sleep(1500);
      // type a note in an open card, then archive all active: the note must be saved first
      await page.click('#active-list .vrow[data-id="n2"] b'); await sleep(400);
      await page.fill('textarea.xnote[data-note-for="n2"]', 'Dog in yard');
      await setAccept(false);
      await page.click('#archive-all-active'); await sleep(400);
      let v = await V(page);
      check('v1.9: Archive All Active asks "Archive all 3 Active visits?" and cancelling changes nothing', (await readDialogs(), dialogs[0]) === 'Archive all 3 Active visits?' && ids(v, 'active') === 'n1,n2,n3', dialogs.join(' / '));
      await setAccept(true);
      await page.click('#archive-all-active'); await sleep(600);
      v = await V(page);
      const arch = v.filter(x => x.status === 'archived');
      check('v1.9: confirming archives every Active visit with today\'s visited date and archivedAt, keeping notes (including the unsaved one)', ids(v, 'active') === '' && ['n1', 'n2', 'n3'].every(id => { const x = v.find(y => y.id === id); return x && x.status === 'archived' && x.visited === today && !!x.archivedAt; }) && v.find(x => x.id === 'n2').note === 'Dog in yard' && v.find(x => x.id === 'n1').note === 'Gate code 4412' && v.find(x => x.id === 'a1').visited === '2026-12-10', JSON.stringify(arch.map(x => [x.id, x.visited, x.note])));
      check('v1.9: Archive All Active leaves Pending untouched and shows a toast', ids(v, 'pending') === 'p1,p2' && /Archived 3 active visits/.test(await page.textContent('#toast')), await page.textContent('#toast'));
      check('v1.9: Archive All Active is disabled once Active is empty', await page.isDisabled('#archive-all-active'));
      await page.click('#archive-all-pending'); await sleep(600);
      v = await V(page);
      check('v1.9: Archive All Pending asks "Archive all 2 Pending visits?" and archives them with notes kept', (await readDialogs(), dialogs[dialogs.length - 1]) === 'Archive all 2 Pending visits?' && ids(v, 'pending') === '' && v.find(x => x.id === 'p1').status === 'archived' && v.find(x => x.id === 'p1').note === 'Ring the side bell' && v.filter(x => x.status === 'archived').length === 6 && /Archived 2 pending visits/.test(await page.textContent('#toast')), dialogs.join(' / '));
      check('v1.9: Archive All Pending is disabled once Pending is empty', await page.isDisabled('#archive-all-pending'));
      await ctx.close();
    }

    // Save to Cloud
    {
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, init: initFor(visits, true) });
      await go(page, 'go-planner'); await sleep(1500);
      await page.click('#active-list .vrow[data-id="n2"] b'); await sleep(400);
      await page.fill('textarea.xnote[data-note-for="n2"]', 'Side gate');
      const n0 = sheetLog.length;
      await page.click('#cloud-save-btn'); await sleep(1500);
      const posts = sheetLog.slice(n0).filter(x => x.method === 'POST');
      const b = posts[0] && posts[0].body;
      const sent = b && Array.isArray(b.visits) ? b.visits : [];
      check('v1.9: Save to Cloud sends one POST with text/plain and action saveRouteVisits, savedBy Route', posts.length === 1 && /^text\/plain/.test(posts[0].contentType) && b.action === 'saveRouteVisits' && b.savedBy === 'Route' && b.key === KEY, JSON.stringify(posts.map(x => [x.contentType, x.body && x.body.action])));
      check('v1.9: the cloud save includes Pending, Active and Archive in order, with the just-typed note saved first', sent.map(x => x.id).join(',') === 'p1,p2,n1,n2,n3,a1' && sent.find(x => x.id === 'n2').note === 'Side gate', sent.map(x => x.id).join(','));
      check('v1.9: no visit sent to the cloud carries a key field', sent.every(x => !('key' in x) && !('sheetKey' in x)));
      const tab = env.tab('Routes Visits') || [];
      check('v1.9: the mocked Routes Visits tab has the header and one row per visit, and no key anywhere in it', tab[0] && tab[0][0] === 'Status' && tab[0][13] === 'Record JSON' && tab.filter(r => r[0] === 'pending' || r[0] === 'active' || r[0] === 'archived').length === 6 && JSON.stringify(tab).indexOf(KEY) < 0, JSON.stringify(tab[0]));
      check('v1.9: success toast shows the counts', /Saved to cloud · 2 pending, 3 active, 1 archived/.test(await page.textContent('#toast')), await page.textContent('#toast'));
      check('v1.9: saving to the cloud did not change the Clients tab', JSON.stringify(env.grid) === clientsBefore);

      // error: old script
      cloudOldScript = true;
      await page.click('#cloud-save-btn'); await sleep(1200);
      check('v1.9: if the sheet script is the old one, Save to Cloud says the script needs the v1.9 update', /needs the v1.9 update/.test(await page.textContent('#toast')), await page.textContent('#toast'));
      await page.click('#cloud-load-btn'); await sleep(1200);
      check('v1.9: if the sheet script is the old one, Load Cloud Visits says the script needs the v1.9 update', /needs the v1.9 update/.test(await page.textContent('#toast')), await page.textContent('#toast'));
      cloudOldScript = false;
      offline = true;
      await page.click('#cloud-save-btn'); await sleep(1200);
      check('v1.9: offline, Save to Cloud shows a connection error', /Couldn't reach the cloud/.test(await page.textContent('#toast')), await page.textContent('#toast'));
      offline = false;
      check('v1.9: the Save button is enabled again after errors', !(await page.isDisabled('#cloud-save-btn')));
      await ctx.close();
    }
    // wrong key + not configured
    {
      const badConn = { fn: ([v, u]) => { if (!sessionStorage.getItem('seeded19')) { localStorage.setItem('route-visits', JSON.stringify(v)); sessionStorage.setItem('seeded19', '1'); } localStorage.setItem('artistry-suite-connection', JSON.stringify({ url: u, key: 'wrong-key' })); }, arg: [visits, MOCK_URL] };
      const { ctx, page } = await newPage({ init: badConn });
      await go(page, 'go-planner'); await sleep(1200);
      await page.click('#cloud-save-btn'); await sleep(1200);
      check('v1.9: a wrong key shows the key error on Save to Cloud', /rejected the key/.test(await page.textContent('#toast')), await page.textContent('#toast'));
      await ctx.close();
    }
    {
      const { ctx, page } = await newPage({ init: initFor(visits, false) });
      await page.evaluate(() => localStorage.removeItem('artistry-suite-connection'));
      await page.reload(); await sleep(600);
      await go(page, 'go-planner'); await sleep(1200);
      const n0 = sheetLog.length;
      await page.click('#cloud-save-btn'); await sleep(600);
      check('v1.9: without a connection, Save to Cloud points to Settings > Client list connection and sends nothing', /Settings > Client list connection/.test(await page.textContent('#toast')) && sheetLog.length === n0, await page.textContent('#toast'));
      await ctx.close();
    }

    // Load Cloud Visits on a "second device" with different local lists and its own archive
    {
      const local = [
        { id: 'lp1', name: 'Local Pending', street: '1 Oak St', city: 'Jupiter', state: 'FL', zip: '33458', status: 'pending' },
        { id: 'la1', name: 'Local Active', street: '2 Oak St', city: 'Jupiter', state: 'FL', zip: '33458', status: 'active' },
        { id: 'lz1', name: 'Local Archived', street: '3 Oak St', city: 'Jupiter', state: 'FL', zip: '33458', status: 'archived', visited: '2026-12-01', archivedAt: '2026-12-01T15:00:00.000Z' }
      ];
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, init: initFor(local, true) });
      const dialogs = []; let accept = false;
      await page.evaluate(() => { window.__confirms = []; window.__accept = false; window.confirm = m => { window.__confirms.push(m); return window.__accept; }; });
      const readDialogs = async () => { const d = await page.evaluate(() => window.__confirms); dialogs.splice(0, dialogs.length, ...d); };
      const setAccept = a => page.evaluate(a => { window.__accept = a; }, a);
      await go(page, 'go-planner'); await sleep(1200);
      await page.click('#cloud-load-btn'); await sleep(1500);
      let v = await V(page);
      await readDialogs(); const d0 = dialogs[0] || '';
      check('v1.9: Load Cloud Visits asks with cloud counts and the saved time in New York time', /^Load 2 pending and 3 active visits from the cloud \(saved \w{3} \d{1,2}, \d{4}, \d{1,2}:\d{2}\s?[AP]M ET\)\? This replaces your current Pending and Active lists on this device\. Your Archive stays untouched\.$/.test(d0), d0);
      check('v1.9: cancelling Load Cloud Visits leaves local visits untouched', ids(v, 'pending') === 'lp1' && ids(v, 'active') === 'la1' && ids(v, 'archived') === 'lz1', JSON.stringify(v.map(x => [x.id, x.status])));
      await setAccept(true);
      await page.click('#cloud-load-btn'); await sleep(2500);
      v = await V(page);
      check('v1.9: confirming replaces Pending and Active with the cloud ones in cloud order, notes and Client ID kept', ids(v, 'pending') === 'p1,p2' && ids(v, 'active') === 'n1,n2,n3' && v.find(x => x.id === 'p1').note === 'Ring the side bell' && v.find(x => x.id === 'n2').note === 'Side gate' && v.find(x => x.id === 'n1').clientId === 'C-0001', JSON.stringify(v.map(x => [x.id, x.status, x.note])));
      check('v1.9: loading keeps this device\'s Archive untouched', ids(v, 'archived') === 'lz1');
      check('v1.9: load toast shows counts', /Loaded from cloud · 2 pending, 3 active/.test(await page.textContent('#toast')), await page.textContent('#toast'));
      await sleep(3000); const located = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('route-geocode') || '{}')).filter(g => g && g.lat != null).length + JSON.parse(localStorage.getItem('route-visits')).filter(x => x.status === 'active' && x.lat != null).length);
      check('v1.9: loaded active visits get located on the map', located >= 1, 'located=' + located);
      await ctx.close();
    }

    // Start screen Sync from Cloud
    {
      const local = [
        { id: 'lp1', name: 'Local Pending', street: '1 Oak St', city: 'Jupiter', state: 'FL', zip: '33458', status: 'pending' },
        { id: 'lz1', name: 'Local Archived', street: '3 Oak St', city: 'Jupiter', state: 'FL', zip: '33458', status: 'archived', visited: '2026-12-01' }
      ];
      const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, init: initFor(local, true) });
      const dialogs = [];
      await page.evaluate(() => { window.__confirms = []; window.confirm = m => { window.__confirms.push(m); return true; }; });
      const readDialogs = async () => { const d = await page.evaluate(() => window.__confirms); dialogs.splice(0, dialogs.length, ...d); };
      await page.click('#go-sync'); await sleep(2500);
      const v = await V(page);
      check('v1.9: Sync from Cloud on the start screen asks the same confirmation', /^Load 2 pending and 3 active visits from the cloud/.test((await readDialogs(), dialogs[0]) || ''), dialogs[0]);
      check('v1.9: Sync from Cloud replaces Pending and Active, keeps the Archive, and opens the Route Planner', ids(v, 'pending') === 'p1,p2' && ids(v, 'active') === 'n1,n2,n3' && ids(v, 'archived') === 'lz1' && await page.isVisible('#view-planner') && !(await page.isVisible('#start')), JSON.stringify(v.map(x => [x.id, x.status])));
      await ctx.close();
    }

    // cloud with nothing pending/active must not wipe local lists
    {
      const r = env.post({ action: 'saveRouteVisits', key: KEY, visits: [{ id: 'zz', status: 'archived', name: 'Only archived' }] });
      const local = [{ id: 'lp1', name: 'Local Pending', street: '1 Oak St', city: 'Jupiter', state: 'FL', zip: '33458', status: 'pending' }];
      const { ctx, page } = await newPage({ init: initFor(local, true) });
      await page.evaluate(() => { window.__confirms = []; window.confirm = m => { window.__confirms.push(m); return true; }; });
      await go(page, 'go-planner'); await sleep(1200);
      await page.click('#cloud-load-btn'); await sleep(1500);
      const v = await V(page);
      check('v1.9: if the cloud has no Pending or Active visits, a friendly toast shows and local visits are not wiped', r.ok && (await page.evaluate(() => window.__confirms.length)) === 0 && ids(v, 'pending') === 'lp1' && /no saved Pending or Active/.test(await page.textContent('#toast')), await page.textContent('#toast'));
      await ctx.close();
    }
    check('v1.9: no request reached the real Apps Script', forbidden.length === 0, forbidden.join(','));
    check('v1.9 screenshots were written', ['start-screen.png', 'archive-all-buttons.png', 'cloud-buttons.png'].every(f => fs.existsSync(path.join(PREVIEW, f))));
  }

  /* ===== v1.10 preview: copyright footer and pop-up ===== */
  {
    const PREVIEW = process.env.PREVIEW_V110 || '/workspace/artistry-route-preview/v1.10';
    fs.mkdirSync(PREVIEW, { recursive: true });
    const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, init: { fn: () => localStorage.setItem('route-settings', JSON.stringify({ lang: 'en', theme: 'dark' })), arg: null } });
    await sleep(300);
    const layout = async () => page.evaluate(() => {
      const f = document.getElementById('copyright'), r = f.getBoundingClientRect(), cs = getComputedStyle(f), st = document.getElementById('start');
      const overlap = id => { const b = document.getElementById(id).getBoundingClientRect(); return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top; };
      return { text: f.textContent.trim(), lines: r.height, scroll: Math.max(document.documentElement.scrollHeight, st.scrollHeight), fits: f.scrollWidth <= f.clientWidth + 1, bottom: r.bottom, right: r.right, sync: overlap('go-sync'), hub: overlap('hub-btn'), align: cs.textAlign, size: parseFloat(cs.fontSize), pageScroll: window.scrollY };
    });
    const l = await layout();
    check('v1.10: start screen copyright footer is one small centered line, without scrolling or overlapping Sync from Cloud or Hub', l.text === '© 2026–2027 Artistry Pavers, L.L.C. All rights reserved.' && l.lines <= 16 && l.fits && l.align === 'center' && l.size <= 12 && l.scroll <= 844 && l.bottom <= 844 && l.right <= 360.5 && !l.sync && !l.hub, JSON.stringify(l));
    await page.screenshot({ path: path.join(PREVIEW, 'start-footer.png') });
    await page.click('#copyright'); await sleep(200);
    const pop = await page.evaluate(() => ({ open: !document.getElementById('copyright-overlay').classList.contains('hidden'), top: !!document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('#copyright-overlay'), text: document.getElementById('copyright-text').textContent.trim(), close: document.getElementById('copyright-close').textContent.trim() }));
    const license = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8').trim();
    await page.click('#copyright-close'); await sleep(150);
    const closed = await page.$eval('#copyright-overlay', e => e.classList.contains('hidden'));
    check('v1.10: tapping the copyright footer opens the full notice matching LICENSE, and Close closes it', pop.open && pop.top && pop.text === license && pop.close === 'Close' && closed, JSON.stringify(pop));
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, init: { fn: () => localStorage.setItem('route-settings', JSON.stringify({ lang: 'es', theme: 'dark' })), arg: null } });
    const footer = (await page.textContent('#copyright')).trim();
    await page.click('#copyright'); await sleep(200);
    const text = (await page.textContent('#copyright-text')).trim(), close = (await page.textContent('#copyright-close')).trim();
    const lines = await page.$eval('#copyright', f => ({ h: f.getBoundingClientRect().height, fits: f.scrollWidth <= f.clientWidth + 1 }));
    await page.click('#copyright-close');
    const license = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8').trim();
    const headers = ['app.js', 'sw.js', 'style.css', 'index.html'].every(f => fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').slice(0, 2).some(l => l.includes(license)));
    check('v1.10: Spanish copyright footer and pop-up, and LICENSE text in file headers', footer === '© 2026–2027 Artistry Pavers, L.L.C. Todos los derechos reservados.' && text.startsWith('Derechos de autor © 2026–2027') && close === 'Cerrar' && lines.h <= 16 && lines.fits && headers, JSON.stringify({ footer, close, lines, headers }));
    await ctx.close();
  }

  await browser.close(); server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'test-results.json'), JSON.stringify({ pass, fail, results }, null, 2));
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
