// Render Liftlog with fictional test data at 375 and 1440 px.
// Usage: node shoot.mjs <path-to-index.html> <outdir> [label]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const [, , file, outdir, label = 'shot'] = process.argv;
if (!file || !outdir) { console.error('usage: node shoot.mjs <index.html> <outdir> [label]'); process.exit(2); }
fs.mkdirSync(outdir, { recursive: true });

const fill = () => {
  // deterministic pseudo-random
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = new Date(); today.setHours(12);
  db.sessions = []; db.cardio = []; db.body = [];
  const tpls = db.templates;
  const base = {}; Object.keys(db.exercises).forEach(id => base[id] = 20 + Math.round(rnd() * 50));
  let k = 0;
  for (let back = 60; back >= 1; back--) {
    const d = new Date(today); d.setDate(d.getDate() - back);
    const dow = d.getDay();
    if (dow === 1 || dow === 3 || dow === 5) {
      const t = tpls[k++ % 2];
      const prog = (60 - back) / 60;
      const entries = t.exIds.map(ex => ({ ex, note: '', sets: [0, 1, 2].map(i => ({ w: Math.round((base[ex] * (1 + prog * 0.15)) * 2) / 2, r: 12 - i * 2 + Math.round(rnd() * 2), p: i === 2 ? 2 : 0, done: true })) }));
      db.sessions.push({ id: 's' + (1000 + back), date: iso(d), name: t.name, tplId: t.id, dur: 55 + Math.round(rnd() * 20), entries });
    }
    if (dow === 6) db.cardio.push({ id: 'c' + back, d: iso(d), type: 'Hardlopen', min: 25 + Math.round(rnd() * 15), km: 5, note: '' });
    db.body.push({ d: iso(d), w: Math.round((82 - (60 - back) * 0.03 + rnd() * 0.6) * 10) / 10, kcal: 2300 + Math.round(rnd() * 500) });
  }
  sortSessions(); save();
};

const screens = [
  ['home', () => { ui.tab = 'home'; ui.screen = null; render(); }],
  ['progress', () => { ui.tab = 'progress'; ui.screen = null; render(); }],
  ['history', () => { ui.tab = 'history'; ui.screen = null; render(); }],
  ['more', () => { ui.tab = 'more'; ui.screen = null; render(); }],
  ['session', () => { startSession(db.templates[0]); const a = db.active; a.entries[0].sets[0].w = 40; a.entries[0].sets[0].r = 12; a.entries[0].sets[0].done = true; save(); render(); }],
];

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const metrics = {};
for (const w of [375, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 375 ? 812 : 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(file));
  await page.evaluate(fill);
  for (const [name, fn] of screens) {
    await page.evaluate(`(${fn.toString()})()`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight }));
    metrics[`${w}-${name}`] = m;
    await page.screenshot({ path: path.join(outdir, `${label}-${w}-${name}.png`), fullPage: true });
  }
  if (errs.length) console.log('page errors', w, errs);
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(metrics));
