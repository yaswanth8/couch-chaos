/** Writes docs/review/podupu-kathalu.md, a sheet for a Telugu speaker to check. Run: npx tsx scripts/podupu-kathalu-review.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { riddles, things } from '../src/games/podupu-kathalu/content.ts';

const rank = (r: (typeof riddles)[number]) => (r.unsure ? 0 : r.note ? 1 : r.source === 'new' ? 2 : 3);
const sorted = riddles.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r);
const count = (s: string) => riddles.filter((r) => r.source === s).length;
const rows = sorted.map((r, i) => {
  const a = things[r.id];
  const source = r.url ? `[${r.source}](${encodeURI(r.url)})` : r.source;
  return `| ${i + 1} | ${r.unsure ? 'Check first' : ''} | ${r.te} | ${r.tl} | ${r.en} | ${a.te}<br>${a.tl}<br>${a.en} | ${source} | ${r.note ?? ''} |`;
});
const used = new Set(riddles.flatMap((r) => [r.id, ...r.wrong]));
const list = [...used].map((id) => things[id]).map((x) => `| ${x.te} | ${x.tl} | ${x.en} |`);

mkdirSync('docs/review', { recursive: true });
writeFileSync('docs/review/podupu-kathalu.md', `# Podupu Kathalu: check the Telugu

Made from \`src/games/podupu-kathalu/content.ts\` by \`scripts/podupu-kathalu-review.ts\`. Change the content, not this page.

${riddles.length} riddles: ${count('traditional')} traditional, ${count('new')} new. The least certain come first. "Traditional" means the riddle was found at the link. Small wording differences from the version your family tells are likely, so correct any that sound wrong. "New" means it was written for this game.

For each one: is the spelling right, would someone say it this way, and does the answer fit?

| # | | Telugu | English letters | Meaning | Answer | Source | Note |
|---|---|---|---|---|---|---|---|
${rows.join('\n')}

## Every answer shown on a button

| Telugu | English letters | English |
|---|---|---|
${list.join('\n')}
`);
console.log(`${riddles.length} riddles written`);
