import { Cushion, Timer, who, type TvScreen } from '../../client/ui.tsx';
import type { RoomState } from '../../shared/protocol.ts';
import { Coin, Mark, Traits, WORD } from './marks.tsx';
import type { BlindBiddersView } from './server.ts';
import './style.css';
import { TRAITS } from './traits.ts';

export const BlindBiddersTv: TvScreen = ({ s, conn }) => {
  const v = s.view as BlindBiddersView;
  if (v.phase === 'taste') {
    return (
      <main class="stage bb-stage">
        <h1>What do you love?</h1>
        <p class="lead">Every lot has two of these. Your phone says what each is worth to you. Yours is not like theirs.</p>
        <ul class="bb-six">{TRAITS.map((t) => <li key={t}><Mark t={t} /><b>{WORD[t]}</b></li>)}</ul>
        <Room s={s} v={v} />
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  if (v.phase === 'tally') return <Tally s={s} v={v} />;
  const lot = v.lot!;
  const tag = (
    <article class="bb-tag" key={v.n}>
      <p class="bb-no">Lot {v.n} of {v.of}</p>
      <h1>{lot.name}</h1>
      <p class="bb-note">{lot.note}</p>
      <Traits list={lot.traits} />
      {v.sold?.winner && <b class="bb-stamp">Sold</b>}
    </article>
  );
  if (v.phase === 'reveal') {
    const { winner, price, bids, tie } = v.sold!;
    const top = Math.max(1, price);
    const silent = s.players.filter((p) => p.playing && !bids.some((b) => b.id === p.id)).map((p) => ({ id: p.id, n: -1 }));
    return (
      <main class="stage bb-stage bb-reveal">
        {tag}
        <section>
          <h2>{winner ? `${who(s, winner)?.name ?? 'Someone'} pays ${price}` : 'Nobody wanted it'}</h2>
          {tie && <p class="bb-tie">{tie === 'coins' ? 'A tie. The fuller purse wins.' : 'A tie on coins too. The quicker bid wins.'}</p>}
          <ol class="bb-bids">
            {[...bids, ...silent].map(({ id, n }) => {
              const p = who(s, id);
              return p && (
                <li key={id} class={id === winner ? 'bb-top' : ''}>
                  <Cushion p={p} size="3.9rem" faded={false} />
                  <b>{p.name}</b>
                  <span class="bb-bar"><i style={{ width: `${(Math.max(0, n) / top) * 100}%` }} /></span>
                  <strong>{n > 0 ? n : n ? 'no bid' : 'pass'}</strong>
                  <span class="bb-left"><Coin />{v.coins[id] ?? 0}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </main>
    );
  }
  return (
    <main class="stage bb-stage">
      {tag}
      {v.next
        ? <div class="bb-coming"><span>The next lot is</span><Traits list={v.next} /></div>
        : <div class="bb-coming"><span>Last lot. Coins left over are worth 1 point each.</span></div>}
      <Room s={s} v={v} />
      <Timer s={s} conn={conn} />
    </main>
  );
};

/** Everyone, their coins, and who is locked in. */
const Room = ({ s, v }: { s: RoomState; v: BlindBiddersView }) => (
  <ul class="bb-room">
    {s.players.filter((p) => p.playing).map((p) => (
      <li key={p.id} class={v.done.includes(p.id) ? 'bb-in' : ''}>
        <Cushion p={p} size="6.4rem" named />
        <span class="bb-left"><Coin />{v.coins[p.id] ?? 0}</span>
        {v.done.includes(p.id) && <svg class="tick" viewBox="0 0 24 24" aria-label="locked in"><circle cx="12" cy="12" r="12" /><path d="M6.5 12.500l3.7 3.700L17.5 8.5" /></svg>}
      </li>
    ))}
  </ul>
);

function Tally({ s, v }: { s: RoomState; v: BlindBiddersView }) {
  const rows = v.tally!;
  const top = Math.max(1, rows[0]?.total ?? 1);
  return (
    <main class="stage bb-stage bb-tally">
      <h1>All sold</h1>
      <p class="bb-key"><span><i class="bb-lots" />What your lots are worth to you</span><span><i class="bb-coins" />Coins left</span></p>
      <ol>
        {rows.map((r) => {
          const p = who(s, r.id);
          return p && (
            <li key={r.id}>
              <Cushion p={p} size="3.9rem" faded={false} />
              <b>{p.name}</b>
              <span class="bb-sum">
                {r.worth > 0 && <i class="bb-lots" style={{ width: `${(r.worth / top) * 100}%` }}>{r.worth}</i>}
                {r.coins > 0 && <i class="bb-coins" style={{ width: `${(r.coins / top) * 100}%` }}>{r.coins}</i>}
              </span>
              <span>{r.lots.length === 1 ? '1 lot' : `${r.lots.length} lots`}</span>
              <strong>{r.total}</strong>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
