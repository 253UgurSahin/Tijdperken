// Hoe goederen eruitzien: boomstammen, zakken, blokken, een hoop erts, staven, vaten en kisten. Dezelfde vormen liggen
// op karren en in stapels bij de opslag.
import { RES } from '../../data/resources';
import { packColour } from './look';
import { KIND, TINT, type ShapeBuilder, type TubeLook } from './shape';
import type { V3 } from './vec';

/** De soorten lading (nummers van losse delen: een kar laat er maar één zien). */
export const GOODS = { logs: 1, sacks: 2, blocks: 3, heap: 4, bars: 5, barrels: 6, crates: 7 } as const;
export type Goods = keyof typeof GOODS;

/** Welke vorm bij welke grondstof hoort. */
const SHAPE_OF: Record<string, Goods> = {
  wood: 'logs',
  food: 'sacks',
  stone: 'blocks',
  copper: 'heap',
  tin: 'heap',
  iron: 'heap',
  gold: 'heap',
  coal: 'heap',
  sand: 'heap',
  lithium: 'heap',
  starmetal: 'heap',
  bronze: 'bars',
  steel: 'bars',
  silicon: 'bars',
  powder: 'barrels',
  oil: 'barrels',
  fuel: 'barrels',
};
export const goodsOf = (res: string): Goods => SHAPE_OF[res] ?? 'crates';

/** De kleur van een lading. Erts en vaten zijn doffer dan het plaatje in de balk bovenin, anders oogt het als snoep. */
export function goodsColour(res: string): number {
  const c = packColour(RES[res]?.c ?? RES.wood.c),
    how = goodsOf(res);
  if (how !== 'heap' && how !== 'barrels') return c;
  const dull = (shift: number, grey: number) =>
    Math.round(((c >> shift) & 255) * 0.66 + grey * 0.34) << shift;
  return dull(16, 0x5a) | dull(8, 0x52) | dull(0, 0x48);
}

/** De vloer waar de lading op ligt: hoogte, van achter tot voor, halve breedte, en hoeveel lagen hoog. */
export interface Bed {
  y: number;
  back: number;
  front: number;
  half: number;
  layers: number;
  /** Grotere stukken in een grote laadbak (1 = gewone maat). */
  grain?: number;
}

/** Een vast toevalsgetal (-1..1), zodat dezelfde stapel er altijd hetzelfde uitziet. */
const uneven = (n: number): number => ((Math.abs(Math.sin(n * 91.7 + 3.1)) * 1000) % 2) - 1;

/** Zet alle soorten lading op een vloer; het figuur laat er later één van zien. */
export function loadUp(b: ShapeBuilder, bed: Bed): void {
  const long = bed.front - bed.back,
    middle = (bed.front + bed.back) / 2,
    g = bed.grain ?? 1;

  // Van ver is een lading een paar beeldpunten groot: één blok in de goede kleur is genoeg
  if (b.lod === 2) {
    const high = 0.26 * bed.layers * g,
      far = (name: Goods, look: TubeLook, share = 1): void => {
        b.box([0, bed.y + (high * share) / 2, middle], [bed.half * 1.7, high * share, long * 0.9], {
          ...look,
          part: GOODS[name],
        });
      };
    far('logs', { kind: KIND.wood, colour: '#7a5d3e' });
    far('sacks', { kind: KIND.cloth, colour: '#c5b083' });
    far('blocks', { kind: KIND.stone, colour: '#9c9b91' });
    far('heap', { kind: KIND.stone, tint: TINT.clothA });
    far('bars', { kind: KIND.metal, tint: TINT.clothA }, 0.7);
    far('barrels', { kind: KIND.wood, tint: TINT.clothA }, 1.6);
    far('crates', { kind: KIND.paint, colour: '#c9c6bb' }, 1.3);
    return;
  }

  /** Een nette stapel: per laag een paar naast en achter elkaar, naar boven toe smaller. */
  const stack = (
    size: V3,
    gap: number,
    one: (at: V3, n: number) => void,
    { narrower = true, upright = false } = {},
  ): void => {
    let n = 0;
    for (let layer = 0; layer < bed.layers; layer++) {
      const less = narrower ? layer : 0,
        across = Math.max(1, Math.floor((bed.half * 2 + gap) / (size[0] + gap)) - less),
        deep = Math.max(1, Math.floor((long + gap) / (size[2] + gap)) - (upright ? 0 : less));
      for (let i = 0; i < across; i++)
        for (let k = 0; k < deep; k++)
          one(
            [
              (i - (across - 1) / 2) * (size[0] + gap),
              bed.y + size[1] * (layer + 0.5),
              middle + (k - (deep - 1) / 2) * (size[2] + gap),
            ],
            n++,
          );
    }
  };

  // Boomstammen in de lengte
  stack([0.24 * g, 0.21 * g, long], 0.01, ([x, y, z], n) => {
    const look: TubeLook = {
        part: GOODS.logs,
        kind: KIND.wood,
        colour: n % 3 === 1 ? '#7a5d3e' : '#6b5035',
        seg: 8,
        front: [0, 1, 0],
      },
      half = long * (0.5 + 0.03 * uneven(n));
    b.tube(
      [
        { at: [x, y, z - half], w: 0.118 * g, f: 0.118 * g },
        { at: [x, y, z + half], w: 0.108 * g, f: 0.108 * g },
      ],
      look,
    );
    // (de zaagkant is licht van kleur)
    for (const end of [-1, 1])
      b.tube(
        [
          { at: [x, y, z + end * (half - 0.004 * end)], w: 0.112 * g, f: 0.112 * g },
          { at: [x, y, z + end * (half + 0.004 * end)], w: 0.002, f: 0.002 },
        ],
        { ...look, colour: '#cfa871', upTo: 1 },
      );
  });

  // Zakken graan en meel, slordig neergelegd
  stack([0.42 * g, 0.24 * g, 0.56 * g], -0.03, ([x, y, z], n) => {
    b.ball([x + 0.03 * uneven(n), y, z + 0.04 * uneven(n + 9)], [0.22 * g, 0.14 * g, 0.31 * g], {
      part: GOODS.sacks,
      kind: KIND.cloth,
      colour: n % 4 === 2 ? '#b89f72' : '#cbb78c',
      seg: 8,
      rows: 5,
      square: 2.5,
    });
  });

  // Gehakte steen
  stack([0.4 * g, 0.27 * g, 0.46 * g], 0.02, ([x, y, z], n) => {
    b.box([x + 0.012 * uneven(n), y, z + 0.015 * uneven(n + 5)], [0.39 * g, 0.265 * g, 0.45 * g], {
      part: GOODS.blocks,
      kind: KIND.stone,
      colour: ['#a3a298', '#94938a', '#aeaa9d'][n % 3],
      bevel: 0.05,
    });
  });

  // Een hoop erts, kolen of zand in de kleur van de grondstof: rechte hellingen, een ronde top en losse brokken
  {
    const heap: TubeLook = { part: GOODS.heap, kind: KIND.stone, tint: TINT.clothA },
      high = (0.26 + 0.16 * bed.layers) * g,
      wide = bed.half * 0.97,
      deep = long * 0.49;
    b.tube(
      [
        [1, 0],
        [0.86, 0.2],
        [0.58, 0.58],
        [0.3, 0.88],
        [0.1, 1],
        [0.001, 1.01],
      ].map(([far, up]) => ({ at: [0, bed.y + up * high, middle] as V3, w: wide * far, f: deep * far })),
      {
        ...heap,
        seg: 14,
        along: [0, 1, 0],
        square: 2.3,
        fold: (angle, ring) =>
          1 +
          0.06 * Math.sin((angle * Math.PI) / 60 + ring) +
          0.05 * Math.sin((angle * Math.PI) / 26 + ring * 2.3),
      },
    );
    for (let n = 0; n < 16; n++) {
      const a = n * 2.4,
        far = 0.12 + 0.86 * Math.sqrt((n + 0.5) / 16),
        // (op de helling van de hoop; de onderste liggen op de vloer)
        up = far > 0.9 ? 0.05 : 1.02 - far * 0.98,
        size = (0.1 + 0.045 * uneven(n)) * g;
      b.box(
        [Math.cos(a) * far * wide, bed.y + up * high, middle + Math.sin(a) * far * deep],
        [size * 1.5, size * 1.1, size * 1.3],
        {
          ...heap,
          colour: n % 3 ? '#e2e2e2' : '#ffffff',
          bevel: 0.4,
          up: [uneven(n), 1.2, uneven(n + 3)],
          face: [uneven(n + 7), 0, 1],
          upTo: 1,
        },
      );
    }
  }

  // Staven metaal, kruislings gestapeld
  stack([0.2 * g, 0.13 * g, Math.min(0.72 * g, long * 0.48)], 0.03, ([x, y, z], n) => {
    b.box([x, y, z], [0.19 * g, 0.12 * g, Math.min(0.7 * g, long * 0.46)], {
      part: GOODS.bars,
      kind: KIND.metal,
      tint: TINT.clothA,
      colour: n % 2 ? '#ffffff' : '#e4e4e4',
      bevel: 0.22,
    });
  });

  // Vaten: rechtop, met twee hoepels
  {
    const high = 0.62 * g,
      apart = 0.46 * g,
      across = Math.max(1, Math.floor((bed.half * 2) / apart)),
      deep = Math.max(1, Math.floor(long / apart));
    for (let layer = 0; layer < Math.min(2, bed.layers); layer++)
      for (let i = 0; i < across; i++)
        for (let k = 0; k < Math.max(1, deep - layer); k++) {
          const x = (i - (across - 1) / 2) * apart,
            y = bed.y + layer * high,
            z = middle + (k - (Math.max(1, deep - layer) - 1) / 2) * apart;
          const ring = (up: number, r: number) => ({ at: [x, y + up * g, z] as V3, w: r * g, f: r * g });
          b.tube([ring(0, 0.18), ring(0.31, 0.215), ring(0.62, 0.18)], {
            part: GOODS.barrels,
            kind: KIND.wood,
            tint: TINT.clothA,
            seg: 10,
            along: [0, 1, 0],
            capEnd: 'hard',
          });
          for (const up of [0.16, 0.46])
            b.tube([ring(up - 0.025, 0.213), ring(up + 0.025, 0.213)], {
              part: GOODS.barrels,
              kind: KIND.metal,
              colour: '#4c4a46',
              seg: 10,
              along: [0, 1, 0],
              upTo: 0,
            });
        }
  }

  // Kisten met een band in de kleur van de grondstof
  stack([0.52 * g, 0.42 * g, 0.56 * g], 0.02, ([x, y, z], n) => {
    const shift = 0.012 * uneven(n);
    b.box([x + shift, y, z], [0.5 * g, 0.41 * g, 0.54 * g], {
      part: GOODS.crates,
      kind: KIND.paint,
      colour: '#c9c6bb',
      bevel: 0.05,
    });
    b.box([x + shift, y + 0.04, z], [0.5 * g + 0.012, 0.13 * g, 0.54 * g + 0.012], {
      part: GOODS.crates,
      kind: KIND.paint,
      tint: TINT.clothA,
      bevel: 0,
    });
  });
}
