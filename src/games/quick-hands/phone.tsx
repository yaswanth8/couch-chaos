import { buzz, plus, type PhoneScreen } from '../../client/ui.tsx';
import type { QuickHandsView } from './server.ts';
import { Glyph } from './shape.tsx';
import { RULES } from './rules.ts';

export const QuickHandsPhone: PhoneScreen = ({ s, me, act }) => {
  const v = s.view as QuickHandsView;
  if (v.phase === 'wave') return <main class="center"><h1>{RULES[v.kind].name}</h1><p>{RULES[v.kind].rule}</p></main>;
  if (!v.hand) return <main class="center"><h1>You’re in soon</h1><p>You get tiles on the next card.</p></main>;
  const mine = v.results?.find((r) => r.id === me.id);
  const say = v.phase === 'snap'
    ? mine ? (mine.right ? `${plus(mine.gained)} in ${(mine.ms / 1000).toFixed(2)}s` : `Wrong tile. ${plus(mine.gained)}`)
      : v.match === null ? 'You had no match. Good restraint.' : 'You had it.'
    : v.tapped !== null ? 'Slapped' : 'Learn your tiles. Look up.';
  return (
    <main class="hand">
      <p class="hand-say" role="status">{say}</p>
      <div class="tiles">
        {v.hand.map((t, i) => {
          const state = v.phase === 'snap' ? (v.match === i ? 'right' : v.tapped === i ? 'wrong' : 'dim') : v.tapped === i ? 'on' : v.tapped !== null ? 'dim' : '';
          return (
            <button key={i} class={`tile ${state}`}
              // Pointer down, not click: a click waits for the finger to lift.
              onPointerDown={() => { if (v.phase === 'flash' && v.tapped === null) { buzz(20); void act({ k: 'tap', i }); } }}>
              <Glyph t={t} /><span>{t.c}</span>
            </button>
          );
        })}
      </div>
    </main>
  );
};
