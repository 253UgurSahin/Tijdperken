// Welk figuur, welk wapen en welke kleuren bij elke soldaat en vijand horen. Zelfde nummer = zelfde uiterlijk.
import { BOSS_SCALE } from '../../data/bosses';
import type { FoeRole } from '../../data/foes';
import { HAIR, SKIN, pickFrom, type Look } from './dress';
import type { Weapon } from './fightclips';
import { FOE_KEYS, ROGUE, foeKind } from './foes';
import type { Shot } from './shots';
import { KIT, soldierKind } from './soldiers';
import { pick01 } from './vec';

/** De kleren van een soort soldaat of vijand. */
export interface Dress {
  kind: string;
  /** Grootte ten opzichte van een gewone dorpeling. */
  size: number;
  /** Kleuren waaruit elk zijn eigen kleren kiest. */
  clothA: number[];
  clothB: number[];
  /** Kans op een baard, en hoeveel daarvan een lange is. */
  beard?: number;
  longBeard?: number;
  /** Losse delen: van elk rijtje krijgt iedereen er één (0 = niets). */
  choose?: number[][];
}
/** Iemand te voet heeft ook een eigen wapen en misschien vuur en rook bij een schot. */
export interface Uniform extends Dress {
  weapon: Weapon;
  shot?: Shot;
  /** Straal van de ring op de grond, als hij groter is dan een mens (tegels). */
  wide?: number;
  /** Heeft een brandende fakkel in zijn hand. */
  torch?: boolean;
}

const FURS = [0x8a6a48, 0x7a5a3c, 0x9a7a54, 0x6b4e36],
  DARK_FURS = [0x5e4630, 0x4c3a2a, 0x7d674a],
  HOSE = [0x4f4032, 0x5a4a3a, 0x44525e, 0x4a4238];

const UNIFORMS: Record<string, Uniform> = {
  spear: {
    kind: soldierKind('spear'),
    weapon: 'spear',
    size: 1.1,
    clothA: FURS,
    clothB: DARK_FURS,
    beard: 0.75,
    longBeard: 0.4,
  },
  slinger: {
    kind: soldierKind('slinger'),
    weapon: 'sling',
    size: 1.06,
    clothA: [0x9a8a68, 0x8a7a5c, 0x7d6a4c],
    clothB: DARK_FURS,
    beard: 0.5,
  },
  warrior: {
    kind: soldierKind('warrior'),
    weapon: 'sword',
    size: 1.12,
    clothA: [0xa04a38, 0x8c4434, 0xb8a078],
    clothB: HOSE,
    beard: 0.45,
  },
  swordsman: {
    kind: soldierKind('swordsman'),
    weapon: 'sword',
    size: 1.12,
    clothA: HOSE,
    clothB: [0x5a4c3a, 0x4a4238, 0x6b5a44],
    beard: 0.6,
  },
  berserker: {
    kind: soldierKind('berserker'),
    weapon: 'great',
    size: 1.17,
    clothA: [0x6b4e36, 0x5a4331, 0x7a5c40],
    clothB: [0x4a4238, 0x5a4a3a],
    beard: 1,
    longBeard: 0.85,
  },
  javelin: {
    kind: soldierKind('javelin'),
    weapon: 'javelin',
    size: 1.08,
    clothA: FURS,
    clothB: HOSE,
    beard: 0.35,
    choose: [[KIT.optionA, KIT.optionB]],
  },
  archer: {
    kind: soldierKind('archer'),
    weapon: 'bow',
    size: 1.08,
    clothA: [0x9a8a64, 0x7a6a4c, 0x6b6f52, 0x8a7458],
    clothB: HOSE,
    beard: 0.5,
  },
  musketeer: {
    kind: soldierKind('musketeer'),
    weapon: 'musket',
    size: 1.1,
    clothA: [0x6a5a48, 0x5a4a3c, 0x7a6a50, 0x565048],
    clothB: [0x4a3a30, 0x54463a, 0x3f3a38],
    beard: 0.7,
    shot: 'powder',
  },
  pikeman: {
    kind: soldierKind('pikeman'),
    weapon: 'pike',
    size: 1.12,
    clothA: [0x7a5a40, 0x6a5a48, 0x5f5548],
    clothB: [0x5a4c42, 0x4a3f36],
    beard: 0.6,
  },
  rifle: {
    kind: soldierKind('rifle'),
    weapon: 'rifle',
    size: 1.1,
    clothA: HOSE,
    clothB: HOSE,
    beard: 0.35,
    shot: 'rifle',
  },
  soldier: {
    kind: soldierKind('soldier'),
    weapon: 'gun',
    size: 1.1,
    clothA: [0x6f7052, 0x787658, 0x666a4c],
    clothB: [0x5a5a44, 0x62604a],
    beard: 0.2,
    choose: [[0, 0, 0, KIT.optionA]],
    shot: 'gun',
  },
  exo: {
    kind: soldierKind('exo'),
    weapon: 'gun',
    size: 1.24,
    clothA: [0x8a949c, 0x7f8a92],
    clothB: [0x2c3238],
    shot: 'gun',
  },
  plasma: {
    kind: soldierKind('plasma'),
    weapon: 'gun',
    size: 1.14,
    clothA: [0xdfe5ea, 0xd2dae0],
    clothB: [0x2f3840],
    shot: 'ray',
  },
  mech: {
    kind: 'machine-mech',
    weapon: 'mech',
    size: 2.05,
    clothA: [0x8a949c, 0x7f8a92, 0x949a96],
    clothB: [0x2c3238],
    shot: 'mech',
    wide: 0.42,
  },

  // Vijanden
  plunder: {
    kind: foeKind('plunder'),
    weapon: 'sword',
    size: 1.06,
    clothA: [0x5e4a38, 0x6a4a38, 0x54463a, 0x6b5a44],
    clothB: [0x4a3a2c, 0x57422f, 0x3d3026],
    beard: 0.8,
    longBeard: 0.4,
    choose: [
      [KIT.optionA, KIT.optionB],
      [0, KIT.optionC],
    ],
  },
  barbarian: {
    kind: foeKind('barbarian'),
    weapon: 'sword',
    size: 1.15,
    clothA: [0x5a4433, 0x6b5038, 0x4a3a2e],
    clothB: DARK_FURS,
    beard: 0.9,
    longBeard: 0.6,
    choose: [
      [KIT.optionA, KIT.optionB],
      [0, 0, KIT.optionC],
    ],
  },
  pirate: {
    kind: foeKind('pirate'),
    weapon: 'musket',
    size: 1.07,
    clothA: [0x3f3a52, 0x6e2f2a, 0x34465a],
    clothB: [0x4a3f36, 0x3a3a40, 0x5a4030],
    beard: 0.7,
    longBeard: 0.3,
    choose: [
      [KIT.optionA, KIT.optionA, KIT.optionB],
      [0, 0, KIT.optionC],
    ],
    shot: 'powder',
  },
  merc: {
    kind: foeKind('merc'),
    weapon: 'rifle',
    size: 1.09,
    clothA: [0x4a4038, 0x3f3a36, 0x55463a],
    clothB: [0x3d362e, 0x2f2c2a],
    beard: 0.6,
    choose: [[KIT.optionA, KIT.optionA, KIT.optionB]],
    shot: 'rifle',
  },
  spacepirate: {
    kind: foeKind('spacepirate'),
    weapon: 'gun',
    size: 1.13,
    clothA: [0x6f665c, 0x5f5a58, 0x7a6450],
    clothB: [0x3a302a, 0x2f2a2c],
    choose: [[0, KIT.optionA]],
    shot: 'ray',
  },

  // Schutters van de rovers: zelfde wapens als jouw soldaten, maar armoediger en donkerder gekleed
  roofslinger: {
    kind: soldierKind('slinger'),
    weapon: 'sling',
    size: 1.02,
    clothA: [0x5e4a38, 0x54463a],
    clothB: [0x4a3a2c, 0x3d3026],
    beard: 0.7,
  },
  speerwerper: {
    kind: soldierKind('javelin'),
    weapon: 'javelin',
    size: 1.1,
    clothA: [0x5a4433, 0x4a3a2e],
    clothB: DARK_FURS,
    beard: 0.8,
    choose: [[KIT.optionA, KIT.optionB]],
  },
  boogschutter: {
    kind: soldierKind('archer'),
    weapon: 'bow',
    size: 1.06,
    clothA: [0x4a4038, 0x3f3a36],
    clothB: [0x3d362e, 0x2f2c2a],
    beard: 0.5,
  },

  // Kampioenen te voet
  baas1: {
    kind: foeKind('baas1'),
    weapon: 'great',
    size: 1.12 * BOSS_SCALE,
    clothA: [0x5e4a38],
    clothB: [0x4a3a2c],
  },
  baas2: {
    kind: foeKind('baas2'),
    weapon: 'sword',
    size: 1.14 * BOSS_SCALE,
    clothA: [0x5a3a33],
    clothB: [0x4a3a2c],
  },
  baas4: {
    kind: foeKind('baas4'),
    weapon: 'musket',
    size: 1.1 * BOSS_SCALE,
    clothA: [0x4a3f5a],
    clothB: [0x4a3f36],
    shot: 'powder',
  },
  baas5: {
    kind: foeKind('baas5'),
    weapon: 'rifle',
    size: 1.1 * BOSS_SCALE,
    clothA: [0x33364a],
    clothB: [0x3d362e],
    shot: 'rifle',
  },
  baas8: {
    kind: foeKind('baas8'),
    weapon: 'gun',
    size: 1.12 * BOSS_SCALE,
    clothA: [0x4a4550],
    clothB: [0x3a302a],
    shot: 'ray',
  },
};
/** De kleren van dieven, brandstichters en sluipers, per soort vijand (het nummer uit FOES in data/units.ts). */
const ROGUE_CLOTHES: Record<number, [number[], number[]]> = {
  1: [
    [0x5e4a38, 0x54463a],
    [0x3f3226, 0x4a3b2b],
  ],
  2: [
    [0x5a4433, 0x4a3a2e],
    [0x3b2f25, 0x47392a],
  ],
  3: [
    [0x4d4a42, 0x454038],
    [0x2f3330, 0x3a3630],
  ],
  4: [
    [0x3f3a52, 0x34465a],
    [0x26303e, 0x2f2a3a],
  ],
  5: [
    [0x4a4038, 0x3f3a36],
    [0x2b2b2d, 0x35312c],
  ],
  8: [
    [0x5f5a58, 0x4f4a55],
    [0x2a2436, 0x24282f],
  ],
};
for (const [type, [clothA, clothB]] of Object.entries(ROGUE_CLOTHES))
  for (const role of ['thief', 'torch', 'sneak'] as const)
    UNIFORMS[role + type] = {
      kind: foeKind('rogue'),
      weapon: role === 'torch' ? 'torch' : 'knife',
      size: role === 'thief' ? 1.02 : 1.06,
      clothA,
      clothB,
      choose: [[role === 'torch' ? ROGUE.torch : ROGUE.knife]],
      torch: role === 'torch',
    };

/** Rollen met de wapens van een soldaat of een machine, per soort vijand. */
const ROLE_FIGURES: Partial<Record<FoeRole, Record<number, string>>> = {
  archer: { 1: 'roofslinger', 2: 'speerwerper', 3: 'boogschutter' },
  ram: { 3: 'ram', 4: 'bombard', 5: 'fieldgun', 8: 'mech' },
};
/** Welk figuur bij een gewone vijand hoort: dat van zijn soort, of dat van zijn rol als die er anders uitziet. */
export function foeFigure(type: number, role?: FoeRole): string {
  const rogue = role === 'thief' || role === 'torch' || role === 'sneak';
  if (rogue && ROGUE_CLOTHES[type]) return role + type;
  return (role && ROLE_FIGURES[role]?.[type]) ?? FOE_KEYS[type];
}

/** Het tenue bij een sleutel ('archer', 'plunder', 'baas4'), of undefined als het geen soldaat te voet is. */
export const uniformOf = (key: string): Uniform | undefined => UNIFORMS[key];

const bit = (part: number): number => (part ? 1 << (part - 1) : 0);

/** Hoe deze soldaat eruitziet: kleren, haar en baard hangen af van zijn nummer, mantel en goud van zijn rang. */
export function fighterLook(u: Dress, id: number, rank: number): Look {
  const r = (n: number) => pick01(id * 13.7 + n * 7.3);
  let parts = bit(r(1) < 0.7 ? KIT.shortHair : KIT.longHair);
  if (r(2) < (u.beard ?? 0)) parts |= bit(r(3) < (u.longBeard ?? 0.12) ? KIT.longBeard : KIT.beard);
  (u.choose ?? []).forEach((list, i) => (parts |= bit(pickFrom(list, r(4 + i)))));
  if (rank >= 2) parts |= bit(KIT.cloak);
  if (rank >= 3) parts |= bit(KIT.gold);
  return {
    kind: u.kind,
    clothA: pickFrom(u.clothA, r(7)),
    clothB: pickFrom(u.clothB, r(8)),
    hair: r(9) < 0.06 ? HAIR[7] : pickFrom(HAIR.slice(0, 7), r(12)),
    skin: pickFrom(SKIN, r(10)),
    parts,
    size: u.size * (0.97 + 0.06 * r(11)),
    woman: false,
  };
}
