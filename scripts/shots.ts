/**
 * Drives three phones through a whole match in headless Edge and saves screenshots.
 *   npx tsx scripts/shots.ts [appUrl=http://localhost:5173]
 */
import { chromium, type Browser, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const APP = process.argv[2] ?? 'http://localhost:5173';
const OUT = 'screenshots';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const HOME = { latitude: 12.9763, longitude: 77.5929 };
mkdirSync(OUT, { recursive: true });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const logs: string[] = [];

async function phone(browser: Browser, name: string, color: string, onboarded = true, dx = 0) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    geolocation: { latitude: HOME.latitude, longitude: HOME.longitude + dx },
    permissions: ['geolocation'],
  });
  await ctx.addInitScript(
    ([n, c, o]) => {
      if (!localStorage.getItem('tr-profile-v1') && o) {
        const today = new Date().toISOString().slice(0, 10);
        localStorage.setItem(
          'tr-profile-v1',
          JSON.stringify({
            deviceId: 'shot-' + n.toLowerCase(),
            name: n,
            color: c,
            onboarded: true,
            xp: 340,
            streak: 6,
            lastPlayed: new Date(Date.now() - 864e5).toISOString().slice(0, 10),
            freezeWeek: null,
            matches: 9,
            totalM: 8200,
            quests: { date: today, items: [
              { id: 'walk', label: 'Cover 1 km in matches', icon: '👟', goal: 1000, progress: 620 },
              { id: 'public', label: 'Grab 2 public treasures', icon: '✨', goal: 2, progress: 1 },
              { id: 'tags', label: 'Tag 3 runners as Hunter', icon: '🎯', goal: 3, progress: 0 },
            ] },
          }),
        );
      }
      localStorage.setItem('tr-muted', '1');
    },
    [name, color, onboarded] as const,
  );
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && logs.push(`[${name}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[${name}] PAGEERROR ${e.message}`));
  return page;
}

async function shot(page: Page, file: string) {
  for (let i = 0; i < 4; i++) {
    try {
      await page.bringToFront();
      await page.screenshot({ path: `${OUT}/${file}.png`, timeout: 15000 });
      console.log('saved', file);
      return;
    } catch (e) {
      await sleep(700);
      if (i === 3) console.log('skip', file, String(e).slice(0, 80));
    }
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });

  // 1. onboarding for a brand-new player
  const fresh = await phone(browser, 'New', '#3B82F6', false);
  await fresh.goto(APP);
  await sleep(1200);
  await shot(fresh, '01-onboarding');
  await fresh.close();

  // 2. home
  const host = await phone(browser, 'Asha', '#FFB800');
  await host.goto(APP);
  await sleep(1500);
  await shot(host, '02-home');

  // 3. create a room → lobby
  await host.getByRole('button', { name: /create a room/i }).click();
  await host.waitForSelector('.room-code', { timeout: 10000 });
  const code = (await host.textContent('.room-code'))!.trim();
  console.log('room', code);

  const tvCtx = await browser.newContext({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
  await tvCtx.addInitScript(() => localStorage.setItem('tr-muted', '1'));
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => logs.push(`[TV] PAGEERROR ${e.message}`));
  await tv.goto(`${APP}/?tv=${code}`);

  const p2 = await phone(browser, 'Ben', '#10B981', true, 0.0004);
  const p3 = await phone(browser, 'Chi', '#8B5CF6', true, -0.0004);
  for (const p of [p2, p3]) await p.goto(`${APP}/?room=${code}`);
  await sleep(2500);
  await p2.getByRole('button', { name: /i'm ready/i }).click();
  await sleep(800);
  await shot(host, '03-lobby');
  await shot(tv, '14-tv-lobby');
  await host.getByRole('button', { name: 'How to play' }).click();
  await sleep(900);
  await shot(host, '03b-how-to-play');
  await host.getByRole('button', { name: /got it/i }).click();
  await sleep(500);

  // speed the match up (dev hook) and start
  await host.evaluate(() => (window as any).__trSend({ t: 'settings', settings: { timeScale: 0.3, size: 'small' } }));
  await sleep(500);
  await host.getByRole('button', { name: /start the hunt/i }).click();
  await sleep(1800);
  for (const [p, n] of [[host, 'a'], [p2, 'b'], [p3, 'c']] as const) await shot(p, `04-reveal-${n}`);

  // find who is hunter / runner
  const roleOf = async (p: Page) =>
    (await p.evaluate(() => /The Hunter|STOLEN|Stolen|Runners are scattering/.test(document.body.innerText))) ? 'hunter' : 'runner';
  const pages = [host, p2, p3];
  const roles = await Promise.all(pages.map(roleOf));
  const hunter = pages[roles.indexOf('hunter')];
  const runner = pages[roles.indexOf('runner')];
  for (const p of pages) await p.getByRole('button', { name: /got it/i }).click().catch(() => {});
  await sleep(1500);
  await shot(hunter, '05-hunter-headstart');

  // wait for the hunt to begin
  await runner.waitForFunction(() => document.body.innerText.includes('PING'), null, { timeout: 30000 });
  const walk = async (p: Page, key: string, ms: number) => {
    await p.keyboard.down(key);
    await sleep(ms);
    await p.keyboard.up(key);
  };
  const other = pages.find((p) => p !== runner && p !== hunter)!;
  await Promise.all([walk(runner, 'ArrowUp', 3000), walk(other, 'ArrowRight', 3000)]);
  await sleep(1000);
  await shot(runner, '06-runner-hud');
  await shot(hunter, '07-hunter-hud');

  // wait for the first ping
  await hunter.waitForSelector('.mk-ping', { timeout: 40000 });
  await sleep(800);
  await shot(hunter, '09-hunter-ping');
  await shot(tv, '15-tv-live');
  await shot(runner, '08-runner-ping');

  // hunter opens the tag sheet
  await hunter.getByRole('button', { name: /^tag$/i }).click({ force: true });
  await sleep(700);
  await shot(hunter, '10-hunter-tag-sheet');
  await hunter.getByRole('button', { name: /cancel/i }).click();

  // let the zone warning + shrink happen (warn at 150 s × 0.3 = 45 s after start)
  await runner.waitForFunction(() => /Zone shrinks|shrink/i.test(document.body.innerText), null, { timeout: 90000 }).catch(() => {});
  await sleep(1500);
  await shot(runner, '11-runner-zone');
  // wait for the end (600 s × 0.12 = 72 s)
  await host.waitForSelector('.podium', { timeout: 240000 });
  await sleep(2200);
  await shot(host, '12a-streak');
  for (const p of pages) await p.getByRole('button', { name: /^continue$/i }).click().catch(() => {});
  await sleep(1200);
  await shot(host, '12-results');
  await shot(hunter, '13-results-hunter');
  await sleep(1000);
  await shot(tv, '16-tv-results');

  console.log('console errors:', logs.length ? logs.slice(0, 15) : 'none');
  await browser.close();
}

main().catch(async (e) => {
  console.error('FAILED', e);
  console.log('console errors:', logs.slice(0, 15));
  process.exit(1);
});
