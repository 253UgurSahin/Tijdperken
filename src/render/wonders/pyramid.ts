// De piramide: lagen van losse steenblokken met bovenin de gladde witte bekleding, een sfinx, een tempeltje en palmen.
import * as T3 from 'three';
import { TAU } from '../../config';
import { hash2 } from '../../util/random';
import { turned } from '../goods';
import { tuft } from '../greens';
import { beam } from '../ironworks';
import { joined, type Joined } from '../joined';
import { C, GB, bx, cy, detail, gCyl, gIco, mat, mk, painted, sp } from '../kit';
import { Wall, quad, type OnWall } from './walls';

const LIMESTONE = painted('#c9b184', C.stone),
  CASING = painted('#ddd2b8', C.ashlar),
  GOLD = painted('#cf9f3c', C.bronze),
  FROND = painted('#6a7a3a', C.leaf);

/** Een piramide van blokken: het midden (x, z), de halve breedte onderaan en de hoogte. */
interface Heap {
  x: number;
  z: number;
  half: number;
  high: number;
  courses: number;
}
const GREAT: Heap = { x: -0.24, z: -0.24, half: 1.08, high: 1.62, courses: 25 };
const GROUND = 0.05;

/** De lagen steen: elke laag springt een stukje terug, en elk blok heeft zijn eigen kleur en slijtage. */
function courses(j: Joined, { half, high, courses: rows }: Heap, seed: number, upTo = 1): void {
  const tall = high / rows,
    ledge = half / rows;
  for (let row = 0; row < rows * upTo; row++) {
    const size = half - row * ledge,
      blocks = detail ? Math.max(1, Math.round((size * 2) / 0.12)) : 1,
      wide = (size * 2) / blocks;
    for (let side = 0; side < 4; side++) {
      const wall = new Wall(j, 0, row * tall, 0, (side * Math.PI) / 2);
      for (let k = 0; k < blocks; k++) {
        const nr = seed + row * 31 + side * 7,
          pick = hash2(k, nr, 41),
          corner = k === 0 || k === blocks - 1,
          // Hier en daar is een blok eruit gevallen, vooral op de hoeken
          gone = detail && row > 0 && pick < (corner ? 0.2 : 0.045),
          out = size + (gone ? -ledge * 0.85 : (hash2(k, nr, 42) - 0.5) * 0.012),
          shade = (gone ? 0.72 : 0.86) + hash2(k, nr, 43) * 0.2,
          u = -size + k * wide;
        wall.flat(u, 0, u + wide, tall, out, shade);
        if (gone) continue;
        wall.face(
          [u, tall, out],
          [u + wide, tall, out],
          [u + wide, tall, size - ledge * 1.4],
          [u, tall, size - ledge * 1.4],
          shade * 1.06,
        );
      }
    }
  }
}

/** De gladde bekleding, die alleen bovenin nog zit: met een rafelige onderrand. */
function casing(j: Joined, { half, high }: Heap): void {
  const COLUMNS = detail ? 12 : 3,
    FROM = 0.66,
    TO = 0.9;
  for (let side = 0; side < 4; side++) {
    const wall = new Wall(j, 0, 0, 0, (side * Math.PI) / 2);
    // Een plek op het schuine vlak: `a` is opzij (-1 tot 1), `t` hoe hoog (0 tot 1)
    const at = (a: number, t: number, out = 0.03): OnWall => {
      const wide = half * (1 - t) + out;
      return [a * wide, t * high, wide];
    };
    for (let k = 0; k < COLUMNS; k++) {
      const a0 = (k / COLUMNS) * 2 - 1,
        a1 = ((k + 1) / COLUMNS) * 2 - 1,
        low = FROM - (detail ? hash2(k, side, 51) * 0.16 : 0.08);
      wall.face(at(a0, low), at(a1, low), at(a1, TO), at(a0, TO), 0.94 + hash2(k, side, 52) * 0.1);
      wall.face(at(a0, low, 0), at(a1, low, 0), at(a1, low), at(a0, low), 0.55);
    }
  }
}

function pyramidAt(g: T3.Object3D, heap: Heap, seed: number, clad: boolean): void {
  const level = detail ? 1 : 0;
  const blocks = joined(`piramide-blokken${seed}-${level}`, j =>
    courses(j, detail ? heap : { ...heap, courses: Math.round(heap.courses / 2.5) }, seed, clad ? 0.7 : 1),
  );
  mk(blocks, mat(LIMESTONE), g, heap.x, GROUND, heap.z, 1, 1, 1);
  if (!clad) return;
  const skin = joined(`piramide-bekleding${seed}-${level}`, j => casing(j, heap));
  mk(skin, mat(CASING), g, heap.x, GROUND, heap.z, 1, 1, 1);
  // De gouden top
  const w = (heap.half * 0.1 + 0.034) * 2;
  const tip = mk(
    gCyl(0, Math.SQRT1_2, 4),
    mat(GOLD),
    g,
    heap.x,
    GROUND + heap.high * 0.9,
    heap.z,
    w,
    heap.high * 0.115,
    w,
  );
  tip.rotation.y = Math.PI / 4;
}

/** De sfinx: het lichaam van een leeuw met het hoofd van een farao, op een voetstuk. Hij kijkt naar +z. */
function sphinx(g: T3.Object3D, x: number, z: number): void {
  bx(g, 0.34, 0.06, 0.86, CASING, x, GROUND - 0.01, z);
  const y = GROUND + 0.05;
  const body = joined('sfinx' + (detail ? 1 : 0), j => {
    const round = gIco(detail ? 2 : 1);
    j.add(round, 0, 0.12, -0.1, 0.092, 0.1, 0.26);
    j.add(round, 0, 0.16, 0.1, 0.08, 0.115, 0.1);
    for (const e of [-1, 1]) {
      j.add(round, e * 0.075, 0.09, -0.25, 0.052, 0.09, 0.105);
      j.add(GB, e * 0.095, 0, -0.18, 0.045, 0.04, 0.17);
      j.add(round, e * 0.062, 0.04, 0.2, 0.034, 0.04, 0.19);
      j.add(GB, e * 0.062, 0, 0.24, 0.05, 0.038, 0.26);
    }
    // Het hoofd: gezicht, kin en baard
    j.add(round, 0, 0.32, 0.155, 0.048, 0.062, 0.05);
    j.add(GB, 0, 0.22, 0.185, 0.024, 0.06, 0.022);
    j.add(GB, 0.1, 0.02, -0.33, 0.022, 0.022, 0.12, 0.9);
  });
  mk(body, mat(LIMESTONE), g, x, y, z, 1, 1, 1);
  // De hoofddoek met gouden en blauwe strepen
  for (const [k, c] of [GOLD, '#3f5876', GOLD, '#3f5876', GOLD].entries())
    bx(g, 0.18 - k * 0.018, 0.034, 0.075, c, x, y + 0.2 + k * 0.034, z + 0.125);
  mk(gIco(1), mat(GOLD), g, x, y + 0.365, z + 0.13, 0.058, 0.036, 0.058);
}

/** Een tempeltje: twee rijen papyruszuilen met een plat dak van zware balken. */
function temple(g: T3.Object3D, x: number, z: number): void {
  bx(g, 0.92, 0.05, 0.44, CASING, x, GROUND - 0.01, z);
  bx(g, 0.86, 0.36, 0.05, LIMESTONE, x, GROUND + 0.03, z - 0.17);
  const column = turned(
    'papyruszuil',
    [
      [0.038, 0],
      [0.038, 0.02],
      [0.027, 0.03],
      [0.03, 0.12],
      [0.024, 0.25],
      [0.028, 0.265],
      [0.044, 0.32],
      [0.04, 0.33],
    ],
    detail ? 10 : 6,
  );
  for (const u of [-0.38, -0.19, 0, 0.19, 0.38])
    mk(column, mat(CASING), g, x + u, GROUND + 0.04, z + 0.15, 1, 1, 1);
  bx(g, 0.9, 0.055, 0.42, LIMESTONE, x, GROUND + 0.365, z);
  bx(g, 0.94, 0.02, 0.46, CASING, x, GROUND + 0.42, z);
  bx(g, 0.88, 0.012, 0.012, '#8a4a34', x, GROUND + 0.385, z + 0.212);
  bx(g, 0.12, 0.22, 0.02, C.dark, x, GROUND + 0.03, z - 0.14);
}

/** Een obelisk van roze graniet met een vergulde punt. */
function obelisk(g: T3.Object3D, x: number, z: number, high: number): void {
  bx(g, 0.14, 0.05, 0.14, CASING, x, GROUND - 0.01, z);
  const shaft = mk(
    gCyl(0.72, 1, 4),
    mat(painted('#a98370', C.ashlar)),
    g,
    x,
    GROUND + 0.03,
    z,
    0.068,
    high,
    0.068,
  );
  shaft.rotation.y = Math.PI / 4;
  const tip = mk(gCyl(0, 1, 4), mat(GOLD), g, x, GROUND + 0.03 + high, z, 0.05, 0.06, 0.05);
  tip.rotation.y = Math.PI / 4;
}

/** Een dadelpalm: een licht gebogen stam met ringen en een kroon van lange, hangende bladeren. */
function datePalm(g: T3.Object3D, x: number, z: number, high: number, turn: number): void {
  const lean = 0.09,
    N = detail ? 6 : 2;
  const trunk = joined(`palmstam${high}-${N}`, j => {
    for (let k = 0; k < N; k++) {
      const t0 = k / N,
        t1 = (k + 1) / N;
      beam(
        j,
        [lean * t0 * t0, high * t0, 0],
        [lean * t1 * t1, high * t1, 0],
        0.03 - t0 * 0.008,
        gCyl(1.12, 0.86, 7),
      );
    }
  });
  mk(trunk, mat(C.log), g, x, 0.02, z, 1, 1, 1, turn);
  const leaves = joined(`palmblad${detail ? 1 : 0}`, j => {
    const FRONDS = detail ? 13 : 6,
      BITS = detail ? 4 : 2;
    for (let k = 0; k < FRONDS; k++) {
      const a = (k / FRONDS) * TAU * 1.618 * 3,
        reach = 0.2 + hash2(k, 1, 61) * 0.07,
        lift = 0.13 - (k / FRONDS) * 0.2; // (de onderste bladeren hangen het laagst)
      const mid = (t: number): [number, number] => [reach * t, lift * Math.sin(t * 2.2) - 0.1 * t * t];
      const spot = (t: number, side: number): OnWall => {
        const [out, up] = mid(t),
          w = side * 0.034 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) ** 0.6;
        return [
          Math.cos(a) * out - Math.sin(a) * w,
          up - Math.abs(w) * 0.6,
          Math.sin(a) * out + Math.cos(a) * w,
        ];
      };
      for (let b = 0; b < BITS; b++) {
        const t0 = b / BITS,
          t1 = Math.min(0.98, (b + 1) / BITS);
        for (const side of [-1, 1]) {
          const corners: [OnWall, OnWall, OnWall, OnWall] = [
              spot(t0, 0),
              spot(t1, 0),
              spot(t1, side),
              spot(t0, side),
            ],
            shade = 0.8 + t1 * 0.3;
          quad(j, corners[0], corners[1], corners[2], corners[3], shade);
          quad(j, corners[3], corners[2], corners[1], corners[0], shade * 0.85);
        }
      }
    }
  });
  mk(leaves, mat(FROND), g, x + Math.cos(turn) * lean, 0.02 + high, z - Math.sin(turn) * lean, 1, 1, 1, turn);
  if (detail)
    sp(g, 0.035, '#8a5a30', x + Math.cos(turn) * lean, high - 0.02, z - Math.sin(turn) * lean, 0, 1.2);
}

/** De vlakte van zand: een vierkant met ronde hoeken en een grillige rand die wegloopt in het gras. */
function sandPlain(g: T3.Object3D): void {
  const N = detail ? 44 : 18;
  const shape = joined('piramide-zand' + N, j => {
    const spot = (k: number, out: number, y: number): OnWall => {
      const a = (k / N) * TAU,
        [c, s] = [Math.cos(a), Math.sin(a)],
        square = (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (-1 / 6),
        r = 1.48 * square * out * (1 - hash2(k % N, 3, 62) * 0.05);
      return [c * r, y, s * r];
    };
    for (let k = 0; k < N; k++) {
      quad(j, spot(k + 1, 1, 0.002), spot(k, 1, 0.002), spot(k, 0.92, 0.026), spot(k + 1, 0.92, 0.026));
      j.triangle([...spot(k + 1, 0.92, 0.026), ...spot(k, 0.92, 0.026), 0, 0.028, 0], [0, 1, 0]);
    }
  });
  mk(shape, mat(C.sand), g, 0, 0, 0, 1, 1, 1);
}

export function pyramid(g: T3.Group): void {
  // Een vlakte van zand met lage duinen langs de rand, en een geplaveide weg om de piramide heen
  sandPlain(g);
  for (const [x, z, r, long] of [
    [-1.1, 1.18, 0.28, 1],
    [0.98, 1.22, 0.2, 1.7],
    [1.32, 0.86, 0.12, 1],
    [-1.36, 0.5, 0.1, 1],
  ])
    mk(gIco(2), mat(C.sand), g, x, 0, z, r * long, 0.05, r);
  bx(g, 2.42, GROUND, 2.42, painted('#bda980', C.paving), GREAT.x, 0, GREAT.z);
  pyramidAt(g, GREAT, 1, true);
  pyramidAt(g, { x: 1.2, z: -1.14, half: 0.25, high: 0.36, courses: 9 }, 2, false);
  pyramidAt(g, { x: 1.2, z: -0.56, half: 0.25, high: 0.36, courses: 9 }, 3, false);

  // De ingang, halverwege de derde laag, met schuine dekstenen erboven
  const FRONT = GREAT.z + GREAT.half;
  bx(g, 0.3, 0.3, 0.16, LIMESTONE, GREAT.x, GROUND, FRONT - 0.06);
  bx(g, 0.1, 0.17, 0.02, C.dark, GREAT.x, GROUND + 0.06, FRONT + 0.025);
  for (const e of [-1, 1]) {
    const slab = bx(g, 0.2, 0.05, 0.18, CASING, GREAT.x + e * 0.075, GROUND + 0.29, FRONT - 0.05);
    slab.rotation.z = -e * 0.55;
  }
  temple(g, GREAT.x, 1.2);
  for (const x of [-0.6, 0.6]) obelisk(g, GREAT.x + x, 1.32, 0.62);
  sphinx(g, 1.2, 0.42);

  // Een vijver met palmen
  cy(g, 0.2, 0.012, C.water, -1.17, 0.022, 1.18, 14);
  datePalm(g, -1.34, 0.98, 0.66, 0.4);
  datePalm(g, -0.98, 1.36, 0.54, 4.4);
  datePalm(g, -1.36, 1.36, 0.46, 2.4);
  datePalm(g, 0.84, 1.34, 0.6, 5.6);
  datePalm(g, 1.36, 1.02, 0.5, 1.2);
  if (detail)
    for (const [x, z] of [
      [-1.0, 1.16],
      [-1.2, 1.38],
      [-1.38, 1.18],
    ])
      tuft(g, x, 0.02, z, 0.09);
}
