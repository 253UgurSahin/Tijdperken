// Zachte schaduwtinten in de vorm zelf: onder de oksels, tussen de benen en onder een rand is het donkerder.
import { solveHuman, STAND, boneMoves, boneTurns } from './pose';
import { ROW_SIZE } from './bake';
import { HUMAN, JOINT, mirror } from './rig';
import type { FigureShape } from './shape';
import { add, clamp01, dot, length, scale, sub, type V3 } from './vec';

/** Een lichaamsdeel dat licht tegenhoudt: van a naar b, met dikte r, vast aan een bot. */
interface Blocker {
  a: V3;
  b: V3;
  r: number;
  bone: number;
}
const both = (list: [V3, V3, number, number, number][]): Blocker[] =>
  list.flatMap(([a, b, r, left, right]) => [
    { a, b, r, bone: left },
    { a: mirror(a), b: mirror(b), r, bone: right },
  ]);
const H = HUMAN;
const BLOCKERS: Blocker[] = [
  { a: [0, 0.9, 0], b: [0, 1.0, 0], r: 0.13, bone: H.hips },
  { a: [0, 1.12, 0], b: [0, 1.36, 0], r: 0.14, bone: H.chest },
  { a: [0, 1.62, 0], b: [0, 1.66, 0], r: 0.09, bone: H.head },
  ...both([
    [JOINT.shoulder, JOINT.elbow, 0.055, H.armL, H.armR],
    [JOINT.elbow, JOINT.wrist, 0.045, H.foreL, H.foreR],
    [JOINT.hip, JOINT.knee, 0.085, H.thighL, H.thighR],
    [JOINT.knee, JOINT.ankle, 0.055, H.shinL, H.shinR],
  ]),
];

const standing = new Float32Array(ROW_SIZE);
solveHuman(STAND, {}, standing);

/** Hoeveel licht een punt mist door dit lichaamsdeel (0 = niets, 1 = alles). */
function blocked(p: V3, n: V3, part: Blocker): number {
  const a = boneMoves(standing, 0, part.bone, part.a),
    b = boneMoves(standing, 0, part.bone, part.b),
    ab = sub(b, a),
    t = clamp01(dot(sub(p, a), ab) / Math.max(1e-6, dot(ab, ab))),
    to = sub(add(a, scale(ab, t)), p),
    d = Math.max(length(to), part.r * 0.9);
  return Math.max(0, dot(n, to) / d) * ((part.r * part.r) / (d * d));
}

/** Maakt de kleuren van een mensenfiguur donkerder waar weinig licht komt (in de gewone, staande houding). */
export function shadeHuman(shape: FigureShape, strength = 1): FigureShape {
  const { positions, normals, colours, bones } = shape,
    count = positions.length / 3;
  for (let i = 0; i < count; i++) {
    const b0 = bones[i * 4],
      b1 = bones[i * 4 + 1],
      share = bones[i * 4 + 2] / 255;
    // Gereedschap en losse dingen hebben hun eigen plek: die doen niet mee
    if (b0 >= H.toolR && b0 !== H.cloak) continue;
    const rest: V3 = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]],
      facing: V3 = [normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]];
    const p = add(
        scale(boneMoves(standing, 0, b0, rest), share),
        scale(boneMoves(standing, 0, b1, rest), 1 - share),
      ),
      n = add(
        scale(boneTurns(standing, 0, b0, facing), share),
        scale(boneTurns(standing, 0, b1, facing), 1 - share),
      );
    let dark = 0;
    for (const part of BLOCKERS) if (part.bone !== b0 && part.bone !== b1) dark += blocked(p, n, part);
    // Onderaan is het iets donkerder: daar houdt de grond het licht uit de lucht tegen
    const ground = 0.16 * (1 - clamp01(p[1] / 0.5));
    const light = 1 - Math.min(0.62, dark * 0.85 * strength + ground);
    for (let k = 0; k < 3; k++) colours[i * 3 + k] *= light;
  }
  return shape;
}
