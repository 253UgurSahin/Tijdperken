// Gereedschap en vracht van dorpelingen. Alles staat rechtop: de steel langs y, het blad kijkt naar voren (z).
import { defineFigure } from './draw';
import { HUMAN } from './rig';
import { KIND, TINT, type Ring, type ShapeBuilder, type TubeLook } from './shape';
import type { V3 } from './vec';

/** De losse dingen: een figuur toont er één of twee (zie parts in draw.ts). */
export const GEAR = {
  axe: 1,
  pick: 2,
  hoe: 3,
  sickle: 4,
  hammer: 5,
  shovel: 6,
  seedBag: 7,
  basket: 8,
  logs: 9,
  sack: 10,
  stone: 11,
  ore: 12,
  can: 13,
  lantern: 14,
  rod: 15,
  bucket: 16,
} as const;
export type Gear = keyof typeof GEAR;

const UP: V3 = [0, 1, 0];
const IN_HAND = HUMAN.toolR,
  ON_BACK = HUMAN.load;

/** Een plat blad: omtrek in het vlak van de steel (y omhoog, z naar voren), `thick` dik en naar buiten dunner. */
export function blade(
  b: ShapeBuilder,
  outline: [number, number][],
  thick: number,
  look: TubeLook & { x?: number },
): void {
  const { x = 0, ...paint } = look;
  const middle: [number, number] = [0, 0];
  for (const [y, z] of outline) {
    middle[0] += y / outline.length;
    middle[1] += z / outline.length;
  }
  // Twee kanten die in het midden dik zijn en aan de rand scherp
  for (const side of [1, -1]) {
    const pts: V3[] = [
      [x + (side * thick) / 2, middle[0], middle[1]],
      ...outline.map(([y, z]): V3 => [x, y, z]),
    ];
    const index: number[] = [];
    for (let k = 1; k <= outline.length; k++) {
      const next = (k % outline.length) + 1;
      index.push(0, side > 0 ? k : next, side > 0 ? next : k);
    }
    b.triangles(pts, index, paint);
  }
}

/** Een steel met een heel lichte kromming, zoals van een echte bijl of schop. */
const shaft = (b: ShapeBuilder, from: number, to: number, r: number, look: TubeLook, bend = 0): void => {
  const rings: Ring[] = [];
  for (const [t, upTo] of [
    [0, 2],
    [0.5, 0],
    [1, 2],
  ] as [number, 0 | 1 | 2][])
    rings.push({
      at: [0, from + (to - from) * t, Math.sin(t * Math.PI) * bend],
      w: r * (t === 0 ? 1.12 : 1),
      f: r * 1.25,
      upTo,
    });
  b.tube(rings, {
    seg: 6,
    kind: KIND.wood,
    along: UP,
    capStart: 'hard',
    capEnd: 'hard',
    bone: IN_HAND,
    ...look,
  });
};

/** Alle dingen in één vorm; `level` 0 = steen en hout, 1 = ijzer, 2 = staal en motoren, 3 = toekomst. */
function gear(b: ShapeBuilder, level: 0 | 1 | 2 | 3): void {
  const wood = level === 0 ? '#7d5c38' : '#8f6a40',
    iron: TubeLook = {
      kind: level === 0 ? KIND.stone : KIND.metal,
      colour: level === 0 ? '#8d8a84' : level === 1 ? '#a3a6aa' : '#c3c8cc',
      bone: IN_HAND,
    },
    strap: TubeLook = { colour: '#a58a5c', kind: KIND.leather, bone: IN_HAND };
  /** Een touw waarmee een stenen kop aan de steel vastzit. */
  const lashing = (y: number, part: number) =>
    b.tube(
      [
        { at: [0, y - 0.035, 0], w: 0.022, f: 0.028 },
        { at: [0, y + 0.035, 0], w: 0.022, f: 0.028 },
      ],
      { ...strap, part, seg: 6, along: UP, upTo: 0 },
    );

  // Bijl, motorzaag of snijstraal
  if (level < 2) {
    const part = GEAR.axe;
    shaft(b, 0, 0.76, 0.014, { part, colour: wood }, 0.012);
    if (level === 0) {
      blade(
        b,
        [
          [0.7, -0.07],
          [0.735, 0.02],
          [0.75, 0.13],
          [0.69, 0.155],
          [0.635, 0.13],
          [0.655, 0.02],
        ],
        0.055,
        { ...iron, part },
      );
      lashing(0.69, part);
    } else {
      b.box([0, 0.71, -0.005], [0.032, 0.062, 0.075], { ...iron, part, upTo: 1 });
      blade(
        b,
        [
          [0.74, 0.01],
          [0.752, 0.09],
          [0.782, 0.15],
          [0.7, 0.172],
          [0.628, 0.15],
          [0.67, 0.08],
          [0.68, 0.01],
        ],
        0.028,
        { ...iron, part },
      );
    }
  } else {
    const part = GEAR.axe,
      body = level === 2 ? '#d8632a' : '#e6ebee';
    b.box([0, 0.06, 0.0], [0.12, 0.26, 0.14], { part, colour: body, kind: KIND.paint, bone: IN_HAND });
    b.box([0, -0.02, 0.09], [0.05, 0.12, 0.05], {
      part,
      colour: '#2b2b2b',
      kind: KIND.rubber,
      bone: IN_HAND,
      upTo: 1,
    });
    b.box([0, 0.43, 0.0], [0.014, 0.5, 0.085], {
      part,
      colour: level === 2 ? '#aeb4b8' : '#8ff3ff',
      kind: level === 2 ? KIND.metal : KIND.glow,
      bone: IN_HAND,
    });
  }

  // Houweel of drilboor
  if (level < 2) {
    const part = GEAR.pick;
    shaft(b, 0, 0.86, 0.015, { part, colour: wood });
    if (level === 0)
      // (een gewei: gebogen en met een punt)
      b.tube(
        [
          { at: [0, 0.88, -0.06], w: 0.018, f: 0.018 },
          { at: [0, 0.86, 0.04], w: 0.02, f: 0.02 },
          { at: [0, 0.83, 0.18], w: 0.016, f: 0.016, upTo: 1 },
          { at: [0, 0.76, 0.3], w: 0.005, f: 0.005 },
        ],
        {
          seg: 5,
          part,
          colour: '#cdbb98',
          kind: KIND.wood,
          bone: IN_HAND,
          front: [1, 0, 0],
          capStart: 'soft',
        },
      );
    else
      b.tube(
        [
          { at: [0, 0.76, -0.27], w: 0.004, f: 0.004 },
          { at: [0, 0.825, -0.14], w: 0.015, f: 0.017, upTo: 1 },
          { at: [0, 0.845, 0], w: 0.022, f: 0.03 },
          { at: [0, 0.825, 0.14], w: 0.015, f: 0.017, upTo: 1 },
          { at: [0, 0.76, 0.29], w: 0.004, f: 0.004 },
        ],
        { ...iron, seg: 5, part, front: [0, 1, 0] },
      );
    if (level === 0) lashing(0.83, part);
  } else {
    // (de boor staat met zijn punt langs de steel-as omhoog: in de beweging wijst die naar de grond)
    const part = GEAR.pick,
      body = level === 2 ? '#e0a52e' : '#dfe5ea';
    b.tube(
      [
        { at: [0, -0.1, 0], w: 0.05, f: 0.05 },
        { at: [0, 0.05, 0], w: 0.065, f: 0.065 },
        { at: [0, 0.4, 0], w: 0.055, f: 0.055 },
        { at: [0, 0.48, 0], w: 0.028, f: 0.028 },
      ],
      { seg: 8, part, colour: body, kind: KIND.paint, bone: IN_HAND, along: UP, capStart: 'hard' },
    );
    b.rod([0, 0.46, 0], [0, 0.9, 0], 0.016, {
      part,
      colour: level === 2 ? '#8e9498' : '#8ff3ff',
      kind: level === 2 ? KIND.metal : KIND.glow,
      bone: IN_HAND,
      r2: 0.01,
    });
    b.rod([-0.2, -0.04, 0], [0.2, -0.04, 0], 0.016, {
      part,
      colour: '#2b2b2b',
      kind: KIND.rubber,
      bone: IN_HAND,
    });
  }

  // Schoffel
  {
    const part = GEAR.hoe;
    shaft(b, 0, 1.32, 0.0135, { part, colour: wood });
    if (level === 0) {
      blade(
        b,
        [
          [1.34, -0.01],
          [1.33, 0.1],
          [1.27, 0.2],
          [1.25, 0.08],
          [1.27, -0.01],
        ],
        0.08,
        { ...iron, part, colour: '#7a7872' },
      );
      lashing(1.28, part);
    } else
      b.box([0, 1.3, 0.09], [0.16, 0.012, 0.17], {
        ...iron,
        part,
        up: [0, 0.96, 0.25],
        face: [0, -0.25, 0.96],
      });
  }

  // Sikkel
  {
    const part = GEAR.sickle;
    b.rod([0, -0.04, 0], [0, 0.12, 0], 0.014, { part, colour: wood, bone: IN_HAND });
    b.tube(
      [
        { at: [0, 0.11, 0], w: 0.004, f: 0.014 },
        { at: [0, 0.24, -0.05], w: 0.003, f: 0.02, upTo: 0 },
        { at: [0, 0.37, 0.02], w: 0.003, f: 0.022 },
        { at: [0, 0.42, 0.13], w: 0.003, f: 0.018, upTo: 1 },
        { at: [0, 0.38, 0.24], w: 0.002, f: 0.004 },
      ],
      { ...iron, seg: 4, part, front: [0, -0.4, 1] },
    );
  }

  // Hamer
  {
    const part = GEAR.hammer;
    b.rod([0, -0.02, 0], [0, 0.32, 0], 0.0125, { part, colour: wood, bone: IN_HAND });
    if (level === 0)
      b.ball([0, 0.31, 0.01], [0.032, 0.036, 0.055], { ...iron, part, seg: 6, rows: 4, square: 2.4 });
    else b.box([0, 0.31, 0.01], [0.038, 0.04, 0.13], { ...iron, part, bevel: 0.2 });
  }

  // Schop
  {
    const part = GEAR.shovel;
    shaft(b, 0, 1.02, 0.0145, { part, colour: wood });
    if (level > 0)
      b.rod([-0.05, 0.0, 0], [0.05, 0.0, 0], 0.012, { part, colour: wood, bone: IN_HAND, upTo: 0 });
    const flat = level === 0 ? { colour: '#8f6f48', kind: KIND.wood } : iron;
    b.tube(
      [
        { at: [0, 1.0, 0], w: 0.03, f: 0.012 },
        { at: [0, 1.03, 0.004], w: 0.095, f: 0.012 },
        { at: [0, 1.17, 0.014], w: 0.092, f: 0.01, upTo: 1 },
        { at: [0, 1.27, 0.0], w: 0.03, f: 0.004 },
      ],
      { seg: 6, along: UP, part, bone: IN_HAND, capEnd: 'soft', ...flat },
    );
  }

  // Zaaizak voor de buik
  b.ball([0, -0.06, 0], [0.15, 0.13, 0.09], {
    part: GEAR.seedBag,
    colour: '#c7b48c',
    kind: KIND.cloth,
    bone: ON_BACK,
    seg: 8,
    rows: 5,
    to: 40,
  });

  goods(b, level);
  bucket(b, level);

  // Lantaarn aan de riem (voor 's nachts)
  {
    const part = GEAR.lantern,
      bone = HUMAN.hips,
      at: V3 = [0.235, 0.9, 0.05];
    b.box(at, [0.055, 0.075, 0.055], {
      part,
      bone,
      colour: level > 1 ? '#fff3cf' : '#ffc86a',
      kind: KIND.glow,
      bevel: 0.2,
    });
    for (const y of [-0.045, 0.045])
      b.box([at[0], at[1] + y, at[2]], [0.068, 0.014, 0.068], {
        part,
        bone,
        colour: '#3a3128',
        kind: KIND.metal,
        upTo: 1,
      });
  }

  // Hengel
  {
    const part = GEAR.rod;
    b.rod([0, -0.1, 0], [0, 1.9, 0], 0.012, { part, colour: '#a5844f', bone: IN_HAND, r2: 0.003, seg: 5 });
    b.rod([0, 1.89, 0], [0, 1.3, 2.0], 0.002, {
      part,
      colour: '#e8e4d8',
      kind: KIND.cloth,
      bone: IN_HAND,
      seg: 3,
      upTo: 0,
    });
  }
}

/** Een emmer aan zijn hengsel: hij hangt onder de hand. */
function bucket(b: ShapeBuilder, level: number): void {
  const part = GEAR.bucket,
    wooden = level < 2,
    body: TubeLook = {
      part,
      bone: IN_HAND,
      colour: wooden ? '#8a6540' : '#9aa3a8',
      kind: wooden ? KIND.wood : KIND.metal,
    };
  b.tube(
    [
      { at: [0, -0.42, 0], w: 0.1, f: 0.1 },
      { at: [0, -0.16, 0], w: 0.135, f: 0.135 },
      { at: [0, -0.165, 0], w: 0.12, f: 0.12, shade: 0.6 },
      { at: [0, -0.4, 0], w: 0.09, f: 0.09, shade: 0.4, upTo: 0 },
    ],
    { ...body, seg: 9, along: UP, capStart: 'hard' },
  );
  for (const side of [1, -1])
    b.rod([side * 0.13, -0.17, 0], [side * 0.03, 0, 0], 0.007, {
      ...body,
      colour: '#4a4640',
      kind: KIND.metal,
      seg: 4,
      upTo: 1,
    });
}

/** De vracht: op de schouder of voor de buik. De kleur van erts en eten komt van het figuur zelf (clothA). */
function goods(b: ShapeBuilder, level: number): void {
  // Boomstam met een dunnere erbij; in latere tijdperken gezaagde planken
  if (level < 2) {
    const log = (at: V3, r: number, long: number, shade: string) => {
      const paint: TubeLook = { part: GEAR.logs, bone: ON_BACK, seg: 7 };
      b.tube(
        [
          { at: [at[0], at[1], at[2] - long / 2], w: r * 1.06, f: r * 1.06 },
          { at: [at[0], at[1] + 0.008, at[2]], w: r, f: r, upTo: 0 },
          { at: [at[0], at[1], at[2] + long / 2], w: r * 0.92, f: r * 0.92 },
        ],
        { ...paint, colour: shade, kind: KIND.wood, front: [0, 1, 0] },
      );
      for (const end of [-1, 1])
        b.tube(
          [
            {
              at: [at[0], at[1], at[2] + (end * long) / 2 - 0.002 * end],
              w: r * (end < 0 ? 1.05 : 0.91),
              f: r * (end < 0 ? 1.05 : 0.91),
            },
            { at: [at[0], at[1], at[2] + (end * long) / 2 + 0.002 * end], w: 0.001, f: 0.001 },
          ],
          { ...paint, colour: '#d2ae78', kind: KIND.wood, front: [0, 1, 0], upTo: 1 },
        );
    };
    log([0, 0.02, 0.05], 0.078, 1.15, '#6e5236');
    log([-0.1, 0.07, 0.0], 0.05, 0.95, '#7a5d3e');
  } else
    for (let k = 0; k < 3; k++)
      b.box([-0.02 + 0.012 * k, -0.015 + 0.034 * k, 0.03 * k], [0.17, 0.03, 1.3], {
        part: GEAR.logs,
        bone: ON_BACK,
        colour: k % 2 ? '#c79f66' : '#b98f58',
        kind: KIND.wood,
        upTo: k === 1 ? 0 : undefined,
      });

  // Een zak over de schouder
  b.ball([-0.01, 0.06, -0.04], [0.15, 0.125, 0.25], {
    part: GEAR.sack,
    bone: ON_BACK,
    colour: '#c3b08a',
    kind: KIND.cloth,
    seg: 8,
    rows: 5,
    square: 2.4,
  });

  // Een mand of kist met iets erin (de inhoud krijgt de kleur van de grondstof)
  for (const part of [GEAR.basket, GEAR.ore]) {
    if (level < 2)
      b.tube(
        [
          { at: [0, -0.11, 0], w: 0.12, f: 0.11 },
          { at: [0, -0.02, 0], w: 0.155, f: 0.14, upTo: 1, shade: 0.92 },
          { at: [0, 0.07, 0], w: 0.172, f: 0.155, shade: 1.08 },
          { at: [0, 0.075, 0], w: 0.158, f: 0.142, shade: 0.7 },
        ],
        { seg: 10, along: UP, part, bone: ON_BACK, colour: '#b08a52', kind: KIND.straw, capStart: 'soft' },
      );
    else
      b.box([0, -0.02, 0], [0.38, 0.2, 0.28], {
        part,
        bone: ON_BACK,
        colour: level === 2 ? '#3f6f58' : '#cfd6db',
        kind: KIND.paint,
      });
    const top = level < 2 ? 0.05 : 0.08;
    if (part === GEAR.basket) {
      // Vruchten of graan: bolletjes
      const spots: V3[] = [
        [0, 0.035, 0],
        [0.075, 0.015, 0.04],
        [-0.07, 0.018, 0.045],
        [0.05, 0.016, -0.06],
        [-0.06, 0.014, -0.05],
      ];
      b.lod === 0
        ? spots.forEach((p, k) =>
            b.ball([p[0], top + p[1], p[2]], [0.055, 0.05, 0.055], {
              part,
              bone: ON_BACK,
              tint: TINT.clothA,
              colour: k % 2 ? '#ffffff' : '#dcd2c4',
              kind: KIND.leather,
              seg: 6,
              rows: 4,
            }),
          )
        : b.ball([0, top, 0], [0.13, 0.06, 0.12], {
            part,
            bone: ON_BACK,
            tint: TINT.clothA,
            kind: KIND.leather,
            seg: 7,
          });
    } else {
      // Brokken erts
      const lumps: [V3, number][] = [
        [[0, 0.05, 0.01], 0.13],
        [[0.08, 0.02, -0.04], 0.1],
        [[-0.08, 0.025, 0.03], 0.1],
      ];
      lumps.forEach(([p, size], k) =>
        b.box([p[0], top + p[1], p[2]], [size, size * 0.8, size], {
          part,
          bone: ON_BACK,
          tint: TINT.clothA,
          colour: k === 1 ? '#d8d8d8' : '#ffffff',
          kind: KIND.stone,
          up: [0.3 - 0.3 * k, 1, 0.25 * k],
          face: [0.6, 0.1 * k, 1],
          bevel: 0.25,
          upTo: k ? 1 : undefined,
        }),
      );
    }
  }

  // Een ruw blok steen
  b.box([0, 0.0, 0], [0.3, 0.2, 0.22], {
    part: GEAR.stone,
    bone: ON_BACK,
    colour: '#a7a296',
    kind: KIND.stone,
    up: [0.08, 1, 0.05],
    face: [0.12, 0, 1],
    bevel: 0.16,
  });

  // Jerrycan of kruik
  if (level < 2)
    b.tube(
      [
        { at: [0, -0.14, 0], w: 0.07, f: 0.07 },
        { at: [0, 0.0, 0], w: 0.12, f: 0.12 },
        { at: [0, 0.11, 0], w: 0.05, f: 0.05 },
        { at: [0, 0.15, 0], w: 0.06, f: 0.06 },
      ],
      {
        seg: 9,
        along: UP,
        part: GEAR.can,
        bone: ON_BACK,
        colour: '#a5613c',
        kind: KIND.leather,
        capStart: 'soft',
      },
    );
  else
    b.tube(
      [
        { at: [0, -0.15, 0], w: 0.13, f: 0.13, crease: true },
        { at: [0, 0.15, 0], w: 0.13, f: 0.13, crease: true },
      ],
      {
        seg: 10,
        along: UP,
        part: GEAR.can,
        bone: ON_BACK,
        colour: '#38465a',
        kind: KIND.paint,
        capStart: 'hard',
        capEnd: 'hard',
      },
    );
}

/** Het spul bij een tijdperk (0..8). */
export const gearKind = (age: number): string => 'spul' + (age === 0 ? 0 : age < 6 ? 1 : age < 7 ? 2 : 3);
for (const level of [0, 1, 2, 3] as const) defineFigure('spul' + level, b => gear(b, level), false);
