// Hoe vijanden te voet eruitzien: plunderaars, barbaren, kapers, huurlingen en ruimtepiraten, en hun kampioenen.
// Zij dragen donkere en roestbruine kleren, met hier en daar de vijandkleur (die komt uit het teamvak).
import {
  alongStrap,
  bandana,
  cuirass,
  crown,
  epaulettes,
  horns,
  limbGuard,
  metalHelmet,
  sash,
  shoulderGuards,
  strap,
  torc,
  tricorn,
  visorHelmet,
} from './armour';
import { arms, feet, hands, legs, neck, torso } from './body';
import { defineFigure } from './draw';
import { HUMAN } from './rig';
import { KIND, TINT, type ShapeBuilder, type TubeLook } from './shape';
import { GOLD, IRON, KIT, person } from './soldiers';
import type { V3 } from './vec';
import { battleAxe, club, handAxe, longGun, mace, rayGun, shield, sword } from './weapons';
import {
  beard,
  belt,
  brimHat,
  capHat,
  cloak,
  collar,
  hood,
  onHead,
  openCoat,
  shoulderCape,
  tunic,
  wraps,
} from './wear';

const UP: V3 = [0, 1, 0],
  RIGHT = HUMAN.toolR;

/** Plunderaar: vodden, een vacht over de schouder en een knots of bijl. */
function plunderer(b: ShapeBuilder): void {
  person(b, { wild: 0.35 });
  tunic(b, 'm', {
    hem: 0.6,
    flare: 0.05,
    loose: 0.018,
    sleeve: 0.4,
    sleeveWide: 0.03,
    tint: TINT.clothA,
    folds: 6,
    // (rafels: de onderrand is ongelijk)
    fold: (angle, i) => (i === 0 ? 1 + 0.1 * Math.sin((angle * Math.PI) / 19) : 1),
  });
  arms(b, 'm', { tint: TINT.skin, from: 0.35 });
  shoulderCape(b, 'm', { kind: KIND.fur, tint: TINT.clothB, from: 1.24, loose: 0.046, ragged: true });
  belt(b, 'm', { colour: '#33251a', loose: 0.02, high: 0.06, pouch: '#5a4029' });
  limbGuard(b, 'arm', 1.4, 1.9, { kind: KIND.cloth, tint: TINT.team, thick: 0.01 });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, from: 0.15, loose: 0.014, under: 0.6 });
  wraps(b, 'm', { colour: '#5d4a34', kind: KIND.fur, from: 1.25, thick: 0.027 });
  feet(b, { colour: '#3e2e20', high: 0.13, big: 0.003 });
  bandana(b, { part: KIT.optionC, out: 0.024 });
  club(b, { part: KIT.optionA });
  handAxe(b, 'iron', { part: KIT.optionB });
}

/** Barbaar: blote borst met oorlogsverf, een bontkilt en een rond schild. */
function barbarian(b: ShapeBuilder): void {
  person(b, { wild: 0.45 });
  torso(b, 'm', { tint: TINT.skin, kind: KIND.skin, from: 0.94 });
  arms(b, 'm', { tint: TINT.skin });
  strap(b, { side: 1, wide: 0.05, out: 0.006, low: 1.06, tint: TINT.team, kind: KIND.cloth });
  strap(b, { side: -1, wide: 0.05, out: 0.004, low: 1.06, tint: TINT.team, kind: KIND.cloth });
  limbGuard(b, 'arm', 0.42, 0.58, { colour: '#8d6a34', thick: 0.006 });
  limbGuard(b, 'arm', 1.25, 1.88, { kind: KIND.leather, colour: '#4a3322', thick: 0.012 });
  tunic(b, 'm', {
    hem: 0.6,
    top: 1.05,
    flare: 0.055,
    loose: 0.024,
    sleeve: 0,
    kind: KIND.fur,
    tint: TINT.clothA,
    folds: 5,
  });
  belt(b, 'm', { colour: '#2e2118', loose: 0.03, high: 0.09, buckle: '#a4823f' });
  legs(b, 'm', { tint: TINT.skin, under: 0.6 });
  wraps(b, 'm', { colour: '#5a4431', kind: KIND.fur, from: 1.15, thick: 0.022 });
  feet(b, { colour: '#3e2e20', high: 0.14, big: 0.004 });
  metalHelmet(b, {
    part: KIT.optionC,
    colour: '#6f6a62',
    cheeks: false,
    nose: true,
    rim: false,
    point: 0.05,
  });
  shoulderCape(b, 'm', { part: KIT.optionC, kind: KIND.fur, tint: TINT.clothA, from: 1.25, loose: 0.05 });
  handAxe(b, 'iron', { part: KIT.optionA });
  sword(b, 'iron', { part: KIT.optionB });
  shield(b, {
    w: 0.31,
    h: 0.31,
    dome: 0.04,
    rim: '#3d3024',
    boss: 'iron',
    sign: 'halves',
    signColour: '#2c2621',
  });
}

/** Wat een schurk bij zich heeft (losse delen): een mes of een fakkel, en een zak met gestolen spullen. */
export const ROGUE = { knife: KIT.optionA, torch: KIT.optionB, loot: KIT.optionC } as const;
/** De top van zijn fakkel, vanaf de hand (meters): daar komen de vlammen uit. */
export const TORCH_TOP: V3 = [0, 0.56, 0];

/** Dief, brandstichter en sluiper: kap op, doek voor de mond, donkere kleren en zachte laarzen. */
function rogue(b: ShapeBuilder): void {
  person(b, { hair: false, gloves: '#2a211a' });
  tunic(b, 'm', { hem: 0.7, flare: 0.04, loose: 0.016, sleeve: 0.95, tint: TINT.clothA, folds: 4 });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, from: 0.1, loose: 0.01, under: 0.7 });
  wraps(b, 'm', { colour: '#3a2d22', kind: KIND.leather, from: 1.2, thick: 0.021 });
  feet(b, { colour: '#2a2019', high: 0.13 });
  belt(b, 'm', { colour: '#241a13', loose: 0.024, high: 0.06, pouch: '#4b3826' });
  strap(b, { side: -1, wide: 0.045, out: 0.02, low: 1.02, colour: '#33261b' });
  limbGuard(b, 'arm', 1.3, 1.92, { kind: KIND.leather, colour: '#33271d', thick: 0.01 });
  hood(b, 'm', { tint: TINT.clothB, cape: 1.24, wide: 0.05 });
  // Een doek voor neus en mond, in de vijandkleur
  b.tube(
    [
      { at: [0, 1.49, 0.006], w: 0.066, f: 0.07, b: 0.075 },
      { at: [0, 1.545, 0.004], w: 0.068, f: 0.094, b: 0.085 },
      { at: [0, 1.6, 0.002], w: 0.074, f: 0.108, b: 0.09 },
      { at: [0, 1.625, 0.0], w: 0.075, f: 0.104, b: 0.09 },
    ],
    {
      seg: 12,
      along: UP,
      kind: KIND.cloth,
      tint: TINT.team,
      bone: HUMAN.head,
      arc: [0, 180],
      twoSided: true,
    },
  );
  // Het mes
  b.rod([0, -0.05, 0], [0, 0.07, 0], 0.014, { part: ROGUE.knife, bone: RIGHT, colour: '#3a2a1c', seg: 5 });
  b.tube(
    [
      { at: [0, 0.07, 0], w: 0.006, f: 0.021 },
      { at: [0, 0.26, 0.004], w: 0.005, f: 0.018 },
      { at: [0, 0.35, 0.014], w: 0.001, f: 0.002 },
    ],
    { seg: 4, along: UP, kind: KIND.metal, colour: IRON, bone: RIGHT, part: ROGUE.knife },
  );
  // De fakkel: een stok met een pekprop en een vlam
  b.rod([0, -0.14, 0], [0, 0.4, 0], 0.017, { part: ROGUE.torch, bone: RIGHT, colour: '#5e4429', r2: 0.022 });
  b.ball([0, 0.44, 0], [0.044, 0.07, 0.044], {
    part: ROGUE.torch,
    bone: RIGHT,
    kind: KIND.cloth,
    colour: '#2b1d13',
    seg: 7,
    rows: 4,
  });
  b.tube(
    [
      { at: [0, 0.4, 0], w: 0.03, f: 0.03 },
      { at: [0, 0.47, 0], w: 0.062, f: 0.062 },
      { at: [0.004, 0.56, -0.012], w: 0.046, f: 0.046 },
      { at: [-0.006, 0.66, -0.03], w: 0.02, f: 0.02 },
      { at: [0, 0.74, -0.045], w: 0.002, f: 0.002 },
    ],
    { seg: 7, along: UP, kind: KIND.glow, colour: '#ff9a34', part: ROGUE.torch, bone: RIGHT },
  );
  // De zak met buit, met een touw over zijn schouder
  const loot: TubeLook = { part: ROGUE.loot, kind: KIND.cloth, colour: '#b59a68', bone: HUMAN.chest };
  b.ball([0.04, 1.1, -0.29], [0.2, 0.25, 0.19], { ...loot, seg: 11, rows: 6, square: 2.3 });
  b.tube(
    [
      { at: [0.05, 1.3, -0.26], w: 0.1, f: 0.09 },
      { at: [0.06, 1.37, -0.22], w: 0.035, f: 0.035 },
      { at: [0.07, 1.44, -0.2], w: 0.075, f: 0.06 },
    ],
    { ...loot, seg: 8, along: UP },
  );
  strap(b, { ...loot, side: 1, wide: 0.03, out: 0.05, low: 1.05, colour: '#6d5836' });
}

/** Wat een aanvoerder draagt boven op zijn gewone kleren: een mantel met bont en een banier op zijn rug. */
function leaderGear(b: ShapeBuilder): void {
  cloak(b, { hem: 0.5, wide: 0.13, tint: TINT.team, trim: '#caa24a' });
  shoulderCape(b, 'm', { kind: KIND.fur, colour: '#3d2e22', from: 1.36, loose: 0.075, ragged: true });
  const pole: TubeLook = { bone: HUMAN.chest, kind: KIND.wood, colour: '#6a4b2e' },
    top = 2.62;
  b.rod([-0.13, 0.95, -0.17], [-0.13, top + 0.1, -0.3], 0.016, pole);
  b.rod([-0.36, top, -0.29], [0.1, top, -0.29], 0.012, pole);
  b.ball([-0.13, top + 0.14, -0.305], [0.035, 0.05, 0.035], {
    bone: HUMAN.chest,
    kind: KIND.metal,
    colour: GOLD,
    seg: 7,
    rows: 4,
    upTo: 1,
  });
  // De vlag: hangt aan de dwarslat en loopt onderaan in twee punten uit
  const row = (y: number, wave: number): V3[] =>
    [-0.35, -0.13, 0.09].map((x, i) => [x, i === 1 ? y + 0.02 : y, -0.3 - wave * (i - 1)] as V3);
  const flag: TubeLook = { bone: HUMAN.chest, kind: KIND.cloth, tint: TINT.team, twoSided: true, seg: 4 };
  b.grid(
    [
      row(top - 0.68, 0.02).map(([x, y, z], i) => [x, i === 1 ? y + 0.14 : y, z] as V3),
      row(top - 0.4, -0.03),
      row(top - 0.01, 0),
    ],
    { ...flag, closed: false, angles: [0, 90, 180] },
  );
  b.box([-0.13, top - 0.24, -0.3], [0.17, 0.17, 0.02], {
    bone: HUMAN.chest,
    kind: KIND.metal,
    colour: GOLD,
    up: [1, 1, 0],
    upTo: 1,
  });
}

/** Kaper: gestreept hemd, hoofddoek, wijde broek en een geweer. */
function pirate(b: ShapeBuilder): void {
  person(b, { hair: false });
  const shirt: TubeLook = { tint: TINT.clothA, kind: KIND.stripes };
  torso(b, 'm', { ...shirt, from: 0.92, loose: 0.018 });
  arms(b, 'm', { ...shirt, to: 1.3, loose: 0.02, looseEnd: 0.026 });
  arms(b, 'm', { tint: TINT.skin, from: 1.25 });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, to: 1.4, loose: 0.03, looseEnd: 0.05 });
  legs(b, 'm', { tint: TINT.skin, from: 1.3 });
  openCoat(b, 'm', { tint: TINT.clothB, hem: 0.9, gap: 26, loose: 0.032, top: 1.44 });
  sash(b, { loose: 0.036 });
  feet(b, { colour: '#2f241b', high: 0.13 });
  bandana(b, { part: KIT.optionA });
  brimHat(b, {
    part: KIT.optionB,
    colour: '#2c2723',
    brim: 0.16,
    tall: 0.08,
    droop: 0.006,
    band: '#8c2f28',
    bend: 0.08,
  });
  // Een ooglapje
  b.box([-0.031, 1.638, 0.092], [0.034, 0.028, 0.008], {
    part: KIT.optionC,
    colour: '#171311',
    kind: KIND.leather,
    bone: HUMAN.head,
    upTo: 1,
    bevel: 0.4,
  });
  longGun(b, { long: 1.0 });
}

/** Huurling: lange jas, slappe hoed, rode sjaal en patroonriemen. */
function mercenary(b: ShapeBuilder): void {
  person(b, { wild: 0.08 });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, loose: 0.014 });
  torso(b, 'm', { from: 0.8, to: 1.0, loose: 0.01, tint: TINT.clothB, kind: KIND.cloth });
  torso(b, 'm', { from: 0.96, loose: 0.014, colour: '#8d8068', kind: KIND.cloth });
  openCoat(b, 'm', { tint: TINT.clothA, hem: 0.34, gap: 12, loose: 0.034, top: 1.455, flare: 0.07 });
  arms(b, 'm', { tint: TINT.clothA, kind: KIND.cloth, loose: 0.022, looseEnd: 0.018 });
  for (const side of [1, -1] as const) {
    strap(b, { side, wide: 0.042, out: 0.046, colour: '#4e3522' });
    if (b.lod === 0)
      for (const p of alongStrap(side, 8, 0.056))
        b.box(p, [0.012, 0.036, 0.014], { colour: '#c49a4c', kind: KIND.metal, bone: HUMAN.chest });
  }
  belt(b, 'm', { colour: '#2c2018', loose: 0.044, high: 0.05, buckle: '#a89a7a' });
  collar(b, 'm', { tint: TINT.team, wide: 0.075, loose: 0.042 });
  feet(b, { colour: '#231b15', high: 0.34, sole: '#131010' });
  brimHat(b, {
    part: KIT.optionA,
    colour: '#3b3128',
    brim: 0.185,
    tall: 0.1,
    droop: 0.018,
    band: '#8c2f28',
    bend: 0.1,
  });
  capHat(b, 'flat', { part: KIT.optionB, colour: '#4a4035' });
  longGun(b, { modern: true, long: 0.94 });
}

/** Ruimtepiraat: een gedeukt pantser uit losse stukken, met een rood gloeiend vizier. */
function spacePirate(b: ShapeBuilder): void {
  neck(b, 'm');
  hands(b, { fist: true, colour: '#2b2623', tint: TINT.none, kind: KIND.rubber });
  const suit: TubeLook = { tint: TINT.clothB, kind: KIND.leather },
    plate: TubeLook = { tint: TINT.clothA, kind: KIND.metal };
  torso(b, 'm', { ...suit, from: 0.82, loose: 0.014 });
  arms(b, 'm', { ...suit, loose: 0.014 });
  legs(b, 'm', { ...suit, loose: 0.014 });
  cuirass(b, { ...plate, hem: 1.08, loose: 0.04 });
  shoulderGuards(b, { ...plate, only: 1, big: 0.062, long: 0.5 });
  shoulderGuards(b, { tint: TINT.team, kind: KIND.paint, only: -1, big: 0.044, long: 0.62 });
  limbGuard(b, 'arm', 1.2, 1.86, { ...plate, thick: 0.024 });
  limbGuard(b, 'leg', 1.0, 1.6, { ...plate, thick: 0.026 });
  strap(b, { side: -1, wide: 0.05, out: 0.062, low: 1.1, colour: '#2d2621' });
  belt(b, 'm', { colour: '#241f1c', loose: 0.03, high: 0.07, buckle: '#8d8578', pouch: '#3d342d' });
  feet(b, { ...plate, high: 0.28, big: 0.012, sole: '#1d1a18' });
  visorHelmet(b, { visor: '#ff5a3c', tint: TINT.clothA, shell: '#ffffff', kind: KIND.metal });
  // Een hanenkam van oude kabels
  for (let k = 0; k < 4 && b.lod < 2; k++)
    b.rod([0, 1.775 - k * 0.018, 0.045 - k * 0.05], [0, 1.85 - k * 0.03, 0.015 - k * 0.07], 0.012, {
      part: KIT.optionA,
      tint: TINT.team,
      kind: KIND.rubber,
      bone: HUMAN.head,
      seg: 5,
      r2: 0.005,
    });
  rayGun(b, { body: '#6a5f55', glow: '#ff6a48', rough: true });
}

// ---- Kampioenen: groter, rijker en met goud ----

/** Grimnar, aanvoerder van de plunderaars: gehoornde helm, berenmantel en een enorme bijl. */
function grimnar(b: ShapeBuilder): void {
  person(b, { hair: false });
  beard(b, { long: 0.13, full: 0.03, colour: '#ffffff' });
  tunic(b, 'm', { hem: 0.62, flare: 0.055, loose: 0.02, sleeve: 0, tint: TINT.clothA, trim: GOLD, folds: 6 });
  cuirass(b, { colour: '#5a4634', kind: KIND.leather, hem: 1.02, loose: 0.03 });
  arms(b, 'm', { tint: TINT.skin });
  shoulderCape(b, 'm', { kind: KIND.fur, colour: '#4a3829', from: 1.2, loose: 0.07, ragged: true });
  cloak(b, { tint: TINT.team, hem: 0.16, wide: 0.17, trim: '#4a3829' });
  limbGuard(b, 'arm', 0.5, 0.66, { colour: GOLD, thick: 0.01 });
  limbGuard(b, 'arm', 1.2, 1.9, { colour: '#7d6a4a', thick: 0.016 });
  belt(b, 'm', { colour: '#2e2118', loose: 0.034, high: 0.1, buckle: GOLD });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, from: 0.15, loose: 0.014, under: 0.62 });
  wraps(b, 'm', { colour: '#4a3829', kind: KIND.fur, from: 1.12, thick: 0.026 });
  feet(b, { colour: '#33261b', high: 0.14, big: 0.006 });
  metalHelmet(b, { colour: '#7f7a70', nose: true });
  horns(b, { long: 0.24 });
  torc(b);
  battleAxe(b, { twin: true, big: 1.35, long: 1.3 });
}

/** Brennos IJzervuist, koning van de barbaren: een ijzeren arm, een strijdknots en een kroon. */
function brennos(b: ShapeBuilder): void {
  person(b, { hair: false });
  onHead(b, 'm', { out: 0.026, side: 1.48, nape: 1.36, brow: 1.706, wild: 0.24 });
  beard(b, { long: 0.1, full: 0.028 });
  torso(b, 'm', { tint: TINT.skin, kind: KIND.skin, from: 0.94 });
  arms(b, 'm', { tint: TINT.skin });
  strap(b, { side: -1, wide: 0.09, out: 0.02, low: 1.06, colour: '#4a3322' });
  // De ijzeren vuist: de hele rechterarm in metaal
  limbGuard(b, 'arm', 1.02, 1.98, { colour: IRON, thick: 0.03 });
  shoulderGuards(b, { colour: IRON, big: 0.05, long: 0.7, only: -1 });
  shoulderGuards(b, { colour: GOLD, big: 0.03, long: 0.4, only: 1 });
  tunic(b, 'm', {
    hem: 0.52,
    top: 1.05,
    flare: 0.07,
    loose: 0.026,
    sleeve: 0,
    tint: TINT.clothA,
    trim: GOLD,
    folds: 8,
  });
  belt(b, 'm', { colour: '#2e2118', loose: 0.034, high: 0.1, buckle: GOLD });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, from: 0.15, loose: 0.014, under: 0.52 });
  limbGuard(b, 'leg', 1.05, 1.86, { colour: IRON, thick: 0.02 });
  feet(b, { colour: '#33261b', high: 0.14, big: 0.006 });
  cloak(b, { tint: TINT.team, hem: 0.12, wide: 0.18, trim: GOLD });
  shoulderCape(b, 'm', { kind: KIND.fur, colour: '#d6cdb8', from: 1.31, loose: 0.05, ragged: true });
  torc(b);
  crown(b, { radius: 0.104 });
  mace(b, {});
  shield(b, { w: 0.4, h: 0.4, dome: 0.09, rim: GOLD, boss: 'gold', sign: 'rays', signColour: '#2c2621' });
}

/** Kaptein Roodbaard: een steek met goud, een lange rode jas en natuurlijk een rode baard. */
function redbeard(b: ShapeBuilder): void {
  person(b, { hair: false });
  onHead(b, 'm', {
    out: 0.02,
    side: 1.5,
    nape: 1.4,
    brow: 1.7,
    wild: 0.18,
    tint: TINT.none,
    colour: '#a03a1c',
  });
  beard(b, { long: 0.13, full: 0.032, tint: TINT.none, colour: '#b0401e' });
  legs(b, 'm', { colour: '#d8cfba', kind: KIND.cloth, to: 1.2, loose: 0.018 });
  torso(b, 'm', { from: 0.8, loose: 0.016, colour: '#e6dfcd', kind: KIND.cloth });
  openCoat(b, 'm', { tint: TINT.team, hem: 0.36, gap: 20, loose: 0.036, top: 1.455, flare: 0.09 });
  arms(b, 'm', { tint: TINT.team, kind: KIND.cloth, loose: 0.026, looseEnd: 0.024 });
  limbGuard(b, 'arm', 1.62, 1.96, { kind: KIND.cloth, colour: GOLD, thick: 0.034 });
  epaulettes(b);
  collar(b, 'm', { colour: '#ece7da', wide: 0.05, loose: 0.04 });
  sash(b, { loose: 0.044, tint: TINT.none, colour: '#2b2a3a' });
  belt(b, 'm', { colour: '#2c2018', loose: 0.05, high: 0.05, buckle: GOLD, at: 1.06 });
  strap(b, { side: 1, wide: 0.06, out: 0.05, colour: '#4e3522' });
  feet(b, { colour: '#1f1814', high: 0.38, big: 0.004, sole: '#131010' });
  tricorn(b);
  longGun(b, { long: 0.98 });
  // (een wijde trompet aan de loop: een donderbus)
  b.tube(
    [
      { at: [0, 0.9, 0.03], w: 0.016, f: 0.016 },
      { at: [0, 1.04, 0.03], w: 0.045, f: 0.045 },
    ],
    { seg: 9, along: [0, 1, 0], kind: KIND.metal, colour: GOLD, bone: HUMAN.toolR, twoSided: true },
  );
}

/** Kolonel Kruyt: een donkere uniformjas vol goud, een hoge pet en een mantel. */
function colonel(b: ShapeBuilder): void {
  person(b, { hair: false });
  beard(b, { long: 0.0, full: 0.012 });
  legs(b, 'm', { colour: '#4a4340', kind: KIND.cloth, from: 0.18, loose: 0.016, looseEnd: 0.02, under: 0.6 });
  tunic(b, 'm', { hem: 0.6, flare: 0.06, loose: 0.024, tint: TINT.clothA, sleeveWide: 0.016, trim: GOLD });
  for (const x of [0.055, -0.055])
    for (let k = 0; k < 5; k++)
      b.box([x, 1.12 + k * 0.062, 0.146 + (k > 1 ? 0.012 : 0.004)], [0.02, 0.02, 0.01], {
        colour: GOLD,
        kind: KIND.metal,
        bone: HUMAN.chest,
        upTo: 0,
      });
  strap(b, { side: -1, wide: 0.08, out: 0.032, tint: TINT.team, kind: KIND.cloth });
  belt(b, 'm', { colour: '#1f1814', loose: 0.03, high: 0.055, buckle: GOLD });
  epaulettes(b);
  collar(b, 'm', { colour: '#8c2f28', wide: 0.02, loose: 0.03 });
  limbGuard(b, 'arm', 1.7, 1.98, { kind: KIND.cloth, tint: TINT.team, thick: 0.022 });
  cloak(b, { tint: TINT.team, hem: 0.2, wide: 0.15, trim: GOLD });
  feet(b, { colour: '#14100e', high: 0.4, sole: '#0c0a09' });
  capHat(b, 'flat', { tint: TINT.clothA });
  capHat(b, 'peak', { colour: '#1c1a1e' });
  b.box([0, 1.738, 0.103], [0.036, 0.036, 0.01], {
    colour: GOLD,
    kind: KIND.metal,
    bone: HUMAN.head,
    upTo: 1,
  });
  longGun(b, { modern: true, bayonet: true, long: 0.96 });
}

/** Vex, koning van de ruimtepiraten: een zwart pantser met stekels, een mantel en een kroon om zijn helm. */
function vex(b: ShapeBuilder): void {
  neck(b, 'm');
  hands(b, { fist: true, colour: '#1d1a1c', tint: TINT.none, kind: KIND.rubber });
  const suit: TubeLook = { colour: '#26222a', kind: KIND.rubber },
    plate: TubeLook = { tint: TINT.clothA, kind: KIND.metal };
  torso(b, 'm', { ...suit, from: 0.82, loose: 0.014 });
  arms(b, 'm', { ...suit, loose: 0.014 });
  legs(b, 'm', { ...suit, loose: 0.014 });
  cuirass(b, { ...plate, hem: 1.06, loose: 0.046, ridge: 0.08 });
  shoulderGuards(b, { ...plate, big: 0.075, long: 0.56 });
  for (const side of [1, -1])
    for (let k = 0; k < 3; k++)
      b.rod(
        [side * (0.17 + k * 0.035), 1.46 - k * 0.028, 0.02 - k * 0.02],
        [side * (0.21 + k * 0.075), 1.58 - k * 0.05, 0.02 - k * 0.03],
        0.018,
        {
          r2: 0.002,
          colour: GOLD,
          kind: KIND.metal,
          bone: side > 0 ? HUMAN.armL : HUMAN.armR,
          seg: 5,
          upTo: 1,
        },
      );
  limbGuard(b, 'arm', 1.1, 1.92, { ...plate, thick: 0.032 });
  limbGuard(b, 'leg', 0.2, 0.8, { ...plate, thick: 0.028 });
  limbGuard(b, 'leg', 1.0, 1.84, { ...plate, thick: 0.032 });
  b.box([0, 1.3, 0.192], [0.07, 0.07, 0.016], {
    colour: '#ff5a3c',
    kind: KIND.glow,
    bone: HUMAN.chest,
    upTo: 1,
    bevel: 0.4,
  });
  belt(b, 'm', { colour: GOLD, kind: KIND.metal, loose: 0.036, high: 0.08 });
  cloak(b, { tint: TINT.team, hem: 0.1, wide: 0.18, trim: GOLD });
  feet(b, { ...plate, high: 0.3, big: 0.018, sole: '#141214' });
  visorHelmet(b, { visor: '#ff5a3c', tint: TINT.clothA, shell: '#ffffff', kind: KIND.metal });
  crown(b, { radius: 0.112, y: 1.708 });
  rayGun(b, { body: '#3a343c', glow: '#ff6a48', rough: true });
}

const KINDS: Record<string, (b: ShapeBuilder) => void> = {
  plunder: plunderer,
  barbarian,
  pirate,
  merc: mercenary,
  spacepirate: spacePirate,
  rogue,
  aanvoerder: leaderGear,
  baas1: grimnar,
  baas2: brennos,
  baas4: redbeard,
  baas5: colonel,
  baas8: vex,
};
/** De sleutel van elke vijandsoort, in dezelfde volgorde als FOES in data/units.ts. */
export const FOE_KEYS = [
  'wolf',
  'plunder',
  'barbarian',
  'raider',
  'pirate',
  'merc',
  'armored',
  'drone',
  'spacepirate',
];
/** De naam van een vijandfiguur: 'vijand-' met de soort (of 'baas' met het tijdperk van een kampioen). */
export const foeKind = (key: string): string => 'vijand-' + key;

for (const [key, build] of Object.entries(KINDS)) defineFigure(foeKind(key), build);
