import './style.css';
import { Cushion, plus, Timer, who, type TvScreen } from '../../client/ui.tsx';
import type { RoomState } from '../../shared/protocol.ts';
import { potNow, STRAIN, useChant, useRaidMs } from './breath.tsx';
import { BREATHS, CROSSING } from './rules.ts';
import type { KabaddiView } from './server.ts';

export const KabaddiTv: TvScreen = ({ s, conn }) => {
  const v = s.view as KabaddiView;
  const ms = useRaidMs(s, conn);
  const words = useChant(v, ms);
  const raider = who(s, v.raider);
  const o = v.outcome;
  const defenders = s.players.filter((p) => p.playing && p.id !== v.raider);
  const hits = o?.grabs.filter((g) => g.hit).map((g) => g.id) ?? [];
  const where = o ? (o.how === 'safe' || o.how === 'skipped' ? 'home' : 'deep') : v.phase !== 'raid' ? 'start' : ms < CROSSING ? 'line' : 'deep';
  const name = raider?.name ?? 'They';
  return (
    <main class="kb kb-tv">
      <div class="kb-top">
        <div>
          <h1>{o ? headline(o.how, name) : v.phase === 'raid' ? (ms < CROSSING ? `${name} is coming` : `${name} is over the line`) : `${name} raids`}</h1>
          <p class="lead">{o ? story(s, v, name)
            : v.phase === 'raid' ? STRAIN[v.strain] + (v.slips ? `. ${v.slips} slipped off, and the pot grew.` : '')
              : `${BREATHS[v.breath].name}. ${BREATHS[v.breath].line}`}</p>
        </div>
        {(v.phase === 'raid' || (o && o.how !== 'skipped')) && (
          <p class={`kb-plate ${o && o.how !== 'safe' ? 'lost' : ''}`}><output>{o ? o.pot : potNow(v, ms)}</output></p>
        )}
        {v.phase !== 'raid' && !o && v.double && <p class="kb-plate words"><output>Double points</output></p>}
      </div>
      <div class="kb-mat">
        <div class="kb-home">
          {v.phase === 'raid' || (o && o.how !== 'skipped') ? (
            <p class={`kb-chant ${o ? 'spent' : ''}`} aria-label="kabaddi, kabaddi">
              {words.map((w, i) => <span key={i} style={{ fontSize: `${Math.min(8.4, 2.8 + i * 0.42)}rem` }}>{w}</span>)}
            </p>
          ) : !o && (
            <p class="kb-brief">{v.phase === 'ready' ? (v.again ? `${name}, keep the button held down.` : `${name}, press and hold.`)
              : v.need > 1 ? `${v.need} tackles close together bring ${name} down.` : `One tackle brings ${name} down.`}</p>
          )}
        </div>
        <i class="kb-line" /><i class="kb-back" />
        {defenders.map((p, i) => {
          const g = o?.grabs.find((x) => x.id === p.id);
          const [x, y] = hits.includes(p.id) ? around(hits.indexOf(p.id), hits.length) : post(i, defenders.length);
          return (
            <div key={p.id} class={`kb-who ${g?.hit ? 'hit' : ''}`} style={{ left: `${x}%`, top: `${y}%` }}>
              <Cushion p={p} size="8rem" named />
              {g && <b class="kb-tag">{g.hit ? plus(g.gained) : 'Slipped'}</b>}
            </div>
          );
        })}
        {raider && (
          <div key={v.raid} class={`kb-who kb-runner ${where} ${o?.how ?? ''}`}>
            <Cushion p={raider} size="12rem" named={o?.how !== 'caught'} faded={o ? o.how === 'burst' : undefined} />
            {o?.how === 'safe' && <b class="kb-tag">{plus(o.gained)}</b>}
          </div>
        )}
      </div>
      <p class="count">Raid {v.raid} of {v.raids}</p>
      {!o && v.phase !== 'raid' && <Timer s={s} conn={conn} />}
    </main>
  );
};

const headline = (how: string, name: string) =>
  ({ safe: `${name} got home`, caught: `${name} is caught`, burst: `${name} ran out of breath`, skipped: `${name} stayed home` })[how]!;

function story(s: RoomState, v: KabaddiView, name: string): string {
  const o = v.outcome!;
  if (o.how === 'skipped') return 'No raid this time, and nothing lost.';
  if (o.how === 'burst') return `${o.pot} points gone. All anyone had to do was wait.`;
  if (o.how === 'safe') return { plenty: 'There was plenty of air left.', some: 'There was a bit of air left.', none: 'And only just. The air was nearly gone.' }[o.air];
  const names = o.grabs.filter((g) => g.hit).map((g) => who(s, g.id)?.name).filter(Boolean) as string[];
  if (!names.length) return `${name} goes home with nothing.`;
  const list = names.length < 2 ? names[0] : names.length > 3 ? `${names.length} tacklers` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `${list} split the pot, plus a bonus each.`;
}

/** Where defenders stand, in percent of the mat: up to three ranks, like a real chain. */
function post(i: number, n: number): [number, number] {
  const ranks = n <= 3 ? [n] : n <= 5 ? [Math.floor(n / 2), Math.ceil(n / 2)] : [2, n - 4, 2];
  let r = 0;
  while (i >= ranks[r]) i -= ranks[r++];
  return [[84], [78, 91], [73, 83.5, 94]][ranks.length - 1].map((x) => [x, ((i + 0.5) / ranks[r]) * 92 + 4] as [number, number])[r];
}

/** Tacklers close in around the raider. */
function around(i: number, n: number): [number, number] {
  const a = -Math.PI / 2 + ((i + 0.5) / n) * 2 * Math.PI;
  return [63 + 10.5 * Math.cos(a), 50 + 34 * Math.sin(a)];
}
