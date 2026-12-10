/**
 * Short extra capture: the Hunter's Tag sheet with a Runner in range, and the Runner's "tagged" moment.
 *   npx tsx video/capture/capture-tag.ts [appUrl]   (needs `npm run dev`)
 * Two phones stand next to each other in a series-mode room (the host hunts first).
 */
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';

const APP = process.argv[2] ?? 'http://localhost:5173';
const OUT = 'video/public/ui';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const HOME = { latitude: 12.9763, longitude: 77.5929 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const phone = async (name: string, color: string) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, geolocation: HOME, permissions: ['geolocation'] });
  await ctx.addInitScript(([n, c]) => {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem('tr-profile-v1', JSON.stringify({ deviceId: 'tag-' + n.toLowerCase(), name: n, color: c, onboarded: true, xp: 900, streak: 3, lastPlayed: null, freezeWeek: null, matches: 5, totalM: 4000, quests: { date: today, items: [] } }));
    localStorage.setItem('tr-muted', '1');
  }, [name, color] as const);
  return ctx.newPage();
};

const asha = await phone('Asha', '#F43F5E');
const ben = await phone('Ben', '#FFB800');
await asha.goto(APP);
await sleep(1200);
await asha.getByRole('button', { name: /create a room/i }).click();
await asha.waitForSelector('.room-code');
const code = (await asha.textContent('.room-code'))!.trim();
await ben.goto(`${APP}/?room=${code}`);
await sleep(2500);
await asha.evaluate(() => (window as any).__trSend({ t: 'settings', settings: { mode: 'series', size: 'small', timeScale: 0.12 } }));
await asha.waitForFunction(() => /start the hunt/i.test(document.body.innerText), null, { timeout: 30000 });
await asha.getByRole('button', { name: /start the hunt/i }).click();
await sleep(1200);
for (const p of [asha, ben]) await p.getByRole('button', { name: /got it/i }).click().catch(() => {});
// Ben steps 8 m away so the sheet shows a distance
const pos = await ben.evaluate(() => (window as any).__trState().fix.pos);
await ben.evaluate((p) => (window as any).__trWalkTo({ lat: p.lat + 0.00007, lng: p.lng }), pos);
await asha.waitForFunction(() => (window as any).__trState()?.snap?.phase === 'playing', null, { timeout: 30000, polling: 200 });
await asha.waitForFunction(() => ((window as any).__trState()?.snap?.nearbyRunners ?? []).length > 0, null, { timeout: 20000, polling: 200 });
await sleep(1500);
await asha.getByRole('button', { name: /^tag$/i }).click({ force: true });
await sleep(1200);
await asha.screenshot({ path: `${OUT}/hunter-tag-sheet.png` });
console.log('saved hunter-tag-sheet');
await asha.getByRole('button', { name: /^Ben ·/ }).click({ force: true });
await sleep(400);
await ben.screenshot({ path: `${OUT}/runner-tagged.png` });
await sleep(500);
await asha.screenshot({ path: `${OUT}/hunter-tag-done.png` });
console.log('saved runner-tagged, hunter-tag-done');

const mf = JSON.parse(readFileSync(`${OUT}/manifest.json`, 'utf8'));
for (const n of ['hunter-tag-sheet', 'runner-tagged', 'hunter-tag-done']) mf[n] = { file: `ui/${n}.png`, who: n.startsWith('hunter') ? 'asha' : 'ben', at: 0, note: 'capture-tag.ts' };
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(mf, null, 2));
await browser.close();
