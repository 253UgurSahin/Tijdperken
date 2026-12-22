// De wereldboom: een reusachtige oude stam met wortels, takken, lantaarns en runenstenen. Het echte blad komt uit
// render/legends/treecrown.ts; op plaatjes en zolang hij verschijnt staat er een eenvoudige kruin (het losse deel CROWN).
import { TAU } from '../../config';
import { skinAlong, type Station } from './curve';
import { defineFigure } from './draw';
import { KIND, rgb, type ShapeBuilder } from './shape';
import { LAMPS, LEAF_BALLS, TREE, type LeafBall } from './treerig';
import { add, lerp, mix, pick01, scale, smooth, unit, type V3 } from './vec';

/** Het losse deel met de eenvoudige kruin. */
export const CROWN = 1;
const BARK = rgb('#5d4c3b'),
  BARK_DEEP = rgb('#3d3025'),
  MOSS = rgb('#5c7434'),
  LEAVES = ['#4f6f2b', '#5d7d31', '#476628'],
  STONE = '#8b877e',
  WARM = '#ffd98a',
  SPIRIT = '#a8ffc4';

const lot = (n: number, salt: number) => pick01(n * 5.17 + salt * 9.3);
/** De richting en lengte van elke grote wortel; de stam heeft op dezelfde plekken een dikke rug. */
const ROOTS = [0.35, 1.12, 1.95, 2.72, 3.5, 4.3, 5.02, 5.75].map((turn, k) => ({
  turn,
  long: 2.5 + 1.1 * lot(k, 1),
  thick: 0.36 + 0.16 * lot(k, 2),
}));
const outward = (turn: number, far: number, high: number): V3 => [
  Math.cos(turn) * far,
  high,
  Math.sin(turn) * far,
];

/** Hoe ver de schors van het midden van de stam zit, op hoogte `high` (meters) en in richting `turn`. */
function trunkEdge(high: number, turn: number): number {
  const flare = Math.exp(-high * 1.35),
    base = 0.74 + 0.62 * flare + 0.3 * smooth(2.9, 4.3, high);
  let ridge = 0;
  for (const r of ROOTS) {
    // (de ruggen draaien een beetje mee met de stam)
    const off = Math.cos(turn - r.turn - high * 0.16);
    ridge = Math.max(ridge, Math.pow(Math.max(0, off), 14));
  }
  return base + ridge * (0.1 + 0.55 * flare) + 0.05 * Math.sin(turn * 5 + high * 2.1);
}
/** De stam staat een beetje krom. */
const trunkAt = (high: number): V3 => [0.13 * Math.sin(high * 0.8), high, -0.1 * Math.sin(high * 0.6)];

/** De kleur van de schors: mos onderaan en bovenop, donker in de groeven. */
function barkTone(high: number, up: number, n: number): V3 {
  const mossy = Math.max(smooth(1.3, 0.1, high) * 0.55, up * 0.8) * (0.4 + 0.6 * lot(n, 6));
  return mix(mix(BARK, BARK_DEEP, 0.35 * lot(n, 7)), MOSS, mossy);
}

function trunk(b: ShapeBuilder): void {
  const seg = [36, 18, 9][b.lod],
    steps = [20, 9, 5][b.lod],
    rows = Array.from({ length: steps + 1 }, (_, i) => {
      const high = 4.5 * Math.pow(i / steps, 1.35) - 0.05,
        spot = trunkAt(high);
      return Array.from({ length: seg }, (_, k) => {
        const turn = (k / seg) * TAU;
        return add(spot, outward(turn, trunkEdge(high, turn), 0));
      });
    });
  b.grid(rows, { kind: KIND.bark, bone: 0, dye: (angle, i) => barkTone(rows[i][0][1], 0, angle + i * 40) });
  // Wortels die over de grond kruipen en erin verdwijnen
  ROOTS.forEach((r, k) => {
    const bend = (n: number) => 0.5 * (lot(k, 20 + n) - 0.5);
    const line: Station[] = (
      [
        [0.75, 0.75, 1.15],
        [1.25, 0.34, 1],
        [1.95, 0.2, 0.78],
        [2.6, 0.12, 0.55],
        [r.long + 0.35, -0.14, 0.24],
      ] as const
    ).map(([far, high, size], i) => ({
      at: outward(r.turn + bend(i) * (i / 3), far, high + (i === 2 ? 0.12 * lot(k, 30) : 0)),
      up: [0, 1, 0],
      w: r.thick * size,
      top: r.thick * size * 0.85,
      low: r.thick * size,
    }));
    skinAlong(b, line, {
      rings: [14, 6, 3],
      seg: 10,
      kind: KIND.root,
      bone: 0,
      tone: (t, angle) =>
        barkTone(1.2 - t * 0.2, Math.max(0, Math.sin((angle * Math.PI) / 180)) * 0.9, t * 7 + k * 31),
    });
    // Een zijwortel
    const side = r.turn + (k % 2 ? 0.34 : -0.34);
    skinAlong(
      b,
      [
        { at: outward(r.turn, 1.6, 0.22), up: [0, 1, 0], w: 0.2, top: 0.17, low: 0.2 },
        { at: outward(side, 2.3, 0.14), up: [0, 1, 0], w: 0.15, top: 0.13, low: 0.15 },
        { at: outward(side * 1.02, 3.1, -0.1), up: [0, 1, 0], w: 0.05, top: 0.05, low: 0.05 },
      ],
      {
        rings: [8, 4, 2],
        seg: 7,
        kind: KIND.root,
        bone: 0,
        tone: t => barkTone(0.9, 0.5, t * 5 + k * 17),
        upTo: 1,
      },
    );
  });
}

/** Een dikke tak van de stam naar het midden van een bladbol, met twee zijtakken. */
function limb(b: ShapeBuilder, k: number, to: LeafBall): void {
  const start = add(trunkAt(3.9), outward(Math.atan2(to.at[2], to.at[0]), 0.35, 0)),
    end = add(to.at, [0, -to.tall * 0.25, 0]),
    knee = add(mix(start, end, 0.55), [0, -0.35 + 0.3 * lot(k, 40), 0]);
  const line = (list: [V3, number][]): Station[] =>
    list.map(([at, w]) => ({ at, up: [0.1, 1, 0.1], w, top: w, low: w }));
  const tone = (t: number, angle: number) =>
    barkTone(3, 0.35 * Math.max(0, Math.sin((angle * Math.PI) / 180)), t * 9 + k * 13);
  skinAlong(
    b,
    line([
      [add(start, [0, -0.6, 0]), 0.42],
      [start, 0.4],
      [knee, 0.24],
      [end, 0.08],
    ]),
    { rings: [12, 6, 3], seg: 9, kind: KIND.bark, bone: 0, tone },
  );
  for (const side of [-1, 1]) {
    const out = add(to.at, [
      side * to.wide * 0.55 * (to.at[2] > 0 ? 1 : -1),
      to.tall * 0.1,
      side * to.wide * 0.4,
    ]);
    skinAlong(
      b,
      line([
        [knee, 0.15],
        [add(mix(knee, out, 0.5), [0, -0.12, 0]), 0.1],
        [out, 0.03],
      ]),
      { rings: [6, 3, 2], seg: 6, kind: KIND.bark, bone: 0, tone, upTo: 0 },
    );
  }
}

/** De holte in de stam (naar de camera toe): een rand van dikke schors, en goudgeel licht van binnen. */
function hollow(b: ShapeBuilder): void {
  /** Een punt op de stam, `out` meter ervoor. */
  const face = (a: number, wide: number, high: number, out: number): V3 => {
    const x = Math.cos(a) * wide,
      y = 1.55 + Math.sin(a) * high,
      turn = Math.PI / 2 - x / 1.1;
    return add(trunkAt(y), outward(turn, trunkEdge(y, turn) + out, 0));
  };
  const n = 14,
    ring = (wide: number, high: number, out: number) =>
      Array.from({ length: n }, (_, k) => face((k / n) * TAU, wide, high, out));
  // Het licht volgt de ronding van de stam; eromheen een dikke lip van schors die naar voren steekt
  b.grid([ring(0, 0, 0.05), ring(0.17, 0.3, 0.05), ring(0.35, 0.6, 0.05)], {
    kind: KIND.glow,
    bone: 0,
    colour: WARM,
    // (aan de rand donkerder: dan lijkt het licht van diep binnen te komen)
    dye: (_, i) => [1.1, 1, 0.5][i],
  });
  b.grid([ring(0.31, 0.55, 0.04), ring(0.37, 0.63, 0.2), ring(0.48, 0.75, 0.2), ring(0.6, 0.9, -0.05)], {
    kind: KIND.bark,
    bone: 0,
    dye: (angle, i) => scale(barkTone(1.6, 0.15, angle), [0.35, 0.8, 1.05, 1][i]),
  });
}

/** Een lantaarn aan een touw, met een kooitje van ijzer. */
function lamp(b: ShapeBuilder, k: number): void {
  const { at, rope } = LAMPS[k],
    bone = TREE.lamps + k,
    spot = add(at, [0, -rope, 0]);
  b.rod(at, add(spot, [0, 0.2, 0]), 0.018, { seg: 3, bone, kind: KIND.leather, colour: '#4b3d2c', upTo: 1 });
  b.ball(spot, [0.14, 0.18, 0.14], { bone, kind: KIND.glow, colour: WARM, seg: 8, rows: 4 });
  b.tube(
    [
      { at: add(spot, [0, 0.15, 0]), w: 0.17, f: 0.17 },
      { at: add(spot, [0, 0.27, 0]), w: 0.05, f: 0.05 },
    ],
    { seg: 6, bone, kind: KIND.metal, colour: '#3a3530', capStart: 'hard', capEnd: 'hard', upTo: 1 },
  );
  b.box(add(spot, [0, -0.19, 0]), [0.22, 0.05, 0.22], { bone, kind: KIND.metal, colour: '#3a3530', upTo: 0 });
}

/** Een rechtopstaande steen met een gloeiend teken aan de voorkant. */
function runeStone(b: ShapeBuilder, k: number, turn: number): void {
  const foot = outward(turn, 3.15, 0),
    tall = 1.0 + 0.5 * lot(k, 50),
    lean: V3 = [0.2 * (lot(k, 51) - 0.5), 1, 0.2 * (lot(k, 52) - 0.5)],
    face = unit([foot[0], 0, Math.max(0.6, foot[2] + 3.4)]),
    at = (y: number) => add(foot, scale(lean, y * tall));
  b.tube(
    [
      { at: at(-0.1), w: 0.3, f: 0.19 },
      { at: at(0.35), w: 0.29 + 0.05 * lot(k, 53), f: 0.18 },
      { at: at(0.75), w: 0.24, f: 0.16 },
      { at: at(0.95), w: 0.17, f: 0.12 },
      { at: at(1.0), w: 0.08, f: 0.05 },
    ],
    {
      seg: 7,
      front: face,
      kind: KIND.stone,
      colour: STONE,
      bone: 0,
      capEnd: 'soft',
      dye: (angle, i) => 0.78 + 0.35 * lot(k * 8 + angle, i + 60),
    },
  );
  if (b.lod === 2) return;
  // Het teken: een paar korte strepen
  const side = unit([face[2], 0, -face[0]]),
    dot = (x: number, y: number) => add(at(y), add(scale(face, 0.185), scale(side, x)));
  const strokes: [number, number, number, number][][] = [
    [
      [0, 0.32, 0, 0.8],
      [0, 0.78, 0.11, 0.66],
      [0, 0.62, 0.11, 0.5],
    ],
    [
      [-0.08, 0.32, -0.08, 0.78],
      [0.08, 0.32, 0.08, 0.78],
      [-0.08, 0.62, 0.08, 0.5],
    ],
    [
      [0, 0.32, 0, 0.8],
      [0, 0.8, -0.11, 0.64],
      [0, 0.8, 0.11, 0.64],
    ],
    [
      [-0.09, 0.36, 0.09, 0.74],
      [-0.09, 0.74, 0.09, 0.36],
    ],
  ];
  for (const [x0, y0, x1, y1] of strokes[k % 4])
    b.rod(dot(x0, y0), dot(x1, y1), 0.022, { seg: 4, kind: KIND.glow, colour: SPIRIT, bone: 0 });
}

/** De eenvoudige kruin: bobbelige bollen, met onderaan donkerder blad. */
function plainCrown(b: ShapeBuilder): void {
  const seg = [14, 9, 7][b.lod],
    steps = [9, 5, 4][b.lod];
  LEAF_BALLS.forEach((ball, nr) => {
    const rows = Array.from({ length: steps + 1 }, (_, i) =>
      Array.from({ length: seg }, (_, k): V3 => {
        const up = -Math.cos((i / steps) * Math.PI),
          round = Math.sqrt(Math.max(0, 1 - up * up)),
          a = ((k + (i % 2) * 0.5) / seg) * TAU,
          bump = 1.12 + (round > 0.01 ? 0.26 * (lot(nr * 50 + i * 15 + k, 70) - 0.5) : 0);
        return add(ball.at, [
          Math.cos(a) * round * ball.wide * bump,
          up * ball.tall * bump,
          Math.sin(a) * round * ball.wide * bump,
        ]);
      }),
    );
    b.grid(rows, {
      kind: KIND.leaves,
      part: CROWN,
      bone: 0,
      colour: LEAVES[nr % 3],
      dye: (angle, i) => lerp(0.5, 1.22, i / steps) * (0.9 + 0.2 * lot(nr * 9 + angle, i)),
    });
  });
}

function worldTree(b: ShapeBuilder): void {
  trunk(b);
  LEAF_BALLS.slice(0, 7).forEach((ball, k) => limb(b, k, ball));
  // De top: een dikke tak recht omhoog
  limb(b, 9, LEAF_BALLS[7]);
  hollow(b);
  LAMPS.forEach((_, k) => lamp(b, k));
  for (let k = 0; k < 7; k++) runeStone(b, k, 0.62 + (k / 7) * TAU);
  // Dwaallichtjes in twee kringen om de boom
  for (let k = 0; k < 12; k++) {
    const r = 0.045 + 0.04 * lot(k, 80);
    b.ball(outward((k / 12) * TAU * 1.7, 2.3 + 1.5 * lot(k, 81), 0.9 + 4.2 * lot(k, 82)), [r, r, r], {
      bone: TREE.spirits + (k % 2),
      kind: KIND.glow,
      colour: SPIRIT,
      seg: 6,
      rows: 3,
      // (van ver weg is de helft genoeg)
      upTo: k < 6 ? 2 : 1,
    });
  }
  // Paddenstoelen tussen de wortels
  for (let k = 0; k < 9; k++) {
    const foot = outward(0.75 + k * 0.71, 1.75 + 0.9 * lot(k, 90), 0.02),
      high = 0.13 + 0.14 * lot(k, 91),
      r = 0.07 + 0.07 * lot(k, 92);
    b.rod(foot, add(foot, [0, high, 0]), 0.025, {
      seg: 5,
      kind: KIND.skin,
      colour: '#e6dcc4',
      bone: 0,
      upTo: 0,
    });
    b.ball(add(foot, [0, high, 0]), [r, r * 0.62, r], {
      kind: KIND.skin,
      colour: k % 3 ? '#a8472c' : '#c9a25e',
      bone: 0,
      seg: 8,
      rows: 3,
      from: 0,
      upTo: 0,
    });
  }
  plainCrown(b);
}

/** De naam van dit figuur (zie legends.ts en statue.ts). */
export const TREE_KIND = 'legende-boom';
defineFigure(TREE_KIND, worldTree, false);
