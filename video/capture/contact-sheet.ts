/** Renders labelled thumbnail grids of video/public/ui/*.png for quick review: video/out/contact-*.png */
import { chromium } from 'playwright-core';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const dir = resolve('video/public/ui');
mkdirSync('video/out', { recursive: true });
const all = readdirSync(dir).filter((f) => f.endsWith('.png'));
const phones = all.filter((f) => !f.startsWith('tv-') && f !== 'share-card.png');
const wide = all.filter((f) => f.startsWith('tv-') || f === 'share-card.png');
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const sheet = async (files: string[], w: number, name: string, cols: number) => {
  const p = await b.newPage({ viewport: { width: cols * (w + 16) + 16, height: 400 } });
  const url = (f: string) => 'file:///' + (dir + '/' + f).split('\\').join('/');
  const html = `<body style="margin:0;background:#111;font:600 13px system-ui;color:#fff;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:16px;padding:16px">${files
    .map((f) => `<div><img src="${url(f)}" style="width:${w}px;display:block;border-radius:8px"><div style="padding-top:4px">${f}</div></div>`)
    .join('')}</body>`;
  const file = resolve(`video/out/${name}.html`);
  writeFileSync(file, html);
  await p.goto('file:///' + file.split('\\').join('/'));
  await p.waitForLoadState('networkidle');
  await p.screenshot({ path: `video/out/${name}.png`, fullPage: true });
};
await sheet(phones.slice(0, 16), 200, 'contact-1', 8);
await sheet(phones.slice(16), 200, 'contact-2', 8);
await sheet(wide, 420, 'contact-tv', 3);
await b.close();
console.log(phones.length, 'phone,', wide.length, 'wide');
