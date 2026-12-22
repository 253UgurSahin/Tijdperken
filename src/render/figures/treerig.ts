// De wereldboom: waar de takken en bladbollen zitten, en wat er beweegt (lantaarns die wiegen en dwaallichtjes).
import { bakeClip } from './bake';
import { writeBone } from './pose';
import { BONE_SLOTS } from './rig';
import { NO_TURN, add, turnAround, turnBoth, type V3 } from './vec';

/** Eén bol van de kruin (meters): het midden, hoe breed en hoe hoog (straal). */
export interface LeafBall {
  at: V3;
  wide: number;
  tall: number;
}
const ball = (x: number, y: number, z: number, wide: number, tall: number): LeafBall => ({
  at: [x, y, z],
  wide,
  tall,
});
/** De kruin. Vooraan (+z) hangt hij wat hoger: zo zie je de stam en de wortels. De eerste zeven krijgen een eigen tak. */
export const LEAF_BALLS: LeafBall[] = [
  ball(2.95, 6.3, 0.95, 1.3, 0.95),
  ball(1.35, 6.95, 2.75, 1.25, 0.9),
  ball(-1.35, 7.15, 2.65, 1.3, 0.95),
  ball(-3.05, 6.35, 0.6, 1.3, 0.95),
  ball(-2.3, 6.0, -2.1, 1.4, 1.0),
  ball(0.2, 6.1, -3.0, 1.4, 1.0),
  ball(2.5, 6.2, -1.9, 1.35, 1.0),
  ball(0.15, 9.75, -0.2, 1.4, 1.1),
  ball(1.95, 8.15, 1.1, 1.25, 0.9),
  ball(-1.75, 8.45, 0.85, 1.25, 0.95),
  ball(0.15, 8.2, 2.05, 1.05, 0.8),
  ball(-1.3, 8.2, -1.6, 1.3, 1.0),
  ball(1.5, 8.35, -1.6, 1.3, 1.0),
  ball(0, 8.6, 0, 1.5, 1.1),
];

export const TREE = {
  /** Zes lantaarns, elk met een eigen bot. */
  lamps: 1,
  /** Twee kringen dwaallichtjes die tegen elkaar in draaien. */
  spirits: 7,
} as const;
/** Waar de lantaarns aan de takken hangen, en hoe lang hun touw is. */
export const LAMPS: { at: V3; rope: number }[] = [
  { at: [2.6, 5.55, 1.5], rope: 1.3 },
  { at: [1.25, 6.05, 2.75], rope: 1.75 },
  { at: [-1.35, 6.15, 2.7], rope: 1.35 },
  { at: [-2.75, 5.5, 1.25], rope: 1.6 },
  { at: [2.7, 5.4, -0.9], rope: 1.2 },
  { at: [-2.6, 5.3, -1.0], rope: 1.1 },
];
export const TREE_TIME = 24;

export function bakeTreeClips(): void {
  const wave = (t: number, times: number, later = 0) => Math.sin((t * times + later) * Math.PI * 2);
  bakeClip('treeStand', { steps: 192, seconds: TREE_TIME }, (t, out, offset) => {
    for (let bone = 0; bone < BONE_SLOTS; bone++) writeBone(out, offset, bone, NO_TURN, [0, 0, 0]);
    LAMPS.forEach(({ at }, k) =>
      writeBone(
        out,
        offset,
        TREE.lamps + k,
        turnBoth(
          turnAround([1, 0, 0], 5 * wave(t, 7, k * 0.23) + 2 * wave(t, 4, k * 0.4)),
          turnAround([0, 0, 1], 6 * wave(t, 6, k * 0.37)),
        ),
        at,
        at,
      ),
    );
    for (const k of [0, 1])
      writeBone(
        out,
        offset,
        TREE.spirits + k,
        turnAround([0, 1, 0], (k ? -360 : 360) * t),
        add([0, 0.35 * wave(t, 3, k * 0.3), 0], [0, 0, 0]),
        [0, 0, 0],
      );
  });
}
