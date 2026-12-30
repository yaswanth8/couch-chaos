import type { JSX } from 'preact';
import type { Trait } from './traits.ts';

export const WORD: Record<Trait, string> = {
  shiny: 'Shiny', haunted: 'Haunted', edible: 'Edible', antique: 'Antique', noisy: 'Noisy', fluffy: 'Fluffy',
};

// One colour each. Holes are cut out, so a mark works on any background.
const PATHS: Record<Trait, JSX.Element> = {
  shiny: <path d="M19 5Q21.5 18.5 35 21Q21.5 23.5 19 37Q16.5 23.5 3 21Q16.5 18.5 19 5ZM37 27Q38.2 34.8 46 36Q38.2 37.2 37 45Q35.8 37.2 28 36Q35.8 34.8 37 27ZM38 3Q39 9 45 10Q39 11 38 17Q37 11 31 10Q37 9 38 3Z" />,
  haunted: <path fill-rule="evenodd" d="M24 3C13.5 3 7 11 7 21V44L12.7 39L18.3 45L24 39L29.7 45L35.3 39L41 44V21C41 11 34.5 3 24 3ZM17.5 16A3.5 4.5 0 1 1 17.5 25A3.5 4.5 0 1 1 17.5 16ZM30.5 16A3.5 4.5 0 1 1 30.5 25A3.5 4.5 0 1 1 30.5 16Z" />,
  edible: <path fill-rule="evenodd" d="M24 4A20 20 0 1 0 44 25A7 7 0 0 1 35.5 18.500A7 7 0 0 1 28 12A7 7 0 0 1 24 4ZM16 14A3.2 3.2 0 1 1 15.9 14ZM14 27A3.2 3.2 0 1 1 13.9 27ZM26 23A3.2 3.2 0 1 1 25.9 23ZM27 34A3.2 3.2 0 1 1 26.9 34Z" />,
  antique: <path fill-rule="evenodd" d="M15 3H33V8H30V13C38 16 42 22 40 29C38.5 35 33 38 30 40V41H34V46H14V41H18V40C15 38 9.5 35 8 29C6 22 10 16 18 13V8H15ZM12.5 24L17 28L21 24L24 28L27 24L31 28L35.5 24V20L31 24L27 20L24 24L21 20L17 24L12.5 20Z" />,
  noisy: <path d="M4 18H12L28 7V41L12 30H4ZM12 32L17 35V44H12ZM32.5 17.500Q38 24 32.5 30.500L35.5 33Q43 24 35.5 15ZM37.5 11.500Q48 24 37.5 36.500L40.5 39Q53 24 40.5 9Z" transform="translate(-2)" />,
  fluffy: <path fill-rule="evenodd" d="M13 38A8 8 0 0 1 5 28A8 8 0 0 1 9 15A9 9 0 0 1 22 8A9 9 0 0 1 37 12A8 8 0 0 1 43 25A8 8 0 0 1 36 38V45H31V40A9 9 0 0 1 18 40V45H13ZM24 16C18 16 16 20 17 26C18 31 21 34 24 34C27 34 30 31 31 26C32 20 30 16 24 16ZM21 21A2 2 0 1 1 20.9 21ZM27 21A2 2 0 1 1 26.9 21Z" />,
};

export const Mark = ({ t }: { t: Trait }) => <svg class="bb-mark" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">{PATHS[t]}</svg>;

/** Marks always come with their word. */
export const Traits = ({ list }: { list: readonly Trait[] }) => (
  <ul class="bb-traits">{list.map((t) => <li key={t}><Mark t={t} />{WORD[t]}</li>)}</ul>
);

export const Coin = () => (
  <svg class="bb-coin" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#ffd43b" /><circle cx="12" cy="12" r="7.5" fill="none" stroke="#a86400" stroke-width="2" />
  </svg>
);

export const coinsWord = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
