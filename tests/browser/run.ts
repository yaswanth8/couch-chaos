/**
 * Plays every game in real Chromium: one TV and eight phone-sized pages, over the LAN address
 * so the browser applies its rules for plain http. Needs Playwright (`npm i -g playwright`).
 *   npm run test:browser -- [output folder for screenshots] [game id]
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { bundleClient } from '../../src/server/bundle.ts';
import { startParty } from '../../src/server/server.ts';
import { lanAddresses } from '../../src/server/lan.ts';
import { games } from '../../src/games/server.ts';
import { isMatch } from '../../src/games/quick-hands/deal.ts';

const require = createRequire(import.meta.url);
let playwright: any;
try { playwright = require('playwright'); } catch { playwright = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }

const out = process.argv[2] ?? 'test-output';
const only = process.argv[3];
mkdirSync(out, { recursive: true });
/** Plays one phase through the real screens. `first` is true the first time a phase name comes up. */
export interface Drive {
  phase: string; first: boolean; view: any; tv: any; phones: any[]; round: number;
  /** The private view of phone i. */
  viewOf(i: number): any;
  each(fn: (page: any, i: number) => Promise<unknown>): Promise<unknown>;
  /** Tap if it is there. Never throws. */
  tap(page: any, selector: string): Promise<unknown>;
  /** Screenshot the TV and some phones. */
  shot(label: string, phones?: number[]): Promise<void>;
  /** Record a problem if anything important is cut off. */
  fits(label: string): Promise<void>;
  /** End this phase now, to keep the run short. */
  skip(): void;
  sleep(ms: number): Promise<unknown>;
}
const drivers: Record<string, ((d: Drive) => Promise<void>) | undefined> = {};
for (const g of games) drivers[g.id] = (await import(`./games/${g.id}.ts`).catch((e) => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; return {}; })).default;

const NAMES = ['Asha', 'Ben', 'Chloé', 'Dev', 'Esi', 'Farid', 'Grace', 'Maximiliana'];
const problems: string[] = [];
const party = await startParty({ games, assets: await bundleClient(), seed: 4 });
const base = `http://${lanAddresses()[0]?.ip ?? '127.0.0.1'}:${party.port}`;
// Where a proxy is set, the browser must still reach this machine directly.
const host = new URL(base).hostname;
const browser = await playwright.chromium.launch({
  args: [`--proxy-bypass-list=${host}`],
  env: { ...process.env, no_proxy: [process.env.no_proxy, host].filter(Boolean).join(','), NO_PROXY: [process.env.NO_PROXY, host].filter(Boolean).join(',') },
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function open(url: string, options: object, name: string) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e: Error) => problems.push(`${name}: ${e.message}`));
  page.on('console', (m: any) => { if (m.type() === 'error' && !/ERR_INTERNET|WebSocket/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
  await page.goto(url);
  return page;
}
const tv = await open(`${base}/tv`, { viewport: { width: 1920, height: 1080 } }, 'TV');
const phones: any[] = [];
const joinIn = async (i: number) => {
  // Small, medium and large phones.
  const size = [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 430, height: 932 }][i % 3];
  const p = await open(base, { viewport: size, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, NAMES[i]);
  await p.fill('#name', NAMES[i]);
  await p.tap('button[type=submit]');
  await p.waitForSelector('.lobby, header.top, .intro');
  phones.push(p);
};
const shot = async (label: string, who = [0, 1]) => {
  await tv.screenshot({ path: join(out, `${label}-tv.png`) });
  for (const i of who) await phones[i]?.screenshot({ path: join(out, `${label}-phone${i}.png`) });
};
/** Nothing important may be cut off. */
const fits = async (label: string) => {
  for (const [i, p] of [tv, ...phones].entries()) {
    const bad = await p.evaluate(() => {
      const w = innerWidth, h = innerHeight;
      return [...document.querySelectorAll('button, h1, .timer, canvas, .bubble, .options li, .crew-one')]
        .map((e) => ({ e: `${e.tagName}.${(e as HTMLElement).className} "${e.textContent!.slice(0, 24)}"`, r: e.getBoundingClientRect() }))
        .filter(({ r }) => r.width && (r.right > w + 2 || r.left < -2 || r.bottom > h + 2 || r.top < -2)).map((x) => x.e);
    }).catch(() => []);
    if (bad.length) problems.push(`${label}: cut off on ${i ? NAMES[i - 1] : 'TV'}: ${bad.slice(0, 3).join('; ')}`);
  }
};
const room = () => party.room.state(null);
const until = async (ok: () => boolean, what: string, ms = 90_000) => {
  const end = Date.now() + ms;
  while (!ok()) { if (Date.now() > end) throw new Error(`Timed out: ${what} (${room().stage}/${room().phaseName})`); await sleep(20); }
};
const tapIf = (p: any, sel: string) => p.tap(sel, { timeout: 500 }).catch(() => {});
/** Everyone at once, as in a real room. */
const each = (fn: (p: any, i: number) => Promise<unknown>) => Promise.all(phones.map(fn));
const limit = Number(process.env.LIMIT_S ?? 150);
setTimeout(() => { console.log(`Took over ${limit}s, stopped at ${room().stage}/${room().phaseName}`, JSON.stringify(room().view).slice(0, 600), problems); process.exit(1); }, limit * 1000).unref();

for (let i = 0; i < 2; i++) await joinIn(i);
await shot('lobby-2');
for (let i = 2; i < 7; i++) await joinIn(i);
await sleep(600);
await shot('lobby', [0, 1]);
await fits('lobby');

for (const g of games) {
  if (only && g.id !== only) continue;
  await phones[0].tap(`.game[data-game="${g.id}"]`);
  await until(() => room().stage === 'intro', 'intro');
  await sleep(400);
  await shot(`${g.id}-intro`);
  await fits(`${g.id} intro`);
  await each((p) => tapIf(p, '.foot .big'));
  await until(() => room().stage === 'game', 'start');
  let last = -1;
  const shots = new Set<string>();
  let dropped = false;
  while (room().stage === 'game') {
    const s = room();
    if (s.phase === last) { await sleep(15); continue; }
    last = s.phase;
    const first = !shots.has(s.phaseName);
    const drive = drivers[g.id];
    if (drive) {
      await sleep(350);
      await drive({
        phase: s.phaseName, first, view: s.view, tv, phones, round: last, each, tap: tapIf, fits, sleep,
        viewOf: (i) => party.room.state(room().players[i]?.id ?? '').view,
        shot: (label, who) => shot(`${g.id}-${label}`, who),
        skip: () => void party.room.command(null, `skip${last}`, { c: 'skip' }),
      });
    } else if (g.id === 'quick-hands' && s.phaseName !== 'wave' && (s.view as any).turn > 3) {
      // Three cards of each wave are enough here. The simulated phones play all of them.
      party.room.command(null, `skip${last}`, { c: 'skip' });
    } else if (g.id === 'quick-hands' && s.phaseName === 'flash') {
      const v = s.view as any;
      await sleep(250);
      if (first || v.turn === 1) await tv.screenshot({ path: join(out, `${g.id}-flash-w${v.wave}-tv.png`) });
      await Promise.all(phones.map(async (p, i) => {
        const hand = (party.room.state(s.players[i]?.id) .view as any)?.hand;
        const at = hand?.findIndex((t: any) => isMatch(v.kind, v.card, t));
        await sleep(100 * i);
        if (at >= 0) await tapIf(p, `.tile:nth-child(${at + 1})`);
        else if (i === 5 && v.turn === 2) await tapIf(p, '.tile:nth-child(1)');
      }));
    } else if (s.phaseName === 'dial') {
      await sleep(400);
      await shot(`${g.id}-dial`); await fits('dial');
      await each(async (p, i) => {
        for (let k = 0; k < i % 4; k++) await tapIf(p, `.dial-row button:${i % 2 ? 'first' : 'last'}-of-type`);
        if (i === 1) await p.screenshot({ path: join(out, `${g.id}-dial-lie-phone.png`) });
        // A double tap, as people do.
        await p.dblclick('.dial > .big', { timeout: 1500 }).catch(() => {});
      });
    } else if (s.phaseName === 'call') {
      await sleep(400);
      await each((p) => tapIf(p, '.dial > .big'));
      if (first) await fits('call');
      await each((p, i) => tapIf(p, `.call:nth-child(${1 + ((i + last) % 3)})`));
      if (first) await shot(`${g.id}-call`, [0, 1, 2]);
    } else if (s.phaseName === 'draw') {
      await sleep(400);
      if (first) await fits('draw');
      await Promise.all(phones.map(async (p, i) => {
        const box = await p.locator('canvas.paper').boundingBox().catch(() => null);
        if (!box) return;
        // Touches can't be dragged with page.touchscreen, and the pad treats mouse and touch the same.
        for (let k = 0; k <= i % 4; k++) {
          const cx = box.x + box.width * (0.3 + 0.13 * k), cy = box.y + box.height * (0.35 + 0.1 * k), r = box.width * (0.1 + 0.03 * i);
          await p.mouse.move(cx + r, cy);
          await p.mouse.down();
          for (let a = 0; a <= 24; a++) await p.mouse.move(cx + r * Math.cos(a / 3.8), cy + r * Math.sin(a / 3.8));
          await p.mouse.up();
          if (k === 0 && i === 2) { await sleep(300); await p.reload(); await p.waitForSelector('canvas.paper'); }
          if (k === 0 && i === 3) { await p.context().setOffline(true); setTimeout(() => void p.context().setOffline(false), 1500); }
        }
        if (first && i < 2) await p.screenshot({ path: join(out, `${g.id}-draw-phone${i}.png`) });
      }));
      if (first) await tv.screenshot({ path: join(out, `${g.id}-draw-tv.png`) });
      await each((p) => tapIf(p, '.draw .big'));
    } else if (s.phaseName === 'guess') {
      await sleep(first ? 4500 : 300);
      if (first) await fits('guess');
      await each((p, i) => tapIf(p, `.choices button:nth-child(${1 + ((i * 2 + last) % 6)})`));
      if (first) await shot(`${g.id}-guess`, [0, 1, 2]);
    } else if (s.phaseName === 'reveal' || s.phaseName === 'snap' || s.phaseName === 'wave') {
      await sleep(500);
      if (first) { await shot(`${g.id}-${s.phaseName}`, [0, 1, 2]); await fits(s.phaseName); }
      if (s.phaseName !== 'snap') { party.room.command(null, `skip${last}`, { c: 'skip' }); }
    }
    shots.add(s.phaseName);
    if (!dropped && shots.size > 2) {
      dropped = true;
      // Reload mid-game, and an eighth player arrives late (first game only).
      await phones[4].reload();
      if (phones.length < 8) await joinIn(7);
      await tv.reload();
      await tv.waitForSelector('main');
    }
  }
  await sleep(500);
  await shot(`${g.id}-results`);
  await fits(`${g.id} results`);
  console.log(g.name, room().players.map((p) => `${p.name} ${p.points}`).join(', '));
  await tapIf(phones[0], '.center .big');
  await until(() => room().stage === 'lobby', 'lobby');
}
if (party.room.errors.length) problems.push(...party.room.errors.map(String));
await browser.close();
await party.close();
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'No problems found.');
process.exit(problems.length ? 1 : 0);
