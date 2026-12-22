// Hoe soldaten te voet eruitzien, van speervechter tot plasmatroep. Elk soort heeft zijn wapen al in handen.
import {
  alongStrap,
  backpack,
  bearHood,
  combatHelmet,
  crest,
  cuirass,
  headband,
  limbGuard,
  metalHelmet,
  morion,
  pouches,
  sash,
  shako,
  shoulderGuards,
  strap,
  strips,
  visorHelmet,
} from './armour';
import { arms, feet, hands, head, legs, neck, torso } from './body';
import { defineFigure } from './draw';
import { HUMAN, JOINT, mirror, onArm } from './rig';
import { KIND, TINT, type ShapeBuilder, type TubeLook } from './shape';
import type { V3 } from './vec';
import {
  assaultRifle,
  arrow,
  battleAxe,
  bow,
  javelin,
  longGun,
  quiver,
  rayGun,
  shield,
  sling,
  spear,
  sword,
} from './weapons';
import { beard, belt, brimHat, cloak, collar, hood, onHead, shoulderCape, tunic, wraps } from './wear';

/** De losse delen van een soldaat: zijn rang (mantel, goud), haar en baard, en kleine verschillen per persoon. */
export const KIT = {
  cloak: 1,
  gold: 2,
  shortHair: 3,
  longHair: 4,
  beard: 5,
  longBeard: 6,
  optionA: 7,
  optionB: 8,
  optionC: 9,
} as const;

export const STEEL = '#b4bac0',
  IRON = '#969a9f',
  BRONZE = '#c28d47',
  GOLD = '#e2b53e';

/** Hoofd, hals en handen met kapsels en baarden. */
export function person(b: ShapeBuilder, look: { hair?: boolean; wild?: number; gloves?: string } = {}): void {
  const { hair = true, wild = 0.08, gloves } = look;
  head(b, 'm');
  neck(b, 'm');
  hands(b, gloves ? { fist: true, colour: gloves, tint: TINT.none, kind: KIND.leather } : { fist: true });
  if (hair) {
    onHead(b, 'm', { part: KIT.shortHair, out: 0.014 + wild * 0.012, wild });
    onHead(b, 'm', {
      part: KIT.longHair,
      out: 0.019 + wild * 0.012,
      side: 1.5,
      nape: 1.4,
      brow: 1.706,
      wild: wild + 0.08,
    });
  }
  beard(b, { part: KIT.beard, long: 0.006, full: 0.01 });
  beard(b, { part: KIT.longBeard, long: 0.08, full: 0.024 });
}

/** Rang: een mantel in de teamkleur (elite) en goud op de schouders (held). */
function honours(b: ShapeBuilder, hem = 0.42): void {
  cloak(b, { part: KIT.cloak, tint: TINT.team, hem, wide: 0.13, trim: GOLD });
  shoulderGuards(b, { part: KIT.gold, big: 0.04, long: 0.36, colour: GOLD });
}

// ---- Steentijd tot ijzertijd ----

function spearman(b: ShapeBuilder): void {
  person(b, { wild: 0.3 });
  tunic(b, 'm', {
    hem: 0.62,
    flare: 0.05,
    loose: 0.018,
    sleeve: 0,
    kind: KIND.fur,
    tint: TINT.clothA,
    folds: 5,
  });
  shoulderCape(b, 'm', { kind: KIND.fur, tint: TINT.clothB, from: 1.27, loose: 0.04, ragged: true });
  belt(b, 'm', { colour: '#4a3624', loose: 0.018, high: 0.055, pouch: '#7a5a3a' });
  arms(b, 'm', { tint: TINT.skin });
  limbGuard(b, 'arm', 1.35, 1.85, { kind: KIND.leather, colour: '#6d4a2c', thick: 0.008 });
  legs(b, 'm', { tint: TINT.skin, under: 0.62 });
  wraps(b, 'm', { colour: '#8a6d4a', kind: KIND.fur, from: 1.3, thick: 0.018 });
  feet(b, { colour: '#6b4d31', high: 0.13, big: 0.004 });
  headband(b, { feather: '#e9e2d0' });
  honours(b);
  spear(b, 'stone', { ribbon: true });
  shield(b, { w: 0.24, h: 0.36, dome: 0.04, rim: '#6b4c2f', sign: 'ring', signColour: '#e6d9ba' });
}

function slinger(b: ShapeBuilder): void {
  person(b, { wild: 0.3 });
  tunic(b, 'm', { hem: 0.66, flare: 0.05, loose: 0.016, sleeve: 0, tint: TINT.clothA, folds: 6 });
  strap(b, { side: 1, wide: 0.17, out: 0.026, low: 1.06, kind: KIND.fur, tint: TINT.clothB });
  belt(b, 'm', { colour: '#4a3624', loose: 0.018, high: 0.05 });
  // De tas met stenen
  b.ball([-0.22, 0.95, 0.05], [0.05, 0.085, 0.075], {
    colour: '#7d5a37',
    kind: KIND.leather,
    bone: HUMAN.hips,
    seg: 8,
    rows: 5,
    square: 2.6,
    upTo: 1,
  });
  arms(b, 'm', { tint: TINT.skin });
  limbGuard(b, 'arm', 1.3, 1.85, { kind: KIND.cloth, tint: TINT.team, thick: 0.009 });
  legs(b, 'm', { tint: TINT.skin, under: 0.66 });
  wraps(b, 'm', { colour: '#9a8159', from: 1.45, thick: 0.01 });
  feet(b, { colour: '#6b4d31', high: 0.12 });
  headband(b);
  collar(b, 'm', { tint: TINT.team, wide: 0.08, loose: 0.03 });
  honours(b);
  sling(b);
}

function warrior(b: ShapeBuilder): void {
  person(b, { hair: false });
  arms(b, 'm', { tint: TINT.skin });
  tunic(b, 'm', { hem: 0.68, flare: 0.045, loose: 0.012, sleeve: 0.55, sleeveWide: 0.02, tint: TINT.clothA });
  strips(b, { colour: '#7c4f2c', hem: 0.72 });
  cuirass(b, { colour: BRONZE, hem: 1.0, loose: 0.026 });
  shoulderGuards(b, { colour: BRONZE, big: 0.02, long: 0.32 });
  limbGuard(b, 'arm', 1.25, 1.85, { colour: BRONZE, thick: 0.01 });
  legs(b, 'm', { tint: TINT.skin, under: 0.68 });
  limbGuard(b, 'leg', 1.04, 1.86, { colour: BRONZE, thick: 0.013 });
  feet(b, { colour: '#5d3f28', high: 0.12 });
  metalHelmet(b, { colour: BRONZE, side: 1.575, nape: 1.545 });
  crest(b, { high: 0.095, thick: 0.02 });
  honours(b);
  sword(b, 'bronze', { hilt: 'bronze' });
  shield(b, {
    w: 0.37,
    h: 0.37,
    dome: 0.08,
    rim: BRONZE,
    boss: 'bronze',
    kind: KIND.paint,
    sign: 'rays',
    signColour: '#efe4c8',
  });
}

function swordsman(b: ShapeBuilder): void {
  person(b, { hair: false });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, loose: 0.012, under: 0.6 });
  wraps(b, 'm', { colour: '#8f8066', thick: 0.022 });
  arms(b, 'm', { tint: TINT.skin, from: 0.9 });
  limbGuard(b, 'arm', 1.3, 1.86, { kind: KIND.leather, colour: '#5c3b25', thick: 0.01 });
  tunic(b, 'm', { hem: 0.6, flare: 0.05, loose: 0.01, sleeve: 0.95, sleeveWide: 0.018, tint: TINT.team });
  tunic(b, 'm', {
    hem: 0.71,
    flare: 0.05,
    loose: 0.024,
    sleeve: 0.6,
    sleeveWide: 0.03,
    kind: KIND.mail,
    colour: IRON,
    folds: 6,
  });
  belt(b, 'm', { colour: '#3e2a1c', loose: 0.03, high: 0.05, buckle: '#c7a052', pouch: '#6e4c30' });
  strap(b, { side: -1, wide: 0.035, out: 0.036, colour: '#4a3020' });
  feet(b, { colour: '#4e3826', high: 0.14 });
  metalHelmet(b, { colour: IRON, side: 1.6, nape: 1.545 });
  crest(b, { high: 0.07, thick: 0.014 });
  honours(b);
  sword(b, 'iron');
  shield(b, {
    w: 0.27,
    h: 0.5,
    dome: 0.09,
    rim: '#b99a55',
    boss: 'iron',
    sign: 'cross',
    signColour: '#e4c977',
  });
}

function berserker(b: ShapeBuilder): void {
  person(b, { hair: false });
  torso(b, 'm', { tint: TINT.skin, kind: KIND.skin, from: 0.94 });
  arms(b, 'm', { tint: TINT.skin });
  // Oorlogsverf in de teamkleur, en armbanden
  strap(b, { side: -1, wide: 0.075, out: 0.004, low: 1.09, tint: TINT.team, kind: KIND.cloth });
  limbGuard(b, 'arm', 0.42, 0.56, { colour: '#c79a45', thick: 0.006 });
  limbGuard(b, 'arm', 1.3, 1.9, { kind: KIND.fur, colour: '#6b4e35', thick: 0.016 });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, loose: 0.026, looseEnd: 0.012, under: 0.74 });
  tunic(b, 'm', {
    hem: 0.74,
    top: 1.05,
    flare: 0.05,
    loose: 0.024,
    sleeve: 0,
    kind: KIND.fur,
    tint: TINT.clothA,
    folds: 5,
  });
  belt(b, 'm', { colour: '#3a2718', loose: 0.03, high: 0.085, buckle: '#c79a45' });
  wraps(b, 'm', { colour: '#6b4e35', kind: KIND.fur, from: 1.2, thick: 0.028 });
  feet(b, { colour: '#4a3424', high: 0.14, big: 0.004 });
  bearHood(b);
  honours(b);
  battleAxe(b, { twin: true, big: 1.05, long: 1.18 });
}

function javelinThrower(b: ShapeBuilder): void {
  person(b, { wild: 0.12 });
  tunic(b, 'm', {
    hem: 0.64,
    flare: 0.055,
    loose: 0.016,
    sleeve: 0.7,
    sleeveWide: 0.03,
    tint: TINT.team,
    trim: '#e9dcb8',
    folds: 8,
  });
  arms(b, 'm', { tint: TINT.skin, from: 0.65 });
  limbGuard(b, 'arm', 1.4, 1.85, { kind: KIND.leather, colour: '#6d4a2c', thick: 0.008 });
  belt(b, 'm', { colour: '#4a3122', loose: 0.018, high: 0.05, buckle: '#c7a052' });
  strap(b, { side: 1, wide: 0.05, out: 0.02, colour: '#5c3d26' });
  legs(b, 'm', { tint: TINT.skin, under: 0.64 });
  wraps(b, 'm', { colour: '#a8926c', from: 1.4, thick: 0.01 });
  feet(b, { colour: '#5a3d28', high: 0.12 });
  onHead(b, 'm', {
    part: KIT.optionA,
    kind: KIND.leather,
    tint: TINT.none,
    colour: '#7a5535',
    out: 0.018,
    crown: 0.008,
    brow: 1.7,
    side: 1.62,
    nape: 1.57,
  });
  headband(b, { part: KIT.optionB });
  honours(b);
  javelin(b);
  shield(b, { w: 0.2, h: 0.26, dome: 0.04, rim: '#6f5032', sign: 'halves', signColour: '#e9dcb8' });
  // Reservesperen achter het schild
  for (const x of [-0.035, 0.03])
    b.rod([x, -0.68, -0.03], [x * 1.6, 0.74, -0.03], 0.01, {
      colour: '#947048',
      kind: KIND.wood,
      bone: HUMAN.toolL,
      upTo: 1,
    });
}

// ---- Middeleeuwen en Gouden Eeuw ----

function archer(b: ShapeBuilder): void {
  person(b, { hair: false });
  legs(b, 'm', { tint: TINT.clothB, kind: KIND.cloth, loose: 0.008, under: 0.68 });
  // Een gewatteerde jas met stiksels
  tunic(b, 'm', {
    hem: 0.68,
    flare: 0.05,
    loose: 0.026,
    sleeve: 2,
    sleeveWide: 0.014,
    tint: TINT.clothA,
    folds: 12,
    dye: angle => (b.lod === 0 && Math.round(angle / 22.5) % 2 ? 0.84 : 1),
  });
  belt(b, 'm', { colour: '#4a3222', loose: 0.03, high: 0.045, buckle: '#9a9486', pouch: '#5e4229' });
  limbGuard(b, 'arm', 1.25, 1.85, { kind: KIND.leather, colour: '#5a3b25', thick: 0.02 });
  feet(b, { colour: '#4a3526', high: 0.24 });
  hood(b, 'm', { tint: TINT.team, cape: 1.24, wide: 0.064 });
  quiver(b);
  strap(b, { side: -1, wide: 0.03, out: 0.034, colour: '#4a3020' });
  honours(b);
  bow(b);
  arrow(b);
}

function musketeer(b: ShapeBuilder): void {
  person(b, { wild: 0.05 });
  legs(b, 'm', {
    tint: TINT.clothB,
    kind: KIND.cloth,
    from: 0.18,
    to: 1.14,
    loose: 0.036,
    looseEnd: 0.024,
    under: 0.8,
  });
  legs(b, 'm', { colour: '#cfc8b6', kind: KIND.cloth, from: 1.05, loose: 0.003 });
  tunic(b, 'm', { hem: 0.8, flare: 0.045, loose: 0.024, waist: 1.06, tint: TINT.clothA, sleeveWide: 0.014 });
  collar(b, 'm', { colour: '#ece7da', wide: 0.075, loose: 0.034 });
  belt(b, 'm', { colour: '#3a2a1e', loose: 0.028, buckle: '#c2a04a', high: 0.045 });
  sash(b, { loose: 0.032 });
  // De bandelier met kruitflesjes
  strap(b, { side: 1, wide: 0.045, out: 0.036, colour: '#6a4327' });
  if (b.lod === 0)
    for (const p of alongStrap(1, 6, 0.05))
      b.ball([p[0], p[1] - 0.045, p[2]], [0.013, 0.03, 0.013], {
        colour: '#c9a46a',
        kind: KIND.wood,
        bone: HUMAN.chest,
        seg: 6,
        rows: 4,
      });
  feet(b, { colour: '#3a2b20', high: 0.36, sole: '#1c1713' });
  brimHat(b, {
    colour: '#2f2925',
    brim: 0.2,
    tall: 0.115,
    droop: 0.002,
    top: 0.08,
    band: '#c2a04a',
    bend: 0.09,
  });
  // Een grote veer in de teamkleur
  b.tube(
    [
      { at: [0.09, 1.735, 0.03], w: 0.012, f: 0.02 },
      { at: [0.125, 1.8, -0.02], w: 0.014, f: 0.04 },
      { at: [0.125, 1.815, -0.1], w: 0.014, f: 0.045 },
      { at: [0.1, 1.78, -0.185], w: 0.012, f: 0.034 },
      { at: [0.075, 1.71, -0.235], w: 0.006, f: 0.014 },
    ],
    { seg: 6, front: [0, 1, 0], kind: KIND.hair, tint: TINT.team, bone: HUMAN.head, capEnd: 'soft' },
  );
  honours(b);
  longGun(b, { long: 1.12 });
}

function pikeman(b: ShapeBuilder): void {
  person(b, { hair: false });
  legs(b, 'm', {
    tint: TINT.clothB,
    kind: KIND.cloth,
    from: 0.18,
    to: 1.14,
    loose: 0.038,
    looseEnd: 0.024,
    under: 0.72,
  });
  legs(b, 'm', { colour: '#cfc8b6', kind: KIND.cloth, from: 1.05, loose: 0.003 });
  arms(b, 'm', { tint: TINT.clothA, kind: KIND.cloth, loose: 0.02, looseEnd: 0.014 });
  torso(b, 'm', { tint: TINT.clothA, kind: KIND.cloth, from: 0.86, to: 1.2, loose: 0.016 });
  cuirass(b, { colour: STEEL, hem: 1.0, loose: 0.03, ridge: 0.09 });
  shoulderGuards(b, { colour: STEEL, big: 0.026, long: 0.42 });
  // Heupplaten
  tunic(b, 'm', {
    hem: 0.72,
    top: 1.03,
    flare: 0.055,
    loose: 0.036,
    sleeve: 0,
    colour: STEEL,
    kind: KIND.metal,
    folds: 2,
  });
  sash(b, { loose: 0.044 });
  collar(b, 'm', { colour: '#ece7da', wide: 0.05, loose: 0.036 });
  feet(b, { colour: '#2f241b', high: 0.13, sole: '#1c1713' });
  morion(b);
  honours(b);
  spear(b, 'steel', { long: 4.3, grip: 1.25, wood: '#94714a', ribbon: true });
}

// ---- Industrie tot de sterren ----

function rifleman(b: ShapeBuilder): void {
  person(b, { wild: 0.03 });
  legs(b, 'm', {
    colour: '#5b5e66',
    kind: KIND.cloth,
    from: 0.18,
    loose: 0.012,
    looseEnd: 0.02,
    under: 0.72,
  });
  tunic(b, 'm', { hem: 0.72, flare: 0.045, loose: 0.02, tint: TINT.team, sleeveWide: 0.014, folds: 5 });
  // Witte riemen gekruist over de borst
  for (const side of [1, -1] as const) strap(b, { side, wide: 0.045, out: 0.03, colour: '#e8e4d8' });
  belt(b, 'm', { colour: '#e8e4d8', loose: 0.026, high: 0.04, buckle: '#d9ad45' });
  collar(b, 'm', { colour: '#2a2c33', wide: 0.02, loose: 0.026 });
  for (const y of [1.14, 1.23, 1.32])
    b.box([0, y, 0.147 + (y > 1.2 ? 0.008 : 0)], [0.017, 0.017, 0.01], {
      colour: '#d9ad45',
      kind: KIND.metal,
      bone: HUMAN.chest,
      upTo: 0,
    });
  limbGuard(b, 'arm', 1.72, 1.98, { kind: KIND.cloth, colour: '#2a2c33', thick: 0.019 });
  backpack(b, { colour: '#4a3626', roll: '#8b8577' });
  feet(b, { colour: '#201c1a', high: 0.34, sole: '#131110' });
  shako(b);
  honours(b);
  longGun(b, { modern: true, bayonet: true, long: 0.96 });
}

function modernSoldier(b: ShapeBuilder): void {
  person(b, { hair: false, gloves: '#3a3b33' });
  const camo: TubeLook = { tint: TINT.clothA, kind: KIND.camo };
  legs(b, 'm', { ...camo, loose: 0.024, looseEnd: 0.022 });
  arms(b, 'm', { ...camo, loose: 0.018, looseEnd: 0.016 });
  torso(b, 'm', { ...camo, from: 0.84, loose: 0.018 });
  // Kogelwerend vest met zakken, en een brede band in de teamkleur om de armen
  cuirass(b, { tint: TINT.clothB, kind: KIND.cloth, colour: '#ffffff', hem: 1.06, loose: 0.042 });
  pouches(b, 1.13, 0.062, 4, { tint: TINT.clothB });
  belt(b, 'm', { colour: '#3b3d31', loose: 0.024, high: 0.05 });
  limbGuard(b, 'arm', 0.42, 0.72, { kind: KIND.cloth, tint: TINT.team, thick: 0.024 });
  b.box([0, 1.335, 0.182], [0.11, 0.05, 0.012], {
    tint: TINT.team,
    kind: KIND.cloth,
    bone: HUMAN.chest,
    up: [0, 1, -0.16],
    upTo: 1,
  });
  limbGuard(b, 'leg', 0.88, 1.14, { kind: KIND.rubber, colour: '#33352d', thick: 0.028 });
  backpack(b, { tint: TINT.clothB, kind: KIND.cloth, size: [0.3, 0.36, 0.13] });
  // De antenne van de radio
  b.rod([0.11, 1.38, -0.26], [0.15, 1.95, -0.3], 0.005, {
    colour: '#22241f',
    kind: KIND.rubber,
    bone: HUMAN.chest,
    part: KIT.optionA,
    upTo: 1,
  });
  feet(b, { colour: '#3d3527', high: 0.24, big: 0.004, sole: '#1e1b16' });
  combatHelmet(b);
  // Een streep in de teamkleur op de helm: zo zie je van boven bij wie hij hoort
  crest(b, { kind: KIND.cloth, high: 0.012, thick: 0.03, from: 55, to: 165, radius: 0.127 });
  shoulderGuards(b, { part: KIT.cloak, kind: KIND.cloth, tint: TINT.team, big: 0.04, long: 0.36 });
  limbGuard(b, 'arm', 0.74, 0.82, { part: KIT.gold, colour: GOLD, thick: 0.03 });
  assaultRifle(b);
}

/** Punten op de linkerkant, en hun spiegelbeeld rechts. */
const bothSides = (draw: (flip: (p: V3) => V3, side: 1 | -1) => void): void => {
  draw(p => p, 1);
  draw(mirror, -1);
};

/** Een mens in een motorpak: stangen langs armen en benen, motoren bij elk gewricht en een accu op de rug. */
function exoSoldier(b: ShapeBuilder): void {
  neck(b, 'm');
  hands(b, { fist: true, colour: '#30363c', tint: TINT.none, kind: KIND.rubber });
  const suit: TubeLook = { tint: TINT.clothB, kind: KIND.rubber };
  torso(b, 'm', { ...suit, from: 0.82, loose: 0.01 });
  arms(b, 'm', { ...suit, loose: 0.008 });
  legs(b, 'm', { ...suit, loose: 0.01 });
  const shell: TubeLook = { kind: KIND.paint, tint: TINT.clothA },
    steel: TubeLook = { kind: KIND.metal, colour: '#59626b' },
    light: TubeLook = { kind: KIND.glow, tint: TINT.team };
  cuirass(b, { ...shell, hem: 1.1, loose: 0.045, ridge: 0.05 });
  shoulderGuards(b, { ...shell, big: 0.056, long: 0.52 });
  limbGuard(b, 'arm', 1.15, 1.9, { ...shell, thick: 0.03 });
  limbGuard(b, 'leg', 0.24, 0.78, { ...shell, thick: 0.03 });
  limbGuard(b, 'leg', 1.12, 1.82, { ...shell, thick: 0.03 });
  belt(b, 'm', { ...steel, loose: 0.035, high: 0.09, at: 1.0 });
  bothSides((flip, side) => {
    const left = side > 0;
    const rod = (from: V3, to: V3, bone: number) =>
      b.rod(flip(from), flip(to), 0.017, { ...steel, bone, seg: 5, upTo: 1 });
    const motor = (at: V3, bone: number, r: number) => {
      const p = flip(at);
      b.tube(
        [
          { at: [p[0] - side * 0.028, p[1], p[2]], w: r, f: r },
          { at: [p[0] + side * 0.028, p[1], p[2]], w: r, f: r },
        ],
        { ...steel, bone, seg: 9, front: [0, 1, 0], capStart: 'hard', capEnd: 'hard', upTo: 1 },
      );
      b.ball([p[0] + side * 0.03, p[1], p[2]], [0.008, r * 0.45, r * 0.45], {
        ...light,
        bone,
        seg: 6,
        rows: 3,
        upTo: 0,
      });
    };
    const thigh = left ? HUMAN.thighL : HUMAN.thighR,
      shin = left ? HUMAN.shinL : HUMAN.shinR;
    const hip: V3 = [0.215, 0.92, -0.01],
      knee: V3 = [0.19, JOINT.knee[1], 0.0],
      ankle: V3 = [0.17, 0.09, -0.02];
    motor(hip, HUMAN.hips, 0.05);
    rod(hip, knee, thigh);
    motor(knee, shin, 0.046);
    rod(knee, ankle, shin);
    // Langs de arm: van de schouder naar de pols
    const upper = left ? HUMAN.armL : HUMAN.armR,
      fore = left ? HUMAN.foreL : HUMAN.foreR,
      outside = (t: number): V3 => {
        const p = onArm(t);
        return [p[0] + 0.06, p[1] + 0.046, p[2]];
      };
    rod(outside(0.25), outside(1), upper);
    rod(outside(1), outside(1.9), fore);
  });
  // De accu op de rug, met een gloeiende band
  b.box([0, 1.24, -0.21], [0.26, 0.36, 0.14], { ...shell, bone: HUMAN.chest, bevel: 0.3 });
  b.box([0, 1.24, -0.284], [0.05, 0.28, 0.012], { ...light, bone: HUMAN.chest, upTo: 1 });
  for (const x of [0.085, -0.085])
    b.rod([x, 1.06, -0.24], [x, 1.5, -0.24], 0.034, { ...steel, bone: HUMAN.chest, seg: 7, upTo: 1 });
  b.box([0, 1.29, 0.183], [0.07, 0.07, 0.014], { ...light, bone: HUMAN.chest, upTo: 1, bevel: 0.4 });
  feet(b, { ...shell, high: 0.2, big: 0.018, sole: '#2a3036' });
  visorHelmet(b, { visor: '#7fe3ff', shell: '#ffffff', tint: TINT.clothA });
  crest(b, { kind: KIND.paint, high: 0.02, thick: 0.024, from: 50, to: 150, radius: 0.122 });
  shoulderGuards(b, { part: KIT.cloak, kind: KIND.paint, tint: TINT.team, big: 0.066, long: 0.4 });
  limbGuard(b, 'arm', 1.2, 1.4, { part: KIT.gold, colour: GOLD, thick: 0.036 });
  rayGun(b, { body: '#39424b', glow: '#7fe3ff' });
}

function plasmaTrooper(b: ShapeBuilder): void {
  neck(b, 'm');
  hands(b, { fist: true, colour: '#3a4550', tint: TINT.none, kind: KIND.rubber });
  const suit: TubeLook = { tint: TINT.clothB, kind: KIND.rubber },
    shell: TubeLook = { tint: TINT.clothA, kind: KIND.paint },
    team: TubeLook = { tint: TINT.team, kind: KIND.paint },
    light: TubeLook = { colour: '#c9a4ff', kind: KIND.glow };
  torso(b, 'm', { ...suit, from: 0.82, loose: 0.008 });
  arms(b, 'm', { ...suit, loose: 0.008 });
  legs(b, 'm', { ...suit, loose: 0.01 });
  cuirass(b, { ...shell, hem: 1.12, loose: 0.036, ridge: 0.06 });
  strap(b, { ...team, side: 1, wide: 0.06, out: 0.068, low: 1.16 });
  shoulderGuards(b, { ...team, big: 0.05, long: 0.5 });
  limbGuard(b, 'arm', 1.1, 1.9, { ...shell, thick: 0.024 });
  limbGuard(b, 'leg', 0.2, 0.8, { ...shell, thick: 0.024 });
  limbGuard(b, 'leg', 1.02, 1.5, { ...team, thick: 0.03 });
  belt(b, 'm', { colour: '#4a5560', kind: KIND.paint, loose: 0.022, high: 0.06, buckle: '#c9a4ff' });
  b.box([0, 1.3, 0.172], [0.05, 0.035, 0.014], { ...light, bone: HUMAN.chest, upTo: 1, bevel: 0.4 });
  b.box([0, 1.27, -0.19], [0.24, 0.3, 0.1], { ...shell, bone: HUMAN.chest, bevel: 0.35 });
  for (const x of [0.06, -0.06])
    b.box([x, 1.27, -0.243], [0.022, 0.2, 0.01], { ...light, bone: HUMAN.chest, upTo: 1 });
  feet(b, { ...shell, high: 0.3, big: 0.01, sole: '#39434c' });
  visorHelmet(b, { visor: '#d6b8ff', shell: '#ffffff', tint: TINT.clothA });
  crest(b, { ...team, high: 0.03, thick: 0.016, from: 40, to: 190, radius: 0.12 });
  cloak(b, { part: KIT.cloak, tint: TINT.team, hem: 0.7, wide: 0.08 });
  shoulderGuards(b, { part: KIT.gold, big: 0.058, long: 0.3, colour: GOLD });
  rayGun(b, { body: '#dfe5ea', glow: '#c9a4ff' });
}

const KINDS: Record<string, (b: ShapeBuilder) => void> = {
  spear: spearman,
  slinger,
  warrior,
  swordsman,
  berserker,
  javelin: javelinThrower,
  archer,
  musketeer,
  pikeman,
  rifle: rifleman,
  soldier: modernSoldier,
  exo: exoSoldier,
  plasma: plasmaTrooper,
};
/** De namen van soldatenfiguren: 'leger-' met de sleutel van de eenheid erachter (zie data/units.ts). */
export const soldierKind = (key: string): string => 'leger-' + key;
/** Heeft deze eenheid al een nieuw figuur te voet? */
export const isFootSoldier = (key: string): boolean => key in KINDS;

for (const [key, build] of Object.entries(KINDS)) defineFigure(soldierKind(key), build);
