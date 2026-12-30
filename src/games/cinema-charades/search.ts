import { films, type Film } from './content.ts';

const SPOKEN: Record<string, string> = { three: '3', twelfth: '12th' };

/** How a title sounds, so that the many English spellings of one word come out the same. */
export function sound(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/[^a-z0-9]+/).map((w) => SPOKEN[w] ?? w).join('')
    .replace(/([bcdgjkpst])h/g, '$1')
    .replace(/ph|f/g, 'p').replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k').replace(/x/g, 'ks')
    .replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/ou/g, 'u').replace(/[ae]y/g, 'ai')
    .replace(/(.)\1+/g, '$1');
}

const list = films.map((f) => {
  const words = f.title.split(/[^A-Za-z0-9]+/).filter(Boolean);
  return {
    f, whole: sound(f.title),
    // From each word to the end, so typing can start at any word.
    from: words.map((_, i) => sound(words.slice(i).join(' '))),
    initials: words.map((w) => w[0]).join('').toLowerCase(),
  };
});

/** Fewest changes that turn `a` into the start of `b`. */
function slips(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return Math.min(...row);
}

/** Films that match what has been typed so far, best first. */
export function search(typed: string, limit = 5): Film[] {
  const native = typed.trim();
  if (/[\u0900-\u097f\u0c00-\u0c7f]/.test(native)) return films.filter((f) => f.script.includes(native)).slice(0, limit);
  const q = sound(typed);
  if (!q) return [];
  const letters = typed.toLowerCase().replace(/[^a-z0-9]/g, '');
  const allowed = q.length >= 8 ? 2 : q.length >= 4 ? 1 : 0;
  return list
    .map((x) => {
      if (x.whole === q) return { x, rank: 0 };
      if (letters.length >= 3 && x.initials === letters) return { x, rank: 1 };
      if (x.whole.startsWith(q)) return { x, rank: 2 };
      if (x.from.some((w) => w.startsWith(q))) return { x, rank: 3 };
      if (q.length >= 3 && x.whole.includes(q)) return { x, rank: 4 };
      if (!allowed) return { x, rank: Infinity };
      const n = Math.min(...x.from.map((w) => slips(q, w)));
      return { x, rank: n <= allowed ? 4 + n : Infinity };
    })
    .filter((r) => r.rank < Infinity)
    .sort((a, b) => a.rank - b.rank || a.x.f.title.length - b.x.f.title.length || (a.x.f.id < b.x.f.id ? -1 : 1))
    .slice(0, limit).map((r) => r.x.f);
}
