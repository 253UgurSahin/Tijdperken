// Bewegingen van ruiters, menners en de bemanning van geschut.
import { humanClip } from './bake';
import { WALK, stepStance } from './motion';
import { breathe, keyed, lean, wave } from './moves';
import { STAND, type Holding, type Stance } from './pose';
import type { V3 } from './vec';

/** Zo veel hoger dan staand zit een ruiter in het zadel (meters). */
const SEAT = 0.655;

/** Schrijlings in het zadel, voeten in de stijgbeugels, linkerhand aan de teugels. (Handen tellen vanaf de borst.) */
const SEATED: Partial<Stance> = {
  hips: [0, SEAT, -0.04],
  hipsTurn: [2, 0, 0],
  spine: [3, 0, 0],
  head: [3, 0, 0],
  footL: [0.355, 0.86, 0.1],
  footR: [-0.355, 0.86, 0.1],
  soleL: [-10, 14],
  soleR: [-10, 14],
  kneeL: 26,
  kneeR: 26,
  reachL: 1,
  handL: [0.05, 1.03, 0.3],
  elbowL: 24,
  palmL: 60,
  cloak: [16, 0],
};

/** Hoe een wapen te paard gebruikt wordt. Een klap valt op t = 0 en t = 0.5 (zie fightclips.ts). */
interface RideFamily {
  held: Holding;
  guard: Partial<Stance>;
  /** Vlak voor de vijand, in volle vaart. */
  charge: Partial<Stance>;
  fight: Parameters<typeof keyed>[0];
}
export type RideWeapon = 'lance' | 'sabre';

const SHIELD: Partial<Stance> = {
  reachL: 0,
  holdL: 1,
  gripL: 0,
  other: [0.31, 1.06, 0.2],
  otherUp: [0.02, 1, 0.12],
  otherFace: [0.9, 0, 0.5],
  elbowL: 30,
};
const FAMILIES: Record<RideWeapon, RideFamily> = {
  lance: {
    held: { leftOn: 'other', toolOnChest: true, otherOnChest: true, handsOnChest: true },
    guard: {
      ...SHIELD,
      holdR: 1,
      tool: [-0.34, 0.98, 0.18],
      toolUp: [-0.06, 1, 0.04],
      elbowR: 16,
    },
    charge: {
      ...SHIELD,
      hipsTurn: [8, 6, 0],
      spine: [14, 8, 0],
      head: [2, 0, 0],
      holdR: 1,
      tool: [-0.24, 1.08, 0.12],
      toolUp: [0.13, -0.03, 1],
      elbowR: 34,
    },
    fight: [
      {
        t: 0,
        ease: 'hit',
        s: {
          hipsTurn: [10, 14, 0],
          spine: [16, 16, 0],
          tool: [-0.14, 1.2, 0.5],
          toolUp: [0.1, -0.2, 1],
        },
      },
      { t: 0.12, ease: 'settle', s: { tool: [-0.22, 1.16, 0.18], toolUp: [0.12, -0.08, 1] } },
      { t: 0.32, s: { hipsTurn: [0, -8, 0], tool: [-0.28, 1.2, -0.06], toolUp: [0.12, 0.02, 1] } },
      {
        t: 0.5,
        ease: 'hit',
        s: {
          hipsTurn: [12, 16, 0],
          spine: [18, 14, 0],
          tool: [-0.18, 1.32, 0.46],
          toolUp: [0.02, -0.42, 1],
        },
      },
      { t: 0.62, ease: 'settle', s: { tool: [-0.24, 1.26, 0.14], toolUp: [0.08, -0.2, 1] } },
      { t: 0.85, s: { hipsTurn: [-2, -10, 0], tool: [-0.28, 1.16, -0.1], toolUp: [0.12, -0.02, 1] } },
    ],
  },
  sabre: {
    held: { toolOnChest: true, handsOnChest: true },
    guard: {
      holdR: 1,
      tool: [-0.27, 1.06, 0.22],
      toolUp: [-0.1, 0.94, -0.3],
      toolFace: [0, 0.3, 1],
      elbowR: 14,
    },
    charge: {
      hipsTurn: [10, 4, 0],
      spine: [16, 4, 0],
      head: [-4, 0, 0],
      holdR: 1,
      tool: [-0.24, 1.42, 0.42],
      toolUp: [0.06, 0.42, 1],
      toolFace: [0, -1, 0.4],
      elbowR: 50,
    },
    fight: [
      // Rechts omlaag houwen, dan met de rug van de hand terug
      {
        t: 0,
        ease: 'hit',
        s: {
          hipsTurn: [6, 8, 8],
          spine: [14, 14, 10],
          tool: [-0.44, 0.98, 0.36],
          toolUp: [-0.35, -0.5, 0.8],
          toolFace: [0, -0.8, -0.5],
        },
      },
      {
        t: 0.14,
        ease: 'settle',
        s: { tool: [-0.42, 0.88, 0.08], toolUp: [-0.4, -0.7, -0.4], toolFace: [0, -0.4, -1] },
      },
      {
        t: 0.36,
        s: {
          hipsTurn: [0, 12, 0],
          tool: [0.02, 1.5, 0.22],
          toolUp: [0.6, 0.7, -0.4],
          toolFace: [-1, 0, 0.3],
        },
      },
      {
        t: 0.5,
        ease: 'hit',
        s: {
          hipsTurn: [4, -10, 4],
          spine: [10, -12, 6],
          tool: [-0.42, 1.24, 0.42],
          toolUp: [-0.75, 0.05, 0.8],
          toolFace: [-0.8, 0, -0.6],
        },
      },
      {
        t: 0.64,
        ease: 'settle',
        s: { tool: [-0.48, 1.3, 0.1], toolUp: [-0.85, 0.3, -0.2], toolFace: [-0.2, 0, -1] },
      },
      {
        t: 0.86,
        s: {
          hipsTurn: [-6, -8, 0],
          spine: [-4, -8, 0],
          tool: [-0.24, 1.72, -0.04],
          toolUp: [-0.1, 0.6, -0.9],
          toolFace: [0, 0.9, 0.5],
          elbowR: 60,
        },
      },
    ],
  },
};

/** Alles voor ruiters: 'lanceGuard', 'lanceRide', 'lanceCharge', 'lanceFight', en hetzelfde voor 'sabre'. */
export function bakeRideClips(): void {
  for (const name of Object.keys(FAMILIES) as RideWeapon[]) {
    const f = FAMILIES[name],
      base = { ...SEATED, ...f.guard };
    const guard = keyed(
      [
        { t: 0, s: { head: [3, 4, 0] } },
        { t: 0.25, s: { head: [1, 32, 0], spine: [3, 6, 0] } },
        { t: 0.45, s: { head: [6, 6, 0], spine: [5, 0, 0] } },
        { t: 0.7, s: { head: [0, -34, 0], spine: [2, -8, 0] } },
      ],
      base,
    );
    humanClip(name + 'Guard', { steps: 32, seconds: 10 }, f.held, t => breathe(guard(t), t, 4));
    // In de maat van het paard mee: bij elke pas even inzakken en opveren
    const riding = (more: Partial<Stance>, times: number, deep: number) => (t: number) => {
      const s: Stance = { ...STAND, ...SEATED, ...more },
        b = wave(t, times);
      return {
        ...s,
        spine: [s.spine[0] + b * deep, s.spine[1], s.spine[2]] as V3,
        head: [s.head[0] - b * deep * 0.5, s.head[1], s.head[2]] as V3,
      };
    };
    humanClip(name + 'Ride', { steps: 16 }, f.held, riding(f.guard, 2, 2.5));
    humanClip(
      name + 'Gallop',
      { steps: 16 },
      f.held,
      riding({ ...f.guard, hipsTurn: [8, 0, 0], spine: [12, 0, 0], cloak: [46, 0] }, 1, 5),
    );
    humanClip(name + 'Charge', { steps: 16 }, f.held, riding({ ...f.charge, cloak: [52, 0] }, 1, 4));
    humanClip(
      name + 'Fight',
      { steps: 36 },
      f.held,
      keyed(f.fight, { ...base, ...f.charge, spine: [6, 0, 0] }),
    );
  }
  driving();
  crew();
}

/** Een menner: staand op een strijdwagen of zittend op de bok, met de teugels in beide handen. */
function driving(): void {
  const reins: Partial<Stance> = {
    reachL: 1,
    reachR: 1,
    handL: [0.1, 1.12, 0.42],
    handR: [-0.1, 1.12, 0.42],
    palmL: 40,
    palmR: 40,
  };
  const stand = keyed(
    [
      { t: 0, s: {} },
      { t: 0.5, s: { spine: [7, 0, 0], handL: [0.1, 1.16, 0.38], handR: [-0.1, 1.16, 0.38] } },
    ],
    { ...reins, hips: [0, -0.05, 0], spine: [4, 0, 0], footL: [0.15, 0, 0.12], footR: [-0.15, 0, -0.1] },
  );
  humanClip('drive', { steps: 16, seconds: 1.4 }, {}, stand);
  // Zitten: de bank is een halve meter hoog
  const down = -0.42,
    seat: Partial<Stance> = {
      hips: [0, down, 0],
      spine: [10, 0, 0],
      head: [2, 0, 0],
      footL: [0.14, 0, 0.46],
      footR: [-0.14, 0, 0.46],
      kneeL: 10,
      kneeR: 10,
      reachL: 1,
      reachR: 1,
      handL: [0.09, 0.82, 0.42],
      handR: [-0.09, 0.82, 0.42],
      palmL: 40,
      palmR: 40,
    };
  const sit = keyed(
    [
      { t: 0, s: {} },
      { t: 0.25, s: { head: [2, 24, 0] } },
      { t: 0.4, s: { head: [2, 4, 0], handL: [0.09, 0.88, 0.36], handR: [-0.09, 0.88, 0.36] } },
      { t: 0.7, s: { head: [0, -26, 0] } },
    ],
    seat,
  );
  humanClip('driveSit', { steps: 24, seconds: 8 }, {}, sit);
}

/** Bemanning van een kanon of trebuchet. Hun beweging loopt gelijk met het herladen: het schot valt op t = 0. */
function crew(): void {
  const covers: Partial<Stance> = {
      hips: [0, -0.1, 0],
      spine: [16, 0, 0],
      head: [14, 0, 0],
      reachL: 1,
      reachR: 1,
      handL: [0.13, 1.6, 0.06],
      handR: [-0.13, 1.6, 0.06],
      elbowL: 70,
      elbowR: 70,
    },
    ram = (far: number): Partial<Stance> => ({
      hips: [0, -0.1, 0.06 + far * 0.14],
      hipsTurn: [6, 0, 0],
      spine: [10 + far * 16, 0, 0],
      footL: [0.13, 0, 0.3],
      footR: [-0.14, 0, -0.26],
      holdR: 1,
      holdL: 1,
      gripL: 0.42,
      tool: [-0.12, 1.06, 0.08 + far * 0.38],
      toolUp: [0.02, 0.02, 1],
    });
  const off: Partial<Stance> = { toolSize: 0 };
  // De lader: oren dicht bij het schot, dan de lading aanstampen
  const loader = keyed([
    { t: 0, s: { ...covers, ...off } },
    { t: 0.12, s: { ...covers, ...off } },
    { t: 0.22, s: { ...lean(1), ...off } },
    { t: 0.26, ease: 'even', s: { ...ram(0) } },
    { t: 0.36, s: ram(1) },
    { t: 0.44, s: ram(0.1) },
    { t: 0.54, s: ram(1) },
    { t: 0.62, s: ram(0) },
    { t: 0.66, ease: 'even', s: { ...lean(1), ...off } },
    { t: 0.8, s: { ...lean(-1), ...off } },
    { t: 0.92, s: { ...covers, ...off } },
  ]);
  humanClip('crewLoad', { steps: 48 }, { leftOn: 'tool' }, loader);
  // De kanonnier: steekt de lont in het kruit, richt en wacht
  const light = (up: number): Partial<Stance> => ({
    footL: [0.14, 0, 0.2],
    footR: [-0.12, 0, -0.18],
    hips: [0, -0.06, 0.03],
    holdR: 1,
    tool: [-0.2, 1.05 + up * 0.35, 0.36 - up * 0.1],
    toolUp: [0.3, -0.25 + up * 1.2, 1 - up * 0.6],
    elbowR: 30,
  });
  const gunner = keyed([
    { t: 0, ease: 'hit', s: { ...light(0), spine: [10, 0, 0] } },
    { t: 0.08, ease: 'settle', s: { ...light(0.9), spine: [-6, 0, 0], hips: [0, -0.05, -0.08] } },
    { t: 0.3, s: { ...light(0.7), head: [4, 20, 0] } },
    { t: 0.55, s: { ...light(0.6), spine: [26, 0, 0], hips: [0, -0.2, 0], head: [-6, 0, 0] } },
    { t: 0.75, s: { ...light(0.6), spine: [24, 0, 0], hips: [0, -0.2, 0], head: [-6, 0, 0] } },
    { t: 0.9, s: light(0.8) },
  ]);
  humanClip('crewFire', { steps: 48 }, {}, gunner);
  // Aan de lier van een trebuchet draaien
  humanClip('crewWind', { steps: 24, seconds: 1.3 }, {}, t => {
    const a = t * Math.PI * 2,
      y = 0.98 + 0.2 * Math.cos(a),
      z = 0.42 + 0.2 * Math.sin(a);
    return {
      ...STAND,
      hips: [0, -0.1 + 0.05 * Math.cos(a), 0],
      spine: [20 - 9 * Math.cos(a), 0, 0],
      footL: [0.14, 0, 0.22],
      footR: [-0.14, 0, -0.16],
      reachL: 1,
      reachR: 1,
      handL: [0.1, y, z],
      handR: [-0.1, y, z],
      elbowL: 40,
      elbowR: 40,
      toolSize: 0,
    };
  });
  // De balk van een stormram: meezwaaien, en bij de klap naar voren gooien
  const heave = keyed(
    [
      {
        t: 0,
        ease: 'hit',
        s: { hips: [0, -0.13, 0.14], spine: [32, 0, 0], handL: [0.2, 1.0, 0.62], handR: [-0.2, 1.0, 0.62] },
      },
      { t: 0.12, ease: 'settle', s: { hips: [0, -0.1, 0.1], spine: [26, 0, 0] } },
      { t: 0.4, s: {} },
      {
        t: 0.82,
        s: {
          hips: [0, -0.12, -0.12],
          spine: [6, 0, 0],
          head: [-6, 0, 0],
          handL: [0.2, 1.06, 0.36],
          handR: [-0.2, 1.06, 0.36],
        },
      },
    ],
    {
      hips: [0, -0.07, 0],
      spine: [18, 0, 0],
      footL: [0.15, 0, 0.3],
      footR: [-0.15, 0, -0.3],
      reachL: 1,
      reachR: 1,
      handL: [0.2, 1.02, 0.52],
      handR: [-0.2, 1.02, 0.52],
      elbowL: 40,
      elbowR: 40,
      toolSize: 0,
    },
  );
  humanClip('crewRam', { steps: 40 }, {}, heave);
  // Rustig bij het geschut staan
  const wait = keyed([
    { t: 0, s: lean(1, { head: [3, 10, 0] }) },
    { t: 0.4, s: lean(1, { head: [0, -24, 0] }) },
    { t: 0.6, s: lean(-1, { head: [4, 0, 0] }) },
    { t: 0.85, s: lean(-1, { head: [0, 26, 0] }) },
  ]);
  humanClip('crewWait', { steps: 28, seconds: 9 }, {}, t => ({ ...breathe(wait(t), t, 4), toolSize: 0 }));
  // Duwen
  humanClip('crewPush', { stride: WALK.stride }, {}, t => ({
    ...stepStance({ ...WALK, lean: 14, twist: 2, crouch: 0.09 }, t),
    spine: [24, 0, 0],
    head: [2, 0, 0],
    reachL: 1,
    reachR: 1,
    handL: [0.2, 1.02, 0.52],
    handR: [-0.2, 1.02, 0.52],
    elbowL: 40,
    elbowR: 40,
    toolSize: 0,
  }));
}
