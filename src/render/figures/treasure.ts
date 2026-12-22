// De schat van de draak: hopen gouden munten met een kist, een kroon, bekers en een oud zwaard ertussen.
import { KIND, type ShapeBuilder } from './shape';
import { add, pick01, scale, type V3 } from './vec';

const GOLD = '#d29a2e',
  GOLD_DARK = '#b07a1c',
  WOOD = '#4a2e1b',
  IRON = '#4a4743',
  RUBY = '#c81e2a',
  EMERALD = '#1f9a55',
  SAPPHIRE = '#2a56c8';

/** Een vast toevalsgetal van 0 tot 1, en van -0,5 tot 0,5. */
const lot = (n: number, salt: number) => pick01(n * 7.31 + salt * 3.7),
  jag = (n: number, salt: number) => lot(n, salt) - 0.5;
/** Hoe hoog een hoop is: 1 in het midden, 0 aan de rand. */
const swell = (far: number) => Math.pow(Math.max(0, 1 - far * far), 1.15);

/** Een hoop munten; `size` = [breed, hoog, diep]. De munten zelf tekent de videokaart (zie KIND.coins in look.ts). */
function heap(b: ShapeBuilder, seed: number, at: V3, size: V3, loose: number): void {
  const sides = [18, 10, 7][b.lod],
    steps = [
      [1.06, 0.9, 0.72, 0.5, 0.27, 0],
      [1.06, 0.66, 0],
      [1.06, 0],
    ][b.lod];
  b.grid(
    steps.map((far, r) =>
      Array.from({ length: sides }, (_, k): V3 => {
        const n = seed * 100 + r * 31 + k,
          a = ((k + 0.5 * jag(n, 1)) / sides) * Math.PI * 2,
          wide = far * (1 + 0.16 * jag(n, 2));
        return [
          at[0] + Math.cos(a) * wide * size[0],
          at[1] + (far > 1 ? -0.03 : (swell(far) + (far ? 0.12 * jag(n, 3) : 0)) * size[1]),
          at[2] + Math.sin(a) * wide * size[2],
        ];
      }),
    ),
    // (elk punt iets lichter of donkerder: zo oogt de hoop ook zonder het muntenpatroon niet glad)
    { kind: KIND.coins, colour: GOLD, bone: 0, dye: (angle, r) => 0.82 + 0.36 * lot(seed + angle, r + 11) },
  );
  // Losse munten langs de rand en op de grond eromheen
  for (let k = 0; k < loose; k++) {
    const n = seed * 57 + k,
      far = 0.85 + 0.4 * lot(n, 4),
      a = lot(n, 5) * Math.PI * 2;
    coin(
      b,
      add(at, [Math.cos(a) * far * size[0], swell(far) * size[1] + 0.03, Math.sin(a) * far * size[2]]),
      [jag(n, 6) * 0.7, 1, jag(n, 7) * 0.7],
    );
  }
}
/** Eén munt op zijn plek; `up` = waar de bovenkant heen wijst. */
function coin(b: ShapeBuilder, at: V3, up: V3): void {
  b.rod(at, add(at, scale(up, 0.028)), 0.095, { seg: 7, colour: GOLD, kind: KIND.metal, upTo: 0 });
}
function gem(b: ShapeBuilder, at: V3, r: number, colour: string): void {
  b.ball(at, [r, r * 1.15, r], { seg: 5, rows: 2, colour, kind: KIND.gem, upTo: 0 });
}

/** Een beker: voet, steel en kelk. `up` = de richting van de steel. */
function goblet(b: ShapeBuilder, at: V3, up: V3): void {
  const spot = (y: number) => add(at, scale(up, y));
  b.tube(
    (
      [
        [0, 0.13],
        [0.03, 0.11],
        [0.07, 0.03],
        [0.2, 0.028],
        [0.27, 0.12],
        [0.38, 0.155],
        [0.48, 0.145],
        [0.47, 0.12],
        [0.3, 0.09],
      ] as const
    ).map(([y, r]) => ({ at: spot(y), w: r, f: r })),
    { seg: 9, colour: GOLD_DARK, kind: KIND.metal, capEnd: 'hard', upTo: 0 },
  );
}

/** Een kroon met punten en stenen. */
function crown(b: ShapeBuilder, at: V3, up: V3): void {
  const spot = (y: number) => add(at, scale(up, y)),
    side: V3 = [1, 0, 0],
    front: V3 = [0, -up[2], up[1]];
  b.tube(
    (
      [
        [0, 0.2],
        [0.02, 0.215],
        [0.13, 0.21],
        [0.13, 0.18],
        [0.03, 0.18],
      ] as const
    ).map(([y, r]) => ({ at: spot(y), w: r, f: r })),
    { seg: 12, front, colour: GOLD_DARK, kind: KIND.metal, capEnd: 'hard', upTo: 0 },
  );
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2,
      out = add(scale(side, Math.cos(a) * 0.2), scale(front, Math.sin(a) * 0.2));
    b.rod(add(spot(0.1), out), add(spot(0.33), scale(out, 1.12)), 0.05, {
      r2: 0.008,
      seg: 5,
      colour: GOLD,
      kind: KIND.metal,
      upTo: 0,
    });
    gem(b, add(spot(0.075), scale(out, 1.08)), 0.035, k % 2 ? RUBY : SAPPHIRE);
  }
}

/** Een open kist, met ijzeren banden, tot de rand vol. */
function chest(b: ShapeBuilder, at: V3): void {
  const paint = { colour: WOOD, kind: KIND.wood, upTo: 1 } as const,
    iron = { colour: IRON, kind: KIND.metal, upTo: 0 } as const;
  b.box(add(at, [0, 0.27, 0]), [1.0, 0.54, 0.62], { ...paint, bevel: 0.03 });
  for (const x of [-0.42, 0, 0.42])
    b.box(add(at, [x, 0.275, 0]), [0.09, 0.56, 0.66], { ...iron, bevel: 0.01 });
  b.box(add(at, [0, 0.42, 0.34]), [0.17, 0.2, 0.05], {
    colour: GOLD,
    kind: KIND.metal,
    bevel: 0.012,
    upTo: 0,
  });
  // Het deksel: een halve ton die om de achterrand naar achteren is opengeklapt
  const open = 1.85,
    [sin, cos] = [Math.sin(open), Math.cos(open)];
  const lid = (x0: number, x1: number, r: number, look: typeof paint | typeof iron) => {
    const rows = [x0, x1].map(x =>
      [0, 1, 2, 3, 4, 5, 6].map((k): V3 => {
        const out = Math.cos((k / 6) * Math.PI) * r,
          back = Math.sin((k / 6) * Math.PI) * r;
        return add(at, [
          x,
          0.55 + 0.31 * sin + out * sin + back * cos,
          -0.31 + 0.31 * cos + out * cos - back * sin,
        ]);
      }),
    );
    b.grid([rows[0].map(() => mid(rows[0])), ...rows, rows[1].map(() => mid(rows[1]))], look);
  };
  lid(-0.5, 0.5, 0.32, paint);
  for (const x of [-0.42, 0, 0.42]) lid(x - 0.045, x + 0.045, 0.335, iron);
  heap(b, 9, add(at, [0, 0.5, 0]), [0.44, 0.24, 0.27], 0);
}
const mid = (ring: V3[]): V3 =>
  scale(
    ring.reduce((sum, p) => add(sum, p), [0, 0, 0] as V3),
    1 / ring.length,
  );

/** Een oud zwaard dat scheef in het goud steekt. */
function sword(b: ShapeBuilder, at: V3, up: V3): void {
  const spot = (y: number) => add(at, scale(up, y));
  b.tube(
    [
      { at: spot(0), w: 0.055, f: 0.014 },
      { at: spot(1.0), w: 0.06, f: 0.016 },
    ],
    { seg: 6, colour: '#b9c0c6', kind: KIND.metal, upTo: 1 },
  );
  b.rod(add(spot(1.0), [-0.24, 0.03, 0]), add(spot(1.0), [0.24, -0.03, 0]), 0.035, {
    seg: 6,
    colour: GOLD_DARK,
    kind: KIND.metal,
    upTo: 1,
  });
  b.rod(spot(1.0), spot(1.27), 0.03, { seg: 6, colour: '#3f241a', kind: KIND.leather, upTo: 0 });
  b.ball(spot(1.31), [0.055, 0.055, 0.055], { seg: 7, colour: GOLD_DARK, kind: KIND.metal, upTo: 0 });
}

/** De hele schat, om de voet van de rots (zie dragonrock.ts) en binnen de bocht van zijn staart. */
export function treasure(b: ShapeBuilder): void {
  heap(b, 1, [-0.8, 0, 2.05], [1.45, 0.72, 0.98], 9);
  heap(b, 2, [1.0, 0, 2.2], [1.45, 0.95, 1.2], 14);
  heap(b, 3, [2.3, 0, 0.55], [1.25, 0.75, 1.3], 12);
  heap(b, 4, [0.32, 1.86, 1.35], [0.45, 0.17, 0.36], 5);
  chest(b, [2.42, 0.36, 1.1]);
  crown(b, [1.05, 0.9, 2.35], [0.2, 0.93, 0.3]);
  goblet(b, [0.3, 0.42, 2.85], [0.12, 0.98, 0.14]);
  goblet(b, [1.75, 0.62, 2.5], [0.86, 0.3, 0.4]);
  goblet(b, [-1.35, 0.5, 2.3], [-0.2, 0.97, 0.1]);
  sword(b, [-0.55, 0.35, 2.3], [-0.32, 0.92, 0.22]);
  const stones: [number, number, number, string][] = [
    [0.55, 0.62, 2.95, RUBY],
    [1.45, 0.55, 3.0, EMERALD],
    [-0.35, 0.55, 2.6, SAPPHIRE],
    [2.05, 0.72, 1.75, RUBY],
    [-1.6, 0.42, 2.35, EMERALD],
    [0.95, 0.42, 3.15, SAPPHIRE],
  ];
  for (const [x, y, z, colour] of stones) gem(b, [x, y, z], 0.085, colour);
}
