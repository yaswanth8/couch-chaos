/** Writes docs/review/cinema-charades.md from the game's film list, for a Telugu speaker to check. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { films, LANGUAGE } from '../src/games/cinema-charades/content.ts';

const dir = new URL('../docs/review/', import.meta.url);
const table = (list: typeof films) => [
  '| Title | Script | Language | Year | Meaning |', '|---|---|---|---|---|',
  ...list.map((f) => `| ${f.title} | ${f.script} | ${LANGUAGE[f.lang]} | ${f.year} | ${f.meaning ?? ''} |`),
].join('\n');
const unsure = films.filter((f) => f.unsure);
const sure = films.filter((f) => !f.unsure);

mkdirSync(dir, { recursive: true });
writeFileSync(new URL('cinema-charades.md', dir), `# Cinema Charades: films to check

Made from \`src/games/cinema-charades/content.ts\` by \`scripts/review-cinema-charades.ts\`. Change the film list, not this file.

${films.length} films: ${films.filter((f) => f.lang === 'te').length} Telugu, ${films.filter((f) => f.lang === 'hi').length} Hindi.

The Telugu and Hindi script and the meanings were written without a source to compare against, so please check them on every row.

## Unsure (${unsure.length})

The title and year were not found together in a source.

${table(unsure)}

## Title and year found in a source (${sure.length})

${table(sure)}
`);
console.log(`${films.length} films, ${unsure.length} unsure`);
