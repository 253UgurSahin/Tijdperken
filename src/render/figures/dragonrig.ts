// De draak: hoe zijn lijf over de rots ligt, welke delen bewegen, en zijn bewegingen (ademen, rondkijken, vuur spuwen).
import { bakeClip } from './bake';
import { sliceAt, type Station } from './curve';
import { throughKeys } from './motion';
import { onPlace, writeBone, type Place } from './pose';
import { BONE_SLOTS } from './rig';
import { NO_TURN, add, cross, scale, smooth, sub, turnAround, turnBoth, turnOf, unit, type V3 } from './vec';

/** De botten van de draak. Hij ligt met zijn borst naar voren (+z); links is +x. */
export const DRAGON = {
  body: 0,
  /** De ribben: die gaan op en neer bij het ademen. */
  chest: 1,
  /** De hals, van de schouders naar de kop (vier botten). */
  neck: 2,
  head: 6,
  jaw: 7,
  /** Het losse eind van de staart, naar de punt toe (drie botten). */
  tail: 8,
  /** Elke vleugel: bovenarm, onderarm en hand. */
  wingL: 11,
  wingR: 14,
} as const;

/** Het lijf van staartpunt tot achterhoofd (meters). De staart kronkelt om de rots, de hals staat in een S. */
export const SPINE: Station[] = [
  { at: [0.2, 0.42, 3.1], up: [0, 1, 0], w: 0.025, top: 0.025, low: 0.025 },
  { at: [-0.7, 0.22, 3.0], up: [0, 1, 0], w: 0.07, top: 0.08, low: 0.06 },
  { at: [-1.7, 0.2, 2.5], up: [0, 1, 0], w: 0.12, top: 0.14, low: 0.1 },
  { at: [-2.5, 0.32, 1.65], up: [-0.2, 1, 0], w: 0.17, top: 0.2, low: 0.15 },
  { at: [-2.75, 0.78, 0.5], up: [-0.6, 0.8, 0], w: 0.23, top: 0.26, low: 0.2 },
  { at: [-2.35, 1.5, -0.55], up: [-0.5, 0.85, -0.1], w: 0.3, top: 0.33, low: 0.27 },
  { at: [-1.55, 2.12, -1.2], up: [-0.25, 1, -0.1], w: 0.41, top: 0.42, low: 0.36 },
  { at: [-0.75, 2.42, -1.05], up: [0, 1, 0], w: 0.58, top: 0.52, low: 0.5 },
  { at: [-0.25, 2.52, -0.45], up: [0, 1, 0], w: 0.62, top: 0.5, low: 0.56 },
  { at: [0.08, 2.66, 0.2], up: [0, 1, 0], w: 0.76, top: 0.6, low: 0.64 },
  { at: [0.33, 2.88, 0.8], up: [-0.05, 1, -0.25], w: 0.62, top: 0.54, low: 0.6 },
  { at: [0.52, 3.32, 1.2], up: [-0.05, 0.75, -0.65], w: 0.42, top: 0.42, low: 0.46 },
  { at: [0.66, 3.87, 1.3], up: [0, 0.25, -1], w: 0.32, top: 0.33, low: 0.36 },
  { at: [0.64, 4.42, 1.17], up: [0, 0.1, -1], w: 0.28, top: 0.29, low: 0.31 },
  { at: [0.5, 4.88, 1.24], up: [0, 0.65, -0.75], w: 0.26, top: 0.28, low: 0.28 },
  { at: [0.3, 5.02, 1.62], up: [0, 1, 0.1], w: 0.26, top: 0.26, low: 0.26 },
];
/** Waar op die lijn elk bot begint (de nummers van de punten hierboven). */
const LINKS: [number, number][] = [
  [0, DRAGON.tail + 2],
  [1.1, DRAGON.tail + 1],
  [2.2, DRAGON.tail],
  [3.3, DRAGON.body],
  [10.6, DRAGON.neck],
  [11.7, DRAGON.neck + 1],
  [12.8, DRAGON.neck + 2],
  [13.9, DRAGON.neck + 3],
  [15, DRAGON.head],
];
/** Aan welke botten het lijf op punt t van de lijn vastzit: rond elk gewricht loopt het zacht over. */
export function spineHold(t: number): [number, number, number] {
  const ribs = smooth(7.3, 8.8, t) * smooth(10.5, 9.5, t);
  if (ribs > 0) return [DRAGON.chest, DRAGON.body, ribs];
  let k = 0;
  while (k + 1 < LINKS.length && t >= LINKS[k + 1][0] - 0.5) k++;
  const [start, bone] = LINKS[k];
  return k === 0 ? [bone, bone, 1] : [bone, LINKS[k - 1][1], smooth(start - 0.5, start + 0.5, t)];
}
const jointAt = (t: number): V3 => sliceAt(SPINE, t).at;

// ---- De kop: een eigen stelsel, met z langs de snuit ----

const HEAD_AT = SPINE[SPINE.length - 1].at,
  AHEAD = unit([-0.12, -0.42, 0.9]),
  LEFT = unit(cross([0, 1, 0], AHEAD)),
  ABOVE = cross(AHEAD, LEFT),
  HEAD_SIZE = 1.5;
/** Een richting en een plek op de kop: [opzij, omhoog, naar voren]. */
export const headWay = (p: V3): V3 => add(scale(LEFT, p[0]), add(scale(ABOVE, p[1]), scale(AHEAD, p[2])));
export const onHead = (p: V3): V3 => add(HEAD_AT, scale(headWay(p), HEAD_SIZE));
export const headScale = (size: number): number => size * HEAD_SIZE;
const JAW_AT = onHead([0, -0.09, -0.04]);
/** De bek en de neusgaten, voor vuur en rook. */
export const MOUTH = onHead([0, -0.1, 0.85]),
  NOSE = onHead([0, 0.07, 1.12]);

// ---- De vleugels ----

/** De knikpunten van een vleugel: schouder, elleboog, pols, drie vingertoppen, en waar het vlies aan het lijf zit. */
export interface WingBones {
  shoulder: V3;
  elbow: V3;
  wrist: V3;
  tips: [V3, V3, V3];
  root: V3;
}
export const WINGS: { left: WingBones; right: WingBones } = {
  left: {
    shoulder: [0.72, 3.1, 0.42],
    elbow: [1.72, 4.3, -0.35],
    wrist: [2.2, 5.75, -0.55],
    tips: [
      [3.95, 5.2, -0.4],
      [3.85, 3.85, -0.45],
      [2.85, 2.9, -0.75],
    ],
    root: [0.1, 2.9, -0.95],
  },
  right: {
    shoulder: [-0.18, 3.08, 0.68],
    elbow: [-1.25, 4.2, 0.1],
    wrist: [-1.9, 5.55, 0.0],
    tips: [
      [-3.85, 4.85, 0.3],
      [-3.8, 3.5, 0.25],
      [-2.95, 2.6, -0.1],
    ],
    root: [-1.2, 2.7, -0.6],
  },
};

// ---- Bewegen ----

/** Een houding: alles in graden vanaf hoe hij in rust ligt; `breath` = hoe vol zijn longen zijn (-1..1). */
interface DragonStance {
  breath: number;
  /** [omlaag, naar links, scheef]; de hals verdeelt het over vier botten. */
  neck: V3;
  head: V3;
  jaw: number;
  /** De punt van de staart: [opzij, omhoog]. */
  tail: V3;
  /** Vleugels: [arm omhoog, hand verder open, hand naar voren]. */
  wingL: V3;
  wingR: V3;
}
const REST: DragonStance = {
  breath: 0,
  neck: [0, 0, 0],
  head: [0, 0, 0],
  jaw: 0,
  tail: [0, 0, 0],
  wingL: [0, 0, 0],
  wingR: [0, 0, 0],
};
const FACING: V3 = [0, 0, 1],
  UPWARD: V3 = [0, 1, 0],
  RIBS: V3 = [0.02, 2.3, 0.05];

function solveDragon(s: DragonStance, out: Float32Array, offset: number): void {
  const still: Place = { at: [0, 0, 0], turn: NO_TURN };
  for (let bone = 0; bone < BONE_SLOTS; bone++) writeBone(out, offset, bone, NO_TURN, [0, 0, 0]);
  writeBone(out, offset, DRAGON.chest, NO_TURN, RIBS, RIBS, 1 + 0.035 * s.breath);
  /** Een rij botten: elk draait om zijn eigen gewricht en neemt alles erna mee. */
  const chain = (first: Place, from: V3, links: { bone: number; joint: V3; turn: Place['turn'] }[]) => {
    let place = first,
      pivot = from;
    for (const link of links) {
      place = { at: onPlace(place, sub(link.joint, pivot)), turn: turnBoth(place.turn, link.turn) };
      pivot = link.joint;
      writeBone(out, offset, link.bone, place.turn, place.at, pivot);
    }
    return { place, pivot };
  };
  const bend = turnOf(scale(s.neck, 0.25)),
    neck = [10.6, 11.7, 12.8, 13.9].map((t, i) => ({
      bone: DRAGON.neck + i,
      joint: jointAt(t),
      turn: bend,
    }));
  chain(
    still,
    [0, 0, 0],
    [
      ...neck,
      { bone: DRAGON.head, joint: HEAD_AT, turn: turnOf(s.head) },
      { bone: DRAGON.jaw, joint: JAW_AT, turn: turnAround(LEFT, s.jaw) },
    ],
  );
  const wag = turnOf([-s.tail[1], s.tail[0], 0]);
  chain(
    still,
    [0, 0, 0],
    [2.2, 1.1, 0.35].map((t, i) => ({ bone: DRAGON.tail + i, joint: jointAt(t), turn: wag })),
  );
  for (const [bone, wing, [arm, open, ahead], side] of [
    [DRAGON.wingL, WINGS.left, s.wingL, 1],
    [DRAGON.wingR, WINGS.right, s.wingR, -1],
  ] as [number, WingBones, V3, number][]) {
    const hand = (part: number) =>
      turnBoth(turnAround(FACING, side * open * part), turnAround(UPWARD, -side * ahead * part));
    chain(
      still,
      [0, 0, 0],
      [
        { bone, joint: wing.shoulder, turn: turnAround(FACING, side * arm) },
        { bone: bone + 1, joint: wing.elbow, turn: hand(0.4) },
        { bone: bone + 2, joint: wing.wrist, turn: hand(1) },
      ],
    );
  }
}

/** Zo lang duren zijn bewegingen (seconden), en wanneer er vuur uit zijn bek komt (deel van de beweging). */
export const DRAGON_TIME = { rest: 12, fire: 4.6, from: 0.4, to: 0.76 };

/** Alle bewegingen van de draak (één keer, bij het starten). */
export function bakeDragonClips(): void {
  const wave = (t: number, times: number, later = 0) => Math.sin((t * times + later) * Math.PI * 2);
  // Rust: hij ademt drie keer, kijkt langzaam rond, en rekt één keer zijn vleugels
  bakeClip('dragonRest', { steps: 144, seconds: DRAGON_TIME.rest }, (t, out, offset) => {
    const breath = wave(t, 3),
      stretch = smooth(0.5, 0.62, t) * smooth(0.86, 0.72, t);
    solveDragon(
      {
        breath,
        neck: [1.5 * breath + 3 * wave(t, 1, 0.3), 10 * wave(t, 1), 0],
        head: [3 * wave(t, 2, 0.2), 15 * wave(t, 1, -0.1), 4 * wave(t, 1, 0.2)],
        jaw: 2 + 2 * breath,
        tail: [9 * wave(t, 2), 4 + 4 * wave(t, 2, 0.2), 0],
        wingL: [1.6 * breath + 5 * stretch, 1.2 * wave(t, 3, -0.1) + 9 * stretch, 5 * wave(t, 1, 0.1)],
        wingR: [1.6 * breath + 5 * stretch, 1.2 * wave(t, 3, -0.15) + 8 * stretch, 5 * wave(t, 1, 0.15)],
      },
      out,
      offset,
    );
  });
  const fire = throughKeys<DragonStance>(
    [
      { t: 0, s: {} },
      // Hij richt zich op, spreidt zijn vleugels en ademt diep in ...
      {
        t: 0.3,
        s: {
          breath: 2.2,
          neck: [-26, -8, 0],
          head: [12, -6, 0],
          jaw: 6,
          tail: [10, 12, 0],
          wingL: [13, 12, -8],
          wingR: [13, 12, -8],
        },
      },
      // ... en spuwt een straal vuur die van links naar rechts gaat
      {
        t: 0.41,
        ease: 'hit',
        s: {
          breath: 1.2,
          neck: [18, -16, 0],
          head: [-22, -8, 0],
          jaw: 30,
          tail: [-8, 4, 0],
          wingL: [7, 5, 12],
          wingR: [7, 5, 12],
        },
      },
      {
        t: 0.74,
        ease: 'even',
        s: {
          breath: -1.4,
          neck: [16, 18, 0],
          head: [-20, 10, 0],
          jaw: 28,
          tail: [6, 6, 0],
          wingL: [3, 2, 6],
          wingR: [3, 2, 6],
        },
      },
      { t: 0.84, s: { breath: -0.6, neck: [4, 8, 0], head: [4, 4, 0], jaw: 5 } },
      { t: 1, s: {} },
    ],
    REST,
    false,
  );
  bakeClip('dragonFire', { steps: 92, seconds: DRAGON_TIME.fire, loop: false }, (t, out, offset) =>
    solveDragon(fire(t), out, offset),
  );
}
