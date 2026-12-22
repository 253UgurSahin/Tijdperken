// Losse spullen op het erf: kratten, zakken, tonnen, stapels hout en steen, potten, hooi, rotsblokken en hopen.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import { joined } from './joined';
import { C, GB, bx, cy, darker, detail, gCyl, lighter, mat, mk, sp } from './kit';
import { boulder } from './rocks';

const TURNED = new Map<string, T3.BufferGeometry>();
/** Een gedraaide vorm (als een pot op een draaischijf) uit punten [straal, hoogte], van onder naar boven. */
export function turned(
  name: string,
  profile: readonly (readonly [number, number])[],
  sides = 10,
): T3.BufferGeometry {
  const key = name + sides;
  let shape = TURNED.get(key);
  if (!shape) {
    shape = new T3.LatheGeometry(
      profile.map(([r, y]) => new T3.Vector2(r, y)),
      sides,
    );
    TURNED.set(key, shape);
  }
  return shape;
}

/** Een ring van keien: rond een perk, een vuur of de voet van een hut. */
export function stoneRing(g: T3.Object3D, name: string, r: number, count: number, size: number): void {
  if (!detail) count = Math.ceil(count / 2);
  const ring = joined(name + count, j => {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU,
        s = size * (0.8 + hash2(k, count, 61) * 0.45);
      j.add(
        boulder(k % 7, 0),
        Math.cos(a) * r,
        s * 0.25,
        Math.sin(a) * r,
        s,
        s * 0.75,
        s,
        hash2(k, 2, 61) * TAU,
      );
    }
  });
  mk(ring, mat(C.rock), g, 0, 0, 0, 1, 1, 1);
}

/** Een houten krat van s breed, met hoeklatten en een rand. */
export function crate(g: T3.Object3D, x: number, y: number, z: number, s = 0.2, ry = 0.2, tall = 0.85): void {
  bx(g, s, s * tall, s, C.wood, x, y, z, ry);
  if (!detail) return;
  const frame = joined(`krat${tall.toFixed(2)}`, j => {
    const t = 0.09;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        j.add(GB, sx * (0.5 - t / 2 + 0.025), 0, sz * (0.5 - t / 2 + 0.025), t, tall, t);
    for (const y0 of [0, tall - t])
      for (const e of [-1, 1]) {
        j.add(GB, 0, y0, e * (0.5 - t / 2 + 0.03), 0.9, t, t);
        j.add(GB, e * (0.5 - t / 2 + 0.03), y0, 0, t, t, 0.9);
      }
  });
  mk(frame, mat(C.woodd), g, x, y, z, s, s, s, ry);
}

/** Een ton van h hoog, met ijzeren hoepels; `lying` legt hem op zijn kant (met de bodem naar voren). */
export function barrel(g: T3.Object3D, x: number, y: number, z: number, h = 0.26, lying = false): void {
  if (!detail) {
    cy(g, h * 0.4, h, C.wood, x, y, z, 8);
    return;
  }
  const staves = turned('ton', [
    [0, 0.02],
    [0.33, 0.02],
    [0.34, 0],
    [0.41, 0.25],
    [0.43, 0.5],
    [0.41, 0.75],
    [0.34, 1],
    [0.32, 1],
    [0.32, 0.95],
    [0, 0.95],
  ]);
  const hoops = joined('ton-hoepels', j => {
    for (const [at, r] of [
      [0.1, 0.385],
      [0.3, 0.428],
      [0.64, 0.43],
      [0.84, 0.39],
    ])
      j.add(gCyl(1, 1, 10), 0, at, 0, r, 0.055, r);
  });
  for (const [shape, c] of [
    [staves, C.wood],
    [hoops, C.dmetal],
  ] as const) {
    const o = mk(shape, mat(c), g, x, y, z, h, h, h, x * 5);
    if (lying) {
      o.rotation.set(Math.PI / 2, 0, 0);
      o.position.set(x, y + h * 0.43, z - h / 2);
    }
  }
}

/** Een zak graan of meel van s hoog. */
export function sack(g: T3.Object3D, x: number, y: number, z: number, s = 0.18, c: string = C.sack): void {
  if (!detail) {
    sp(g, s * 0.5, c, x, y + s * 0.35, z, 0, 0.8);
    return;
  }
  const shape = turned('zak', [
    [0, 0],
    [0.38, 0.01],
    [0.5, 0.14],
    [0.48, 0.38],
    [0.34, 0.62],
    [0.13, 0.76],
    [0.11, 0.8],
    [0.2, 0.95],
    [0.05, 0.9],
  ]);
  const o = mk(shape, mat(c), g, x, y, z, s, s, s * 0.8, x * 11 + z * 3);
  o.rotation.z = (hash2(x * 100, z * 100, 3) - 0.5) * 0.25;
}

/** Een kruik van gebakken klei, h hoog. */
export function pot(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  h = 0.16,
  c: string = C.earthenware,
): void {
  if (!detail) {
    cy(g, h * 0.36, h, c, x, y, z, 6);
    return;
  }
  const shape = turned('kruik', [
    [0, 0],
    [0.2, 0],
    [0.37, 0.3],
    [0.4, 0.5],
    [0.3, 0.75],
    [0.17, 0.86],
    [0.23, 1],
    [0.15, 0.97],
    [0.1, 0.86],
  ]);
  mk(shape, mat(c), g, x, y, z, h, h, h);
}

/** Een ronde mand met iets erin (`fill`: de kleur van de inhoud). */
export function basket(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  r = 0.09,
  fill: string = '#8f7a3e',
): void {
  cy(g, r * 0.8, r * 1.1, C.wicker, x, y, z, 8, r);
  if (!detail) return;
  const heap = joined('mand-inhoud', j => {
    for (let i = 0; i < 9; i++) {
      const t = i * 2.4,
        out = i ? 0.62 : 0;
      j.add(
        new T3.IcosahedronGeometry(1, 0),
        Math.cos(t) * out * 0.9,
        i ? 0 : 0.25,
        Math.sin(t) * out,
        0.34,
        0.32,
        0.34,
        t,
      );
    }
  });
  mk(heap, mat(fill), g, x, y + r * 1.1, z, r, r, r);
}

/** Een stapel boomstammen van `long` lang, `rows` lagen hoog, met lichte zaagvlakken. (x, z) is het midden. */
export function logs(g: T3.Object3D, x: number, z: number, long = 0.6, rows = 3, r = 0.055, ry = 0): void {
  const each = (put: (y: number, across: number, k: number) => void) => {
    let k = 0;
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < rows - row; i++)
        put(r + row * r * 1.72, (i - (rows - row - 1) / 2) * r * 2.02, k++);
  };
  const name = `${long.toFixed(2)}x${rows}x${r.toFixed(3)}-${detail ? 1 : 0}`,
    sides = detail ? 7 : 5;
  const bark = joined('stam' + name, j =>
    each((y, across, k) => {
      const part = long * (0.92 + hash2(k, rows, 41) * 0.12);
      j.add(
        gCyl(1, 1, sides),
        part / 2,
        y,
        across,
        r * (0.9 + hash2(k, 2, 41) * 0.12),
        part,
        r,
        0,
        0,
        Math.PI / 2,
      );
    }),
  );
  const cut = joined('zaag' + name, j =>
    each((y, across, k) => {
      const part = long * (0.92 + hash2(k, rows, 41) * 0.12) + 0.006;
      j.add(gCyl(1, 1, 7), part / 2, y, across, r * 0.8, part, r * 0.8, 0, 0, Math.PI / 2);
    }),
  );
  mk(bark, mat(C.log), g, x, 0, z, 1, 1, 1, ry);
  if (detail) mk(cut, mat(C.cutwood), g, x, 0, z, 1, 1, 1, ry);
}

/** Een stapel gezaagde planken. */
export function planks(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  long = 0.5,
  layers = 4,
  ry = 0,
): void {
  if (!detail) {
    bx(g, long, layers * 0.026, 0.2, C.cutwood, x, y, z, ry);
    return;
  }
  const shape = joined(`planken${long.toFixed(2)}x${layers}`, j => {
    for (let k = 0; k < layers; k++)
      for (let i = 0; i < 3; i++)
        j.add(GB, (hash2(k, i, 42) - 0.5) * 0.05, k * 0.026, (i - 1) * 0.068, long, 0.021, 0.06);
  });
  mk(shape, mat(C.cutwood), g, x, y, z, 1, 1, 1, ry);
}

/** Een stapeltje gehakte steenblokken. */
export function stones(g: T3.Object3D, x: number, z: number, s = 0.13, rows = 2, ry = 0.15): void {
  const shape = joined(`blokken${rows}`, j => {
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < rows + 1 - row; i++)
        j.add(
          GB,
          (i - (rows - row) / 2) * 1.5 + (hash2(i, row, 43) - 0.5) * 0.15,
          row * 0.86,
          (hash2(i, row, 44) - 0.5) * 0.25,
          1.42,
          0.84,
          1,
          (hash2(i, row, 45) - 0.5) * 0.2,
        );
  });
  mk(shape, mat(C.ashlar), g, x, 0, z, s, s, s, ry);
}

const ROCKS = new Map<string, T3.BufferGeometry>();
/** Een echt rotsblok (zie rocks.ts), half in de grond, met de foto van rots erop. */
export function rock(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy = sx * 0.8,
  sz = sx,
  c: string = C.rock,
): void {
  const seed = Math.abs(Math.round(x * 37 + z * 91 + y * 13)) % 9,
    fine = detail && Math.max(sx, sy, sz) > 0.12 ? 1 : 0,
    key = seed + '-' + fine;
  let shape = ROCKS.get(key);
  if (!shape) {
    // (een kopie zonder "bol" als soort: het plaatje moet per breukvlak recht op de steen liggen)
    shape = new T3.BufferGeometry().copy(boulder(seed + 40, fine));
    ROCKS.set(key, shape);
  }
  mk(shape, mat(c), g, x, y, z, sx, sy, sz, seed);
}

/** Een hoop los spul (kolen, erts, zand) met straal r en h hoog. */
export function heap(
  g: T3.Object3D,
  x: number,
  z: number,
  r: number,
  h: number,
  c: string,
  lumps = 10,
): void {
  const kind = Math.abs(Math.round(x * 13 + z * 29)) % 4;
  const shape = joined(`hoop${kind}-${detail ? 1 : 0}`, j => {
    // Een lage, bobbelige kegel
    const cone = new T3.ConeGeometry(1, 1, detail ? 14 : 8, detail ? 4 : 2).toNonIndexed(),
      p = cone.attributes.position as T3.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i),
        py = p.getY(i) + 0.5,
        pz = p.getZ(i),
        key = Math.round(px * 50) * 7 + Math.round(pz * 50) * 13 + Math.round(py * 50);
      const wide = 1 + (hash2(key, kind, 46) - 0.5) * 0.28;
      p.setXYZ(i, px * wide, py * (0.9 + hash2(key, kind, 47) * 0.2), pz * wide);
    }
    cone.computeVertexNormals();
    j.add(cone, 0, 0, 0);
  });
  mk(shape, mat(c), g, x, 0, z, r, h, r);
  if (!detail || !lumps) return;
  const loose = joined(`brokken${kind}-${lumps}`, j => {
    for (let i = 0; i < lumps; i++) {
      const t = hash2(i, kind, 48) * TAU,
        out = 0.3 + hash2(i, kind, 49) * 0.85,
        s = 0.08 + hash2(i, kind, 50) * 0.1;
      j.add(boulder(i % 5, 0), Math.cos(t) * out, Math.max(0, 1 - out) * 0.95, Math.sin(t) * out, s, s, s, t);
    }
  });
  mk(loose, mat(lighter(c)), g, x, 0, z, r, h, r);
}

/** Een hooiberg of schoof van r breed en h hoog. */
export function haystack(g: T3.Object3D, x: number, z: number, r = 0.16, h = 0.24): void {
  if (!detail) {
    cy(g, r, h, C.hay, x, 0, z, 7, r * 0.35);
    return;
  }
  const shape = turned('hooi', [
    [0, 0],
    [0.92, 0],
    [1, 0.2],
    [0.9, 0.5],
    [0.55, 0.85],
    [0, 1.02],
  ]);
  mk(shape, mat(C.hay), g, x, 0, z, r, h, r);
}

/** Baren metaal op een stapeltje. */
export function ingots(g: T3.Object3D, x: number, z: number, c: string, ry = 0.3): void {
  const shape = joined('baren', j => {
    for (const [i, row] of [
      [-1, 0],
      [0, 0],
      [1, 0],
      [-0.5, 1],
      [0.5, 1],
    ])
      j.add(gCyl(0.55, 0.75, 4), i * 0.075, row * 0.04, 0, 0.055, 0.038, 0.13, Math.PI / 4);
  });
  mk(shape, mat(c), g, x, 0.005, z, 1, 1, 1, ry);
}

/** Een oliedrum (staal), eventueel in een kleur. */
export function drum(g: T3.Object3D, x: number, y: number, z: number, c: string, h = 0.26): void {
  cy(g, h * 0.33, h, c, x, y, z, 10);
  if (!detail) return;
  const rings = joined('drumringen', j => {
    for (const at of [0, 0.32, 0.65, 0.96]) j.add(gCyl(1, 1, 10), 0, at, 0, 0.35, 0.04, 0.35);
  });
  mk(rings, mat(darker(c)), g, x, y, z, h, h, h);
}

/** Een houten hek langs de punten (x, z), met een paal op elk punt en twee liggers. */
export function railFence(
  g: T3.Object3D,
  name: string,
  points: readonly (readonly [number, number])[],
  h = 0.24,
  postColour: string = C.woodd,
  railColour: string = C.wood,
): void {
  const thick = detail ? 0.036 : 0.05;
  const posts = joined(`paal-${name}-${detail ? 1 : 0}`, j => {
    points.forEach(([x, z], i) =>
      j.add(GB, x, 0, z, thick, h * (0.96 + hash2(i, 1, 51) * 0.12), thick, hash2(i, 2, 51) * 0.5),
    );
  });
  const rails = joined(`ligger-${name}-${detail ? 1 : 0}`, j => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, z0] = points[i],
        [x1, z1] = points[i + 1],
        long = Math.hypot(x1 - x0, z1 - z0);
      // (een gat in het hek: punten die ver uit elkaar liggen worden niet verbonden)
      if (long > 0.8) continue;
      for (const y of [0.38, 0.78])
        j.add(GB, (x0 + x1) / 2, h * y, (z0 + z1) / 2, 0.018, 0.026, long, Math.atan2(x1 - x0, z1 - z0));
    }
  });
  mk(posts, mat(postColour), g, 0, 0, 0, 1, 1, 1);
  mk(rails, mat(railColour), g, 0, 0, 0, 1, 1, 1);
}

/** Punten rondom een vierkant erf van -r tot r, om de `step` één. `open` laat plekken weg (de ingang). */
export function around(r: number, step: number, open: (x: number, z: number) => boolean): [number, number][] {
  const out: [number, number][] = [],
    n = Math.round((2 * r) / step);
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < n; i++) {
      const u = -r + (2 * r * i) / n;
      const [x, z] = side === 0 ? [u, -r] : side === 1 ? [r, u] : side === 2 ? [-u, r] : [-r, -u];
      if (!open(x, z)) out.push([x, z]);
    }
  return out;
}
