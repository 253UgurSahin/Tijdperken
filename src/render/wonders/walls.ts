// Muren met bogen erin (rond of spits), opgebouwd uit losse vlakken: voor het colosseum, de kathedraal en meer.
import * as T3 from 'three';
import type { Joined } from '../joined';
import { GB, detail, gCyl } from '../kit';

/** Een plek op een muur: opzij, omhoog en naar voren (naar de kijker toe). */
export type OnWall = readonly [number, number, number];

/** De opening van een boog. */
export interface Arch {
  wide: number;
  /** Hoogte van de onderkant (0 = een deur), en de hoogte waar de ronding begint. */
  foot?: number;
  spring: number;
  /** Hoe diep de opening de muur in gaat; achterin is het donker. */
  deep: number;
  /** Een spitsboog, zoals in een kathedraal. */
  pointed?: boolean;
  /** Uit hoeveel stukjes de ronding bestaat. */
  steps?: number;
}

/** Punten langs de rand van een boog, van links naar rechts. */
export function archEdge({ wide, spring, pointed = false, steps = 6 }: Arch): [number, number][] {
  const r = wide / 2;
  return Array.from({ length: steps + 1 }, (_, k): [number, number] => {
    const t = k / steps;
    if (!pointed) {
      const a = Math.PI * (1 - t);
      return [Math.cos(a) * r, spring + Math.sin(a) * r];
    }
    // Een spitsboog bestaat uit twee grotere cirkels, die elk hun midden aan de overkant hebben
    const left = t <= 0.5,
      a = (Math.PI / 3) * (left ? t * 2 : (1 - t) * 2);
    return [(left ? -1 : 1) * (2 * r * Math.cos(a) - r), spring + 2 * r * Math.sin(a)];
  });
}

const p = new T3.Vector3(),
  q = new T3.Vector3(),
  r = new T3.Vector3();
/** Een vlak met vier hoeken in `j`, tegen de klok in gezien vanaf de voorkant. `shade`: 1 = de gewone kleur. */
export function quad(j: Joined, a: OnWall, b: OnWall, c: OnWall, d: OnWall, shade = 1): void {
  // (met de twee diagonalen: dat gaat ook goed als twee hoeken op dezelfde plek liggen)
  q.set(...c).sub(p.set(...a));
  r.set(...d).sub(p.set(...b));
  const way = q.cross(r).normalize().toArray();
  j.triangle([...a, ...b, ...c], way, shade);
  j.triangle([...a, ...c, ...d], way, shade);
}

/** Een stuk muur op een eigen plek en met een eigen richting. Alles wat je erop bouwt, komt als vlakken in `j`. */
export class Wall {
  private readonly cs: number;
  private readonly sn: number;
  constructor(
    private readonly j: Joined,
    private readonly x: number,
    private readonly y: number,
    private readonly z: number,
    ry = 0,
  ) {
    this.cs = Math.cos(ry);
    this.sn = Math.sin(ry);
  }

  /** Waar een plek op de muur in het model ligt. */
  at([u, v, w]: OnWall): [number, number, number] {
    return [this.x + this.cs * u + this.sn * w, this.y + v, this.z - this.sn * u + this.cs * w];
  }
  face(a: OnWall, b: OnWall, c: OnWall, d: OnWall, shade = 1): this {
    quad(this.j, this.at(a), this.at(b), this.at(c), this.at(d), shade);
    return this;
  }
  /** Een plat stuk van (u0, v0) tot (u1, v1), `w` voor de muur. */
  flat(u0: number, v0: number, u1: number, v1: number, w = 0, shade = 1): this {
    return this.face([u0, v0, w], [u1, v0, w], [u1, v1, w], [u0, v1, w], shade);
  }
  /** Een lijst of pilaster: een blok van (u0, v0) tot (u1, v1) dat `out` voor de muur uitsteekt. */
  ledge(u0: number, v0: number, u1: number, v1: number, out: number, shade = 1): this {
    this.flat(u0, v0, u1, v1, out, shade);
    this.face([u0, v1, out], [u1, v1, out], [u1, v1, 0], [u0, v1, 0], shade * 1.05);
    this.face([u0, v0, 0], [u0, v0, out], [u0, v1, out], [u0, v1, 0], shade * 0.95);
    this.face([u1, v0, out], [u1, v0, 0], [u1, v1, 0], [u1, v1, out], shade * 0.95);
    return v0 > 0.001 ? this.face([u0, v0, 0], [u1, v0, 0], [u1, v0, out], [u0, v0, out], shade * 0.6) : this;
  }
  /** Een stuk muur van `wide` bij `high` met een boog erin. `back` is hoe donker het achter de boog is. */
  arched(wide: number, high: number, arch: Arch, back = 0.14): this {
    const half = wide / 2,
      open = arch.wide / 2,
      foot = arch.foot ?? 0,
      deep = -arch.deep,
      edge = archEdge(arch);
    this.flat(-half, 0, -open, high);
    this.flat(open, 0, half, high);
    if (foot > 0) {
      this.flat(-open, 0, open, foot);
      this.face([-open, foot, 0], [open, foot, 0], [open, foot, deep], [-open, foot, deep], 0.8);
    }
    // De zijkanten van de opening
    this.face(
      [-open, foot, 0],
      [-open, foot, deep],
      [-open, arch.spring, deep],
      [-open, arch.spring, 0],
      0.62,
    );
    this.face([open, foot, deep], [open, foot, 0], [open, arch.spring, 0], [open, arch.spring, deep], 0.62);
    if (back > 0) this.flat(-open, foot, open, arch.spring, deep, back);
    for (let k = 1; k < edge.length; k++) {
      const [u0, v0] = edge[k - 1],
        [u1, v1] = edge[k];
      this.face([u0, v0, 0], [u1, v1, 0], [u1, high, 0], [u0, high, 0]); // boven de boog
      this.face([u0, v0, 0], [u0, v0, deep], [u1, v1, deep], [u1, v1, 0], 0.5); // de onderkant van de boog
      if (back > 0)
        this.face([u0, arch.spring, deep], [u1, arch.spring, deep], [u1, v1, deep], [u0, v0, deep], back);
    }
    return this;
  }
}

/** Een vlak dat zichzelf omdraait als het met de verkeerde kant naar `way` kijkt. */
export function quadTowards(
  j: Joined,
  way: OnWall,
  corners: readonly [OnWall, OnWall, OnWall, OnWall],
  shade = 1,
): void {
  const [a, b, c, d] = corners,
    u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]],
    out =
      (u[1] * v[2] - u[2] * v[1]) * way[0] +
      (u[2] * v[0] - u[0] * v[2]) * way[1] +
      (u[0] * v[1] - u[1] * v[0]) * way[2];
  if (out >= 0) quad(j, a, b, c, d, shade);
  else quad(j, d, c, b, a, shade);
}

/**
 * Bouw iets los in een eigen groep, en zet het daarna gedraaid op zijn plek (x, y, z). De onderdelen komen in `g`
 * zelf te staan, zodat ze met de rest van het gebouw kunnen worden samengevoegd.
 */
export function placed(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  ry: number,
  build: (part: T3.Group) => void,
): void {
  const part = new T3.Group();
  build(part);
  part.position.set(x, y, z);
  part.rotation.y = ry;
  part.updateMatrix();
  for (const piece of [...part.children]) {
    piece.updateMatrix();
    piece.applyMatrix4(part.matrix);
    g.add(piece);
  }
}

/** Een pinakel: een slank vierkant torentje met een spits, `s` breed. */
export function pinnacle(j: Joined, x: number, y: number, z: number, s: number, ry = 0): void {
  j.add(GB, x, y, z, s, s * 1.95, s, ry);
  if (detail) j.add(GB, x, y + s * 1.7, z, s * 1.25, s * 0.25, s * 1.25, ry);
  j.add(gCyl(0, Math.SQRT1_2, 4), x, y + s * 1.95, z, s, s * 3.4, s, ry + Math.PI / 4);
}
