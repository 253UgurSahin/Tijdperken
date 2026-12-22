// De bewegingen van soldaten: op wacht staan, optrekken en vechten, voor elk soort wapen.
//
// Bij vechten valt de klap (of het schot) precies op t = 0. Een beweging met twee slagen heeft er ook een op
// t = 0,5 (zie BLOWS): zo ziet een gevecht er minder als een machine uit.
import { humanClip } from './bake';
import { breathe, carrying, keyed, lean, wave } from './moves';
import type { Key } from './motion';
import { JOG, RUN, WALK, type Gait } from './motion';
import type { Holding, Stance } from './pose';
import { STRING_REST } from './rig';
import { add, scale, smooth, turnToward, turned, unit, type V3 } from './vec';

/** Soorten wapens met een eigen manier van staan, lopen en vechten. */
type HandWeapon =
  | 'spear'
  | 'sword'
  | 'great'
  | 'javelin'
  | 'sling'
  | 'bow'
  | 'musket'
  | 'rifle'
  | 'pike'
  | 'gun'
  | 'knife'
  | 'torch';
/** Een mech vecht met de kanonnen in zijn armen (zie mechclips.ts). */
export type Weapon = HandWeapon | 'mech';
/** Hoeveel slagen er in één ronde van de vechtbeweging zitten. */
export const BLOWS: Record<Weapon, number> = {
  spear: 2,
  sword: 2,
  great: 2,
  javelin: 1,
  sling: 1,
  bow: 1,
  musket: 1,
  rifle: 1,
  pike: 2,
  gun: 1,
  knife: 2,
  torch: 1,
  mech: 2,
};
/** Rennende soldaten leunen minder voorover dan een vluchtende dorpeling. */
const charge: Gait = { ...RUN, lean: 11 };

interface Family {
  /** Hoe de handen aan het wapen zitten. */
  held: Holding;
  /** Op wacht: een paar houdingen die rustig in elkaar overlopen. */
  guard: Key[];
  /** Waar het wapen is bij rustig lopen, en bij draven en rennen (vast aan de borst). */
  march: Partial<Stance>;
  rush: Partial<Stance>;
  fight: Key[];
  fightBase?: Partial<Stance>;
  steps?: number;
  /** Bewerk elke houding nog (een pees spannen, een slinger rondzwaaien). */
  finish?: (s: Stance, t: number) => Stance;
}

/** Een gevechtshouding: linkervoet voor, zijdelings, door de knieën. */
const ready: Partial<Stance> = {
  hips: [0, -0.07, 0],
  hipsTurn: [3, -26, 0],
  spine: [8, -12, 0],
  head: [5, 0, 0],
  footL: [0.1, 0, 0.27],
  footR: [-0.13, 0, -0.25],
  soleL: [0, 2],
  soleR: [10, 42],
};
/** Naar voren gestapt: het gewicht op het voorste been. */
const lunge: Partial<Stance> = {
  ...ready,
  hips: [0.03, -0.13, 0.14],
  hipsTurn: [8, 10, 0],
  spine: [14, 14, 0],
  head: [8, 0, 0],
  soleR: [34, 34],
};

const SHIELD_SIDE: Partial<Stance> = {
    holdL: 1,
    gripL: 0,
    other: [0.33, 0.93, 0.15],
    otherUp: [0.05, 1, 0.08],
    otherFace: [0.85, 0, 0.55],
    elbowL: 25,
  },
  SHIELD_FRONT: Partial<Stance> = {
    holdL: 1,
    gripL: 0,
    other: [0.12, 1.16, 0.4],
    otherUp: [0, 1, -0.06],
    otherFace: [0.12, 0.06, 1],
    elbowL: 45,
  },
  SHIELD_RUN: Partial<Stance> = {
    holdL: 1,
    gripL: 0,
    other: [0.27, 1.12, 0.24],
    otherUp: [0.05, 1, 0],
    otherFace: [0.6, 0, 0.8],
    elbowL: 45,
  };

const FAMILIES: Record<HandWeapon, Family> = {
  // Speer en schild: op wacht rechtop naast zich, in gevecht steken over en onder het schild door
  spear: {
    held: { leftOn: 'other' },
    guard: [
      { t: 0, s: lean(-1, { head: [3, 4, 0] }) },
      { t: 0.3, s: lean(-1, { head: [1, 30, 0] }) },
      { t: 0.5, s: lean(1, { head: [3, 0, 0] }) },
      { t: 0.75, s: lean(1, { head: [0, -28, 0] }) },
    ],
    march: {
      ...SHIELD_SIDE,
      holdR: 1,
      tool: [-0.24, 1.05, 0.2],
      toolUp: [0, 0.93, -0.36],
      elbowR: 14,
    },
    rush: {
      ...SHIELD_RUN,
      holdR: 1,
      tool: [-0.3, 0.98, 0.06],
      toolUp: [0.05, 0.42, 0.9],
      elbowR: 10,
    },
    fightBase: { ...ready, ...SHIELD_FRONT, holdR: 1, elbowR: 60 },
    fight: [
      { t: 0, ease: 'hit', s: { ...lunge, tool: [-0.1, 1.2, 0.42], toolUp: [0.05, 0.02, 1] } },
      { t: 0.08, ease: 'settle', s: { tool: [-0.17, 1.17, 0.16], toolUp: [0.07, 0.05, 1] } },
      { t: 0.2, s: { tool: [-0.24, 1.14, -0.02], toolUp: [0.1, 0.08, 1] } },
      { t: 0.4, s: { hips: [0, -0.06, -0.05], tool: [-0.22, 1.5, -0.12], toolUp: [0.08, -0.08, 1] } },
      { t: 0.5, ease: 'hit', s: { ...lunge, tool: [-0.1, 1.46, 0.36], toolUp: [0.04, -0.22, 1] } },
      { t: 0.58, ease: 'settle', s: { tool: [-0.17, 1.48, 0.12], toolUp: [0.06, -0.16, 1] } },
      { t: 0.7, s: { tool: [-0.24, 1.2, 0.0], toolUp: [0.1, 0.06, 1] } },
      { t: 0.9, s: { hips: [0, -0.06, -0.05], tool: [-0.26, 1.1, -0.2], toolUp: [0.1, 0.1, 1] } },
    ],
  },

  // Zwaard, bijl of knots in één hand: schuin van boven, en terug van links naar rechts
  sword: {
    held: { leftOn: 'other' },
    guard: [
      { t: 0, s: lean(1, { head: [3, 4, 0] }) },
      { t: 0.25, s: lean(1, { head: [2, 26, 0] }) },
      { t: 0.5, s: lean(-1, { head: [4, 0, 0] }) },
      { t: 0.75, s: lean(-1, { head: [1, -26, 0] }) },
    ],
    march: {
      ...SHIELD_SIDE,
      holdR: 1,
      tool: [-0.29, 1.0, 0.18],
      toolUp: [-0.02, 0.9, -0.42],
      toolFace: [0, 0.42, 0.9],
      elbowR: 14,
    },
    rush: {
      ...SHIELD_RUN,
      holdR: 1,
      tool: [-0.33, 1.02, 0.1],
      toolUp: [-0.16, 0.8, 0.5],
      toolFace: [0, -0.5, 0.8],
      elbowR: 16,
    },
    fightBase: { ...ready, ...SHIELD_FRONT, holdR: 1, elbowR: 55 },
    fight: [
      {
        t: 0,
        ease: 'even',
        s: { ...lunge, tool: [-0.06, 1.2, 0.48], toolUp: [0.2, 0.12, 0.97], toolFace: [0.62, -0.78, 0] },
      },
      {
        t: 0.07,
        ease: 'settle',
        s: { ...lunge, tool: [0.14, 0.98, 0.42], toolUp: [0.7, -0.35, 0.6], toolFace: [0.5, -0.8, 0] },
      },
      {
        t: 0.3,
        s: {
          hipsTurn: [3, 12, 0],
          spine: [8, 22, 0],
          other: [0.3, 1.14, 0.3],
          tool: [0.13, 1.24, 0.34],
          toolUp: [0.75, 0.55, 0.1],
          toolFace: [-0.2, 0, 1],
        },
      },
      {
        t: 0.4,
        s: {
          hipsTurn: [3, 16, 0],
          spine: [8, 28, 0],
          other: [0.32, 1.12, 0.26],
          tool: [0.16, 1.32, 0.28],
          toolUp: [0.72, 0.5, -0.46],
          toolFace: [-0.6, 0.1, 0.7],
        },
      },
      {
        t: 0.5,
        ease: 'even',
        s: {
          ...lunge,
          hipsTurn: [6, -8, 0],
          spine: [12, -6, 0],
          other: [0.3, 1.12, 0.28],
          tool: [-0.1, 1.24, 0.48],
          toolUp: [0.12, 0.06, 1],
          toolFace: [-1, 0, 0.1],
        },
      },
      {
        t: 0.57,
        ease: 'settle',
        s: {
          hipsTurn: [5, -26, 0],
          spine: [10, -20, 0],
          other: [0.2, 1.14, 0.36],
          tool: [-0.42, 1.18, 0.26],
          toolUp: [-0.85, 0.1, 0.45],
          toolFace: [-0.4, 0, -0.9],
        },
      },
      {
        t: 0.76,
        s: { tool: [-0.34, 1.3, 0.12], toolUp: [-0.25, 0.95, 0.1], toolFace: [0, 0, 1] },
      },
      {
        t: 0.9,
        s: {
          hips: [0, -0.05, -0.04],
          spine: [-2, -20, 0],
          tool: [-0.27, 1.62, 0.0],
          toolUp: [-0.1, 0.55, -0.82],
          toolFace: [0.1, 0.8, 0.55],
        },
      },
    ],
    steps: 40,
  },

  // Een groot wapen in twee handen: van boven neer, en een brede zwaai
  great: {
    held: { leftOn: 'tool' },
    guard: [
      { t: 0, s: lean(1, { head: [3, 4, 0] }) },
      { t: 0.25, s: lean(1, { head: [1, 28, 0] }) },
      { t: 0.5, s: lean(-1, { head: [4, 0, 0] }) },
      { t: 0.75, s: lean(-1, { head: [0, -28, 0] }) },
    ],
    march: {
      holdR: 1,
      gripR: 0,
      tool: [-0.19, 1.1, 0.22],
      toolUp: [-0.02, 0.8, -0.55],
      toolFace: [0, 0.55, 0.78],
      elbowR: 14,
    },
    rush: {
      holdR: 1,
      holdL: 1,
      gripL: 0.42,
      tool: [-0.27, 0.95, 0.2],
      toolUp: [0.55, 0.78, 0.1],
      toolFace: [0.1, 0, 1],
      elbowR: 34,
      elbowL: 34,
    },
    fightBase: { ...ready, holdR: 1, holdL: 1, gripL: 0.34, elbowR: 40, elbowL: 40 },
    fight: [
      {
        t: 0,
        ease: 'even',
        s: { ...lunge, tool: [0.0, 1.02, 0.4], toolUp: [0.02, 0.1, 1], toolFace: [0, -1, 0.1], gripL: 0.2 },
      },
      {
        t: 0.07,
        ease: 'settle',
        s: {
          ...lunge,
          spine: [26, 10, 0],
          tool: [0.02, 0.82, 0.36],
          toolUp: [0.05, -0.4, 0.9],
          toolFace: [0, -0.9, -0.4],
          gripL: 0.18,
        },
      },
      {
        t: 0.26,
        s: { tool: [-0.06, 1.0, 0.34], toolUp: [-0.2, 0.6, 0.75], toolFace: [0, -0.7, 0.6], gripL: 0.34 },
      },
      {
        t: 0.39,
        s: {
          hipsTurn: [3, -46, 0],
          spine: [4, -34, 0],
          tool: [-0.16, 1.2, 0.18],
          toolUp: [-0.85, 0.36, -0.4],
          toolFace: [0.3, 0, 1],
          gripL: 0.32,
        },
      },
      {
        t: 0.5,
        ease: 'even',
        s: {
          ...lunge,
          hipsTurn: [6, 4, 0],
          tool: [-0.02, 1.14, 0.4],
          toolUp: [0.04, 0.04, 1],
          toolFace: [1, -0.1, 0],
          gripL: 0.24,
        },
      },
      {
        t: 0.57,
        ease: 'settle',
        s: {
          ...lunge,
          hipsTurn: [6, 26, 0],
          spine: [10, 34, 0],
          tool: [0.18, 1.1, 0.3],
          toolUp: [0.9, 0.08, 0.3],
          toolFace: [0.3, 0, -1],
          gripL: 0.22,
        },
      },
      {
        t: 0.74,
        s: { tool: [-0.02, 1.18, 0.3], toolUp: [0.2, 0.95, 0.1], toolFace: [0, 0, 1], gripL: 0.34 },
      },
      {
        t: 0.89,
        s: {
          hips: [0, -0.03, -0.04],
          spine: [-10, -10, 0],
          head: [2, 0, 0],
          tool: [-0.06, 1.62, 0.06],
          toolUp: [-0.12, 0.45, -0.88],
          toolFace: [0, 0.9, 0.4],
          gripL: 0.24,
        },
      },
    ],
    steps: 40,
  },

  // Werpspeer: naar achteren halen en gooien; daarna een nieuwe uit de linkerhand
  javelin: {
    held: { leftOn: 'other' },
    guard: [
      { t: 0, s: lean(-1, { head: [3, 4, 0] }) },
      { t: 0.35, s: lean(-1, { head: [0, 34, 0] }) },
      { t: 0.5, s: lean(1, { head: [3, 0, 0] }) },
      { t: 0.8, s: lean(1, { head: [0, -30, 0] }) },
    ],
    march: {
      ...SHIELD_SIDE,
      holdR: 1,
      tool: [-0.25, 1.05, 0.18],
      toolUp: [0, 0.93, -0.36],
      elbowR: 14,
    },
    rush: { ...SHIELD_RUN, holdR: 1, tool: [-0.31, 0.95, 0.04], toolUp: [0.04, 0.24, 0.97], elbowR: 10 },
    fightBase: { ...ready, ...SHIELD_RUN, otherFace: [0.2, 0, 1], holdR: 1, elbowR: 60 },
    fight: [
      {
        t: 0,
        ease: 'hit',
        s: { ...lunge, spine: [20, 24, 0], tool: [-0.12, 1.62, 0.46], toolUp: [0.02, 0.12, 1], toolSize: 0 },
      },
      {
        t: 0.1,
        ease: 'settle',
        s: { ...lunge, spine: [24, 30, 0], tool: [0.02, 1.2, 0.46], toolUp: [0.1, -0.4, 0.9], toolSize: 0 },
      },
      { t: 0.34, s: { tool: [0.08, 1.06, 0.32], toolUp: [0, 0.9, 0.3], toolSize: 0, holdR: 0.6 } },
      { t: 0.42, s: { tool: [0.06, 1.1, 0.3], toolUp: [0.02, 0.95, 0.25], toolSize: 1 } },
      { t: 0.6, s: { tool: [-0.24, 1.4, 0.14], toolUp: [0.02, 0.3, 0.95], toolSize: 1 } },
      {
        t: 0.86,
        s: {
          hips: [-0.02, -0.07, -0.08],
          hipsTurn: [0, -40, 0],
          spine: [-8, -28, 0],
          tool: [-0.3, 1.58, -0.34],
          toolUp: [0.04, 0.2, 0.98],
          toolSize: 1,
        },
      },
      {
        t: 0.97,
        ease: 'hit',
        s: { ...lunge, spine: [12, 12, 0], tool: [-0.18, 1.66, 0.28], toolUp: [0.02, 0.14, 1], toolSize: 1 },
      },
    ],
  },

  // Slinger: boven het hoofd rondzwaaien en loslaten
  sling: {
    held: {},
    guard: [
      { t: 0, s: lean(-1, { head: [3, 4, 0] }) },
      { t: 0.35, s: lean(-1, { head: [0, 34, 0] }) },
      { t: 0.5, s: lean(1, { head: [8, 0, 0] }) },
      { t: 0.8, s: lean(1, { head: [0, -30, 0] }) },
    ],
    march: { holdR: 1, tool: [-0.3, 0.92, 0.14], toolUp: [0, -1, 0.05], toolFace: [0, 0, 1], elbowR: 10 },
    rush: { holdR: 1, tool: [-0.3, 1.04, 0.2], toolUp: [0, -0.95, -0.3], toolFace: [0, -0.3, 1], elbowR: 10 },
    fightBase: { ...ready, holdR: 1, elbowR: 60, armL: [62, 20, 14, 0], looseSize: 1 },
    fight: [
      {
        t: 0,
        ease: 'hit',
        s: { ...lunge, tool: [-0.1, 1.6, 0.44], toolUp: [0, 0.1, 1], armL: [30, 30, 40, 0] },
      },
      {
        t: 0.12,
        ease: 'settle',
        s: { ...lunge, spine: [22, 26, 0], tool: [0.02, 1.16, 0.42], toolUp: [0.2, -0.95, 0.3] },
      },
      { t: 0.32, s: { tool: [-0.16, 1.1, 0.28], toolUp: [0, -1, 0.05] } },
      { t: 0.5, s: { spine: [2, -14, 0], tool: [-0.26, 1.7, 0.06], toolUp: [0, -0.9, 0.4] } },
      { t: 0.9, s: { spine: [-4, -20, 0], tool: [-0.24, 1.8, -0.02], toolUp: [0, 0, 1] } },
    ],
    steps: 44,
    finish: (s, t) => {
      // Vanaf de helft draait hij boven het hoofd rond, steeds sneller, tot de steen los schiet
      const spin = smooth(0.42, 0.56, t);
      if (spin > 0 && t < 0.995) {
        const turn = (Math.pow((t - 0.42) / 0.58, 1.4) * 3 + 0.0) * Math.PI * 2,
          round: V3 = [Math.sin(turn), 0.12, Math.cos(turn)];
        s = { ...s, toolUp: unit(add(scale(s.toolUp, 1 - spin), scale(round, spin))) };
      }
      const gone = t < 0.28;
      return {
        ...s,
        loose: add(s.tool, scale(unit(s.toolUp), 0.56)),
        looseSize: gone ? 0 : 1,
      };
    },
  },

  // Mes: geduckt, met één vrije hand om iets weg te grissen
  knife: {
    held: {},
    guard: [
      { t: 0, s: { head: [0, 8, 0] } },
      { t: 0.25, s: { head: [-4, 38, 0], hips: [0.02, -0.1, 0] } },
      { t: 0.55, s: { head: [0, -6, 0] } },
      { t: 0.8, s: { head: [-4, -40, 0], hips: [-0.02, -0.1, 0] } },
    ],
    march: {
      holdR: 1,
      tool: [-0.27, 0.98, 0.22],
      toolUp: [0.08, 0.15, 0.98],
      toolFace: [0, 1, -0.1],
      elbowR: 24,
    },
    rush: {
      holdR: 1,
      tool: [-0.29, 1.04, 0.16],
      toolUp: [0.05, 0.3, 0.95],
      toolFace: [0, 1, -0.3],
      elbowR: 24,
    },
    fightBase: { ...ready, holdR: 1, elbowR: 40, armL: [40, 26, 60, 0], toolFace: [0, 1, 0] },
    fight: [
      { t: 0, ease: 'hit', s: { ...lunge, tool: [-0.03, 1.2, 0.52], toolUp: [0.08, 0.05, 1] } },
      { t: 0.09, ease: 'settle', s: { tool: [-0.16, 1.1, 0.22], toolUp: [0.1, 0.1, 1] } },
      { t: 0.3, s: { tool: [-0.26, 1.16, 0.12], toolUp: [0.1, 0.4, 0.9] } },
      { t: 0.42, s: { spine: [4, -22, 0], tool: [-0.34, 1.42, 0.04], toolUp: [-0.2, 0.8, 0.5] } },
      { t: 0.5, ease: 'hit', s: { ...lunge, tool: [0.05, 1.12, 0.46], toolUp: [0.6, -0.2, 0.75] } },
      { t: 0.6, ease: 'settle', s: { tool: [0.02, 1.0, 0.3], toolUp: [0.5, -0.1, 0.85] } },
      { t: 0.85, s: { hips: [0, -0.08, -0.05], tool: [-0.26, 1.06, 0.08], toolUp: [0.06, 0.15, 1] } },
    ],
  },

  // Fakkel: hoog in de hand, en met een zwaai over het hoofd naar het dak gooien
  torch: {
    held: {},
    guard: [
      { t: 0, s: lean(1, { head: [3, 4, 0] }) },
      { t: 0.3, s: lean(1, { head: [-6, 30, 0] }) },
      { t: 0.5, s: lean(-1, { head: [3, 0, 0] }) },
      { t: 0.8, s: lean(-1, { head: [-6, -28, 0] }) },
    ],
    march: {
      holdR: 1,
      tool: [-0.3, 1.36, 0.25],
      toolUp: [-0.08, 1, 0.12],
      toolFace: [0, -0.1, 1],
      elbowR: 30,
    },
    rush: {
      holdR: 1,
      tool: [-0.32, 1.44, 0.2],
      toolUp: [-0.1, 0.95, -0.22],
      toolFace: [0, 0.2, 1],
      elbowR: 30,
    },
    fightBase: { ...ready, holdR: 1, elbowR: 50, armL: [50, 24, 30, 0] },
    fight: [
      { t: 0, ease: 'hit', s: { ...lunge, tool: [-0.12, 1.62, 0.42], toolUp: [0.05, 0.55, 0.83] } },
      { t: 0.1, ease: 'settle', s: { ...lunge, tool: [-0.04, 1.24, 0.46], toolUp: [0.12, 0.6, 0.8] } },
      { t: 0.35, s: { tool: [-0.28, 1.32, 0.28], toolUp: [-0.06, 1, 0.12] } },
      { t: 0.7, s: { spine: [2, -16, 0], tool: [-0.31, 1.5, 0.02], toolUp: [0, 0.9, -0.4] } },
      { t: 0.92, s: { spine: [-5, -24, 0], tool: [-0.28, 1.72, -0.18], toolUp: [0, 0.6, -0.8] } },
    ],
  },

  // Boog: loslaten, een pijl uit de koker, en weer spannen
  bow: {
    held: { leftOn: 'other' },
    guard: [
      { t: 0, s: lean(1, { head: [3, 4, 0] }) },
      { t: 0.3, s: lean(1, { head: [0, 34, 0] }) },
      { t: 0.5, s: lean(-1, { head: [6, 0, 0] }) },
      { t: 0.8, s: lean(-1, { head: [0, -30, 0] }) },
    ],
    march: {
      holdL: 1,
      gripL: 0,
      other: [0.32, 0.95, 0.16],
      otherUp: [0.1, 0.75, 0.66],
      otherFace: [0.1, -0.66, 0.75],
      elbowL: 14,
      toolSize: 0,
    },
    rush: {
      holdL: 1,
      gripL: 0,
      other: [0.32, 1.0, 0.2],
      otherUp: [0.1, 0.5, 0.86],
      otherFace: [0.1, -0.86, 0.5],
      elbowL: 14,
      toolSize: 0,
    },
    fightBase: {
      hips: [0, -0.04, 0],
      hipsTurn: [0, -58, 0],
      spine: [2, -16, 0],
      head: [2, 4, 0],
      footL: [0.08, 0, 0.22],
      footR: [-0.08, 0, -0.22],
      soleL: [0, 20],
      soleR: [0, 78],
      holdL: 1,
      gripL: 0,
      other: [0.02, 1.44, 0.58],
      otherUp: [-0.12, 1, 0],
      otherFace: [0, 0.03, 1],
      elbowL: 80,
      reachR: 1,
      elbowR: 96,
      palmR: 0,
      toolSize: 0,
    },
    fight: [
      { t: 0, ease: 'even', s: { handR: [-0.09, 1.47, -0.02], toolSize: 1 } },
      { t: 0.03, ease: 'even', s: { handR: [-0.13, 1.47, -0.08] } },
      { t: 0.16, ease: 'settle', s: { handR: [-0.2, 1.46, -0.14] } },
      { t: 0.32, s: { handR: [-0.2, 1.62, -0.06], spine: [0, -10, 0], other: [0.06, 1.3, 0.5] } },
      { t: 0.4, s: { handR: [-0.19, 1.66, -0.08], other: [0.08, 1.24, 0.46], toolSize: 0 } },
      {
        t: 0.56,
        s: { handR: [-0.02, 1.27, 0.26], other: [0.05, 1.25, 0.5], head: [14, 4, 0], toolSize: 1 },
      },
      { t: 0.64, s: { handR: [-0.02, 1.3, 0.26], other: [0.04, 1.28, 0.52], head: [12, 4, 0], toolSize: 1 } },
      { t: 0.86, s: { handR: [-0.09, 1.47, -0.0], toolSize: 1 } },
      { t: 0.99, s: { handR: [-0.09, 1.47, -0.02], toolSize: 1 } },
    ],
    steps: 40,
    finish: (s, t) => {
      const place = turnToward(s.otherUp, s.otherFace),
        rest = add(s.other, turned(place, [0, 0, 0.02 - STRING_REST])),
        // De vingers zitten een stukje voorbij de pols
        aim = unit(add(s.other, scale(s.handR, -1))),
        fingers = add(s.handR, scale(aim, 0.09)),
        drawn = t > 0.6 || t === 0 ? 1 : 0;
      return {
        ...s,
        loose: drawn ? fingers : rest,
        looseSize: 1,
        tool: fingers,
        toolUp: drawn ? unit(add(add(s.other, [0.012, 0.03, 0]), scale(fingers, -1))) : [0.1, 0.5, 0.85],
        toolSize: t > 0.42 || t === 0 ? 1 : 0,
      };
    },
  },

  // Musket: vuren, dan de loop omhoog, kruit en kogel aanstampen, en weer aanleggen
  musket: {
    held: { leftOn: 'tool' },
    guard: [
      { t: 0, s: lean(1, { head: [3, 4, 0] }) },
      { t: 0.3, s: lean(1, { head: [0, 32, 0] }) },
      { t: 0.55, s: lean(1, { head: [4, 0, 0] }) },
      { t: 0.8, s: lean(1, { head: [0, -28, 0] }) },
    ],
    march: {
      holdR: 1,
      gripR: -0.1,
      tool: [-0.19, 1.1, 0.19],
      toolUp: [0.02, 0.9, -0.43],
      toolFace: [0, -0.43, -0.9],
      elbowR: 12,
    },
    rush: {
      holdR: 1,
      holdL: 1,
      gripL: 0.42,
      tool: [-0.2, 0.98, 0.2],
      toolUp: [0.56, 0.8, 0.12],
      toolFace: [0, -0.1, 1],
      elbowR: 30,
      elbowL: 34,
    },
    fightBase: {
      hips: [0, -0.03, 0],
      hipsTurn: [2, -44, 0],
      spine: [5, -12, 0],
      head: [6, 2, 9],
      footL: [0.09, 0, 0.22],
      footR: [-0.09, 0, -0.2],
      soleL: [0, 10],
      soleR: [0, 62],
      holdR: 1,
      holdL: 1,
      gripL: 0.4,
      elbowL: 30,
      elbowR: 72,
      tool: [-0.085, 1.41, 0.34],
      toolUp: [0.03, 0.01, 1],
      toolFace: [0, 1, 0],
    },
    fight: [
      { t: 0, ease: 'even', s: {} },
      {
        t: 0.035,
        ease: 'settle',
        s: { tool: [-0.1, 1.44, 0.26], toolUp: [0.03, 0.12, 1], spine: [-1, -15, 0], head: [2, 2, 9] },
      },
      { t: 0.12, s: { spine: [4, -12, 0] } },
      {
        t: 0.27,
        s: {
          hipsTurn: [0, -20, 0],
          head: [18, 0, 0],
          tool: [0.05, 0.64, 0.3],
          toolUp: [-0.05, 1, -0.05],
          toolFace: [0, 0.05, 1],
          gripL: 0.5,
          holdR: 0,
          reachR: 1,
          handR: [-0.1, 1.5, 0.28],
        },
      },
      {
        t: 0.36,
        s: {
          hipsTurn: [0, -20, 0],
          head: [4, 0, 0],
          tool: [0.05, 0.64, 0.3],
          toolUp: [-0.05, 1, -0.05],
          toolFace: [0, 0.05, 1],
          gripL: 0.5,
          holdR: 0,
          reachR: 1,
          handR: [-0.06, 1.92, 0.22],
        },
      },
      {
        t: 0.43,
        s: {
          hipsTurn: [0, -20, 0],
          head: [10, 0, 0],
          tool: [0.05, 0.64, 0.3],
          toolUp: [-0.05, 1, -0.05],
          toolFace: [0, 0.05, 1],
          gripL: 0.5,
          holdR: 0,
          reachR: 1,
          handR: [-0.06, 1.72, 0.22],
        },
      },
      {
        t: 0.5,
        s: {
          hipsTurn: [0, -20, 0],
          head: [4, 0, 0],
          tool: [0.05, 0.64, 0.3],
          toolUp: [-0.05, 1, -0.05],
          toolFace: [0, 0.05, 1],
          gripL: 0.5,
          holdR: 0,
          reachR: 1,
          handR: [-0.06, 1.94, 0.22],
        },
      },
      {
        t: 0.66,
        s: {
          hipsTurn: [0, -30, 0],
          head: [14, 0, 4],
          tool: [-0.12, 1.08, 0.28],
          toolUp: [0.12, 0.55, 0.85],
          toolFace: [0, 0.85, -0.55],
          reachR: 1,
          holdR: 0.9,
          handR: [-0.14, 1.12, 0.22],
        },
      },
      { t: 0.82, s: {} },
      { t: 0.97, s: { tool: [-0.085, 1.412, 0.345] } },
    ],
    steps: 44,
  },

  // Geweer met grendel: na elk schot de grendel over
  rifle: {
    held: { leftOn: 'tool' },
    guard: [
      { t: 0, s: lean(1, { head: [3, 4, 0] }) },
      { t: 0.3, s: lean(1, { head: [0, 32, 0] }) },
      { t: 0.55, s: lean(1, { head: [4, 0, 0] }) },
      { t: 0.8, s: lean(1, { head: [0, -28, 0] }) },
    ],
    march: {
      holdR: 1,
      gripR: -0.1,
      tool: [-0.19, 1.1, 0.19],
      toolUp: [0.02, 0.9, -0.43],
      toolFace: [0, -0.43, -0.9],
      elbowR: 12,
    },
    rush: {
      holdR: 1,
      holdL: 1,
      gripL: 0.4,
      tool: [-0.24, 0.96, 0.16],
      toolUp: [0.34, 0.5, 0.8],
      toolFace: [0, 0.85, -0.5],
      elbowR: 24,
      elbowL: 34,
    },
    fightBase: {
      hips: [0, -0.05, 0],
      hipsTurn: [3, -42, 0],
      spine: [8, -12, 0],
      head: [7, 2, 9],
      footL: [0.1, 0, 0.26],
      footR: [-0.1, 0, -0.22],
      soleL: [0, 10],
      soleR: [0, 58],
      holdR: 1,
      holdL: 1,
      gripL: 0.38,
      elbowL: 30,
      elbowR: 70,
      tool: [-0.085, 1.39, 0.34],
      toolUp: [0.03, 0.01, 1],
      toolFace: [0, 1, 0],
    },
    fight: [
      { t: 0, ease: 'even', s: {} },
      {
        t: 0.04,
        ease: 'settle',
        s: { tool: [-0.1, 1.41, 0.28], toolUp: [0.03, 0.09, 1], spine: [3, -14, 0] },
      },
      { t: 0.14, s: { tool: [-0.1, 1.33, 0.32], toolUp: [0.03, 0.1, 1], head: [12, 0, 8] } },
      {
        t: 0.26,
        s: {
          tool: [-0.1, 1.31, 0.32],
          toolUp: [0.03, 0.12, 1],
          head: [16, 0, 8],
          holdR: 0,
          reachR: 1,
          handR: [-0.2, 1.37, 0.3],
        },
      },
      {
        t: 0.36,
        s: {
          tool: [-0.1, 1.31, 0.32],
          toolUp: [0.03, 0.12, 1],
          head: [16, 0, 8],
          holdR: 0,
          reachR: 1,
          handR: [-0.2, 1.37, 0.18],
        },
      },
      {
        t: 0.46,
        s: {
          tool: [-0.1, 1.32, 0.32],
          toolUp: [0.03, 0.1, 1],
          head: [14, 0, 8],
          holdR: 0,
          reachR: 1,
          handR: [-0.19, 1.37, 0.31],
        },
      },
      { t: 0.64, s: {} },
      { t: 0.97, s: { tool: [-0.085, 1.392, 0.345] } },
    ],
    steps: 32,
  },

  // Piek: een heel lange speer in twee handen
  pike: {
    held: { leftOn: 'tool' },
    guard: [
      { t: 0, s: lean(1, { head: [3, 4, 0] }) },
      { t: 0.3, s: lean(1, { head: [0, 30, 0] }) },
      { t: 0.55, s: lean(-1, { head: [4, 0, 0] }) },
      { t: 0.8, s: lean(-1, { head: [0, -28, 0] }) },
    ],
    march: {
      holdR: 1,
      holdL: 1,
      gripL: 0.36,
      tool: [-0.24, 0.98, 0.18],
      toolUp: [0.1, 0.96, 0.16],
      elbowR: 14,
      elbowL: 40,
    },
    rush: {
      holdR: 1,
      holdL: 1,
      gripL: 0.42,
      tool: [-0.24, 0.98, 0.0],
      toolUp: [0.18, 0.5, 0.86],
      elbowR: 18,
      elbowL: 34,
    },
    fightBase: {
      ...ready,
      holdR: 1,
      holdL: 1,
      gripL: 0.56,
      elbowR: 70,
      elbowL: 34,
      tool: [-0.24, 1.2, -0.1],
      toolUp: [0.12, 0.0, 1],
    },
    fight: [
      { t: 0, ease: 'hit', s: { ...lunge, tool: [-0.16, 1.2, 0.24], toolUp: [0.08, 0.0, 1], gripL: 0.36 } },
      { t: 0.09, ease: 'settle', s: { tool: [-0.2, 1.2, 0.02], gripL: 0.5 } },
      { t: 0.26, s: {} },
      { t: 0.41, s: { hips: [0, -0.06, -0.06], tool: [-0.26, 1.3, -0.22], toolUp: [0.12, 0.03, 1] } },
      {
        t: 0.5,
        ease: 'hit',
        s: { ...lunge, tool: [-0.16, 1.3, 0.22], toolUp: [0.08, -0.06, 1], gripL: 0.36 },
      },
      { t: 0.59, ease: 'settle', s: { tool: [-0.2, 1.26, 0.0], toolUp: [0.1, -0.03, 1], gripL: 0.5 } },
      { t: 0.76, s: {} },
      { t: 0.91, s: { hips: [0, -0.06, -0.06], tool: [-0.26, 1.18, -0.22], toolUp: [0.12, 0.02, 1] } },
    ],
  },

  // Automatisch geweer of straalwapen: kort aan de schouder, met een klein schokje per schot
  gun: {
    held: { leftOn: 'tool' },
    guard: [
      { t: 0, s: lean(1, { head: [3, 4, 0] }) },
      { t: 0.25, s: lean(1, { head: [2, 40, 0], spine: [2, 10, 4] }) },
      { t: 0.5, s: lean(-1, { head: [6, 0, 0] }) },
      { t: 0.75, s: lean(-1, { head: [2, -38, 0], spine: [2, -10, -4] }) },
    ],
    march: {
      holdR: 1,
      holdL: 1,
      gripL: 0.3,
      tool: [-0.13, 1.1, 0.23],
      toolUp: [0.66, -0.5, 0.55],
      toolFace: [0.3, 0.86, 0.3],
      elbowR: 30,
      elbowL: 34,
    },
    rush: {
      holdR: 1,
      holdL: 1,
      gripL: 0.3,
      tool: [-0.15, 1.12, 0.22],
      toolUp: [0.72, 0.36, 0.58],
      toolFace: [-0.2, 0.9, -0.3],
      elbowR: 30,
      elbowL: 34,
    },
    fightBase: {
      hips: [0, -0.08, 0.02],
      hipsTurn: [5, -34, 0],
      spine: [10, -10, 0],
      head: [8, 0, 9],
      footL: [0.11, 0, 0.27],
      footR: [-0.12, 0, -0.22],
      soleL: [0, 8],
      soleR: [8, 50],
      holdR: 1,
      holdL: 1,
      gripL: 0.31,
      elbowL: 26,
      elbowR: 50,
      tool: [-0.09, 1.37, 0.3],
      toolUp: [0.03, 0.0, 1],
      toolFace: [0, 1, 0],
    },
    fight: [
      { t: 0, ease: 'even', s: {} },
      {
        t: 0.18,
        ease: 'settle',
        s: { tool: [-0.092, 1.378, 0.272], toolUp: [0.03, 0.03, 1], spine: [8, -11, 0] },
      },
      { t: 0.7, s: {} },
    ],
    steps: 10,
  },
};

/** Waar het wapen is bij rustig op wacht staan. */
const AT_EASE: Record<HandWeapon, Partial<Stance>> = {
  spear: {
    ...SHIELD_SIDE,
    holdR: 1,
    gripR: 0.06,
    tool: [-0.34, 0.97, 0.16],
    toolUp: [0.03, 1, 0.02],
    elbowR: 20,
  },
  sword: {
    ...SHIELD_SIDE,
    holdR: 1,
    tool: [-0.33, 0.88, 0.14],
    toolUp: [-0.06, -0.5, 0.85],
    toolFace: [0, -0.85, -0.5],
    elbowR: 20,
  },
  // (de kop van de bijl op de grond, beide handen op de steel)
  great: {
    holdR: 1,
    holdL: 1,
    gripR: 0.02,
    gripL: 0.14,
    tool: [-0.02, 0.98, 0.3],
    toolUp: [0.02, -1, 0.1],
    toolFace: [0, 0.1, 1],
    elbowR: 45,
    elbowL: 45,
  },
  javelin: {
    ...SHIELD_SIDE,
    holdR: 1,
    tool: [-0.33, 0.78, 0.16],
    gripR: 0.2,
    toolUp: [0.03, 1, 0.02],
    elbowR: 20,
  },
  knife: {
    hips: [0, -0.09, 0],
    spine: [17, 0, 0],
    footL: [0.13, 0, 0.14],
    footR: [-0.14, 0, -0.14],
    armL: [34, 20, 50, 0],
    holdR: 1,
    tool: [-0.25, 1.0, 0.3],
    toolUp: [0.12, 0.2, 0.97],
    toolFace: [0, 1, -0.1],
    elbowR: 30,
  },
  torch: {
    holdR: 1,
    tool: [-0.31, 1.33, 0.26],
    toolUp: [-0.08, 1, 0.12],
    toolFace: [0, -0.1, 1],
    elbowR: 30,
  },
  sling: { holdR: 1, tool: [-0.29, 0.86, 0.1], toolUp: [0, -1, 0.02], toolFace: [0, 0, 1], elbowR: 14 },
  bow: {
    holdL: 1,
    gripL: 0,
    other: [0.31, 0.92, 0.14],
    otherUp: [0.06, 0.96, 0.26],
    otherFace: [0.3, -0.26, 0.92],
    elbowL: 16,
    toolSize: 0,
  },
  // (de kolf naast de voet, de hand hoog aan de loop)
  musket: {
    holdR: 1,
    gripR: 0.56,
    tool: [-0.27, 0.375, 0.14],
    toolUp: [0.02, 1, -0.01],
    toolFace: [0, -0.01, -1],
    elbowR: 20,
  },
  rifle: {
    holdR: 1,
    gripR: 0.5,
    tool: [-0.27, 0.375, 0.14],
    toolUp: [0.02, 1, -0.01],
    toolFace: [0, -0.01, -1],
    elbowR: 20,
  },
  pike: {
    holdR: 1,
    gripR: 0.1,
    tool: [-0.31, 1.02, 0.18],
    toolUp: [0.03, 1, 0.0],
    elbowR: 20,
  },
  gun: {
    holdR: 1,
    holdL: 1,
    gripL: 0.3,
    tool: [-0.12, 1.1, 0.24],
    toolUp: [0.68, -0.56, 0.42],
    toolFace: [0.3, 0.8, 0.45],
    elbowR: 26,
    elbowL: 30,
  },
};

/** Maakt alle bewegingen van soldaten klaar: 'spearGuard', 'spearMarch', 'spearRush', 'spearRun', 'spearFight'. */
export function bakeFightClips(): void {
  for (const name of Object.keys(FAMILIES) as HandWeapon[]) {
    const f = FAMILIES[name],
      finish = f.finish ?? (s => s);
    // Op wacht en bij het lopen hangt de pees los en ligt er geen pijl op
    const calm = name === 'bow' || name === 'sling' ? (s: Stance) => finish(s, 0.3) : (s: Stance) => s;
    const guard = keyed(f.guard, AT_EASE[name]);
    humanClip(name + 'Guard', { steps: 32, seconds: 10 }, f.held, t => calm(breathe(guard(t), t, 4)));
    const chest: Holding = { ...f.held, toolOnChest: true, otherOnChest: true, handsOnChest: true };
    carrying(WALK, chest, name + 'March', { ...f.march });
    carrying(JOG, chest, name + 'Rush', { ...f.rush });
    carrying(charge, chest, name + 'Run', { ...f.rush });
    const fight = keyed(f.fight, f.fightBase);
    humanClip(name + 'Fight', { steps: f.steps ?? 36, seconds: 1 }, f.held, t => finish(fight(t), t));
  }
  // Een aanvoerder die zijn mannen aanvuurt: wapen omhoog
  const shout = keyed(
    [
      { t: 0, s: { tool: [-0.26, 1.78, 0.1], toolUp: [-0.1, 1, 0.1] } },
      { t: 0.5, s: { tool: [-0.27, 1.9, 0.1], toolUp: [0.05, 1, 0.15], hips: [0, 0.01, 0] } },
    ],
    { ...SHIELD_SIDE, holdR: 1, toolFace: [0, 0, 1], head: [-8, 0, 0], elbowR: 40 },
  );
  humanClip('shout', { steps: 16, seconds: 0.9 }, { leftOn: 'other' }, t => {
    const s = shout(t);
    return { ...s, head: [s.head[0], 8 * wave(t), 0] };
  });
}
