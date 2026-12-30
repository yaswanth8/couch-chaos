/** What a room can hold. The drawings are in things.tsx. */
export type Place = 'wall' | 'top' | 'floor';
export interface Kind {
  name: string;
  place: Place;
  /** Drawn size. The base is at 0,0 and the object stands up from there. */
  w: number;
  h: number;
  /** False when a new colour or a flip would be too hard to see from a sofa. */
  paint?: false;
  turn?: false;
}

export const KINDS = {
  teapot: { name: 'Teapot', place: 'top', w: 164, h: 116 },
  mug: { name: 'Mug', place: 'top', w: 112, h: 104 },
  cooker: { name: 'Pressure cooker', place: 'top', w: 160, h: 116 },
  lamp: { name: 'Lamp', place: 'top', w: 112, h: 146 },
  cactus: { name: 'Cactus', place: 'top', w: 112, h: 148, paint: false },
  books: { name: 'Books', place: 'top', w: 140, h: 102, turn: false },
  radio: { name: 'Radio', place: 'top', w: 144, h: 140 },
  flowers: { name: 'Flowers', place: 'top', w: 120, h: 150 },
  candle: { name: 'Candle', place: 'top', w: 100, h: 142 },
  teddy: { name: 'Teddy bear', place: 'top', w: 118, h: 146 },
  robot: { name: 'Robot', place: 'top', w: 124, h: 148 },
  camera: { name: 'Camera', place: 'top', w: 140, h: 106 },
  fish: { name: 'Fish bowl', place: 'top', w: 132, h: 118, paint: false },
  cat: { name: 'Cat', place: 'top', w: 130, h: 146 },
  duck: { name: 'Rubber duck', place: 'top', w: 136, h: 118 },
  globe: { name: 'Globe', place: 'top', w: 118, h: 144 },
  phone: { name: 'Telephone', place: 'top', w: 146, h: 112 },
  toaster: { name: 'Toaster', place: 'top', w: 144, h: 126 },
  trophy: { name: 'Trophy', place: 'top', w: 140, h: 140 },
  piggy: { name: 'Piggy bank', place: 'top', w: 146, h: 114 },
  apple: { name: 'Apple', place: 'top', w: 104, h: 122 },
  gift: { name: 'Gift', place: 'top', w: 116, h: 130 },
  cake: { name: 'Cake', place: 'top', w: 142, h: 128 },
  clock: { name: 'Clock', place: 'wall', w: 130, h: 130, turn: false },
  picture: { name: 'Painting', place: 'wall', w: 144, h: 116 },
  mirror: { name: 'Mirror', place: 'wall', w: 108, h: 140, turn: false },
  calendar: { name: 'Calendar', place: 'wall', w: 112, h: 134 },
  hat: { name: 'Hat', place: 'wall', w: 146, h: 90 },
  pan: { name: 'Frying pan', place: 'wall', w: 104, h: 150 },
  racket: { name: 'Racket', place: 'wall', w: 90, h: 152 },
  kite: { name: 'Kite', place: 'wall', w: 112, h: 150 },
  chair: { name: 'Chair', place: 'floor', w: 124, h: 206 },
  guitar: { name: 'Guitar', place: 'floor', w: 112, h: 226 },
  suitcase: { name: 'Suitcase', place: 'floor', w: 166, h: 150 },
  plant: { name: 'Big plant', place: 'floor', w: 160, h: 220, paint: false },
  ball: { name: 'Beach ball', place: 'floor', w: 136, h: 136, turn: false },
  boots: { name: 'Boots', place: 'floor', w: 160, h: 126 },
  fan: { name: 'Fan', place: 'floor', w: 140, h: 214 },
  umbrella: { name: 'Umbrella', place: 'floor', w: 168, h: 190 },
  bucket: { name: 'Bucket', place: 'floor', w: 136, h: 150 },
  backpack: { name: 'Backpack', place: 'floor', w: 140, h: 176 },
  drum: { name: 'Drum', place: 'floor', w: 150, h: 130, turn: false },
} satisfies Record<string, Kind>;

export type KindId = keyof typeof KINDS;
export const kindIds = Object.keys(KINDS) as KindId[];
export const kind = (id: KindId): Kind => KINDS[id];

/** A new colour always comes from the other group, so it is also lighter or darker. */
export const DARK = ['red', 'blue', 'green'] as const;
export const LIGHT = ['yellow', 'pink', 'white'] as const;
export type Colour = (typeof DARK)[number] | (typeof LIGHT)[number];
export const COLOURS: readonly Colour[] = [...DARK, ...LIGHT];

export interface Slot { x: number; y: number; place: Place }
/** The room is 1600 by 800. y is where the base of the object stands, or its middle on the wall. */
export const SLOTS: Slot[] = [
  ...[145, 300, 455].flatMap((x) => [{ x, y: 226, place: 'top' as const }, { x, y: 428, place: 'top' as const }]),
  ...[660, 812, 964].map((x) => ({ x, y: 508, place: 'top' as const })),
  ...[1140, 1300, 1460].map((x) => ({ x, y: 392, place: 'top' as const })),
  ...[1200, 1352].map((x) => ({ x, y: 590, place: 'top' as const })),
  ...[1075, 1225, 1375, 1520].map((x) => ({ x, y: 122, place: 'wall' as const })),
  ...[110, 290, 470, 800, 1030, 1510].map((x) => ({ x, y: 768, place: 'floor' as const })),
];
