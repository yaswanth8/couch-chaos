import { kind, type KindId } from './content.ts';
import type { Change } from './deal.ts';

export const the = (k: KindId) => `The ${kind(k).name.toLowerCase()}`;

export function say(c: Change): string {
  switch (c.twist) {
    case 'moved': return `${the(c.kind)} moved`;
    case 'swapped': return `${the(c.kind)} and ${the(c.other!).toLowerCase()} traded places`;
    case 'colour': return `${the(c.kind)} went from ${c.from} to ${c.to}`;
    case 'turned': return `${the(c.kind)} flipped upside down`;
    case 'vanished': return `${the(c.kind)} vanished`;
    case 'appeared': return `${the(c.kind)} appeared`;
  }
}
