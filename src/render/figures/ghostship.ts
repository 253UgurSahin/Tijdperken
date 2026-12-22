// De Vliegende Hollander: een oud zeilschip met een bolle romp van planken, gescheurde zeilen en touwen, dat zweeft.
import { skinAlong, sliceAt, type Station } from './curve';
import { defineFigure } from './draw';
import { KIND, type ShapeBuilder, type TubeLook, type Weights } from './shape';
import { FLAG_TOPS, LAMP, SAIL_ACROSS, SAIL_AHEAD, SHIP, YARDS } from './shiprig';
import { add, lerp, mix, scale, smooth, sub, type V3 } from './vec';

const HULL = '#4a5a55',
  DECK = '#6d7c70',
  SPAR = '#38423f',
  ROPE = '#5d6a62',
  SAIL = '#b4cdc2',
  LIGHT = '#7dffe6';
const { hull: BODY } = SHIP;
/** Zo hoog hangt de kiel boven de poel (meters). */
const KEEL = 1.45;

/** De romp van achter naar voren: de reling (hoogte en plek), hoe breed hij daar is, en hoe diep tot de kiel. */
const rib = (z: number, rail: number, wide: number, deep: number): Station => ({
  at: [0, KEEL + rail, z],
  up: [0, 1, 0],
  w: wide,
  top: 0.01,
  low: deep,
});
const RIBS = [
  rib(-3.3, 2.75, 0.66, 1.65),
  rib(-2.75, 2.42, 0.82, 1.95),
  rib(-1.75, 1.98, 0.98, 1.88),
  rib(-0.6, 1.66, 1.05, 1.64),
  rib(0.7, 1.58, 1.03, 1.58),
  rib(1.8, 1.7, 0.86, 1.62),
  rib(2.6, 1.93, 0.52, 1.6),
  rib(3.15, 2.18, 0.12, 1.1),
];
const LAST = RIBS.length - 1;
/** Een punt op de romp: t = de spant, `down` = 0 (reling bakboord) via 90 (kiel) naar 180 (reling stuurboord). */
function onHull(t: number, down: number, out = 0): V3 {
  const s = sliceAt(RIBS, t),
    a = (down * Math.PI) / 180,
    side = Math.cos(a),
    depth = Math.sin(a),
    // De romp is op de waterlijn het breedst; naar de reling toe wordt hij weer smaller
    belly = 0.86 + 0.14 * smooth(0, 0.55, depth);
  return [
    Math.sign(side) * Math.pow(Math.abs(side), 0.62) * (s.w * belly + out),
    s.at[1] - Math.pow(depth, 0.9) * s.low,
    s.at[2],
  ];
}
/** De spant die op plek z ligt. */
function ribAt(z: number): number {
  let [low, high] = [0, LAST];
  for (let k = 0; k < 18; k++) {
    const half = (low + high) / 2;
    if (sliceAt(RIBS, half).at[2] < z) low = half;
    else high = half;
  }
  return low;
}

function hull(b: ShapeBuilder): void {
  const long = [22, 11, 7][b.lod],
    round = [18, 10, 6][b.lod],
    wood = { kind: KIND.spook, bone: BODY } as const;
  const rows = Array.from({ length: long + 1 }, (_, i) =>
    Array.from({ length: round + 1 }, (_, k) => onHull((i / long) * LAST, (k / round) * 180)),
  );
  b.grid(rows, { ...wood, colour: HULL, closed: false, angles: rows[0].map((_, k) => k) });
  // De achterkant (de spiegel) en de binnenkant van de reling
  const back = rows[0],
    centre: V3 = [0, KEEL + 1.9, back[0][2]];
  b.grid(
    [back.map(() => centre), back].map(row => [...row]),
    {
      ...wood,
      colour: '#42524e',
      closed: false,
      angles: back.map((_, k) => k),
    },
  );
  const inner = (t: number, side: 1 | -1, down: number): V3 => {
    const edge = onHull(t, side > 0 ? 0 : 180);
    return [edge[0] * 0.93, edge[1] - down, edge[2]];
  };
  const steps = [14, 7, 4][b.lod];
  const at = (i: number) => lerp(0, 6.6, i / steps);
  for (const side of [1, -1] as const)
    b.grid(
      Array.from({ length: steps + 1 }, (_, i) => {
        const strip = [inner(at(i), side, 0.3), inner(at(i), side, 0)];
        return side > 0 ? strip : strip.reverse();
      }),
      { ...wood, colour: SPAR, closed: false, angles: [0, 1] },
    );
  // Het dek, met een hoger achterdek
  b.grid(
    Array.from({ length: steps + 1 }, (_, i) => [inner(at(i), -1, 0.24), inner(at(i), 1, 0.24)]),
    { ...wood, colour: DECK, closed: false, angles: [0, 1] },
  );
  if (b.lod === 2) return;
  // De reling zelf, en twee dikke gordingen langs de romp
  for (const [down, thick] of [
    [0, 0.06],
    [26, 0.05],
    [44, 0.05],
  ])
    for (const side of [down, 180 - down])
      skinAlong(
        b,
        Array.from({ length: 9 }, (_, i) => {
          const spot = onHull(lerp(0.04, 6.9, i / 8), side, 0.012);
          return { at: spot, up: [0, 1, 0], w: thick * 0.8, top: thick, low: thick } as Station;
        }),
        { ...wood, rings: [18, 8, 4], seg: 5, colour: SPAR, upTo: down ? 0 : 1 },
      );
}

/** Een lichtend raampje of een geschutspoort in de romp, met een lijst eromheen. */
function port(b: ShapeBuilder, z: number, down: number, size: [number, number]): void {
  const t = ribAt(z),
    spot = onHull(t, down, 0.01),
    out = sub(onHull(t, down, 0.5), onHull(t, down));
  const face: V3 = [Math.sign(out[0]), 0.06, 0];
  b.box(spot, [size[0] + 0.07, size[1] + 0.07, 0.05], {
    bone: BODY,
    kind: KIND.spook,
    colour: SPAR,
    face,
    upTo: 0,
  });
  b.box(add(spot, scale(face, 0.02)), [size[0], size[1], 0.05], {
    bone: BODY,
    kind: KIND.glow,
    colour: LIGHT,
    face,
    upTo: 1,
  });
}

function stern(b: ShapeBuilder): void {
  // Twee rijen ramen in de spiegel, met een richel ertussen
  const z = RIBS[0].at[2] - 0.02;
  for (const [y, wide, n] of [
    [KEEL + 2.32, 0.92, 4],
    [KEEL + 1.86, 0.96, 4],
  ])
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.5) / n - 0.5) * wide;
      b.box([x, y, z], [0.15, 0.26, 0.05], { bone: BODY, kind: KIND.glow, colour: LIGHT, upTo: 1 });
    }
  for (const y of [2.62, 2.1, 1.62])
    b.box([0, KEEL + y, z - 0.02], [1.24 - (y > 2.5 ? 0.02 : 0.06), 0.07, 0.12], {
      bone: BODY,
      kind: KIND.spook,
      colour: SPAR,
      upTo: 1,
    });
  // Het hogere achterdek met een wand, een deur en twee ramen
  const wall = sliceAt(RIBS, ribAt(-1.7)),
    floor = wall.at[1] - 0.24;
  b.box([0, KEEL + 2.05, -2.45], [1.36, 0.08, 1.5], { bone: BODY, kind: KIND.spook, colour: DECK, upTo: 1 });
  b.box([0, (floor + KEEL + 2.05) / 2, -1.74], [1.5, KEEL + 2.05 - floor, 0.06], {
    bone: BODY,
    kind: KIND.spook,
    colour: HULL,
    upTo: 1,
  });
  // Het roer, en de grote lantaarn achterop
  spar(b, [0, KEEL + 0.22, -2.7], [0, KEEL + 1.75, -3.34], 0.09, 0.07, 1);
  b.box([0, KEEL + 0.98, -3.28], [0.07, 1.25, 0.46], {
    bone: BODY,
    kind: KIND.spook,
    colour: SPAR,
    up: [0, 1.53, -0.62],
    upTo: 1,
  });
  b.rod([0, KEEL + 2.7, -3.3], [0, LAMP[1] + 0.02, LAMP[2] - 0.1], 0.03, {
    bone: BODY,
    kind: KIND.spook,
    colour: SPAR,
  });
  lantern(b, LAMP, 0.15, SHIP.lamp);
}
/** Een lantaarn: een lichtende bol in een ijzeren kooitje. */
function lantern(b: ShapeBuilder, at: V3, r: number, bone: number): void {
  const spot = add(at, [0, -r * 1.3, 0]);
  b.ball(spot, [r * 0.72, r, r * 0.72], { bone, kind: KIND.glow, colour: LIGHT, seg: 8, rows: 4 });
  b.box(add(spot, [0, r * 1.05, 0]), [r * 1.4, r * 0.3, r * 1.4], {
    bone,
    kind: KIND.metal,
    colour: '#2c3432',
    upTo: 1,
  });
  b.box(add(spot, [0, -r * 1.05, 0]), [r * 1.2, r * 0.22, r * 1.2], {
    bone,
    kind: KIND.metal,
    colour: '#2c3432',
    upTo: 1,
  });
}

const spar = (b: ShapeBuilder, from: V3, to: V3, r: number, r2: number, upTo: 0 | 1 | 2 = 2) =>
  b.rod(from, to, r, { r2, seg: 7, bone: BODY, kind: KIND.spook, colour: SPAR, upTo });
const rope = (b: ShapeBuilder, from: V3, to: V3, r = 0.014, upTo: 0 | 1 = 0) =>
  b.rod(from, to, r, { seg: 3, bone: BODY, kind: KIND.leather, colour: ROPE, upTo });

/**
 * Een gescheurd zeil tussen vier hoeken (linksboven, rechtsboven, linksonder, rechtsonder). Het bolt naar voren en
 * klappert om zijn ra: bovenaan zit het vast, onderaan beweegt het mee met zijn eigen bot.
 */
function sail(b: ShapeBuilder, bone: number, [a, c, d, e]: [V3, V3, V3, V3], belly: V3): void {
  const n = [10, 5, 2][b.lod],
    m = [8, 4, 2][b.lod];
  const rows = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, k): V3 => {
      const [u, v] = [k / n, i / m],
        flat = mix(mix(a, c, u), mix(d, e, u), v),
        round = Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.12 + 0.78 * v));
      // (de onderrand hangt in een boog)
      return add(add(flat, scale(belly, round)), [0, v * 0.16 * Math.sin(Math.PI * u), 0]);
    }),
  );
  const row = (i: number) => i / m;
  b.grid(rows, {
    kind: KIND.shroud,
    twoSided: true,
    closed: false,
    angles: rows[0].map((_, k) => k / n),
    colour: SAIL,
    weights: (_, i): Weights => [bone, BODY, smooth(0, 1, row(i))],
    dye: (u, i) => 0.78 + 0.26 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.2 + 0.6 * row(i))),
    worn: (u, i) => Math.max(smooth(0.35, 1.05, row(i)), 0.75 * smooth(0.7, 1, Math.abs(2 * u - 1))),
  });
}
/** Een vierkant zeil aan een ra: `yard` = welke, met de halve breedte boven en onder en hoe diep het hangt. */
function squareSail(b: ShapeBuilder, k: number, top: number, low: number, deep: number): void {
  // (de ra hangt voor de mast langs)
  const spot = (side: number, down: number, ahead: number): V3 =>
    add(YARDS[k], add([0, -down, 0], add(scale(SAIL_ACROSS, side), scale(SAIL_AHEAD, 0.1 + ahead))));
  spar(b, spot(-top - 0.16, 0, 0), spot(top + 0.16, 0, 0), 0.045, 0.035);
  sail(
    b,
    SHIP.sails + k,
    [spot(top, 0.03, 0.03), spot(-top, 0.03, 0.03), spot(low, deep, 0.12), spot(-low, deep, 0.12)],
    scale(SAIL_AHEAD, 0.42),
  );
}

/** Een mast met zijn wanten: touwen naar de reling aan beide kanten, met sporten om in te klimmen. */
function mast(b: ShapeBuilder, k: number, foot: number, catchAt: number): void {
  const top = FLAG_TOPS[k],
    z = top[2],
    t = ribAt(z);
  spar(b, [0, foot, z], [0, top[1], z], 0.1, 0.035);
  // De wimpel bovenin, met een gerafeld eind
  const flag = SHIP.flags + k,
    n = [6, 3, 1][b.lod];
  b.grid(
    Array.from({ length: n + 1 }, (_, i) => {
      const far = (i / n) * 1.15,
        high = 0.13 * (1 - 0.7 * (i / n));
      return [
        [0.05 * Math.sin(far * 6), top[1] - 0.05 + high, z - far] as V3,
        [0.05 * Math.sin(far * 6), top[1] - 0.05 - high, z - far] as V3,
      ];
    }),
    {
      kind: KIND.shroud,
      twoSided: true,
      closed: false,
      angles: [0, 1],
      colour: '#4fae9e',
      weights: (_, i): Weights => [flag, BODY, smooth(0, 0.4, i / n)],
      worn: (_, i) => 0.7 * smooth(0.5, 1, i / n),
    },
  );
  if (b.lod) return;
  const high: V3 = [0, catchAt, z - 0.05];
  for (const side of [0, 180]) {
    const feet = [-0.5, -0.16, 0.18].map(dz => onHull(ribAt(sliceAt(RIBS, t).at[2] + dz - 0.1), side, 0.05));
    for (const f of feet) rope(b, f, high);
    for (let r = 1; r <= 6; r++) rope(b, mix(feet[0], high, r / 8), mix(feet[2], high, r / 8), 0.009);
  }
}

/** De ankerketting: schakels om en om gedraaid, tot in de mist. */
function chain(b: ShapeBuilder): void {
  const from = onHull(ribAt(2.35), 168, 0.04);
  for (let i = 0; i < 11; i++)
    b.box(add(from, [-0.03, -0.09 - i * 0.17, 0.02]), i % 2 ? [0.08, 0.2, 0.025] : [0.025, 0.2, 0.08], {
      bone: BODY,
      kind: KIND.metal,
      colour: '#3b4644',
      upTo: 0,
    });
}

function ship(b: ShapeBuilder): void {
  hull(b);
  stern(b);
  for (const side of [22, 158])
    for (const z of [-1.95, -1.15, -0.35, 0.45, 1.25]) port(b, z, side, [0.24, 0.2]);
  for (const side of [12, 168]) for (const z of [-2.85, -2.4]) port(b, z, side, [0.16, 0.22]);
  // Boegspriet met een krul eronder
  const bow: V3 = [0, KEEL + 2.02, 2.95],
    tip: V3 = [0, KEEL + 3.2, 5.05];
  spar(b, bow, tip, 0.075, 0.03);
  skinAlong(
    b,
    [
      { at: [0, KEEL + 1.35, 2.95], up: [0, 1, 0], w: 0.07, top: 0.16, low: 0.16 },
      { at: [0, KEEL + 1.78, 3.4], up: [0, 1, -0.6], w: 0.07, top: 0.13, low: 0.13 },
      { at: [0, KEEL + 2.2, 3.62], up: [0, 0.6, -1], w: 0.06, top: 0.09, low: 0.09 },
      { at: [0, KEEL + 2.42, 3.5], up: [0, -0.4, -1], w: 0.05, top: 0.06, low: 0.06 },
    ],
    { rings: [10, 5, 3], seg: 7, bone: BODY, kind: KIND.spook, colour: SPAR },
  );
  const deck = KEEL + 1.35;
  mast(b, 0, deck + 0.1, 6.35);
  mast(b, 1, deck, 7.2);
  mast(b, 2, deck + 0.4, 5.9);
  squareSail(b, 0, 1.12, 1.3, 1.5);
  squareSail(b, 1, 0.72, 0.98, 1.15);
  squareSail(b, 2, 1.32, 1.5, 1.85);
  squareSail(b, 3, 0.85, 1.18, 1.45);
  // De bezaan: een schuine ra met een driehoekig zeil
  const peak: V3 = [0, 6.75, -2.85],
    low: V3 = [0, 4.55, -0.75];
  spar(b, low, peak, 0.03, 0.03);
  sail(
    b,
    SHIP.sails + 4,
    [mix(low, peak, 0.98), mix(low, peak, 0.03), [0, 4.35, -3.1], [0, 4.32, -0.95]],
    [0.34, 0, 0],
  );
  // De kluiver, tussen boegspriet en fokkenmast
  sail(
    b,
    SHIP.sails + 5,
    [[0, 6.3, 2.15], mix(bow, tip, 0.96), [0, 4.35, 2.45], mix(bow, tip, 0.55)],
    [0.3, 0, 0],
  );
  // Touwen die alles overeind houden
  rope(b, [0, 7.4, 1.95], tip, 0.014, 1);
  rope(b, [0, 8.4, 0.05], [0, 6.6, 1.95], 0.014, 1);
  rope(b, [0, 6.8, -1.95], [0, 5.9, 0.05], 0.014, 1);
  rope(b, peak, [0, KEEL + 2.75, -3.3]);
  for (const k of [0, 1, 2, 3])
    for (const side of [1, -1])
      rope(
        b,
        add(YARDS[k], add(scale(SAIL_ACROSS, side * [1.2, 0.8, 1.4, 0.95][k]), scale(SAIL_AHEAD, 0.1))),
        add(YARDS[k], [0, 0.55, 0]),
      );
  // Het kraaiennest
  b.tube(
    [
      { at: [0, 7.62, 0.05], w: 0.16, f: 0.16 },
      { at: [0, 7.68, 0.05], w: 0.24, f: 0.24 },
      { at: [0, 7.92, 0.05], w: 0.26, f: 0.26 },
      { at: [0, 7.92, 0.05], w: 0.22, f: 0.22 },
      { at: [0, 7.72, 0.05], w: 0.2, f: 0.2 },
    ],
    { seg: 9, bone: BODY, kind: KIND.spook, colour: SPAR, capStart: 'hard', upTo: 1 } as TubeLook,
  );
  lantern(b, [0, KEEL + 3.05, 4.6], 0.1, BODY);
  lantern(b, [0.62, KEEL + 2.75, -1.7], 0.09, BODY);
  lantern(b, [-0.62, KEEL + 2.75, -1.7], 0.09, BODY);
  chain(b);
}

/** De naam van dit figuur (zie legends.ts en statue.ts). */
export const SHIP_KIND = 'legende-schip';
defineFigure(SHIP_KIND, ship, false);
