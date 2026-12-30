import { Claim, Crew, Cushion, fmt, plus, Timer, who, type TvScreen } from '../../client/ui.tsx';
import type { Call, StraightFaceView } from './server.ts';

export const StraightFaceTv: TvScreen = ({ s, conn }) => {
  const v = s.view as StraightFaceView;
  const ids = s.players.filter((p) => p.playing).map((p) => p.id);
  if (v.phase === 'dial') {
    return (
      <main class="stage">
        <h1>Truth or lie?</h1>
        <p class="lead">Everyone has a true fact on their phone. Choose the number you’ll tell the room.</p>
        <Crew s={s} ids={ids} done={v.locked} size="8rem" />
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  const c = v.claim!;
  const teller = who(s, c.teller);
  const right: Call | null = c.truth === null ? null : c.number < c.truth ? 'low' : c.number > c.truth ? 'high' : 'true';
  return (
    <main class="stage telling">
      <div class="speaker">
        {teller && <Cushion p={teller} size="17rem" named faded={false} />}
        <blockquote class="bubble"><Claim text={c.text} n={c.number} year={c.year} /></blockquote>
      </div>
      {c.calls ? (
        <>
          <p class="verdict">{right === 'true' ? 'That was true' : `It’s really ${fmt(c.truth!, c.year)}`}
            {teller && <span>{teller.name} {plus(c.gained?.[c.teller] ?? 0)}</span>}</p>
          <div class="columns">
            {([['low', 'Too low'], ['true', 'True'], ['high', 'Too high']] as const).map(([k, label]) => (
              <section key={k} class={right === k ? 'right' : ''}>
                <h2>{label}{right === k && ' +100'}</h2>
                <Crew s={s} ids={ids.filter((id) => c.calls![id] === k)} size="5rem" />
              </section>
            ))}
          </div>
        </>
      ) : (
        <>
          <p class="lead">{teller?.name}, sell it. Everyone else: too low, true or too high?</p>
          <Crew s={s} ids={ids.filter((id) => id !== c.teller)} done={c.called} size="6rem" />
          <Timer s={s} conn={conn} />
        </>
      )}
      <p class="count">{v.turn} of {v.turns}</p>
    </main>
  );
};
