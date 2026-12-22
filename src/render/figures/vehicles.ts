// Welke wagens, kanonnen en voertuigen er zijn: hun maten, verf, wapens en bemanning (alleen gegevens).
import { BOSS_SCALE } from '../../data/bosses';
import { machineKind } from './machines';
import { TREBUCHET, type RollingName } from './machinerig';
import { CREW_PART } from './riders';
import type { Blast } from './shots';
import type { Dress } from './uniforms';
import type { V3 } from './vec';

/** Een plek bij een machine: [links, omhoog, vooruit] in meters, en hoe gedraaid (radialen). */
export interface Post {
  at: V3;
  turn: number;
}
/** Iemand van de bemanning: waar hij staat en wat hij doet. */
export interface CrewMember {
  wears: Dress;
  /** Bij het geschut, en tijdens het rijden (dan duwt hij). */
  post: Post;
  push?: Post;
  /** Zijn beweging bij het vuren (loopt gelijk op met het herladen), en bij het wachten. */
  fires: string;
  waits: string;
  rides: string;
  /** Alleen tussen deze momenten van het herladen aan het werk (0..1). */
  busy?: [number, number];
  tool?: number;
}
/** Een soort machine. */
export interface Machine {
  kind: string;
  /** De bewegingen: 'tank' geeft tankRoll, tankFire, tankWait en tankWreck. */
  moves: RollingName | 'trebuchet';
  size: number;
  /** Straal van de ring op de grond (tegels), hoogte en lengte (meters). */
  wide: number;
  tall: number;
  long: number;
  paint: number[];
  /** Een koepel draait los van de wagen naar het doel; `pivot` = waar die zit (meters voor het midden). */
  turret?: { pivot: number };
  tracks?: boolean;
  /** Een motor: uitlaatgassen achteraan. */
  engine?: { back: number; high: number };
  /** Waar het schot eruit komt: [vooruit, omhoog] vanaf het midden of de koepel (meters). */
  mouth?: { far: number; high: number; how: Blast };
  /** Vanaf dit moment van het herladen is hij klaar om te vuren. */
  loaded?: number;
  crew?: CrewMember[];
  pulls?: boolean;
}

const OLIVE = [0x5f6644, 0x596040, 0x666a4c, 0x6a6a50],
  BARE = [0x8a6a44],
  PUSHING: Pick<CrewMember, 'rides'> = { rides: 'crewPush' };
const gunner = (age: 3 | 4 | 5, more: Partial<Dress> = {}): Dress => ({
  kind: 'bemanning-' + age,
  size: 1,
  clothA: [0x7a6a50, 0x6a5a48, 0x8a7458],
  clothB: [0x4a4238, 0x5a4a3a, 0x3f3a38],
  beard: 0.5,
  ...more,
});

export const MACHINES: Record<string, Machine> = {
  ram: {
    kind: machineKind('ram'),
    moves: 'ram',
    size: 0.92,
    wide: 0.5,
    tall: 2.4,
    long: 3.7,
    paint: BARE,
    // Vier man duwen hem naar je muur en laten daar de balk zwaaien
    crew: [
      [1, 0.48],
      [-1, 0.48],
      [1, -1.02],
      [-1, -1.02],
    ].map(([side, z]) => ({
      ...PUSHING,
      wears: gunner(3, { choose: [[7, 8]], clothA: [0x4a4038, 0x54463a, 0x3f3a36] }),
      post: { at: [side * 0.86, 0, z], turn: 0 },
      fires: 'crewRam',
      waits: 'crewWait',
    })),
  },
  trebuchet: {
    kind: machineKind('trebuchet'),
    moves: 'trebuchet',
    size: 0.94,
    wide: 0.46,
    tall: 3,
    long: 3.5,
    paint: BARE,
    loaded: TREBUCHET.ready,
    crew: [1, -1].map(s => ({
      ...PUSHING,
      wears: gunner(3, { choose: [[7, 8]] }),
      post: { at: [s * 0.62, 0, -2.02], turn: 0 },
      push: { at: [s * 0.5, 0, -2.25], turn: 0 },
      fires: 'crewWind',
      waits: 'crewWait',
      busy: [0.3, 0.8],
    })),
  },
  bombard: {
    kind: machineKind('bombard'),
    moves: 'bombard',
    size: 0.98,
    wide: 0.4,
    tall: 1.5,
    long: 3.3,
    paint: BARE,
    mouth: { far: 1.5, high: 0.95, how: 'powder' },
    crew: [
      {
        ...PUSHING,
        wears: gunner(4, { choose: [[7, 8]] }),
        post: { at: [0.7, 0, 2.15], turn: -2.45 },
        push: { at: [0.5, 0, -1.5], turn: 0 },
        fires: 'crewLoad',
        waits: 'crewWait',
        tool: CREW_PART.ramrod,
      },
      {
        ...PUSHING,
        wears: gunner(4, { choose: [[7, 8]] }),
        post: { at: [-0.78, 0, -0.95], turn: 0.95 },
        push: { at: [-0.5, 0, -1.6], turn: 0 },
        fires: 'crewFire',
        waits: 'crewWait',
        tool: CREW_PART.match,
      },
    ],
  },
  fieldgun: {
    kind: machineKind('fieldgun'),
    moves: 'fieldgun',
    size: 0.96,
    wide: 0.4,
    tall: 1.6,
    long: 3.9,
    paint: [0x6b6f56, 0x646850, 0x71725c],
    mouth: { far: 1.95, high: 1.1, how: 'cannon' },
    crew: [
      {
        ...PUSHING,
        wears: gunner(5, { beard: 0.3 }),
        post: { at: [0.6, 0, -1.2], turn: -0.5 },
        push: { at: [0.45, 0, -1.9], turn: 0 },
        fires: 'crewLoad',
        waits: 'crewWait',
      },
      {
        ...PUSHING,
        wears: gunner(5, { beard: 0.3 }),
        post: { at: [-0.62, 0, -0.75], turn: 0.3 },
        push: { at: [-0.45, 0, -2.0], turn: 0 },
        fires: 'crewFire',
        waits: 'crewWait',
      },
    ],
  },
  tank: {
    kind: machineKind('tank'),
    moves: 'tank',
    size: 0.9,
    wide: 0.56,
    tall: 1.95,
    long: 4.4,
    paint: OLIVE,
    turret: { pivot: 0 },
    tracks: true,
    engine: { back: 2.1, high: 0.9 },
    mouth: { far: 2.95, high: 1.52, how: 'cannon' },
  },
  baas6: {
    kind: machineKind('baas6'),
    moves: 'tank',
    size: 0.86 * BOSS_SCALE,
    wide: 0.56,
    tall: 2.2,
    long: 4.6,
    paint: [0x4a403a],
    turret: { pivot: 0 },
    tracks: true,
    engine: { back: 2.1, high: 0.9 },
    mouth: { far: 2.95, high: 1.52, how: 'cannon' },
  },
  armored: {
    kind: machineKind('armored'),
    moves: 'armored',
    size: 0.9,
    wide: 0.52,
    tall: 2.1,
    long: 4,
    paint: [0x6a4c3c, 0x5e4a40, 0x5a5044, 0x704a38],
    turret: { pivot: -0.1 },
    engine: { back: 2.05, high: 0.65 },
    mouth: { far: 1.8, high: 1.86, how: 'cannon' },
  },
  rocket: {
    kind: machineKind('rocket'),
    moves: 'rocket',
    size: 0.86,
    wide: 0.54,
    tall: 2.1,
    long: 4.3,
    paint: OLIVE,
    turret: { pivot: -1.2 },
    engine: { back: 2.2, high: 0.6 },
    mouth: { far: 0.9, high: 2.0, how: 'rocket' },
  },
  chariot: {
    kind: machineKind('chariot'),
    moves: 'chariot',
    size: 0.95,
    wide: 0.46,
    tall: 2.3,
    long: 3.6,
    paint: BARE,
    pulls: true,
    crew: [
      {
        wears: {
          kind: 'menner',
          size: 1,
          clothA: [0xb0885a, 0xa87848, 0xc0a878],
          clothB: [0x4a3a2c],
          beard: 0.3,
        },
        post: { at: [0.2, 0.59, -1.02], turn: 0 },
        fires: 'drive',
        waits: 'drive',
        rides: 'drive',
      },
      {
        wears: {
          kind: 'wagenstrijder',
          size: 1,
          clothA: [0xa04a38, 0xb0885a],
          clothB: [0x4a3a2c],
          beard: 0.6,
        },
        post: { at: [-0.24, 0.59, -0.98], turn: 0 },
        fires: 'spearFight',
        waits: 'spearGuard',
        rides: 'spearGuard',
      },
    ],
  },
};
