// De Sterrenpoort, het einddoel van het spel: een reusachtige staande ring in twee stalen klauwen, op een bordes met een trap.
import * as T3 from 'three';
import { TAU } from '../../config';
import { beam, openBar, type Spot } from '../ironworks';
import { joined, type Joined } from '../joined';
import { C, GB, detail, gCyl, gIco, gOct, mat, mk, paint } from '../kit';
import { PANEL } from '../modernparts';
import type { ModelFn } from '../modeltypes';
import { hoop, loft, shrink, slab, tinted, type Frame, type Outline } from './forge';
import { GATE_GLOW, gateLight } from './gatelight';
import {
  BRASS,
  RING,
  TONE,
  addLockLights,
  onRing,
  ringBrass,
  ringGroove,
  ringSpot,
  ringSteel,
  turningRing,
} from './gatering';
import { placed } from './walls';

/*
 * We bouwen de poort recht van voren (+z is naar de camera) en draaien hem daarna een achtste slag. Zijn plek van twee bij
 * twee tegels is dan een ruit: de klauwen staan op de linker- en rechterpunt, de trap wijst naar de punt vooraan.
 * Alles binnen |x| + |z| < 1,41 past.
 */

/** De hoogte van het plein en van het bordes waar de ring op staat. */
const PLAZA = 0.05,
  DECK = 0.36;
/** Waar de trap begint en ophoudt (vanaf het midden), en hoe breed hij is. */
const STAIRS = { from: 1.07, to: 0.58, wide: 0.52, steps: 6 };
/** De energiezuilen: op de vier schuine kanten van het plein. */
export const PYLONS: readonly (readonly [number, number])[] = [
  [-0.79, 0.52],
  [0.79, 0.52],
  [-0.79, -0.52],
  [0.79, -0.52],
];
export const PYLON_TOP = 0.74;

/** Een plattegrond: opzij, naar achteren en omhoog. */
const floor: Frame = (u, v, w) => [u, w, -v];
/** Een tekening rechtop, met de grond op hoogte 0. */
const upright: Frame = (u, v, w) => [u, v, w];
const LEFT_RIGHT = [1, -1] as const;
/** Hetzelfde stuk aan de rechterkant (1) of een halve slag gedraaid aan de linkerkant (-1). */
const turned =
  (at: Frame, side: 1 | -1): Frame =>
  (u, v, w) => {
    const [x, y, z] = at(u, v, w);
    return [x * side, y, z * side];
  };
const near = () => (detail ? 'dichtbij' : 'ver');

// ---- Het bordes ----

/** Een ruit met afgeknotte punten: `wide` is hoe ver de schuine kanten van het midden liggen, `x` en `z` waar de punten eraf zijn. */
function diamond(wide: number, x: number, z: number): Outline {
  const long = wide * Math.SQRT2;
  return [
    [z - long, -z],
    [long - z, -z],
    [x, x - long],
    [x, long - x],
    [long - z, z],
    [z - long, z],
    [-x, long - x],
    [-x, x - long],
  ];
}
/** Drie treden op het plein. De voorkant van elke trede valt precies achter de trap. */
const TERRACES: readonly { edge: Outline; low: number; high: number }[] = [
  { edge: diamond(0.86, 1.12, 0.92), low: PLAZA, high: 0.15 },
  { edge: diamond(0.74, 1.0, 0.76), low: 0.15, high: 0.255 },
  { edge: diamond(0.62, 0.86, 0.6), low: 0.255, high: DECK },
];
/** Een lat langs de hele omtrek van een trede, op hoogte `y`. */
function trim(j: Joined, edge: Outline, y: number, thick: number, tone = 1): void {
  edge.forEach(([u, v], k) => {
    const [nextU, nextV] = edge[(k + 1) % edge.length];
    beam(j, floor(u, v, y), floor(nextU, nextV, y), thick, tinted(openBar(), tone));
  });
}

/** Het plein, drie treden van beton, en de trap met zijn wangen. */
function stonework(j: Joined): void {
  slab(j, floor, diamond(0.99, 1.29, 1.27), 0, PLAZA, 1.08);
  for (const { edge, low, high } of TERRACES) slab(j, floor, edge, low, high, 1.3);
  const { from, to, wide, steps } = STAIRS,
    rise = (DECK - PLAZA) / steps,
    run = (from - to) / steps;
  for (let k = 0; k < (detail ? steps : 3); k++) {
    // (van ver drie hoge treden in plaats van zes)
    const n = detail ? k : k * 2 + 1,
      front = from - n * run,
      high = PLAZA + (n + 1) * rise;
    j.add(tinted(GB, 1.36), 0, 0, (front + to) / 2, wide, high, front - to);
  }
  // De wangen: de schuine muurtjes aan weerskanten van de trap
  const cheek: Outline = [
    [to - 0.05, 0],
    [from + 0.01, 0],
    [from + 0.01, PLAZA + 0.075],
    [to, DECK + 0.075],
    [to - 0.05, DECK + 0.075],
  ];
  const sideways: Frame = (u, v, w) => [-w, v, u];
  for (const x of [-wide / 2 - 0.03, wide / 2 + 0.03])
    slab(j, sideways, cheek, x - 0.03, x + 0.03, 1.2, detail ? 0.008 : 0);
  // De zware voeten van de klauwen
  const foot: Outline = [
    [0.8, -0.32],
    [1.02, -0.32],
    [1.31, -0.05],
    [1.31, 0.05],
    [1.02, 0.32],
    [0.8, 0.32],
  ];
  for (const side of LEFT_RIGHT) slab(j, turned(floor, side), foot, 0, 0.27, 1.2, detail ? 0.02 : 0);
}

/** Leuningen van messing langs de trap. */
function handrails(j: Joined): void {
  const { from, to, wide } = STAIRS;
  for (const x of [-wide / 2 - 0.03, wide / 2 + 0.03]) {
    const at = (t: number, up: number): Spot => [
      x,
      PLAZA + 0.075 + (DECK - PLAZA) * t + up,
      from + (to - from) * t,
    ];
    for (const t of [0.03, 0.34, 0.66, 0.98]) beam(j, at(t, -0.01), at(t, 0.115), 0.014, openBar());
    beam(j, at(0, 0.115), at(1, 0.115), 0.02);
    beam(j, at(0, 0.06), at(1, 0.06), 0.009, openBar());
  }
}

// ---- De klauwen ----

/** Een klauw begint onder het bordes en eindigt schuin boven de ring. Dit zijn hoeken rond de ring: 0 is recht opzij. */
const ARM = { from: -1.12, to: 0.98, inner: 1.2 };
/** Eén plek op een klauw (t: 0 = de voet, 1 = de punt): de hoek, waar hij begint en hoe dik en hoe diep hij daar is. */
function armAt(t: number): { angle: number; inner: number; thick: number; deep: number } {
  const angle = ARM.from + (ARM.to - ARM.from) * t;
  return {
    angle,
    // De bovenste helft buigt van de ring af, als een hoorn
    inner: ARM.inner + 0.3 * Math.pow(Math.max(0, angle / ARM.to), 2.2),
    // Naar boven toe steeds slanker, tot een punt
    thick: 0.2 * Math.pow(1 - t, 0.6) + 0.012,
    deep: 0.125 - 0.075 * t,
  };
}

/** De punt van een hoorn: hoe ver van het midden en hoe hoog. Daar springt de bliksem af (zie gatebolts.ts). */
export const HORN_TIP = {
  x: Math.cos(ARM.to) * armAt(1).inner,
  y: RING.y + Math.sin(ARM.to) * armAt(1).inner * RING.tall,
};

/** Eén klauw: een gebogen hoorn langs de ring, een hoge steunbeer erachter en grijpers die de ring vasthouden. */
function claw(j: Joined, side: 1 | -1): void {
  const at = turned(onRing, side),
    standing = turned(upright, side),
    STEPS = detail ? 20 : 8;
  const sections = Array.from({ length: STEPS + 1 }, (_, i): Spot[] => {
    const { angle, inner, thick, deep } = armAt(i / STEPS),
      middle = inner + thick * 0.42;
    const outline: Outline = [
      [inner, deep * 0.6],
      [middle, deep],
      [inner + thick, deep * 0.45],
      [inner + thick, -deep * 0.45],
      [middle, -deep],
      [inner, -deep * 0.6],
    ];
    return outline.map(([r, w]) => at(Math.cos(angle) * r, Math.sin(angle) * r, w));
  });
  loft(j, sections, TONE.light);
  // De steunbeer: van de punt van het plein recht omhoog tegen de hoorn aan, met een lichte plaat erop
  const fin: Outline = [
    [0.88, 0.1],
    [1.3, 0.1],
    [1.355, 0.36],
    [1.345, 1.94],
    [1.29, 2.08],
    [1.245, 1.94],
  ];
  slab(j, standing, fin, -0.095, 0.095, TONE.dark, detail ? 0.012 : 0);
  const plate: Outline = [
    [1.02, 0.4],
    [1.23, 0.4],
    [1.262, 0.55],
    [1.258, 1.72],
    [1.238, 1.72],
  ];
  slab(j, standing, plate, -0.112, 0.112, TONE.light, detail ? 0.008 : 0);
  // Grijpers: blokken die om de rand van de ring heen vallen (tussen de sluitingen in)
  for (const [degrees, wide] of [
    [-50, 0.09],
    [-10, 0.08],
    [30, 0.055],
  ]) {
    const grip = turned(ringSpot((degrees / 180) * Math.PI), side);
    const jaw: Outline = [
      [-wide * 0.72, 1.0],
      [wide * 0.72, 1.0],
      [wide, 1.13],
      [wide * 0.8, 1.27],
      [-wide * 0.8, 1.27],
      [-wide, 1.13],
    ];
    slab(j, grip, jaw, -0.148, 0.148, TONE.dark, detail ? 0.014 : 0);
    if (!detail) continue;
    const clip: Outline = [
      [-wide * 0.45, 1.05],
      [wide * 0.45, 1.05],
      [wide * 0.6, 1.13],
      [-wide * 0.6, 1.13],
    ];
    slab(j, grip, clip, -0.156, 0.156, TONE.light);
  }
  if (!detail) return;
  // Zuigers van het bordes naar de onderste grijper: een dikke buis met een glimmende stang erin
  for (const z of [0.42, -0.42]) {
    const low: Spot = [side * 0.9, 0.24, z],
      high: Spot = [side * 0.79, 0.76, Math.sign(z) * 0.13],
      halfway = low.map((v, i) => v + (high[i] - v) * 0.55) as [number, number, number];
    beam(j, low, halfway, 0.042, tinted(gCyl(1, 1, 8), TONE.dark));
    beam(j, halfway, high, 0.024, tinted(gCyl(1, 1, 8), 1.5));
  }
}

// ---- Energie: zuilen, kabels en leidingen ----

/** Een dikke buis langs een rij punten, met een bol op elke hoek. */
function tube(j: Joined, points: readonly Spot[], r: number, tone: number): void {
  for (let i = 1; i < points.length; i++) {
    beam(j, points[i - 1], points[i], r, tinted(gCyl(1, 1, 8), tone));
    if (i < points.length - 1) j.add(tinted(gIco(1), tone), ...points[i], r, r, r);
  }
}
/** Een kabel die in het midden doorhangt. */
function cable(j: Joined, a: Spot, b: Spot, sag: number, r: number): void {
  const PARTS = 7,
    at = (t: number): Spot => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ];
  for (let k = 0; k < PARTS; k++)
    beam(j, at(k / PARTS), at((k + 1) / PARTS), r, tinted(openBar(), TONE.black));
}

/** Een energiezuil: een slanke schacht op een brede voet, met drie vingers waartussen het kristal zweeft. */
function pylon(j: Joined, x: number, z: number): void {
  const N = detail ? 14 : 7;
  const FOOT: Outline = [
    [0.112, 0],
    [0.112, 0.045],
    [0.085, 0.07],
    [0.085, 0.13],
    [0.05, 0.145],
  ];
  const SHAFT: Outline = [
    [0.058, 0.13],
    [0.044, 0.56],
  ];
  const COLLAR: Outline = [
    [0.044, 0.55],
    [0.08, 0.6],
    [0.08, 0.66],
    [0.066, PYLON_TOP - PLAZA],
    [0, PYLON_TOP - PLAZA],
  ];
  for (const [section, tone] of [
    [FOOT, TONE.dark],
    [SHAFT, TONE.light],
    [COLLAR, TONE.dark],
  ] as const)
    hoop(j, section, N, tone, { at: [x, PLAZA, z] });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.3,
      at = (r: number, y: number): Spot => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    beam(j, at(0.062, PYLON_TOP - 0.03), at(0.088, PYLON_TOP + 0.09), 0.02, tinted(GB, TONE.steel));
    if (detail)
      beam(j, at(0.088, PYLON_TOP + 0.08), at(0.05, PYLON_TOP + 0.2), 0.014, tinted(GB, TONE.steel));
  }
}

/** Kabels van de zuilen naar de klauwen, leidingen over het plein, en de generator achter de poort. */
function wiring(j: Joined): void {
  for (const [x, z] of PYLONS) {
    const side = Math.sign(x),
      front = Math.sign(z);
    cable(j, [x, 0.7, z], [side * 1.3, 1.62, front * 0.09], 0.14, 0.016);
    cable(j, [x, 0.66, z], [side * 1.18, 1.02, front * 0.1], 0.12, 0.016);
    // Een dikke leiding schuin over de treden naar de ring, en een korte naar de voet van de klauw
    tube(
      j,
      [
        [x, 0.13, z],
        [side * 0.52, 0.405, front * 0.33],
        [side * 0.36, 0.405, front * 0.22],
        [side * 0.22, 0.405, front * 0.1],
      ],
      0.026,
      TONE.steel,
    );
    tube(
      j,
      [
        [x + side * 0.02, 0.1, z],
        [side * 0.95, 0.1, front * 0.38],
        [side * 0.95, 0.24, front * 0.3],
      ],
      0.022,
      TONE.dark,
    );
  }
  // De generator: een kast met koelribben, en twee dikke buizen het bordes in
  j.add(tinted(GB, TONE.steel), 0, PLAZA, -1.06, 0.4, 0.2, 0.2);
  for (let k = 0; k < 7; k++)
    j.add(tinted(GB, TONE.dark), -0.165 + k * 0.055, PLAZA + 0.03, -1.06, 0.02, 0.2, 0.235);
  for (const side of LEFT_RIGHT)
    tube(
      j,
      [
        [side * 0.12, 0.2, -1.0],
        [side * 0.12, 0.42, -0.86],
        [side * 0.12, 0.42, -0.6],
        [side * 0.12, 0.34, -0.5],
      ],
      0.034,
      TONE.light,
    );
}

/** Alles van staal in één vorm: ring, klauwen, zuilen, vloerplaten en kabels. */
function steelwork(j: Joined): void {
  ringSteel(j);
  for (const side of LEFT_RIGHT) claw(j, side);
  for (const [x, z] of PYLONS) pylon(j, x, z);
  // Het blok waar de ring in staat
  const cradle: Outline = [
    [-0.24, (DECK - RING.y) / RING.tall],
    [0.24, (DECK - RING.y) / RING.tall],
    [0.16, -0.965],
    [-0.16, -0.965],
  ];
  slab(j, onRing, cradle, -0.19, 0.19, TONE.dark, detail ? 0.015 : 0);
  // Donkere platen op het bordes, met naden ertussen
  const top = TERRACES[2].edge;
  slab(j, floor, shrink(top, 0.05), DECK - 0.01, DECK + 0.005, TONE.steel);
  if (!detail) return;
  for (const x of [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]) {
    const long = Math.min(0.55, 0.8 - Math.abs(x));
    j.add(tinted(GB, TONE.black), x, DECK + 0.001, 0, 0.008, 0.006, long * 2);
  }
  wiring(j);
  // Een stalen rand langs elke trede
  for (const { edge, high } of TERRACES) trim(j, shrink(edge, 0.012), high - 0.02, 0.034, TONE.dark);
  // De bedieningszuil rechts op het bordes: een schuine schijf op een voet
  j.add(tinted(gCyl(0.6, 1, 8), TONE.dark), 0.5, 0.145, 0.74, 0.05, 0.13, 0.05);
  j.add(tinted(gCyl(1, 0.85, 12), TONE.dark), 0.5, 0.27, 0.74, 0.08, 0.022, 0.08, 0, 0.45);
}

// ---- Wat er gloeit ----

/** De groef in de ring, strips langs de trap en de treden, en gleuven in de zuilen en klauwen. */
function glowing(j: Joined): void {
  ringGroove(j);
  const { from, to, wide, steps } = STAIRS,
    rise = (DECK - PLAZA) / steps,
    run = (from - to) / steps;
  // Onder de rand van elke trede
  for (const { edge, low, high } of TERRACES) trim(j, edge, (low + high) / 2 - 0.012, 0.012);
  for (const x of [-wide / 2 - 0.03, wide / 2 + 0.03])
    beam(j, [x, PLAZA + 0.074, from], [x, DECK + 0.074, to], 0.022, openBar());
  for (const [x, z] of PYLONS)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.atan2(z, x),
        at = (r: number, y: number): Spot => [x + Math.cos(a) * r, PLAZA + y, z + Math.sin(a) * r];
      // (schuin, want de schacht wordt naar boven toe smaller)
      beam(j, at(0.056, 0.17), at(0.045, 0.52), 0.022, openBar());
    }
  // Een gloeiende rug op de voor- en achterkant van elke hoorn
  const STEPS = detail ? 16 : 6;
  for (const side of LEFT_RIGHT)
    for (let i = 0; i < STEPS; i++) {
      const at = (part: number): Spot => {
        const { angle, inner, thick, deep } = armAt(0.16 + 0.8 * part),
          r = inner + thick * 0.42;
        return turned(onRing, side)(Math.cos(angle) * r, Math.sin(angle) * r, deep);
      };
      const [a, b] = [at(i / STEPS), at((i + 1) / STEPS)];
      beam(j, a, b, 0.016, openBar());
      beam(j, [a[0], a[1], -a[2]], [b[0], b[1], -b[2]], 0.016, openBar());
    }
  if (!detail) return;
  for (let k = 0; k < steps; k++)
    j.add(GB, 0, PLAZA + (k + 1) * rise - 0.02, from - k * run, wide - 0.06, 0.01, 0.006);
  // Het pad van de trap naar de poort, een lijn rond het bordes en de knoppen van de bediening
  for (const x of [-0.2, 0.2]) j.add(GB, x, DECK + 0.003, 0.36, 0.018, 0.006, 0.3);
  trim(j, shrink(TERRACES[2].edge, 0.075), DECK + 0.002, 0.012);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU,
      [x, z] = [Math.cos(a) * 0.055, Math.sin(a) * 0.055];
    j.add(GB, 0.5 + x, 0.29 - z * 0.44, 0.75 + z * 0.9, 0.016, 0.008, 0.016, 0, 0.45);
  }
}

/** De kristallen boven de zuilen: ze zweven samen langzaam op en neer (zie sync.ts: float). */
function crystals(g: T3.Object3D): void {
  const hover = new T3.Group();
  hover.position.y = PYLON_TOP + 0.13;
  hover.userData.float = 0.018;
  hover.userData.floatSpeed = 1.6;
  const stones = joined('poortkristallen', j => {
    for (const [x, z] of PYLONS) j.add(gOct(), x, 0, z, 0.045, 0.09, 0.045, 0.4);
  });
  mk(stones, GATE_GLOW, hover, 0, 0, 0, 1, 1, 1).castShadow = false;
  g.add(hover);
}

// ---- Alles bij elkaar ----

export const stargate: ModelFn = (g, _age, b) =>
  placed(g, 0, 0, 0, Math.PI / 4, gate => {
    const whole = (name: string, colour: T3.Material, fill: (j: Joined) => void) =>
      mk(joined(`poort-${name}-${near()}`, fill), colour, gate, 0, 0, 0, 1, 1, 1);
    whole('steen', mat(C.concrete), stonework);
    whole('staal', mat(PANEL.white), steelwork);
    whole('messing', mat(BRASS), j => {
      ringBrass(j);
      if (detail) handrails(j);
    });
    // Een streep in de kleur van de speler op elke steunbeer
    whole('streep', mat(paint.team), j => {
      const stripe: Outline = [
        [1.275, 0.45],
        [1.325, 0.45],
        [1.318, 1.76],
        [1.275, 1.76],
      ];
      for (const side of LEFT_RIGHT) slab(j, turned(upright, side), stripe, -0.102, 0.102);
    });
    whole('gloed', GATE_GLOW, glowing).castShadow = false;
    turningRing(gate);
    crystals(gate);
    // In aanbouw is het nog een lege ring: het licht en de tekens gaan pas aan als hij af is
    if (b && !b.done) return;
    addLockLights(gate);
    gateLight(gate, RING, DECK + 0.012);
  });
