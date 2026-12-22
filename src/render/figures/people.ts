// Hoe dorpelingen eruitzien: per tijdperk een man en een vrouw, met losse hoeden, kapsels en schorten.
import { arms, feet, hands, head, legs, neck, torso, type Sex } from './body';
import { defineFigure } from './draw';
import { KIND, TINT, type ShapeBuilder } from './shape';
import {
  apron,
  beard,
  belt,
  brimHat,
  capHat,
  cloak,
  collar,
  hairKnot,
  headScarf,
  hood,
  onHead,
  openCoat,
  shoulderCape,
  tunic,
  wraps,
} from './wear';

/** De losse delen van een dorpeling: elk figuur toont er een paar, zodat niet iedereen hetzelfde is. */
export const PART = {
  shortHair: 1,
  longHair: 2,
  knot: 3,
  beard: 4,
  longBeard: 5,
  hat: 6,
  cap: 7,
  hood: 8,
  apron: 9,
  cloak: 10,
  extra: 11,
  extra2: 12,
  /** Een sjaal in de kleur van zijn dorp (alleen met meer spelers). */
  scarf: 13,
} as const;

/** Haar en baarden: in elk tijdperk hetzelfde, alleen wilder in het begin. */
function hairParts(b: ShapeBuilder, sex: Sex, wild: number, knot: 'bun' | 'tail' | 'braid'): void {
  onHead(b, sex, { part: PART.shortHair, out: 0.013 + wild * 0.012, wild });
  onHead(b, sex, {
    part: PART.longHair,
    out: 0.017 + wild * 0.012,
    side: 1.5,
    nape: 1.4,
    brow: 1.706,
    wild: wild + 0.06,
  });
  onHead(b, sex, { part: PART.knot, out: 0.012, side: 1.63, nape: 1.565, brow: 1.7 });
  hairKnot(b, knot, { part: PART.knot });
  if (sex === 'm') {
    beard(b, { part: PART.beard, long: 0.006, full: 0.01 });
    beard(b, { part: PART.longBeard, long: 0.07, full: 0.02 });
  }
}
const basics = (b: ShapeBuilder, sex: Sex) => {
  head(b, sex);
  neck(b, sex);
  hands(b);
  collar(b, sex, { part: PART.scarf, tint: TINT.team, wide: 0.085, loose: 0.034 });
};

/** Steentijd: huiden en bont, blote armen, voetlappen. */
function stoneAge(b: ShapeBuilder, sex: Sex): void {
  basics(b, sex);
  hairParts(b, sex, 0.35, 'braid');
  tunic(b, sex, {
    hem: sex === 'm' ? 0.62 : 0.5,
    flare: 0.045,
    loose: 0.018,
    sleeve: 0,
    kind: KIND.fur,
    tint: TINT.clothA,
    folds: 5,
  });
  belt(b, sex, { colour: '#4a3624', loose: 0.016, pouch: '#7a5a3a' });
  arms(b, sex, { tint: TINT.skin });
  legs(b, sex, { tint: TINT.skin, under: sex === 'm' ? 0.62 : 0.5 });
  wraps(b, sex, { colour: '#8a6d4a', kind: KIND.fur, from: 1.3, thick: 0.018 });
  feet(b, { colour: '#6b4d31', high: 0.13, big: 0.004 });
  shoulderCape(b, sex, { part: PART.cloak, kind: KIND.fur, tint: TINT.clothB, from: 1.26, ragged: true });
  onHead(b, sex, {
    part: PART.cap,
    kind: KIND.fur,
    tint: TINT.clothB,
    out: 0.026,
    brow: 1.706,
    side: 1.6,
    nape: 1.52,
  });
}

/** Brons- en ijzertijd: een wollen hemd met riem, beenwindsels en een mantel. */
function earlyWool(b: ShapeBuilder, sex: Sex): void {
  basics(b, sex);
  hairParts(b, sex, 0.14, 'braid');
  if (sex === 'm') {
    tunic(b, sex, {
      hem: 0.6,
      flare: 0.05,
      tint: TINT.clothA,
      sleeve: 1.15,
      sleeveWide: 0.02,
      trim: '#e8dcc0',
    });
    arms(b, sex, { tint: TINT.skin, from: 1.1 });
    legs(b, sex, { tint: TINT.clothB, kind: KIND.cloth, loose: 0.012, under: 0.6 });
    wraps(b, sex, { colour: '#a8977a', thick: 0.022 });
  } else {
    tunic(b, sex, {
      hem: 0.14,
      flare: 0.13,
      tint: TINT.clothA,
      sleeve: 1.3,
      sleeveWide: 0.024,
      trim: '#e8dcc0',
      folds: 9,
    });
    arms(b, sex, { tint: TINT.skin, from: 1.25 });
    legs(b, sex, { tint: TINT.skin, from: 1.1 });
  }
  belt(b, sex, { colour: '#5a3d26', buckle: '#b08a3a', pouch: '#6e4c30' });
  feet(b, { colour: '#4e3826', high: 0.13 });
  cloak(b, { part: PART.cloak, tint: TINT.clothB, hem: 0.52 });
  headScarf(b, sex, { part: PART.hood, tint: TINT.clothB });
  capHat(b, 'beanie', { part: PART.cap, tint: TINT.clothB });
  apron(b, sex, {
    part: PART.apron,
    colour: '#b9a684',
    hem: sex === 'm' ? 0.62 : 0.34,
    flare: sex === 'm' ? 0.05 : 0.105,
    folds: sex === 'm' ? 7 : 9,
  });
}

/** Middeleeuwen: tuniek en hozen, of een lange jurk; kap, witte muts of strohoed. */
function medieval(b: ShapeBuilder, sex: Sex): void {
  basics(b, sex);
  hairParts(b, sex, 0.05, 'braid');
  if (sex === 'm') {
    tunic(b, sex, { hem: 0.64, flare: 0.055, tint: TINT.clothA, sleeve: 2, sleeveWide: 0.01, folds: 8 });
    legs(b, sex, { tint: TINT.clothB, kind: KIND.cloth, loose: 0.008, under: 0.64 });
    feet(b, { colour: '#4a3526', high: 0.2 });
  } else {
    tunic(b, sex, {
      hem: 0.06,
      flare: 0.17,
      tint: TINT.clothA,
      sleeve: 2,
      sleeveWide: 0.012,
      folds: 9,
      loose: 0.01,
    });
    feet(b, { colour: '#4a3526', high: 0.12 });
  }
  belt(b, sex, { colour: '#4a3222', buckle: '#9a9486', pouch: '#5e4229' });
  hood(b, sex, { part: PART.hood, tint: TINT.clothB });
  if (sex === 'm') {
    onHead(b, sex, {
      part: PART.cap,
      kind: KIND.cloth,
      colour: '#ddd6c4',
      out: 0.008,
      brow: 1.712,
      side: 1.58,
      nape: 1.555,
    });
    brimHat(b, {
      part: PART.hat,
      kind: KIND.straw,
      colour: '#d8b970',
      brim: 0.185,
      tall: 0.085,
      droop: 0.02,
      bend: 0.03,
    });
  } else {
    headScarf(b, sex, { part: PART.cap, colour: '#e4ddcc', tint: TINT.none });
    onHead(b, sex, {
      part: PART.hat,
      kind: KIND.cloth,
      tint: TINT.clothB,
      out: 0.02,
      brow: 1.716,
      side: 1.555,
      nape: 1.46,
    });
  }
  apron(b, sex, {
    part: PART.apron,
    colour: '#d2c7ae',
    hem: sex === 'm' ? 0.66 : 0.26,
    flare: sex === 'm' ? 0.055 : 0.135,
    folds: sex === 'm' ? 8 : 9,
  });
}

/** Gouden Eeuw: wambuis, pofbroek en kousen, of een lijfje met wijde rok; witte kraag, vilthoed of kapje. */
function goldenAge(b: ShapeBuilder, sex: Sex): void {
  basics(b, sex);
  hairParts(b, sex, 0.05, 'bun');
  if (sex === 'm') {
    tunic(b, sex, {
      hem: 0.86,
      flare: 0.03,
      waist: 1.07,
      tint: TINT.clothA,
      sleeve: 1.95,
      sleeveWide: 0.012,
      loose: 0.018,
    });
    legs(b, sex, { tint: TINT.clothB, kind: KIND.cloth, to: 1.12, loose: 0.045, looseEnd: 0.022 });
    legs(b, sex, { colour: '#cfc8b6', kind: KIND.cloth, from: 1.05, loose: 0.003 });
    belt(b, sex, { colour: '#3a2a1e', at: 1.05, loose: 0.018, buckle: '#c2a04a' });
    feet(b, { colour: '#2a221c', high: 0.115, sole: '#1c1713' });
    brimHat(b, {
      part: PART.hat,
      colour: '#3a332c',
      brim: 0.18,
      tall: 0.115,
      droop: 0.004,
      top: 0.076,
      band: '#6e5a3a',
      bend: 0.05,
    });
    capHat(b, 'beanie', { part: PART.cap, tint: TINT.clothB });
  } else {
    tunic(b, sex, {
      hem: 0.05,
      flare: 0.2,
      waist: 1.08,
      tint: TINT.clothB,
      sleeve: 0,
      folds: 11,
      loose: 0.012,
    });
    torso(b, sex, { from: 1.05, to: 1.49, loose: 0.018, tint: TINT.clothA, kind: KIND.cloth });
    arms(b, sex, { tint: TINT.clothA, kind: KIND.cloth, to: 1.35, loose: 0.018, looseEnd: 0.02 });
    arms(b, sex, { tint: TINT.skin, from: 1.3 });
    feet(b, { colour: '#2a221c', high: 0.115 });
    onHead(b, sex, {
      part: PART.cap,
      kind: KIND.cloth,
      colour: '#ece7da',
      out: 0.018,
      crown: 0.012,
      brow: 1.71,
      side: 1.6,
      nape: 1.56,
    });
    brimHat(b, { part: PART.hat, kind: KIND.straw, colour: '#cdb074', brim: 0.17, tall: 0.06, droop: 0.022 });
  }
  collar(b, sex, { colour: '#ece7da', wide: 0.07 });
  apron(b, sex, {
    part: PART.apron,
    colour: '#dcd6c6',
    hem: sex === 'm' ? 0.6 : 0.22,
    flare: sex === 'm' ? 0.05 : 0.17,
    loose: 0.02,
    folds: sex === 'm' ? 7 : 11,
  });
  // (ruim genoeg om over de witte kraag te vallen)
  shoulderCape(b, sex, { part: PART.cloak, tint: TINT.clothB, from: 1.27, loose: 0.05 });
}

/** Industrie: hemd met vest, broek en pet, of blouse, lange rok en omslagdoek. */
function industrial(b: ShapeBuilder, sex: Sex): void {
  basics(b, sex);
  hairParts(b, sex, 0.03, 'bun');
  if (sex === 'm') {
    torso(b, sex, { from: 0.88, loose: 0.014, colour: '#d8d2c2', kind: KIND.cloth });
    arms(b, sex, { colour: '#d8d2c2', kind: KIND.cloth, to: 1.25, loose: 0.014, looseEnd: 0.02 });
    arms(b, sex, { tint: TINT.skin, from: 1.2 });
    legs(b, sex, { tint: TINT.clothB, kind: KIND.cloth, loose: 0.018, looseEnd: 0.02 });
    torso(b, sex, { from: 0.8, to: 1.02, loose: 0.012, tint: TINT.clothB, kind: KIND.cloth });
    openCoat(b, sex, { tint: TINT.clothA, hem: 0.95, gap: 20, loose: 0.022, top: 1.425 });
    capHat(b, 'flat', { part: PART.cap, tint: TINT.clothA });
    brimHat(b, {
      part: PART.hat,
      colour: '#4a423a',
      brim: 0.135,
      tall: 0.1,
      droop: 0,
      top: 0.082,
      band: '#26211c',
    });
    feet(b, { colour: '#2c241d', high: 0.18, sole: '#191512' });
  } else {
    torso(b, sex, { from: 1.0, loose: 0.014, tint: TINT.clothA, kind: KIND.cloth });
    arms(b, sex, { tint: TINT.clothA, kind: KIND.cloth, loose: 0.02, looseEnd: 0.008 });
    tunic(b, sex, {
      hem: 0.05,
      top: 1.09,
      waist: 1.08,
      flare: 0.17,
      tint: TINT.clothB,
      sleeve: 0,
      folds: 10,
      loose: 0.02,
    });
    feet(b, { colour: '#2c241d', high: 0.14 });
    onHead(b, sex, {
      part: PART.cap,
      kind: KIND.cloth,
      tint: TINT.clothB,
      out: 0.016,
      brow: 1.712,
      side: 1.56,
      nape: 1.49,
    });
    brimHat(b, {
      part: PART.hat,
      kind: KIND.straw,
      colour: '#cfb98a',
      brim: 0.15,
      tall: 0.07,
      droop: 0.004,
      band: '#6a3a34',
    });
  }
  belt(b, sex, { colour: '#33261c', loose: 0.022, high: 0.035, buckle: '#a89a7a' });
  apron(b, sex, {
    part: PART.apron,
    colour: sex === 'm' ? '#6d5138' : '#ded8ca',
    hem: sex === 'm' ? 0.55 : 0.24,
    flare: sex === 'm' ? 0.04 : 0.145,
    loose: 0.026,
    bib: true,
    folds: sex === 'm' ? 7 : 10,
  });
  shoulderCape(b, sex, { part: PART.cloak, tint: TINT.clothB, from: 1.22 });
}

/** Modern: spijkerbroek en shirt of jas, met een veiligheidsvest en bouwhelm op het werk. */
function modern(b: ShapeBuilder, sex: Sex): void {
  basics(b, sex);
  hairParts(b, sex, 0.03, 'tail');
  torso(b, sex, { from: 0.86, loose: 0.018, tint: TINT.clothA, kind: KIND.cloth });
  arms(b, sex, { tint: TINT.clothA, kind: KIND.cloth, to: 1.05, loose: 0.018, looseEnd: 0.026 });
  arms(b, sex, { tint: TINT.skin, from: 1.0 });
  legs(b, sex, { tint: TINT.clothB, kind: KIND.cloth, loose: 0.014, looseEnd: 0.016 });
  feet(b, { colour: '#8d8a84', high: 0.115, sole: '#e6e2da' });
  belt(b, sex, { colour: '#2c2620', at: 0.97, loose: 0.012, high: 0.035, buckle: '#a8a8a8', upTo: 0 });
  // Vest met lichte banden
  openCoat(b, sex, {
    part: PART.extra,
    hem: 0.92,
    gap: 6,
    loose: 0.032,
    top: 1.455,
    colour: '#e8792a',
    dye: (_, i) => (b.lod === 0 && (i === 2 || i === 4) ? '#eef0d8' : null),
  });
  openCoat(b, sex, { part: PART.cloak, hem: 0.86, gap: 14, loose: 0.034, tint: TINT.clothB });
  arms(b, sex, { part: PART.cloak, tint: TINT.clothB, kind: KIND.cloth, loose: 0.028, looseEnd: 0.02 });
  capHat(b, 'helmet', { part: PART.hat, colour: '#f2c230' });
  capHat(b, 'peak', { part: PART.cap, tint: TINT.clothB });
}

/** Dronetijdperk: sportieve jas en broek met lichtstrips, bril en headset. */
function droneAge(b: ShapeBuilder, sex: Sex): void {
  basics(b, sex);
  hairParts(b, sex, 0.03, 'tail');
  torso(b, sex, { from: 0.86, loose: 0.022, tint: TINT.clothA, kind: KIND.cloth });
  arms(b, sex, { tint: TINT.clothA, kind: KIND.cloth, loose: 0.018, looseEnd: 0.01 });
  legs(b, sex, { tint: TINT.clothB, kind: KIND.cloth, loose: 0.012, looseEnd: 0.01 });
  feet(b, { colour: '#d9dde0', high: 0.15, big: 0.004, sole: '#3b6f8c' });
  collar(b, sex, { colour: '#39434c', wide: 0.03, loose: 0.024 });
  lightStrips(b, '#59d8ff');
  capHat(b, 'peak', { part: PART.cap, tint: TINT.clothB });
  capHat(b, 'helmet', { part: PART.hat, colour: '#e9ecee' });
  openCoat(b, sex, { part: PART.extra, hem: 0.9, gap: 10, loose: 0.036, top: 1.45, colour: '#39434c' });
  glasses(b, PART.extra2, '#7fe3ff');
}

/** Sterrentijdperk: een glad pak met panelen en licht. */
function starAge(b: ShapeBuilder, sex: Sex): void {
  basics(b, sex);
  hairParts(b, sex, 0.02, 'bun');
  torso(b, sex, { from: 0.8, loose: 0.012, tint: TINT.clothA, kind: KIND.paint });
  arms(b, sex, { tint: TINT.clothA, kind: KIND.paint, loose: 0.01, looseEnd: 0.012 });
  legs(b, sex, { tint: TINT.clothB, kind: KIND.paint, loose: 0.008, looseEnd: 0.01 });
  feet(b, { colour: '#eceff2', kind: KIND.paint, high: 0.3, big: 0.004, sole: '#4a5560' });
  belt(b, sex, { colour: '#4a5560', kind: KIND.paint, at: 1.03, loose: 0.012, buckle: '#9ff0ff' });
  collar(b, sex, { colour: '#4a5560', kind: KIND.paint, wide: 0.03, loose: 0.02 });
  lightStrips(b, '#8ff3ff');
  openCoat(b, sex, {
    part: PART.extra,
    kind: KIND.paint,
    hem: 1.12,
    gap: 8,
    loose: 0.03,
    top: 1.44,
    colour: '#dfe5ea',
  });
  onHead(b, sex, {
    part: PART.cap,
    kind: KIND.paint,
    colour: '#dfe5ea',
    out: 0.018,
    brow: 1.71,
    side: 1.585,
    nape: 1.54,
  });
  glasses(b, PART.extra2, '#a8f6ff');
}

/** Smalle lichtstrips langs armen en borst. */
function lightStrips(b: ShapeBuilder, colour: string): void {
  if (b.lod > 1) return;
  for (const side of [1, -1]) {
    b.box([side * 0.1, 1.31, 0.143], [0.012, 0.11, 0.01], { colour, kind: KIND.glow, bone: 2 });
    b.box([side * 0.258, 1.33, 0.006], [0.012, 0.012, 0.06], {
      colour,
      kind: KIND.glow,
      bone: side > 0 ? 5 : 8,
      upTo: 0,
    });
  }
}
/** Een slimme bril. */
function glasses(b: ShapeBuilder, part: number, colour: string): void {
  b.box([0, 1.641, 0.096], [0.125, 0.026, 0.012], {
    part,
    colour,
    kind: KIND.glass,
    bone: 4,
    upTo: 1,
    bevel: 0.3,
  });
  for (const side of [1, -1])
    b.box([side * 0.076, 1.645, 0.045], [0.006, 0.012, 0.1], {
      part,
      colour: '#2e353b',
      kind: KIND.paint,
      bone: 4,
      upTo: 0,
    });
}

const ERAS = [stoneAge, earlyWool, earlyWool, medieval, goldenAge, industrial, modern, droneAge, starAge];
/** De naam van een dorpeling-figuur in dit tijdperk. */
export const villagerKind = (age: number, sex: Sex): string =>
  'dorp' + (age === 2 ? 1 : Math.min(8, Math.max(0, age))) + sex;

for (let age = 0; age < ERAS.length; age++)
  if (age !== 2)
    for (const sex of ['m', 'v'] as const) defineFigure(villagerKind(age, sex), b => ERAS[age](b, sex));
