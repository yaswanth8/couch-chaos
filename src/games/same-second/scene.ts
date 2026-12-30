import { between, type Rng } from '../../shared/rng.ts';

export type Kind = 'countdown' | 'ball' | 'snail' | 'kettle' | 'feels' | 'sneeze' | 'lift' | 'whistles' | 'balloon'
  | 'piano' | 'song' | 'chai' | 'silence' | 'loading';

/** What the TV draws. Phones never get it. */
export interface Scene {
  kind: Kind;
  /** When the eye shuts, or when the ball goes behind the wall. Milliseconds from the start. */
  hide: number;
  /** Length of one beat for things that repeat, or of the whole run for things that move. */
  pace: number;
  /** The number to count from or to. */
  n: number;
  song?: string;
}

/** Words with the beat each one starts on. The last word is the one to tap on. */
export interface Song { beat: number; hide: number; words: [string, number][] }
export const SONGS: Record<string, Song> = {
  birthday: { beat: 620, hide: 6, words: [['Happy', 0], ['birth', 1], ['day', 2], ['to', 3], ['you,', 4], ['happy', 6], ['birth', 7], ['day', 8], ['to', 9], ['you', 10]] },
  twinkle: { beat: 500, hide: 8, words: [['Twinkle', 0], ['twinkle', 2], ['little', 4], ['star,', 6], ['how', 8], ['I', 9], ['wonder', 10], ['what', 12], ['you', 13], ['are', 14]] },
  row: { beat: 620, hide: 7.6, words: [['Row,', 0], ['row,', 1], ['row', 2], ['your', 2.67], ['boat', 3], ['gently', 4], ['down', 5], ['the', 5.67], ['stream.', 6], ['Merrily,', 8], ['merrily,', 9], ['merrily,', 10], ['merrily,', 11], ['life', 12], ['is', 12.67], ['but', 13], ['a', 13.67], ['dream', 14]] },
  london: { beat: 310, hide: 16, words: [['London', 0], ['Bridge', 2], ['is', 3], ['falling', 4], ['down,', 6], ['falling', 8], ['down,', 10], ['falling', 12], ['down.', 14], ['London', 16], ['Bridge', 18], ['is', 19], ['falling', 20], ['down,', 22], ['my', 24], ['fair', 26], ['lady', 28]] },
  jingle: { beat: 560, hide: 8, words: [['Jingle', 0], ['bells,', 2], ['jingle', 4], ['bells,', 6], ['jingle', 8], ['all', 10], ['the', 11.5], ['way', 12]] },
  johny: { beat: 300, hide: 16, words: [['Johny', 0], ['Johny,', 2], ['yes', 4], ['papa.', 6], ['Eating', 8], ['sugar?', 10], ['No', 12], ['papa.', 14], ['Telling', 16], ['lies?', 18], ['No', 20], ['papa.', 22], ['Open', 24], ['your', 25], ['mouth.', 26], ['Ha', 28]] },
};

const whole = (rng: Rng, lo: number, hi: number) => Math.floor(between(rng, lo, hi + 1));

/** A scene with fresh timing. The eye always shuts at least two seconds before the moment. */
export function makeScene(kind: Kind, id: string, rng: Rng): Scene {
  const run = (lo: number, hi: number, share: [number, number]): Scene => {
    const pace = Math.round(between(rng, lo, hi));
    return { kind, pace, hide: Math.round(pace * between(rng, ...share)), n: 0 };
  };
  switch (kind) {
    case 'countdown': {
      const n = whole(rng, 7, 10), pace = whole(rng, 780, 1150);
      return { kind, n, pace, hide: (n - whole(rng, 4, 5) + 1) * pace };
    }
    case 'lift': {
      const n = whole(rng, 7, 10), pace = whole(rng, 880, 1150);
      return { kind, n, pace, hide: Math.round((n - whole(rng, 3, 4) + 0.7) * pace) };
    }
    case 'feels': return { kind, n: whole(rng, 5, 12), pace: 1000, hide: 500 };
    case 'silence': return { kind, n: 0, pace: 0, hide: 900 };
    case 'sneeze': { const pace = whole(rng, 1650, 2200); return { kind, n: 3, pace, hide: Math.round(pace * 2.75) }; }
    case 'whistles': { const pace = whole(rng, 3000, 4400); return { kind, n: 3, pace, hide: FIRST_WHISTLE + pace + 1000 }; }
    case 'song': {
      const song = id.replace('song-', ''), s = SONGS[song];
      const pace = Math.round(s.beat * between(rng, 0.92, 1.1));
      return { kind, n: 0, pace, hide: Math.round(s.hide * pace), song };
    }
    case 'ball': return run(6500, 10000, [0.36, 0.5]);
    case 'snail': return run(8500, 12500, [0.45, 0.6]);
    case 'kettle': return run(7500, 12000, [0.5, 0.65]);
    case 'balloon': return run(7000, 11000, [0.5, 0.65]);
    case 'piano': return run(5200, 7500, [0.5, 0.6]);
    case 'chai': return run(6500, 10500, [0.42, 0.58]);
    case 'loading': return run(8000, 12000, [0.4, 0.55]);
  }
}

export const FIRST_WHISTLE = 1000;

/** When it would have happened, or null when there is no such moment. Only a prompt: the target is the middle tap. */
export function moment(s: Scene): number | null {
  switch (s.kind) {
    case 'silence': return null;
    case 'countdown': case 'lift': case 'feels': return s.n * s.pace;
    case 'sneeze': return 4 * s.pace;
    case 'whistles': return FIRST_WHISTLE + 2 * s.pace;
    case 'song': return SONGS[s.song!].words.at(-1)![1] * s.pace;
    default: return s.pace;
  }
}
