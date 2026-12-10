/**
 * Plays a scripted Heist with three headless phones + a TV and saves screenshots/heist-*.png:
 * lobby, how-to-play, roles, objectives, crack hold, Hunter alert, bag carrier, a catch, the reboot, banking,
 * results. Needs `npm run dev`. Uses the dev-only hooks __trSend / __trState / __trWalkTo.
 *   npx tsx scripts/heist-shots.ts [appUrl=http://localhost:5173]
 */
import { chromium, type Browser, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import type { Snapshot } from '../shared/src/types';
import type { LatLng } from '../shared/src/geo';

const APP = process.argv[2] ?? 'http://localhost:5173';
const OUT = 'screenshots';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const HOME = { latitude: 12.9763, longitude: 77.5929 };
mkdirSync(OUT, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const logs: string[] = [];

async function phone(browser: Browser, name: string, color: string, dx = 0) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    geolocation: { latitude: HOME.latitude, longitude: HOME.longitude + dx },
    permissions: ['geolocation'],
  });
  await ctx.addInitScript(
    ([n, c]) => {
      const today = new Date().toISOString().slice(0, 10);
      localStorage.setItem(
        'tr-profile-v1',
        JSON.stringify({
          deviceId: 'heist-' + n.toLowerCase(),
          name: n,
          color: c,
          onboarded: true,
          xp: 340,
          streak: 6,
          lastPlayed: today,
          freezeWeek: null,
          matches: 9,
          totalM: 8200,
          quests: { date: today, items: [] },
        }),
      );
      localStorage.setItem('tr-muted', '1');
    },
    [name, color] as const,
  );
  const page = await ctx.newPage();
  page.on('pageerror', (e) => logs.push(`[${name}] PAGEERROR ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/vibrate/.test(m.text()) && logs.push(`[${name}] ${m.text()}`));
  return page;
}

async function shot(page: Page, file: string) {
  try {
    await page.bringToFront();
    await page.screenshot({ path: `${OUT}/heist-${file}.png`, timeout: 15000 });
    console.log('saved', file);
  } catch (e) {
    console.log('skip', file, String(e).slice(0, 80));
  }
}

const state = (p: Page) => p.evaluate(() => (window as any).__trState().snap as Snapshot);
const walkTo = (p: Page, pos: LatLng) => p.evaluate((q) => (window as any).__trWalkTo(q), pos);
const dist = (a: LatLng, b: LatLng) => {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
/** Walk a demo-movement phone to `pos` and wait until it is within `within` metres. */
async function goTo(p: Page, pos: LatLng, within = 6, timeout = 90000) {
  await walkTo(p, pos);
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await state(p);
    if (s?.me?.pos && dist(s.me.pos, pos) <= within) return true;
    if (s?.phase === 'ended') return false;
    await sleep(500);
  }
  return false;
}

async function main() {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const host = await phone(browser, 'Asha', '#FFB800');
  await host.goto(APP);
  await sleep(1500);
  await host.getByRole('button', { name: /create a room/i }).click();
  await host.waitForSelector('.room-code', { timeout: 10000 });
  const code = (await host.textContent('.room-code'))!.trim();
  console.log('room', code);
  const tvCtx = await browser.newContext({ viewport: { width: 1440, height: 860 } });
  await tvCtx.addInitScript(() => localStorage.setItem('tr-muted', '1'));
  const tv = await tvCtx.newPage();
  await tv.goto(`${APP}/?tv=${code}`);
  const p2 = await phone(browser, 'Ben', '#10B981', 0.0004);
  const p3 = await phone(browser, 'Chi', '#8B5CF6', -0.0004);
  for (const p of [p2, p3]) await p.goto(`${APP}/?room=${code}`);
  await sleep(2500);

  // Heist, 1 Hunter, small arena, fast timers
  await host.evaluate(() => (window as any).__trSend({ t: 'settings', settings: { game: 'heist', hunters: 1, timeScale: 0.3, size: 'small' } }));
  await sleep(1200);
  await shot(host, '01-lobby');
  await shot(p2, '01b-lobby-guest');
  await host.getByRole('button', { name: 'How to play' }).click();
  await sleep(900);
  await shot(host, '02-how-to-play');
  await host.getByRole('button', { name: /got it/i }).click();
  await sleep(500);
  await host.waitForFunction(() => !/Mapping public paths/i.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
  await host.getByRole('button', { name: /start the heist/i }).click();
  await sleep(1800);

  const pages = [host, p2, p3];
  const roles = await Promise.all(pages.map(async (p) => (await state(p))?.me?.role));
  const hunter = pages[roles.indexOf('hunter')];
  const runners = pages.filter((p) => p !== hunter);
  const [carrier, victim] = runners;
  await shot(runners[0], '03-reveal-runner');
  await shot(hunter, '03b-reveal-hunter');
  for (const p of pages) await p.getByRole('button', { name: /got it/i }).click().catch(() => {});

  // head start: Runners see every objective, the Hunter's screen is dark
  await sleep(1500);
  await shot(carrier, '04-runner-objectives');
  await carrier.waitForFunction(() => (window as any).__trState().snap?.phase === 'playing', null, { timeout: 30000 });
  await sleep(800);
  await shot(hunter, '05-hunter-start');

  // the carrier heads for the nearest ready vault; meanwhile the Hunter goes after the victim
  const s0 = await state(carrier);
  const me0 = s0.me!.pos!;
  const vault = s0.heist!.vaults.filter((v) => v.state === 'ready').sort((a, b) => dist(a.pos, me0) - dist(b.pos, me0))[0];
  const victimPos = (await state(victim)).me!.pos!;
  const hunterGo = goTo(hunter, victimPos, 8);
  const carrierGo = goTo(carrier, vault.pos, 6);
  await hunterGo;
  const victimId = (await state(victim)).me!.id;
  const victimName = (await state(hunter)).players.find((x) => x.id === victimId)!.name;
  await hunter.getByRole('button', { name: /^tag$/i }).click();
  await sleep(700);
  await shot(hunter, '06-hunter-tag-sheet');
  await hunter.getByRole('button', { name: new RegExp(`^${victimName}`) }).click().catch(() => {});
  await sleep(1500);
  await shot(victim, '07-runner-out');

  await carrierGo;
  await carrier.getByRole('button', { name: /crack vault/i }).click({ force: true });
  await sleep(1000);
  await shot(carrier, '08-cracking');
  await sleep(300);
  await shot(hunter, '09-hunter-alert');
  // crack finishes (10 s x 0.3); the bag is picked up automatically
  await carrier.waitForFunction(() => (window as any).__trState().snap?.heist?.runners.some((r: any) => r.carrying), null, { timeout: 20000 });
  await sleep(1200);
  await shot(carrier, '10-carrier');
  await shot(hunter, '11-hunter-sees-carrier');
  await shot(tv, '12-tv-live');

  // reboot the victim on the way to the bank
  const sh = await state(carrier);
  if (sh.heist!.reboot) {
    const ok = await goTo(carrier, sh.heist!.reboot.pos, 6);
    if (ok) {
      await carrier.getByRole('button', { name: /reboot/i }).click({ force: true }).catch(() => {});
      await sleep(900);
      await shot(carrier, '13-rebooting');
      await victim.waitForFunction(() => (window as any).__trState().snap?.heist?.runners.find((r: any) => r.id === (window as any).__trState().snap.me.id)?.status === 'active', null, { timeout: 20000 }).catch(() => {});
      await sleep(800);
      await shot(victim, '14-runner-back');
    }
  }
  const sb = await state(carrier);
  if (sb.phase === 'playing' && sb.heist?.bank) await goTo(carrier, sb.heist.bank, 4);
  await host.waitForSelector('.podium, .heist-result, [data-heist-result]', { timeout: 30000 }).catch(() => {});
  await sleep(2500);
  for (const p of pages) await p.getByRole('button', { name: /^continue$/i }).click().catch(() => {});
  await sleep(1200);
  await shot(carrier, '15-results-runner');
  await shot(hunter, '16-results-hunter');
  await shot(tv, '17-tv-results');
  console.log('console errors:', logs.length ? logs.slice(0, 15) : 'none');
  await browser.close();
}

main().catch(async (e) => {
  console.error('FAILED', e);
  console.log('console errors:', logs.slice(0, 15));
  process.exit(1);
});
