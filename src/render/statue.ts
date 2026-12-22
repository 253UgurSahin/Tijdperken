// Een standbeeld: een soldaat uit het spel in een vaste houding, helemaal van brons.
import * as T3 from 'three';
import { ROW_SIZE } from './figures/bake';
import { figureShape } from './figures/draw';
import { STAND, boneMoves, boneTurns, solveHuman, type Stance } from './figures/pose';
import { KIT, soldierKind } from './figures/soldiers';
import { METRE } from './figures/stage';
import type { V3 } from './figures/vec';
import { mat, mk } from './kit';

/** Een held: rechtop, het wapen geheven in de rechterhand en het schild voor de borst. */
const HERO: Stance = {
  ...STAND,
  hips: [0.02, -0.02, 0],
  hipsTurn: [0, -8, 0],
  spine: [-3, 6, 0],
  head: [-6, 14, 0],
  footL: [0.13, 0, 0.16],
  footR: [-0.13, 0, -0.1],
  soleR: [0, 26],
  holdR: 1,
  holdL: 1,
  gripR: 0,
  gripL: 0,
  tool: [-0.42, 1.52, 0.2],
  toolUp: [0.1, 1, 0.12],
  toolFace: [0, 0, 1],
  other: [0.3, 1.12, 0.24],
  otherUp: [0, 1, 0],
  otherFace: [0.35, 0, 1],
  cloak: [10, 0],
};

const cast = new Map<string, T3.BufferGeometry>();
/** De soldaat `kind` (een sleutel uit data/units.ts), gegoten in de houding van de held. */
function castShape(kind: string): T3.BufferGeometry {
  const cached = cast.get(kind);
  if (cached) return cached;
  const figure = figureShape(soldierKind(kind), 1),
    rows = new Float32Array(ROW_SIZE);
  solveHuman(HERO, { leftOn: 'other' }, rows);
  const spots: number[] = [],
    normals: number[] = [];
  /** Een punt van het figuur op zijn plek in deze houding; het zit aan een of twee botten vast. */
  const placed = (move: typeof boneMoves, list: Float32Array, i: number): V3 => {
    const p: V3 = [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]],
      share = figure.bones[i * 4 + 2] / 255,
      one = move(rows, 0, figure.bones[i * 4], p),
      two = share < 1 ? move(rows, 0, figure.bones[i * 4 + 1], p) : one;
    return [0, 1, 2].map(k => one[k] * share + two[k] * (1 - share)) as V3;
  };
  for (let t = 0; t < figure.index.length; t += 3) {
    // Onderdelen met een nummer (een gouden rand, een mantel) zijn extra's: alleen de mantel hoort bij het beeld
    const part = figure.bones[figure.index[t] * 4 + 3];
    if (part !== 0 && part !== KIT.cloak) continue;
    for (let k = 0; k < 3; k++) {
      const i = figure.index[t + k];
      spots.push(...placed(boneMoves, figure.positions, i));
      normals.push(...placed(boneTurns, figure.normals, i));
    }
  }
  const shape = new T3.BufferGeometry();
  shape.setAttribute('position', new T3.Float32BufferAttribute(spots, 3));
  shape.setAttribute('normal', new T3.Float32BufferAttribute(normals, 3));
  cast.set(kind, shape);
  return shape;
}

/** Een bronzen soldaat met de voeten op (x, y, z). `size` 1 is even groot als een echt mens. */
export function bronzeSoldier(
  g: T3.Object3D,
  kind: string,
  x: number,
  y: number,
  z: number,
  size: number,
): void {
  const s = METRE * size;
  mk(castShape(kind), mat('#7d6440'), g, x, y, z, s, s, s);
}
