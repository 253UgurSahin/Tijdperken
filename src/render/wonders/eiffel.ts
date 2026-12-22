// De Eiffeltoren: vier gebogen poten van vakwerk die samenkomen in één spits, met drie platforms en een parkje eromheen.
import type * as T3 from 'three';
import { C, GB, LAMPM, WIN, bx, cn, cy, detail, mat, mk, painted } from '../kit';
import { turned } from '../goods';
import { bush, flowers, hedge } from '../greens';
import { beam, openBar, railing, type Spot } from '../ironworks';
import { joined, type Joined } from '../joined';
import { lampDot } from '../modernparts';

// (geverfd ijzer: anders houdt het spel deze bruine kleur voor hout)
const IRON = painted('#73604f', C.dmetal),
  DARK = painted('#4f4239', C.dmetal),
  STONE = '#a59c8b';
/** Hoe hoog de drie platforms zitten, waar de poten samenkomen en waar de spits ophoudt. */
const FIRST = 0.86,
  SECOND = 1.72,
  MEET = 2.42,
  TOP = 4.12;
/** De voet van het ijzer: bovenop de stenen blokken. */
const FOOT = 0.13;

/** Hoe ver de buitenkant van de toren van het midden staat, op hoogte y: onderaan breed, naar boven steeds smaller. */
const outer = (y: number): number => 1.02 * Math.exp(-0.7 * y) + 0.012;
/** Hoe breed één poot is op hoogte y. */
const leg = (y: number): number => 0.4 * Math.exp(-0.52 * y);
const SIDES = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** Een vlak van vakwerk tussen twee staanders: links van a naar b, rechts van c naar d. */
function panel(j: Joined, a: Spot, b: Spot, c: Spot, d: Spot, thick: number): void {
  beam(j, b, d, thick, openBar());
  beam(j, a, d, thick * 0.8, openBar());
  if (detail) beam(j, c, b, thick * 0.8, openBar());
}

/** De vier poten: elk een vierkante koker van staanders, liggers en kruisen, die mee naar binnen buigt. */
function legs(g: T3.Object3D): void {
  const levels = detail
    ? [FOOT, 0.27, 0.42, 0.57, 0.72, FIRST, 1.03, 1.2, 1.38, 1.55, SECOND, 1.9, 2.08, 2.25, MEET]
    : [FOOT, 0.48, FIRST, 1.29, SECOND, MEET];
  const shape = joined('eiffelpoten' + (detail ? 1 : 0), j => {
    for (const [sx, sz] of SIDES) {
      // De vier staanders van deze poot: elk een stuk van het midden vandaan, langs x en langs z
      const post = (y: number, inX: boolean, inZ: boolean): Spot => {
        const out = outer(y),
          inside = Math.max(0.012, out - leg(y));
        return [sx * (inX ? inside : out), y, sz * (inZ ? inside : out)];
      };
      const RING: readonly (readonly [boolean, boolean])[] = [
        [false, false],
        [true, false],
        [true, true],
        [false, true],
      ];
      for (let k = 1; k < levels.length; k++) {
        const [low, high] = [levels[k - 1], levels[k]],
          thick = 0.034 * Math.exp(-0.42 * low);
        RING.forEach((one, i) => {
          const two = RING[(i + 1) % 4];
          beam(j, post(low, ...one), post(high, ...one), thick * (i === 0 ? 1.25 : 1), openBar());
          // (de binnenkanten zie je haast niet: van ver laten we die weg)
          if (detail || i === 0 || i === 3)
            panel(
              j,
              post(low, ...one),
              post(high, ...one),
              post(low, ...two),
              post(high, ...two),
              thick * 0.5,
            );
        });
      }
    }
  });
  mk(shape, mat(IRON), g, 0, 0, 0, 1, 1, 1);
}

/** Boven het punt waar de poten samenkomen: één smalle mast van vakwerk. */
function spire(g: T3.Object3D): void {
  const floors = detail ? 11 : 4;
  const shape = joined('eiffelspits' + (detail ? 1 : 0), j => {
    for (let k = 0; k < floors; k++) {
      const low = MEET + ((TOP - MEET) * k) / floors,
        high = MEET + ((TOP - MEET) * (k + 1)) / floors,
        thick = 0.017 - 0.006 * (k / floors);
      for (let side = 0; side < 4; side++) {
        const at = (y: number, s: number): Spot => {
          const [x, z] = SIDES[[0, 1, 3, 2][s % 4]];
          return [x * outer(y), y, z * outer(y)];
        };
        beam(j, at(low, side), at(high, side), thick * 1.3, openBar());
        panel(j, at(low, side), at(high, side), at(low, side + 1), at(high, side + 1), thick * 0.62);
      }
    }
    // De liftkoker in het hart
    j.add(GB, 0, SECOND, 0, 0.05, TOP - SECOND, 0.05);
  });
  mk(shape, mat(IRON), g, 0, 0, 0, 1, 1, 1);
}

/** De sierlijke bogen onder het eerste platform, op elke kant een: twee ringen met spaken ertussen. */
function arches(g: T3.Object3D): void {
  const STEPS = detail ? 18 : 8,
    BASE = 0.17;
  const shape = joined('eiffelbogen' + (detail ? 1 : 0), j => {
    for (let side = 0; side < 4; side++) {
      const at = (t: number, grow: number): Spot => {
        const a = Math.PI * t,
          x = Math.cos(a) * (0.6 + grow),
          y = BASE + Math.sin(a) * (0.5 + grow),
          z = outer(y) - 0.02; // (de boog leunt mee met de poten)
        return [
          [x, y, z],
          [z, y, -x],
          [-x, y, -z],
          [-z, y, x],
        ][side] as unknown as Spot;
      };
      for (let k = 0; k < STEPS; k++) {
        const [t, u] = [k / STEPS, (k + 1) / STEPS];
        beam(j, at(t, 0), at(u, 0), 0.02, openBar());
        beam(j, at(t, 0.06), at(u, 0.06), 0.016, openBar());
        if (!detail) continue;
        beam(j, at(t, 0), at(t, 0.06), 0.009, openBar());
        beam(j, at(t, 0), at(u, 0.06), 0.007, openBar());
      }
    }
  });
  mk(shape, mat(IRON), g, 0, 0, 0, 1, 1, 1);
}

/** Een platform: een vloer met een gat in het midden, een rand met boogjes eronder en een hek erop. */
function platform(g: T3.Object3D, y: number, half: number, hole: number, trim: number): void {
  const wide = (half - hole) / 2,
    middle = hole + wide;
  for (const s of [-1, 1]) {
    bx(g, half * 2, 0.022, wide * 2, C.wood, 0, y, s * middle);
    bx(g, wide * 2, 0.022, hole * 2, C.wood, s * middle, y, 0);
  }
  // De sierrand: een band van ijzer, met daaronder een rij kleine consoles
  const edge = joined(`eiffelrand${half.toFixed(2)}-${detail ? 1 : 0}`, j => {
    for (let side = 0; side < 4; side++) {
      const turn = (side * Math.PI) / 2,
        put = (along: number, out: number, h: number, long: number, tall: number, deep: number) =>
          j.add(
            GB,
            Math.cos(turn) * along + Math.sin(turn) * out,
            h,
            -Math.sin(turn) * along + Math.cos(turn) * out,
            long,
            tall,
            deep,
            turn,
          );
      put(0, half, -trim, half * 2 + 0.02, trim + 0.022, 0.02);
      put(0, half + 0.012, 0.012, half * 2 + 0.044, 0.014, 0.024);
      if (!detail) continue;
      const count = Math.round((half * 2) / 0.075);
      for (let k = 0; k <= count; k++) {
        const along = -half + (k / count) * half * 2;
        put(along, half + 0.014, -trim, 0.012, trim + 0.012, 0.012);
      }
    }
  });
  mk(edge, mat(IRON), g, 0, y, 0, 1, 1, 1);
  if (!detail) return;
  const r = half + 0.012,
    corners: [number, number][] = [
      [-r, r],
      [r, r],
      [r, -r],
      [-r, -r],
      [-r, r],
    ],
    points: [number, number][] = [corners[0]];
  for (let i = 1; i < corners.length; i++)
    for (let k = 1; k <= 6; k++) {
      const [ax, az] = corners[i - 1],
        [ex, ez] = corners[i];
      points.push([ax + ((ex - ax) * k) / 6, az + ((ez - az) * k) / 6]);
    }
  railing(g, `eiffel${half.toFixed(2)}`, points, y + 0.022, 0.045, DARK);
}

/** Een paviljoen op het platform: glas tussen donkere stijlen, met een plat dak. */
function pavilion(g: T3.Object3D, x: number, y: number, z: number, w: number, d: number, h: number): void {
  mk(GB, WIN, g, x, y, z, w - 0.012, h, d - 0.012);
  bx(g, w + 0.03, 0.014, d + 0.03, '#8d8478', x, y + h, z);
  if (!detail) return;
  const frame = joined(`eiffelpaviljoen${w.toFixed(2)}x${d.toFixed(2)}x${h.toFixed(2)}`, j => {
    const posts = (long: number, deep: number, alongZ: boolean) => {
      const count = Math.max(2, Math.round(long / 0.07));
      for (let k = 0; k <= count; k++)
        for (const s of [-1, 1]) {
          const along = -long / 2 + (k / count) * long,
            out = (s * deep) / 2;
          j.add(GB, alongZ ? out : along, 0, alongZ ? along : out, 0.01, h, 0.01);
        }
    };
    posts(w, d, false);
    posts(d, w, true);
    j.add(GB, 0, 0, 0, w + 0.004, 0.022, d + 0.004);
  });
  mk(frame, mat(DARK), g, x, y, z, 1, 1, 1);
}

/** Het bovenste stuk: het derde platform, het huisje met de koepel, de antennes en het rode lampje. */
function summit(g: T3.Object3D): void {
  const y = TOP,
    r = 0.115;
  // Schoren die van de mast naar buiten lopen en het platform dragen
  const struts = joined('eiffelschoren', j => {
    for (const [x, z] of SIDES) beam(j, [x * 0.07, y - 0.13, z * 0.07], [x * r, y, z * r], 0.012);
  });
  mk(struts, mat(IRON), g, 0, 0, 0, 1, 1, 1);
  bx(g, r * 2, 0.024, r * 2, IRON, 0, y, 0);
  mk(GB, WIN, g, 0, y + 0.024, 0, r * 1.75, 0.055, r * 1.75);
  bx(g, r * 2.05, 0.016, r * 2.05, IRON, 0, y + 0.079, 0);
  if (detail)
    railing(
      g,
      'eiffeltop',
      [
        [-r, r],
        [r, r],
        [r, -r],
        [-r, -r],
        [-r, r],
      ],
      y + 0.095,
      0.04,
      DARK,
    );
  bx(g, 0.1, 0.07, 0.1, IRON, 0, y + 0.095, 0);
  const dome = turned(
    'eiffelkoepel',
    [
      [1.1, 0],
      [1, 0.12],
      [0.8, 0.6],
      [0.45, 0.95],
      [0.2, 1.1],
      [0, 1.15],
    ],
    detail ? 12 : 6,
  );
  mk(dome, mat(IRON), g, 0, y + 0.165, 0, 0.056, 0.06, 0.056);
  cy(g, 0.014, 0.16, DARK, 0, y + 0.23, 0, 6, 0.009);
  cy(g, 0.006, 0.26, C.metal, 0, y + 0.38, 0, 5, 0.003);
  if (detail)
    for (const [k, h] of [0.27, 0.3, 0.34, 0.37].entries())
      bx(g, 0.05, 0.005, 0.005, C.metal, 0, y + h, 0, k * 0.8);
  mk(GB, mat('#ff4a3a', { e: '#ff4a3a' }), g, 0, y + 0.64, 0, 0.022, 0.022, 0.022).castShadow = false;
}

/** De stenen blokken waar elke poot op staat. */
function footings(g: T3.Object3D): void {
  const out = outer(FOOT),
    inside = out - leg(FOOT),
    middle = (out + inside) / 2;
  for (const [sx, sz] of SIDES) {
    bx(g, 0.56, 0.05, 0.56, C.ashlar, sx * middle, 0.03, sz * middle);
    for (const x of [inside, out])
      for (const z of [inside, out]) {
        bx(g, 0.13, 0.06, 0.13, STONE, sx * x, 0.075, sz * z);
        // Het blok zelf loopt schuin toe naar de voet van de staander
        const block = turned(
          'eiffelblok',
          [
            [Math.SQRT1_2, 0],
            [Math.SQRT1_2 * 0.62, 1],
            [0, 1],
          ],
          4,
        );
        mk(block, mat(STONE), g, sx * x, 0.13, sz * z, 0.12, 0.05, 0.12, Math.PI / 4);
      }
    // Een loket in de poot: hier koop je een kaartje
    if (sx > 0 || sz > 0) pavilion(g, sx * middle, 0.08, sz * middle, 0.2, 0.2, 0.12);
  }
}

/** Het park: gazons met een haag en bloemen langs de rand, grindpaden, banken, lantaarns en geknipte boompjes. */
function park(g: T3.Object3D): void {
  bx(g, 3, 0.025, 3, C.gravel);
  bx(g, 1.16, 0.012, 3, C.paving, 0, 0.022, 0);
  bx(g, 3, 0.011, 1.16, C.paving, 0, 0.022, 0);
  // In het midden, precies onder de toren: een rond bloemperk met een stenen rand
  cy(g, 0.3, 0.045, STONE, 0, 0.03, 0, detail ? 24 : 10);
  cy(g, 0.265, 0.01, C.grass, 0, 0.07, 0, detail ? 24 : 10);
  // Op elke zijde twee gazons langs het pad, met een haag aan de buitenkant
  for (const turn of [0, 1, 2, 3]) {
    const a = (turn * Math.PI) / 2,
      put = (x: number, z: number): [number, number] => [
        Math.cos(a) * x + Math.sin(a) * z,
        -Math.sin(a) * x + Math.cos(a) * z,
      ];
    for (const s of [-1, 1]) {
      const [x, z] = put(s * 0.42, 1.3);
      bx(g, 0.52, 0.03, 0.28, C.grass, x, 0.022, z, a);
      const [hx, hz] = put(s * 0.42, 1.43);
      hedge(g, 0.54, 0.075, 0.05, hx, 0.03, hz, a);
      // Een strook bloemen langs het pad
      const [fx, fz] = put(s * 0.42, 1.19);
      bx(g, 0.5, 0.034, 0.045, C.soil, fx, 0.022, fz, a);
      if (detail)
        flowers(
          g,
          'eiffelperk' + turn + s,
          Array.from({ length: 13 }, (_, k) =>
            put(s * 0.42 - 0.23 + k * 0.038, 1.19 + (k % 2 ? 0.01 : -0.01)),
          ),
          s > 0 ? ['#b8433f', '#d9b54a'] : ['#e8e0d4', '#b8433f'],
          0.055,
          0.022,
        );
    }
    // Op de hoeken een geknipte kegel in een bak
    const [cx, cz] = put(1.36, 1.36);
    bx(g, 0.15, 0.07, 0.15, C.wood, cx, 0.025, cz);
    cn(g, 0.075, 0.27, C.leafdark, cx, 0.09, cz, detail ? 9 : 5);
    if (!detail) continue;
    bush(g, 0.06, cx, 0.13, cz, C.leaf, 1.1);
    for (const s of [-1, 1]) {
      const [lx, lz] = put(s * 0.13, 1.3);
      cy(g, 0.016, 0.02, DARK, lx, 0.03, lz, 6);
      cy(g, 0.007, 0.26, DARK, lx, 0.04, lz, 5);
      lampDot(g, LAMPM, lx, 0.315, lz, 0.02);
    }
  }
  if (!detail) return;
  const ring: [number, number][] = [];
  for (let k = 0; k < 40; k++) {
    const a = k * 2.399,
      r = 0.24 * Math.sqrt((k + 0.5) / 40);
    ring.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  flowers(g, 'eiffelrond', ring, ['#b8433f', '#e8e0d4', '#d9b54a'], 0.08, 0.026);
}

export function eiffel(g: T3.Group): void {
  park(g);
  footings(g);
  legs(g);
  arches(g);
  spire(g);
  platform(g, FIRST, outer(FIRST) + 0.075, 0.27, 0.05);
  platform(g, SECOND, outer(SECOND) + 0.05, 0.1, 0.035);
  // De restaurants op de eerste verdieping, en een smal huisje op de tweede
  for (const s of [-1, 1]) {
    pavilion(g, 0, FIRST + 0.022, s * 0.47, 0.44, 0.13, 0.085);
    pavilion(g, s * 0.47, FIRST + 0.022, 0, 0.13, 0.44, 0.085);
  }
  pavilion(g, 0, SECOND + 0.022, 0, 0.3, 0.3, 0.07);
  summit(g);
  // Lampjes op de hoeken van de platforms: 's avonds is de toren verlicht
  for (const [y, r] of [
    [FIRST + 0.05, outer(FIRST) + 0.09],
    [SECOND + 0.045, outer(SECOND) + 0.065],
    [TOP + 0.03, 0.125],
  ] as const)
    for (const [x, z] of SIDES) lampDot(g, LAMPM, x * r, y, z * r, 0.013);
}
