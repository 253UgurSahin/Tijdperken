// Hoe ruiters en de bemanning van geschut eruitzien. Hun paard is een eigen figuur (zie beasts.ts).
import {
  crest,
  crown,
  cuirass,
  epaulettes,
  limbGuard,
  metalHelmet,
  morion,
  sash,
  shoulderGuards,
  strap,
} from './armour';
import { arms, feet, hands, legs, neck } from './body';
import { defineFigure } from './draw';
import { HUMAN } from './rig';
import { KIND, TINT, type ShapeBuilder, type TubeLook } from './shape';
import { GOLD, KIT, STEEL, person } from './soldiers';
import { lance, shield, spear, sword } from './weapons';
import { belt, brimHat, capHat, cloak, collar, hatRings, hood, shoulderCape, tunic } from './wear';

/** Een grote helm die het hele hoofd bedekt, met een smalle kijkspleet. */
function greatHelm(b: ShapeBuilder, look: TubeLook = {}): void {
  b.tube(
    hatRings([
      [1.5, 0.098],
      [1.57, 0.112],
      [1.64, 0.112, 1],
      [1.715, 0.108],
      [1.775, 0.082],
      [1.795, 0.02],
    ]),
    {
      seg: 12,
      along: [0, 1, 0],
      kind: KIND.metal,
      colour: STEEL,
      bone: HUMAN.head,
      capEnd: 'soft',
      ...look,
    },
  );
  b.box([0, 1.652, 0.1], [0.15, 0.012, 0.03], {
    colour: '#15130f',
    kind: KIND.rubber,
    bone: HUMAN.head,
    upTo: 1,
  });
  b.box([0, 1.6, 0.117], [0.014, 0.16, 0.012], {
    colour: '#d8b255',
    kind: KIND.metal,
    bone: HUMAN.head,
    upTo: 1,
  });
}

/** Eretekens van een veteraan te paard: mantel en gouden schouders. */
function honours(b: ShapeBuilder): void {
  cloak(b, { part: KIT.cloak, tint: TINT.team, hem: 0.62, wide: 0.12, trim: '#d8cfb2' });
  shoulderGuards(b, { part: KIT.gold, colour: GOLD, big: 0.034, long: 0.42 });
}

/** Een ridder: maliën, wapenrok in teamkleur, dichte helm met pluim, schild en lans. */
function knight(b: ShapeBuilder): void {
  neck(b, 'm');
  hands(b, { fist: true, colour: '#8f959b', tint: TINT.none, kind: KIND.metal });
  arms(b, 'm', { kind: KIND.mail, colour: '#8a8f96', loose: 0.014 });
  legs(b, 'm', { kind: KIND.mail, colour: '#8a8f96', loose: 0.012, under: 0.62 });
  tunic(b, 'm', {
    hem: 0.62,
    flare: 0.1,
    loose: 0.026,
    sleeve: 0,
    tint: TINT.team,
    trim: '#e6dfc8',
    folds: 6,
  });
  belt(b, 'm', { colour: '#4a3322', loose: 0.034, buckle: GOLD });
  shoulderGuards(b, { colour: STEEL, big: 0.036, long: 0.36 });
  limbGuard(b, 'arm', 0.8, 1.86, { colour: STEEL, thick: 0.018 });
  limbGuard(b, 'leg', 0.8, 1.9, { colour: STEEL, thick: 0.018 });
  feet(b, { colour: '#8f959b', kind: KIND.metal, high: 0.12, sole: '#4a4a48' });
  greatHelm(b);
  crest(b, { tint: TINT.team, high: 0.13, thick: 0.022, from: 40, to: 200, radius: 0.1 });
  honours(b);
  lance(b);
  shield(b, {
    w: 0.24,
    h: 0.31,
    shape: 'heater',
    dome: 0.05,
    rim: '#c9a24a',
    sign: 'cross',
    signColour: '#ece6d4',
  });
}

/** Een kurassier: blinkend borstharnas over een jas in teamkleur, helm met kam en een sabel. */
function cuirassier(b: ShapeBuilder): void {
  person(b, { hair: false });
  arms(b, 'm', { tint: TINT.team, kind: KIND.cloth, loose: 0.018 });
  limbGuard(b, 'arm', 1.68, 1.96, { kind: KIND.cloth, colour: '#d9d2be', thick: 0.02 });
  legs(b, 'm', { colour: '#d8d0bc', kind: KIND.cloth, loose: 0.012, under: 0.76 });
  tunic(b, 'm', {
    hem: 0.76,
    flare: 0.07,
    loose: 0.016,
    sleeve: 0,
    tint: TINT.team,
    trim: '#d8b255',
    folds: 5,
  });
  cuirass(b, { colour: STEEL, loose: 0.034, hem: 1.04, ridge: 0.05 });
  sash(b, { loose: 0.044, tint: TINT.none, colour: '#e9e2cc' });
  collar(b, 'm', { colour: '#e9e2cc', wide: 0.03, loose: 0.03 });
  epaulettes(b);
  strap(b, { side: -1, wide: 0.05, out: 0.05, colour: '#e9e2cc' });
  feet(b, { colour: '#17120f', high: 0.44, big: 0.012, sole: '#0d0b0a' });
  metalHelmet(b, { colour: STEEL, cheeks: true, nose: false, rim: true, point: 0.0 });
  crest(b, { colour: '#1d1814', high: 0.09, thick: 0.02, from: 40, to: 215, radius: 0.125 });
  honours(b);
  sword(b, 'sabre', { hilt: 'gold' });
}

/** Een roofridder uit de steppe: bontmuts, geschubd leer en een kromme sabel. */
function raider(b: ShapeBuilder): void {
  person(b, { wild: 0.2 });
  arms(b, 'm', { tint: TINT.clothA, kind: KIND.cloth, loose: 0.02, looseEnd: 0.016 });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, loose: 0.026, looseEnd: 0.03, under: 0.6 });
  tunic(b, 'm', {
    hem: 0.6,
    flare: 0.09,
    loose: 0.02,
    sleeve: 0,
    tint: TINT.clothA,
    trim: '#8a6a3a',
    folds: 6,
  });
  cuirass(b, { colour: '#5f4330', kind: KIND.leather, loose: 0.03, hem: 1.02 });
  sash(b, { loose: 0.04 });
  shoulderGuards(b, { colour: '#5f4330', kind: KIND.leather, big: 0.026, long: 0.5 });
  limbGuard(b, 'arm', 1.3, 1.9, { kind: KIND.leather, colour: '#3f2c1f', thick: 0.014 });
  collar(b, 'm', { tint: TINT.team, wide: 0.06, loose: 0.034 });
  feet(b, { colour: '#33241a', high: 0.36, big: 0.014 });
  b.tube(
    hatRings([
      [1.655, 0.108],
      [1.675, 0.128],
      [1.71, 0.125, 1],
      [1.735, 0.1],
      [1.8, 0.06, 1],
      [1.845, 0.012],
    ]),
    {
      seg: 11,
      along: [0, 1, 0],
      kind: KIND.fur,
      colour: '#4a3626',
      bone: HUMAN.head,
      capEnd: 'soft',
      dye: (_, ring) => (ring > 2 ? '#7a4a34' : null),
    },
  );
  sword(b, 'sabre', { hilt: 'bronze' });
}

/** Roderik de Zwarte Ridder: zwart harnas met goud, een kroon om de helm en een lang zwaard. */
function roderik(b: ShapeBuilder): void {
  neck(b, 'm');
  const black: TubeLook = { colour: '#3b3d42', kind: KIND.metal };
  hands(b, { fist: true, ...black, tint: TINT.none });
  arms(b, 'm', { kind: KIND.mail, colour: '#4a4c52', loose: 0.016 });
  legs(b, 'm', { kind: KIND.mail, colour: '#4a4c52', loose: 0.014, under: 0.6 });
  tunic(b, 'm', { hem: 0.6, flare: 0.1, loose: 0.026, sleeve: 0, tint: TINT.team, trim: GOLD, folds: 6 });
  cuirass(b, { ...black, loose: 0.038, hem: 1.04, ridge: 0.06 });
  shoulderGuards(b, { ...black, big: 0.06, long: 0.5 });
  shoulderGuards(b, { colour: GOLD, big: 0.048, long: 0.2 });
  limbGuard(b, 'arm', 0.6, 1.88, { ...black, thick: 0.024 });
  limbGuard(b, 'leg', 0.6, 1.9, { ...black, thick: 0.024 });
  belt(b, 'm', { colour: GOLD, kind: KIND.metal, loose: 0.04, high: 0.05 });
  feet(b, { ...black, high: 0.14, sole: '#17171a' });
  greatHelm(b, black);
  crown(b, { radius: 0.112, y: 1.735 });
  cloak(b, { tint: TINT.team, hem: 0.3, wide: 0.17, trim: GOLD });
  sword(b, 'great', { hilt: 'gold' });
  shield(b, {
    w: 0.26,
    h: 0.34,
    shape: 'heater',
    dome: 0.05,
    rim: GOLD,
    sign: 'cross',
    signColour: '#1d1d20',
  });
}

/** Losse dingen in de handen van een kanonnier: aanstamper of lontstok. */
export const CREW_PART = { ramrod: 10, match: 11 } as const;
function crewTools(b: ShapeBuilder): void {
  const ram: TubeLook = { part: CREW_PART.ramrod, bone: HUMAN.toolR, colour: '#8a6741' };
  b.rod([0, -0.25, 0], [0, 1.25, 0], 0.014, ram);
  b.rod([0, 1.18, 0], [0, 1.36, 0], 0.05, { ...ram, seg: 8, colour: '#c9bfa4', kind: KIND.fur });
  const stick: TubeLook = { part: CREW_PART.match, bone: HUMAN.toolR, colour: '#7a5a38' };
  b.rod([0, -0.4, 0], [0, 0.62, 0], 0.012, stick);
  b.ball([0, 0.64, 0], [0.018, 0.026, 0.018], {
    ...stick,
    kind: KIND.glow,
    colour: '#ff9a4a',
    seg: 5,
    rows: 3,
  });
}

/** Bemanning in de middeleeuwen: tuniek in teamkleur en een kap. */
function crewOld(b: ShapeBuilder): void {
  person(b, { wild: 0.1 });
  tunic(b, 'm', {
    hem: 0.62,
    flare: 0.05,
    loose: 0.018,
    sleeve: 1.6,
    tint: TINT.team,
    trim: '#d8cfb2',
    folds: 6,
  });
  arms(b, 'm', { tint: TINT.skin, from: 1.5 });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, loose: 0.01, under: 0.62 });
  belt(b, 'm', { colour: '#4a3322', loose: 0.026, pouch: '#6e4c30' });
  feet(b, { colour: '#3e2c1e', high: 0.15 });
  hood(b, 'm', { tint: TINT.clothA, part: KIT.optionA });
  capHat(b, 'beanie', { tint: TINT.clothA, part: KIT.optionB });
  honours(b);
}
/** Kanonniers in de Gouden Eeuw: hemdsmouwen, wambuis in teamkleur, hoed of helm. */
function crewPowder(b: ShapeBuilder): void {
  person(b, { wild: 0.05 });
  arms(b, 'm', { colour: '#ddd5c0', kind: KIND.cloth, loose: 0.026, looseEnd: 0.014, to: 1.9 });
  tunic(b, 'm', {
    hem: 0.8,
    flare: 0.05,
    loose: 0.02,
    sleeve: 0,
    tint: TINT.team,
    trim: '#d8cfb2',
    folds: 5,
  });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, to: 1.15, loose: 0.03, looseEnd: 0.03, under: 0.8 });
  legs(b, 'm', { colour: '#cfc6b0', kind: KIND.cloth, from: 1.1, loose: 0.006 });
  belt(b, 'm', { colour: '#3a281b', loose: 0.03, buckle: '#b08a3a', pouch: '#5a3f28' });
  collar(b, 'm', { colour: '#e6dfcd', wide: 0.045, loose: 0.03 });
  feet(b, { colour: '#241a13', high: 0.1 });
  brimHat(b, { part: KIT.optionA, colour: '#3a332c', brim: 0.14, tall: 0.09, droop: 0.01, band: '#8a7a58' });
  morion(b, { part: KIT.optionB });
  honours(b);
  crewTools(b);
}
/** Artilleristen: uniform in teamkleur met pet. */
function crewModern(b: ShapeBuilder): void {
  person(b, { wild: 0.0 });
  tunic(b, 'm', { hem: 0.78, flare: 0.03, loose: 0.02, tint: TINT.team, sleeveWide: 0.012, folds: 4 });
  arms(b, 'm', { tint: TINT.team, kind: KIND.cloth, loose: 0.014 });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, loose: 0.018, looseEnd: 0.01, under: 0.78 });
  belt(b, 'm', { colour: '#33241a', loose: 0.028, buckle: '#b9a15a' });
  strap(b, { side: 1, wide: 0.034, out: 0.03, colour: '#33241a' });
  feet(b, { colour: '#1d1612', high: 0.3 });
  capHat(b, 'flat', { tint: TINT.team });
  capHat(b, 'peak', { colour: '#1a1613' });
  honours(b);
  crewTools(b);
}
/** De menner van een strijdwagen: korte tuniek, blote armen en een hoofdband in teamkleur. */
function charioteer(b: ShapeBuilder): void {
  person(b, { wild: 0.12 });
  tunic(b, 'm', {
    hem: 0.62,
    flare: 0.05,
    loose: 0.018,
    sleeve: 0.5,
    tint: TINT.clothA,
    trim: '#b08a4a',
    folds: 6,
  });
  arms(b, 'm', { tint: TINT.skin, from: 0.45 });
  legs(b, 'm', { tint: TINT.skin, under: 0.62 });
  cuirass(b, { colour: '#7a5638', kind: KIND.leather, loose: 0.026, hem: 1.0 });
  sash(b, { loose: 0.036 });
  limbGuard(b, 'arm', 1.3, 1.9, { kind: KIND.leather, colour: '#5a3d26', thick: 0.012 });
  feet(b, { colour: '#4e3826', high: 0.13 });
  metalHelmet(b, { colour: '#c08a45', cheeks: true, nose: false, rim: false, point: 0.03 });
  shoulderCape(b, 'm', { part: KIT.cloak, tint: TINT.team, from: 1.22, loose: 0.04 });
  shoulderGuards(b, { part: KIT.gold, colour: GOLD, big: 0.034, long: 0.42 });
}

/** De speerwerper naast de menner. */
function chariotSpear(b: ShapeBuilder): void {
  charioteer(b);
  spear(b, 'bronze', { long: 2.3, grip: 0.9 });
  shield(b, { w: 0.29, h: 0.29, dome: 0.07, rim: '#c08a45', sign: 'ring', signColour: '#e6d9ba' });
}

/** De naam van een ruiter of bemanningslid als figuur. */
export const riderKind = (key: string): string => 'ruiter-' + key;
defineFigure(riderKind('knight'), knight);
defineFigure(riderKind('cuirassier'), cuirassier);
defineFigure(riderKind('raider'), raider);
defineFigure(riderKind('baas3'), roderik);
defineFigure('bemanning-3', crewOld);
defineFigure('bemanning-4', crewPowder);
defineFigure('bemanning-5', crewModern);
defineFigure('menner', charioteer);
defineFigure('wagenstrijder', chariotSpear);
