import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
const file = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
for (const w of [375, 1440]) {
  const p = await b.newPage({ viewport: { width: w, height: 812 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + file);
  const r = {};
  const m = async k => { r[k] = await p.evaluate(() => { const d = document.documentElement; const over = [...document.querySelectorAll('#app *')].filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed'; }).length; return d.scrollWidth + '/' + d.clientWidth + ' over=' + over; }); };
  // fresh install
  await m('leeg-home');
  await p.screenshot({ path: `${out}/edge-${w}-leeg.png` });
  for (const t of ['progress', 'history', 'more']) { await p.evaluate(t => { ui.tab = t; render(); }, t); await m('leeg-' + t); }
  // empty workout
  await p.evaluate(() => { ui.tab = 'home'; render(); startSession(null); });
  await m('lege-workout'); await p.screenshot({ path: `${out}/edge-${w}-legeworkout.png` });
  // long names + huge numbers
  await p.evaluate(() => { db.active = null; const t = db.templates[0]; t.name = 'Superlange templatenaam voor bovenlichaam zwaar'; const e = db.exercises[t.exIds[0]]; e.name = 'Extreem lange oefeningnaam met machine-instelling erbij'; e.setting = 'Pin 19, stoel 6, rugleuning 3'; save(); ui.screen = null; render(); });
  await m('lang-home'); await p.screenshot({ path: `${out}/edge-${w}-lang.png` });
  await p.evaluate(() => { startSession(db.templates[0]); const s = db.active.entries[0].sets[0]; s.w = 1234.5; s.r = 999; s.p = 99; s.done = true; save(); render(); });
  await m('lang-sessie'); await p.screenshot({ path: `${out}/edge-${w}-langsessie.png` });
  // finish empty -> toast, no crash
  await p.evaluate(() => { db.active.entries.forEach(e => e.sets.forEach(s => { s.w = null; s.r = null; s.done = false })); finishSession(); });
  r.toast = await p.locator('#toast').textContent();
  console.log(w, JSON.stringify(r), errs.length ? 'ERR ' + errs.join('|') : 'geen fouten');
  await p.close();
}
await b.close();
