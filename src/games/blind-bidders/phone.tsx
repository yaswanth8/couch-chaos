import { useState } from 'preact/hooks';
import { buzz, Timer, who, type PhoneScreen } from '../../client/ui.tsx';
import { Coin, coinsWord, Mark, WORD } from './marks.tsx';
import type { BlindBiddersView } from './server.ts';
import './style.css';
import { TRAITS, type Trait } from './traits.ts';

type Mine = NonNullable<BlindBiddersView['mine']>;

export const BlindBiddersPhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as BlindBiddersView;
  if (v.phase === 'tally') return <Tally v={v} id={me.id} />;
  if (!v.mine) return <main class="center"><h1>You’re in soon</h1><p>Your coins are being counted.</p></main>;
  const coins = v.coins[me.id] ?? 0;
  if (v.phase === 'taste') {
    const ok = v.done.includes(me.id);
    return (
      <main class="bb-taste">
        <h1>Your taste</h1>
        <p>Every lot has two of these. This is what each is worth to you, in points. Keep it secret.</p>
        <ul>
          {[...TRAITS].sort((a, b) => v.mine!.taste[b] - v.mine!.taste[a]).map((t) => (
            <li key={t}><Mark t={t} /><b>{WORD[t]}</b><span class="num">{v.mine!.taste[t]}</span></li>
          ))}
        </ul>
        <button class="big" disabled={ok} onClick={() => { buzz(15); void act({ k: 'ok' }); }}>{ok ? 'Waiting for the others' : 'Got it'}</button>
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  const lot = v.lot!;
  if (v.phase === 'reveal') {
    const { winner, price, bids, tie } = v.sold!;
    const mine = bids.find((b) => b.id === me.id);
    const won = winner === me.id;
    const said = !mine ? 'You didn’t bid.' : mine.n ? `You bid ${mine.n}.` : 'You passed.';
    return (
      <main class={`center bb-sold ${won ? 'bb-won' : ''}`}>
        <h1>{won ? 'It’s yours' : winner ? `${who(s, winner)?.name ?? 'Someone'} got it` : 'Nobody wanted it'}</h1>
        <p class="bb-name">{lot.name}</p>
        {won
          ? <p>You paid {coinsWord(price)}. It’s worth {v.mine.worth} points to you{v.mine.worth >= price ? '.' : ', so that one hurt.'}</p>
          : <p>{winner ? `Sold for ${coinsWord(price)}. ` : ''}{said} It was worth {v.mine.worth} to you.</p>}
        {tie && <p>{tie === 'coins' ? 'A tie. The fuller purse wins.' : 'A tie. The quicker bid wins.'}</p>}
        <Purse coins={coins} mine={v.mine} />
      </main>
    );
  }
  return (
    <main class="bb-bid">
      <h1 class="bb-name">{lot.name}</h1>
      <Taste mine={v.mine} on={lot.traits} />
      <Bidding key={v.n} v={v} mine={v.mine} coins={coins} locked={v.done.includes(me.id)} act={act} />
      <Timer s={s} conn={conn} />
    </main>
  );
};

const Purse = ({ coins, mine }: { coins: number; mine: Mine }) => (
  <p class="bb-purse"><span><Coin /><b>{coinsWord(coins)}</b> left</span>{mine.won > 0 && <span><b>{mine.won}</b> points won</span>}</p>
);

/** All six traits, with this lot's two picked out and added up. */
const Taste = ({ mine, on }: { mine: Mine; on: Trait[] }) => (
  <section class="bb-worth">
    <ul>
      {TRAITS.map((t) => (
        <li key={t} class={on.includes(t) ? 'bb-on' : ''}><Mark t={t} /><span>{WORD[t]}</span><b>{mine.taste[t]}</b></li>
      ))}
    </ul>
    <p>Worth <strong class="num">{mine.worth}</strong> points to you</p>
  </section>
);

function Bidding({ v, mine, coins, locked, act }: {
  v: BlindBiddersView; mine: Mine; coins: number; locked: boolean; act: (a: unknown) => Promise<boolean>;
}) {
  const [n, setN] = useState(0);
  // The server never repeats a bid while bidding is open, so the amount is only remembered here.
  const [sent, setSent] = useState<number | null>(null);
  const next = mine.nextWorth !== null && <p class="bb-next">The next lot is worth {mine.nextWorth} to you.</p>;
  if (!coins) {
    return <div class="bb-wait"><h2>Your purse is empty</h2><p>Sit back and see who else runs out.{mine.won > 0 && ` You have ${mine.won} points in lots.`}</p></div>;
  }
  if (locked || sent !== null) {
    return (
      <div class="bb-wait">
        <h2>{sent === 0 ? 'You passed' : sent ? `You bid ${sent}` : 'You’re locked in'}</h2>
        <p>Give nothing away.</p>
        {next}
        <Purse coins={coins} mine={mine} />
      </div>
    );
  }
  const to = (x: number) => { buzz(8); setN(Math.max(0, Math.min(coins, x))); };
  const lock = () => { buzz(20); setSent(n); void act({ k: 'bid', lot: v.n, n }).then((ok) => { if (!ok) setSent(null); }); };
  const gain = mine.worth - n;
  return (
    <>
      <Purse coins={coins} mine={mine} />
      <div class="bb-control">
        <div class="bb-row">
          <button aria-label="5 less" disabled={!n} onClick={() => to(n - 5)}>−5</button>
          <button aria-label="1 less" disabled={!n} onClick={() => to(n - 1)}>−1</button>
          <output>{n}</output>
          <button aria-label="1 more" disabled={n === coins} onClick={() => to(n + 1)}>+1</button>
          <button aria-label="5 more" disabled={n === coins} onClick={() => to(n + 5)}>+5</button>
        </div>
        <input type="range" min={0} max={coins} value={n} aria-label="Your bid" aria-valuetext={coinsWord(n)} onInput={(e) => setN(Number(e.currentTarget.value))} />
        <p class={gain < 0 ? 'bb-bad' : ''}>
          {!n ? 'Slide to bid, or pass and keep your coins.' : gain > 0 ? `Win at ${n} and you’re up ${gain}.` : gain ? `Too much. You’d be down ${-gain}.` : 'You’d only break even.'}
        </p>
      </div>
      <button class="big" onClick={lock}>{n ? `Bid ${n}` : 'Pass on this one'}</button>
      {next}
    </>
  );
}

function Tally({ v, id }: { v: BlindBiddersView; id: string }) {
  const row = v.tally!.find((r) => r.id === id);
  if (!row) return <main class="center"><h1>All sold</h1></main>;
  return (
    <main class="bb-tally">
      <h1>{row.total} points</h1>
      <ul>
        {row.lots.map((l) => <li key={l.name}><span>{l.name}<small>Paid {l.paid}</small></span><b>{l.worth}</b></li>)}
        <li><span>{row.lots.length ? 'Coins left' : 'You bought nothing. Coins left'}</span><b>{row.coins}</b></li>
      </ul>
    </main>
  );
}
