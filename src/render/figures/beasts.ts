// Hoe dieren eruitzien: paard (met zadel, dekkleed en harnas), os, koe, wolf en hond.
import { BEAST } from './beastrig';
import { defineFigure } from './draw';
import { KIND, TINT, type Ring, type ShapeBuilder, type TubeLook } from './shape';
import { mirror } from './rig';
import { smooth, type V3 } from './vec';

const UP: V3 = [0, 1, 0],
  AHEAD: V3 = [0, 0, 1];

/** Donkerder aan de onderkant (hoek 90 = boven, 270 = onder). */
const under = (deep: number) => (angle: number) =>
  1 - deep * Math.max(0, -Math.sin((angle * Math.PI) / 180)) + 0.05 * Math.sin((angle * Math.PI) / 180);

/** De romp: ringen van achter naar voren: [z, midden y, halve breedte, naar boven, naar onder]. */
type BodyRing = [number, number, number, number, number];
/** Welk bot: achterste helft, voorste helft, of ertussenin (buigpunt midden in de rug). */
const alongBack = (z: number, from = -0.28, to = 0.2) => ({
  bone: BEAST.chest,
  bone2: BEAST.rump,
  share: smooth(from, to, z),
});
/** Ver weg is de helft van de ringen genoeg. */
const skipFar = (i: number, count: number): Pick<Ring, 'upTo'> => (i % 2 && i < count - 1 ? { upTo: 1 } : {});
function trunk(
  b: ShapeBuilder,
  rings: BodyRing[],
  look: TubeLook,
  bend: [number, number] = [-0.28, 0.2],
): void {
  b.tube(
    rings.map(([z, y, w, f, down], i) => ({
      at: [0, y, z] as V3,
      w,
      f,
      b: down,
      ...alongBack(z, ...bend),
      ...skipFar(i, rings.length),
    })),
    { seg: 14, front: UP, along: AHEAD, capStart: 'soft', capEnd: 'soft', ...look },
  );
}

/** Eén ring van een poot: plek, breedte, naar voren, naar achteren, en bij welk deel van de poot hij hoort. */
type LegRing = [V3, number, number, number, number, number?];
/** Een poot links én rechts. `part` 0 = boven, 1 = onder, 2 = hoef; met een cijfer achter de komma ertussenin. */
function legPair(
  b: ShapeBuilder,
  first: number,
  body: number,
  rings: LegRing[],
  look: TubeLook,
  hoof: TubeLook,
): void {
  for (const side of [1, -1] as const) {
    const bone = first + (side > 0 ? 0 : 3);
    const at = (p: V3): V3 => (side > 0 ? p : mirror(p));
    const made = rings.map(([p, w, f, back, part, detail]): Ring => {
      const low = Math.floor(part),
        share = 1 - (part - low);
      const bones =
        part < 0
          ? { bone: body, bone2: bone, share: -part }
          : { bone: bone + low, bone2: bone + Math.min(2, low + 1), share };
      return { at: at(p), w, f, b: back, ...bones, upTo: detail as 0 | 1 | undefined };
    });
    b.tube(made.slice(0, -2), { seg: 9, along: UP, ...look });
    b.tube(made.slice(-3), { seg: 8, along: UP, capEnd: 'hard', ...hoof });
  }
}

// ---- Paard ----

/** Losse delen van een paard. */
export const HORSE_PART = {
  saddle: 1,
  /** Lang dekkleed in teamkleur (ridder), en een kort kleed onder het zadel. */
  cloth: 2,
  blanket: 3,
  /** Harnas voor kop en hals. */
  armour: 4,
  /** Halster en teugels, en een trektuig voor wagens. */
  bridle: 5,
  harness: 6,
  gold: 7,
} as const;

const HORSE_BODY: BodyRing[] = [
  [-0.9, 1.3, 0.07, 0.1, 0.12],
  [-0.84, 1.28, 0.17, 0.2, 0.2],
  [-0.68, 1.25, 0.255, 0.285, 0.27],
  [-0.47, 1.22, 0.275, 0.3, 0.27],
  [-0.2, 1.18, 0.262, 0.265, 0.3],
  [0.05, 1.165, 0.275, 0.275, 0.36],
  [0.28, 1.17, 0.27, 0.325, 0.385],
  [0.48, 1.18, 0.24, 0.35, 0.37],
  [0.64, 1.18, 0.2, 0.27, 0.32],
  [0.76, 1.17, 0.12, 0.17, 0.2],
];
const COAT: TubeLook = { tint: TINT.skin, kind: KIND.coat };

/** De bovenrand van de hals (daar zitten de manen), van schoft tot voorhoofd. */
const CREST: V3[] = [
  [0, 1.5, 0.44],
  [0, 1.6, 0.53],
  [0, 1.72, 0.64],
  [0, 1.85, 0.75],
  [0, 1.97, 0.86],
  [0, 2.03, 0.97],
];

function horse(b: ShapeBuilder): void {
  trunk(b, HORSE_BODY, { ...COAT, dye: under(0.32) });
  // Hals
  b.tube(
    [
      { at: [0, 1.17, 0.5], w: 0.185, f: 0.26, b: 0.2, bone: BEAST.chest },
      { at: [0, 1.35, 0.61], w: 0.137, f: 0.22, b: 0.19, bone: BEAST.neck, bone2: BEAST.chest, share: 0.5 },
      { at: [0, 1.55, 0.74], w: 0.098, f: 0.155, b: 0.155, bone: BEAST.neck },
      { at: [0, 1.73, 0.85], w: 0.08, f: 0.12, b: 0.13, bone: BEAST.neck, upTo: 1 },
      { at: [0, 1.88, 0.95], w: 0.072, f: 0.1, b: 0.11, bone: BEAST.neck, bone2: BEAST.head, share: 0.5 },
      { at: [0, 1.97, 1.0], w: 0.055, f: 0.06, b: 0.06, bone: BEAST.head },
    ],
    { seg: 10, ...COAT, dye: angle => 1 - 0.16 * Math.max(0, Math.sin((angle * Math.PI) / 180)) },
  );
  // Hoofd: van de oren naar de neus
  b.tube(
    [
      { at: [0, 1.985, 0.96], w: 0.045, f: 0.045, b: 0.06 },
      { at: [0, 1.91, 1.03], w: 0.082, f: 0.07, b: 0.115, upTo: 1 },
      { at: [0, 1.81, 1.12], w: 0.086, f: 0.062, b: 0.135 },
      { at: [0, 1.7, 1.21], w: 0.06, f: 0.055, b: 0.08, upTo: 1 },
      { at: [0, 1.59, 1.3], w: 0.047, f: 0.048, b: 0.055, shade: 0.9 },
      { at: [0, 1.515, 1.36], w: 0.053, f: 0.05, b: 0.055, shade: 0.55, upTo: 1 },
      { at: [0, 1.475, 1.39], w: 0.034, f: 0.03, b: 0.034, shade: 0.45 },
    ],
    { seg: 10, ...COAT, bone: BEAST.head, capEnd: 'soft' },
  );
  for (const x of [1, -1]) {
    b.rod([x * 0.042, 1.985, 0.985], [x * 0.062, 2.11, 1.0], 0.026, {
      ...COAT,
      r2: 0.004,
      seg: 5,
      bone: BEAST.head,
      upTo: 1,
    });
    b.ball([x * 0.077, 1.885, 1.075], [0.014, 0.017, 0.017], {
      colour: '#1a120c',
      kind: KIND.glass,
      bone: BEAST.head,
      seg: 6,
      rows: 3,
      upTo: 0,
    });
  }
  // Benen: onderaan donkerder, met hoeven
  const lower = { dye: (_: number, ring: number) => (ring > 4 ? 0.72 : ring > 2 ? 0.86 : 1) },
    hoof: TubeLook = { kind: KIND.leather, colour: '#3a3028' };
  legPair(
    b,
    BEAST.foreL,
    BEAST.chest,
    [
      [[0.14, 1.24, 0.46], 0.09, 0.17, 0.14, -0.6],
      [[0.16, 1.05, 0.47], 0.085, 0.12, 0.11, -0.25],
      [[0.155, 0.86, 0.475], 0.06, 0.075, 0.075, 0, 1],
      [[0.15, 0.66, 0.49], 0.044, 0.05, 0.05, 0],
      [[0.15, 0.54, 0.5], 0.046, 0.054, 0.05, 0.5],
      [[0.15, 0.44, 0.5], 0.034, 0.038, 0.04, 1, 0],
      [[0.15, 0.29, 0.49], 0.03, 0.034, 0.037, 1],
      [[0.15, 0.18, 0.49], 0.037, 0.042, 0.046, 1.5, 1],
      [[0.15, 0.09, 0.525], 0.034, 0.036, 0.036, 2, 1],
      [[0.15, 0.075, 0.53], 0.048, 0.052, 0.05, 2],
      [[0.15, 0.0, 0.55], 0.06, 0.072, 0.058, 2],
    ],
    { ...COAT, ...lower },
    hoof,
  );
  legPair(
    b,
    BEAST.hindL,
    BEAST.rump,
    [
      [[0.12, 1.36, -0.55], 0.12, 0.2, 0.24, -0.8],
      [[0.165, 1.16, -0.57], 0.112, 0.19, 0.2, -0.35],
      [[0.17, 0.98, -0.6], 0.09, 0.145, 0.13, 0],
      [[0.163, 0.82, -0.67], 0.058, 0.08, 0.075, 0, 1],
      [[0.157, 0.68, -0.735], 0.042, 0.05, 0.05, 0, 0],
      [[0.155, 0.6, -0.765], 0.043, 0.046, 0.06, 0.5],
      [[0.155, 0.48, -0.745], 0.036, 0.04, 0.042, 1, 0],
      [[0.155, 0.3, -0.715], 0.031, 0.036, 0.037, 1],
      [[0.155, 0.19, -0.7], 0.038, 0.042, 0.046, 1.5, 1],
      [[0.155, 0.09, -0.665], 0.034, 0.036, 0.036, 2, 1],
      [[0.155, 0.075, -0.66], 0.048, 0.052, 0.05, 2],
      [[0.155, 0.0, -0.64], 0.06, 0.072, 0.058, 2],
    ],
    { ...COAT, ...lower },
    hoof,
  );
  // Manen: een strook over de hals die naar één kant valt
  const rough = (k: number) => 0.022 * Math.sin(k * 12.9 + 4);
  b.grid(
    CREST.map((p, i): V3[] => [
      [0.05, p[1] - 0.06, p[2] - 0.01],
      [0.004, p[1] + 0.028 + rough(i), p[2] - 0.018],
      [-0.06, p[1] - 0.05, p[2]],
      [-0.1 - rough(i), p[1] - 0.17 - rough(i + 3) * 2, p[2] + 0.05],
    ]),
    {
      tint: TINT.hair,
      kind: KIND.hair,
      angles: [0, 60, 120, 180],
      closed: false,
      twoSided: true,
      bone: BEAST.neck,
      weights: (_, row) =>
        row === 0
          ? [BEAST.chest, BEAST.neck, 0.7]
          : row >= 4
            ? [BEAST.head, BEAST.neck, row === 4 ? 0.4 : 1]
            : [BEAST.neck, BEAST.neck, 1],
      upTo: 1,
    },
  );
  // Staart
  b.tube(
    [
      { at: [0, 1.45, -0.86], w: 0.04, f: 0.04, bone: BEAST.tail },
      { at: [0, 1.36, -0.97], w: 0.062, f: 0.06, bone: BEAST.tail, upTo: 1 },
      { at: [0, 1.14, -1.03], w: 0.08, f: 0.075, bone: BEAST.tail, bone2: BEAST.tailEnd, share: 0.5 },
      { at: [0, 0.86, -1.03], w: 0.075, f: 0.07, bone: BEAST.tailEnd, upTo: 1 },
      { at: [0, 0.62, -1.01], w: 0.04, f: 0.04, bone: BEAST.tailEnd },
      { at: [0, 0.5, -1.0], w: 0.006, f: 0.006, bone: BEAST.tailEnd },
    ],
    { seg: 8, tint: TINT.hair, kind: KIND.hair },
  );
  tack(b);
}

/** Een kleed over de rug: volgt de romp met wat ruimte en hangt aan beide kanten tot hoogte `low`. */
function drape(b: ShapeBuilder, from: number, to: number, low: number, out: number, look: TubeLook): void {
  const ring = ([z, y, w, f]: BodyRing): Ring => ({
    at: [0, y, z],
    w: w + out,
    f: f + out * 0.6,
    b: y - low,
    ...alongBack(z),
  });
  const inside = HORSE_BODY.filter(r => r[0] >= from - 1e-6 && r[0] <= to + 1e-6),
    rings = inside.map((r, i) => ({ ...ring(r), ...skipFar(i, inside.length) })),
    last = HORSE_BODY.length - 1;
  // Loopt het kleed door tot de borst of de staart, dan is het daar ook dicht
  const shut = (r: BodyRing, z: number): Ring => ({ ...ring(r), at: [0, r[1], z], w: 0.01, f: 0.06 });
  if (from <= HORSE_BODY[0][0]) rings.unshift(shut(HORSE_BODY[0], HORSE_BODY[0][0] - 0.05));
  if (to >= HORSE_BODY[last][0]) rings.push(shut(HORSE_BODY[last], HORSE_BODY[last][0] + 0.07));
  b.tube(rings, {
    seg: 16,
    front: UP,
    along: AHEAD,
    arc: [-62, 242],
    square: 2.7,
    twoSided: b.lod < 2,
    kind: KIND.cloth,
    ...look,
  });
}

/** Zadel, kleden en tuig. */
function tack(b: ShapeBuilder): void {
  const P = HORSE_PART;
  // Zadel met een hoge rand voor en achter, een buikriem en stijgbeugels
  const saddle: TubeLook = { part: P.saddle, kind: KIND.leather, colour: '#5a3a24', bone: BEAST.chest };
  b.tube(
    [
      { at: [0, 1.2, -0.24], w: 0.27, f: 0.36, b: 0.05 },
      { at: [0, 1.2, -0.2], w: 0.29, f: 0.345, b: 0.05, upTo: 1 },
      { at: [0, 1.19, -0.05], w: 0.3, f: 0.315, b: 0.05 },
      { at: [0, 1.19, 0.12], w: 0.3, f: 0.335, b: 0.05 },
      { at: [0, 1.2, 0.2], w: 0.28, f: 0.395, b: 0.05 },
      { at: [0, 1.2, 0.23], w: 0.26, f: 0.38, b: 0.05, upTo: 1 },
    ],
    { seg: 14, front: UP, along: AHEAD, arc: [18, 162], twoSided: b.lod < 2, ...saddle },
  );
  b.tube(
    [0.02, 0.1].map(z => ({ at: [0, 1.165, z] as V3, w: 0.292, f: 0.3, b: 0.362 })),
    { seg: 14, front: UP, along: AHEAD, ...saddle, colour: '#3f2a1a', upTo: 1 },
  );
  for (const x of [1, -1]) {
    b.rod([x * 0.3, 1.32, 0.06], [x * 0.345, 0.93, 0.1], 0.012, { ...saddle, seg: 4, upTo: 1 });
    b.box([x * 0.35, 0.86, 0.11], [0.1, 0.014, 0.05], {
      ...saddle,
      kind: KIND.metal,
      colour: '#9a9a96',
      upTo: 1,
    });
  }
  drape(b, -0.47, 0.28, 1.02, 0.018, { part: P.blanket, tint: TINT.team });
  // Het lange dekkleed van een ridderpaard: achter en voor, met een lichte rand
  const hem = (angle: number) => (angle < -44 || angle > 224 ? '#e6dfc8' : null);
  drape(b, -0.92, 0.05, 0.6, 0.045, { part: P.cloth, tint: TINT.team, dye: hem });
  drape(b, 0.05, 0.79, 0.72, 0.045, { part: P.cloth, tint: TINT.team, dye: hem });
  b.tube(
    [
      { at: [0, 1.22, 0.52], w: 0.22, f: 0.24, b: 0.2, bone: BEAST.chest },
      { at: [0, 1.4, 0.64], w: 0.15, f: 0.22, b: 0.21, bone: BEAST.neck, bone2: BEAST.chest, share: 0.55 },
      { at: [0, 1.62, 0.78], w: 0.115, f: 0.165, b: 0.18, bone: BEAST.neck },
      { at: [0, 1.86, 0.94], w: 0.095, f: 0.12, b: 0.135, bone: BEAST.neck, bone2: BEAST.head, share: 0.5 },
    ],
    { seg: 10, part: P.cloth, tint: TINT.team, kind: KIND.cloth },
  );
  // Harnas: een plaat voor het hoofd en schubben langs de hals
  b.tube(
    [
      { at: [0, 1.985, 0.97], w: 0.06, f: 0.062, b: 0.03 },
      { at: [0, 1.91, 1.035], w: 0.094, f: 0.086, b: 0.05, upTo: 1 },
      { at: [0, 1.8, 1.125], w: 0.094, f: 0.08, b: 0.05 },
      { at: [0, 1.68, 1.225], w: 0.066, f: 0.07, b: 0.03, upTo: 1 },
      { at: [0, 1.57, 1.315], w: 0.052, f: 0.06, b: 0.02 },
    ],
    {
      seg: 10,
      arc: [-10, 190],
      twoSided: b.lod < 2,
      part: P.armour,
      kind: KIND.metal,
      colour: '#b4bac0',
      bone: BEAST.head,
    },
  );
  b.rod([0, 1.93, 1.11], [0, 2.02, 1.2], 0.016, {
    part: P.gold,
    kind: KIND.metal,
    colour: '#e2b53e',
    r2: 0.002,
    bone: BEAST.head,
    upTo: 1,
  });
  // Halster en teugels
  const strap: TubeLook = { part: P.bridle, kind: KIND.leather, colour: '#33231a', seg: 8, upTo: 1 };
  b.tube(
    [
      { at: [0, 1.635, 1.262], w: 0.058, f: 0.056, b: 0.072 },
      { at: [0, 1.61, 1.283], w: 0.055, f: 0.054, b: 0.066 },
    ],
    { ...strap, bone: BEAST.head },
  );
  for (const x of [1, -1]) {
    b.rod([x * 0.06, 1.63, 1.27], [x * 0.092, 1.9, 1.02], 0.009, { ...strap, seg: 4, bone: BEAST.head });
    b.tube(
      [
        { at: [x * 0.062, 1.62, 1.26], w: 0.008, f: 0.008, bone: BEAST.head },
        { at: [x * 0.13, 1.52, 0.86], w: 0.008, f: 0.008, bone: BEAST.neck },
        { at: [x * 0.07, 1.62, 0.36], w: 0.008, f: 0.008, bone: BEAST.chest },
      ],
      { ...strap, seg: 4 },
    );
  }
  // Trektuig: een dik gareel om de hals en strengen langs de flanken naar de wagen
  b.tube(
    [
      { at: [0, 1.24, 0.6], w: 0.23, f: 0.3, b: 0.26, upTo: 1 },
      { at: [0, 1.25, 0.63], w: 0.255, f: 0.325, b: 0.285 },
      { at: [0, 1.26, 0.68], w: 0.245, f: 0.315, b: 0.275 },
      { at: [0, 1.27, 0.71], w: 0.2, f: 0.27, b: 0.23 },
    ],
    {
      seg: 12,
      front: [0, 1, -0.35],
      part: P.harness,
      kind: KIND.leather,
      colour: '#4a3020',
      bone: BEAST.chest,
    },
  );
  for (const x of [1, -1])
    b.rod([x * 0.25, 1.2, 0.6], [x * 0.3, 1.0, -1.15], 0.014, {
      part: P.harness,
      kind: KIND.leather,
      colour: '#3a271b',
      seg: 4,
      bone: BEAST.chest,
    });
}

// ---- Os en koe ----

/** Losse delen van een os: horens en een juk. */
export const OX_PART = { horns: 1, yoke: 2 } as const;

const OX_BODY: BodyRing[] = [
  [-0.98, 1.12, 0.07, 0.12, 0.12],
  [-0.92, 1.1, 0.2, 0.22, 0.22],
  [-0.7, 1.06, 0.29, 0.29, 0.29],
  [-0.4, 1.0, 0.33, 0.31, 0.38],
  [-0.05, 0.98, 0.345, 0.32, 0.42],
  [0.3, 1.0, 0.32, 0.36, 0.42],
  [0.52, 1.03, 0.28, 0.38, 0.4],
  [0.72, 1.06, 0.22, 0.28, 0.36],
  [0.86, 1.08, 0.12, 0.16, 0.22],
];

function cattle(b: ShapeBuilder, kind: number): void {
  const hide: TubeLook = { tint: TINT.skin, kind };
  trunk(b, OX_BODY, { ...hide, square: 2.3, dye: under(0.3) });
  b.tube(
    [
      { at: [0, 1.06, 0.6], w: 0.2, f: 0.32, b: 0.28, bone: BEAST.chest },
      { at: [0, 1.15, 0.8], w: 0.15, f: 0.26, b: 0.18, bone: BEAST.neck, bone2: BEAST.chest, share: 0.6 },
      { at: [0, 1.22, 0.94], w: 0.12, f: 0.17, b: 0.12, bone: BEAST.neck, bone2: BEAST.head, share: 0.5 },
    ],
    { seg: 10, ...hide, front: [0, -1, 0], along: AHEAD },
  );
  b.tube(
    [
      { at: [0, 1.31, 0.95], w: 0.1, f: 0.07, b: 0.11 },
      { at: [0, 1.25, 1.04], w: 0.125, f: 0.08, b: 0.14 },
      { at: [0, 1.15, 1.13], w: 0.1, f: 0.07, b: 0.12, upTo: 1 },
      { at: [0, 1.04, 1.22], w: 0.075, f: 0.06, b: 0.085 },
      { at: [0, 0.96, 1.28], w: 0.085, f: 0.062, b: 0.075, shade: 0.6 },
      { at: [0, 0.92, 1.3], w: 0.05, f: 0.035, b: 0.045, shade: 0.45 },
    ],
    { seg: 10, ...hide, bone: BEAST.head, capStart: 'soft', capEnd: 'soft' },
  );
  for (const x of [1, -1]) {
    b.tube(
      [
        { at: [x * 0.08, 1.33, 0.99], w: 0.034, f: 0.034 },
        { at: [x * 0.24, 1.36, 0.99], w: 0.027, f: 0.027 },
        { at: [x * 0.33, 1.47, 1.03], w: 0.016, f: 0.016 },
        { at: [x * 0.33, 1.56, 1.07], w: 0.003, f: 0.003 },
      ],
      { seg: 6, part: OX_PART.horns, kind: KIND.stone, colour: '#d8cdb4', bone: BEAST.head },
    );
    b.ball([x * 0.17, 1.26, 0.99], [0.075, 0.03, 0.045], {
      ...hide,
      bone: BEAST.head,
      seg: 6,
      rows: 3,
      upTo: 1,
    });
    b.ball([x * 0.115, 1.235, 1.075], [0.013, 0.015, 0.015], {
      colour: '#17110c',
      kind: KIND.glass,
      bone: BEAST.head,
      seg: 5,
      rows: 3,
      upTo: 0,
    });
  }
  const hoof: TubeLook = { kind: KIND.leather, colour: '#33291f' };
  legPair(
    b,
    BEAST.foreL,
    BEAST.chest,
    [
      [[0.15, 1.04, 0.5], 0.1, 0.17, 0.15, -0.6],
      [[0.175, 0.86, 0.5], 0.09, 0.12, 0.12, -0.2],
      [[0.17, 0.66, 0.51], 0.062, 0.075, 0.075, 0, 1],
      [[0.165, 0.5, 0.52], 0.052, 0.056, 0.056, 0],
      [[0.165, 0.42, 0.52], 0.056, 0.06, 0.056, 0.5],
      [[0.165, 0.32, 0.515], 0.042, 0.044, 0.044, 1, 0],
      [[0.165, 0.2, 0.51], 0.04, 0.043, 0.045, 1],
      [[0.165, 0.13, 0.515], 0.05, 0.054, 0.054, 1.5],
      [[0.165, 0.085, 0.53], 0.048, 0.05, 0.048, 2],
      [[0.165, 0.075, 0.53], 0.058, 0.06, 0.055, 2],
      [[0.165, 0.0, 0.545], 0.07, 0.078, 0.06, 2],
    ],
    { ...hide },
    hoof,
  );
  legPair(
    b,
    BEAST.hindL,
    BEAST.rump,
    [
      [[0.14, 1.16, -0.64], 0.13, 0.2, 0.22, -0.8],
      [[0.185, 0.94, -0.65], 0.115, 0.18, 0.18, -0.3],
      [[0.18, 0.74, -0.7], 0.075, 0.11, 0.1, 0],
      [[0.172, 0.57, -0.77], 0.052, 0.06, 0.06, 0, 1],
      [[0.17, 0.49, -0.8], 0.052, 0.052, 0.066, 0.5],
      [[0.17, 0.36, -0.775], 0.042, 0.046, 0.048, 1, 0],
      [[0.17, 0.22, -0.75], 0.04, 0.043, 0.045, 1],
      [[0.17, 0.14, -0.74], 0.05, 0.054, 0.054, 1.5],
      [[0.17, 0.085, -0.72], 0.048, 0.05, 0.048, 2],
      [[0.17, 0.075, -0.72], 0.058, 0.06, 0.055, 2],
      [[0.17, 0.0, -0.705], 0.07, 0.078, 0.06, 2],
    ],
    { ...hide },
    hoof,
  );
  // Een dunne staart met een pluim
  b.tube(
    [
      { at: [0, 1.32, -0.94], w: 0.03, f: 0.03, bone: BEAST.tail },
      { at: [0, 1.1, -1.03], w: 0.022, f: 0.022, bone: BEAST.tail },
      { at: [0, 0.76, -1.02], w: 0.018, f: 0.018, bone: BEAST.tail, bone2: BEAST.tailEnd, share: 0.4 },
      { at: [0, 0.62, -1.01], w: 0.045, f: 0.045, bone: BEAST.tailEnd, shade: 0.6 },
      { at: [0, 0.46, -1.0], w: 0.008, f: 0.008, bone: BEAST.tailEnd, shade: 0.5 },
    ],
    { seg: 6, ...hide },
  );
  b.tube(
    [
      // (het rust op de schoft, met de uiteinden bij de bomen van de kar)
      { at: [0.48, 1.26, 0.66], w: 0.045, f: 0.045 },
      { at: [0.2, 1.4, 0.65], w: 0.06, f: 0.06 },
      { at: [-0.2, 1.4, 0.65], w: 0.06, f: 0.06 },
      { at: [-0.48, 1.26, 0.66], w: 0.045, f: 0.045 },
    ],
    {
      seg: 7,
      part: OX_PART.yoke,
      kind: KIND.wood,
      colour: '#7a5a38',
      bone: BEAST.chest,
      capStart: 'hard',
      capEnd: 'hard',
    },
  );
}

// ---- Wolf en hond ----

function canine(b: ShapeBuilder, dog: boolean): void {
  const pelt: TubeLook = { tint: TINT.skin, kind: dog ? KIND.coat : KIND.fur },
    // Een wolf is donker op zijn rug en licht aan zijn buik
    marks = (angle: number) => {
      const top = Math.sin((angle * Math.PI) / 180);
      return dog ? 1 - 0.15 * Math.max(0, -top) : 1 - 0.5 * Math.max(0, top) + 0.3 * Math.max(0, -top);
    },
    more = dog ? 0 : 0.012;
  trunk(
    b,
    [
      [-0.52, 0.665, 0.03, 0.04, 0.05],
      [-0.46, 0.655, 0.09 + more, 0.085 + more, 0.11],
      [-0.32, 0.645, 0.112 + more, 0.11 + more, 0.14],
      [-0.12, 0.63, 0.105 + more, 0.11 + more, 0.12],
      [0.08, 0.62, 0.125 + more, 0.13 + more, 0.17],
      [0.24, 0.625, 0.135 + more, 0.15 + more, 0.195],
      [0.36, 0.65, 0.115 + more, 0.14 + more, 0.16],
      [0.45, 0.68, 0.06, 0.08, 0.08],
    ],
    { ...pelt, seg: 12, dye: marks },
    [-0.18, 0.12],
  );
  b.tube(
    [
      { at: [0, 0.66, 0.3], w: 0.12 + more, f: 0.13, b: 0.13, bone: BEAST.chest },
      {
        at: [0, 0.76, 0.42],
        w: 0.1 + more * 2,
        f: 0.115,
        b: 0.105,
        bone: BEAST.neck,
        bone2: BEAST.chest,
        share: 0.6,
      },
      {
        at: [0, 0.86, 0.52],
        w: 0.082 + more,
        f: 0.08,
        b: 0.08,
        bone: BEAST.neck,
        bone2: BEAST.head,
        share: 0.4,
      },
    ],
    { seg: 10, ...pelt, dye: angle => marks(360 - angle) },
  );
  b.tube(
    [
      { at: [0, 0.875, 0.49], w: 0.065, f: 0.06, b: 0.065 },
      { at: [0, 0.89, 0.55], w: 0.076, f: 0.062, b: 0.07 },
      { at: [0, 0.88, 0.615], w: 0.066, f: 0.045, b: 0.062 },
      { at: [0, 0.857, 0.665], w: 0.044, f: 0.032, b: 0.026 },
      { at: [0, 0.842, 0.745], w: 0.032, f: 0.025, b: 0.017, shade: dog ? 0.8 : 1.1 },
      { at: [0, 0.836, 0.805], w: 0.024, f: 0.02, b: 0.014, shade: 0.2 },
    ],
    {
      seg: 10,
      ...pelt,
      front: UP,
      along: AHEAD,
      bone: BEAST.head,
      capStart: 'soft',
      capEnd: 'soft',
      dye: marks,
    },
  );
  // Onderkaak
  b.tube(
    [
      { at: [0, 0.832, 0.63], w: 0.038, f: 0.014, b: 0.02 },
      { at: [0, 0.812, 0.72], w: 0.026, f: 0.01, b: 0.014 },
      { at: [0, 0.81, 0.785], w: 0.016, f: 0.008, b: 0.01 },
    ],
    { seg: 7, ...pelt, front: UP, along: AHEAD, bone: BEAST.jaw, capStart: 'soft', capEnd: 'soft', upTo: 1 },
  );
  for (const x of [1, -1]) {
    if (dog)
      b.ball([x * 0.078, 0.89, 0.55], [0.014, 0.05, 0.034], {
        ...pelt,
        bone: BEAST.head,
        seg: 6,
        rows: 3,
        upTo: 1,
      });
    else
      b.rod([x * 0.044, 0.93, 0.545], [x * 0.056, 1.035, 0.55], 0.03, {
        ...pelt,
        r2: 0.003,
        seg: 5,
        bone: BEAST.head,
        dye: () => 0.7,
      });
    b.ball([x * 0.042, 0.892, 0.63], [0.009, 0.009, 0.009], {
      colour: dog ? '#1a120c' : '#f0b53a',
      kind: dog ? KIND.glass : KIND.glow,
      bone: BEAST.head,
      seg: 5,
      rows: 3,
      upTo: 0,
    });
  }
  const paw: TubeLook = { ...pelt, dye: () => 0.8 };
  legPair(
    b,
    BEAST.foreL,
    BEAST.chest,
    [
      [[0.075, 0.66, 0.26], 0.062, 0.1, 0.09, -0.6],
      [[0.09, 0.53, 0.27], 0.052, 0.07, 0.068, -0.15],
      [[0.087, 0.42, 0.27], 0.036, 0.044, 0.044, 0, 1],
      [[0.085, 0.3, 0.27], 0.026, 0.03, 0.03, 0.5],
      [[0.085, 0.18, 0.272], 0.022, 0.024, 0.025, 1, 0],
      [[0.085, 0.085, 0.28], 0.024, 0.026, 0.027, 1.5],
      [[0.085, 0.04, 0.295], 0.028, 0.034, 0.03, 2],
      [[0.085, 0.035, 0.3], 0.032, 0.042, 0.032, 2],
      [[0.085, 0.0, 0.305], 0.033, 0.046, 0.034, 2],
    ],
    pelt,
    paw,
  );
  legPair(
    b,
    BEAST.hindL,
    BEAST.rump,
    [
      [[0.07, 0.68, -0.34], 0.07, 0.12, 0.12, -0.8],
      [[0.092, 0.55, -0.35], 0.065, 0.11, 0.1, -0.25],
      [[0.09, 0.42, -0.4], 0.044, 0.066, 0.056, 0],
      [[0.085, 0.31, -0.47], 0.025, 0.03, 0.03, 0, 1],
      [[0.085, 0.25, -0.5], 0.024, 0.026, 0.032, 0.5],
      [[0.085, 0.16, -0.47], 0.021, 0.024, 0.024, 1, 0],
      [[0.085, 0.085, -0.44], 0.024, 0.026, 0.026, 1.5],
      [[0.085, 0.04, -0.42], 0.028, 0.034, 0.03, 2],
      [[0.085, 0.035, -0.415], 0.032, 0.042, 0.032, 2],
      [[0.085, 0.0, -0.41], 0.033, 0.046, 0.034, 2],
    ],
    pelt,
    paw,
  );
  const bush = dog ? 0.45 : 1;
  b.tube(
    [
      { at: [0, 0.7, -0.48], w: 0.028, f: 0.028, bone: BEAST.tail },
      { at: [0, 0.65, -0.57], w: 0.045 * bush, f: 0.045 * bush, bone: BEAST.tail },
      {
        at: [0, 0.54, -0.65],
        w: 0.055 * bush,
        f: 0.055 * bush,
        bone: BEAST.tail,
        bone2: BEAST.tailEnd,
        share: 0.4,
      },
      { at: [0, 0.42, -0.71], w: 0.042 * bush, f: 0.042 * bush, bone: BEAST.tailEnd, shade: 0.7 },
      { at: [0, 0.34, -0.74], w: 0.005, f: 0.005, bone: BEAST.tailEnd, shade: 0.5 },
    ],
    { seg: 7, ...pelt },
  );
  // Ruige kraag om de schouders
  if (!dog)
    b.tube(
      [
        { at: [0, 0.63, 0.02], w: 0.115, f: 0.125, b: 0.14, bone: BEAST.chest },
        { at: [0, 0.65, 0.18], w: 0.155, f: 0.175, b: 0.195, bone: BEAST.chest },
        { at: [0, 0.7, 0.32], w: 0.16, f: 0.17, b: 0.195, bone: BEAST.chest, bone2: BEAST.neck, share: 0.6 },
        { at: [0, 0.79, 0.44], w: 0.118, f: 0.11, b: 0.14, bone: BEAST.neck },
        { at: [0, 0.86, 0.52], w: 0.07, f: 0.06, b: 0.08, bone: BEAST.neck, bone2: BEAST.head, share: 0.5 },
      ],
      {
        seg: 11,
        ...pelt,
        front: UP,
        along: AHEAD,
        dye: marks,
        fold: angle => 1 + 0.07 * Math.sin((angle * Math.PI) / 36),
        upTo: 1,
      },
    );
}

/** Een schaap op het geraamte van de hond: een dikke wollen romp op dunne pootjes, met een kale kop. */
function sheep(b: ShapeBuilder): void {
  const wool: TubeLook = {
      tint: TINT.skin,
      kind: KIND.fur,
      // (bobbels in de wol)
      fold: (angle, ring) =>
        1 +
        0.045 * Math.sin((angle * Math.PI) / 30 + ring * 1.9) +
        0.03 * Math.sin((angle * Math.PI) / 18 - ring),
    },
    skin: TubeLook = { tint: TINT.hair, kind: KIND.coat };
  trunk(
    b,
    [
      [-0.56, 0.66, 0.05, 0.07, 0.07],
      [-0.5, 0.66, 0.15, 0.14, 0.17],
      [-0.34, 0.655, 0.205, 0.17, 0.21],
      [-0.12, 0.65, 0.22, 0.175, 0.225],
      [0.1, 0.65, 0.215, 0.175, 0.225],
      [0.28, 0.665, 0.185, 0.17, 0.2],
      [0.41, 0.69, 0.13, 0.135, 0.15],
      [0.49, 0.72, 0.06, 0.07, 0.07],
    ],
    { ...wool, seg: 14, dye: angle => 1 - 0.3 * Math.max(0, -Math.sin((angle * Math.PI) / 180)) },
    [-0.18, 0.12],
  );
  b.tube(
    [
      { at: [0, 0.71, 0.33], w: 0.14, f: 0.15, b: 0.15, bone: BEAST.chest },
      { at: [0, 0.8, 0.44], w: 0.105, f: 0.11, b: 0.11, bone: BEAST.neck, bone2: BEAST.chest, share: 0.6 },
      { at: [0, 0.89, 0.53], w: 0.085, f: 0.08, b: 0.085, bone: BEAST.neck, bone2: BEAST.head, share: 0.4 },
    ],
    { seg: 10, ...wool },
  );
  // Kop: smal, met hangende oren en een wollen kuif
  b.tube(
    [
      { at: [0, 0.905, 0.51], w: 0.06, f: 0.055, b: 0.06 },
      { at: [0, 0.905, 0.57], w: 0.064, f: 0.055, b: 0.068 },
      { at: [0, 0.875, 0.65], w: 0.048, f: 0.045, b: 0.05 },
      { at: [0, 0.84, 0.73], w: 0.037, f: 0.034, b: 0.032 },
      { at: [0, 0.825, 0.765], w: 0.026, f: 0.022, b: 0.02, shade: 0.7 },
    ],
    { seg: 9, ...skin, front: UP, along: AHEAD, bone: BEAST.head, capStart: 'soft', capEnd: 'soft' },
  );
  b.ball([0, 0.95, 0.53], [0.072, 0.045, 0.07], { ...wool, bone: BEAST.head, seg: 8, rows: 4, upTo: 1 });
  for (const x of [1, -1]) {
    b.ball([x * 0.1, 0.905, 0.545], [0.052, 0.014, 0.026], {
      ...skin,
      bone: BEAST.head,
      seg: 6,
      rows: 3,
      upTo: 1,
    });
    b.ball([x * 0.045, 0.905, 0.62], [0.008, 0.01, 0.01], {
      colour: '#0f0b08',
      kind: KIND.glass,
      bone: BEAST.head,
      seg: 5,
      rows: 3,
      upTo: 0,
    });
  }
  const hoof: TubeLook = { kind: KIND.leather, colour: '#241c16' };
  legPair(
    b,
    BEAST.foreL,
    BEAST.chest,
    [
      [[0.09, 0.6, 0.26], 0.062, 0.08, 0.08, -0.4],
      [[0.09, 0.45, 0.27], 0.042, 0.05, 0.05, 0],
      [[0.087, 0.32, 0.27], 0.024, 0.028, 0.028, 0.5],
      [[0.085, 0.19, 0.272], 0.02, 0.022, 0.023, 1, 0],
      [[0.085, 0.085, 0.28], 0.023, 0.025, 0.026, 1.5],
      [[0.085, 0.045, 0.29], 0.023, 0.026, 0.025, 2],
      [[0.085, 0.04, 0.29], 0.027, 0.032, 0.027, 2],
      [[0.085, 0.0, 0.3], 0.03, 0.038, 0.03, 2],
    ],
    skin,
    hoof,
  );
  legPair(
    b,
    BEAST.hindL,
    BEAST.rump,
    [
      [[0.085, 0.6, -0.35], 0.08, 0.12, 0.11, -0.5],
      [[0.09, 0.45, -0.39], 0.05, 0.07, 0.062, 0],
      [[0.085, 0.31, -0.46], 0.026, 0.03, 0.03, 0.2],
      [[0.085, 0.24, -0.49], 0.023, 0.025, 0.03, 0.6],
      [[0.085, 0.15, -0.465], 0.02, 0.022, 0.022, 1, 0],
      [[0.085, 0.085, -0.44], 0.023, 0.025, 0.025, 1.5],
      [[0.085, 0.045, -0.425], 0.023, 0.026, 0.025, 2],
      [[0.085, 0.04, -0.42], 0.027, 0.032, 0.027, 2],
      [[0.085, 0.0, -0.41], 0.03, 0.038, 0.03, 2],
    ],
    skin,
    hoof,
  );
  b.tube(
    [
      { at: [0, 0.72, -0.52], w: 0.035, f: 0.035 },
      { at: [0, 0.64, -0.6], w: 0.042, f: 0.036 },
      { at: [0, 0.52, -0.62], w: 0.028, f: 0.024 },
    ],
    { seg: 7, ...wool, bone: BEAST.tail, capEnd: 'soft' },
  );
}

defineFigure('paard', horse, false);
defineFigure('os', b => cattle(b, KIND.coat), false);
defineFigure('koe', b => cattle(b, KIND.pied), false);
defineFigure('schaap', sheep, false);
defineFigure('wolf', b => canine(b, false), false);
defineFigure('hond', b => canine(b, true), false);
