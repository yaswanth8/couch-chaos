import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { between, pickOne, shuffle } from '../../shared/rng.ts';
import {
  BREATHS, CATCH, catchAt, CROSSING, FALSE_START, judge, RAID_MS, SILENCE, SLIP, tackleRule, worth, type Breath, type Grab,
} from './rules.ts';

export interface KabaddiOutcome {
  how: 'safe' | 'caught' | 'burst' | 'skipped';
  /** What was at stake, doubled in the last round. */
  pot: number;
  /** What the raider took home. */
  gained: number;
  stop: number;
  /** A rough idea of how much breath was left. The exact limit is never sent. */
  air: 'plenty' | 'some' | 'none';
  grabs: { id: string; ms: number; hit: boolean; gained: number }[];
}

export interface KabaddiView {
  phase: 'set' | 'ready' | 'raid' | 'result';
  role: 'raider' | 'defender' | null;
  raider: string;
  breath: Breath;
  /** Tackles needed, and how close together in ms. */
  need: number;
  within: number;
  raid: number;
  raids: number;
  double: boolean;
  /** The raider tapped instead of holding, and may press again. */
  again: boolean;
  /** How hard the raider is breathing. Loosely tied to the hidden limit. */
  strain: 0 | 1 | 2;
  /** Tackles that failed so far, without names. */
  slips: number;
  /** Your own tackle. */
  mine: null | 'holding' | 'slipped';
  /** Set once the raid has stopped and the last taps are still arriving. Says nothing about who won. */
  stop: number | null;
  outcome: KabaddiOutcome | null;
}

const SETTLE_MS = 500;
const KINDS = Object.keys(BREATHS) as Breath[];

export const kabaddi: GameModule = {
  id: 'kabaddi',
  name: 'Kabaddi',
  tagline: 'Hold your breath, grab the points, get home.',
  howTo: [
    'Raider: hold the button. The pot grows faster the longer you stay. Let go to run home with it.',
    'Stay too long and your breath runs out. Then you lose the pot.',
    'Defenders: one tackle each. Tackle together to split the pot. Too few, and they slip off and feed it.',
  ],
  minutes: 5,
  create: (ctx) => new Kabaddi(ctx),
};

class Kabaddi implements Game {
  private lap = 0;
  private laps = 0;
  private queue: string[] = [];
  private raid = 0;
  private raider = '';
  private breath: Breath = 'steady';
  private limit = 0;
  /** When the raider starts to look tired, then desperate. */
  private tired: [number, number] = [0, 0];
  private rule = tackleRule(2);
  private falseStarts = 0;
  // One raid
  private grabs: Grab[] = [];
  private released: number | null = null;
  private lastStill = 0;
  /** The latest moment any phone has told us about. */
  private seen = 0;
  private stop: number | null = null;
  private outcome: KabaddiOutcome | null = null;

  constructor(private ctx: GameContext) {}

  start() { this.nextRaid(); }

  private anyone() { return this.ctx.players().some((p) => this.ctx.present(p)); }
  private defenders() { return this.ctx.players().filter((p) => p !== this.raider); }
  private readRule() { this.rule = tackleRule(this.defenders().filter((p) => this.ctx.present(p)).length); }

  private nextRaid() {
    const here = this.queue.findIndex((p) => this.ctx.connected(p));
    let i = here >= 0 ? here : this.queue.findIndex((p) => this.ctx.present(p));
    // With the whole room gone, keep the turns until it pauses. Otherwise the game would run itself out.
    if (i < 0 && !this.anyone() && this.queue.length) i = 0;
    if (i < 0) { this.nextLap(); return; }
    // Someone who is away keeps their place and raids later in the round.
    [this.raider] = this.queue.splice(i, 1);
    const { rng } = this.ctx;
    this.raid++;
    this.breath = pickOne(rng, KINDS);
    this.limit = Math.round(between(rng, ...BREATHS[this.breath].limit));
    this.tired = [this.limit * between(rng, 0.45, 0.62), this.limit * between(rng, 0.66, 0.98)];
    this.falseStarts = 0;
    this.outcome = null;
    this.clear();
    this.readRule();
    this.ctx.phase('set', 4200, () => this.ready());
  }

  private nextLap() {
    const players = this.ctx.players();
    if ((this.lap && this.lap >= this.laps) || !players.length) { this.ctx.end(); return; }
    this.lap++;
    // Someone joining can shorten the game, but never past a round that has begun or before the double one.
    this.laps = Math.max(this.lap, players.length <= 4 ? 3 : 2);
    this.queue = shuffle(this.ctx.rng, players);
    if (this.queue[0] === this.raider) this.queue.push(this.queue.shift()!);
    this.nextRaid();
  }

  private clear() {
    this.grabs = [];
    this.released = null;
    this.lastStill = 0;
    this.seen = 0;
    this.stop = null;
  }

  private ready() {
    this.clear();
    this.ctx.phase('ready', 6000, () => this.finish({ how: 'skipped', pot: 0, gained: 0, stop: 0, air: 'plenty', grabs: [] }));
    this.skipIfGone();
  }

  private skipIfGone() { if (!this.ctx.present(this.raider) && this.anyone()) this.ctx.hurry(0); }

  private begin() {
    this.readRule();
    this.ctx.phase('raid', RAID_MS, () => this.decide());
  }

  action(id: string, a: any, ms: number): boolean {
    const phase = this.ctx.phaseName();
    const mine = id === this.raider;
    if (phase === 'ready' && mine && a?.k === 'press') { this.begin(); return true; }
    if (phase !== 'raid') return false;
    if (mine && a?.k === 'still') {
      if (this.released !== null) return false;
      this.lastStill = Math.max(this.lastStill, ms);
      // Redraw only when there is something new to see.
      return this.look(ms);
    }
    if (mine && a?.k === 'release') {
      if (this.released !== null) return false;
      if (ms < FALSE_START && this.falseStarts < 2) { this.falseStarts++; this.ready(); return true; }
      this.released = ms;
      this.look(ms);
      return true;
    }
    if (!mine && a?.k === 'tackle') {
      if (ms < CROSSING || this.grabs.some((g) => g.id === id)) return false;
      // Arrived in the settling moment, but made after the raid was over.
      if (this.stop !== null && ms >= this.stop) return false;
      this.grabs.push({ id, ms });
      this.look(ms);
      return true;
    }
    return false;
  }

  /** Take in what is known up to `ms`. Returns true if anyone's screen changes. */
  private look(ms: number): boolean {
    const before = `${this.strain()} ${this.slipped().length} ${this.stop}`;
    if (this.stop === null) this.seen = Math.max(this.seen, ms);
    const end = Math.min(this.released ?? Infinity, this.limit <= this.seen ? this.limit : Infinity,
      catchAt(this.grabs, this.rule.need, this.rule.within)?.at ?? Infinity);
    if (end < Infinity) {
      const first = this.stop === null;
      this.stop = Math.min(this.stop ?? Infinity, end);
      // A tap made in time may still be crossing the Wi-Fi, so wait before saying who won.
      if (first) this.ctx.hurry(SETTLE_MS);
    }
    return before !== `${this.strain()} ${this.slipped().length} ${this.stop}`;
  }

  private strain(): 0 | 1 | 2 { return this.seen >= this.tired[1] ? 2 : this.seen >= this.tired[0] ? 1 : 0; }
  /** Tackles too old for anyone to join. */
  private slipped() {
    return this.stop !== null && catchAt(this.grabs, this.rule.need, this.rule.within)
      ? [] : this.grabs.filter((g) => g.ms + this.rule.within < this.seen);
  }

  private decide() {
    const hit = catchAt(this.grabs, this.rule.need, this.rule.within);
    const end = Math.min(this.limit, hit?.at ?? Infinity);
    // The phone went quiet well before the end, or the host skipped: they let go when last heard.
    if (this.released === null && (this.stop === null || end - this.lastStill > SILENCE)) this.released = this.lastStill;
    const v = judge({ grabs: this.grabs, ...this.rule, released: this.released ?? Infinity, limit: this.limit });
    const times = this.lap === this.laps ? 2 : 1;
    const pot = (worth(this.breath, v.stop) + SLIP * v.slips.length) * times;
    const share = Math.round(pot / Math.max(1, v.tacklers.length)) + CATCH * times;
    this.finish({
      how: v.outcome, pot, stop: v.stop,
      air: v.outcome === 'burst' || v.stop > this.limit * 0.88 ? 'none' : v.stop > this.limit * 0.6 ? 'some' : 'plenty',
      gained: v.outcome === 'safe' ? this.ctx.score(this.raider, pot) : 0,
      grabs: this.grabs.filter((g) => g.ms <= Math.max(v.stop, hit?.at ?? 0)).sort((a, b) => a.ms - b.ms).map((g) => {
        const caught = v.tacklers.includes(g.id);
        return { ...g, hit: caught, gained: caught ? this.ctx.score(g.id, share) : 0 };
      }),
    });
  }

  private finish(o: KabaddiOutcome) {
    this.outcome = o;
    this.ctx.phase('result', o.how === 'skipped' ? 2500 : 5500, () => this.nextRaid());
  }

  onPresence() {
    const phase = this.ctx.phaseName();
    if (phase === 'ready') { this.skipIfGone(); return; }
    // A held button can't outlive its phone. Once the raid has stopped, dropping out changes nothing.
    if (phase === 'raid' && this.released === null && this.stop === null && !this.ctx.connected(this.raider)) {
      this.released = this.lastStill;
      this.look(this.lastStill);
    }
  }

  /** Can tackle at once, and raids later in this round. */
  onJoin(id: string) { this.queue.push(id); }

  onLeave(id: string) {
    this.queue = this.queue.filter((p) => p !== id);
    this.grabs = this.grabs.filter((g) => g.id !== id);
    if (id === this.raider && this.ctx.phaseName() !== 'result') this.nextRaid();
  }

  view(id: string | null): KabaddiView {
    const grab = this.grabs.find((g) => g.id === id);
    return {
      phase: this.ctx.phaseName() as KabaddiView['phase'],
      role: id === null ? null : id === this.raider ? 'raider' : 'defender',
      raider: this.raider, breath: this.breath, ...this.rule,
      raid: this.raid,
      raids: this.raid + this.queue.length + (this.laps - this.lap) * this.ctx.players().length,
      double: this.lap === this.laps,
      again: this.falseStarts > 0,
      strain: this.strain(),
      slips: this.slipped().length,
      mine: !grab ? null : this.slipped().includes(grab) ? 'slipped' : 'holding',
      stop: this.stop,
      outcome: this.outcome,
    };
  }
}
