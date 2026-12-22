// Het Sterrenkristal: een zwevende bundel kristallen in drie gouden ringen, boven een gepolijst voetstuk vol gloeiende runen.
import * as T3 from 'three';
import { TAU } from '../../config';
import { beam, type Spot } from '../ironworks';
import { joined, type Joined } from '../joined';
import { C, detail, gCyl, gIco, mat, mk, painted } from '../kit';
import type { ModelFn } from '../modeltypes';
import { quad, type OnWall } from '../wonders/walls';
import { wobble } from '../wondermodels';
import { CRYSTAL, addCrystal } from './crystal';
import { STARBEAM, softBeam } from './lightbeam';
import { RUNES } from './runes';
import { GILDED, STAR, STARCORE } from './shared';

/** Zwarte steen, zo glad geslepen dat de lucht erin spiegelt. */
const POLISHED = mat('#24232f', { m: 0.45, r: 0.2 });
const BASALT = painted('#85817d', C.ashlar);
/** Hoogtes: de bovenkant van de twee treden en van het blok in het midden, en het hart van het kristal. */
const STEP = 0.1,
  DAIS = 0.2,
  BLOCK = 0.34,
  HEART = 1.7;
/** De drie ringen, van buiten naar binnen. */
const RINGS = [0.96, 0.835, 0.715] as const;
const near = () => (detail ? 1 : 0);

/** Een vaste vorm in één materiaal; `fill` bouwt hem één keer (dichtbij en veraf apart). */
function solid(g: T3.Object3D, name: string, material: T3.Material, fill: (j: Joined) => void): T3.Mesh {
  return mk(joined(`sterrenkristal-${name}-${near()}`, fill), material, g, 0, 0, 0, 1, 1, 1);
}

// ---- Het voetstuk ----

type Flat = readonly [number, number];
/**
 * Een lichtstreep van a naar b op een vlak. `place` zegt waar een punt van dat vlak in de ruimte ligt. De streep is w0
 * breed en kan naar het eind smaller worden (w1).
 */
function stroke(
  j: Joined,
  a: Flat,
  b: Flat,
  place: (p: number, q: number) => OnWall,
  w0: number,
  w1 = w0,
): void {
  const [dp, dq] = [b[0] - a[0], b[1] - a[1]],
    long = Math.hypot(dp, dq) || 1,
    [sp, sq] = [(-dq / long) * 0.5, (dp / long) * 0.5];
  quad(
    j,
    place(a[0] + sp * w0, a[1] + sq * w0),
    place(b[0] + sp * w1, b[1] + sq * w1),
    place(b[0] - sp * w1, b[1] - sq * w1),
    place(a[0] - sp * w0, a[1] - sq * w0),
  );
}
/** Een lichtstreep op een liggend vlak, van a naar b ([x, z]), op hoogte y. */
function glowLine(j: Joined, a: Flat, b: Flat, y: number, w0: number, w1 = w0): void {
  stroke(j, a, b, (x, z) => [x, y, z], w0, w1);
}

/** Een kring van runen op hoogte y, met de voet naar het midden. */
function runeRing(j: Joined, count: number, r: number, size: number, y: number): void {
  for (let k = 0; k < count; k++) {
    const a = ((k + 0.5) / count) * TAU,
      put = (u: number, v: number): [number, number] => {
        const across = (u - 1) * size * 0.32,
          out = r + (v - 1.5) * size * 0.33;
        return [Math.cos(a) * out + Math.sin(a) * across, Math.sin(a) * out - Math.cos(a) * across];
      };
    for (const [u0, v0, u1, v1] of RUNES[k % RUNES.length])
      glowLine(j, put(u0, v0), put(u1, v1), y, size * 0.1);
  }
}

/** Een grillige barst van binnen naar buiten, met af en toe een zijtak. */
function crack(
  j: Joined,
  seed: number,
  turn: number,
  from: number,
  to: number,
  y: number,
  wide: number,
): void {
  const STEPS = detail ? 6 : 3;
  let a = turn,
    spot: [number, number] = [Math.cos(a) * from, Math.sin(a) * from];
  for (let k = 1; k <= STEPS; k++) {
    a += (wobble(seed * 7.3 + k) - 0.5) * 0.34;
    const r = from + ((to - from) * k) / STEPS,
      next: [number, number] = [Math.cos(a) * r, Math.sin(a) * r],
      thin = (t: number) => wide * (1 - 0.85 * t);
    glowLine(j, spot, next, y, thin((k - 1) / STEPS), thin(k / STEPS));
    if (detail && k % 2 === 0 && k < STEPS) {
      const side = a + (wobble(seed + k * 3.7) > 0.5 ? 0.5 : -0.5) * 0.6,
        out = r + (to - from) * 0.2;
      glowLine(j, next, [Math.cos(side) * out, Math.sin(side) * out], y, thin(k / STEPS) * 0.7, 0.002);
    }
    spot = next;
  }
}

/** De plaat waar alles op staat: een krans van losse stenen, elk net iets anders. */
function flagstones(j: Joined): void {
  const COUNT = 16,
    IN = 0.7,
    OUT = 0.985;
  for (let k = 0; k < COUNT; k++) {
    const gap = 0.012,
      from = (k / COUNT) * TAU,
      to = ((k + 1) / COUNT) * TAU,
      top = 0.05 + 0.012 * wobble(k + 210),
      far = OUT - 0.03 * wobble(k + 220),
      shade = 0.82 + 0.34 * wobble(k + 230),
      at = (turn: number, r: number, y: number): OnWall => [Math.cos(turn) * r, y, -Math.sin(turn) * r],
      [i0, i1, o0, o1] = [from + gap / IN, to - gap / IN, from + gap / OUT, to - gap / OUT];
    quad(j, at(i0, IN, top), at(o0, far, top), at(o1, far, top), at(i1, IN, top), shade);
    quad(j, at(o0, far, 0), at(o1, far, 0), at(o1, far, top), at(o0, far, top), shade * 0.9);
    if (!detail) continue;
    quad(j, at(i0, IN, 0), at(o0, far, 0), at(o0, far, top), at(i0, IN, top), shade * 0.7);
    quad(j, at(o1, far, 0), at(i1, IN, 0), at(i1, IN, top), at(o1, far, top), shade * 0.7);
  }
}

/** De treden zijn zevenhoekig. Dit zijn de vier zuilen eromheen: opzij van het kristal, zodat ze er niet achter staan. */
const SIDES = 7,
  PILLARS = [0, 1, 2, 3].map(k => [
    Math.round(Math.cos((k / 4) * TAU)) * 0.87,
    Math.round(Math.sin((k / 4) * TAU)) * 0.87,
  ]);
/** De treden: [hoogte van de onderkant, straal onderaan, straal bovenaan, hoe hoog]. */
const TIERS = [
  [0.03, 0.74, 0.71, STEP - 0.03],
  [STEP, 0.655, 0.625, DAIS - STEP],
  [DAIS, 0.37, 0.3, BLOCK - DAIS],
] as const;

function pedestal(g: T3.Object3D): void {
  mk(joined('sterrenkristal-plaat-' + near(), flagstones), mat(BASALT), g, 0, 0, 0, 1, 1, 1);
  // Geslepen treden met een blok met schuine kanten, en vier spitse zuilen
  solid(g, 'voet', POLISHED, j => {
    for (const [y, r0, r1, high] of TIERS) j.add(gCyl(r1 / r0, 1, SIDES), 0, y, 0, r0, high, r0, 0.22);
    for (const [x, z] of PILLARS) {
      j.add(gCyl(Math.SQRT1_2, Math.SQRT1_2, 4), x, 0, z, 0.2, 0.12, 0.2, TAU / 8);
      j.add(gCyl(Math.SQRT1_2 * 0.72, Math.SQRT1_2, 4), x, 0.12, z, 0.145, 0.42, 0.145, TAU / 8);
    }
  });
  solid(g, 'beslag', GILDED, j => {
    // Een gouden biesje langs de rand van elke tree
    for (const [y, , r1, high] of TIERS)
      for (let k = 0; k < SIDES; k++) {
        const at = (n: number): Spot => {
          const turn = (n / SIDES) * TAU + 0.22;
          return [Math.sin(turn) * r1, y + high - 0.004, Math.cos(turn) * r1];
        };
        beam(j, at(k), at(k + 1), 0.0095);
      }
    for (const [x, z] of PILLARS) {
      j.add(gCyl(0, Math.SQRT1_2, 4), x, 0.55, z, 0.115, 0.115, 0.115, TAU / 8);
      j.add(gCyl(Math.SQRT1_2, Math.SQRT1_2, 4), x, 0.535, z, 0.12, 0.018, 0.12, TAU / 8);
      if (detail) j.add(gCyl(Math.SQRT1_2, Math.SQRT1_2, 4), x, 0.112, z, 0.165, 0.016, 0.165, TAU / 8);
    }
  });
  // De barsten beginnen onder het kristal en lopen naar de rand van het blok: een witte kern in een paarse gloed
  const cracks = (j: Joined, wide: number, lift: number) => {
    for (let k = 0; k < 8; k++) {
      const turn = ((k + 0.5 * wobble(k + 2)) / 8) * TAU;
      crack(j, k + 1, turn, 0.02, 0.21 + 0.06 * wobble(k + 5), BLOCK + lift, wide);
    }
  };
  solid(g, 'barsten', STARCORE, j => cracks(j, 0.012, 0.006));
  // Een kring van runen tussen twee dunne lichtlijnen, en een rune op elke zuil
  solid(g, 'runen', STAR, j => {
    cracks(j, 0.034, 0.003);
    runeRing(j, 14, 0.505, 0.11, DAIS + 0.004);
    const ROUND = detail ? 42 : 21;
    for (const r of [0.425, 0.582])
      for (let k = 0; k < ROUND; k++) {
        const at = (i: number): [number, number] => [
          Math.cos((i / ROUND) * TAU) * r,
          Math.sin((i / ROUND) * TAU) * r,
        ];
        glowLine(j, at(k), at(k + 1), DAIS + 0.004, 0.009);
      }
    if (!detail) return;
    PILLARS.forEach(([px, pz], n) => {
      for (const [side, face] of [0, 1, 2, 3].map(k => [k, (k / 4) * TAU]))
        for (const [u0, v0, u1, v1] of RUNES[(n + side * 2) % RUNES.length]) {
          // (de zuil loopt schuin toe: een streepje hoger zit ook wat verder naar binnen)
          const at = (u: number, v: number): Spot => {
            const high = 0.21 + v * 0.075,
              out = 0.0745 - (high - 0.12) * 0.048,
              along = (u - 1) * 0.026;
            return [
              px + Math.cos(face) * out - Math.sin(face) * along,
              high,
              pz + Math.sin(face) * out + Math.cos(face) * along,
            ];
          };
          beam(j, at(u0, v0), at(u1, v1), 0.007);
        }
    });
  });
  // Uit de voet van het blok groeien groepjes kleine kristallen
  solid(g, 'uitlopers', CRYSTAL, j => {
    const groups = detail ? 7 : 4,
      each = detail ? 4 : 2;
    for (let k = 0; k < groups; k++) {
      const a = ((k + 0.55 * wobble(k + 60)) / groups) * TAU + 0.3;
      for (let i = 0; i < each; i++) {
        const turn = a + (i - (each - 1) / 2) * 0.13,
          lean = 0.12 + 0.4 * wobble(k * 5 + i + 70),
          long = (i === 1 ? 0.34 : 0.2) * (0.75 + 0.5 * wobble(k + i * 5)),
          r = 0.35 + 0.04 * wobble(k * 3 + i + 100);
        addCrystal(
          j,
          [Math.cos(turn) * r, DAIS - 0.06, Math.sin(turn) * r],
          [Math.cos(turn) * lean, 1, Math.sin(turn) * lean],
          long,
          0.022 + long * 0.07,
          k * 5 + i,
        );
      }
    }
  });
}

// ---- Het kristal ----

/** De bundel: één groot kristal rechtop, met kleinere die er aan alle kanten uit groeien. */
function cluster(j: Joined): void {
  addCrystal(j, [0, -0.68, 0], [0.02, 1, 0], 1.4, 0.225, 3, 6, 0.4);
  const arms = detail ? 11 : 7;
  for (let k = 0; k < arms; k++) {
    const up = k % 3 !== 2,
      a = k * 2.4 + 0.6 * wobble(k + 90),
      lean = up ? 0.35 + 0.65 * wobble(k + 91) : 0.5 + 0.7 * wobble(k + 91),
      way: Spot = [Math.cos(a) * lean, up ? 1 : -1, Math.sin(a) * lean],
      size = Math.hypot(...way),
      long = (up ? 0.62 : 0.5) * (0.8 + 0.4 * wobble(k + 92)),
      wide = 0.075 + 0.055 * wobble(k + 93);
    // (ze beginnen binnen in het grote kristal)
    const foot = way.map(v => (-v / size) * 0.12) as unknown as Spot;
    addCrystal(j, foot, way, long, wide, k + 10);
  }
}
/** Losse splinters die op afstand `far` om het kristal zweven. */
function splinters(j: Joined, count: number, far: number, seed: number): void {
  for (let k = 0; k < count; k++) {
    const a = ((k + 0.6 * wobble(seed + k)) / count) * TAU,
      y = (wobble(seed + k + 20) - 0.5) * 0.7,
      r = far * (0.86 + 0.24 * wobble(seed + k + 40)),
      long = 0.09 + 0.11 * Math.pow(wobble(seed + k + 60), 2),
      way: Spot = [wobble(seed + k + 70) - 0.5, 1, wobble(seed + k + 80) - 0.5];
    addCrystal(j, [Math.cos(a) * r, y - long / 2, Math.sin(a) * r], way, long, long * 0.2, seed + k, 4);
  }
}

/** Zet een deel op zijn plek dat om zijn eigen as draait (en soms zachtjes op en neer zweeft). */
function turning(
  parent: T3.Object3D,
  y: number,
  spin: number,
  axis: 'x' | 'y' | 'z',
  float = 0,
  floatSpeed = 1.3,
): T3.Group {
  const part = new T3.Group();
  part.position.y = y;
  Object.assign(part.userData, { spin, axis });
  if (float) Object.assign(part.userData, { float, floatSpeed });
  parent.add(part);
  return part;
}

// ---- De ringen ----

/** Een gouden band van r breed met opstaande randen, rechtop in het vlak van x en y. */
function band(j: Joined, r: number, half: number): void {
  const STEPS = detail ? 60 : 26,
    // De doorsnede: aan de buitenkant ligt het midden dieper, daar staan de gravures in
    rim: [number, number][] = detail
      ? [
          [r - 0.02, -half],
          [r + 0.012, -half],
          [r + 0.012, -half * 0.72],
          [r + 0.002, -half * 0.62],
          [r + 0.002, half * 0.62],
          [r + 0.012, half * 0.72],
          [r + 0.012, half],
          [r - 0.02, half],
        ]
      : [
          [r - 0.02, -half],
          [r + 0.008, -half],
          [r + 0.008, half],
          [r - 0.02, half],
        ];
  for (let k = 0; k < STEPS; k++) {
    const at = (i: number, [out, z]: [number, number]): OnWall => [
      Math.cos((i / STEPS) * TAU) * out,
      Math.sin((i / STEPS) * TAU) * out,
      z,
    ];
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % rim.length];
      quad(j, at(k, p), at(k + 1, p), at(k + 1, q), at(k, q));
    });
  }
}
/** De gravures in een ring: een maatverdeling zoals op een sterrenkijker, met om de twaalfde slag een rune ertussen. */
function engraving(j: Joined, r: number, half: number): void {
  const MARKS = detail ? 72 : 24;
  for (let k = 0; k < MARKS; k++) {
    const a = (k / MARKS) * TAU,
      tall = k % 6 === 0 ? 1.16 : 0.24,
      thin = (k % 6 === 0 ? 0.0065 : 0.0045) / r,
      // De twaalf runen staan midden tussen de lange strepen, met de voet naar de rand
      rune = detail && k % 6 === 3 ? RUNES[Math.floor(k / 6) % RUNES.length] : [],
      at = (turn: number, z: number, out: number): OnWall => [Math.cos(turn) * out, Math.sin(turn) * out, z];
    for (const [u0, v0, u1, v1] of rune) {
      const size = half * 0.3,
        spot = (u: number, v: number): Flat => [(v - 1.5) * size, (u - 1) * size * 1.15];
      stroke(j, spot(u0, v0), spot(u1, v1), (z, side) => at(a + side / r, z, r + 0.004), 0.006);
    }
    if (rune.length) continue;
    for (const e of k % 6 ? [-1, 1] : [1]) {
      const [z0, z1] = [e * half * 0.58, e * half * (0.58 - tall)];
      const [low, high] = e > 0 ? [z1, z0] : [z0, z1];
      quad(
        j,
        at(a - thin, low, r + 0.004),
        at(a + thin, low, r + 0.004),
        at(a + thin, high, r + 0.004),
        at(a - thin, high, r + 0.004),
      );
      // (dezelfde streepjes ook aan de binnenkant)
      if (detail)
        quad(
          j,
          at(a + thin, low, r - 0.022),
          at(a - thin, low, r - 0.022),
          at(a - thin, high, r - 0.022),
          at(a + thin, high, r - 0.022),
        );
    }
  }
}
/** Drie ringen in elkaar: elke ring draait om een as die vastzit in de ring eromheen, zoals bij een armillairsfeer. */
function armillary(g: T3.Object3D): void {
  const HALF = 0.042;
  let parent: T3.Object3D = g;
  for (const [k, spin, axis, rest] of [
    [0, 0.22, 'y', 0.35],
    [1, 0.42, 'x', 1.05],
    [2, -0.55, 'y', 0.9],
  ] as const) {
    const r = RINGS[k],
      ring = turning(parent, k ? 0 : HEART, spin, axis);
    // Zolang hij niet draait (op het pictogram, tijdens het bouwen) staat elke ring al een beetje anders
    ring.rotation[axis] = rest;
    solid(ring, 'ring' + k, GILDED, j => {
      band(j, r, HALF);
      // De tappen waar de volgende ring op draait: om en om links en rechts, en boven en onder
      if (k === 2) return;
      const next = RINGS[k + 1],
        sideways = k === 0;
      for (const e of [-1, 1]) {
        const p = (out: number): Spot => (sideways ? [e * out, 0, 0] : [0, e * out, 0]);
        beam(j, p(next - 0.01), p(r + 0.05), 0.022);
        const [x, y, z] = p(r + 0.045);
        j.add(gIco(near()), x, y, z, 0.034, 0.034, 0.034);
      }
    });
    solid(ring, 'gravure' + k, STAR, j => engraving(j, r, HALF)).castShadow = false;
    parent = ring;
  }
}

export const starcrystal: ModelFn = (g, _age, b) => {
  pedestal(g);
  if (b?.done) softBeam(g, STARBEAM, 0, BLOCK, 0, 0.45, 1.7);
  // Het kristal en de splinters: elk met een eigen draaiing, zodat ze langs elkaar schuiven
  const heart = turning(g, HEART, 0.28, 'y', 0.05);
  solid(heart, 'bundel', CRYSTAL, cluster);
  for (const [name, count, far, spin, bob] of [
    ['splinters', detail ? 11 : 6, 0.5, -0.34, 0.035],
    ['gruis', detail ? 9 : 4, 0.6, 0.5, 0.06],
  ] as const)
    solid(turning(g, HEART, spin, 'y', bob, 0.9), name, CRYSTAL, j =>
      splinters(j, count, far, count + far * 100),
    ).castShadow = false;
  armillary(g);
};
