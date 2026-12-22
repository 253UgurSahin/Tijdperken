// De vormen van echte bomen en struiken: een stam met takken, en een kruin van plukjes blad (platte kaartjes met een foto).
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import { CELL } from './treeatlas';

/*
 * Een kruin bestaat uit een paar bollen (`Lobe`). Op elke bol liggen kaartjes met een pluk blad, elk een beetje scheef, en
 * binnenin zit een donkere kern zodat je er niet doorheen kijkt. Het licht valt op de kaartjes alsof het een ronde kruin
 * is: daardoor zie je volume in plaats van losse plaatjes.
 * Van elke soort zijn er drie versies: van dichtbij (close), gewoon (near) en ver weg (far), elk met minder kaartjes.
 */

/** Wat een stukje van een boom is: hout, blad (valt in de herfst), naalden (blijven) of een bes. */
export const PART = { wood: 0, leaf: 1, needle: 2, berry: 3 } as const;
type Point = readonly [number, number, number];
/** Een bol van de kruin: het midden, en hoe breed en hoe hoog hij is (straal, in tegels). */
interface Lobe {
  at: Point;
  wide: number;
  tall: number;
}
/** Hoe fijn we een boom maken. */
interface Detail {
  /** Kaartjes per hele kruin, en hoeveel groter elk kaartje is. */
  cards: number;
  size: number;
  /** Zijden van de stam (0: geen stam). */
  sides: number;
  branches: boolean;
  /** Donkere kern in hoeveel van de bollen. */
  cores: number;
}
const DETAIL: Record<'close' | 'near' | 'far', Detail> = {
  close: { cards: 92, size: 1, sides: 8, branches: true, cores: 9 },
  near: { cards: 40, size: 1.4, sides: 5, branches: false, cores: 4 },
  far: { cards: 11, size: 2.1, sides: 3, branches: false, cores: 1 },
};
export type TreeDetail = keyof typeof DETAIL;

const UP = new T3.Vector3(0, 1, 0);
const v = (p: Point) => new T3.Vector3(p[0], p[1], p[2]);

/** Verzamelt driehoekjes tot één vorm. */
class Shape {
  private spots: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private info: number[] = [];
  constructor(private seed: number) {}
  private count = 0;
  /** Een vast toevalsgetal (0..1): dezelfde boom ziet er elke keer hetzelfde uit. */
  chance(): number {
    return hash2(this.count++, this.seed, 77);
  }

  private corner(
    p: T3.Vector3,
    n: T3.Vector3,
    u: number,
    w: number,
    cell: number,
    part: number,
    own: number,
    light: number,
  ) {
    this.spots.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.uvs.push(u, w);
    this.info.push(cell, part, own, light);
  }

  /** Een stam of tak: een buis langs een rij punten, bij elk punt zo dik als `thick` zegt. */
  tube(points: Point[], thick: number[], sides: number, cell: number, light = 0.75): void {
    const at = points.map(v);
    const ring = (i: number, k: number) => {
      const along = at[Math.min(i + 1, at.length - 1)]
        .clone()
        .sub(at[Math.max(0, i - 1)])
        .normalize();
      const side = new T3.Vector3(1, 0, 0)
          .addScaledVector(along, -along.x)
          .normalize()
          .applyAxisAngle(along, (k / sides) * TAU),
        spot = at[i].clone().addScaledVector(side, thick[i]);
      return { spot, side };
    };
    for (let i = 0; i < at.length - 1; i++)
      for (let k = 0; k < sides; k++) {
        const a = ring(i, k),
          b = ring(i, k + 1),
          c = ring(i + 1, k + 1),
          d = ring(i + 1, k),
          low = i / (at.length - 1),
          high = (i + 1) / (at.length - 1);
        const put = (q: typeof a, u: number, w: number) =>
          this.corner(q.spot, q.side, u / sides, w, cell, PART.wood, 1, light);
        put(a, k, low);
        put(d, k, high);
        put(b, k + 1, low);
        put(b, k + 1, low);
        put(d, k, high);
        put(c, k + 1, high);
      }
  }

  /** Een vierhoek met een plaatje: hoekpunten linksonder, rechtsonder, rechtsboven en linksboven. */
  private quad(
    corners: T3.Vector3[],
    normalAt: (p: T3.Vector3) => T3.Vector3,
    lightAt: (p: T3.Vector3) => number,
    cell: number,
    part: number,
    own: number,
    uvs: Point[] = [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ): void {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const p = corners[k];
      this.corner(p, normalAt(p), uvs[k][0], uvs[k][1], cell, part, own, lightAt(p));
    }
  }

  /** Een kruin van bollen met plukjes blad erop. */
  crown(lobes: Lobe[], cells: number[], d: Detail, part: number, cardSize: number): void {
    const middle = new T3.Vector3();
    let total = 0,
      bottom = 9,
      top = 0;
    for (const l of lobes) {
      const weight = l.wide * l.wide;
      middle.addScaledVector(v(l.at), weight);
      total += weight;
      bottom = Math.min(bottom, l.at[1] - l.tall);
      top = Math.max(top, l.at[1] + l.tall);
    }
    middle.divideScalar(total);
    const reach = Math.max(...lobes.map(l => v(l.at).sub(middle).length() + l.wide));
    // Onderin en binnenin komt weinig licht: daar is het blad donkerder
    const lightAt = (p: T3.Vector3) => {
      const high = (p.y - bottom) / (top - bottom),
        out = p.distanceTo(middle) / reach;
      return Math.min(1, Math.max(0, 0.12 + high * 0.6 + out * 0.34));
    };
    lobes.slice(0, d.cores).forEach(l => this.core(l, 0.78, part, lightAt));
    lobes.forEach((l, nr) => {
      const n = Math.max(3, Math.round((d.cards * l.wide * l.wide) / total)),
        twist = this.chance() * TAU;
      for (let i = 0; i < n; i++) {
        // Gelijk verdeeld over de bol, maar niet aan de onderkant
        const y = 1 - ((i + 0.5) / n) * 1.55,
          round = Math.sqrt(Math.max(0, 1 - y * y)),
          a = i * 2.39996 + twist,
          out = new T3.Vector3(Math.cos(a) * round, y, Math.sin(a) * round),
          // Sommige plukken steken wat verder uit: zo is de rand van de kruin niet te rond
          far = 0.78 + this.chance() * 0.3,
          spot = v(l.at).add(
            new T3.Vector3(out.x * l.wide, out.y * l.tall, out.z * l.wide).multiplyScalar(far),
          );
        // Elk kaartje staat een beetje scheef
        const face = out
          .clone()
          .add(
            new T3.Vector3(this.chance() - 0.5, this.chance() - 0.5, this.chance() - 0.5).multiplyScalar(1.1),
          )
          .normalize();
        const right = new T3.Vector3()
            .crossVectors(Math.abs(face.y) > 0.95 ? new T3.Vector3(1, 0, 0) : UP, face)
            .normalize()
            .applyAxisAngle(face, this.chance() * TAU),
          up = new T3.Vector3().crossVectors(face, right),
          half = (cardSize * d.size * (0.72 + this.chance() * 0.5)) / 2;
        const corners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([sx, sy]) =>
          spot
            .clone()
            .addScaledVector(right, sx * half)
            .addScaledVector(up, sy * half),
        );
        const normalAt = (p: T3.Vector3) =>
          p.clone().sub(middle).normalize().addScaledVector(out, 0.7).addScaledVector(UP, 0.25).normalize();
        this.quad(corners, normalAt, lightAt, cells[(i + nr) % cells.length], part, this.chance());
      }
    });
  }

  /** De donkere kern van een bol: een hoekige klomp met een dicht bladplaatje. */
  private core(l: Lobe, size: number, part: number, lightAt: (p: T3.Vector3) => number): void {
    const geo = new T3.IcosahedronGeometry(1, 0),
      spots = geo.attributes.position as T3.BufferAttribute,
      own = 0.35 + this.chance() * 0.4, // (de kern verdwijnt als de helft van het blad gevallen is)
      out = new T3.Vector3();
    for (let i = 0; i < spots.count; i++) {
      out.fromBufferAttribute(spots, i).normalize();
      const p = v(l.at).add(
        new T3.Vector3(out.x * l.wide, out.y * l.tall, out.z * l.wide).multiplyScalar(size),
      );
      this.corner(
        p,
        out.clone().addScaledVector(UP, 0.3).normalize(),
        0.5 + out.x * 0.45,
        0.5 + (out.y * 0.6 + out.z * 0.35) * 0.5,
        CELL.dense,
        part,
        own,
        lightAt(p) * 0.72, // (donkerder dan het blad, maar niet zwart: een zwart gat lijkt net een oog)
      );
    }
  }

  /**
   * Een laag sparrentakken rond de stam: elke tak een kaartje dat vanaf de stam naar buiten en omlaag loopt.
   * `droop` is hoeveel het uiteinde lager hangt dan de aanhechting; met `bend` hangt de punt extra door.
   */
  tier(y: number, long: number, droop: number, n: number, light: number, bend: boolean): void {
    const turn = this.chance() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + (this.chance() - 0.5) * 0.5) / n) * TAU,
        out = new T3.Vector3(Math.cos(a), 0, Math.sin(a)),
        side = new T3.Vector3(-Math.sin(a), 0, Math.cos(a)),
        reach = long * (0.86 + this.chance() * 0.28),
        half = reach * 0.46,
        own = this.chance(),
        cell = this.chance() < 0.5 ? CELL.spruceA : CELL.spruceB;
      const spot = (t: number, s: number) => {
        // t: 0 bij de stam, 1 aan de punt. Met een knik erin hangt de punt door.
        const sink = bend ? droop * (t * 0.55 + t * t * 0.45) : droop * t;
        return new T3.Vector3(0, y - sink, 0).addScaledVector(out, reach * t).addScaledVector(side, s * half);
      };
      const normalAt = (p: T3.Vector3) =>
        new T3.Vector3(p.x, 0, p.z)
          .multiplyScalar(0.9 / long)
          .addScaledVector(UP, 0.75)
          .normalize();
      const lightAt = (p: T3.Vector3) => light * (0.42 + 0.58 * Math.min(1, Math.hypot(p.x, p.z) / long));
      const steps = bend ? [0, 0.5, 1] : [0, 1];
      for (let k = 0; k < steps.length - 1; k++) {
        const t0 = steps[k],
          t1 = steps[k + 1];
        this.quad(
          [spot(t0, -1), spot(t0, 1), spot(t1, 1), spot(t1, -1)],
          normalAt,
          lightAt,
          cell,
          PART.needle,
          own,
          [
            [0, t0, 0],
            [1, t0, 0],
            [1, t1, 0],
            [0, t1, 0],
          ],
        );
      }
    }
  }

  /** De donkere kegel in het midden van een spar. */
  cone(bottom: number, top: number, wide: number, sides: number): void {
    for (let k = 0; k < sides; k++) {
      const rim = (i: number) => {
        const a = (i / sides) * TAU;
        return new T3.Vector3(Math.cos(a) * wide, bottom, Math.sin(a) * wide);
      };
      const a = rim(k),
        b = rim(k + 1),
        tip = new T3.Vector3(0, top, 0);
      const put = (p: T3.Vector3, u: number, w: number, light: number) =>
        this.corner(
          p,
          new T3.Vector3(p.x, wide * 0.5, p.z).normalize(),
          u,
          w,
          CELL.dense,
          PART.needle,
          1,
          light,
        );
      put(a, k / sides, 0, 0.05);
      put(tip, (k + 0.5) / sides, 1, 0.4);
      put(b, (k + 1) / sides, 0, 0.05);
    }
  }

  /** Bessen: kleine kraaltjes op de struik. */
  berries(spots: Point[], size: number): void {
    const geo = new T3.OctahedronGeometry(size, 0),
      at = geo.attributes.position as T3.BufferAttribute;
    for (const s of spots)
      for (let i = 0; i < at.count; i++) {
        const out = new T3.Vector3().fromBufferAttribute(at, i),
          n = out.clone().normalize();
        this.corner(out.add(v(s)), n, 0.5, 0.5, CELL.dense, PART.berry, 1, 0.9);
      }
  }

  done(): T3.BufferGeometry {
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(this.spots, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute('leaf', new T3.Float32BufferAttribute(this.info, 4));
    g.computeBoundingSphere();
    return g;
  }
}

const lobe = (x: number, y: number, z: number, wide: number, tall = wide): Lobe => ({
  at: [x, y, z],
  wide,
  tall,
});
/** Een loofboom: een stam die iets krom staat, takken naar de bollen van de kruin, en het blad. */
interface LeafyTree {
  trunk: Point[];
  thick: number[];
  bark: number;
  lobes: Lobe[];
  cells: number[];
  card: number;
  part?: number;
}
function leafy(seed: number, tree: LeafyTree, detail: TreeDetail): T3.BufferGeometry {
  const s = new Shape(seed),
    d = DETAIL[detail];
  if (d.sides) s.tube(tree.trunk, tree.thick, d.sides, tree.bark);
  if (d.branches) {
    // Van halverwege de stam naar het midden van elke bol
    const last = tree.trunk.length - 1,
      from = tree.trunk[last - 1],
      thick = tree.thick[last - 1];
    for (const l of tree.lobes) {
      const [x, y, z] = l.at;
      s.tube(
        [from, [(from[0] + x) / 2, (from[1] + y) / 2 - 0.03, (from[2] + z) / 2], l.at],
        [thick * 0.6, thick * 0.4, thick * 0.14],
        4,
        tree.bark,
        0.5,
      );
    }
  }
  s.crown(tree.lobes, tree.cells, d, tree.part ?? PART.leaf, tree.card);
  return s.done();
}

/** Alleen een kruin, voor een reuzenboom met een eigen stam (zie legends/treecrown.ts). Dit blad valt in de winter niet. */
export function giantCrown(lobes: Lobe[], cards: number, cardSize: number): T3.BufferGeometry {
  const s = new Shape(97);
  s.crown(
    lobes,
    [CELL.oakA, CELL.oakB],
    { cards, size: 1, sides: 0, branches: false, cores: lobes.length },
    PART.needle,
    cardSize,
  );
  return s.done();
}

/** Een spar: lagen takken, van breed onderaan naar smal bovenaan. */
function spruce(seed: number, high: number, wide: number, detail: TreeDetail): T3.BufferGeometry {
  const s = new Shape(seed),
    layers = { close: 10, near: 7, far: 4 }[detail],
    around = { close: 7, near: 6, far: 5 }[detail],
    low = high * 0.13;
  s.tube(
    [
      [0, 0, 0],
      [0, 0.1, 0],
      [0, high * 0.9, 0],
    ],
    [high * 0.045, high * 0.03, 0.008],
    DETAIL[detail].sides,
    CELL.barkPine,
    0.55,
  );
  s.cone(low, high * 0.9, wide * 0.5, detail === 'far' ? 4 : 6);
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1), // 0 = onderaan, 1 = de top
      long = wide * (1.02 - t * 0.8) * (detail === 'far' ? 1.12 : 1);
    s.tier(
      low + (high * 0.95 - low) * (0.1 + t * 0.9),
      long,
      long * (0.62 - t * 0.12),
      t > 0.8 ? 5 : around,
      0.55 + t * 0.45,
      detail === 'close',
    );
  }
  return s.done();
}

const OAK: LeafyTree = {
  trunk: [
    [0, 0, 0],
    [0.01, 0.09, 0.01],
    [0.03, 0.55, -0.02],
    [0, 1.0, 0],
  ],
  thick: [0.15, 0.095, 0.075, 0.03],
  bark: CELL.barkOak,
  lobes: [
    lobe(0, 1.16, 0, 0.44, 0.36),
    lobe(0.32, 0.95, 0.1, 0.31, 0.25),
    lobe(-0.3, 0.98, 0.16, 0.3, 0.25),
    lobe(-0.05, 0.96, -0.33, 0.31, 0.25),
    lobe(0.08, 0.9, 0.34, 0.27, 0.22),
  ],
  cells: [CELL.oakA, CELL.oakB],
  card: 0.4,
};
const OAK_WIDE: LeafyTree = {
  ...OAK,
  trunk: [
    [0, 0, 0],
    [0, 0.1, 0.01],
    [-0.04, 0.5, 0.03],
    [0.02, 0.95, 0],
  ],
  thick: [0.18, 0.11, 0.085, 0.03],
  lobes: [
    lobe(0.04, 1.12, 0.02, 0.45, 0.34),
    lobe(0.42, 0.93, -0.06, 0.32, 0.25),
    lobe(-0.4, 0.95, 0.05, 0.33, 0.26),
    lobe(0.12, 0.9, 0.4, 0.31, 0.24),
    lobe(-0.12, 0.92, -0.38, 0.31, 0.24),
    lobe(-0.18, 1.24, -0.1, 0.27, 0.22),
  ],
};
const BIRCH: LeafyTree = {
  trunk: [
    [0, 0, 0],
    [0.01, 0.08, 0],
    [0.04, 0.7, 0.02],
    [0, 1.45, 0],
  ],
  thick: [0.075, 0.05, 0.036, 0.012],
  bark: CELL.barkBirch,
  lobes: [
    lobe(0.01, 1.3, 0, 0.29, 0.4),
    lobe(0.17, 0.98, 0.08, 0.22, 0.28),
    lobe(-0.16, 1.04, -0.05, 0.22, 0.28),
    lobe(0, 0.92, -0.17, 0.19, 0.23),
  ],
  cells: [CELL.birchA, CELL.birchB],
  card: 0.31,
};
const BIRCH_TALL: LeafyTree = {
  ...BIRCH,
  trunk: [
    [0, 0, 0],
    [0, 0.08, 0.01],
    [-0.05, 0.85, 0.03],
    [0.02, 1.7, 0],
  ],
  lobes: [
    lobe(0.01, 1.56, 0, 0.25, 0.38),
    lobe(-0.15, 1.2, 0.08, 0.23, 0.3),
    lobe(0.16, 1.1, -0.06, 0.22, 0.29),
    lobe(0.02, 1.0, 0.18, 0.18, 0.23),
  ],
};
/** Een populier: smal en hoog, zoals langs Nederlandse wegen en sloten. */
const POPLAR: LeafyTree = {
  trunk: [
    [0, 0, 0],
    [0, 0.09, 0],
    [0.01, 1.0, 0],
    [0, 2.0, 0],
  ],
  thick: [0.1, 0.06, 0.045, 0.012],
  bark: CELL.barkOak,
  lobes: [
    lobe(0, 1.2, 0, 0.29, 0.46),
    lobe(0.02, 1.72, 0.01, 0.23, 0.44),
    lobe(-0.02, 0.76, -0.01, 0.24, 0.34),
  ],
  cells: [CELL.birchA, CELL.birchB],
  card: 0.33,
};
/** Een wilde appelboom: klein en rond. In de lente staat hij in bloei. */
const APPLE: LeafyTree = {
  trunk: [
    [0, 0, 0],
    [0.01, 0.07, 0],
    [0.05, 0.36, 0.03],
    [0, 0.7, 0],
  ],
  thick: [0.09, 0.06, 0.048, 0.02],
  bark: CELL.barkOak,
  lobes: [
    lobe(0, 0.86, 0, 0.35, 0.28),
    lobe(0.24, 0.7, 0.08, 0.24, 0.2),
    lobe(-0.22, 0.72, 0.1, 0.24, 0.2),
    lobe(-0.02, 0.7, -0.24, 0.24, 0.2),
  ],
  cells: [CELL.birchA, CELL.oakB],
  card: 0.33,
};
/** Een grove den: een hoge kale stam met platte schermen van naalden bovenin. */
const PINE: LeafyTree = {
  trunk: [
    [0, 0, 0],
    [0.01, 0.09, 0],
    [0.07, 0.95, 0.03],
    [0, 1.75, 0],
  ],
  thick: [0.12, 0.075, 0.055, 0.02],
  bark: CELL.barkPine,
  lobes: [
    lobe(0.02, 1.76, 0, 0.36, 0.2),
    lobe(0.32, 1.46, 0.06, 0.27, 0.15),
    lobe(-0.28, 1.52, 0.12, 0.27, 0.15),
    lobe(-0.05, 1.4, -0.3, 0.26, 0.15),
  ],
  cells: [CELL.pine],
  card: 0.34,
  part: PART.needle,
};
/** Een bessenstruik: laag bij de grond, vol rode bessen. */
function berryBush(detail: TreeDetail): T3.BufferGeometry {
  const s = new Shape(41),
    d = DETAIL[detail];
  s.crown(
    [
      lobe(0, 0.17, 0, 0.25, 0.2),
      lobe(0.2, 0.12, 0.1, 0.18, 0.15),
      lobe(-0.18, 0.12, -0.08, 0.17, 0.14),
      lobe(0.02, 0.11, -0.2, 0.15, 0.12),
    ],
    [CELL.bush],
    { ...d, cards: Math.round(d.cards * 0.42), cores: Math.min(d.cores, 3) },
    PART.leaf,
    0.27,
  );
  if (detail !== 'far')
    s.berries(
      [
        [0.09, 0.36, 0.07],
        [-0.1, 0.34, 0.06],
        [0.02, 0.37, -0.11],
        [0.26, 0.26, 0.12],
        [0.17, 0.24, 0.24],
        [-0.24, 0.24, -0.04],
        [-0.03, 0.27, 0.22],
        [0.08, 0.22, -0.31],
      ],
      detail === 'close' ? 0.032 : 0.042,
    );
  return s.done();
}

/** De drie versies van elke soort. De namen zijn die van nodeVar in nodes.ts. */
const MAKERS: Record<string, (detail: TreeDetail) => T3.BufferGeometry> = {
  pine: d => spruce(11, 1.75, 0.56, d),
  pineTall: d => spruce(12, 2.15, 0.58, d),
  scots: d => leafy(13, PINE, d),
  birch: d => leafy(14, BIRCH, d),
  birchPair: d => leafy(15, BIRCH_TALL, d),
  poplar: d => leafy(16, POPLAR, d),
  oak: d => leafy(17, OAK, d),
  oakWide: d => leafy(18, OAK_WIDE, d),
  apple: d => leafy(19, APPLE, d),
  bush: berryBush,
};
export const REAL_TREES = Object.keys(MAKERS);

/** De vorm van een soort: van dichtbij (close), gewoon (near) of ver weg (far). */
export const treeShape = (kind: string, detail: TreeDetail): T3.BufferGeometry => MAKERS[kind](detail);
