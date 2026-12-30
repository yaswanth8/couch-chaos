import { route, W, type Dir } from '../../../src/games/backseat-driver/town.ts';
import type { BackseatView } from '../../../src/games/backseat-driver/server.ts';
import type { Drive } from '../run.ts';

export default async (d: Drive) => {
  const views = () => d.phones.map((_, i) => d.viewOf(i) as BackseatView);
  const { trip } = d.view as BackseatView;
  const nav = views().findIndex((v) => v.map);
  if (d.phase === 'brief') {
    if (trip > 2) { d.skip(); return; }
    // See the map on the smallest phone too.
    if (trip === 1) await d.phones[nav].setViewportSize({ width: 360, height: 640 });
    await d.sleep(150);
    await d.fits('brief');
    if (d.first) await d.shot('brief', [...new Set([nav, 0, 3, 6])]);
    d.skip();
    return;
  }
  if (d.phase === 'reveal') {
    await d.sleep(300);
    await d.fits('reveal');
    if (trip < 3) await d.shot(`reveal${trip}`, [0, 3]);
    d.skip();
    return;
  }
  if (trip > 2) { d.skip(); return; }

  // The navigator reads the map, and the drivers press what they are told.
  const map = (): BackseatView['map'] => views().find((v) => v.map)?.map ?? null;
  const press = async (dir: Dir) => {
    const i = views().findIndex((v) => v.mine.includes(dir));
    if (i < 0) return;
    const step = views()[i].step;
    await d.phones[i].locator(`.bd-pad[data-d="${dir}"]`).tap({ timeout: 1000 }).catch(() => {});
    for (let k = 0; k < 25 && views()[i]?.step === step; k++) await d.sleep(20);
    await d.sleep(130);
  };
  const plan = (want: 'parcel' | 'home'): Dir[] | null => {
    const m = map();
    if (!m) return null;
    const at = m.car[1] * W + m.car[0];
    const walls = m.squares.map((t) => t === 'wall');
    const ways = m.squares.flatMap((t, i) => (t === want ? [route(walls, at, i, (x) => m.squares[x] === 'hole' || (want === 'parcel' && m.squares[x] === 'home'))] : []));
    return ways.filter((w): w is Dir[] => !!w).sort((a, b) => a.length - b.length)[0] ?? null;
  };
  await d.fits('drive');
  await d.shot(`drive${trip}`, [...new Set([nav, 0, 3, 6])]);
  if (trip === 1) {
    for (let i = 0; i < 2; i++) for (const dir of plan('parcel') ?? []) await press(dir);
    await d.shot('parcel', [nav, 0]);
    // The navigator's phone goes away: the map moves to the TV.
    const url = d.phones[nav].url();
    await d.phones[nav].goto('about:blank');
    await d.sleep(400);
    await d.fits('lost');
    await d.shot('lost', [0, 3]);
    await d.phones[nav].goto(url);
    await d.sleep(600);
  }
  if (trip === 2) {
    // Only three phones stay, so each driver looks after several directions.
    const url = d.phones[0].url();
    const stay = [nav, ...[0, 3, 6].filter((i) => i !== nav)].slice(0, 3);
    const gone = d.phones.filter((_, i) => !stay.includes(i));
    await Promise.all(gone.map((p) => p.goto('about:blank')));
    await d.sleep(400);
    await d.fits('covering');
    await d.shot('covering', stay);
    await Promise.all(gone.map((p) => p.goto(url)));
    await d.sleep(600);
  }
  for (const dir of plan('home') ?? []) await press(dir);
};
