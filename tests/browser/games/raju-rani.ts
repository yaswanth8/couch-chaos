import type { Drive } from '../run.ts';
import type { RajuRaniView } from '../../../src/games/raju-rani/server.ts';

export default async (d: Drive) => {
  const v = d.view as RajuRaniView;
  if (v.round > 3) { d.skip(); return; }
  const mine = d.phones.map((_, i) => d.viewOf(i) as RajuRaniView | undefined);
  const at = (role: string) => mine.findIndex((m) => m?.me?.role === role);
  if (d.phase === 'claim') {
    if (d.first) { await d.shot('folded', [0]); await d.fits('folded'); }
    await d.each((p) => d.tap(p, '.rr-unfold:not([disabled])'));
    await d.sleep(900);
    if (v.round < 3) {
      const now = d.phones.map((_, i) => d.viewOf(i) as RajuRaniView | undefined);
      const donga = now.findIndex((m) => m?.me?.role === 'donga');
      const police = now.findIndex((m) => m?.me?.role === 'police');
      await d.shot(`claim${v.round}`, [0, 3, donga, police].filter((i) => i >= 0));
      await d.fits('claim');
    }
    await d.each(async (p, i) => {
      await d.sleep(i * 60);
      // Double taps, and one change of mind.
      await p.dblclick(`.rr-pot button:nth-child(${1 + ((i + v.round) % 4)})`, { timeout: 400 }).catch(() => {});
      if (i === 2) await d.tap(p, '.rr-pot button:nth-child(5)');
    });
  } else if (d.phase === 'accuse') {
    await d.sleep(2600);
    if (v.round < 3) { await d.shot(`accuse${v.round}`, [0, 3, at('police')].filter((i) => i >= 0)); await d.fits('accuse'); }
    const police = at('police');
    await d.each(async (p, i) => {
      await d.tap(p, `.rr-suspects button:nth-child(${1 + (i % 3)})`);
      if (i === police) await d.tap(p, '.rr-hand > .big');
    });
    if (v.round === 1) await d.shot('picked', [Math.max(0, police), 6]);
  } else {
    await d.sleep(2400);
    if (v.round < 3) { await d.shot(`reveal${v.round}`, [0, 3]); await d.fits('reveal'); }
    d.skip();
  }
};
