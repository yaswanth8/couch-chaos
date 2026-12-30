import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { shuffle } from '../../shared/rng.ts';
import { thefts, type Theft } from './content.ts';
import { potFor, rajuShows, ROLES, type RoleId } from './roles.ts';
import { chooseTells, type Deed, type Tell } from './tells.ts';

export interface Seat {
  id: string;
  /** False once they have been removed. Their place stays, so tells about seating stay true. */
  here: boolean;
  /** Only the open chits, until the reveal. */
  role: RoleId | null;
  suspect: boolean;
  /** Hidden until claims close. Null when they said nothing. */
  claim: RoleId | null;
}
export interface RajuRaniView {
  phase: 'claim' | 'accuse' | 'reveal';
  round: number;
  rounds: number;
  theft: { what: string; line: string };
  row: Seat[];
  /** Chits a suspect might have. */
  pot: RoleId[];
  /** How many suspects have claimed. Never who, or the order would give a tell away. */
  claimed: number;
  suspects: number;
  tells: string[];
  /** Who has bet or accused. */
  picked: string[];
  /** False when the room's bets will decide. */
  policeHere: boolean;
  me: null | {
    /** Null until they unfold it, or when they have no chit this round. */
    role: RoleId | null;
    dealt: boolean;
    claim: RoleId | null;
    /** Who they may name. */
    options: string[];
    pick: string | null;
  };
  end: null | {
    donga: string;
    accused: string | null;
    by: 'police' | 'room' | null;
    /** fled: the Donga was removed. off: too few suspects were left. */
    outcome: 'caught' | 'free' | 'fled' | 'off';
    bets: Record<string, string>;
    gained: Record<string, number>;
  };
}

// 8 rounds of these come to just under 10 minutes when nobody hurries.
const CLAIM_MS = 23_000;
const ACCUSE_MS = 41_000;
const REVEAL_MS = 10_000;

export const rajuRani: GameModule = {
  id: 'raju-rani',
  name: 'Raju Rani Donga Police',
  tagline: 'Everyone gets a chit. One of you is the thief.',
  howTo: [
    'Unfold your secret chit. Tell the room who you are, or lie. The Donga, the thief, has to lie.',
    'The TV gives true clues about the Donga. Argue about them.',
    'The Police names the Donga. Everyone else bets in secret.',
  ],
  minutes: 9,
  create: (ctx) => new RajuRani(ctx),
};

interface Round {
  theft: Theft;
  row: string[];
  roles: Map<string, RoleId>;
  police: string;
  donga: string;
  suspects: string[];
  open: Set<string>;
  pot: RoleId[];
  deeds: Map<string, Deed>;
  tells: Tell[];
  picks: Map<string, string>;
  end: RajuRaniView['end'];
}

class RajuRani implements Game {
  private round = 0;
  private rounds = 8;
  private r!: Round;
  private turns = { police: new Map<string, number>(), donga: new Map<string, number>() };

  constructor(private ctx: GameContext) {}

  start() {
    this.rounds = this.ctx.players().length <= 3 ? 6 : 8;
    this.deal();
  }

  private here(id: string) { return this.ctx.players().includes(id); }
  private suspectsHere() { return this.r.suspects.filter((id) => this.here(id)); }

  /** Turns taken so far. Someone new starts level with the lowest, so they aren't an obvious next pick. */
  private count(kind: 'police' | 'donga', id: string): number {
    const m = this.turns[kind];
    if (!m.has(id)) m.set(id, m.size ? Math.min(...m.values()) : 0);
    return m.get(id)!;
  }

  private deal() {
    const all = this.ctx.players();
    if (this.round >= this.rounds || all.length < 3) { this.ctx.end(); return; }
    this.round++;
    const { rng } = this.ctx;
    const around = all.filter((p) => this.ctx.present(p));
    const row = around.length >= 3 ? around : all;
    // Everyone's counts are read first, so newcomers get theirs before anyone moves on.
    const counts = new Map(row.map((id) => [id, { police: this.count('police', id), donga: this.count('donga', id) }]));
    const least = Math.min(...row.map((id) => counts.get(id)!.police));
    const police = shuffle(rng, row.filter((id) => counts.get(id)!.police === least))[0];
    // Only nearly even. If it were exact, the last rounds could be worked out by counting.
    const rest = row.filter((id) => id !== police);
    const had = (ids: string[]) => Math.min(...ids.map((id) => counts.get(id)!.donga));
    // The Police counts too, or the rest could get two turns ahead of them.
    const low = Math.max(had(row), had(rest) - 1);
    const hat = rest.flatMap((id) => { const n = counts.get(id)!.donga - low; return n === 0 ? [id, id] : n === 1 ? [id] : []; });
    const donga = shuffle(rng, hat)[0];
    this.turns.police.set(police, least + 1);
    this.turns.donga.set(donga, counts.get(donga)!.donga + 1);

    const roles = new Map<string, RoleId>([[police, 'police'], [donga, 'donga']]);
    const open = new Set([police]);
    let innocent = shuffle(rng, rest.filter((id) => id !== donga));
    if (rajuShows(row.length)) {
      const [raju, ...others] = innocent;
      roles.set(raju, 'raju');
      open.add(raju);
      innocent = others;
    }
    const pot = potFor(row.length);
    const chits = shuffle(rng, pot);
    innocent.forEach((id, i) => roles.set(id, chits[i]));
    const suspects = row.filter((id) => !open.has(id));
    const [theft] = this.ctx.history.pick('raju-rani', thefts, 1, rng);
    this.r = {
      theft, row, roles, police, donga, suspects, open, pot, tells: [], picks: new Map(), end: null,
      deeds: new Map(row.map((id) => [id, { opened: null, claimedAt: null, claim: null, switches: 0 }])),
    };
    this.ctx.phase('claim', CLAIM_MS, () => this.closeClaims());
  }

  private closeClaims() {
    const r = this.r;
    if (this.broken()) { this.reveal(); return; }
    r.tells = chooseTells({
      row: r.row, suspects: this.suspectsHere(), donga: r.donga, police: r.police,
      raju: r.row.find((id) => r.open.has(id) && r.roles.get(id) === 'raju') ?? null,
      rani: this.suspectsHere().find((id) => r.roles.get(id) === 'rani') ?? null,
      deeds: r.deeds,
    }, this.ctx.rng);
    this.ctx.phase('accuse', ACCUSE_MS, () => this.reveal());
  }

  /** The round can't be played on. */
  private broken(): 'fled' | 'off' | null {
    return !this.here(this.r.donga) ? 'fled' : this.suspectsHere().length < 2 ? 'off' : null;
  }

  private reveal() {
    const r = this.r;
    const broken = this.broken();
    let accused: string | null = null;
    let by: 'police' | 'room' | null = null;
    if (!broken) {
      accused = r.picks.get(r.police) ?? null;
      if (accused) by = 'police';
      else if (r.picks.size) {
        const votes = new Map<string, number>();
        for (const p of r.picks.values()) votes.set(p, (votes.get(p) ?? 0) + 1);
        const most = Math.max(...votes.values());
        accused = shuffle(this.ctx.rng, [...votes].filter(([, n]) => n === most).map(([id]) => id))[0];
        by = 'room';
      }
    }
    const outcome = broken ?? (accused === r.donga ? 'caught' : 'free');
    const due = new Map<string, number>();
    const add = (id: string, n: number) => due.set(id, (due.get(id) ?? 0) + n);
    for (const [id, role] of r.roles) if (role !== 'police' && role !== 'donga') add(id, ROLES[role].points);
    if (by === 'police' && outcome === 'caught' || outcome === 'fled') add(r.police, 100);
    if (outcome === 'free') add(r.donga, 100);
    if (!broken) for (const [id, p] of r.picks) if (id !== r.police && id !== r.donga && p === r.donga) add(id, 30);
    const gained: Record<string, number> = {};
    for (const [id, n] of due) if (this.here(id)) gained[id] = this.ctx.score(id, n);
    r.end = {
      donga: r.donga, accused, by, outcome, gained,
      bets: broken ? {} : Object.fromEntries([...r.picks].filter(([id]) => id !== r.police)),
    };
    this.ctx.phase('reveal', REVEAL_MS, () => this.deal());
  }

  private options(id: string): string[] {
    return this.suspectsHere().filter((p) => p !== id);
  }

  action(id: string, a: any, ms: number): boolean {
    const r = this.r;
    const phase = this.ctx.phaseName();
    const deed = r.deeds.get(id);
    if (a?.k === 'open') {
      if (phase !== 'claim' || !deed) return false;
      deed.opened ??= ms;
      return true;
    }
    if (a?.k === 'claim') {
      if (phase !== 'claim' || !deed || deed.opened === null || !r.suspects.includes(id) || !r.pot.includes(a.role)) return false;
      if (deed.claim === a.role) return true;
      if (deed.claim === null) deed.claimedAt = ms;
      else deed.switches++;
      deed.claim = a.role;
      this.onPresence();
      return true;
    }
    if (a?.k === 'pick') {
      if (phase !== 'accuse' || !this.options(id).includes(a.p)) return false;
      if (id === r.police && r.picks.has(id)) return r.picks.get(id) === a.p;
      r.picks.set(id, a.p);
      this.onPresence();
      return true;
    }
    return false;
  }

  onPresence() {
    const r = this.r;
    const phase = this.ctx.phaseName();
    if (phase === 'claim') {
      // Long enough to have second thoughts.
      if (this.suspectsHere().every((id) => r.deeds.get(id)!.claim || !this.ctx.present(id))) this.ctx.hurry(2500);
    }
    if (phase === 'accuse') {
      const police = this.here(r.police) && this.ctx.present(r.police);
      if (police && !r.picks.has(r.police)) return;
      const waiting = this.ctx.players().some((id) => id !== r.police && this.ctx.present(id) && !r.picks.has(id));
      if (!waiting) this.ctx.hurry(2500);
      else if (police) this.ctx.hurry(9000);
    }
  }

  // The next deal picks them up. Until then they can bet.
  onJoin() {}

  onLeave(id: string) {
    const r = this.r;
    const phase = this.ctx.phaseName();
    if (phase === 'reveal') return;
    r.picks.delete(id);
    for (const [who, p] of r.picks) if (p === id) r.picks.delete(who);
    if (this.broken()) { this.ctx.hurry(0); return; }
    // With one suspect fewer, the tells together might now point at a single person.
    let left = this.suspectsHere();
    r.tells = r.tells.filter((t) => {
      const both = left.filter((p) => t.fits.includes(p));
      if (both.length < 2) return false;
      left = both;
      return true;
    });
    this.onPresence();
  }

  view(id: string | null): RajuRaniView {
    const r = this.r;
    const phase = this.ctx.phaseName() as RajuRaniView['phase'];
    const over = phase === 'reveal';
    const deed = id ? r.deeds.get(id) : undefined;
    return {
      phase, round: this.round, rounds: this.rounds,
      theft: { what: r.theft.what, line: r.theft.line },
      row: r.row.map((p) => ({
        id: p, here: this.here(p), suspect: !r.open.has(p),
        role: over || r.open.has(p) ? r.roles.get(p)! : null,
        claim: phase === 'claim' ? null : r.deeds.get(p)!.claim,
      })),
      pot: r.pot,
      claimed: this.suspectsHere().filter((p) => r.deeds.get(p)!.claim).length,
      suspects: this.suspectsHere().length,
      tells: phase === 'accuse' ? r.tells.map((t) => t.text) : [],
      picked: phase === 'accuse' ? [...r.picks.keys()] : [],
      policeHere: this.here(r.police) && this.ctx.present(r.police),
      me: id ? {
        role: deed && (deed.opened !== null || phase !== 'claim') ? r.roles.get(id)! : null,
        dealt: !!deed,
        claim: deed?.claim ?? null,
        options: phase === 'accuse' ? this.options(id) : [],
        pick: r.picks.get(id) ?? null,
      } : null,
      end: r.end,
    };
  }
}
