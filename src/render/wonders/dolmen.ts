// Het hunebed: een rij reuzenkeien op een lage heuvel met heide, met een krans van stenen en een offervuur.
import * as T3 from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '../../config';
import { hash2 } from '../../util/random';
import { skull } from '../furniture';
import { logs, stoneRing } from '../goods';
import { bush, flowers, tuft, yardTree } from '../greens';
import { C, cy, detail, flagpole, flame, gCyl, mat, mk, painted } from '../kit';
import { placed } from './walls';

/** Graniet: grijs, met hier en daar een roze of bruine zweem. */
const GRANITE = ['#8f8b84', '#9b958a', '#83807b', '#948a80', '#8b8a86'].map(c => painted(c, C.concrete));

const shapes = new Map<string, T3.BufferGeometry>();
/** Een zwerfkei: een blok dat door het ijs is rondgeschuurd, met een paar platte kanten. `fine`: hoe fijn. */
function erratic(seed: number, fine: number): T3.BufferGeometry {
  const ball = new T3.IcosahedronGeometry(1, fine);
  ball.deleteAttribute('uv');
  ball.deleteAttribute('normal');
  const stone = mergeVertices(ball, 1e-4), // (hoekpunten delen: dan wordt het oppervlak rond in plaats van hoekig)
    p = stone.attributes.position as T3.BufferAttribute,
    spot = new T3.Vector3();
  for (let i = 0; i < p.count; i++) {
    spot.fromBufferAttribute(p, i);
    const { x, y, z } = spot,
      // Van bol naar blok met ronde hoeken
      square = (Math.abs(x) ** 3.6 + Math.abs(y) ** 3.6 + Math.abs(z) ** 3.6) ** (-1 / 3.6),
      bump =
        0.09 * Math.sin(x * 2.7 + seed) +
        0.07 * Math.sin(y * 3.9 + seed * 2.3 + x) +
        0.07 * Math.sin(z * 3.3 + seed * 1.7 - y * 2);
    spot.multiplyScalar(square * (0.94 + bump));
    for (let k = 0; k < 4; k++) {
      const a = hash2(k, seed, 81) * TAU,
        up = (hash2(k, seed, 82) - 0.5) * 1.2,
        way = new T3.Vector3(Math.cos(a), up, Math.sin(a)).normalize(),
        over = spot.dot(way) - (0.78 + hash2(k, seed, 83) * 0.2);
      if (over > 0) spot.addScaledVector(way, -over);
    }
    p.setXYZ(i, spot.x, spot.y, spot.z);
  }
  stone.computeVertexNormals();
  return stone.toNonIndexed();
}
/** Dezelfde kei maar één keer uitrekenen; grote keien zijn fijner gemaakt dan kleine. */
function stoneShape(seed: number, big: boolean): T3.BufferGeometry {
  const fine = detail ? (big ? 3 : 2) : 1,
    key = `${seed}-${fine}`;
  let shape = shapes.get(key);
  if (!shape) shapes.set(key, (shape = erratic(seed, fine)));
  return shape;
}
function stone(
  g: T3.Object3D,
  seed: number,
  at: readonly [number, number, number],
  size: readonly [number, number, number],
  turn: number,
  tilt = 0,
): void {
  const colour = GRANITE[Math.floor(hash2(seed, 1, 71) * GRANITE.length)];
  const o = mk(stoneShape(seed, Math.max(...size) > 0.14), mat(colour), g, at[0], at[1], at[2], ...size);
  o.rotation.set(tilt, turn, tilt * 0.6);
}

export function dolmen(g: T3.Group): void {
  const N = detail ? 28 : 14;
  // De heuvel: gras aan de rand, en zand waar iedereen loopt
  mk(gCyl(0.8, 1, N), mat(C.grass), g, 0, 0, 0, 1.44, 0.07, 1.2);
  mk(gCyl(0.72, 1, N), mat(C.grass), g, 0, 0.065, 0, 1.18, 0.07, 0.94);
  mk(gCyl(0.96, 1, N), mat(C.soil), g, 0, 0.125, 0, 0.98, 0.02, 0.56);
  // (het pad naar de ingang loopt over de rand van de heuvel naar beneden)
  for (const [z, y, r] of [
    [0.6, 0.118, 0.2],
    [0.84, 0.07, 0.18],
    [1.08, 0.03, 0.2],
  ])
    mk(gCyl(0.8, 1, 12), mat(C.soil), g, 0, y, z, r, 0.022, r * 0.95);
  const FLOOR = 0.13;

  // Vijf paar draagstenen, met een sluitsteen aan elke kant
  const PAIRS = [-0.78, -0.4, -0.01, 0.38, 0.76];
  PAIRS.forEach((x, k) => {
    for (const side of [-1, 1]) {
      if (k === 2 && side > 0) continue; // hier zit de ingang
      stone(
        g,
        30 + k * 2 + (side > 0 ? 1 : 0),
        [x + (hash2(k, side, 72) - 0.5) * 0.06, FLOOR + 0.17, side * 0.29],
        [0.13, 0.25, 0.1],
        hash2(k, side + 3, 73) * 0.9,
        side * -0.1,
      );
    }
  });
  stone(g, 42, [-1.06, FLOOR + 0.13, 0], [0.09, 0.2, 0.18], 0.1);
  stone(g, 43, [1.04, FLOOR + 0.12, 0.02], [0.09, 0.19, 0.17], 0.2);

  // De dekstenen: elk een zwerfkei zo groot als een wagen. De laatste is aan één kant weggezakt
  const CAPS: [number, number, number, number, number][] = [
    [-0.78, 0.52, 0.22, 0.42, 0.05],
    [-0.39, 0.55, 0.21, 0.45, -0.04],
    [0.0, 0.57, 0.22, 0.47, 0.03],
    [0.4, 0.55, 0.2, 0.43, 0.06],
    [0.8, 0.46, 0.2, 0.4, 0.3],
  ];
  CAPS.forEach(([x, y, wide, deep, tilt], k) => {
    stone(g, 50 + k, [x, FLOOR + y, 0], [wide, 0.13, deep], (hash2(k, 4, 74) - 0.5) * 0.3, tilt);
  });

  // De ingang aan de voorkant: twee kleinere stenen met een deksteen, en platte stapstenen
  for (const e of [-1, 1]) stone(g, 60 + e, [e * 0.17, FLOOR + 0.12, 0.56], [0.075, 0.18, 0.09], e * 0.3);
  stone(g, 63, [0, FLOOR + 0.35, 0.55], [0.24, 0.075, 0.15], 0.1, 0.05);
  for (let k = 0; k < 4; k++)
    stone(
      g,
      64 + k,
      [(hash2(k, 5, 77) - 0.5) * 0.12, 0.1 - k * 0.022, 0.78 + k * 0.17],
      [0.11, 0.025, 0.075],
      k,
    );

  // De krans van kleinere keien rond de heuvel; er ontbreken er een paar
  const RING = 26;
  for (let k = 0; k < RING; k++) {
    if (hash2(k, 6, 78) < 0.12 || Math.abs(k - RING / 4) < 1.2) continue;
    const a = (k / RING) * TAU,
      s = 0.07 + hash2(k, 7, 78) * 0.06;
    stone(g, 70 + (k % 7), [Math.cos(a) * 1.26, 0.07, Math.sin(a) * 1.02], [s, s * 1.1, s * 0.9], k * 1.7);
  }
  // Twee rechtopstaande stenen (menhirs)
  stone(g, 80, [-1.18, 0.3, 1.12], [0.1, 0.38, 0.08], 0.4, 0.06);
  stone(g, 81, [1.26, 0.26, -0.98], [0.09, 0.33, 0.08], 1.1, -0.05);

  // Het offervuur, een voorraad hout en palen met een schedel erop
  const fire = [0.98, 1.06] as const;
  placed(g, fire[0], 0.02, fire[1], 0, part => stoneRing(part, 'offervuur', 0.15, 9, 0.055));
  cy(g, 0.12, 0.02, C.coal, fire[0], 0.02, fire[1], 9);
  flame(g, fire[0], 0.05, fire[1], 0.9);
  logs(g, 1.26, 0.78, 0.3, 2, 0.035, 0.8);
  for (const x of [-0.34, 0.34]) {
    cy(g, 0.016, 0.52, C.log, x, 0.08, 0.86, 6);
    if (detail) skull(g, x, 0.58, 0.86);
  }
  flagpole(g, -1.2, 0.05, -0.85, 1.0);

  // Heide, gras en een eik
  yardTree(g, -1.24, 0.2, 0.78, 0.26, C.leafdark);
  bush(g, 0.12, 1.3, 0.1, 0.3, C.leafdark);
  if (!detail) return;
  const heath: [number, number][] = [];
  for (let k = 0; k < 46; k++) {
    const a = hash2(k, 8, 79) * TAU,
      r = 0.8 + hash2(k, 9, 79) * 0.2;
    if (Math.sin(a) * r > 0.72 && Math.abs(Math.cos(a)) < 0.35) continue; // (niet op het pad)
    heath.push([Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.9]);
  }
  flowers(g, 'hunebed-heide', heath, ['#84597f', '#96708c', '#6e4c72'], 0.085, 1.1);
  for (const [x, z] of [
    [-0.7, 0.86],
    [0.62, 0.82],
    [-0.95, -0.62],
    [0.9, -0.6],
    [0.2, -0.86],
  ])
    tuft(g, x, 0.08, z, 0.1);
}
