/**
 * Captures the real Treasure Rush UI for the promo video by playing a real match.
 *
 *   npm run dev                                  # in the repo root (server :8787 + app :5173)
 *   npx tsx video/capture/capture.ts [appUrl]    # from the repo root
 *
 * Three headless phones (Asha = Hunter in series mode, Ben + Chi = Runners), two slower WebSocket bot
 * Runners (Dev, Esha) the Hunter can catch, and a TV view. The script steers players with the dev-only
 * hooks window.__trWalkTo / __trState (app/src/screens/Room.tsx) and screenshots each feature the moment
 * it really happens. Output: video/public/ui/<name>.png + video/public/ui/manifest.json + results.json.
 */
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { distance, moveToward, offset, type LatLng } from '../../shared/src/geo';
import type { ResultRow, Snapshot } from '../../shared/src/types';

const APP = process.argv[2] ?? 'http://localhost:5173';
const SERVER = APP.replace(':5173', ':8787');
const OUT = 'video/public/ui';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const HOME = { lat: 12.9763, lng: 77.5929 }; // Cubbon Park, Bengaluru: lots of public paths
const TIME_SCALE = 0.5; // 5-minute match: realistic distances and scores
const PHONE_DSF = 2.5; // 975×2110 PNGs: room for 2.5× zooms in a 1080p video

mkdirSync(OUT, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const manifest: Record<string, { file: string; who: string; at: number; note: string }> = {};
const t0 = Date.now();
const errors: string[] = [];

type State = { snap: Snapshot | null; results: { rows: ResultRow[] } | null; fix: { pos: LatLng } | null };

/* ---------------- browser helpers ---------------- */

async function newPhone(browser: Browser, name: string, color: string, onboarded = true): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: PHONE_DSF,
    geolocation: { latitude: HOME.lat, longitude: HOME.lng },
    permissions: ['geolocation'],
    acceptDownloads: true,
  });
  await ctx.addInitScript(
    ([n, c, o]) => {
      // share button downloads the card instead of opening the native share sheet
      Object.defineProperty(navigator, 'canShare', { value: undefined });
      if (!localStorage.getItem('tr-profile-v1') && o) {
        const today = new Date().toISOString().slice(0, 10);
        localStorage.setItem(
          'tr-profile-v1',
          JSON.stringify({
            deviceId: 'cap-' + n.toLowerCase(),
            name: n,
            color: c,
            onboarded: true,
            xp: 1240,
            streak: 6,
            lastPlayed: new Date(Date.now() - 864e5).toISOString().slice(0, 10),
            freezeWeek: null,
            matches: 23,
            totalM: 18400,
            quests: {
              date: today,
              items: [
                { id: 'walk', label: 'Cover 1 km in matches', icon: '👟', goal: 1000, progress: 620 },
                { id: 'bank', label: 'Bank 300 treasure', icon: '🏦', goal: 300, progress: 140 },
                { id: 'public', label: 'Grab 2 public treasures', icon: '✨', goal: 2, progress: 1 },
              ],
            },
          }),
        );
      }
      localStorage.setItem('tr-muted', '1');
    },
    [name, color, onboarded] as const,
  );
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  return { ctx, page };
}

const busy = new Set<string>();
async function shot(page: Page, name: string, who: string, note = '') {
  if (manifest[name] || busy.has(name)) return;
  busy.add(name);
  for (let i = 0; i < 3; i++) {
    try {
      await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 20000 });
      manifest[name] = { file: `ui/${name}.png`, who, at: Math.round((Date.now() - t0) / 1000), note };
      console.log(`  ✓ ${name}  (${who}) ${note}`);
      break;
    } catch (e) {
      if (i === 2) console.log(`  ✗ ${name}: ${String(e).slice(0, 90)}`);
      await sleep(500);
    }
  }
  busy.delete(name);
}

const state = (p: Page) => p.evaluate(() => (window as unknown as { __trState?: () => unknown }).__trState?.() ?? null) as Promise<State | null>;
const walkTo = (p: Page, pos: LatLng) => p.evaluate((q) => (window as unknown as { __trWalkTo: (x: LatLng) => void }).__trWalkTo(q), pos);
const send = (p: Page, msg: unknown) => p.evaluate((m) => (window as unknown as { __trSend: (x: unknown) => void }).__trSend(m), msg);
const click = (p: Page, name: RegExp) => p.getByRole('button', { name }).first().click({ timeout: 4000 }).catch(() => {});

/* ---------------- WebSocket bot runners (slower, so the Hunter can catch them) ---------------- */

class BotRunner {
  ws!: WebSocket;
  snap: Snapshot | null = null;
  pos: LatLng;
  constructor(public name: string, public color: string, start: LatLng, public speed: number) {
    this.pos = start;
  }
  connect(code: string) {
    return new Promise<void>((res) => {
      this.ws = new WebSocket(`${SERVER.replace(/^http/, 'ws')}/ws/${code}`);
      this.ws.onopen = () => {
        this.send({ t: 'join', name: this.name, color: this.color, deviceId: `cap-bot-${this.name.toLowerCase()}` });
        res();
      };
      this.ws.onmessage = (e) => {
        const m = JSON.parse(String(e.data));
        if (m.t === 'snap') this.snap = m.s;
      };
    });
  }
  send(m: unknown) {
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m));
  }
  step(dt: number) {
    const s = this.snap;
    if (s?.phase === 'playing' && s.me) {
      let goal: LatLng | null = null;
      if (s.me.carried >= 40) goal = s.vaults.filter((v) => v.open).sort((a, b) => distance(a.pos, this.pos) - distance(b.pos, this.pos))[0]?.pos ?? null;
      if (!goal) goal = s.treasures.sort((a, b) => distance(a.pos, this.pos) - distance(b.pos, this.pos))[0]?.pos ?? null;
      if (goal) this.pos = moveToward(this.pos, goal, this.speed * dt);
    }
    this.send({ t: 'pos', lat: this.pos.lat, lng: this.pos.lng, acc: 6, ts: Date.now() });
  }
}

/* ---------------- choreography ---------------- */

function nearest<T extends { pos: LatLng }>(from: LatLng, items: T[]): T | undefined {
  return [...items].sort((a, b) => distance(a.pos, from) - distance(b.pos, from))[0];
}

/** Runner brain: grab the nearest treasure (public first), bank once the bag is worth it. */
async function runnerStep(p: Page) {
  const st = await state(p);
  const s = st?.snap;
  const me = st?.fix?.pos;
  if (!s || !me || s.phase !== 'playing' || !s.me) return;
  const vault = nearest(me, s.vaults.filter((v) => v.open));
  const inVault = vault && distance(vault.pos, me) < 14;
  if (inVault && s.me.carried > 0) return walkTo(p, vault.pos); // stay put until banked
  if (s.me.carried >= 60 && vault && s.me.vaultBlockedUntil < s.now) return walkTo(p, vault.pos);
  const pt = s.publicTreasure?.pos;
  if (pt && distance(pt, me) < 140) return walkTo(p, pt);
  const t = nearest(me, s.treasures);
  if (t) return walkTo(p, t.pos);
}

async function main() {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  // 1. onboarding (fresh profile) + home
  console.log('onboarding + home');
  const fresh = await newPhone(browser, 'New', '#3B82F6', false);
  await fresh.page.goto(APP);
  await sleep(1500);
  for (let i = 1; i <= 3; i++) {
    await shot(fresh.page, `onboarding-${i}`, 'new');
    await click(fresh.page, /^continue$/i);
    await sleep(900);
  }
  await fresh.page.fill('input', 'Ben').catch(() => {});
  await sleep(300);
  await shot(fresh.page, 'onboarding-name', 'new');
  await fresh.ctx.close();

  const asha = await newPhone(browser, 'Asha', '#F43F5E');
  const ben = await newPhone(browser, 'Ben', '#FFB800');
  const chi = await newPhone(browser, 'Chi', '#8B5CF6');
  await ben.page.goto(APP);
  await sleep(1800);
  await shot(ben.page, 'home', 'ben');

  // 2. room + lobby
  console.log('lobby');
  await asha.page.goto(APP);
  await sleep(1200);
  await click(asha.page, /create a room/i);
  await asha.page.waitForSelector('.room-code', { timeout: 15000 });
  const code = (await asha.page.textContent('.room-code'))!.trim();
  console.log('room', code);

  const tvCtx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3 });
  await tvCtx.addInitScript(() => localStorage.setItem('tr-muted', '1'));
  const tv = await tvCtx.newPage();
  await tv.goto(`${APP}/?tv=${code}`);

  for (const p of [ben.page, chi.page]) await p.goto(`${APP}/?room=${code}`);
  const bots = [new BotRunner('Dev', '#3B82F6', offset(HOME, 20, -15), 2.0), new BotRunner('Esha', '#EC4899', offset(HOME, -25, 10), 2.4)];
  for (const b of bots) await b.connect(code);
  const botTimer = setInterval(() => bots.forEach((b) => b.step(0.5)), 500);
  await sleep(2500);
  await send(asha.page, { t: 'settings', settings: { mode: 'series', size: 'small', timeScale: TIME_SCALE } });
  await click(ben.page, /i'm ready/i);
  await click(chi.page, /i'm ready/i);
  // wait for the public-path lookup so the Start button is live
  await asha.page.waitForFunction(() => /start the hunt/i.test(document.body.innerText), null, { timeout: 30000 }).catch(async (e) => {
    await asha.page.screenshot({ path: `${OUT}/_debug-lobby.png` });
    console.log('lobby text:', (await asha.page.innerText('body')).replace(/\s+/g, ' ').slice(0, 400));
    console.log('state:', JSON.stringify(await state(asha.page))?.slice(0, 300));
    throw e;
  });
  await sleep(1000);
  await shot(asha.page, 'lobby-host', 'asha');
  await shot(ben.page, 'lobby-guest', 'ben');
  await shot(tv, 'tv-lobby', 'tv');
  await ben.page.getByRole('button', { name: 'How to play' }).click().catch(() => {});
  await sleep(1300);
  await shot(ben.page, 'how-to-play', 'ben');
  await click(ben.page, /got it/i);

  // 3. start
  console.log('match');
  await click(asha.page, /start the hunt/i);
  await sleep(1600);
  await shot(asha.page, 'reveal-hunter', 'asha');
  await shot(ben.page, 'reveal-runner', 'ben');
  for (const p of [asha.page, ben.page, chi.page]) await click(p, /got it/i);
  await sleep(1500);
  await shot(asha.page, 'hunter-headstart', 'asha');

  // runners scatter during the head start
  const st0 = await state(ben.page);
  if (st0?.fix) {
    await walkTo(ben.page, offset(st0.fix.pos, 60, 50));
    await walkTo(chi.page, offset(st0.fix.pos, -70, 30));
  }

  // countdown 3-2-1 on the runner
  await ben.page.waitForFunction(() => {
    const s = (window as any).__trState()?.snap;
    return s && s.phase === 'headstart' && s.headstartEndsAt - s.now < 2600;
  }, null, { timeout: 60000, polling: 100 });
  await shot(ben.page, 'countdown', 'ben');

  // 4. live match: two loops, one steers, one captures
  let running = true;
  let hunterPlan: 'wander' | 'heartbeat' | 'hunt' = 'wander';
  let tagSheetShot = false;

  const steer = (async () => {
    while (running) {
      await Promise.all([runnerStep(ben.page), runnerStep(chi.page)]).catch(() => {});
      // hunter brain (uses the bots' true positions: this is choreography, not the game's fog of war)
      const ha = await state(asha.page).catch(() => null);
      const hs = ha?.snap;
      const hpos = ha?.fix?.pos;
      if (hs?.phase === 'playing' && hpos) {
        const bs = await state(ben.page).catch(() => null);
        if (hunterPlan === 'heartbeat' && bs?.fix) {
          await walkTo(asha.page, offset(bs.fix.pos, 25, 0));
        } else if (hunterPlan === 'hunt') {
          // tags only count from inside the zone, so chase a bot that is inside it
          const z = hs.zone;
          const inside = bots.filter((b) => !z || distance(b.pos, z.center) < z.radius - 15);
          const prey = [...(inside.length ? inside : bots)].sort((a, b) => distance(a.pos, hpos) - distance(b.pos, hpos))[0];
          await walkTo(asha.page, prey.pos);
          const near = hs.nearbyRunners.find((r) => r.distance <= 20 && r.name === prey.name);
          // the first attempt goes through the real tag sheet (captured); later attempts send the same message
          if (near && tagSheetShot && !manifest['hunter-tagged']) await send(asha.page, { t: 'tag', target: near.id });
          if (near && !tagSheetShot) {
            tagSheetShot = true;
            await click(asha.page, /^tag$/i);
            await sleep(900);
            await shot(asha.page, 'hunter-tag-sheet', 'asha', `${near.name} at ${near.distance} m`);
            await asha.page.getByRole('button', { name: new RegExp(`^${near.name} ·`) }).click({ timeout: 3000 }).catch(() => {});
          }
        } else {
          const z = hs.zone;
          if (z && (!hs.me || Math.random() < 0.05)) await walkTo(asha.page, offset(z.center, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120));
        }
      }
      await sleep(350);
    }
  })();

  let prevCarried = 0;
  let prevBanked = 0;
  let prevStolen = 0;
  while (running) {
    const [b, a] = await Promise.all([state(ben.page), state(asha.page)]);
    const bs = b?.snap;
    const as = a?.snap;
    if (!bs || !as) {
      await sleep(200);
      continue;
    }
    const sinceStart = (bs.now - bs.startsAt) / 1000;
    if (bs.phase === 'playing') {
      if (sinceStart > 4) {
        void shot(ben.page, 'runner-hud', 'ben');
        void shot(asha.page, 'hunter-hud', 'asha');
      }
      const me = bs.me!;
      if (me.carried > prevCarried && me.carried > 0) void shot(ben.page, 'runner-collect', 'ben', `bag ${me.carried}`);
      if (me.bankProgress > 0.35 && me.bankProgress < 0.95) void shot(ben.page, 'runner-banking', 'ben', `progress ${me.bankProgress.toFixed(2)}`);
      if (me.banked > prevBanked) {
        void shot(ben.page, 'runner-banked', 'ben', `banked ${me.banked}`);
        if (prevBanked > 0) void shot(ben.page, 'runner-banked-2', 'ben', `banked ${me.banked}`);
      }
      if (bs.ping && bs.publicTreasure?.pos) {
        void shot(ben.page, 'runner-ping', 'ben');
        void shot(tv, 'tv-live', 'tv');
      }
      if (as.ping) void shot(asha.page, 'hunter-ping', 'asha');
      if (as.publicTreasure?.pos && manifest['hunter-ping']) void shot(asha.page, 'hunter-public', 'asha');
      if (me.danger) void shot(ben.page, 'runner-heartbeat', 'ben');
      if (bs.nextZone && bs.zone && bs.nextZone.radius < bs.zone.radius - 5 && bs.now < bs.nextZone.at) void shot(ben.page, 'runner-zone-warning', 'ben');
      if (bs.zone && bs.nextZone && bs.now > bs.nextZone.at) void shot(tv, 'tv-shrinking', 'tv');
      if (bs.frenzy) {
        void shot(ben.page, 'runner-frenzy', 'ben');
        void shot(asha.page, 'hunter-frenzy', 'asha');
        void shot(tv, 'tv-frenzy', 'tv');
      }
      const stolen = as.me?.hunterPoints ?? 0;
      if (stolen > prevStolen) void shot(asha.page, 'hunter-tagged', 'asha', `+${stolen - prevStolen}`);
      prevStolen = stolen;
      prevCarried = me.carried;
      prevBanked = me.banked;

      // hunter plan: wander → brush past Ben (heartbeat) after the first ping → hunt a bot
      if (hunterPlan === 'wander' && manifest['hunter-public']) hunterPlan = 'heartbeat';
      if (hunterPlan === 'heartbeat' && manifest['runner-heartbeat']) hunterPlan = 'hunt';
      if (hunterPlan === 'heartbeat' && sinceStart > 75) hunterPlan = 'hunt';
      if (hunterPlan === 'hunt' && manifest['hunter-tagged'] && sinceStart > 120) tagSheetShot = false; // allow a 2nd tag
    }
    if (bs.phase === 'ended') running = false;
    await sleep(150);
  }
  await steer;

  // 5. results
  console.log('results');
  await ben.page.waitForSelector('.podium', { timeout: 30000 });
  await sleep(2200);
  await shot(ben.page, 'streak', 'ben');
  for (const p of [asha.page, ben.page, chi.page]) await click(p, /^continue$/i);
  await sleep(2500);
  await shot(ben.page, 'results', 'ben');
  await shot(asha.page, 'results-hunter', 'asha');
  // scroll the results to the workout card
  await ben.page.evaluate(() => {
    const el = [...document.querySelectorAll('.screen')].find((e) => e.scrollHeight > e.clientHeight) as HTMLElement | undefined;
    const card = document.querySelector('.stat-grid') as HTMLElement | null;
    if (el && card) el.scrollTo({ top: card.offsetTop - 120 });
  });
  await sleep(1500);
  await shot(ben.page, 'results-workout', 'ben');
  await shot(tv, 'tv-results', 'tv');

  // share card through the real Share button
  const dl = ben.page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await click(ben.page, /^share$/i);
  const d = await dl;
  if (d) {
    await d.saveAs(`${OUT}/share-card.png`);
    manifest['share-card'] = { file: 'ui/share-card.png', who: 'ben', at: Math.round((Date.now() - t0) / 1000), note: '1080×1350' };
    console.log('  ✓ share-card');
  }

  const final = await state(ben.page);
  writeFileSync(`${OUT}/results.json`, JSON.stringify(final?.results ?? null, null, 2));
  writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2));
  clearInterval(botTimer);
  bots.forEach((b) => b.ws.close());
  console.log(`\n${Object.keys(manifest).length} captures in ${Math.round((Date.now() - t0) / 1000)} s`);
  console.log('page errors:', errors.length ? errors.slice(0, 10) : 'none');
  await browser.close();
}

main().catch((e) => {
  console.error('FAILED', e);
  writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2));
  process.exit(1);
});
