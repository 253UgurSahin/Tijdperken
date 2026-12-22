// Bouwstenen voor bewegingen: ademen, op één been leunen, en lopen met iets in de handen.
import { humanClip } from './bake';
import { stepStance, throughKeys, type Gait, type Key } from './motion';
import { STAND, type Holding, type Stance } from './pose';

const TAU = Math.PI * 2;
/** Een golf die precies past in de herhaling (n keer per ronde). */
export const wave = (t: number, n = 1, shift = 0) => Math.sin(TAU * (t * n + shift));

/** Ademen: de borst komt een heel klein beetje omhoog. */
export function breathe(s: Stance, t: number, times = 3): Stance {
  const b = wave(t, times);
  return {
    ...s,
    hips: [s.hips[0], s.hips[1] + b * 0.002, s.hips[2]],
    spine: [s.spine[0] - b * 0.9, s.spine[1], s.spine[2]],
  };
}
export const keyed = (keys: Key[], base: Partial<Stance> = {}, loop = true) =>
  throughKeys(keys, { ...STAND, ...base }, loop);

/** Met zijn gewicht op één been: zo staat iemand ontspannen. side 1 = links. */
export const lean = (side: number, more: Partial<Stance> = {}): Partial<Stance> => ({
  hips: [0.032 * side, -0.02, 0],
  hipsTurn: [0, 4 * side, -3 * side],
  spine: [2, -3 * side, 4 * side],
  ...more,
});

/** Een loopje waarbij de armen iets vasthouden in plaats van te zwaaien. */
export const carrying = (g: Gait, held: Holding, name: string, extra: Partial<Stance>, back = 0): void => {
  humanClip(name, { stride: g.stride, seconds: g.run ? 0.7 : 1.1 }, held, t => {
    const s = stepStance({ ...g, twist: g.twist * 0.5, sway: g.sway * 1.15 }, t);
    return { ...s, spine: [s.spine[0] + back, s.spine[1], s.spine[2]], ...extra };
  });
};
