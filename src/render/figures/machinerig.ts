// De bewegende delen van wagens, geschut en machines: wielen, lopen, werparmen en rotoren, en hoe ze bewegen.
import { bakeClip, type ClipOptions } from './bake';
import { throughKeys } from './motion';
import { onPlace, writeBone, type Place } from './pose';
import { BONE_SLOTS } from './rig';
import { NO_TURN, add, sub, turnAround, turnBoth, turnOf, type Rot, type V3 } from './vec';

/** De botten van een machine. Hij kijkt langs +z; een as met wielen is één bot (links en rechts draaien samen). */
export const MACHINE = {
  body: 0,
  /** De assen, van voor naar achter (hoogstens acht). */
  axle: 1,
  /** De loop, die terugslaat bij een schot. */
  gun: 9,
  /** Trebuchet: werparm, tegengewicht, slinger, steen en lier. */
  arm: 10,
  weight: 11,
  sling: 12,
  stone: 13,
  winch: 14,
  /** Rotoren van een drone (hoogstens zes). */
  rotor: 15,
} as const;

const AXIS: V3 = [1, 0, 0];

/** Een los deel in een houding: waar het draaipunt zit, en hoe het gedraaid en verschoven is. */
interface Moving {
  bone: number;
  pivot: V3;
  turn?: Rot;
  shift?: V3;
  size?: number;
  /** Zit vast aan een ander deel dat eerder in de rij staat (anders aan de romp). */
  on?: number;
  /** Blijft recht hangen, hoe het deel eraan ook draait (een tegengewicht). */
  hangs?: boolean;
}
interface MachineStance {
  shift?: V3;
  /** [neus omlaag, naar links, overhellen] in graden, om het midden op de grond. */
  turn?: V3;
  parts: Moving[];
}

function solveMachine(s: MachineStance, out: Float32Array, offset: number): void {
  const body: Place = { at: s.shift ?? [0, 0, 0], turn: turnOf(s.turn ?? [0, 0, 0]) },
    places = new Map<number, { place: Place; pivot: V3 }>();
  for (let bone = 0; bone < BONE_SLOTS; bone++) writeBone(out, offset, bone, body.turn, body.at, [0, 0, 0]);
  for (const part of s.parts) {
    const parent = part.on === undefined ? undefined : places.get(part.on),
      base = parent ? parent.place : body,
      from: V3 = parent ? parent.pivot : [0, 0, 0],
      at = onPlace(base, add(sub(part.pivot, from), part.shift ?? [0, 0, 0])),
      own = part.turn ?? NO_TURN,
      turn = part.hangs ? own : turnBoth(base.turn, own);
    places.set(part.bone, { place: { at, turn }, pivot: part.pivot });
    writeBone(out, offset, part.bone, turn, at, part.pivot, part.size ?? 1);
  }
}
const bake = (name: string, o: ClipOptions, stance: (t: number) => MachineStance): void => {
  bakeClip(name, o, (t, out, offset) => solveMachine(stance(t), out, offset));
};

/** Een as: hoogte en plek (vanaf het midden), en de straal van de wielen. */
export interface Axle {
  y: number;
  z: number;
  r: number;
}
/** Een machine op wielen of rupsen. */
export interface Rolling {
  axles: Axle[];
  /** Waar de loop vastzit, en hoe ver hij terugslaat. */
  gun?: V3;
  recoil?: number;
  /** Hoe ver de hele machine terugrolt of schommelt bij een schot (meters en graden). */
  kick?: number;
  rock?: number;
  /** Hoe hij op en neer wiegt bij het rijden (graden). */
  sway: number;
  /** Een stormram: in plaats van een schot zwaait de balk naar achteren en slaat dan naar voren. */
  swings?: boolean;
}

/** De maten van alle voertuigen; machines.ts bouwt ze met dezelfde getallen. */
export const ROLLING = {
  chariot: { axles: [{ y: 0.47, z: -1.1, r: 0.47 }], sway: 1.2 },
  ram: {
    axles: [
      { y: 0.34, z: 0.95, r: 0.34 },
      { y: 0.34, z: -0.95, r: 0.34 },
    ],
    gun: [0, 2.15, 0],
    sway: 0.9,
    swings: true,
  },
  bombard: {
    axles: [{ y: 0.56, z: 0, r: 0.56 }],
    gun: [0, 0.92, 0],
    recoil: 0.1,
    kick: 0.42,
    rock: 3,
    sway: 0.8,
  },
  fieldgun: {
    axles: [{ y: 0.62, z: 0, r: 0.62 }],
    gun: [0, 0.98, 0.1],
    recoil: 0.55,
    kick: 0.12,
    rock: 2,
    sway: 0.8,
  },
  tank: {
    axles: [
      { y: 0.6, z: 1.62, r: 0.27 },
      { y: 0.3, z: 1.02, r: 0.27 },
      { y: 0.3, z: 0.46, r: 0.27 },
      { y: 0.3, z: -0.1, r: 0.27 },
      { y: 0.3, z: -0.66, r: 0.27 },
      { y: 0.3, z: -1.22, r: 0.27 },
      { y: 0.6, z: -1.78, r: 0.27 },
    ],
    gun: [0, 1.52, 0.6],
    recoil: 0.42,
    kick: 0.05,
    rock: -3.4,
    sway: 0.9,
  },
  armored: {
    axles: [
      { y: 0.42, z: 1.12, r: 0.42 },
      { y: 0.42, z: -1.02, r: 0.42 },
    ],
    gun: [0, 1.86, 0.2],
    recoil: 0.24,
    kick: 0.03,
    rock: -2,
    sway: 1.3,
  },
  rocket: {
    axles: [
      { y: 0.4, z: 1.45, r: 0.4 },
      { y: 0.4, z: -0.75, r: 0.4 },
      { y: 0.4, z: -1.65, r: 0.4 },
    ],
    gun: [0, 1.25, -1.2],
    recoil: 0.06,
    kick: 0.02,
    rock: 2.4,
    sway: 1.1,
  },
} satisfies Record<string, Rolling>;
export type RollingName = keyof typeof ROLLING;

/** De assen van karren en vrachtwagens (cartshapes.ts bouwt ze met dezelfde getallen). */
export const CART_AXLES = {
  oxcart: [{ y: 0.55, z: -1.15, r: 0.55 }],
  wagon: [
    { y: 0.46, z: -0.72, r: 0.46 },
    { y: 0.46, z: -2.02, r: 0.46 },
  ],
  lorry: [
    { y: 0.42, z: 1.3, r: 0.42 },
    { y: 0.42, z: -1.2, r: 0.42 },
  ],
  truck: [
    { y: 0.42, z: 1.42, r: 0.42 },
    { y: 0.42, z: -0.78, r: 0.42 },
    { y: 0.42, z: -1.66, r: 0.42 },
  ],
} satisfies Record<string, Axle[]>;

/** De trebuchet: het draaipunt van de arm, de lengte van de lange en de korte kant, en de wielen. */
export const TREBUCHET = {
  pivot: [0, 2.62, 0] as V3,
  long: 3.1,
  short: 0.95,
  winch: [0, 0.62, -1.5] as V3,
  /** Vanaf dit moment van 'trebuchetFire' ligt er een steen klaar en is de arm gespannen. */
  ready: 0.86,
  axles: [
    { y: 0.3, z: 1.05, r: 0.3 },
    { y: 0.3, z: -1.05, r: 0.3 },
  ] as Axle[],
};

/** Een as die een hoek gedraaid is (graden; vooruit rollen is positief). */
const rolled = (axles: Axle[], degrees: number): Moving[] =>
  axles.map((a, i) => ({ bone: MACHINE.axle + i, pivot: [0, a.y, a.z], turn: turnAround(AXIS, degrees) }));

/** Rijden (Roll) en stilstaan (Wait) van alles met wielen; `sway` = hoe hij wiegt, `fixed` = andere delen. */
function bakeWheels(name: string, axles: Axle[], sway: number, fixed: Moving[] = []): void {
  const wave = (t: number, times: number) => Math.sin(t * times * Math.PI * 2);
  bake(name + 'Roll', { steps: 20, stride: Math.PI * 2 * axles[0].r }, t => ({
    shift: [0, 0.008 * wave(t, 2), 0],
    turn: [sway * 0.6 * wave(t, 1), 0, sway * 0.4 * wave(t + 0.2, 2)],
    parts: [...rolled(axles, 360 * t), ...fixed],
  }));
  bake(name + 'Wait', { steps: 2 }, () => ({ parts: [...rolled(axles, 0), ...fixed] }));
}

function bakeRolling(name: string, m: Rolling): void {
  const gun = (back: number): Moving[] =>
    m.gun ? [{ bone: MACHINE.gun, pivot: m.gun, shift: [0, 0, -back] }] : [];
  bakeWheels(name, m.axles, m.sway, gun(0));
  // Het schot valt op t = 0: de loop schiet terug en de romp schommelt na
  const back = throughKeys<{ gun: number; kick: number; rock: number }>(
    [
      { t: 0, s: {} },
      { t: 0.03, ease: 'settle', s: { gun: 1, kick: 0.6, rock: 1 } },
      { t: 0.08, ease: 'settle', s: { gun: 0.95, kick: 1, rock: 0.2 } },
      { t: 0.16, s: { gun: 0.6, kick: 1, rock: -0.35 } },
      { t: 0.26, s: { gun: 0.15, kick: 0.9, rock: 0.12 } },
      { t: 0.4, s: { gun: 0, kick: 0.6 } },
      { t: 0.7, s: {} },
    ],
    { gun: 0, kick: 0, rock: 0 },
    true,
  );
  const swing = throughKeys<{ far: number; rock: number }>(
    [
      { t: 0, ease: 'hit', s: { far: 0.55, rock: 1 } },
      { t: 0.1, ease: 'settle', s: { far: 0.1, rock: -0.4 } },
      { t: 0.24, s: { far: -0.25 } },
      { t: 0.4, s: { far: 0.1 } },
      { t: 0.8, s: { far: -0.8, rock: -0.3 } },
      { t: 0.86, s: { far: -0.82, rock: -0.3 } },
    ],
    { far: 0, rock: 0 },
    true,
  );
  if (m.swings)
    bake(name + 'Fire', { steps: 48 }, t => {
      const { far, rock } = swing(t);
      // (de balk hangt aan touwen: hoe verder hij uitzwaait, hoe hoger hij komt)
      return {
        turn: [1.6 * rock, 0, 0],
        parts: [
          ...rolled(m.axles, 0),
          { bone: MACHINE.gun, pivot: m.gun!, shift: [0, 0.35 * far * far, far] as V3 },
        ],
      };
    });
  else
    bake(name + 'Fire', { steps: 64 }, t => {
      const s = back(t),
        far = (m.kick ?? 0) * s.kick;
      return {
        shift: [0, 0, -far],
        turn: [(m.rock ?? 0) * s.rock, 0, 0],
        parts: [...rolled(m.axles, ((-far / m.axles[0].r) * 180) / Math.PI), ...gun((m.recoil ?? 0) * s.gun)],
      };
    });
  // Uitgeschakeld: scheef gezakt, de loop hangt
  bake(name + 'Wreck', { steps: 12, seconds: 0.6, loop: false }, t => {
    const k = 1 - (1 - t) * (1 - t);
    return {
      shift: [0, -0.1 * k, 0],
      turn: [2.5 * k, 0, 6 * k],
      parts: [
        ...rolled(m.axles, 0),
        ...(m.gun
          ? [{ bone: MACHINE.gun, pivot: m.gun, turn: turnAround(AXIS, 9 * k), shift: [0, 0, 0] as V3 }]
          : []),
      ],
    };
  });
}

/** Trebuchet: de arm wijst in rust recht omhoog. Naar achteren gedraaid is hij gespannen. */
function bakeTrebuchet(): void {
  const T = TREBUCHET,
    COCKED = -128;
  interface Throw {
    arm: number;
    /** De slinger, vanaf de arm (graden), en of er een steen in ligt. */
    sling: number;
    stone: number;
    winch: number;
  }
  // (gespannen ligt de slinger naar voren onder het onderstel; 360 graden verder is dezelfde stand)
  const LAID = 224,
    ready: Throw = { arm: COCKED, sling: LAID, stone: 1, winch: 0 };
  const parts = (s: Throw): Moving[] => [
    { bone: MACHINE.arm, pivot: T.pivot, turn: turnAround(AXIS, s.arm) },
    {
      bone: MACHINE.weight,
      pivot: [0, T.pivot[1] - T.short, 0],
      on: MACHINE.arm,
      hangs: true,
      turn: turnAround(AXIS, (s.arm - COCKED) * 0.08),
    },
    {
      bone: MACHINE.sling,
      pivot: [0, T.pivot[1] + T.long, 0],
      on: MACHINE.arm,
      turn: turnAround(AXIS, s.sling),
    },
    { bone: MACHINE.stone, pivot: [0, T.pivot[1] + T.long, 0], on: MACHINE.sling, size: s.stone },
    { bone: MACHINE.winch, pivot: T.winch, turn: turnAround(AXIS, s.winch) },
  ];
  const wave = (t: number, times: number) => Math.sin(t * times * Math.PI * 2);
  bake('trebuchetRoll', { steps: 20, stride: Math.PI * 2 * T.axles[0].r }, t => ({
    turn: [0.7 * wave(t, 1), 0, 0.5 * wave(t + 0.3, 1)],
    parts: [...rolled(T.axles, 360 * t), ...parts(ready)],
  }));
  // De steen vliegt weg op t = 0. De arm zwaait uit, twee man draaien hem weer omlaag, en vanaf READY ligt hij klaar;
  // daarna (de laatste halve seconde voor het schot) valt het tegengewicht.
  const GONE = 0.001;
  const swing = throughKeys<Throw>(
    [
      { t: 0, ease: 'hit', s: { arm: -8, sling: 340 } },
      { t: 0.005, ease: 'even', s: { arm: -4, sling: 352, stone: GONE } },
      { t: 0.05, ease: 'settle', s: { arm: 24, sling: 420, stone: GONE } },
      { t: 0.11, s: { arm: -14, sling: 510, stone: GONE } },
      { t: 0.17, s: { arm: 7, sling: 550, stone: GONE } },
      { t: 0.23, s: { arm: 0, sling: 536, stone: GONE } },
      { t: 0.3, s: { arm: -4, sling: 544, stone: GONE } },
      { t: 0.76, s: { arm: COCKED, sling: 668, stone: GONE, winch: -1440 } },
      { t: 0.8, ease: 'even', s: { sling: LAID + 360, stone: GONE, winch: -1440 } },
      { t: 0.8001, ease: 'even', s: { stone: GONE, winch: -1440 } },
      { t: 0.84, ease: 'even', s: { winch: -1440 } },
      { t: TREBUCHET.ready, ease: 'even', s: { winch: -1440 } },
    ],
    ready,
    true,
  );
  bake('trebuchetFire', { steps: 180 }, t => {
    const s = swing(t);
    return {
      turn: [t < 0.3 ? 1.4 * wave(t / 0.12, 1) * (1 - t / 0.3) : 0, 0, 0],
      parts: [...rolled(T.axles, 0), ...parts(s)],
    };
  });
  bake('trebuchetWait', { steps: 2 }, () => ({ parts: [...rolled(T.axles, 0), ...parts(ready)] }));
  bake('trebuchetWreck', { steps: 14, seconds: 0.9, loop: false }, t => {
    const k = t * t;
    return {
      shift: [0, -0.25 * k, 0],
      turn: [6 * k, 0, 13 * k],
      parts: [...rolled(T.axles, 0), ...parts({ ...ready, arm: COCKED + 18 * k, stone: 0.001 })],
    };
  });
}

/** Rotoren van een drone: om en om links en rechts draaiend. */
export const ROTORS: V3[] = [
  [0.62, 0.12, 0.5],
  [-0.62, 0.12, 0.5],
  [0.62, 0.12, -0.5],
  [-0.62, 0.12, -0.5],
];
function bakeDrones(): void {
  const spin = (t: number): Moving[] =>
    ROTORS.map((pivot, i) => ({
      bone: MACHINE.rotor + i,
      pivot,
      turn: turnAround([0, 1, 0], (i % 3 === 0 ? 1 : -1) * 180 * t),
    }));
  // (twee bladen: na een halve slag past het plaatje weer)
  bake('droneHover', { steps: 6, seconds: 0.09 }, t => ({ parts: spin(t) }));
  bake('droneFly', { steps: 6, seconds: 0.09 }, t => ({ turn: [13, 0, 0], parts: spin(t) }));
  bake('droneWreck', { steps: 2 }, () => ({ turn: [24, 0, 32], parts: spin(0.2) }));
}

/** Alle bewegingen van machines (één keer, bij het starten). */
export function bakeMachineClips(): void {
  for (const [name, m] of Object.entries(ROLLING)) bakeRolling(name, m);
  for (const [name, axles] of Object.entries(CART_AXLES)) bakeWheels(name, axles, 0.9);
  // Dingen die nooit bewegen, zoals een stapel goederen
  bake('still', { steps: 2 }, () => ({ parts: [] }));
  bakeTrebuchet();
  bakeDrones();
}
