// Wapens en schilden. De greep zit in het nulpunt; de steel, kling of loop wijst langs y. Bij een snijwapen kijkt de
// snede naar voren (z), bij een geweer is z de bovenkant.
import { blade } from './gear';
import { HUMAN, STRING_REST } from './rig';
import { KIND, TINT, type Ring, type ShapeBuilder, type TubeLook } from './shape';
import { lerp, type V3 } from './vec';

const UP: V3 = [0, 1, 0];
const RIGHT = HUMAN.toolR,
  LEFT = HUMAN.toolL;
/** Steen, brons, ijzer of staal: kleur en soort materiaal. */
export const METALS = {
  stone: { colour: '#8f8b83', kind: KIND.stone },
  bronze: { colour: '#c08a45', kind: KIND.metal },
  iron: { colour: '#a4a7ab', kind: KIND.metal },
  steel: { colour: '#c6cbd0', kind: KIND.metal },
  dark: { colour: '#3b3f44', kind: KIND.metal },
  gold: { colour: '#e0b23c', kind: KIND.metal },
} as const;
export type MetalName = keyof typeof METALS;

/** Een rechte ronde staaf langs y (steel, loop, schacht), van onder naar boven steeds iets dunner als je wilt. */
function pole(
  b: ShapeBuilder,
  from: number,
  to: number,
  r: number,
  look: TubeLook & { r2?: number; x?: number; z?: number },
): void {
  const { r2 = r, x = 0, z = 0, ...paint } = look;
  b.tube(
    [
      { at: [x, from, z], w: r, f: r },
      { at: [x, to, z], w: r2, f: r2 },
    ],
    { seg: 6, along: UP, kind: KIND.wood, bone: RIGHT, capStart: 'hard', capEnd: 'hard', ...paint },
  );
}
/** Een speerpunt: een lang blad met een graat in het midden. */
function point(
  b: ShapeBuilder,
  y: number,
  long: number,
  wide: number,
  metal: MetalName,
  look: TubeLook = {},
): void {
  const paint: TubeLook = { ...METALS[metal], bone: RIGHT, ...look };
  blade(
    b,
    [
      [y, -0.008],
      [y + long * 0.3, -wide],
      [y + long * 0.62, -wide * 0.6],
      [y + long, 0],
      [y + long * 0.62, wide * 0.6],
      [y + long * 0.3, wide],
      [y, 0.008],
    ],
    0.026,
    paint,
  );
  b.tube(
    [
      { at: [0, y - 0.09, 0], w: 0.017, f: 0.017 },
      { at: [0, y + long * 0.2, 0], w: 0.009, f: 0.009 },
    ],
    { seg: 5, along: UP, ...paint, upTo: 1 },
  );
}

/** Een speer, met een wimpel in de teamkleur onder de punt. */
export function spear(
  b: ShapeBuilder,
  metal: MetalName,
  look: { long?: number; grip?: number; wood?: string; ribbon?: boolean; bone?: number } = {},
): void {
  const { long = 2.15, grip = 0.95, wood = '#8a6741', ribbon = false, bone = RIGHT } = look,
    top = long - grip - 0.22;
  pole(b, -grip, top, 0.015, { colour: wood, r2: 0.013, bone });
  point(b, top, metal === 'stone' ? 0.2 : 0.25, metal === 'stone' ? 0.034 : 0.03, metal, { bone });
  if (ribbon)
    b.grid(
      [
        [
          [0, top - 0.12, -0.013],
          [0, top - 0.16, -0.16],
        ],
        [
          [0, top - 0.02, -0.013],
          [0, top - 0.05, -0.2],
        ],
      ],
      { closed: false, angles: [0, 180], twoSided: true, tint: TINT.team, kind: KIND.cloth, bone, upTo: 1 },
    );
}

/** Een ruiterlans: lang, met een stalen kom voor de hand en een wimpel in teamkleur. */
export function lance(b: ShapeBuilder, look: TubeLook = {}): void {
  pole(b, -0.62, 0, 0.026, { colour: '#7d5a38', r2: 0.024, ...look });
  pole(b, 0, 2.02, 0.022, { colour: '#8a6741', r2: 0.013, ...look });
  point(b, 2.02, 0.2, 0.026, 'steel', look);
  b.tube(
    [
      { at: [0, 0.05, 0], w: 0.085, f: 0.085 },
      { at: [0, 0.2, 0], w: 0.022, f: 0.022 },
    ],
    { seg: 9, along: UP, ...METALS.steel, bone: RIGHT, twoSided: true, ...look },
  );
  b.grid(
    [
      [
        [0, 1.66, -0.014],
        [0, 1.72, -0.28],
      ],
      [
        [0, 1.92, -0.014],
        [0, 1.84, -0.44],
      ],
    ],
    {
      closed: false,
      angles: [0, 180],
      twoSided: true,
      tint: TINT.team,
      kind: KIND.cloth,
      bone: RIGHT,
      ...look,
    },
  );
}

/** Een werpspeer: het nulpunt zit in het midden. */
export function javelin(b: ShapeBuilder, look: TubeLook = {}): void {
  pole(b, -0.72, 0.6, 0.0105, { colour: '#947048', ...look });
  point(b, 0.6, 0.17, 0.018, 'iron', look);
}

export type SwordStyle = 'bronze' | 'iron' | 'long' | 'great' | 'sabre' | 'cutlass';
const SWORDS: Record<
  SwordStyle,
  { long: number; wide: number; metal: MetalName; grip: number; curve: number; guard: number }
> = {
  bronze: { long: 0.56, wide: 0.034, metal: 'bronze', grip: 0.055, curve: 0, guard: 0.045 },
  iron: { long: 0.72, wide: 0.029, metal: 'iron', grip: 0.055, curve: 0, guard: 0.055 },
  long: { long: 0.88, wide: 0.026, metal: 'steel', grip: 0.075, curve: 0, guard: 0.1 },
  great: { long: 1.18, wide: 0.036, metal: 'steel', grip: 0.16, curve: 0, guard: 0.14 },
  sabre: { long: 0.84, wide: 0.019, metal: 'steel', grip: 0.06, curve: 0.07, guard: 0.05 },
  cutlass: { long: 0.66, wide: 0.03, metal: 'steel', grip: 0.055, curve: 0.06, guard: 0.06 },
};
/** Alleen het nummer van het losse deel overnemen. */
const partOf = (look: TubeLook): TubeLook => (look.part === undefined ? {} : { part: look.part });

/** Een zwaard of sabel. */
export function sword(b: ShapeBuilder, style: SwordStyle, look: TubeLook & { hilt?: MetalName } = {}): void {
  const { hilt = 'bronze', ...paint } = look,
    s = SWORDS[style],
    bone = paint.bone ?? RIGHT,
    start = 0.062,
    bend = (t: number) => -s.curve * t * t; // (een sabel buigt naar achteren)
  const edge: [number, number][] = [],
    back: [number, number][] = [],
    n = b.lod === 0 && s.curve ? 4 : 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      y = start + s.long * 0.86 * t,
      // (een bronzen zwaard is een blad: in het midden het breedst)
      w = s.wide * (style === 'bronze' ? 0.8 + 0.35 * Math.sin(t * Math.PI) : lerp(1, 0.82, t));
    edge.push([y, bend(t) + w]);
    back.push([y, bend(t) - w * (s.curve ? 0.6 : 1)]);
  }
  blade(b, [...edge, [start + s.long, bend(1.06)], ...back.reverse()], 0.014, {
    ...METALS[s.metal],
    ...paint,
    bone,
  });
  pole(b, -s.grip - 0.01, start, 0.0145, { colour: '#4a3526', kind: KIND.leather, bone, ...partOf(paint) });
  if (b.lod < 2) {
    b.box([0, start, 0], [0.024, 0.022, s.guard * 2], { ...METALS[hilt], bone, ...partOf(paint) });
    b.ball([0, -s.grip - 0.024, 0], [0.02, 0.02, 0.02], {
      ...METALS[hilt],
      bone,
      seg: 6,
      rows: 3,
      upTo: 0,
      ...partOf(paint),
    });
  }
  // Een beugel om de hand
  if (s.curve)
    b.tube(
      [
        { at: [0, start, 0.05], w: 0.006, f: 0.01 },
        { at: [0, 0.0, 0.075], w: 0.006, f: 0.012 },
        { at: [0, -s.grip, 0.02], w: 0.006, f: 0.008 },
      ],
      { ...METALS[hilt], bone, seg: 4, upTo: 0, ...partOf(paint) },
    );
}

/** Een strijdbijl met een lange steel: de rechterhand onderaan, de linker hoger. */
export function battleAxe(
  b: ShapeBuilder,
  look: TubeLook & { metal?: MetalName; twin?: boolean; long?: number; big?: number } = {},
): void {
  const { metal = 'iron', twin = false, long = 1.12, big = 1, ...paint } = look,
    bone = paint.bone ?? RIGHT,
    top = long - 0.16,
    y = top - 0.08;
  pole(b, -0.16, top, 0.017, { colour: '#6f5031', bone, ...partOf(paint) });
  for (const side of twin ? [1, -1] : [1])
    blade(
      b,
      [
        [y + 0.045 * big, 0.01 * side],
        [y + 0.06 * big, 0.08 * big * side],
        [y + 0.12 * big, 0.145 * big * side],
        [y + 0.01 * big, 0.185 * big * side],
        [y - 0.14 * big, 0.155 * big * side],
        [y - 0.05 * big, 0.07 * big * side],
        [y - 0.035 * big, 0.01 * side],
      ],
      0.03,
      { ...METALS[metal], bone, ...partOf(paint) },
    );
  b.box([0, y, -0.004], [0.036, 0.085 * big, 0.06], { ...METALS[metal], bone, upTo: 1, ...partOf(paint) });
}

/** Een bijl voor één hand. */
export function handAxe(b: ShapeBuilder, metal: MetalName = 'iron', look: TubeLook = {}): void {
  pole(b, -0.12, 0.52, 0.013, { colour: '#6f5031', ...look });
  blade(
    b,
    [
      [0.5, 0.0],
      [0.505, 0.07],
      [0.545, 0.12],
      [0.46, 0.145],
      [0.37, 0.115],
      [0.43, 0.06],
      [0.44, 0.0],
    ],
    0.026,
    { ...METALS[metal], bone: RIGHT, ...look },
  );
}

/** Een knots: een dikke tak met stenen punten erin. */
export function club(b: ShapeBuilder, look: TubeLook = {}): void {
  b.tube(
    [
      { at: [0, -0.11, 0], w: 0.016, f: 0.016 },
      { at: [0, 0.12, 0.004], w: 0.017, f: 0.017, upTo: 1 },
      { at: [0, 0.36, 0.014], w: 0.033, f: 0.036 },
      { at: [0, 0.52, 0.012], w: 0.042, f: 0.046 },
      { at: [0, 0.6, 0.006], w: 0.022, f: 0.024 },
    ],
    {
      seg: 7,
      along: UP,
      kind: KIND.wood,
      colour: '#6b4a2c',
      bone: RIGHT,
      capStart: 'hard',
      capEnd: 'soft',
      ...look,
    },
  );
  if (b.lod > 0) return;
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4,
      y = 0.36 + (k % 4) * 0.05,
      out: V3 = [Math.cos(a), 0.1, Math.sin(a)];
    b.rod(
      [out[0] * 0.03, y, out[2] * 0.03 + 0.012],
      [out[0] * 0.075, y + 0.01, out[2] * 0.075 + 0.012],
      0.011,
      {
        r2: 0.002,
        seg: 4,
        colour: '#b9b3a4',
        kind: KIND.stone,
        bone: RIGHT,
        ...look,
      },
    );
  }
}

/** Een strijdknots met stalen kop. */
export function mace(b: ShapeBuilder, look: TubeLook = {}): void {
  pole(b, -0.1, 0.5, 0.013, { colour: '#4c3826', ...look });
  b.ball([0, 0.54, 0], [0.05, 0.058, 0.05], { ...METALS.dark, bone: RIGHT, seg: 7, rows: 4, ...look });
  if (b.lod === 0)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      b.box([Math.cos(a) * 0.05, 0.54, Math.sin(a) * 0.05], [0.012, 0.085, 0.05], {
        ...METALS.iron,
        bone: RIGHT,
        face: [Math.cos(a), 0, Math.sin(a)],
        ...look,
      });
    }
}

/** Een slinger: twee koorden met een leren lapje. De steen zit aan een eigen bot (hij vliegt weg). */
export function sling(b: ShapeBuilder): void {
  for (const x of [-0.006, 0.006])
    b.rod([x, 0, 0], [x * 5, 0.52, 0], 0.006, { colour: '#8c7550', kind: KIND.leather, bone: RIGHT, seg: 4 });
  b.ball([0, 0.55, 0], [0.045, 0.05, 0.022], {
    colour: '#5d432b',
    kind: KIND.leather,
    bone: RIGHT,
    seg: 6,
    rows: 3,
  });
  b.ball([0, 0, 0], [0.034, 0.034, 0.034], { ...METALS.stone, bone: HUMAN.loose, seg: 6, rows: 3 });
}

/**
 * Een boog in de linkerhand. Het midden van de pees zit aan een eigen bot: trek je dat naar achteren, dan spant de
 * boog. De pijl ligt in de rechterhand (langs y).
 */
export function bow(b: ShapeBuilder, look: { long?: number; wood?: string } = {}): void {
  const { long = 1.62, wood = '#7a4f2a' } = look,
    half = long / 2,
    rings: Ring[] = [];
  const n = b.lod === 0 ? 10 : b.lod === 1 ? 6 : 4;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1,
      a = Math.abs(t);
    rings.push({
      at: [0, t * half, 0.02 - Math.pow(a, 1.9) * STRING_REST],
      w: lerp(0.0155, 0.007, a),
      f: lerp(0.0175, 0.008, a),
    });
  }
  b.tube(rings, {
    seg: 5,
    kind: KIND.wood,
    colour: wood,
    bone: LEFT,
    front: [1, 0, 0],
    capStart: 'soft',
    capEnd: 'soft',
  });
  b.tube(
    [
      { at: [0, -0.055, 0.02], w: 0.021, f: 0.022 },
      { at: [0, 0.055, 0.02], w: 0.021, f: 0.022 },
    ],
    { seg: 6, along: UP, kind: KIND.leather, colour: '#4a3322', bone: LEFT, upTo: 0 },
  );
  // De pees: van elke punt naar het midden (dat aan het losse bot vastzit)
  for (const side of [1, -1])
    b.tube(
      [
        { at: [0, side * half * 0.985, 0.02 - STRING_REST], w: 0.0035, f: 0.0035, bone: LEFT },
        { at: [0, 0, 0], w: 0.0035, f: 0.0035, bone: HUMAN.loose },
      ],
      { seg: 3, along: UP, colour: '#e6dcc4', kind: KIND.leather, upTo: 1 },
    );
}
/** Een pijl in de hand: de nok in het nulpunt, de punt langs y. */
export function arrow(b: ShapeBuilder, look: TubeLook = {}): void {
  if (b.lod > 1) return;
  pole(b, 0, 0.74, 0.006, { colour: '#c0a070', seg: 4, ...look });
  point(b, 0.73, 0.07, 0.014, 'iron', look);
  for (const x of [0, 1])
    b.box([0, 0.075, 0], x ? [0.05, 0.11, 0.003] : [0.003, 0.11, 0.05], {
      colour: '#ece6d8',
      kind: KIND.cloth,
      bone: RIGHT,
      upTo: 0,
      ...look,
    });
}
/** Een koker met pijlen op de rug, schuin over de rechterschouder. */
export function quiver(b: ShapeBuilder, look: TubeLook = {}): void {
  const bone = HUMAN.chest,
    low: V3 = [0.07, 1.06, -0.17],
    high: V3 = [-0.1, 1.42, -0.17];
  b.tube(
    [
      { at: low, w: 0.038, f: 0.032 },
      { at: high, w: 0.05, f: 0.042 },
    ],
    { seg: 8, kind: KIND.leather, colour: '#6a4426', bone, capStart: 'soft', ...look },
  );
  if (b.lod < 2)
    for (let k = 0; k < (b.lod === 0 ? 5 : 2); k++) {
      const dx = ((k * 7) % 5) * 0.012 - 0.024,
        dz = ((k * 3) % 4) * 0.013 - 0.02,
        from: V3 = [high[0] + dx, high[1] - 0.02, high[2] + dz],
        to: V3 = [high[0] + dx - 0.055, high[1] + 0.13 + (k % 2) * 0.02, high[2] + dz];
      b.rod(from, to, 0.006, { colour: '#b89a6a', seg: 4, bone, ...look });
      b.rod([to[0] + 0.03, to[1] - 0.07, to[2]], to, 0.018, {
        colour: '#e9e2d2',
        kind: KIND.cloth,
        seg: 3,
        bone,
        ...look,
      });
    }
}

// ---- Schilden (in de linkerhand; de voorkant is z) ----

export interface ShieldLook {
  /** Halve breedte en halve hoogte (meters). */
  w: number;
  h: number;
  /** Van boven recht en van onderen spits (ridder), of ovaal. */
  shape?: 'oval' | 'heater';
  /** Hoe bol. */
  dome?: number;
  rim?: string;
  boss?: MetalName;
  /** Versiering: een kruis, vakken, stralen of een ring in een tweede kleur. */
  sign?: 'cross' | 'halves' | 'rays' | 'ring' | 'none';
  signColour?: string;
  part?: number;
  bone?: number;
  kind?: number;
  /** Een vaste kleur in plaats van de teamkleur (vijanden). */
  colour?: string;
}
/** Een schild in de teamkleur, van achteren hout. */
export function shield(b: ShapeBuilder, look: ShieldLook): void {
  const { w, h, shape = 'oval', dome = 0.05, rim = '#8a7a5a', boss, sign = 'none' } = look,
    { signColour = '#e9dfc6' } = look,
    base: TubeLook = { bone: look.bone ?? LEFT, part: look.part },
    front: TubeLook = {
      ...base,
      kind: look.kind ?? KIND.leather,
      ...(look.colour ? { colour: look.colour } : { tint: TINT.team }),
    },
    seg = b.lod === 0 ? 20 : b.lod === 1 ? 10 : 7,
    rows = b.lod === 0 ? 5 : b.lod === 1 ? 2 : 1,
    out = 0.055;
  /** De rand van het schild bij deze hoek (graden, 90 = boven). */
  const edge = (angle: number): [number, number] => {
    const a = (angle * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a);
    if (shape === 'oval') return [c * w, s * h];
    // Een ridderschild: boven bijna recht, onder in een punt
    if (s >= 0)
      return [Math.sign(c) * Math.pow(Math.abs(c), 0.35) * w, Math.pow(Math.abs(s), 0.35) * h * 0.72];
    return [Math.sign(c) * Math.pow(Math.abs(c), 0.8) * w, s * h * 1.05];
  };
  const at = (angle: number, t: number, back: number): V3 => {
    const [x, y] = edge(angle);
    // (bol: het midden steekt naar voren)
    return [x * t, y * t, out + dome * (1 - t * t) - back];
  };
  const angles = Array.from({ length: seg }, (_, k) => (360 * k) / seg);
  const picture = (angle: number, t: number): string | null => {
    const [x, y] = edge(angle),
      px = (x * t) / w,
      py = (y * t) / h;
    if (t > 0.92) return rim;
    if (sign === 'cross') return Math.abs(px) < 0.17 || Math.abs(py) < 0.13 ? signColour : null;
    if (sign === 'halves') return px * py > 0 ? signColour : null;
    if (sign === 'ring') return t > 0.42 && t < 0.66 ? signColour : null;
    if (sign === 'rays') return Math.floor(angle / 45) % 2 ? signColour : null;
    return null;
  };
  // De voorkant: vakjes van de rand naar het midden, elk met zijn eigen kleur
  for (let r = 0; r < rows; r++) {
    const t0 = 1 - r / rows,
      t1 = 1 - (r + 1) / rows;
    for (let k = 0; k < seg; k++) {
      const a = angles[k],
        a2 = angles[(k + 1) % seg],
        colour = b.lod < 2 ? picture(a + 180 / seg, (t0 + t1) / 2) : null,
        // (in het midden komen alle vakjes in één punt samen)
        corners = t1 > 0.001 ? [at(a, t0, 0), at(a2, t0, 0), at(a2, t1, 0), at(a, t1, 0)] : null;
      b.triangles(
        corners ?? [at(a, t0, 0), at(a2, t0, 0), at(0, 0, 0)],
        corners ? [0, 1, 2, 0, 2, 3] : [0, 1, 2],
        colour ? { ...front, tint: TINT.none, colour } : front,
      );
    }
  }
  // De achterkant en de dikte van de rand
  const back: V3[] = [[0, 0, out + dome - 0.02], ...angles.map(a => at(a, 1, 0.02))],
    index: number[] = [];
  for (let k = 0; k < seg; k++) index.push(0, 1 + ((k + 1) % seg), 1 + k);
  b.triangles(back, index, { ...base, colour: '#7b5c3a', kind: KIND.wood });
  if (b.lod < 2)
    b.grid(
      [
        angles.map(a => at(a, 1.0, 0.021)),
        angles.map(a => at(a, 1.025, 0.008)),
        angles.map(a => at(a, 1.0, -0.004)),
      ],
      { ...base, colour: rim, kind: boss ? KIND.metal : KIND.leather, twoSided: true },
    );
  if (boss)
    b.ball([0, 0, out + dome - 0.006], [w * 0.24, w * 0.24, 0.045], {
      ...METALS[boss],
      ...base,
      seg: 8,
      rows: 4,
      upTo: 1,
    });
}

// ---- Vuurwapens ----

/** Een lang geweer met een houten kolf (musket of achterlader). */
export function longGun(
  b: ShapeBuilder,
  look: { modern?: boolean; bayonet?: boolean; long?: number } = {},
): void {
  const { modern = false, bayonet = false, long = 1.08 } = look,
    wood = modern ? '#5d3d24' : '#7a5230',
    paint: TubeLook = { bone: RIGHT };
  // De kolf: van de schouder naar de greep, en het hout onder de loop
  b.tube(
    [
      { at: [0, -0.36, -0.045], w: 0.019, f: 0.05, b: 0.055 },
      { at: [0, -0.2, -0.03], w: 0.019, f: 0.036, b: 0.04, upTo: 0 },
      { at: [0, -0.05, -0.008], w: 0.016, f: 0.02 },
      { at: [0, 0.08, 0.006], w: 0.019, f: 0.026, upTo: 1 },
      { at: [0, long * (modern ? 0.66 : 0.82), 0.012], w: 0.014, f: 0.014 },
    ],
    {
      ...paint,
      seg: 6,
      along: UP,
      square: 2.6,
      colour: wood,
      kind: KIND.wood,
      capStart: 'hard',
      capEnd: 'hard',
    },
  );
  pole(b, 0.02, long, 0.0115, { ...METALS[modern ? 'dark' : 'steel'], z: 0.03, r2: 0.0095 });
  if (b.lod < 2) {
    b.box([0, 0.045, 0.034], [0.034, 0.13, 0.032], { ...METALS[modern ? 'dark' : 'iron'], ...paint });
    b.box([0, 0.0, -0.045], [0.008, 0.07, 0.02], { ...METALS.iron, ...paint, upTo: 0 });
    // Haan of grendel
    b.box([-0.026, 0.025, 0.045], [0.022, 0.02, 0.05], { ...METALS.steel, ...paint, upTo: 0 });
    for (const y of [0.42, 0.68])
      if (y < long * 0.8)
        b.box([0, y, 0.02], [0.034, 0.02, 0.044], {
          ...METALS[modern ? 'dark' : 'bronze'],
          ...paint,
          upTo: 0,
        });
  }
  if (bayonet) point(b, long + 0.02, 0.3, 0.011, 'steel');
}

/** Een modern aanvalsgeweer: zwart, met magazijn en vizier. */
export function assaultRifle(b: ShapeBuilder, look: { colour?: string } = {}): void {
  const { colour = '#2b2d2f' } = look,
    body: TubeLook = { bone: RIGHT, colour, kind: KIND.paint };
  b.box([0, 0.08, 0.035], [0.042, 0.27, 0.062], body);
  b.box([0, -0.18, 0.02], [0.034, 0.24, 0.075], body);
  b.box([0, 0.32, 0.035], [0.044, 0.24, 0.05], { ...body, colour: '#3a3c36', upTo: 1 });
  pole(b, 0.2, 0.62, 0.0095, { ...METALS.dark, z: 0.035 });
  if (b.lod > 1) return;
  b.box([0, 0.12, -0.055], [0.026, 0.055, 0.15], { ...body, up: [0, 1, 0.18], face: [0, -0.18, 1] });
  b.box([0, 0.0, -0.045], [0.026, 0.045, 0.09], { ...body, up: [0, 1, -0.3], face: [0, 0.3, 1], upTo: 0 });
  b.box([0, 0.09, 0.082], [0.026, 0.09, 0.034], { ...body, colour: '#1d1f21', upTo: 0 });
  b.box([0, 0.47, 0.062], [0.01, 0.014, 0.035], { ...body, upTo: 0 });
}

/** Een straalgeweer met gloeiende delen. */
export function rayGun(b: ShapeBuilder, look: { body: string; glow: string; rough?: boolean }): void {
  const { body, glow, rough = false } = look,
    shell: TubeLook = { bone: RIGHT, colour: body, kind: rough ? KIND.metal : KIND.paint };
  b.box([0, 0.1, 0.03], [0.07, 0.36, 0.105], { ...shell, bevel: 0.25 });
  b.box([0, -0.17, 0.015], [0.05, 0.2, 0.085], { ...shell, upTo: 1 });
  b.tube(
    [
      { at: [0, 0.26, 0.035], w: 0.036, f: 0.036 },
      { at: [0, 0.46, 0.035], w: 0.026, f: 0.026 },
      { at: [0, 0.54, 0.035], w: 0.036, f: 0.036 },
      { at: [0, 0.58, 0.035], w: 0.028, f: 0.028 },
    ],
    { ...shell, seg: 8, along: UP, colour: rough ? '#5b5148' : '#4c5a66', capEnd: 'hard' },
  );
  if (b.lod > 1) return;
  for (const side of [1, -1])
    b.box([side * 0.037, 0.11, 0.04], [0.008, 0.22, 0.03], { bone: RIGHT, colour: glow, kind: KIND.glow });
  b.box([0, 0.0, -0.06], [0.026, 0.045, 0.09], { ...shell, up: [0, 1, -0.3], face: [0, 0.3, 1], upTo: 0 });
  b.ball([0, 0.585, 0.035], [0.02, 0.012, 0.02], {
    bone: RIGHT,
    colour: glow,
    kind: KIND.glow,
    seg: 6,
    rows: 3,
  });
}

/** Een pistool. */
export function pistol(b: ShapeBuilder, look: TubeLook = {}): void {
  const paint: TubeLook = { bone: RIGHT, ...look };
  b.tube(
    [
      { at: [0, -0.02, -0.07], w: 0.016, f: 0.02 },
      { at: [0, 0.02, 0.0], w: 0.017, f: 0.022 },
      { at: [0, 0.2, 0.016], w: 0.013, f: 0.013 },
    ],
    { seg: 6, front: [1, 0, 0], colour: '#6b4528', kind: KIND.wood, capStart: 'soft', ...paint },
  );
  pole(b, 0.02, 0.29, 0.011, { ...METALS.steel, z: 0.03, ...paint });
}
