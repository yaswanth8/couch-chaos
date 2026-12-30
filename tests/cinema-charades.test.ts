import assert from 'node:assert/strict';
import { test } from 'node:test';
import { films, wordCount } from '../src/games/cinema-charades/content.ts';
import { search, sound } from '../src/games/cinema-charades/search.ts';
import { ACT_MS, type CinemaCharadesView } from '../src/games/cinema-charades/server.ts';
import { tenSessions } from './sessions.ts';
import { World } from './sim.ts';

const ID = 'cinema-charades';
const view = (w: World, i: number) => w.party.room.state(w.phones[i].state.you).view as CinemaCharadesView;
const tvView = (w: World) => w.party.room.state(null).view as CinemaCharadesView;
const indexOf = (w: World, id: string) => w.phones.findIndex((p) => p.state.you === id);

/** Bots stay quiet, so the test makes every guess. */
async function withWorld(n: number, fn: (w: World) => Promise<void>) {
  const w = await World.open({ seed: 5 });
  try {
    await w.add(n);
    await w.startGame(ID);
    const quiet = () => { for (const p of w.phones) p.planned = w.state.phase; };
    w.check = quiet;
    await w.runUntil('up');
    quiet();
    await fn(w);
    assert.deepEqual(w.party.room.errors, []);
  } finally { await w.close(); }
}
async function acting(w: World) {
  await w.runUntil('act');
  for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; }
  const actor = tvView(w).actor;
  const a = indexOf(w, actor);
  return { actor, a, film: view(w, a).film!, others: w.phones.map((_, i) => i).filter((i) => i !== a) };
}
const guess = async (w: World, i: number, film: unknown) => {
  const ok = await w.phones[i].conn.act({ k: 'guess', film });
  await w.settle();
  return ok;
};
const wrong = (not: string, n = 0) => films.filter((f) => f.id !== not)[n].id;

test('Cinema Charades films: enough, distinct, and in the right script', () => {
  assert.ok(films.length >= 136, `${films.length} films`);
  assert.ok(films.filter((f) => f.lang === 'te').length >= 85);
  assert.equal(new Set(films.map((f) => f.id)).size, films.length);
  assert.equal(new Set(films.map((f) => sound(f.title))).size, films.length, 'two titles sound the same');
  for (const f of films) {
    assert.match(f.id, /^[a-z0-9-]+$/);
    assert.match(f.script, f.lang === 'te' ? /[\u0c00-\u0c7f]/ : /[\u0900-\u097f]/, f.title);
    assert.doesNotMatch(f.script, f.lang === 'te' ? /[\u0900-\u097f]/ : /[\u0c00-\u0c7f]/, f.title);
    assert.ok(f.year >= 1930 && f.year <= 2026);
    assert.ok(wordCount(f.title) >= 1);
  }
});

test('Cinema Charades search: every film is found by its title, and by loose spellings', () => {
  for (const f of films) assert.equal(search(f.title)[0].id, f.id, f.title);
  const loose: Record<string, string> = {
    bahubali: 'baahubali-the-beginning', 'maya bazaar': 'mayabazar', khushi: 'kushi', magadhira: 'magadheera', 'magadeera': 'magadheera',
    dukudu: 'dookudu', bomarilu: 'bommarillu', 'atharintiki daaredhi': 'attarintiki-daredi', sirimale: 'seethamma-vakitlo-sirimalle-chettu',
    'geeta govindham': 'geetha-govindam', dilvale: 'dilwale-dulhania-le-jayenge', ddlj: 'dilwale-dulhania-le-jayenge', 'three idiots': '3-idiots',
    'tare jameen': 'taare-zameen-par', solay: 'sholay', vaikuntapuram: 'ala-vaikunthapurramuloo', 'mughal e azam': 'mughal-e-azam', 'బాహు': 'baahubali-the-beginning',
    'nuvu naku nachav': 'nuvvu-naaku-nachav', 'jathiratnalu': 'jathi-ratnalu', 'shankardada': 'shankar-dada-m-b-b-s', rangastalam: 'rangasthalam',
  };
  for (const [typed, id] of Object.entries(loose)) assert.ok(search(typed).some((f) => f.id === id), `${typed} should find ${id}, found ${search(typed).map((f) => f.id)}`);
  assert.deepEqual(search('  '), []);
  assert.deepEqual(search('xqzjv'), []);
  assert.ok(search('a').length <= 5);
});

test('Cinema Charades keeps the film to the actor until the reveal', async () => {
  const w = await World.open({ seed: 9 });
  let looked = 0;
  try {
    await w.add(8);
    w.check = () => {
      const v = w.state.view as CinemaCharadesView | null;
      if (w.stage !== 'game' || !v) return;
      const a = indexOf(w, v.actor);
      const film = view(w, a)?.film;
      assert.ok(film, 'the actor sees the film');
      if (v.phase === 'reveal') { assert.equal(v.film!.id, film.id); return; }
      for (const seen of [w.party.room.state(null), ...w.phones.filter((_, i) => i !== a).map((p) => w.party.room.state(p.state.you))]) {
        const sv = seen.view as CinemaCharadesView;
        assert.equal(sv.film, null);
        assert.equal(sv.gained, null);
        const text = JSON.stringify(sv);
        assert.ok(!text.includes(film.title) && !text.includes(film.script) && !text.includes(`"${film.id}"`));
        looked++;
      }
    };
    await w.startGame(ID);
    await w.finish();
    assert.deepEqual(w.party.room.errors, []);
    assert.ok(looked > 100);
  } finally { await w.close(); }
});

test('Cinema Charades scoring: 100, 80, 60, then 40, and the actor earns from each', () => withWorld(6, async (w) => {
  const { a, film, others } = await acting(w);
  for (const i of others) assert.equal(await guess(w, i, film.id), true);
  assert.deepEqual(others.map((i) => w.phones[i].me.points), [100, 80, 60, 40, 40]);
  const actor = w.phones[a].me.points;
  assert.ok(actor > 5 * 40 && actor <= 5 * 60, `${actor}`);
  assert.equal(await guess(w, others[0], film.id), false, 'a second right guess');
  const from = w.clock.now();
  await w.runUntil('reveal');
  assert.ok(w.clock.now() - from < 2000, 'the turn ends when everyone has it');
  assert.equal(tvView(w).gained![w.phones[a].state.you!], actor);
}));

test('Cinema Charades: a wrong guess waits 3 seconds, and repeating it adds nothing', () => withWorld(4, async (w) => {
  const { a, film, others: [i, j] } = await acting(w);
  assert.equal(await guess(w, i, wrong(film.id)), true);
  const until = view(w, i).me!.waitUntil;
  assert.deepEqual(view(w, i).me!.tried, [wrong(film.id)]);
  assert.deepEqual(view(w, j).me!.tried, [], 'nobody else is told');
  assert.equal(await guess(w, i, film.id), false, 'too soon');
  await w.run(1500);
  assert.equal(await guess(w, i, wrong(film.id)), false);
  assert.equal(view(w, i).me!.waitUntil, until);
  await w.run(1600);
  assert.equal(await guess(w, i, wrong(film.id)), false, 'still wrong, still no new wait');
  assert.equal(view(w, i).me!.waitUntil, until);
  assert.equal(await guess(w, i, film.id), true);
  assert.equal(await guess(w, a, film.id), false, 'the actor cannot guess');
  for (const junk of [null, 7, {}, 'no-such-film', '__proto__']) assert.equal(await guess(w, j, junk), false);
}));

test('Cinema Charades: 3 or 4 players act twice, 5 or more once', async () => {
  for (const [n, turns] of [[3, 6], [4, 8], [5, 5]]) {
    await withWorld(n, async (w) => {
      const acted: string[] = [];
      while (w.stage === 'game') {
        assert.equal(tvView(w).turns, turns);
        if (w.state.phaseName === 'up') acted.push(tvView(w).actor);
        await w.tv.cmd({ c: 'skip' });
        await w.settle();
      }
      assert.equal(acted.length, turns);
      assert.ok(acted.every((p, i) => p !== acted[i + 1]));
      for (const p of w.phones) assert.equal(acted.filter((x) => x === p.state.you).length, turns / n);
    });
  }
});

test('Cinema Charades: someone away is passed over, and acts later if they come back', () => withWorld(5, async (w) => {
  const room = w.party.room as any;
  const next = w.phones[indexOf(w, room.game.queue[0])];
  next.dropNetwork();
  await w.runUntil('act');
  await w.run(12_000);
  await w.tv.cmd({ c: 'skip' });
  await w.settle();
  await w.runUntil('up');
  assert.notEqual(tvView(w).actor, next.state.you);
  await next.restoreNetwork();
  await w.settle();
  await w.tv.cmd({ c: 'skip' });
  await w.tv.cmd({ c: 'skip' });
  await w.settle();
  await w.runUntil('up');
  assert.equal(tvView(w).actor, next.state.you);
}));

test('Cinema Charades: the turn ends early when the actor stays gone, or is removed', async () => {
  for (const how of ['drop', 'kick'] as const) {
    await withWorld(5, async (w) => {
      const { a, actor } = await acting(w);
      const from = w.clock.now();
      if (how === 'drop') w.phones[a].dropNetwork(); else await w.tv.cmd({ c: 'kick', player: actor });
      await w.settle();
      if (how === 'drop') { await w.run(3000); assert.equal(w.state.phaseName, 'act', 'a short drop is forgiven'); }
      await w.runUntil('reveal');
      assert.ok(w.clock.now() - from < ACT_MS / 2);
    });
  }
});

test('Cinema Charades: a late player can guess at once and gets a turn', () => withWorld(5, async (w) => {
  const { film } = await acting(w);
  await w.add(1);
  assert.equal(await guess(w, 5, film.id), true);
  assert.equal(tvView(w).turns, 6);
  let acted = 0;
  while (w.stage === 'game') {
    if (w.state.phaseName === 'up' && tvView(w).actor === w.phones[5].state.you) acted++;
    await w.tv.cmd({ c: 'skip' });
    await w.settle();
  }
  assert.equal(acted, 1);
}));

tenSessions(ID, ID, 8);
