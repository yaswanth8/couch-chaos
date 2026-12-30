import type { ComponentChildren } from 'preact';
import { ROLES, type RoleId } from './roles.ts';

/** A strip of paper folded in three. The same page is drawn in each third, so it really unfolds. */
export function Chit({ role, wait = 0, cover, tone }: {
  role: RoleId | null; wait?: number; cover?: ComponentChildren; tone?: 'donga';
}) {
  const r = role && ROLES[role];
  const page = r && (
    <span class="rr-page"><b>{r.name}</b><i lang="te">{r.te}</i><small>{r.means}</small></span>
  );
  return (
    <span class={`rr-chit ${r ? 'open' : ''} ${tone ?? ''}`} style={{ '--wait': `${wait}s` } as any}>
      <span class="rr-third mid"><span class="rr-face">{page}</span></span>
      <span class="rr-third low" aria-hidden="true"><span class="rr-face">{page}</span><span class="rr-back" /></span>
      <span class="rr-third top" aria-hidden="true"><span class="rr-face">{page}</span><span class="rr-back">{cover}</span></span>
    </span>
  );
}
