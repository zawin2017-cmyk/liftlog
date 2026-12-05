// Functional test of Liftlog: session flow, swipe, undo, finish, migration from 5.1 data, offline + update notice.
// Usage: node flow.mjs <site-dir>
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const src = path.resolve(process.argv[2]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'liftlog-'));
fs.cpSync(src, dir, { recursive: true, filter: p => !p.includes('/.git') });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
let etagSalt = 'a';
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dir, p);
  if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  const body = fs.readFileSync(f);
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', etag: '"' + etagSalt + body.length + '"', 'cache-control': 'max-age=600' });
  res.end(body);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); };

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: false });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));

// --- 1. old 5.1 data: real-shaped db as stored by the live app ---
const old = JSON.parse(fs.readFileSync(new URL('./fixtures/db-5.1-fictief.json', import.meta.url)));
await page.addInitScript(d => { if (!localStorage.getItem('liftlog-v1')) localStorage.setItem('liftlog-v1', d); }, JSON.stringify(old));
await page.goto(base);
await page.waitForTimeout(800);
const before = await page.evaluate(() => ({ s: db.sessions.length, c: db.cardio.length, b: db.body.length, ex: Object.keys(db.exercises).length, v: db.v }));
check('5.1-data geladen zonder verlies', before.s === old.sessions.length && before.c === old.cardio.length && before.b === old.body.length && before.ex === Object.keys(old.exercises).length, JSON.stringify(before));
check('Volgende workout = Anterior (laatste was Posterior)', await page.locator('.next .nm').textContent() === 'Anterior');

// --- 2. session flow ---
await page.click('.next .go');
await page.waitForTimeout(200);
check('Sessie geopend', await page.locator('.shead .ttl').count() === 1);
const row = (ei, si) => page.locator(`#row-A-${ei}-${si}`);
// tap on empty set 1 of exercise 0: takes over grey values
const ph = await row(0, 0).locator('input.w').getAttribute('placeholder');
await row(0, 0).locator('.donebtn').click();
const s00 = await page.evaluate(() => db.active.entries[0].sets[0]);
check('Vinkje vult vorige keer in', s00.done && s00.w != null && s00.r > 0 && String(s00.w).replace('.', ',') === ph, JSON.stringify(s00) + ' ph=' + ph);
check('Rij toont gedaan', await row(0, 0).evaluate(e => e.classList.contains('done')));
check('Kop telt mee', (await page.locator('#smeta').textContent()).includes('1 van'), await page.locator('#smeta').textContent());
check('Voortgangsbalk loopt', await page.locator('#segs i').first().locator('b').evaluate(e => parseFloat(e.style.width) > 0));
// untick
await row(0, 0).locator('.donebtn').click();
check('Nogmaals tikken vinkt uit, waarden blijven', await page.evaluate(() => { const s = db.active.entries[0].sets[0]; return !s.done && s.w != null; }));
// typing auto-completes
await row(0, 1).locator('input.w').fill('60');
await row(0, 1).locator('input.r').fill('10');
check('Typen kg + reps vinkt af', await page.evaluate(() => db.active.entries[0].sets[1].done && db.active.entries[0].sets[1].w === 60));
// swipe left on set 3 (mouse pointer drag)
const box = await row(0, 2).boundingBox();
await page.mouse.move(box.x + box.width - 40, box.y + box.height / 2);
await page.mouse.down();
for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width - 40 - i * 22, box.y + box.height / 2);
await page.mouse.up();
await page.waitForTimeout(300);
check('Vegen opent de acties', await row(0, 2).evaluate(e => e.classList.contains('open')));
await row(0, 2).locator('.pwrap input').fill('2');
check('Partials opgeslagen en badge zichtbaar', await page.evaluate(() => db.active.entries[0].sets[2].p === 2) && await page.locator('#pb-A-0-2').isVisible());
const nSets = await page.evaluate(() => db.active.entries[0].sets.length);
await row(0, 2).locator('.delset').click();
await page.waitForTimeout(150);
check('Wis haalt set weg', await page.evaluate(n => db.active.entries[0].sets.length === n - 1, nSets));
check('Toast met ongedaan maken', await page.locator('#toast .tact').isVisible(), await page.evaluate(() => document.getElementById('toast').outerHTML + ' sets=' + db.active.entries[0].sets.length + ' open=' + document.querySelectorAll('.setrow.open').length));
await page.locator('#toast .tact').click({timeout:2000}).catch(()=>{});
await page.waitForTimeout(150);
check('Ongedaan maken zet set terug (met P)', await page.evaluate(n => db.active.entries[0].sets.length === n && db.active.entries[0].sets[2].p === 2, nSets));
// focus not lost when ticking: tick set 1 of exercise 1 and verify scroll position kept
await page.evaluate(() => window.scrollTo(0, 600));
await row(1, 0).scrollIntoViewIfNeeded();
const y0 = await page.evaluate(() => scrollY);
await row(1, 0).locator('.donebtn').click();
check('Afvinken houdt scrollpositie', Math.abs(await page.evaluate(() => scrollY) - y0) < 5);
// finish
await page.evaluate(() => window.scrollTo(0, 0));
await page.click('[data-a=finish]');
await page.waitForTimeout(400);
check('Afronden toont score', await page.locator('#modal.open .scorebig').count() === 1);
check('Sessie bewaard', await page.evaluate(n => db.sessions.length === n + 1 && db.active === null, before.s));
await page.click('#sheet [data-a=closeModal]', {timeout:3000});
check('Na Anterior is Posterior aan de beurt', await page.locator('.next .nm').textContent() === 'Posterior');

// --- 2b. regressions from review ---
// detail in history: tick fills from the session before that one, not from the newest
const det = await page.evaluate(() => {
  const idx = db.sessions.findIndex((s, i) => i > 4 && s.tplId === 'anterior');
  const ss = db.sessions[idx]; const ex = ss.entries[0].ex;
  const h = exHistory(ex, idx); const exp = h[h.length - 1].sets[0];
  const st = ss.entries[0].sets[0]; st.w = null; st.r = null; st.done = false; save();
  openSessionDetail(ss.id); return { id: ss.id, exp };
});
await page.locator(`#row-${det.id}-0-0 .donebtn`).click();
const got = await page.evaluate(id => db.sessions.find(s => s.id === id).entries[0].sets[0], det.id);
check('Detail Historie: vinkje neemt de sessie daarvoor over', got.w === det.exp.w && got.r === det.exp.r, JSON.stringify({ got, exp: det.exp }));
await page.evaluate(() => closeModal());
// unticked set does not count and is not saved
await page.evaluate(() => { db.active = null; startSession(db.templates[0]); db.active.entries.forEach(e => { while (e.sets.length < 2) e.sets.push(newSetRow()); }); save(); render(); });
await page.locator('#row-A-0-0 .donebtn').click();
await page.locator('#row-A-0-1 .donebtn').click();
await page.locator('#row-A-0-1 .donebtn').click();
const vols = await page.evaluate(() => { const a = activeStats(); return { done: a.done, vol: a.vol, one: setVol(db.active.entries[0].sets[0]) }; });
check('Uitgevinkte set telt niet mee in volume', vols.done === 1 && Math.abs(vols.vol - vols.one) < 0.01, JSON.stringify(vols));
// undo after removing another exercise: no wrong exercise, clear message
await page.locator('#row-A-1-0 .donebtn').click();
const n1 = await page.evaluate(() => db.active.entries[1].sets.length);
await page.evaluate(() => { const en = db.active.entries[1]; const el = document.querySelector('#row-A-1-0 .delset'); el.click(); });
await page.evaluate(() => { db.active.entries.splice(0, 1); save(); render(); });
await page.locator('#toast .tact').click({ timeout: 2000 }).catch(() => {});
const after = await page.evaluate(() => db.active.entries[0].sets.length);
check('Ongedaan maken vindt de oefening ook na verschuiven', after === n1, after + ' vs ' + n1);
await page.evaluate(() => { db.active = null; save(); ui.screen = null; render(); });

// --- 3. tabs ---
for (const t of ['progress', 'history', 'more', 'home']) {
  await page.click(`#tabbar [data-id=${t}]`); await page.waitForTimeout(150);
  const m = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  check('Tab ' + t + ' zonder horizontale scroll', m[0] === m[1], m.join('/'));
}

// --- 4. service worker: offline + update notice ---
await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 8000 }).catch(() => {});
check('Service worker actief', await page.evaluate(() => !!navigator.serviceWorker.controller));
const cacheNames = await page.evaluate(() => caches.keys());
const swSrc = fs.readFileSync(path.join(src, 'sw.js'), 'utf8');
const appV = (fs.readFileSync(path.join(src, 'index.html'), 'utf8').match(/const APP_V='([\d.]+)'/) || [])[1];
check('Versie index.html gelijk aan cachenaam sw.js', swSrc.includes(`const C = 'liftlog-${appV}'`), appV + ' / ' + cacheNames);
await ctx.setOffline(true);
const t0 = Date.now();
await page.reload();
await page.waitForSelector('.next .nm', { timeout: 5000 }).catch(() => {});
check('Opent offline uit cache', await page.locator('.next .nm').count() === 1, (Date.now() - t0) + ' ms');
check('Lettertype offline geladen', await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('800 40px "Barlow Condensed"'); }));
await ctx.setOffline(false);
// new version on the server -> notice
fs.appendFileSync(path.join(dir, 'index.html'), '\n<!-- update -->');
etagSalt = 'b';
await page.reload();
await page.waitForSelector('#toast.show .tact', { timeout: 6000 }).catch(() => {});
check('Melding "Nieuwe versie klaar" verschijnt', (await page.locator('#toast.show').textContent().catch(() => '')).includes('Nieuwe versie'));
await page.locator('#toast .tact').click().catch(() => {});
await page.waitForTimeout(800);
check('Na laden draait de nieuwe versie', await page.evaluate(() => new XMLSerializer().serializeToString(document).includes('<!-- update -->')));

check('Geen JS-fouten', errors.length === 0, errors.join(' | '));
await browser.close();
srv.close();
fs.rmSync(dir, { recursive: true, force: true });
for (const r of results) console.log((r.ok ? 'OK  ' : 'FOUT') + ' ' + r.name + (r.info && !r.ok ? '  [' + r.info + ']' : ''));
const bad = results.filter(r => !r.ok).length;
console.log(bad ? bad + ' fout(en)' : 'alles groen (' + results.length + ')');
process.exit(bad ? 1 : 0);
