// Bouwt de vormen van figuren: ronde, doorlopende buizen langs armen, benen en romp, in drie maten van detail.
import { add, cross, scale, square, sub, unit, type V3 } from './vec';

/** Soort materiaal per hoekpunt: bepaalt de glans en het fijne patroon (zie look.ts). */
export const KIND = {
  skin: 0,
  face: 1,
  hair: 2,
  cloth: 3,
  leather: 4,
  fur: 5,
  metal: 6,
  mail: 7,
  wood: 8,
  stone: 9,
  paint: 10,
  glow: 11,
  rubber: 12,
  glass: 13,
  straw: 14,
  /** Rupsband: het patroon schuift mee met de afgelegde weg. */
  track: 15,
  /** Gestreepte stof (een matrozenhemd) en camouflagestof. */
  stripes: 16,
  camo: 17,
  /** Korte vacht (paard, os) en een bonte vacht met witte vlekken. */
  coat: 18,
  pied: 19,
  /** De huid van een draak, en het dunne vlies van zijn vleugels. */
  scales: 20,
  wing: 21,
  /** Een hoop munten, en een geslepen edelsteen. */
  coins: 22,
  gem: 23,
  /** Een spookschip: oude planken, en doek vol gaten (zie `worn`). */
  spook: 24,
  shroud: 25,
  /** Een oude boom: schors van de stam, schors van een wortel, en een kruin van ver. */
  bark: 26,
  root: 27,
  leaves: 28,
} as const;
/** Welke kleur van het figuur zelf dit deel krijgt (de rest heeft een vaste kleur). */
export const TINT = { none: 0, clothA: 1, clothB: 2, hair: 3, skin: 4, team: 5 } as const;

/** Detail: 0 = dichtbij, 1 = gewoon, 2 = ver weg (ook voor de schaduw). */
export type Lod = 0 | 1 | 2;

/** Eén ring van een buis. */
export interface Ring {
  at: V3;
  /** Halve breedte (opzij), en halve diepte naar voren en naar achteren (standaard gelijk aan voren). */
  w: number;
  f: number;
  b?: number;
  /** Aan welk bot (of welke twee, met het aandeel van het eerste) deze ring vastzit. */
  bone?: number;
  bone2?: number;
  share?: number;
  /** Lichter of donkerder (1 = gewoon). */
  shade?: number;
  colour?: string;
  /** Alleen dichtbij (0) of ook gewoon (1) te zien; zonder: altijd. */
  upTo?: Lod;
  /** Harde rand: het licht verspringt hier in plaats van zacht over te lopen. */
  crease?: boolean;
}
/** De botten van een hoekpunt: eerste, tweede, en het aandeel van het eerste. */
export type Weights = [number, number, number];
export interface TubeLook {
  /** Aantal vlakken rondom bij dichtbij; verder weg vanzelf minder. */
  seg?: number;
  colour?: string;
  kind?: number;
  tint?: number;
  /** Nummer van het losse deel (0 = altijd te zien, zie parts in het figuur). */
  part?: number;
  /** Welke kant de voorkant van de ringen is (standaard vooruit). */
  front?: V3;
  /** Vaste richting van de ringen (bijv. recht omhoog voor de romp); zonder: langs de buis. */
  along?: V3;
  /** Hoekig in plaats van rond: 2 = ellips, 3 = afgerond vierkant, 5 = bijna vierkant. */
  square?: number;
  /** Dicht aan begin of eind: zacht (loopt rond) of hard (vlakke deksel). */
  capStart?: 'soft' | 'hard';
  capEnd?: 'soft' | 'hard';
  /** Alleen dichtbij (0) of ook gewoon (1). */
  upTo?: Lod;
  /** Bot van alle ringen die er zelf geen noemen. */
  bone?: number;
  /** Eigen botten per hoekpunt (hoek in graden: 0 = links, 90 = voor, 180 = rechts, 270 = achter). */
  weights?: (angle: number, ring: number) => Weights;
  /** Eigen kleur of tint per hoekpunt: een kleur (als tekst of drie getallen), of een getal (lichter of donkerder). */
  dye?: (angle: number, ring: number) => string | V3 | number | null;
  /** Vorm per hoekpunt: maal hoeveel de straal wordt (plooien). */
  fold?: (angle: number, ring: number) => number;
  /** Beide kanten zichtbaar (dunne dingen zoals een mantel). */
  twoSided?: boolean;
  /** Maar een deel van de cirkel: van en tot hoek in graden (een open jas of mantel). */
  arc?: [number, number];
  /** Hoort bij de koepel van een voertuig: draait mee naar het doel, om dit punt (meters voor het midden). */
  turret?: number;
}

type RGB = [number, number, number];
const parsed = new Map<string, RGB>();
/** '#rrggbb' naar drie getallen van 0 tot 1. */
export function rgb(hex: string): RGB {
  let c = parsed.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    parsed.set(hex, c);
  }
  return c;
}

/** De kleur die `dye` koos, als het een kleur is. */
const dyed = (dye: string | V3 | number | null): RGB | null =>
  typeof dye === 'string' ? rgb(dye) : Array.isArray(dye) ? dye : null;

/** De kant-en-klare vorm: rijen getallen per hoekpunt, plus de driehoeken. */
export interface FigureShape {
  positions: Float32Array;
  normals: Float32Array;
  colours: Float32Array;
  /** Per hoekpunt: bot 1, bot 2, aandeel van bot 1 (0..255), nummer van het losse deel. */
  bones: Uint8Array;
  /** Per hoekpunt: soort materiaal, welke eigen kleur, hoort bij de koepel, en om welk punt die draait. */
  looks: Uint8Array;
  index: Uint32Array;
}

/** Bouwt één figuur of voorwerp op, in één maat van detail. */
export class ShapeBuilder {
  private pos: number[] = [];
  private col: number[] = [];
  private bone: number[] = [];
  private look: number[] = [];
  private index: number[] = [];
  /** Hoekpunten die precies op elkaar liggen maar een eigen lichtrichting houden (harde randen). */
  constructor(readonly lod: Lod) {}

  /** Zoveel vlakken rondom bij dit detail. */
  sides(near: number): number {
    if (this.lod === 0) return near;
    return Math.max(3, Math.round(near * (this.lod === 1 ? 0.6 : 0.4)));
  }

  private vertex(p: V3, colour: RGB, shade: number, w: Weights, look: TubeLook, worn = 0): number {
    this.pos.push(p[0], p[1], p[2]);
    this.col.push(colour[0] * shade, colour[1] * shade, colour[2] * shade);
    this.bone.push(w[0], w[1], Math.round(w[2] * 255), look.part ?? 0);
    const turret = look.turret;
    this.look.push(
      look.kind ?? KIND.cloth,
      look.tint ?? TINT.none,
      turret === undefined ? 0 : 1,
      turret === undefined ? Math.round(worn * 255) : Math.round(turret * 20) + 128,
    );
    return this.pos.length / 3 - 1;
  }

  /** Een buis door een rij ringen. Hiermee maken we bijna alles: romp, mouwen, hoeden, stelen, wielen. */
  tube(all: Ring[], look: TubeLook): this {
    if (look.upTo !== undefined && this.lod > look.upTo) return this;
    const rings = all.filter(r => r.upTo === undefined || this.lod <= r.upTo);
    if (rings.length < 2) return this;
    const [from, to] = look.arc ?? [0, 360],
      closed = to - from >= 360,
      seg = Math.max(closed ? 3 : 1, this.sides(look.seg ?? 8)),
      columns = closed ? seg : seg + 1,
      power = 2 / (look.square ?? 2),
      base = rgb(look.colour ?? '#ffffff');
    // Per ring een of twee rijen hoekpunten (twee bij een harde rand): [rij voor de band ervoor, rij erna]
    const rows: [number[], number[]][] = [];
    rings.forEach((ring, i) => {
      const prev = rings[Math.max(0, i - 1)].at,
        next = rings[Math.min(rings.length - 1, i + 1)].at,
        n = look.along ?? unit(sub(next, prev)),
        v = square(look.front ?? [0, 0, 1], n, [0, 1, 0]),
        u = cross(n, v);
      const makeRow = () => {
        const row: number[] = [];
        for (let k = 0; k < columns; k++) {
          const angle = from + ((to - from) * k) / seg,
            rad = (angle * Math.PI) / 180,
            c = Math.cos(rad),
            s = Math.sin(rad),
            fold = look.fold ? look.fold(angle, i) : 1,
            x = Math.sign(c) * Math.pow(Math.abs(c), power) * ring.w * fold,
            z = Math.sign(s) * Math.pow(Math.abs(s), power) * (s > 0 ? ring.f : (ring.b ?? ring.f)) * fold,
            at = add(ring.at, add(scale(u, x), scale(v, z)));
          const dye = look.dye ? look.dye(angle, i) : null,
            colour = dyed(dye) ?? (ring.colour ? rgb(ring.colour) : base),
            shade = (ring.shade ?? 1) * (typeof dye === 'number' ? dye : 1);
          const first = ring.bone ?? look.bone ?? 0;
          const w: Weights = look.weights
            ? look.weights(angle, i)
            : [first, ring.bone2 ?? first, ring.bone2 === undefined ? 1 : (ring.share ?? 0.5)];
          row.push(this.vertex(at, colour, shade, w, look));
        }
        return row;
      };
      const row = makeRow();
      rows.push([row, ring.crease ? makeRow() : row]);
    });
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i][1],
        b = rows[i + 1][0];
      for (let k = 0; k < seg; k++) {
        const k2 = closed ? (k + 1) % seg : k + 1;
        this.quad(a[k], b[k], b[k2], a[k2]);
        if (look.twoSided) this.backQuad(a[k], b[k], b[k2], a[k2]);
      }
    }
    if (look.capStart && closed) this.cap(rows[0][0], rings[0], look.capStart, true);
    if (look.capEnd && closed)
      this.cap(rows[rows.length - 1][1], rings[rings.length - 1], look.capEnd, false);
    return this;
  }

  /**
   * Een schil door eigen punten: rijen van onder naar boven, elke rij loopt rond (hoek 0 = links, 90 = voor).
   * Voor dingen waarvan de rand niet recht loopt, zoals haar en mutsen.
   */
  grid(
    points: V3[][],
    look: TubeLook & {
      angles?: number[];
      closed?: boolean;
      /** Hoe versleten het doek is op elk punt (0 = heel, 1 = aan flarden). */
      worn?: (angle: number, row: number) => number;
    },
  ): this {
    if (look.upTo !== undefined && this.lod > look.upTo) return this;
    const base = rgb(look.colour ?? '#ffffff'),
      bone = look.bone ?? 0,
      closed = look.closed ?? true;
    const rows = points.map((row, i) =>
      row.map((p, k) => {
        const angle = look.angles ? look.angles[k] : (360 * k) / row.length,
          dye = look.dye ? look.dye(angle, i) : null;
        return this.vertex(
          p,
          dyed(dye) ?? base,
          typeof dye === 'number' ? dye : 1,
          look.weights ? look.weights(angle, i) : [bone, bone, 1],
          look,
          look.worn?.(angle, i),
        );
      }),
    );
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i],
        b = rows[i + 1],
        seg = closed ? a.length : a.length - 1;
      for (let k = 0; k < seg; k++) {
        const k2 = (k + 1) % a.length;
        this.quad(a[k], b[k], b[k2], a[k2]);
      }
    }
    if (!look.twoSided) return this;
    // De achterkant: dezelfde vorm nog eens, met zijn eigen lichtrichting
    const behind = rows.map(row => row.map(i => this.copy(i)));
    for (let i = 0; i + 1 < behind.length; i++) {
      const a = behind[i],
        b = behind[i + 1],
        seg = closed ? a.length : a.length - 1;
      for (let k = 0; k < seg; k++) {
        const k2 = (k + 1) % a.length;
        this.quad(a[k], a[k2], b[k2], b[k]);
      }
    }
    return this;
  }

  private quad(a: number, b: number, c: number, d: number): void {
    // (een punt waar een ring samenknijpt geeft een lege driehoek: die slaan we over)
    if (!this.same(a, b) && !this.same(b, d) && !this.same(a, d)) this.index.push(a, b, d);
    if (!this.same(b, c) && !this.same(c, d) && !this.same(b, d)) this.index.push(b, c, d);
  }
  private same(a: number, b: number): boolean {
    const p = this.pos;
    return (
      Math.abs(p[a * 3] - p[b * 3]) +
        Math.abs(p[a * 3 + 1] - p[b * 3 + 1]) +
        Math.abs(p[a * 3 + 2] - p[b * 3 + 2]) <
      1e-6
    );
  }
  /** Een kopie van een hoekpunt (zelfde plek, eigen lichtrichting). */
  private copy(i: number): number {
    for (let k = 0; k < 3; k++) {
      this.pos.push(this.pos[i * 3 + k]);
      this.col.push(this.col[i * 3 + k]);
    }
    for (let k = 0; k < 4; k++) {
      this.bone.push(this.bone[i * 4 + k]);
      this.look.push(this.look[i * 4 + k]);
    }
    return this.pos.length / 3 - 1;
  }
  private backQuad(a: number, b: number, c: number, d: number): void {
    const [a2, b2, c2, d2] = [a, b, c, d].map(i => this.copy(i));
    this.index.push(a2, d2, b2, b2, d2, c2);
  }
  private cap(row: number[], ring: Ring, how: 'soft' | 'hard', start: boolean): void {
    const edge = how === 'hard' ? row.map(i => this.copy(i)) : row;
    // (het midden van het deksel krijgt de botten van de ring zelf)
    const centre = this.copy(row[0]);
    this.pos[centre * 3] = ring.at[0];
    this.pos[centre * 3 + 1] = ring.at[1];
    this.pos[centre * 3 + 2] = ring.at[2];
    for (let k = 0; k < edge.length; k++) {
      const a = edge[k],
        b = edge[(k + 1) % edge.length];
      if (this.same(a, b)) continue;
      if (start) this.index.push(centre, a, b);
      else this.index.push(centre, b, a);
    }
  }

  /**
   * Een blok met schuine randjes (dat oogt echter dan een scherp blok). `size` = hele maten [breed, hoog, diep],
   * `turn` = de drie assen van het blok als het schuin staat.
   */
  box(at: V3, size: V3, look: TubeLook & { bevel?: number; up?: V3; face?: V3 }): this {
    if (look.upTo !== undefined && this.lod > look.upTo) return this;
    const y = unit(look.up ?? [0, 1, 0]),
      z = square(look.face ?? [0, 0, 1], y),
      x = cross(y, z);
    const [hx, hy, hz] = scale(size, 0.5),
      bevel = this.lod === 0 ? Math.min(look.bevel ?? 0.12, 0.45) * Math.min(hx, hy, hz) * 2 : 0;
    const at3 = (a: number, b: number, c: number): V3 =>
      add(at, add(scale(x, a), add(scale(y, b), scale(z, c))));
    const colour = rgb(look.colour ?? '#ffffff'),
      bone = look.bone ?? 0,
      weights: Weights = [bone, bone, 1];
    const face = (corners: V3[]) => {
      const ids = corners.map(p => this.vertex(p, colour, 1, weights, look));
      for (let k = 2; k < ids.length; k++) this.index.push(ids[0], ids[k - 1], ids[k]);
    };
    const S = [-1, 1];
    // Zes grote vlakken
    for (const s of S) {
      const e = bevel;
      const fx = s * hx,
        fy = s * hy,
        fz = s * hz;
      const order = <T>(list: T[]): T[] => (s > 0 ? list : [...list].reverse());
      face(
        order([
          at3(fx, -hy + e, -hz + e),
          at3(fx, hy - e, -hz + e),
          at3(fx, hy - e, hz - e),
          at3(fx, -hy + e, hz - e),
        ]),
      );
      face(
        order([
          at3(-hx + e, fy, -hz + e),
          at3(-hx + e, fy, hz - e),
          at3(hx - e, fy, hz - e),
          at3(hx - e, fy, -hz + e),
        ]),
      );
      face(
        order([
          at3(-hx + e, -hy + e, fz),
          at3(hx - e, -hy + e, fz),
          at3(hx - e, hy - e, fz),
          at3(-hx + e, hy - e, fz),
        ]),
      );
    }
    if (!bevel) return this;
    // Twaalf schuine randen en acht hoekjes
    const e = bevel;
    const outward = (corners: V3[]) => {
      const n = cross(sub(corners[1], corners[0]), sub(corners[2], corners[0]));
      const middle = scale(
        corners.reduce((sum, p) => add(sum, p), [0, 0, 0] as V3),
        1 / corners.length,
      );
      const away = sub(middle, at);
      face(n[0] * away[0] + n[1] * away[1] + n[2] * away[2] >= 0 ? corners : [...corners].reverse());
    };
    for (const a of S)
      for (const b of S) {
        outward([
          at3(a * hx, b * (hy - e), -hz + e),
          at3(a * hx, b * (hy - e), hz - e),
          at3(a * (hx - e), b * hy, hz - e),
          at3(a * (hx - e), b * hy, -hz + e),
        ]);
        outward([
          at3(a * hx, -hy + e, b * (hz - e)),
          at3(a * hx, hy - e, b * (hz - e)),
          at3(a * (hx - e), hy - e, b * hz),
          at3(a * (hx - e), -hy + e, b * hz),
        ]);
        outward([
          at3(-hx + e, a * hy, b * (hz - e)),
          at3(hx - e, a * hy, b * (hz - e)),
          at3(hx - e, a * (hy - e), b * hz),
          at3(-hx + e, a * (hy - e), b * hz),
        ]);
        for (const c of S)
          outward([
            at3(a * hx, b * (hy - e), c * (hz - e)),
            at3(a * (hx - e), b * hy, c * (hz - e)),
            at3(a * (hx - e), b * (hy - e), c * hz),
          ]);
      }
    return this;
  }

  /** Een (platgedrukte) bol: `r` = halve maten [breed, hoog, diep]. */
  ball(at: V3, r: V3, look: TubeLook & { rows?: number; from?: number; to?: number }): this {
    const rows = this.lod === 0 ? (look.rows ?? 5) : this.lod === 1 ? 4 : 3,
      lo = look.from ?? -90,
      hi = look.to ?? 90;
    const rings: Ring[] = [];
    for (let i = 0; i <= rows; i++) {
      const a = ((lo + ((hi - lo) * i) / rows) * Math.PI) / 180,
        c = Math.max(0.0001, Math.cos(a));
      rings.push({ at: [at[0], at[1] + Math.sin(a) * r[1], at[2]], w: r[0] * c, f: r[2] * c });
    }
    return this.tube(rings, { along: [0, 1, 0], ...look });
  }

  /** Een rechte steel of staaf van a naar b, met dikte r (aan het eind r2). */
  rod(a: V3, b: V3, r: number, look: TubeLook & { r2?: number }): this {
    return this.tube(
      [
        { at: a, w: r, f: r },
        { at: b, w: look.r2 ?? r, f: look.r2 ?? r },
      ],
      { seg: 6, capStart: 'hard', capEnd: 'hard', kind: KIND.wood, ...look },
    );
  }

  /** Losse driehoeken met eigen punten (bladen van bijlen en zwaarden). */
  triangles(points: V3[], index: number[], look: TubeLook): this {
    if (look.upTo !== undefined && this.lod > look.upTo) return this;
    const colour = rgb(look.colour ?? '#ffffff'),
      bone = look.bone ?? 0,
      ids = points.map(p => this.vertex(p, colour, 1, [bone, bone, 1], look));
    for (const i of index) this.index.push(ids[i]);
    return this;
  }

  /** Aantal driehoeken tot nu toe (voor tests en de proefpagina). */
  get count(): number {
    return this.index.length / 3;
  }

  /** Klaar: rekent per hoekpunt uit hoe het licht erop valt en geeft de vorm terug. */
  finish(): FigureShape {
    const n = this.pos.length / 3,
      normals = new Float32Array(n * 3),
      p = this.pos;
    for (let t = 0; t < this.index.length; t += 3) {
      const [a, b, c] = [this.index[t] * 3, this.index[t + 1] * 3, this.index[t + 2] * 3];
      const ux = p[b] - p[a],
        uy = p[b + 1] - p[a + 1],
        uz = p[b + 2] - p[a + 2],
        vx = p[c] - p[a],
        vy = p[c + 1] - p[a + 1],
        vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      for (const i of [a, b, c]) {
        normals[i] += nx;
        normals[i + 1] += ny;
        normals[i + 2] += nz;
      }
    }
    for (let i = 0; i < n * 3; i += 3) {
      const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
      normals[i] /= len;
      normals[i + 1] /= len;
      normals[i + 2] /= len;
    }
    return {
      positions: new Float32Array(this.pos),
      normals,
      colours: new Float32Array(this.col),
      bones: new Uint8Array(this.bone),
      looks: new Uint8Array(this.look),
      index: new Uint32Array(this.index),
    };
  }
}
