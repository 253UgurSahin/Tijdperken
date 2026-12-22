// Welke kleren, welk wapen en welk paard bij elke ruiter horen.
import { BOSS_SCALE } from '../../data/bosses';
import { HORSE_PART } from './beasts';
import type { Look } from './dress';
import type { RideWeapon } from './rideclips';
import { riderKind } from './riders';
import type { Dress } from './uniforms';
import { pick01, pickOne } from './vec';

/** Een soort ruiter: zijn kleren, zijn wapen en hoe zijn paard eruitziet. */
export interface Rider extends Dress {
  weapon: RideWeapon;
  /** Wat het paard draagt, en kleuren om uit te kiezen: [vacht, manen]. */
  tack: number[];
  coats: [number, number][];
}
const BAY: [number, number] = [0x6e4328, 0x17100c],
  CHESTNUT: [number, number] = [0x8a5230, 0x6e4224],
  BROWN: [number, number] = [0x4a3222, 0x130d09],
  GREY: [number, number] = [0xb3aea4, 0x7f7b74],
  WHITE: [number, number] = [0xd8d2c6, 0xc4bcae],
  DUN: [number, number] = [0xa58a60, 0x2e241a],
  BLACK: [number, number] = [0x2c2724, 0x12100e];

const RIDERS: Record<string, Rider> = {
  knight: {
    kind: riderKind('knight'),
    weapon: 'lance',
    size: 1.06,
    clothA: [0x6a5a48],
    clothB: [0x4a4238],
    tack: [HORSE_PART.saddle, HORSE_PART.cloth, HORSE_PART.armour, HORSE_PART.bridle],
    coats: [BAY, BROWN, GREY, WHITE, BLACK],
  },
  cuirassier: {
    kind: riderKind('cuirassier'),
    weapon: 'sabre',
    size: 1.04,
    clothA: [0xd8d0bc],
    clothB: [0xd8d0bc],
    beard: 0.4,
    tack: [HORSE_PART.saddle, HORSE_PART.blanket, HORSE_PART.bridle],
    coats: [BAY, BROWN, BLACK, CHESTNUT],
  },
  raider: {
    kind: riderKind('raider'),
    weapon: 'sabre',
    size: 1,
    clothA: [0x6a5a48, 0x5e4a38, 0x4f4a44, 0x6e4a3a],
    clothB: [0x4a3a2c, 0x3f3a38, 0x54463a],
    beard: 0.8,
    longBeard: 0.3,
    tack: [HORSE_PART.saddle, HORSE_PART.bridle],
    coats: [DUN, CHESTNUT, BAY, BROWN],
  },
  baas3: {
    kind: riderKind('baas3'),
    weapon: 'sabre',
    size: 1.04 * BOSS_SCALE,
    clothA: [0x3f3a38],
    clothB: [0x3a3632],
    tack: [HORSE_PART.saddle, HORSE_PART.cloth, HORSE_PART.armour, HORSE_PART.bridle, HORSE_PART.gold],
    coats: [BLACK],
  },
};
export const riderOf = (key: string): Rider | undefined => RIDERS[key];

/** Losse delen (nummers) samen in één getal. */
export const bits = (parts: number[]): number => parts.reduce((sum, part) => sum | (1 << (part - 1)), 0);

/** Het paard van iemand: elke ruiter houdt zijn eigen kleur paard. */
export function horseLook(rider: Rider, id: number): Look {
  const [coat, mane] = pickOne(rider.coats, pick01(id * 5.3 + 2));
  return {
    kind: 'paard',
    clothA: 0x7a6a50,
    clothB: 0x4a4238,
    hair: mane,
    skin: coat,
    parts: bits(rider.tack),
    size: rider.size * (0.98 + 0.05 * pick01(id * 9.1)),
    woman: false,
  };
}

/** Vacht en manen van een trekpaard. */
export const horseCoat = (id: number): [number, number] =>
  pickOne([BAY, CHESTNUT, BROWN, DUN, BLACK], pick01(id * 6.1));
