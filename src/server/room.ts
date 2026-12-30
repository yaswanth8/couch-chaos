import { randomBytes } from 'node:crypto';
import type { Clock } from './clock.ts';
import type { Game, GameContext, GameModule } from './game.ts';
import { History, Store } from './store.ts';
import type { Rng } from '../shared/rng.ts';
import {
  MAX_PLAYERS, MIN_PLAYERS, NAME_LIMIT,
  type Command, type JoinInfo, type RefuseReason, type ResultRow, type RoomState, type Stage,
} from '../shared/protocol.ts';

export const GRACE_MS = 10_000;
export const EMPTY_PAUSE_MS = 15_000;
export const INTRO_MS = 30_000;
/** Largest network delay a tap time may be corrected for. */
export const MAX_TAP_CREDIT_MS = 400;
const RESTORE_MS = 6 * 60 * 60 * 1000;
const PARTY_POINTS = [10, 7, 5, 4, 3, 2, 1, 1];

interface Player {
  id: string;
  token: string;
  name: string;
  seat: number;
  on: boolean;
  awaySince: number;
  cancelGrace: (() => void) | null;
  points: number;
  party: number;
  recent: Set<string>;
}

interface Saved {
  at: number;
  plays: Record<string, number>;
  players: Pick<Player, 'id' | 'token' | 'name' | 'seat' | 'party'>[];
}

export interface RoomOptions {
  clock: Clock;
  rng: Rng;
  store: Store;
  games: GameModule[];
  onChange: () => void;
  onKick: (id: string) => void;
}

export class Room {
  players: Player[] = [];
  stage: Stage = 'lobby';
  join: JoinInfo | null = null;
  errors: unknown[] = [];
  readonly history: History;
  private phaseSeq = 0;
  private phaseName = 'lobby';
  private phaseStart = 0;
  private deadline: number | null = null;
  private duration: number | null = null;
  private onEnd: (() => void) | null = null;
  private cancelTimer: (() => void) | null = null;
  private paused: null | 'host' | 'empty' = null;
  private pausedAt = 0;
  private cancelEmpty: (() => void) | null = null;
  private hostId: string | null = null;
  private gameModule: GameModule | null = null;
  private game: Game | null = null;
  private dealt = new Set<string>();
  private ready = new Set<string>();
  private results: ResultRow[] | null = null;
  private plays: Record<string, number> = {};
  private notice: string | null = null;
  private tvRecent = new Set<string>();

  constructor(private o: RoomOptions) {
    this.history = new History(o.store);
    const saved = o.store.read<Saved | null>('room.json', null);
    if (saved && o.clock.now() - saved.at < RESTORE_MS) {
      this.plays = saved.plays;
      this.players = saved.players.map((p) => ({
        ...p, on: false, awaySince: -Infinity, cancelGrace: null, points: 0, recent: new Set<string>(),
      }));
      this.chooseHost();
    }
  }

  // --- players ---

  byToken(token: string) { return this.players.find((p) => p.token === token); }

  /** Seat a phone. Returns the player, or the reason it was refused. */
  admit(token: string | undefined, rawName: string | undefined): Player | RefuseReason {
    const known = token ? this.byToken(token) : undefined;
    if (known) return known;
    if (rawName === undefined) return 'unknown';
    const name = Array.from(rawName.normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim())
      .slice(0, NAME_LIMIT).join('').trim();
    if (!name) return 'bad-name';
    const same = this.players.find((p) => p.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    // A phone that lost its token takes its seat back by name, but only from an empty seat.
    if (same) return same.on ? 'name-taken' : same;
    if (this.players.length >= MAX_PLAYERS) return 'full';
    const seats = new Set(this.players.map((p) => p.seat));
    let seat = 0;
    while (seats.has(seat)) seat++;
    const player: Player = {
      id: randomBytes(4).toString('hex'), token: randomBytes(16).toString('hex'), name, seat,
      on: false, awaySince: this.o.clock.now(), cancelGrace: null, points: 0, party: 0, recent: new Set(),
    };
    this.players.push(player);
    this.players.sort((a, b) => a.seat - b.seat);
    this.save();
    return player;
  }

  setOn(id: string, on: boolean) {
    const p = this.players.find((x) => x.id === id);
    if (!p || p.on === on) return;
    p.on = on;
    p.cancelGrace?.();
    p.cancelGrace = null;
    if (on) {
      if (this.paused === 'empty') this.resume();
      if (this.stage === 'game' && !this.dealt.has(id)) {
        this.dealt.add(id);
        this.guard(() => this.game?.onJoin(id));
      }
    } else {
      p.awaySince = this.o.clock.now();
      p.cancelGrace = this.o.clock.after(GRACE_MS, () => {
        p.cancelGrace = null;
        this.presenceChanged();
      });
    }
    this.presenceChanged();
  }

  private present(id: string) {
    const p = this.players.find((x) => x.id === id);
    return !!p && (p.on || this.o.clock.now() - p.awaySince < GRACE_MS);
  }

  private presenceChanged() {
    this.chooseHost();
    this.cancelEmpty?.();
    this.cancelEmpty = null;
    if (this.stage === 'game' && !this.players.some((p) => p.on) && !this.paused) {
      this.cancelEmpty = this.o.clock.after(EMPTY_PAUSE_MS, () => this.pause('empty'));
    }
    if (this.stage === 'intro') this.checkReady();
    if (this.stage === 'game' && !this.paused) this.guard(() => this.game?.onPresence());
    this.o.onChange();
  }

  private chooseHost() {
    const current = this.players.find((p) => p.id === this.hostId);
    if (current && this.present(current.id)) return;
    this.hostId = (this.players.find((p) => p.on) ?? current ?? this.players[0])?.id ?? null;
  }

  private kick(id: string) {
    const p = this.players.find((x) => x.id === id);
    if (!p) return;
    p.cancelGrace?.();
    this.players = this.players.filter((x) => x !== p);
    this.ready.delete(id);
    if (this.dealt.delete(id) && this.stage === 'game') this.guard(() => this.game?.onLeave(id));
    this.o.onKick(id);
    this.presenceChanged();
    this.save();
  }

  // --- messages ---

  /** Apply a game action once. Repeats of the same id do nothing. */
  act(playerId: string, id: string, phase: number, at: number, a: unknown): boolean {
    const p = this.players.find((x) => x.id === playerId);
    if (!p) return false;
    if (p.recent.has(id)) return true;
    if (this.stage !== 'game' || this.paused || phase !== this.phaseSeq || !this.dealt.has(playerId)) return false;
    remember(p.recent, id);
    const now = this.o.clock.now();
    const tapped = Math.max(this.phaseStart, Math.min(now, Math.max(now - MAX_TAP_CREDIT_MS, at)));
    const ok = this.guard(() => this.game!.action(playerId, a, tapped - this.phaseStart)) ?? false;
    if (ok) this.o.onChange();
    return ok;
  }

  command(from: string | null, id: string, cmd: Command): boolean {
    const p = from ? this.players.find((x) => x.id === from) : null;
    if (from && !p) return false;
    const recent = p ? p.recent : this.tvRecent;
    if (recent.has(id)) return true;
    remember(recent, id);
    if (cmd.c === 'ready') {
      if (this.stage !== 'intro' || !p) return false;
      this.ready.add(p.id);
      this.checkReady();
      this.o.onChange();
      return true;
    }
    if (p && p.id !== this.hostId) return false;
    const ok = this.control(cmd, !p);
    if (ok) this.o.onChange();
    return ok;
  }

  private control(cmd: Command, tv: boolean): boolean {
    switch (cmd.c) {
      case 'start': {
        const mod = this.o.games.find((g) => g.id === cmd.game);
        if (!mod || (this.stage !== 'lobby' && this.stage !== 'results')) return false;
        const here = this.players.filter((x) => x.on).length;
        if (here < MIN_PLAYERS) {
          this.notice = `You need ${MIN_PLAYERS} phones to play. ${here} joined so far.`;
          return true;
        }
        this.notice = null;
        this.gameModule = mod;
        this.results = null;
        this.ready.clear();
        for (const x of this.players) x.points = 0;
        this.stage = 'intro';
        this.setPhase('intro', INTRO_MS, () => this.startGame());
        return true;
      }
      case 'skip':
        if (!this.onEnd || this.paused) return false;
        this.finishPhase();
        return true;
      case 'pause':
        if (this.paused || (this.stage !== 'game' && this.stage !== 'intro')) return false;
        this.pause('host');
        return true;
      case 'resume':
        if (!this.paused) return false;
        this.resume();
        return true;
      case 'lobby':
        if (this.stage === 'lobby') return false;
        this.toLobby(null);
        return true;
      case 'kick':
        this.kick(String(cmd.player));
        return true;
      case 'address': {
        if (!tv || !this.join || !this.join.addresses.some((x) => x.url === cmd.url)) return false;
        this.onAddress?.(cmd.url);
        return true;
      }
      default:
        return false;
    }
  }
  onAddress: ((url: string) => void) | null = null;

  // --- phases ---

  private setPhase(name: string, ms: number | null, onEnd: (() => void) | null) {
    this.cancelTimer?.();
    this.cancelTimer = null;
    this.phaseSeq++;
    this.phaseName = name;
    this.phaseStart = this.o.clock.now();
    this.duration = ms;
    this.deadline = ms === null ? null : this.phaseStart + ms;
    this.onEnd = onEnd;
    this.arm();
    this.o.onChange();
  }

  private arm() {
    this.cancelTimer?.();
    this.cancelTimer = null;
    if (this.deadline === null || this.paused) return;
    this.cancelTimer = this.o.clock.after(this.deadline - this.o.clock.now(), () => this.finishPhase());
  }

  private finishPhase() {
    const fn = this.onEnd;
    this.onEnd = null;
    this.cancelTimer?.();
    this.cancelTimer = null;
    if (fn) this.guard(fn, true);
    this.o.onChange();
  }

  private hurry(ms: number) {
    if (this.deadline === null || !this.onEnd) return;
    const soon = this.o.clock.now() + ms;
    if (soon >= this.deadline) return;
    this.deadline = soon;
    this.arm();
    this.o.onChange();
  }

  private pause(why: 'host' | 'empty') {
    if (this.paused) return;
    this.paused = why;
    this.pausedAt = this.o.clock.now();
    this.cancelTimer?.();
    this.cancelTimer = null;
    this.o.onChange();
  }

  private resume() {
    if (!this.paused) return;
    const gap = this.o.clock.now() - this.pausedAt;
    this.paused = null;
    this.phaseStart += gap;
    if (this.deadline !== null) this.deadline += gap;
    this.arm();
    this.presenceChanged();
  }

  private checkReady() {
    const waiting = this.players.filter((p) => this.present(p.id) && !this.ready.has(p.id));
    if (!waiting.length && this.ready.size) this.hurry(600);
  }

  // --- games ---

  private startGame() {
    const mod = this.gameModule!;
    this.stage = 'game';
    this.dealt = new Set(this.players.filter((p) => this.present(p.id)).map((p) => p.id));
    this.plays[mod.id] = (this.plays[mod.id] ?? 0) + 1;
    const ctx: GameContext = {
      rng: this.o.rng,
      history: this.history,
      players: () => this.players.filter((p) => this.dealt.has(p.id)).map((p) => p.id),
      present: (id) => this.dealt.has(id) && this.present(id),
      connected: (id) => this.dealt.has(id) && !!this.players.find((p) => p.id === id)?.on,
      phase: (name, ms, onEnd) => this.setPhase(name, ms, onEnd),
      phaseName: () => this.phaseName,
      hurry: (ms) => this.hurry(ms),
      score: (id, points) => {
        const p = this.players.find((x) => x.id === id);
        if (!p) return 0;
        const before = p.points;
        p.points = Math.max(0, before + Math.round(points));
        return p.points - before;
      },
      end: () => this.finishGame(),
    };
    this.game = mod.create(ctx);
    this.game.start();
    this.presenceChanged();
  }

  private finishGame() {
    const rows = this.players
      .filter((p) => this.dealt.has(p.id))
      .sort((a, b) => b.points - a.points)
      .map((p) => ({ id: p.id, points: p.points, place: 0, party: 0 }));
    for (const r of rows) {
      const ahead = rows.filter((x) => x.points > r.points).length;
      r.place = ahead + 1;
      r.party = r.points > 0 ? PARTY_POINTS[ahead] : 0;
      this.players.find((p) => p.id === r.id)!.party += r.party;
    }
    this.game = null;
    this.dealt.clear();
    this.results = rows;
    this.stage = 'results';
    this.setPhase('results', null, null);
    this.save();
  }

  private toLobby(notice: string | null) {
    this.game = null;
    this.gameModule = null;
    this.results = null;
    this.paused = null;
    this.dealt.clear();
    this.cancelEmpty?.();
    this.cancelEmpty = null;
    this.stage = 'lobby';
    this.notice = notice;
    this.setPhase('lobby', null, null);
  }

  /** A bug in one game must not take the party down. */
  private guard<T>(fn: () => T, fatal = false): T | undefined {
    try { return fn(); } catch (e) {
      this.errors.push(e);
      console.error('Game error:', e);
      if (fatal) this.toLobby('That game hit a problem and stopped. Party points are safe.');
      return undefined;
    }
  }

  private save() {
    const saved: Saved = {
      at: this.o.clock.now(), plays: this.plays,
      players: this.players.map(({ id, token, name, seat, party }) => ({ id, token, name, seat, party })),
    };
    this.o.store.write('room.json', saved);
  }

  // --- view ---

  state(viewer: string | null): RoomState {
    return {
      stage: this.stage,
      phase: this.phaseSeq,
      phaseName: this.phaseName,
      deadline: this.paused ? null : this.deadline,
      duration: this.duration,
      paused: this.paused,
      remaining: this.paused && this.deadline !== null ? this.deadline - this.pausedAt : null,
      you: viewer,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, seat: p.seat, on: p.on, host: p.id === this.hostId,
        points: p.points, party: p.party, playing: this.stage !== 'game' || this.dealt.has(p.id),
      })),
      games: this.o.games.map((g) => ({
        id: g.id, name: g.name, tagline: g.tagline, howTo: g.howTo, minutes: g.minutes, plays: this.plays[g.id] ?? 0,
      })),
      gameId: this.gameModule?.id ?? null,
      ready: [...this.ready],
      results: this.results,
      join: viewer ? null : this.join,
      notice: this.notice,
      view: this.stage === 'game' && this.game ? this.guard(() => this.game!.view(viewer)) ?? null : null,
    };
  }
}

function remember(set: Set<string>, id: string) {
  set.add(id);
  if (set.size > 300) set.delete(set.values().next().value!);
}
