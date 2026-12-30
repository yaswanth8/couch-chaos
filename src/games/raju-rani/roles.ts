export type RoleId = 'raju' | 'rani' | 'police' | 'donga' | 'mantri' | 'bhatudu' | 'vantavadu' | 'thotamali' | 'kavi' | 'vaidyudu' | 'mavati';
export interface Role { name: string; te: string; means: string; points: number }

/** No secrets here, so screens may import it. The Police and Donga play for the same 100. */
export const ROLES: Record<RoleId, Role> = {
  raju: { name: 'Raju', te: 'రాజు', means: 'king', points: 100 },
  rani: { name: 'Rani', te: 'రాణి', means: 'queen', points: 80 },
  mantri: { name: 'Mantri', te: 'మంత్రి', means: 'minister', points: 60 },
  bhatudu: { name: 'Bhatudu', te: 'భటుడు', means: 'soldier', points: 40 },
  vantavadu: { name: 'Vantavadu', te: 'వంటవాడు', means: 'cook', points: 30 },
  thotamali: { name: 'Thotamali', te: 'తోటమాలి', means: 'gardener', points: 30 },
  kavi: { name: 'Kavi', te: 'కవి', means: 'poet', points: 30 },
  vaidyudu: { name: 'Vaidyudu', te: 'వైద్యుడు', means: 'doctor', points: 30 },
  mavati: { name: 'Mavati', te: 'మావటి', means: 'elephant keeper', points: 30 },
  police: { name: 'Police', te: 'పోలీస్', means: 'catches the thief', points: 100 },
  donga: { name: 'Donga', te: 'దొంగ', means: 'thief', points: 0 },
};

const INNOCENT: RoleId[] = ['raju', 'rani', 'mantri', 'bhatudu', 'vantavadu', 'thotamali', 'kavi', 'vaidyudu', 'mavati'];

/** With 3 or 4 people Raju stays hidden, or there would be too few suspects. */
export const rajuShows = (people: number) => people >= 5;

/**
 * Chits a suspect may have, or claim. Always three more than there are innocent suspects,
 * so a role nobody else claims proves nothing.
 */
export function potFor(people: number): RoleId[] {
  const shown = rajuShows(people);
  const innocent = people - (shown ? 3 : 2);
  return INNOCENT.slice(shown ? 1 : 0).slice(0, innocent + 3);
}
