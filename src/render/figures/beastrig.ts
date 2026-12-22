// Het skelet van dieren op vier poten (paard, os, wolf en hond) en hoe ze staan, stappen, draven en rennen.
import { bakeClip, type ClipOptions } from './bake';
import { footPath, throughKeys, type KeyOf } from './motion';
import { bendJoint, boneTurn, onPlace, writeBone, type Place } from './pose';
import { BONE_SLOTS, mirror } from './rig';
import { NO_TURN, add, length, sub, turnBoth, turnOf, turned, unit, type V3 } from './vec';

/** De botten van een viervoeter. Links is +x, hij kijkt langs +z. */
export const BEAST = {
  /** Achterste en voorste helft van de romp: samen buigen ze de rug. */
  rump: 0,
  chest: 1,
  neck: 2,
  head: 3,
  jaw: 4,
  tail: 5,
  tailEnd: 6,
  /** Per poot: boven, onder en hoef. */
  foreL: 7,
  foreR: 10,
  hindL: 13,
  hindR: 16,
} as const;

/** Waar de gewrichten van een diersoort zitten als hij stilstaat (meters, linkerkant). */
export interface BeastFrame {
  /** Het buigpunt midden in de rug. */
  mid: V3;
  neck: V3;
  head: V3;
  jaw: V3;
  tail: V3;
  tailEnd: V3;
  /** Schouder, knie en het laatste gewricht boven de hoef; en hetzelfde voor de achterpoot. */
  fore: [V3, V3, V3];
  hind: [V3, V3, V3];
}

export const HORSE: BeastFrame = {
  mid: [0, 1.22, -0.05],
  neck: [0, 1.28, 0.56],
  head: [0, 1.93, 1.0],
  jaw: [0, 1.72, 1.06],
  tail: [0, 1.46, -0.86],
  tailEnd: [0, 1.08, -1.02],
  fore: [
    [0.155, 1.1, 0.47],
    [0.15, 0.53, 0.5],
    [0.15, 0.17, 0.49],
  ],
  hind: [
    [0.165, 1.18, -0.52],
    [0.155, 0.6, -0.76],
    [0.155, 0.18, -0.7],
  ],
};
export const OX: BeastFrame = {
  mid: [0, 1.02, -0.05],
  neck: [0, 1.14, 0.62],
  head: [0, 1.28, 0.98],
  jaw: [0, 1.12, 1.08],
  tail: [0, 1.3, -0.92],
  tailEnd: [0, 0.8, -0.98],
  fore: [
    [0.17, 0.92, 0.5],
    [0.165, 0.42, 0.52],
    [0.165, 0.14, 0.51],
  ],
  hind: [
    [0.18, 0.98, -0.6],
    [0.17, 0.5, -0.8],
    [0.17, 0.15, -0.74],
  ],
};
export const WOLF: BeastFrame = {
  mid: [0, 0.63, -0.03],
  neck: [0, 0.7, 0.33],
  head: [0, 0.86, 0.56],
  jaw: [0, 0.8, 0.64],
  tail: [0, 0.7, -0.5],
  tailEnd: [0, 0.5, -0.68],
  fore: [
    [0.085, 0.58, 0.27],
    [0.085, 0.3, 0.27],
    [0.085, 0.085, 0.28],
  ],
  hind: [
    [0.085, 0.6, -0.34],
    [0.085, 0.25, -0.5],
    [0.085, 0.085, -0.44],
  ],
};

/** Een houding van een dier. Afstanden in meters, hoeken in graden. */
export interface BeastStance {
  /** De romp: verschuiving, en draaiing [neus omlaag, naar links, overhellen]. */
  body: V3;
  turn: V3;
  /** Hoe de rug buigt (voorste helft tegenover de achterste). */
  spine: V3;
  neck: V3;
  head: V3;
  /** Bek open. */
  jaw: number;
  /** Staart: [omhoog, opzij, uiteinde omhoog]. */
  tail: V3;
  /** Elke poot: verschuiving vanaf de ruststand [opzij, hoogte, vooruit]. */
  footFL: V3;
  footFR: V3;
  footHL: V3;
  footHR: V3;
  /** Hoeven gekanteld (hiel omhoog = positief), in dezelfde volgorde. */
  soles: [number, number, number, number];
}
export const BEAST_STAND: BeastStance = {
  body: [0, 0, 0],
  turn: [0, 0, 0],
  spine: [0, 0, 0],
  neck: [0, 0, 0],
  head: [0, 0, 0],
  jaw: 0,
  tail: [0, 0, 0],
  footFL: [0, 0, 0],
  footFR: [0, 0, 0],
  footHL: [0, 0, 0],
  footHR: [0, 0, 0],
  soles: [0, 0, 0, 0],
};

/** Rekent een houding uit en schrijft de stand van alle botten weg (vanaf `offset`). */
export function solveBeast(f: BeastFrame, s: BeastStance, out: Float32Array, offset: number): void {
  for (let b = 0; b < BONE_SLOTS; b++) writeBone(out, offset, b, NO_TURN, [0, 0, 0]);
  const mid = add(f.mid, s.body),
    whole = turnOf(s.turn),
    half: V3 = [s.spine[0] / 2, s.spine[1] / 2, s.spine[2] / 2];
  const rump: Place = { at: mid, turn: turnBoth(whole, turnOf([-half[0], -half[1], -half[2]])) },
    chest: Place = { at: mid, turn: turnBoth(whole, turnOf(half)) };
  const hang = (on: Place, onRest: V3, rest: V3, angles: V3): Place => ({
    at: onPlace(on, sub(rest, onRest)),
    turn: turnBoth(on.turn, turnOf(angles)),
  });
  const neck = hang(chest, f.mid, f.neck, s.neck),
    head = hang(neck, f.neck, f.head, s.head),
    jaw = hang(head, f.head, f.jaw, [s.jaw, 0, 0]),
    tail = hang(rump, f.mid, f.tail, [s.tail[0], s.tail[1], 0]),
    tailEnd = hang(tail, f.tail, f.tailEnd, [s.tail[2], s.tail[1], 0]);
  writeBone(out, offset, BEAST.rump, rump.turn, rump.at, f.mid);
  writeBone(out, offset, BEAST.chest, chest.turn, chest.at, f.mid);
  writeBone(out, offset, BEAST.neck, neck.turn, neck.at, f.neck);
  writeBone(out, offset, BEAST.head, head.turn, head.at, f.head);
  writeBone(out, offset, BEAST.jaw, jaw.turn, jaw.at, f.jaw);
  writeBone(out, offset, BEAST.tail, tail.turn, tail.at, f.tail);
  writeBone(out, offset, BEAST.tailEnd, tailEnd.turn, tailEnd.at, f.tailEnd);
  const leg = (bone: number, joints: [V3, V3, V3], on: Place, foot: V3, sole: number, knee: 1 | -1) => {
    const [top, middle, end] = joints,
      from = onPlace(on, sub(top, f.mid)),
      hoof = turnOf([sole, 0, 0]),
      // (de hoef kantelt om de teen, zodat die op zijn plek op de grond blijft)
      toe: V3 = [0, -end[1], end[1] * 0.75],
      target = add(add(end, foot), sub(toe, turned(hoof, toe))),
      pole: V3 = [0, 0, knee],
      bent = bendJoint(from, target, length(sub(middle, top)), length(sub(end, middle)), pole),
      restHinge: V3 = [knee, 0, 0];
    writeBone(
      out,
      offset,
      bone,
      boneTurn(unit(sub(bent.mid, from)), bent.hinge, unit(sub(middle, top)), restHinge),
      from,
      top,
    );
    writeBone(
      out,
      offset,
      bone + 1,
      boneTurn(unit(sub(bent.end, bent.mid)), bent.hinge, unit(sub(end, middle)), restHinge),
      bent.mid,
      middle,
    );
    writeBone(out, offset, bone + 2, hoof, bent.end, end);
  };
  const other = (joints: [V3, V3, V3]): [V3, V3, V3] => [
    mirror(joints[0]),
    mirror(joints[1]),
    mirror(joints[2]),
  ];
  // De voorknie knikt naar voren, de hak van de achterpoot naar achteren
  leg(BEAST.foreL, f.fore, chest, s.footFL, s.soles[0], 1);
  leg(BEAST.foreR, other(f.fore), chest, s.footFR, s.soles[1], 1);
  leg(BEAST.hindL, f.hind, rump, s.footHL, s.soles[2], -1);
  leg(BEAST.hindR, other(f.hind), rump, s.footHR, s.soles[3], -1);
}

/** Hoe een dier loopt. */
interface BeastGait {
  /** Hoe ver hij komt in één ronde van alle vier de poten (meters), en hoe lang elke poot op de grond staat. */
  stride: number;
  contact: number;
  lift: number;
  /** Wanneer elke poot neerkomt (0..1): linksvoor, rechtsvoor, linksachter, rechtsachter. */
  land: [number, number, number, number];
  /** Op en neer: hoe ver, hoe vaak per ronde en wanneer het hoogst. */
  bounce: number;
  times: number;
  top: number;
  /** Wippen van voor naar achter, en krommen van de rug (galop). */
  pitch: number;
  bend: number;
  crouch: number;
  neck: number;
  nod: number;
  tail: number;
  sway: number;
}
const TAU = Math.PI * 2;
const frac = (x: number) => x - Math.floor(x);

/** De houding op moment t van een pas. */
function beastStep(g: BeastGait, t: number): BeastStance {
  const feet = g.land.map(at => {
    const path = {
      stride: g.stride,
      contact: g.contact,
      ahead: (g.stride * g.contact) / 2,
      lift: g.lift,
      kick: 70,
      toes: 4,
      push: 34,
    };
    return footPath(path, frac(t - at));
  });
  const rise = Math.cos(TAU * g.times * (t - g.top)),
    rock = -Math.cos(TAU * (t - g.land[2] - 0.12)),
    // (zwaaien met het achterlijf: naar de kant van de poot die op de grond staat)
    side = Math.sin(TAU * (t - g.land[2]));
  const foot = (i: number): V3 => [0, feet[i].y, feet[i].z];
  return {
    ...BEAST_STAND,
    body: [side * g.sway, g.bounce * rise - g.crouch, 0],
    turn: [g.pitch * rock, 0, side * g.sway * 60],
    spine: [g.bend * Math.cos(TAU * (t - g.top + 0.5)), side * g.sway * 90, 0],
    neck: [g.neck - g.pitch * rock * 0.8 + g.nod * Math.cos(TAU * g.times * (t - g.top) + 0.6), 0, 0],
    head: [-g.neck * 0.45 - g.nod * 0.5 * rise, 0, 0],
    tail: [g.tail, side * 7, g.tail * 0.35 + 4 * rise],
    footFL: foot(0),
    footFR: foot(1),
    footHL: foot(2),
    footHR: foot(3),
    soles: [feet[0].tilt, feet[1].tilt, feet[2].tilt, feet[3].tilt],
  };
}

const STEP: BeastGait = {
  stride: 1.8,
  contact: 0.62,
  lift: 0.12,
  land: [0.25, 0.75, 0, 0.5],
  bounce: 0.012,
  times: 2,
  top: 0.1,
  pitch: 0.6,
  bend: 0,
  crouch: 0.015,
  neck: 4,
  nod: 3,
  tail: 3,
  sway: 0.015,
};
const TROT: BeastGait = {
  ...STEP,
  stride: 3.0,
  contact: 0.4,
  lift: 0.2,
  land: [0, 0.5, 0.5, 0],
  bounce: 0.035,
  top: 0.45,
  pitch: 0.8,
  crouch: 0.03,
  neck: -3,
  nod: 2,
  tail: 14,
  sway: 0.006,
};
const GALLOP: BeastGait = {
  ...STEP,
  stride: 5.4,
  contact: 0.2,
  lift: 0.34,
  land: [0.36, 0.48, 0, 0.12],
  bounce: 0.055,
  times: 1,
  top: 0.84,
  pitch: 5.5,
  bend: 6,
  crouch: 0.06,
  neck: 10,
  nod: 5,
  tail: 42,
  sway: 0,
};

const bakeBeast = (f: BeastFrame, name: string, o: ClipOptions, stance: (t: number) => BeastStance): void => {
  bakeClip(name, o, (t, out, offset) => solveBeast(f, stance(t), out, offset));
};
const keyed = (keys: KeyOf<BeastStance>[], loop = true) => throughKeys(keys, BEAST_STAND, loop);

/** Alle bewegingen van dieren (één keer, bij het starten). */
export function bakeBeastClips(): void {
  // ---- Paard ----
  bakeBeast(HORSE, 'horseWalk', { stride: STEP.stride }, t => beastStep(STEP, t));
  bakeBeast(HORSE, 'horseTrot', { stride: TROT.stride }, t => beastStep(TROT, t));
  bakeBeast(HORSE, 'horseGallop', { stride: GALLOP.stride }, t => beastStep(GALLOP, t));
  bakeBeast(
    HORSE,
    'horseStand',
    { steps: 40, seconds: 12 },
    keyed([
      { t: 0, s: { tail: [0, 6, 0] } },
      { t: 0.08, s: { tail: [4, -10, 6], neck: [3, 4, 0] } },
      { t: 0.16, s: { tail: [0, 8, 0], neck: [5, 8, 0], head: [6, 6, 0] } },
      { t: 0.3, s: { neck: [16, 6, 0], head: [2, 0, 0], body: [0.02, -0.01, 0], footHL: [0, 0.03, 0.04] } },
      { t: 0.42, s: { neck: [2, -6, 0], head: [-8, 0, 0], body: [0.02, -0.01, 0], footHL: [0, 0.03, 0.04] } },
      { t: 0.47, s: { neck: [-3, -6, 0], head: [9, 0, 0], tail: [6, -12, 8] } },
      { t: 0.52, s: { neck: [3, -6, 0], head: [-6, 0, 0], tail: [0, 10, 0] } },
      { t: 0.7, s: { neck: [6, -12, 0], head: [4, -8, 0], body: [-0.02, -0.01, 0] } },
      // (met een voorhoef krabben)
      { t: 0.78, s: { neck: [9, -4, 0], footFR: [0, 0.16, 0.14], soles: [0, 40, 0, 0] } },
      { t: 0.83, s: { neck: [9, -4, 0], footFR: [0, 0, 0.12] } },
      { t: 0.88, s: { neck: [7, -2, 0], footFR: [0, 0, -0.06] } },
    ]),
  );
  // Grazen: kop omlaag, af en toe een stap opzij met de voorpoot
  bakeBeast(
    HORSE,
    'horseGraze',
    { steps: 32, seconds: 9 },
    keyed([
      { t: 0, s: { neck: [88, 4, 0], head: [-34, 0, 0], footFL: [0, 0, 0.18], footFR: [0, 0, -0.08] } },
      { t: 0.2, s: { neck: [92, 10, 0], head: [-26, 0, 0], jaw: 8, footFL: [0, 0, 0.18] } },
      { t: 0.4, s: { neck: [89, 14, 0], head: [-38, 0, 0], footFL: [0, 0, 0.18], tail: [2, 12, 0] } },
      {
        t: 0.6,
        s: { neck: [93, -4, 0], head: [-28, 0, 0], jaw: 8, footFL: [0, 0, 0.18], tail: [0, -10, 4] },
      },
      { t: 0.8, s: { neck: [88, -10, 0], head: [-36, 0, 0], footFL: [0, 0, 0.18] } },
    ]),
  );
  // In gevecht: dribbelen en even steigeren. De klap valt op t = 0 (zie fightclips.ts).
  const rearUp: Partial<BeastStance> = {
    turn: [-20, 0, 0],
    body: [0, 0.1, -0.12],
    neck: [-10, 0, 0],
    head: [16, 0, 0],
    footFL: [0, 0.62, 0.24],
    footFR: [0, 0.46, 0.3],
    footHL: [0.02, 0, 0.1],
    footHR: [-0.02, 0, -0.02],
    soles: [58, 46, 0, 0],
    tail: [26, 0, 10],
  };
  bakeBeast(
    HORSE,
    'horseFight',
    { steps: 32, seconds: 1.1 },
    keyed([
      { t: 0, s: { turn: [2, 0, 0], neck: [10, 0, 0], body: [0, -0.02, 0.05] } },
      { t: 0.2, s: { turn: [0, 4, 0], neck: [2, 8, 0], footFR: [0, 0.12, 0.08], tail: [12, 12, 0] } },
      { t: 0.4, s: { turn: [-3, -3, 0], neck: [-4, -6, 0], footFL: [0, 0.14, 0.1], tail: [14, -14, 0] } },
      { t: 0.72, s: rearUp },
      { t: 0.86, s: { ...rearUp, turn: [-16, 0, 0], footFL: [0, 0.5, 0.34], footFR: [0, 0.5, 0.2] } },
    ]),
  );
  // Hetzelfde zonder steigeren: de meeste klappen
  bakeBeast(
    HORSE,
    'horseDance',
    { steps: 24, seconds: 1.1 },
    keyed([
      { t: 0, s: { turn: [2, 0, 0], neck: [10, 0, 0], body: [0, -0.02, 0.05] } },
      { t: 0.25, s: { turn: [0, 5, 0], neck: [2, 10, 0], footFR: [0, 0.14, 0.08], tail: [12, 12, 0] } },
      { t: 0.5, s: { turn: [-3, -3, 0], neck: [-6, -4, 0], footFL: [0, 0.16, 0.1], tail: [14, -14, 0] } },
      { t: 0.75, s: { turn: [-1, -4, 0], neck: [4, -10, 0], footHR: [0, 0.1, 0.06], tail: [10, 8, 0] } },
    ]),
  );
  // Neervallen op zijn zij
  const onSide: Partial<BeastStance> = {
    body: [-0.5, -0.88, 0.1],
    turn: [0, 0, 84],
    neck: [22, -10, 0],
    head: [-16, 0, 0],
    tail: [4, 10, 10],
    footFL: [0.42, 0.44, 0.25],
    footFR: [0.72, 0.05, 0.1],
    footHL: [0.4, 0.44, -0.2],
    footHR: [0.72, 0.05, -0.04],
    soles: [20, 20, 30, 30],
  };
  bakeBeast(
    HORSE,
    'horseFall',
    { steps: 24, seconds: 0.95, loop: false },
    keyed(
      [
        { t: 0, s: {} },
        {
          t: 0.3,
          s: { turn: [14, 0, 14], body: [-0.1, -0.24, 0.1], neck: [24, 0, 0], footFL: [0, 0, -0.3] },
        },
        { t: 0.78, ease: 'hit', s: onSide },
        { t: 0.88, s: { ...onSide, neck: [12, -8, 0] } },
        { t: 1, s: onSide },
      ],
      false,
    ),
  );

  // ---- Os ----
  bakeBeast(OX, 'oxWalk', { stride: 1.5 }, t =>
    beastStep({ ...STEP, stride: 1.5, contact: 0.66, lift: 0.09, neck: 5, nod: 4, sway: 0.02 }, t),
  );
  // (op een drafje voor een kar)
  bakeBeast(OX, 'oxTrot', { stride: 2.3 }, t =>
    beastStep({ ...TROT, stride: 2.3, contact: 0.44, lift: 0.14, bounce: 0.03, neck: 4, nod: 5, tail: 8 }, t),
  );
  bakeBeast(
    OX,
    'oxStand',
    { steps: 32, seconds: 12 },
    keyed([
      { t: 0, s: { tail: [0, 8, 0], neck: [4, 0, 0] } },
      { t: 0.15, s: { tail: [10, -16, 14], neck: [6, 8, 0], jaw: 6 } },
      { t: 0.25, s: { tail: [0, 14, 0], neck: [6, 10, 0], jaw: 0 } },
      { t: 0.35, s: { neck: [6, 10, 0], jaw: 6 } },
      { t: 0.45, s: { neck: [5, 6, 0], jaw: 0 } },
      { t: 0.6, s: { neck: [14, -8, 0], head: [6, 0, 0], tail: [0, -8, 0] } },
      { t: 0.8, s: { neck: [2, -10, 0], head: [-4, 0, 0], jaw: 5 } },
    ]),
  );
  bakeBeast(
    OX,
    'oxGraze',
    { steps: 24, seconds: 8 },
    keyed([
      { t: 0, s: { neck: [52, 4, 0], head: [-8, 0, 0], footFL: [0, 0, 0.14] } },
      { t: 0.3, s: { neck: [55, 12, 0], head: [-4, 0, 0], jaw: 7, footFL: [0, 0, 0.14], tail: [2, 12, 0] } },
      { t: 0.6, s: { neck: [52, -6, 0], head: [-10, 0, 0], footFL: [0, 0, 0.14], tail: [6, -14, 8] } },
      { t: 0.8, s: { neck: [55, -10, 0], head: [-4, 0, 0], jaw: 7, footFL: [0, 0, 0.14] } },
    ]),
  );

  // ---- Wolf (en hond) ----
  bakeBeast(WOLF, 'wolfWalk', { stride: 0.95 }, t =>
    beastStep({ ...STEP, stride: 0.95, lift: 0.07, neck: 14, nod: 2, crouch: 0.02, tail: 4 }, t),
  );
  bakeBeast(WOLF, 'wolfTrot', { stride: 1.5 }, t =>
    beastStep({ ...TROT, stride: 1.5, lift: 0.1, bounce: 0.015, neck: 12, crouch: 0.03, tail: 10 }, t),
  );
  bakeBeast(WOLF, 'wolfRun', { stride: 2.7 }, t =>
    beastStep(
      {
        ...GALLOP,
        stride: 2.7,
        contact: 0.18,
        lift: 0.16,
        bounce: 0.04,
        bend: 26,
        pitch: 6,
        neck: 18,
        tail: 34,
      },
      t,
    ),
  );
  bakeBeast(
    WOLF,
    'wolfStand',
    { steps: 32, seconds: 8 },
    keyed([
      { t: 0, s: { neck: [4, 0, 0], tail: [0, 6, 0] } },
      { t: 0.2, s: { neck: [0, 26, 0], head: [-4, 8, 0], tail: [4, -8, 0] } },
      { t: 0.4, s: { neck: [6, 20, 0], tail: [0, 10, 0] } },
      { t: 0.55, s: { neck: [34, 0, 0], head: [-14, 0, 0], tail: [6, -10, 0] } },
      { t: 0.68, s: { neck: [38, -8, 0], head: [-12, 0, 0], tail: [6, 8, 0] } },
      { t: 0.85, s: { neck: [2, -24, 0], head: [-4, -8, 0], tail: [0, -6, 0] } },
    ]),
  );
  // Een schaap (zelfde geraamte): door de voorpoten gezakt, met de kop in het gras
  bakeBeast(
    WOLF,
    'sheepGraze',
    { steps: 24, seconds: 7 },
    keyed([
      { t: 0, s: { turn: [7, 0, 0], neck: [66, 4, 0], head: [2, 0, 0] } },
      { t: 0.25, s: { turn: [7, 0, 0], neck: [70, 12, 0], head: [6, 0, 0], tail: [6, 14, 0] } },
      { t: 0.5, s: { turn: [7, 0, 0], neck: [66, -4, 0], head: [2, 0, 0], tail: [0, -10, 0] } },
      { t: 0.75, s: { turn: [7, 0, 0], neck: [70, -14, 0], head: [6, 0, 0] } },
    ]),
  );
  // Bijten: uitvallen op t = 0, dan terug en grommen met de kop laag
  const lurk: Partial<BeastStance> = {
    body: [0, -0.07, -0.07],
    turn: [5, 0, 0],
    neck: [24, 0, 0],
    head: [-20, 0, 0],
    jaw: 10,
    tail: [12, 0, 0],
  };
  const bite: Partial<BeastStance> = {
    body: [0, 0.03, 0.2],
    turn: [-9, 0, 0],
    neck: [12, 0, 6],
    head: [-10, 0, 0],
    jaw: 4,
    footFL: [0, 0.14, 0.24],
    footFR: [0, 0.07, 0.18],
    soles: [30, 24, 20, 20],
    tail: [26, 0, 6],
  };
  bakeBeast(
    WOLF,
    'wolfFight',
    { steps: 32, seconds: 1 },
    keyed([
      { t: 0, ease: 'hit', s: bite },
      { t: 0.1, s: { ...bite, neck: [16, 16, 12], jaw: 0 } },
      { t: 0.2, s: { ...bite, neck: [16, -16, -12], jaw: 0, body: [0, 0, 0.12] } },
      { t: 0.42, s: { ...lurk, turn: [5, 6, 0] } },
      { t: 0.65, s: { ...lurk, turn: [5, -5, 0], jaw: 16 } },
      { t: 0.86, s: { ...lurk, body: [0, -0.11, -0.12], jaw: 30 } },
    ]),
  );
  const wolfDown: Partial<BeastStance> = {
    body: [-0.25, -0.5, 0.05],
    turn: [0, 0, 84],
    neck: [16, -8, 0],
    footFL: [0.18, 0.18, 0.12],
    footFR: [0.32, 0.02, 0.05],
    footHL: [0.16, 0.18, -0.1],
    footHR: [0.32, 0.02, 0],
    soles: [20, 20, 30, 30],
  };
  bakeBeast(
    WOLF,
    'wolfFall',
    { steps: 20, seconds: 0.7, loop: false },
    keyed(
      [
        { t: 0, s: {} },
        { t: 0.3, s: { turn: [12, 0, 16], body: [-0.05, -0.14, 0.05], neck: [20, 0, 0] } },
        { t: 0.8, ease: 'hit', s: wolfDown },
        { t: 1, s: wolfDown },
      ],
      false,
    ),
  );
}
