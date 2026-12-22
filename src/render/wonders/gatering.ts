// De ring van de Sterrenpoort: lagen van zware platen met een gloeiende groef, negen sluitingen en een draaiende binnenring.
import * as T3 from 'three';
import { TAU } from '../../config';
import { hash2 } from '../../util/random';
import type { Spot } from '../ironworks';
import { Joined, joined } from '../joined';
import { C, detail, mat, mergeStatic, mk, painted } from '../kit';
import { PANEL } from '../modernparts';
import { hoop, slab, type Frame, type Outline, face } from './forge';
import { GATE_GLOW, LOCK_GLOW } from './gatelight';
import { AGE_SIGNS } from './gatesigns';

/**
 * De hoogte van het midden van de ring, hoe breed de vaste ring aan de binnen- en buitenkant is, en hoeveel hoger dan breed
 * hij is. De camera kijkt schuin van boven: een zuivere cirkel lijkt dan een liggende vijver, deze ovaal een staande poort.
 */
export const RING = { y: 1.78, inner: 0.8, outer: 1.08, tall: 1.25 };
const STANDING = { standing: true, tall: RING.tall, at: [0, RING.y, 0] as const };
/**
 * Lichte platen, donker staal en bijna zwart: tinten van dezelfde kleur (zie forge.ts). Ze zijn wat lichter dan ze lijken,
 * want bij het samenvoegen wordt alles wat dicht op elkaar zit een kwart donkerder (zie bakeColours in kit.ts).
 */
export const TONE = { light: 1.36, steel: 0.86, dark: 0.56, black: 0.3 };
/** Warm messing voor randen en bouten. */
export const BRASS = painted('#cf9f58', C.metal);

/** Eén sluiting per tijdperk. */
export const LOCKS = AGE_SIGNS.length;
/** Waar een sluiting zit. Ze lopen met de klok mee, zodat de laatste (het Sterrentijdperk) bovenaan komt. */
const lockAngle = (k: number) => TAU / 4 - ((k + 1) / LOCKS) * TAU;

/** Een tekening op de voorkant van de ring, met het midden van de ring als (0, 0). */
export const onRing: Frame = (u, v, w) => [u, RING.y + v * RING.tall, w];
/** Een tekening op één plek van de ring: `up` is de afstand tot het midden, `side` loopt met de klok mee. */
export const ringSpot =
  (angle: number): Frame =>
  (side, up, front) => [
    Math.sin(angle) * side + Math.cos(angle) * up,
    RING.y + (Math.sin(angle) * up - Math.cos(angle) * side) * RING.tall,
    front,
  ];

/** Een krans van gelijke platen met een naad ertussen, van straal `low` tot `high` en `deep` dik naar beide kanten. */
function wreath(
  j: Joined,
  count: number,
  { low, high, deep, gap, tone }: { low: number; high: number; deep: number; gap: number; tone: number },
  shift = 0,
): void {
  for (let k = 0; k < count; k++) {
    const middle = ((k + shift) / count) * TAU,
      half = (Math.PI / count) * (1 - gap),
      at = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r],
      // Elke plaat net een andere tint: zo zie je dat het losse stukken zijn
      own = tone * (0.93 + 0.14 * hash2(k, count, 41));
    slab(
      j,
      onRing,
      [at(middle - half, low), at(middle - half, high), at(middle + half, high), at(middle + half, low)],
      -deep,
      deep,
      own,
      detail ? 0.012 : 0,
    );
  }
}

/** Hoe één sluiting eruitziet: een zwaar blok met een V van messing eromheen. */
const LOCK = {
  block: [
    [-0.078, 0.86],
    [0.078, 0.86],
    [0.13, 1.155],
    [-0.13, 1.155],
  ],
  left: [
    [-0.098, 0.835],
    [-0.052, 0.835],
    [-0.098, 1.175],
    [-0.152, 1.175],
  ],
  right: [
    [0.052, 0.835],
    [0.098, 0.835],
    [0.152, 1.175],
    [0.098, 1.175],
  ],
  tip: [
    [-0.03, 0.79],
    [0.03, 0.79],
    [0.07, 0.85],
    [-0.07, 0.85],
  ],
  cap: [
    [-0.075, 1.155],
    [0.075, 1.155],
    [0.05, 1.2],
    [-0.05, 1.2],
  ],
  // Wat er gloeit: een streep onder het teken en een blokje bovenop
  bar: [
    [-0.044, 0.872],
    [0.044, 0.872],
    [0.053, 0.905],
    [-0.053, 0.905],
  ],
} satisfies Record<string, Outline>;
/** Hoe ver de sluitingen naar voren steken, waar het teken zit (vanaf het midden) en hoe groot het is. */
const LOCK_DEEP = 0.152,
  SIGN_AT = 1.02,
  SIGN_SIZE = 0.074;

/** Al het staal van de vaste ring: de kern, twee kransen van platen met klemmen ertussen, en de blokken van de sluitingen. */
export function ringSteel(j: Joined): void {
  const SIDES = detail ? 72 : 32,
    band = (low: number, high: number, deep: number): Outline => [
      [low, -deep],
      [high, -deep],
      [high, deep],
      [low, deep],
      [low, -deep],
    ];
  hoop(j, band(RING.inner + 0.015, 1.02, 0.082), SIDES, TONE.black, STANDING);
  wreath(j, 36, { low: 0.825, high: 0.918, deep: 0.108, gap: 0.09, tone: TONE.light });
  // (driekwart plaat verschoven: dan zit er onder elke sluiting het midden van een plaat)
  wreath(j, 27, { low: 0.958, high: RING.outer, deep: 0.122, gap: 0.14, tone: TONE.steel }, 0.75);
  if (detail) {
    wreath(j, 27, { low: 0.985, high: 1.096, deep: 0.136, gap: 0.8, tone: TONE.dark }, 0.25);
    for (let k = 0; k < 36; k++) {
      // Een diepe gleuf in elke lichte plaat (gewoon een donker vlakje: van zo dichtbij kun je niet kijken)
      const at = ringSpot(((k + 0.5) / 36) * TAU + (TAU / 72) * (k % 2 ? 0.5 : -0.5));
      for (const side of [1, -1]) {
        const slot = [
          [-0.007, 0.848],
          [0.007, 0.848],
          [0.007, 0.898],
          [-0.007, 0.898],
        ].map(([u, v]) => at(side * u, v, side * 0.11));
        face(j, slot, TONE.black);
      }
    }
  }
  for (let k = 0; k < LOCKS; k++)
    slab(j, ringSpot(lockAngle(k)), LOCK.block, -LOCK_DEEP, LOCK_DEEP, TONE.dark * 0.85, detail ? 0.014 : 0);
}

/** Al het messing van de vaste ring: de binnenrand, de V's van de sluitingen en de bouten op de platen. */
export function ringBrass(j: Joined): void {
  const rim: Outline = [
    [0.822, 0.094],
    [0.8, 0.1],
    [0.796, 0.085],
    [0.796, -0.085],
    [0.8, -0.1],
    [0.822, -0.094],
  ];
  hoop(j, rim, detail ? 72 : 32, 1, STANDING);
  for (let k = 0; k < LOCKS; k++) {
    const at = ringSpot(lockAngle(k)),
      out = LOCK_DEEP + 0.014;
    for (const part of detail ? [LOCK.left, LOCK.right, LOCK.tip] : [LOCK.left, LOCK.right])
      slab(j, at, part, -out, out, 1, detail ? 0.008 : 0);
    slab(j, at, LOCK.cap, -0.09, 0.09, 0.9);
  }
  if (!detail) return;
  for (let k = 0; k < 27; k++) {
    const at = ringSpot(((k + 0.75) / 27) * TAU);
    for (const [u, v] of [
      [-0.075, 1.045],
      [0.075, 1.045],
    ])
      slab(j, (side, up, front) => at(u + side, v + up, front), BOLT, -0.13, 0.13);
  }
}
const BOLT: Outline = Array.from({ length: 6 }, (_, k): [number, number] => [
  Math.cos((k / 6) * TAU) * 0.012,
  Math.sin((k / 6) * TAU) * 0.012,
]);

/** De gloeiende groef tussen de twee kransen van platen, voor en achter. */
export function ringGroove(j: Joined): void {
  for (const deep of [0.085, -0.085]) {
    const edge: Outline = [
      [0.956, deep],
      [0.92, deep],
    ];
    hoop(j, deep > 0 ? edge : [...edge].reverse(), detail ? 72 : 32, 1, STANDING);
  }
}

// ---- Het licht van de sluitingen ----

let lights: T3.BufferGeometry | undefined;
/** De tekens en strepen die gloeien, sluiting voor sluiting achter elkaar, zodat we er een deel van kunnen tekenen. */
function lockLights(): T3.BufferGeometry {
  if (lights) return lights;
  const j = new Joined(),
    upTo = [0];
  for (let k = 0; k < LOCKS; k++) {
    const angle = lockAngle(k),
      at = ringSpot(angle);
    slab(j, at, LOCK.bar, -LOCK_DEEP - 0.006, LOCK_DEEP + 0.006);
    // Het teken staat altijd rechtop, en leest van voren en van achteren goed
    for (const side of [1, -1]) {
      const [x, y] = [Math.cos(angle) * SIGN_AT, RING.y + Math.sin(angle) * SIGN_AT * RING.tall];
      for (const piece of AGE_SIGNS[k])
        face(
          j,
          piece.map(([u, v]): Spot => [
            x + side * u * SIGN_SIZE,
            y + v * SIGN_SIZE * RING.tall,
            side * (LOCK_DEEP + 0.005),
          ]),
        );
    }
    upTo.push(j.points);
  }
  lights = j.shape();
  lights.userData.upTo = upTo;
  return lights;
}

/** Het licht van de sluitingen in het model. Elke poort krijgt een eigen kopie: ze laden niet even snel op. */
export function addLockLights(g: T3.Object3D): void {
  // Eronder hetzelfde teken in dof messing: dat zie je zolang een sluiting nog niet aan is
  const lit = lockLights(),
    unlit = joined('slottekens', j => {
      const spots = lit.attributes.position as T3.BufferAttribute,
        ways = lit.attributes.normal as T3.BufferAttribute;
      for (let i = 0; i < spots.count; i += 3) {
        const z = Math.sign(ways.getZ(i)) * -0.002,
          corner = (n: number) => [spots.getX(i + n), spots.getY(i + n), spots.getZ(i + n) + z];
        j.triangle(
          [...corner(0), ...corner(1), ...corner(2)],
          [ways.getX(i), ways.getY(i), ways.getZ(i)],
          1.1,
        );
      }
    });
  mk(unlit, mat(BRASS), g, 0, 0, 0, 1, 1, 1).castShadow = false;
  const own = lit.clone(),
    o = mk(own, LOCK_GLOW, g, 0, 0, 0, 1, 1, 1);
  own.userData = { merged: true, upTo: lit.userData.upTo }; // (gaat weg met dit model, zie disposeMerged in kit.ts)
  o.castShadow = o.receiveShadow = false;
  o.name = 'sluitingen';
}
/** Zoveel sluitingen (0 tot 9) van deze poort zijn aan. */
export function lightLocks(model: T3.Object3D, count: number): void {
  model.traverse(o => {
    if (o.name !== 'sluitingen') return;
    const shape = (o as T3.Mesh).geometry,
      upTo = shape.userData.upTo as number[];
    shape.setDrawRange(0, upTo[Math.min(LOCKS, Math.max(0, count))]);
  });
}

// ---- De draaiende binnenring ----

/** Zoveel hoger bouwen we de binnenring, zie turningRing. */
const LIFT = 5;
/** De binnenring draait langzaam (zie sync.ts: spin) en staat vol gloeiende tekens. */
export function turningRing(g: T3.Object3D): void {
  const oval = new T3.Group(),
    spin = new T3.Group(),
    // Samenvoegen maakt alles onder een halve tegel hoogte donkerder, alsof het een muur is. Dan zou de onderste helft
    // van het wiel donker zijn en ronddraaien. Daarom bouwen we het een stuk hoger, en zakt de groep weer evenveel.
    wheel = new T3.Group(),
    around: Frame = (u, v, w) => [u, v + LIFT, w],
    SIDES = detail ? 72 : 28;
  // (het wiel zelf is rond; de groep eromheen rekt het uit, zodat het ook onder het draaien in de ovale ring past)
  oval.position.y = RING.y;
  oval.scale.y = RING.tall;
  spin.userData.spin = -0.22;
  spin.userData.axis = 'z';
  wheel.position.y = -LIFT;
  const steel = joined('draairing' + SIDES, j => {
    const section: Outline = [
      [0.695, -0.04],
      [0.715, -0.062],
      [0.805, -0.062],
      [0.805, 0.062],
      [0.715, 0.062],
      [0.695, 0.04],
      [0.695, -0.04],
    ];
    hoop(j, section, SIDES, TONE.steel * 0.8, { standing: true, at: [0, LIFT, 0] });
  });
  mk(steel, mat(PANEL.white), wheel, 0, 0, 0, 1, 1, 1);
  const COUNT = detail ? 27 : 9;
  const studs = joined('draairingblokjes' + COUNT, j => {
    for (let k = 0; k < COUNT; k++) {
      const a = (k / COUNT) * TAU,
        half = 0.022,
        at = (t: number, r: number): [number, number] => [Math.cos(a + t) * r, Math.sin(a + t) * r];
      slab(j, around, [at(-half, 0.7), at(-half, 0.802), at(half, 0.802), at(half, 0.7)], -0.072, 0.072);
    }
  });
  mk(studs, mat(BRASS), wheel, 0, 0, 0, 1, 1, 1);
  mergeStatic(wheel);
  // Tussen de blokjes een onbekend schrift: streepjes en stippen in steeds een andere volgorde
  const letters = joined('draairingtekens' + COUNT, j => {
    for (let k = 0; k < COUNT; k++)
      for (const side of [1, -1])
        for (let n = 0; n < (detail ? 3 : 1); n++) {
          const a = ((k + 0.5 + (detail ? (n - 1) * 0.2 : 0)) / COUNT) * TAU,
            short = detail ? hash2(k, n, 57) : 0,
            [low, high] = short < 0.34 ? [0.725, 0.785] : short < 0.67 ? [0.725, 0.75] : [0.76, 0.785],
            half = detail ? 0.009 : 0.05,
            at = (t: number, r: number) => around(Math.cos(a + t) * r, Math.sin(a + t) * r, side * 0.065);
          const mark = [at(-half, low), at(-half, high), at(half, high), at(half, low)];
          face(j, side > 0 ? mark : mark.reverse());
        }
  });
  mk(letters, GATE_GLOW, wheel, 0, 0, 0, 1, 1, 1).castShadow = false;
  spin.add(wheel);
  oval.add(spin);
  g.add(oval);
}
