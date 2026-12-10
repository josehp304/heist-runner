/** Puts rendered stills (video/out/f-<frame>.png) in one 4-column grid for review: video/out/frames-grid.png */
import { chromium } from 'playwright-core';
import { readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const dir = resolve('video/out');
const files = readdirSync(dir).filter((f) => /^f-\d+\.png$/.test(f)).sort((a, b) => parseInt(a.slice(2)) - parseInt(b.slice(2)));
const html = `<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(4,480px);gap:6px;padding:6px;font:700 14px system-ui;color:#fff">${files
  .map((f) => `<div><img src="${f}" style="width:480px;display:block"><div>${f}</div></div>`)
  .join('')}</body>`;
writeFileSync(`${dir}/frames-grid.html`, html);
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage({ viewport: { width: 4 * 486 + 6, height: 300 } });
await p.goto('file:///' + `${dir}/frames-grid.html`.split('\\').join('/'));
await p.waitForLoadState('networkidle');
await p.screenshot({ path: `${dir}/frames-grid.png`, fullPage: true });
await b.close();
console.log(files.length, 'frames');
