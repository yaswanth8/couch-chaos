/** Time source for the room. Tests swap in ManualClock so no test waits for a real timer. */
export interface Clock {
  now(): number;
  after(ms: number, fn: () => void): () => void;
}

export const realClock: Clock = {
  now: () => Date.now(),
  after(ms, fn) {
    const t = setTimeout(fn, Math.max(0, ms));
    return () => clearTimeout(t);
  },
};

export class ManualClock implements Clock {
  private time = 1_000_000;
  private jobs: { at: number; seq: number; fn: () => void }[] = [];
  private seq = 0;
  now() { return this.time; }
  after(ms: number, fn: () => void) {
    const job = { at: this.time + Math.max(0, ms), seq: this.seq++, fn };
    this.jobs.push(job);
    return () => { this.jobs = this.jobs.filter((j) => j !== job); };
  }
  /** Time until the next job, or null. */
  next(): number | null {
    return this.jobs.length ? Math.min(...this.jobs.map((j) => j.at)) - this.time : null;
  }
  advance(ms: number) {
    const end = this.time + ms;
    for (;;) {
      const due = this.jobs.filter((j) => j.at <= end).sort((a, b) => a.at - b.at || a.seq - b.seq)[0];
      if (!due) break;
      this.jobs = this.jobs.filter((j) => j !== due);
      this.time = Math.max(this.time, due.at);
      due.fn();
    }
    this.time = end;
  }
}
