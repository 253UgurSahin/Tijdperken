// Hoe wagens, geschut en machines eruitzien (maten in meters, voorkant langs +z).
import { defineFigure } from './draw';
import { MACHINE, ROLLING, ROTORS, TREBUCHET } from './machinerig';
import { belt, pennant, slab, spokedWheel, tyreWheel } from './parts';
import { KIND, TINT, type Ring, type ShapeBuilder, type TubeLook } from './shape';
import type { V3 } from './vec';

const AHEAD: V3 = [0, 0, 1],
  UP: V3 = [0, 1, 0],
  SIDES = [1, -1] as const;
const OAK: TubeLook = { kind: KIND.wood, colour: '#7d5d3b' },
  DARK_OAK: TubeLook = { kind: KIND.wood, colour: '#5f452c' },
  IRON: TubeLook = { kind: KIND.metal, colour: '#5d5c5a' },
  BLACK: TubeLook = { kind: KIND.metal, colour: '#34332f' },
  /** De verf van een voertuig: elk krijgt een iets andere kleur. */
  HULL: TubeLook = { kind: KIND.paint, tint: TINT.clothA },
  LIVERY: TubeLook = { kind: KIND.paint, tint: TINT.team };

/** Losse delen van machines. */
export const MACHINE_PART = {
  /** Een veteraan: ringen op de loop, en een grote vlag. */
  rings: 1,
  flag: 2,
  /** Van buit gemaakte platen en stekels (vijanden). */
  scrap: 3,
} as const;
const P = MACHINE_PART;

/** Een ronde loop langs z: ringen als [z, straal]. */
function barrel(b: ShapeBuilder, y: number, rings: [number, number][], look: TubeLook, x = 0): void {
  b.tube(
    rings.map(([z, r]): Ring => ({ at: [x, y, z], w: r, f: r, crease: true })),
    { seg: 14, front: UP, along: AHEAD, kind: KIND.metal, capStart: 'soft', ...look },
  );
}

// ---- Strijdwagen (bronstijd) ----

function chariotCar(b: ShapeBuilder): void {
  const [axle] = ROLLING.chariot.axles,
    floor = 0.56,
    mid = axle.z;
  for (const s of SIDES)
    spokedWheel(b, [s * 0.72, axle.y, mid], axle.r, MACHINE.axle, { spokes: 6, tyre: '#a8763c' });
  b.rod([-0.76, axle.y, mid], [0.76, axle.y, mid], 0.04, DARK_OAK);
  // Vloer, en een ronde bak die van achteren open is
  b.box([0, floor, mid + 0.12], [1.12, 0.06, 0.86], { ...OAK, colour: '#8f6d45' });
  const wall = (low: number, high: number, look: TubeLook) =>
    b.tube(
      [
        { at: [0, floor + low, mid + 0.02], w: 0.56, f: 0.56, b: 0.36 },
        { at: [0, floor + high, mid + 0.04], w: 0.6, f: 0.62, b: 0.36 },
      ],
      { seg: 18, along: UP, square: 2.6, arc: [-24, 204], twoSided: true, ...look },
    );
  wall(0, 0.52, { kind: KIND.leather, tint: TINT.team });
  wall(0.16, 0.24, { kind: KIND.metal, colour: '#c89446', upTo: 1 });
  // Bronzen rand die naar achteren afloopt
  const rim: Ring[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = ((-24 + (228 * i) / 12) * Math.PI) / 180,
      front = Math.sin(a) > 0;
    rim.push({
      at: [
        Math.cos(a) * 0.6,
        floor + 0.54 + (front ? 0.1 * Math.sin(a) : 0),
        mid + 0.04 + Math.sin(a) * (front ? 0.62 : 0.36),
      ],
      w: 0.026,
      f: 0.026,
      upTo: i % 2 ? 1 : undefined,
    });
  }
  b.tube(rim, { seg: 6, kind: KIND.metal, colour: '#c89446' });
  // Dissel tussen de paarden door, met een juk op hun schoft
  b.tube(
    [
      { at: [0, floor - 0.04, mid + 0.4], w: 0.04, f: 0.04 },
      { at: [0, 0.7, 0.1], w: 0.036, f: 0.036 },
      { at: [0, 1.46, 1.0], w: 0.032, f: 0.032 },
    ],
    { seg: 6, ...OAK },
  );
  b.rod([-0.58, 1.5, 1.02], [0.58, 1.5, 1.02], 0.034, OAK);
  // Pijlkoker aan de zijkant
  b.tube(
    [
      { at: [0.64, 0.62, mid + 0.2], w: 0.06, f: 0.06 },
      { at: [0.7, 1.16, mid + 0.05], w: 0.075, f: 0.075 },
    ],
    { seg: 8, kind: KIND.leather, colour: '#6e4a2e', capStart: 'hard', capEnd: 'hard', upTo: 1 },
  );
}

// ---- Stormram (middeleeuwen) ----

/** Stormram: een boomstam met een ijzeren ramskop, onder een dak van huiden op vier wielen. */
function ram(b: ShapeBuilder): void {
  const [, top] = ROLLING.ram.gun;
  ROLLING.ram.axles.forEach((a, i) => {
    const bone = MACHINE.axle + i;
    for (const s of SIDES) {
      b.tube(
        [
          { at: [s * 0.72 - 0.05, a.y, a.z], w: a.r, f: a.r, crease: true },
          { at: [s * 0.72 + 0.05, a.y, a.z], w: a.r, f: a.r, crease: true },
        ],
        { seg: 14, along: [1, 0, 0], ...OAK, bone, capStart: 'hard', capEnd: 'hard' },
      );
      b.box([s * 0.775, a.y, a.z], [0.03, 0.09, a.r * 1.7], { ...DARK_OAK, bone, upTo: 0 });
    }
    b.rod([-0.78, a.y, a.z], [0.78, a.y, a.z], 0.045, { ...DARK_OAK, bone, upTo: 1 });
  });
  for (const s of SIDES) {
    b.box([s * 0.55, 0.46, 0], [0.13, 0.16, 3.0], OAK);
    for (const z of [1.3, 0, -1.3])
      b.rod([s * 0.55, 0.5, z], [s * 0.05, top, z], 0.055, { ...OAK, seg: 4, r2: 0.045 });
    // De bomen waar de mannen tegenaan duwen
    for (const z of [1.0, -0.5]) b.rod([s * 0.45, 1.0, z], [s * 1.2, 1.0, z], 0.032, { ...DARK_OAK, seg: 5 });
    // Het dak: huiden over latten, met een rafelige onderkant
    const eave = (y: number, x: number, sag: number): V3[] =>
      [-1.62, -0.8, 0, 0.8, 1.62].map(
        (z, i) => [s * (x + (i % 2 ? sag : 0)), y - (i % 2 ? sag : 0), z] as V3,
      );
    b.grid(
      s > 0
        ? [eave(1.28, 0.62, 0.05), eave(1.75, 0.36, 0.03), eave(top + 0.09, 0.02, 0)]
        : [eave(top + 0.09, 0.02, 0), eave(1.75, 0.36, 0.03), eave(1.28, 0.62, 0.05)],
      { closed: false, twoSided: true, kind: KIND.leather, colour: '#6b5138', seg: 5 },
    );
    for (const z of [1.62, 0.55, -0.55, -1.62])
      b.rod([s * 0.66, 1.24, z], [s * 0.02, top + 0.12, z], 0.022, { ...DARK_OAK, seg: 4, upTo: 1 });
  }
  b.rod([0, top + 0.1, -1.72], [0, top + 0.1, 1.72], 0.05, DARK_OAK);
  for (const z of [1.42, -1.42]) b.box([0, 0.46, z], [1.1, 0.13, 0.14], DARK_OAK);
  // De balk met de kop, aan vier touwen
  const beam: TubeLook = { bone: MACHINE.gun, kind: KIND.wood, colour: '#7a5a3a' };
  b.tube(
    [
      { at: [0, 1.0, -1.75], w: 0.13, f: 0.13 },
      { at: [0, 1.0, 0], w: 0.16, f: 0.16 },
      { at: [0, 1.0, 1.72], w: 0.165, f: 0.165 },
    ],
    { seg: 10, front: UP, along: AHEAD, ...beam, capStart: 'hard', capEnd: 'hard' },
  );
  for (const z of [1.0, 0.1, -0.9])
    b.tube(
      [
        { at: [0, 1.0, z - 0.05], w: 0.175, f: 0.175 },
        { at: [0, 1.0, z + 0.05], w: 0.175, f: 0.175 },
      ],
      { seg: 10, front: UP, along: AHEAD, ...IRON, bone: MACHINE.gun, upTo: 1 },
    );
  for (const z of [1.0, -0.9])
    for (const s of SIDES)
      b.rod([s * 0.14, 1.05, z], [s * 0.03, top, z], 0.014, {
        kind: KIND.cloth,
        colour: '#b49a6a',
        bone: MACHINE.gun,
        seg: 4,
        upTo: 1,
      });
  const head: TubeLook = { ...IRON, colour: '#77757a', bone: MACHINE.gun };
  b.tube(
    [
      { at: [0, 1.0, 1.66], w: 0.19, f: 0.2, crease: true },
      { at: [0, 1.0, 1.84], w: 0.185, f: 0.2 },
      { at: [0, 0.96, 2.02], w: 0.135, f: 0.15 },
      { at: [0, 0.9, 2.14], w: 0.1, f: 0.1 },
    ],
    { seg: 10, front: UP, along: AHEAD, ...head, capStart: 'hard', capEnd: 'soft' },
  );
  // Gekrulde horens
  for (const s of SIDES)
    b.tube(
      [0, 0.25, 0.5, 0.75, 1].map(t => {
        const a = 0.9 + t * 4.4,
          r = 0.17 - 0.05 * t;
        return {
          at: [s * (0.17 + 0.09 * t), 1.0 + Math.sin(a) * r, 1.84 - Math.cos(a) * r] as V3,
          w: 0.055 * (1 - t) + 0.008,
          f: 0.055 * (1 - t) + 0.008,
        };
      }),
      { seg: 6, ...head, colour: '#8d8778', upTo: 1 },
    );
  pennant(b, [0, top + 0.1, -1.66], 0.85, 0.62);
}

// ---- Blijde / trebuchet (middeleeuwen) ----

function trebuchet(b: ShapeBuilder): void {
  const T = TREBUCHET,
    [, top] = T.pivot;
  T.axles.forEach((a, i) => {
    const bone = MACHINE.axle + i;
    for (const s of SIDES) {
      const at: V3 = [s * 0.98, a.y, a.z];
      b.tube(
        [
          { at: [at[0] - 0.06, a.y, a.z], w: a.r, f: a.r, crease: true },
          { at: [at[0] + 0.06, a.y, a.z], w: a.r, f: a.r, crease: true },
        ],
        { seg: 14, along: [1, 0, 0], ...OAK, bone, capStart: 'hard', capEnd: 'hard' },
      );
      b.box([at[0] + s * 0.05, a.y, a.z], [0.05, 0.1, a.r * 1.7], { ...DARK_OAK, bone, upTo: 0 });
    }
    b.rod([-1.04, a.y, a.z], [1.04, a.y, a.z], 0.05, { ...DARK_OAK, bone, upTo: 1 });
  });
  // Onderstel: twee lange balken met dwarsbalken
  for (const s of SIDES) {
    b.box([s * 0.7, 0.42, 0], [0.17, 0.2, 3.3], OAK);
    // Twee schuine stijlen, een rechte in het midden en een schoor
    for (const z of [1.15, -1.15])
      b.rod([s * 0.7, 0.45, z], [s * 0.46, top, 0], 0.075, { ...OAK, seg: 4, r2: 0.06 });
    b.rod([s * 0.7, 0.45, 0], [s * 0.46, top, 0], 0.06, { ...DARK_OAK, seg: 4 });
    b.rod([s * 0.62, 1.3, 0.72], [s * 0.62, 1.3, -0.72], 0.045, { ...DARK_OAK, seg: 4, upTo: 1 });
    b.rod([s * 1.25, 0.45, 0], [s * 0.55, 1.75, 0], 0.05, { ...DARK_OAK, seg: 4, upTo: 1 });
    // IJzeren blok waar de as in draait
    b.box([s * 0.47, top, 0], [0.12, 0.24, 0.24], { ...IRON, upTo: 1 });
  }
  for (const z of [1.5, 0.55, -0.55, -1.5]) b.box([0, 0.42, z], [1.5, 0.15, 0.16], z % 1 ? DARK_OAK : OAK);
  // De goot waar de slinger in ligt
  b.box([0, 0.5, -0.35], [0.4, 0.05, 2.3], { ...OAK, colour: '#957349', upTo: 1 });
  b.rod([-0.62, top, 0], [0.62, top, 0], 0.055, IRON);
  // Werparm: dik bij de as, dun aan het eind, met ijzeren banden
  const arm: TubeLook = { ...OAK, colour: '#8d6a43', bone: MACHINE.arm };
  b.tube(
    [
      { at: [0, top - T.short - 0.08, 0], w: 0.1, f: 0.13 },
      { at: [0, top, 0], w: 0.12, f: 0.16 },
      { at: [0, top + T.long, 0], w: 0.045, f: 0.055 },
    ],
    { seg: 6, square: 4, ...arm, capStart: 'hard', capEnd: 'hard' },
  );
  for (const y of [-0.55, 0.35, 1.0, 1.7])
    b.tube(
      [0, 0.07].map(k => ({ at: [0, top + y + k, 0] as V3, w: 0.128 - y * 0.012, f: 0.17 - y * 0.02 })),
      { seg: 6, square: 4, ...IRON, bone: MACHINE.arm, upTo: 0 },
    );
  // Tegengewicht: een zware kist met stenen
  const hook = top - T.short,
    box: TubeLook = { bone: MACHINE.weight };
  for (const s of SIDES)
    b.rod([s * 0.17, hook, 0], [s * 0.22, hook - 0.4, 0], 0.03, { ...IRON, ...box, seg: 4, upTo: 1 });
  slab(
    b,
    [
      [-0.38, hook - 0.32],
      [0.38, hook - 0.32],
      [0.34, hook - 1.08],
      [-0.34, hook - 1.08],
    ],
    0.36,
    { ...DARK_OAK, ...box },
  );
  for (const y of [0.42, 0.95]) b.box([0, hook - y, 0], [0.76, 0.07, 0.78], { ...IRON, ...box, upTo: 1 });
  for (const [x, z] of [
    [0.13, 0.1],
    [-0.14, 0.12],
    [0.02, -0.14],
  ])
    b.ball([x, hook - 0.3, z], [0.16, 0.12, 0.16], {
      ...box,
      kind: KIND.stone,
      colour: '#8a867c',
      seg: 6,
      rows: 3,
      upTo: 1,
    });
  // Slinger van touw met een leren lap en de steen
  const tip = top + T.long;
  for (const s of SIDES)
    b.rod([s * 0.03, tip, 0], [s * 0.1, tip + 1.25, 0], 0.012, {
      colour: '#a8946c',
      kind: KIND.cloth,
      bone: MACHINE.sling,
      seg: 3,
    });
  b.ball([0, tip + 1.32, 0], [0.15, 0.1, 0.15], {
    colour: '#5f452f',
    kind: KIND.leather,
    bone: MACHINE.sling,
    seg: 7,
    rows: 3,
    upTo: 1,
  });
  b.ball([0, tip + 1.36, 0], [0.17, 0.17, 0.17], {
    colour: '#9a958a',
    kind: KIND.stone,
    bone: MACHINE.stone,
    seg: 8,
    rows: 5,
  });
  // Lier met handspaken
  const [, wy, wz] = T.winch;
  b.rod([-0.72, wy, wz], [0.72, wy, wz], 0.1, { ...OAK, seg: 8, bone: MACHINE.winch });
  for (const s of SIDES)
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      b.rod([s * 0.62, wy, wz], [s * 0.62, wy + Math.cos(a) * 0.42, wz + Math.sin(a) * 0.42], 0.022, {
        ...DARK_OAK,
        seg: 4,
        bone: MACHINE.winch,
        upTo: 1,
      });
    }
  // Teamkleur: een doek langs de zijkant en een wimpel
  for (const s of SIDES)
    slab(
      b,
      [
        [-0.42, 1.66],
        [0.42, 1.66],
        [0.62, 0.86],
        [0, 0.72],
        [-0.62, 0.86],
      ],
      0.012,
      { kind: KIND.cloth, tint: TINT.team },
      { x: s * 0.72 },
    );
  pennant(b, [0.46, top + 0.1, 0], 0.7, 0.55);
  pennant(b, [-0.46, top + 0.1, 0], 1, 0.8, { part: P.flag });
}

// ---- Kartouw (Gouden Eeuw) en veldkanon (industrieel) ----

function bombard(b: ShapeBuilder): void {
  const m = ROLLING.bombard,
    [axle] = m.axles,
    [, y] = m.gun,
    gun: TubeLook = { bone: MACHINE.gun, colour: '#b98a4a' };
  for (const s of SIDES)
    spokedWheel(b, [s * 0.62, axle.y, 0], axle.r, MACHINE.axle, { spokes: 12, wide: 0.05, wood: '#7a5a3a' });
  b.rod([-0.68, axle.y, 0], [0.68, axle.y, 0], 0.055, IRON);
  // Affuit: twee dikke planken die naar achteren op de grond rusten
  for (const s of SIDES) {
    slab(
      b,
      [
        [0.5, 0.92],
        [0.55, 0.66],
        [0.1, 0.5],
        [-1.75, 0.02],
        [-1.95, 0.06],
        [-1.9, 0.24],
        [-0.5, 0.86],
      ],
      0.055,
      { kind: KIND.paint, tint: TINT.team },
      { x: s * 0.24 },
    );
    slab(
      b,
      [
        [0.52, 0.95],
        [0.52, 0.89],
        [-0.5, 0.83],
        [-1.9, 0.2],
        [-1.9, 0.27],
        [-0.5, 0.9],
      ],
      0.062,
      { ...IRON, upTo: 1 },
      { x: s * 0.24 },
    );
  }
  for (const [z, h] of [
    [0.4, 0.72],
    [-0.6, 0.6],
    [-1.6, 0.18],
  ])
    b.rod([-0.26, h, z], [0.26, h, z], 0.04, { ...DARK_OAK, upTo: 1 });
  // Bronzen loop met banden, een bolle achterkant en een trechtermond
  barrel(
    b,
    y,
    [
      [-0.86, 0.035],
      [-0.8, 0.06],
      [-0.72, 0.035],
      [-0.69, 0.17],
      [-0.62, 0.185],
      [-0.55, 0.165],
      [-0.1, 0.152],
      [-0.06, 0.172],
      [0.02, 0.17],
      [0.05, 0.142],
      [0.95, 0.115],
      [1.0, 0.13],
      [1.06, 0.115],
      [1.24, 0.115],
      [1.34, 0.152],
      [1.4, 0.145],
      [1.405, 0.075],
      [1.1, 0.07],
    ],
    { ...gun, dye: (_, ring) => (ring > 15 ? '#1d1a16' : ring === 7 || ring === 8 ? 1.12 : null) },
  );
  b.rod([-0.3, y, 0], [0.3, y, 0], 0.05, gun);
  for (const s of SIDES)
    b.rod([s * 0.05, y + 0.18, -0.08], [s * 0.05, y + 0.25, 0.08], 0.018, { ...gun, seg: 5, upTo: 0 });
  // Stapel kogels en een emmer
  for (const [x, h, z] of [
    [0.98, 0.08, -0.55],
    [1.14, 0.08, -0.48],
    [1.02, 0.08, -0.38],
    [1.05, 0.21, -0.47],
  ])
    b.ball([x, h, z], [0.085, 0.085, 0.085], { ...BLACK, seg: 8, rows: 4, upTo: 1 });
  pennant(b, [-0.24, 0.8, -0.7], 1.15, 0.6, { part: P.flag });
}

function fieldgun(b: ShapeBuilder): void {
  const m = ROLLING.fieldgun,
    [axle] = m.axles,
    [, y] = m.gun,
    gun: TubeLook = { bone: MACHINE.gun, colour: '#5b6058' };
  for (const s of SIDES)
    spokedWheel(b, [s * 0.78, axle.y, 0], axle.r, MACHINE.axle, {
      spokes: 12,
      wide: 0.04,
      wood: '#5f5a44',
      tyre: '#4a4742',
    });
  b.rod([-0.84, axle.y, 0], [0.84, axle.y, 0], 0.055, IRON);
  // Schild met een knik bovenaan en een strook in teamkleur
  const plate = (side: [number, number][], w: number, look: TubeLook, x = 0) => slab(b, side, w, look, { x });
  for (const s of SIDES)
    plate(
      [
        [0.32, 0.42],
        [0.35, 0.42],
        [0.3, 1.28],
        [0.27, 1.28],
      ],
      0.29,
      HULL,
      s * 0.41,
    );
  plate(
    [
      [0.27, 1.28],
      [0.3, 1.28],
      [0.08, 1.56],
      [0.05, 1.55],
    ],
    0.7,
    HULL,
  );
  plate(
    [
      [0.33, 1.02],
      [0.345, 1.02],
      [0.325, 1.2],
      [0.31, 1.2],
    ],
    0.71,
    LIVERY,
  );
  // Staart op de grond
  slab(
    b,
    [
      [0.2, 0.82],
      [0.25, 0.6],
      [-1.95, 0.02],
      [-2.05, 0.12],
      [-0.4, 0.78],
    ],
    0.13,
    HULL,
    { lean: 0.04 },
  );
  b.box([0, 0.06, -2.02], [0.34, 0.26, 0.05], { ...IRON, upTo: 1 });
  // Loop met een remcilinder eronder; de sluiting zit achteraan
  barrel(
    b,
    y + 0.12,
    [
      [-0.62, 0.1],
      [-0.6, 0.115],
      [-0.2, 0.115],
      [-0.18, 0.088],
      [0.8, 0.07],
      [1.72, 0.056],
      [1.74, 0.068],
      [1.84, 0.068],
      [1.845, 0.038],
      [1.6, 0.036],
    ],
    { ...gun, dye: (_, ring) => (ring > 7 ? '#17171a' : null) },
  );
  b.box([0, y + 0.12, -0.52], [0.24, 0.26, 0.22], { ...gun, colour: '#4a4e48' });
  barrel(
    b,
    y - 0.04,
    [
      [-0.5, 0.07],
      [-0.48, 0.085],
      [0.95, 0.085],
      [0.97, 0.05],
    ],
    { ...gun, bone: MACHINE.body, colour: '#4a4e48' },
  );
  // Handwielen, zitjes en een kist granaten
  for (const s of SIDES) {
    b.tube(
      [
        { at: [s * 0.24, 0.98, -0.3], w: 0.11, f: 0.11 },
        { at: [s * 0.27, 0.98, -0.3], w: 0.11, f: 0.11 },
      ],
      { seg: 10, along: [1, 0, 0], ...IRON, capStart: 'hard', capEnd: 'hard', upTo: 0 },
    );
    b.box([s * 0.42, 0.72, -0.42], [0.26, 0.04, 0.26], { ...IRON, upTo: 0 });
  }
  b.box([1.18, 0.14, -0.9], [0.5, 0.28, 0.36], { ...OAK, colour: '#6a6a4a', upTo: 1 });
  for (const x of [1.04, 1.18, 1.32])
    b.tube(
      [
        { at: [x, 0.28, -0.9], w: 0.045, f: 0.045 },
        { at: [x, 0.5, -0.9], w: 0.045, f: 0.045 },
        { at: [x, 0.64, -0.9], w: 0.008, f: 0.008 },
      ],
      { seg: 7, kind: KIND.metal, colour: '#c09a4a', upTo: 0 },
    );
  pennant(b, [-0.62, 1.2, 0.25], 0.9, 0.6, { part: P.flag });
}

// ---- Tank ----

const TRACK: [number, number][] = [
  [1.62, 0.92],
  [0.8, 0.9],
  [-0.9, 0.9],
  [-1.76, 0.92],
  [-2.02, 0.78],
  [-2.08, 0.6],
  [-1.98, 0.42],
  [-1.42, 0.02],
  [-1.2, 0],
  [-0.2, 0],
  [0.8, 0],
  [1.06, 0.02],
  [1.84, 0.44],
  [1.94, 0.62],
  [1.86, 0.8],
];

/** De rupsen met loopwielen (aan beide kanten). */
function tracks(b: ShapeBuilder): void {
  for (const s of SIDES) {
    const near = s * 0.72,
      far = s * 1.14;
    belt(b, TRACK, Math.min(near, far), Math.max(near, far), {});
    ROLLING.tank.axles.forEach((a, i) => {
      if (b.lod === 2 && i % 2) return;
      tyreWheel(b, [s * 1.02, a.y, a.z], a.r, MACHINE.axle + i, {
        tread: 0.1,
        hub: i === 0 || i === 6 ? 0.8 : 0.66,
        rim: { ...HULL, seg: 12 },
        tyre: '#33302b',
      });
    });
    // Steunrollen en de zijkant van de romp achter de wielen
    slab(
      b,
      [
        [1.7, 0.72],
        [1.2, 0.34],
        [-1.5, 0.34],
        [-1.9, 0.7],
        [-1.7, 0.86],
        [1.6, 0.86],
      ],
      0.03,
      { ...BLACK, colour: '#2b2a26' },
      { x: s * 0.78 },
    );
  }
}

/** Een tank. `boss` = Behemoth: groter kanon, een tweede toren, platen en stekels. */
function tank(b: ShapeBuilder, boss: boolean): void {
  tracks(b);
  // Romp met een schuine neus
  slab(
    b,
    [
      [2.0, 0.78],
      [1.72, 0.44],
      [-1.8, 0.4],
      [-2.0, 0.72],
      [-1.86, 1.02],
      [1.3, 1.06],
    ],
    0.76,
    HULL,
  );
  slab(
    b,
    [
      [1.42, 0.98],
      [0.98, 1.2],
      [-1.5, 1.2],
      [-1.94, 0.98],
    ],
    1.14,
    HULL,
    { lean: 0.25 },
  );
  // Spatborden met een strook in teamkleur
  for (const s of SIDES) {
    b.box([s * 1.0, 0.975, -0.12], [0.36, 0.04, 3.9], HULL);
    b.box([s * 1.185, 0.86, -0.15], [0.03, 0.24, 3.1], { ...LIVERY, upTo: 1 });
    if (b.lod === 2) b.box([s * 1.185, 0.86, -0.15], [0.03, 0.24, 3.1], { ...LIVERY });
    // Gereedschap, kisten en lampen
    b.box([s * 1.0, 1.08, -1.35], [0.3, 0.18, 0.62], { ...HULL, upTo: 1 });
    b.rod([s * 0.95, 1.04, 0.1], [s * 0.95, 1.04, 1.1], 0.022, { ...OAK, upTo: 0 });
    b.ball([s * 0.8, 1.1, 1.42], [0.08, 0.08, 0.06], {
      kind: KIND.glass,
      colour: '#e8e2c4',
      seg: 7,
      rows: 3,
      upTo: 0,
    });
    barrel(
      b,
      0.92,
      [
        [-2.22, 0.05],
        [-2.2, 0.075],
        [-1.7, 0.075],
      ],
      { ...BLACK, upTo: 1 },
      s * 0.42,
    );
  }
  // Luik van de bestuurder, motorrooster en reservekettingen op de neus
  b.box([0.34, 1.21, 0.72], [0.42, 0.05, 0.4], { ...HULL, colour: '#d8d8d8', upTo: 1 });
  for (const z of [-0.95, -1.12, -1.29]) b.box([0, 1.205, z], [1.1, 0.03, 0.09], { ...BLACK, upTo: 0 });
  for (const x of [-0.3, 0, 0.3])
    b.box([x, 0.92, 1.72], [0.26, 0.05, 0.26], { ...BLACK, up: [0, 0.8, 0.6], upTo: 0 });
  turretOf(b, boss);
  if (!boss) return;
  // Behemoth: extra platen, stekels en een ram
  for (const s of SIDES)
    for (const z of [-1.3, -0.35, 0.6])
      b.box([s * 1.24, 0.7, z], [0.05, 0.46, 0.84], { ...IRON, colour: '#4a3a34', up: [-s * 0.16, 1, 0] });
  for (const x of [-0.95, -0.55, -0.15, 0.25, 0.65, 1.0])
    b.rod([x, 0.72, 2.0], [x * 1.05, 0.78, 2.42], 0.055, { ...IRON, r2: 0.004, seg: 5, upTo: 1 });
  slab(
    b,
    [
      [2.12, 0.94],
      [2.2, 0.36],
      [2.0, 0.3],
      [1.96, 0.9],
    ],
    1.1,
    { ...IRON, colour: '#51423a' },
  );
}

/** De koepel met het kanon: draait om het midden naar zijn doel. */
function turretOf(b: ShapeBuilder, boss: boolean): void {
  const on: TubeLook = { turret: 0 },
    [, y, z0] = ROLLING.tank.gun,
    wide = boss ? 1.12 : 1;
  b.tube(
    [
      { at: [0, 1.18, -0.05], w: 0.74 * wide, f: 0.8 * wide, b: 0.95 * wide },
      { at: [0, 1.3, -0.05], w: 0.86 * wide, f: 0.86 * wide, b: 1.1 * wide },
      { at: [0, 1.58, -0.1], w: 0.78 * wide, f: 0.72 * wide, b: 1.02 * wide },
      { at: [0, 1.74, -0.16], w: 0.55 * wide, f: 0.48 * wide, b: 0.72 * wide },
      { at: [0, 1.78, -0.18], w: 0.12, f: 0.1, b: 0.14 },
    ],
    { seg: 20, along: UP, square: 2.5, capEnd: 'soft', ...HULL, ...on },
  );
  // Band in teamkleur om de koepel
  b.tube(
    [
      { at: [0, 1.4, -0.07], w: 0.852 * wide, f: 0.832 * wide, b: 1.082 * wide },
      { at: [0, 1.52, -0.09], w: 0.818 * wide, f: 0.77 * wide, b: 1.054 * wide },
    ],
    { seg: 20, along: UP, square: 2.5, arc: [150, 390], ...LIVERY, ...on },
  );
  // Schild van het kanon, de loop en de mondingsrem
  b.tube(
    [
      { at: [0, y, z0 - 0.02], w: 0.34, f: 0.26 },
      { at: [0, y, z0 + 0.22], w: 0.28, f: 0.2 },
      { at: [0, y, z0 + 0.34], w: 0.14, f: 0.13 },
    ],
    { seg: 10, front: UP, along: AHEAD, square: 3, capEnd: 'hard', ...HULL, ...on },
  );
  const guns = boss ? [0.17, -0.17] : [0];
  for (const x of guns)
    barrel(
      b,
      y,
      [
        [z0 + 0.2, 0.085],
        [z0 + 1.0, 0.075],
        [z0 + 1.02, 0.095],
        [z0 + 1.3, 0.095],
        [z0 + 1.32, 0.066],
        [z0 + 2.05, 0.06],
        [z0 + 2.07, 0.092],
        [z0 + 2.3, 0.092],
        [z0 + 2.305, 0.045],
        [z0 + 2.1, 0.04],
      ],
      { ...HULL, seg: 11, ...on, bone: MACHINE.gun, dye: (_, ring) => (ring > 7 ? 0.12 : null) },
      x,
    );
  for (const [i, z] of [z0 + 1.5, z0 + 1.62, z0 + 1.74].entries())
    b.tube(
      [
        { at: [guns[0], y, z], w: 0.072, f: 0.072 },
        { at: [guns[0], y, z + 0.05], w: 0.072, f: 0.072 },
      ],
      {
        seg: 10,
        front: UP,
        along: AHEAD,
        colour: i === 1 ? '#ffffff' : '#e2b53e',
        kind: KIND.paint,
        ...on,
        bone: MACHINE.gun,
        part: P.rings,
        upTo: 1,
      },
    );
  // Luik met een kijkkoepel, een mitrailleur, een kist achterop en een antenne
  b.tube(
    [
      { at: [0.28, 1.68, -0.28], w: 0.25, f: 0.25, crease: true },
      { at: [0.28, 1.88, -0.28], w: 0.23, f: 0.23, crease: true },
    ],
    { seg: 12, along: UP, capEnd: 'hard', ...HULL, ...on, upTo: 1 },
  );
  b.box([0.28, 1.9, -0.36], [0.34, 0.04, 0.3], { ...HULL, ...on, upTo: 0 });
  b.rod([-0.3, 1.94, -0.35], [-0.3, 1.98, 0.42], 0.024, { ...BLACK, ...on, upTo: 1 });
  b.box([-0.3, 1.9, -0.32], [0.09, 0.12, 0.34], { ...BLACK, ...on, upTo: 1 });
  b.rod([-0.3, 1.7, -0.25], [-0.3, 1.9, -0.25], 0.03, { ...BLACK, ...on, upTo: 1 });
  b.box([0, 1.46, -1.2 * wide], [1.0, 0.3, 0.32], { ...HULL, ...on });
  b.rod([-0.5, 1.6, -0.95], [-0.5, 3.0, -1.05], 0.012, { ...BLACK, ...on, seg: 3, upTo: 1 });
  pennant(b, [0.5, 1.6, -0.95], 1.15, 0.62, { ...on, part: P.flag });
  if (!boss) return;
  // Een tweede koepeltje en hoorns
  b.tube(
    [
      { at: [-0.32, 1.7, -0.45], w: 0.3, f: 0.34 },
      { at: [-0.32, 2.05, -0.45], w: 0.24, f: 0.28 },
    ],
    { seg: 10, along: UP, capEnd: 'hard', ...IRON, colour: '#51423a', ...on },
  );
  for (const x of [-0.4, -0.24]) b.rod([x, 1.92, -0.2], [x, 1.94, 0.5], 0.035, { ...BLACK, ...on });
  for (const s of SIDES)
    b.tube(
      [
        { at: [s * 0.8, 1.5, 0.3], w: 0.1, f: 0.1 },
        { at: [s * 1.1, 1.62, 0.6], w: 0.075, f: 0.075 },
        { at: [s * 1.12, 1.86, 0.95], w: 0.008, f: 0.008 },
      ],
      { seg: 7, colour: '#cfc6ae', kind: KIND.stone, ...on, upTo: 1 },
    );
  pennant(b, [0.62, 1.6, -0.8], 1.6, 1.0, on);
}

// ---- Pantserwagen van vijanden ----

function armoured(b: ShapeBuilder): void {
  ROLLING.armored.axles.forEach((a, i) => {
    for (const s of SIDES)
      tyreWheel(b, [s * 0.86, a.y, a.z], a.r, MACHINE.axle + i, {
        tread: 0.14,
        rim: { ...IRON, colour: '#5a4a40' },
      });
    b.rod([-0.8, a.y, a.z], [0.8, a.y, a.z], 0.05, { ...BLACK, upTo: 1 });
  });
  // Schuine platen, van losse stukken staal aan elkaar geklonken
  slab(
    b,
    [
      [1.98, 0.86],
      [1.82, 0.5],
      [-1.72, 0.46],
      [-1.86, 0.92],
      [-1.5, 1.42],
      [0.62, 1.46],
      [1.12, 1.12],
    ],
    0.78,
    HULL,
    { lean: 0.16 },
  );
  for (const s of SIDES) {
    slab(
      b,
      [
        [0.5, 1.4],
        [0.62, 0.66],
        [-0.5, 0.66],
        [-0.42, 1.38],
      ],
      0.03,
      { ...IRON, colour: '#6a4e40' },
      { x: s * 0.76, lean: 0 },
    );
    // Spatborden boven de wielen
    for (const { z, r } of ROLLING.armored.axles)
      b.tube(
        [
          { at: [s * 0.7, 0.42, z], w: r + 0.1, f: r + 0.1 },
          { at: [s * 1.02, 0.42, z], w: r + 0.1, f: r + 0.1 },
        ],
        { seg: 12, along: [1, 0, 0], front: UP, arc: [20, 160], twoSided: true, ...HULL, colour: '#d8d0c8' },
      );
    b.ball([s * 0.5, 0.86, 1.9], [0.1, 0.1, 0.07], {
      kind: KIND.glass,
      colour: '#ffe9b0',
      seg: 8,
      rows: 3,
      upTo: 1,
    });
    b.rod([s * 0.5, 0.66, -1.6], [s * 0.5, 0.62, -2.05], 0.05, { ...BLACK, upTo: 1 });
  }
  // Kijkspleet, stekels op de neus en een streep verf
  b.box([0, 1.32, 0.86], [0.9, 0.07, 0.05], {
    colour: '#0f0f10',
    kind: KIND.glass,
    up: [0, 0.83, -0.56],
    face: [0, 0.56, 0.83],
    upTo: 1,
  });
  for (const x of [-0.6, -0.3, 0, 0.3, 0.6])
    b.rod([x, 0.68, 1.84], [x, 0.72, 2.2], 0.06, { ...IRON, r2: 0.004, seg: 5, upTo: 1 });
  b.box([0, 1.455, -0.95], [0.9, 0.03, 0.8], LIVERY);
  // Koepel met snelvuurkanon
  const on: TubeLook = { turret: -0.1 },
    [, y, z0] = ROLLING.armored.gun;
  b.tube(
    [
      { at: [0, 1.42, -0.1], w: 0.5, f: 0.52, crease: true },
      { at: [0, 1.56, -0.1], w: 0.52, f: 0.54, crease: true },
      { at: [0, 2.0, -0.12], w: 0.4, f: 0.4, crease: true },
    ],
    { seg: 8, along: UP, capEnd: 'hard', ...HULL, ...on },
  );
  b.tube(
    [
      { at: [0, 1.6, -0.1], w: 0.514, f: 0.532 },
      { at: [0, 1.74, -0.107], w: 0.476, f: 0.488 },
    ],
    { seg: 8, along: UP, ...LIVERY, ...on },
  );
  for (const x of [-0.1, 0.1])
    barrel(
      b,
      y,
      [
        [z0, 0.06],
        [z0 + 0.5, 0.055],
        [z0 + 0.52, 0.036],
        [z0 + 1.35, 0.032],
        [z0 + 1.37, 0.05],
        [z0 + 1.5, 0.05],
      ],
      { ...BLACK, seg: 8, ...on, bone: MACHINE.gun },
      x,
    );
  pennant(b, [-0.3, 1.95, -0.35], 1.2, 0.7, on);
  // Buit achterop
  b.box([0.2, 1.62, -1.35], [0.7, 0.34, 0.5], { kind: KIND.cloth, colour: '#5a5240', upTo: 1 });
  b.rod([-0.55, 1.55, -1.5], [-0.55, 1.55, -1.0], 0.13, {
    kind: KIND.paint,
    colour: '#7a3a2a',
    seg: 9,
    upTo: 1,
  });
}

// ---- Raketwagen ----

function rocketTruck(b: ShapeBuilder): void {
  const m = ROLLING.rocket;
  m.axles.forEach((a, i) => {
    for (const s of SIDES)
      tyreWheel(b, [s * 0.82, a.y, a.z], a.r, MACHINE.axle + i, { tread: i ? 0.19 : 0.13, rim: { ...HULL } });
    b.rod([-0.8, a.y, a.z], [0.8, a.y, a.z], 0.05, { ...BLACK, upTo: 1 });
  });
  // Raam, cabine met ramen, en een laadvloer
  for (const s of SIDES) b.box([s * 0.36, 0.62, -0.2], [0.12, 0.16, 4.2], BLACK);
  slab(
    b,
    [
      [2.02, 0.62],
      [2.04, 1.12],
      [1.78, 1.82],
      [1.62, 1.92],
      [0.72, 1.92],
      [0.68, 0.62],
    ],
    0.88,
    HULL,
    { lean: 0.05 },
  );
  const glass: TubeLook = { kind: KIND.glass, colour: '#1d2a30' };
  slab(
    b,
    [
      [2.035, 1.2],
      [2.05, 1.2],
      [1.835, 1.76],
      [1.82, 1.76],
    ],
    0.74,
    glass,
  );
  for (const s of SIDES) {
    slab(
      b,
      [
        [1.72, 1.22],
        [1.58, 1.74],
        [0.98, 1.74],
        [0.98, 1.22],
      ],
      0.01,
      glass,
      { x: s * 0.862 },
    );
    b.box([s * 0.6, 0.86, 2.05], [0.2, 0.18, 0.05], { kind: KIND.glass, colour: '#f0e8c8', upTo: 1 });
    // Spatborden boven de achterwielen, met teamkleur
    b.box([s * 0.84, 0.9, -1.2], [0.42, 0.05, 1.9], HULL);
    b.box([s * 1.04, 0.84, -1.2], [0.03, 0.16, 1.9], LIVERY);
    b.box([s * 0.7, 0.62, 0.12], [0.3, 0.32, 0.8], { ...HULL, upTo: 1 });
  }
  b.box([0, 0.72, 2.12], [1.8, 0.2, 0.12], BLACK);
  b.box([0, 0.96, 2.05], [0.72, 0.26, 0.04], { ...BLACK, upTo: 1 });
  b.box([0, 1.93, 1.18], [1.0, 0.04, 0.6], LIVERY);
  b.box([0, 0.74, -0.75], [1.6, 0.08, 2.9], { ...HULL, colour: '#c8c8c0' });
  // De lanceerbak: draait op een schijf naar het doel, met twaalf buizen schuin omhoog
  const on: TubeLook = { turret: -1.2, bone: MACHINE.gun };
  b.tube(
    [
      { at: [0, 0.78, -1.2], w: 0.5, f: 0.5 },
      { at: [0, 0.92, -1.2], w: 0.46, f: 0.46 },
    ],
    { seg: 12, along: UP, capEnd: 'hard', ...BLACK, ...on },
  );
  const tilt = 0.5,
    ahead: V3 = [0, Math.sin(tilt), Math.cos(tilt)],
    up: V3 = [0, Math.cos(tilt), -Math.sin(tilt)],
    centre: V3 = [0, 1.5, -1.25];
  /** Een punt in de schuine bak: opzij, omhoog, naar voren. */
  const inBox = (x: number, h: number, f: number): V3 => [
    x,
    centre[1] + up[1] * h + ahead[1] * f,
    centre[2] + up[2] * h + ahead[2] * f,
  ];
  for (const s of SIDES) b.rod([s * 0.42, 0.9, -1.35], inBox(s * 0.42, -0.2, 0.1), 0.05, { ...BLACK, ...on });
  b.box(centre, [1.36, 0.62, 1.7], { ...HULL, ...on, up, face: ahead });
  for (const f of [-0.6, 0.6])
    b.box(inBox(0, 0, f), [1.42, 0.68, 0.1], { ...LIVERY, ...on, up, face: ahead });
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 6; i++) {
      const x = -0.55 + i * 0.22,
        h = row ? 0.14 : -0.14;
      if (b.lod === 2 && (i + row) % 2) continue;
      b.rod(inBox(x, h, 0.8), inBox(x, h, 0.9), 0.095, { ...BLACK, colour: '#22211f', seg: 8, ...on });
      b.rod(inBox(x, h, 0.86), inBox(x, h, 1.04), 0.06, {
        kind: KIND.paint,
        colour: '#d8d2c2',
        r2: 0.006,
        seg: 7,
        ...on,
        upTo: 1,
      });
    }
  pennant(b, [0.7, 1.9, 0.8], 1.0, 0.6, { part: P.flag });
}

// ---- Drones ----

function rotors(b: ShapeBuilder, r: number): void {
  ROTORS.forEach((at, i) => {
    const bone = MACHINE.rotor + i;
    // Een beschermring, een motor en twee snel draaiende bladen
    b.tube(
      [
        { at: [at[0], at[1] - 0.05, at[2]], w: r, f: r, crease: true },
        { at: [at[0], at[1] + 0.05, at[2]], w: r, f: r, crease: true },
        { at: [at[0], at[1] + 0.05, at[2]], w: r * 0.9, f: r * 0.9, crease: true },
        { at: [at[0], at[1] - 0.05, at[2]], w: r * 0.9, f: r * 0.9 },
      ],
      { seg: 16, along: UP, ...HULL },
    );
    b.rod([at[0], at[1] - 0.1, at[2]], [at[0], at[1] + 0.03, at[2]], 0.055, { ...BLACK, seg: 8, upTo: 1 });
    for (const s of SIDES)
      b.box([at[0] + s * r * 0.45, at[1], at[2]], [r * 0.82, 0.012, 0.07], {
        kind: KIND.rubber,
        colour: '#4a4d50',
        bone,
        bevel: 0,
        up: [s * 0.0, 1, 0.22],
      });
    b.rod([at[0] * 0.3, at[1] - 0.04, at[2] * 0.3], [at[0], at[1] - 0.06, at[2]], 0.035, {
      ...BLACK,
      seg: 5,
    });
  });
}

/** Een gevechtsdrone; het nulpunt is het midden van zijn lijf. `boss` = Argus: veel ogen en een ring. */
function drone(b: ShapeBuilder, boss: boolean): void {
  rotors(b, boss ? 0.42 : 0.38);
  b.tube(
    [
      { at: [0, 0, -0.62], w: 0.07, f: 0.05 },
      { at: [0, 0.03, -0.42], w: 0.19, f: 0.13 },
      { at: [0, 0.03, 0.05], w: 0.25, f: 0.17 },
      { at: [0, 0.01, 0.38], w: 0.19, f: 0.13 },
      { at: [0, -0.02, 0.56], w: 0.09, f: 0.07 },
    ],
    { seg: 12, front: UP, along: AHEAD, square: 2.8, ...HULL, capStart: 'soft', capEnd: 'soft' },
  );
  // Rug in teamkleur
  slab(
    b,
    [
      [0.3, 0.14],
      [0.2, 0.2],
      [-0.36, 0.2],
      [-0.5, 0.12],
    ],
    0.15,
    LIVERY,
    { lean: 0.6 },
  );
  // Oog, camerabol en kanon onder de neus
  b.ball([0, -0.03, 0.55], [0.075, 0.075, 0.05], { kind: KIND.glow, tint: TINT.clothB, seg: 8, rows: 4 });
  b.ball([0, -0.17, 0.26], [0.1, 0.1, 0.1], {
    kind: KIND.glass,
    colour: '#20262b',
    seg: 9,
    rows: 4,
    upTo: 1,
  });
  for (const s of SIDES) {
    b.rod([s * 0.17, -0.15, -0.1], [s * 0.17, -0.15, 0.62], 0.032, { ...BLACK, seg: 7 });
    b.box([s * 0.17, -0.14, 0.02], [0.09, 0.12, 0.34], { ...BLACK, upTo: 1 });
    // Landingsgestel
    b.rod([s * 0.14, -0.1, -0.3], [s * 0.34, -0.36, -0.36], 0.018, { ...BLACK, seg: 4, upTo: 1 });
    b.rod([s * 0.34, -0.36, -0.5], [s * 0.34, -0.36, 0.1], 0.018, { ...BLACK, seg: 4, upTo: 1 });
  }
  // Staartvin
  slab(
    b,
    [
      [-0.4, 0.1],
      [-0.64, 0.38],
      [-0.74, 0.38],
      [-0.62, 0.04],
    ],
    0.014,
    LIVERY,
  );
  if (!boss) return;
  // Argus: een ring met ogen, en raketten onder de buik
  b.tube(
    [
      { at: [0, -0.06, 0], w: 0.98, f: 0.9, crease: true },
      { at: [0, 0.08, 0], w: 0.98, f: 0.9, crease: true },
      { at: [0, 0.08, 0], w: 0.9, f: 0.82, crease: true },
      { at: [0, -0.06, 0], w: 0.9, f: 0.82 },
    ],
    { seg: 24, along: UP, ...IRON, colour: '#4a4550' },
  );
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b.ball([Math.cos(a) * 0.98, 0.01, Math.sin(a) * 0.9], [0.055, 0.055, 0.055], {
      kind: KIND.glow,
      tint: TINT.clothB,
      seg: 6,
      rows: 3,
      upTo: 1,
    });
  }
  b.ball([0, 0.16, 0.1], [0.2, 0.16, 0.2], { kind: KIND.glow, tint: TINT.clothB, seg: 12, rows: 5, from: 0 });
  for (const s of SIDES)
    for (const x of [0.38, 0.5])
      b.rod([s * x, -0.2, -0.2], [s * x, -0.2, 0.42], 0.05, {
        kind: KIND.paint,
        colour: '#c8c2b4',
        r2: 0.01,
        seg: 7,
        upTo: 1,
      });
}

/** De naam van een voertuig of machine als figuur. */
export const machineKind = (key: string): string => 'machine-' + key;
defineFigure(machineKind('chariot'), chariotCar, false);
defineFigure(machineKind('ram'), ram, false);
defineFigure(machineKind('trebuchet'), trebuchet, false);
defineFigure(machineKind('bombard'), bombard, false);
defineFigure(machineKind('fieldgun'), fieldgun, false);
defineFigure(machineKind('tank'), b => tank(b, false), false);
defineFigure(machineKind('baas6'), b => tank(b, true), false);
defineFigure(machineKind('armored'), armoured, false);
defineFigure(machineKind('rocket'), rocketTruck, false);
defineFigure(machineKind('drone'), b => drone(b, false), false);
defineFigure(machineKind('baas7'), b => drone(b, true), false);
