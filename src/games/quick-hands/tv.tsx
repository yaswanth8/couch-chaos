import { Cushion, plus, who, type TvScreen } from '../../client/ui.tsx';
import type { Card, Wave } from './deal.ts';
import { RULES } from './rules.ts';
import type { QuickHandsView } from './server.ts';
import { Glyph, HEX } from './shape.tsx';

const Face = ({ card, kind }: { card: Card; kind: Wave }) => (
  <div class="flash-card">
    {kind === 'read' ? <strong style={{ color: HEX[card.ink] }}>{card.c}<br />{card.s}</strong> : <><Glyph t={card} /><span>{card.c}</span></>}
  </div>
);

export const QuickHandsTv: TvScreen = ({ s }) => {
  const v = s.view as QuickHandsView;
  if (v.phase === 'wave') {
    return <main class="stage"><h1 class="huge">{RULES[v.kind].name}</h1><p class="lead">{RULES[v.kind].rule}</p></main>;
  }
  return (
    <main class="stage snap">
      <div class="slot">{v.card ? <Face key={`${v.wave}-${v.turn}`} card={v.card} kind={v.kind} /> : <div class="flash-card back"><b>Eyes up</b></div>}</div>
      {v.results && (
        <ol class="slaps">
          {v.results.length ? v.results.map((r) => {
            const p = who(s, r.id);
            return p && (
              <li key={r.id} class={r.right ? '' : 'wrong'}>
                <Cushion p={p} size="4.6rem" faded={false} /><b>{p.name}</b>
                <span>{r.right ? `${(r.ms / 1000).toFixed(2)}s` : 'wrong'}</span><em>{plus(r.gained)}</em>
              </li>
            );
          }) : <li>Nobody slapped.</li>}
        </ol>
      )}
      <p class="rule">{RULES[v.kind].name}</p>
      <p class="count">Card {v.turn} of {v.turns}</p>
    </main>
  );
};
