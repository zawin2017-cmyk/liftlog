import { chromium } from 'playwright-core';
import fs from 'node:fs';
const root = process.argv[2];
const svg = fs.readFileSync(root + '/icon.svg', 'utf8');
const font = f => 'data:font/woff2;base64,' + fs.readFileSync(root + '/fonts/' + f).toString('base64');
const b = await chromium.launch({ channel: 'chrome' });
async function shot(w, h, dpr, html, out) {
  const p = await b.newPage({ viewport: { width: Math.max(w, 800), height: Math.max(h, 800) }, deviceScaleFactor: dpr });
  await p.setContent(html.replace('<body style="', `<body style="width:${w}px;height:${h}px;`).replace('body{margin:0;height:100vh;', `body{margin:0;width:${w}px;height:${h}px;`));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out, clip: { x: 0, y: 0, width: w, height: h } }); await p.close();
}
const ff = `<style>@font-face{font-family:'Barlow Condensed';font-weight:800;src:url(${font('barlow-condensed-800.woff2')})}</style>`;
const iconHtml = s => `<html><head>${ff}</head><body style="margin:0;overflow:hidden"><div style="width:${s}px;height:${s}px">${svg.replace("<svg ", "<svg style=\"display:block;width:100%;height:100%\" ")}</div></body></html>`;
await shot(180, 180, 1, iconHtml(180), root + '/icon-180.png');
await shot(512, 512, 1, iconHtml(512), root + '/icon-512.png');
const splash = (w) => `<html><head>${ff}<style>@font-face{font-family:BC;font-weight:800;src:url(${font('barlow-condensed-800.woff2')})}
body{margin:0;height:100vh;background:#EBEDF0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}
.i{width:${Math.round(w*0.27)}px;height:${Math.round(w*0.27)}px;border-radius:${Math.round(w*0.27*0.225)}px;overflow:hidden}
.i svg{width:100%;height:100%;display:block}
b{font:800 ${Math.round(w*0.11)}px BC;color:#15171C;letter-spacing:-.005em}</style></head>
<body><div class="i">${svg}</div><b>Liftlog</b></body></html>`;
const sizes = [[440,956,3],[402,874,3],[430,932,3],[420,912,3],[393,852,3],[428,926,3],[390,844,3],[375,812,3],[414,896,2],[414,896,3],[360,780,3],[375,667,2]];
fs.mkdirSync(root + '/splash', { recursive: true });
const links = [];
for (const [w, h, d] of sizes) {
  const name = `splash/splash-${w*d}x${h*d}.png`;
  await shot(w, h, d, splash(w), root + '/' + name);
  links.push(`<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)" href="./${name}">`);
}
await b.close();
console.log(links.join('\n'));
