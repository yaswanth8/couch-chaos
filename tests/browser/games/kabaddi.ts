import type { Drive } from '../run.ts';
import { CROSSING } from '../../../src/games/kabaddi/rules.ts';

let raids = 0;

/** Raid 1 is held and let go. Raid 2 is caught. Raid 3 starts with a tap by mistake and runs out of breath. The rest are skipped. */
export default async function kabaddi(d: Drive) {
  if (d.phase === 'set') raids++;
  if (raids > 3) { d.skip(); return; }
  const ids: string[] = await Promise.all(d.phones.map((_, i) => d.viewOf(i)?.role));
  const r = ids.indexOf('raider');
  const me = d.phones[r];
  const others = d.phones.filter((_, i) => i !== r);
  const small = r === 0 ? 3 : 0;
  if (!me) return;

  const press = async () => {
    const box = await me.locator('.kb-hold').boundingBox();
    await me.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await me.mouse.down();
  };

  if (d.phase === 'set' && raids === 1) { await d.sleep(300); await d.shot('set', [r, small]); await d.fits('set'); }
  if (d.phase === 'ready') {
    if (raids === 3 && !d.view.again) {
      await press(); await d.sleep(60); await me.mouse.up();
      return;
    }
    if (d.view.again) await d.shot('again', [r]);
    await press();
  }
  if (d.phase === 'raid') {
    if (raids === 3 && !d.view.again) return;
    await d.sleep(CROSSING - 700);
    if (raids === 1) { await d.shot('line', [r, small]); await d.fits('line'); }
    await d.sleep(500);
    if (raids === 1) {
      await others[1].locator('.kb-tackle').dblclick({ timeout: 2000 }).catch(() => {});
      await d.sleep(900);
      await d.shot('raid', [r, small, d.phones.indexOf(others[1])]); await d.fits('raid');
      await me.mouse.up();
    } else if (raids === 2) {
      await d.sleep(1200);
      await d.shot('deep', [r]);
      await Promise.all(others.slice(0, 5).map((p) => p.locator('.kb-tackle').tap({ timeout: 2000 }).catch(() => {})));
      await me.mouse.up();
    } else {
      // Held to the very end, with the last word of breath on the TV.
      await d.sleep(5600);
      await d.shot('strain', [r]); await d.fits('strain');
    }
  }
  if (d.phase === 'result') {
    await me.mouse.up();
    await d.sleep(500);
    await d.shot(`result${raids}-${d.view.outcome.how}`, [r, small]); await d.fits('result');
    d.skip();
  }
}
