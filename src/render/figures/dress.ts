// Wie draagt wat: elke dorpeling krijgt zijn eigen kleren, haar, huid en hoed. Zelfde nummer = zelfde uiterlijk.
import { PART, villagerKind } from './people';
import { pick01 } from './vec';

/** Het uiterlijk van één mens. Kleuren zijn getallen (0xrrggbb). */
export interface Look {
  kind: string;
  clothA: number;
  clothB: number;
  hair: number;
  skin: number;
  /** Welke losse delen (hoed, baard, schort) te zien zijn. */
  parts: number;
  /** Grootte ten opzichte van gemiddeld. */
  size: number;
  woman: boolean;
}

export const SKIN = [0xe0b48e, 0xd3a078, 0xc78f66, 0xb27a52, 0x8f5d3c, 0x6b4430, 0xdeb491];
export const HAIR = [0x241a14, 0x3a2819, 0x5a3d24, 0x7a5530, 0xa67c43, 0xc29c5c, 0x7d3f22, 0x7f786d];

/** Kleuren van de kleding per tijdperk: eerst het hoofdkledingstuk, dan de rest (broek, rok, mantel, muts). */
const CLOTHES: [number[], number[]][] = [
  // Steentijd: huiden
  [
    [0x8a6a48, 0x7a5a3c, 0x9a7a54, 0x6b4e36, 0xa3886a],
    [0x5e4630, 0x4c3a2a, 0x7d674a, 0xa9957a],
  ],
  // Brons- en ijzertijd: wol, geverfd met planten
  [
    [0x8f4a38, 0x4a6280, 0xa88a48, 0xa09078, 0x6e5440, 0x5f6b45, 0x85827a, 0x9c6a4a],
    [0x6a6350, 0x574636, 0x7a6a58, 0x4f5a55, 0x83705a, 0x6e4438],
  ],
  [
    [0x7f4236, 0x43607c, 0x9c8040, 0x958a74, 0x64503e, 0x566745, 0x6f7276, 0x8d5c42],
    [0x5f5a4a, 0x50443a, 0x74665a, 0x47545a, 0x7c6a54, 0x64413a],
  ],
  // Middeleeuwen
  [
    [0x5c6a80, 0x66714e, 0x865442, 0xa08148, 0x7d7a70, 0x704348, 0xa89c84, 0x556b6b],
    [0x4f4032, 0x6b5646, 0x5a3f34, 0x44525e, 0x7a6a54, 0x6e3f38],
  ],
  // Gouden Eeuw
  [
    [0x4b4848, 0x5a4534, 0x34465e, 0x64343a, 0x44543f, 0x6f6c68, 0x7a5a3c],
    [0x4a3a30, 0x3d4247, 0x6e5b48, 0x54403a, 0x5b6058],
  ],
  // Industrie
  [
    [0x5b5148, 0x3f4a55, 0x6e4a3c, 0x55604c, 0x746a5c, 0x6b5a64],
    [0x43403e, 0x564839, 0x39424c, 0x6a5e50],
  ],
  // Modern
  [
    [0x4f6f8a, 0x8c3f3a, 0x5f7d55, 0xb9b2a4, 0x3f4752, 0xb5813f, 0x7a6a8a, 0x3a6a6a],
    [0x3e4a63, 0x54617a, 0x3a3d42, 0x6b6250],
  ],
  // Dronetijdperk
  [
    [0x5c6a72, 0x8d979c, 0x3f5c6b, 0x6b5a4a, 0xa8553a, 0x56705c],
    [0x3a434c, 0x4c4f52, 0x5a5348],
  ],
  // Sterrentijdperk
  [
    [0xc9d2da, 0xaab7c2, 0xd8d2c6, 0x8fa5b5, 0xb8c4bc],
    [0x6a7885, 0x515e6a, 0x7d7a85],
  ],
];
/** Kies uit een rijtje met een toevalsgetal van 0 tot 1. */
export const pickFrom = <T>(list: T[], r: number): T =>
  list[Math.min(list.length - 1, Math.floor(r * list.length))];
const bit = (part: number) => 1 << (part - 1);

/** Losse delen kiezen: hoed of kapsel, baard, schort. `r` geeft steeds een ander toevalsgetal. */
function chooseParts(age: number, woman: boolean, handsOn: boolean, r: (n: number) => number): number {
  const hat = r(1),
    P = PART;
  let parts = 0,
    covered = false;
  const wear = (part: number) => {
    parts |= bit(part);
    covered = true;
  };
  if (woman) {
    if (age === 0) {
      if (hat < 0.15) wear(P.cap);
    } else if (age <= 2) {
      if (hat < 0.3) wear(P.hood);
    } else if (age === 3) {
      if (hat < 0.38) wear(P.cap);
      else if (hat < 0.56) wear(P.hat);
      else if (hat < 0.66) wear(P.hood);
    } else if (age === 4) {
      if (hat < 0.62) wear(P.cap);
      else if (hat < 0.76) wear(P.hat);
    } else if (age === 5) {
      if (hat < 0.3) wear(P.cap);
      else if (hat < 0.45) wear(P.hat);
    }
  } else {
    if (age === 0) {
      if (hat < 0.22) wear(P.cap);
    } else if (age <= 2) {
      if (hat < 0.24) wear(P.cap);
    } else if (age === 3) {
      if (hat < 0.24) wear(P.hood);
      else if (hat < 0.44) wear(P.cap);
      else if (hat < 0.58) wear(P.hat);
    } else if (age === 4) {
      if (hat < 0.48) wear(P.hat);
      else if (hat < 0.7) wear(P.cap);
    } else if (age === 5) {
      if (hat < 0.62) wear(P.cap);
      else if (hat < 0.74) wear(P.hat);
    }
    const chin = r(2);
    if (chin < (age === 0 ? 0.55 : age < 3 ? 0.24 : age < 6 ? 0.14 : 0)) parts |= bit(P.longBeard);
    else if (chin < (age < 3 ? 0.8 : age < 6 ? 0.52 : 0.26)) parts |= bit(P.beard);
  }
  // Vanaf de moderne tijd: helm en veiligheidsvest op het werk, anders een pet of een jas
  if (age === 6) {
    if (handsOn) {
      wear(P.hat);
      parts |= bit(P.extra);
    } else if (hat < 0.24) wear(P.cap);
    else if (r(7) < 0.4) parts |= bit(P.cloak);
  } else if (age === 7) {
    if (handsOn) wear(P.hat);
    else if (hat < 0.2) wear(P.cap);
    if (r(7) < 0.4) parts |= bit(P.extra);
    if (r(8) < 0.5) parts |= bit(P.extra2);
  } else if (age === 8) {
    if (hat < 0.3) wear(P.cap);
    if (r(7) < 0.45) parts |= bit(P.extra);
    if (r(8) < 0.5) parts |= bit(P.extra2);
  }
  if (!covered) {
    const hair = r(3);
    if (woman) parts |= bit(hair < 0.5 ? P.knot : P.longHair);
    else parts |= bit(hair < (age === 0 ? 0.35 : age < 5 ? 0.72 : 0.94) ? P.shortHair : P.longHair);
  } else if (woman && r(3) < 0.4) parts |= bit(P.longHair);
  else if (!woman) parts |= bit(P.shortHair);
  // Schort en mantel
  if (age > 0 && age < 6 && r(4) < (woman ? 0.6 : 0.16)) parts |= bit(P.apron);
  if (age < 6 && age !== 3 && r(5) < (age === 0 ? 0.45 : 0.2)) parts |= bit(P.cloak);
  return parts;
}

/** Het uiterlijk van een dorpeling: hangt af van zijn nummer, het tijdperk en zijn taak. */
export function villagerLook(id: number, age: number, job: string): Look {
  // (de verschuiving is uitgezocht: zo lijken de eerste dorpelingen van een nieuw dorp niet op elkaar)
  const r = (n: number) => pick01(id * 17.3 + n * 5.7 + 714.84),
    a = Math.min(8, Math.max(0, age)),
    woman = r(0) < 0.46,
    [first, second] = CLOTHES[a],
    // (werk waarbij je in latere tijdperken een helm draagt)
    handsOn = job !== 'food' && job !== 'auto';
  const main = pickFrom(first, r(10)),
    rest = pickFrom(second, r(11)),
    old = r(12) < 0.08;
  return {
    kind: villagerKind(a, woman ? 'v' : 'm'),
    clothA: main,
    clothB: rest,
    hair: old ? HAIR[7] : pickFrom(HAIR.slice(0, 7), r(13)),
    skin: pickFrom(SKIN, r(14)),
    parts: chooseParts(a, woman, handsOn, r),
    size: (woman ? 0.94 : 1.01) * (0.96 + 0.08 * r(15)),
    woman,
  };
}
