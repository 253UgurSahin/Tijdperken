// Het skelet van een mens: welke botten er zijn en waar de gewrichten zitten als hij stilstaat (in meters).
import type { V3 } from './vec';

/** Zo groot is één meter in de spelwereld: een mens van 1,75 m is ongeveer 0,55 tegel hoog. */
export const METRE = 0.3125;

/** Zoveel botten passen er per houding in de animatietabel (ook voor dieren en machines). */
export const BONE_SLOTS = 24;

/** De botten van een mens. Links is +x: het figuur kijkt langs +z. */
export const HUMAN = {
  hips: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  armL: 5,
  foreL: 6,
  handL: 7,
  armR: 8,
  foreR: 9,
  handR: 10,
  thighL: 11,
  shinL: 12,
  footL: 13,
  thighR: 14,
  shinR: 15,
  footR: 16,
  /** Wat hij in zijn rechter- en linkerhand heeft (gereedschap, wapen, schild). */
  toolR: 17,
  toolL: 18,
  /** Een last op schouder, rug of voor de buik. */
  load: 19,
  /** De onderkant van een mantel. */
  cloak: 20,
  /** Een los ding dat even te zien is (pijl op de boog, steen in de slinger). */
  loose: 21,
} as const;

/** Richting van de armen in de ruststand: schuin omlaag, dan plooit de schouder het minst. */
const ARM_OUT = Math.sin((38 * Math.PI) / 180),
  ARM_DOWN = Math.cos((38 * Math.PI) / 180);
export const UPPER_ARM = 0.285,
  FORE_ARM = 0.25;

const shoulder: V3 = [0.17, 1.397, -0.012];
const alongArm = (d: number): V3 => [shoulder[0] + ARM_OUT * d, shoulder[1] - ARM_DOWN * d, shoulder[2]];

/** Waar elk gewricht zit in de ruststand. Rechts is het spiegelbeeld van links. */
export const JOINT = {
  hips: [0, 0.93, 0] as V3,
  spine: [0, 1.04, 0] as V3,
  chest: [0, 1.19, -0.005] as V3,
  neck: [0, 1.47, -0.018] as V3,
  head: [0, 1.56, 0] as V3,
  shoulder,
  elbow: alongArm(UPPER_ARM),
  wrist: alongArm(UPPER_ARM + FORE_ARM),
  hip: [0.09, 0.9, 0] as V3,
  knee: [0.095, 0.485, 0.012] as V3,
  ankle: [0.098, 0.085, -0.015] as V3,
  cloak: [0, 1.42, -0.1] as V3,
};
/** De richting van de linkerarm in de ruststand. */
export const ARM_DIR: V3 = [ARM_OUT, -ARM_DOWN, 0];

/** Een punt op de arm (0 = schouder, 1 = elleboog, 2 = pols), voor het maken van mouwen. */
export function onArm(t: number): V3 {
  return alongArm(t <= 1 ? UPPER_ARM * t : UPPER_ARM + FORE_ARM * (t - 1));
}
/** Een punt op het been (0 = heup, 1 = knie, 2 = enkel). */
export function onLeg(t: number): V3 {
  const from = t <= 1 ? JOINT.hip : JOINT.knee,
    to = t <= 1 ? JOINT.knee : JOINT.ankle,
    k = t <= 1 ? t : t - 1;
  return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
}
/** Hoe ver de pees van een boog achter de greep staat als hij niet gespannen is (meter). */
export const STRING_REST = 0.17;

/** Het spiegelbeeld van een punt (links wordt rechts). */
export const mirror = (p: V3): V3 => [-p[0], p[1], p[2]];
