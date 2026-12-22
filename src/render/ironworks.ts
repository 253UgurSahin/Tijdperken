// Onderdelen van fabrieken en werven: schoorstenen, buizen, tanks, zaagtanddaken, spaakwielen en stalen masten.
import * as T3 from 'three';
import { TAU } from '../config';
import { turned } from './goods';
import { joined, type Joined } from './joined';
import { C, GB, WIN, bx, cy, darker, detail, gCyl, gIco, mat, mk, stack, type StackStyle } from './kit';

/** Een plek in de ruimte: [x, y, z]. */
export type Spot = readonly [number, number, number];

let endless: T3.BufferGeometry | undefined;
/** Een dunne balk zonder kopse kanten: voor vakwerk, waar je de uiteinden toch nooit ziet (een derde minder werk). */
export function openBar(): T3.BufferGeometry {
  if (!endless) {
    endless = GB.clone();
    // (een doos heeft zes vlakken van zes nummers: het derde en vierde zijn de boven- en onderkant)
    const all = Array.from(endless.index!.array);
    endless.setIndex([...all.slice(0, 12), ...all.slice(24)]);
  }
  return endless;
}

/** Een balk (of met `shape` een buis) van a naar b, `r` dik. */
export function beam(j: Joined, a: Spot, b: Spot, r: number, shape: T3.BufferGeometry = GB): void {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    long = Math.hypot(dx, dy, dz);
  if (long < 1e-4) return;
  j.add(shape, a[0], a[1], a[2], r, long, r, Math.atan2(dx, dz), Math.acos(dy / long));
}

/** Een buis langs een rij punten, met een bocht op elke hoek. `name` moet uniek zijn voor deze punten. */
export function pipe(g: T3.Object3D, name: string, points: readonly Spot[], r: number, c: string): void {
  const shape = joined(`buis-${name}-${detail ? 1 : 0}`, j => {
    for (let i = 1; i < points.length; i++) {
      beam(j, points[i - 1], points[i], r, gCyl(1, 1, 8));
      if (i < points.length - 1) j.add(gIco(detail ? 2 : 1), ...points[i], r, r, r);
    }
  });
  mk(shape, mat(c), g, 0, 0, 0, 1, 1, 1);
}

/** Balken tussen losse paren punten, samen één onderdeel: een stelling, een brug of een kraan. */
export function beams(
  g: T3.Object3D,
  name: string,
  pairs: readonly (readonly [Spot, Spot])[],
  r: number,
  c: string,
  x = 0,
  y = 0,
  z = 0,
): void {
  const shape = joined('balken-' + name, j => {
    for (const [a, b] of pairs) beam(j, a, b, r);
  });
  mk(shape, mat(c), g, x, y, z, 1, 1, 1);
}

/** Een hoge schoorsteen die naar boven smaller wordt, met ijzeren banden en rook uit de top. */
export function smokestack(
  g: T3.Object3D,
  x: number,
  z: number,
  h: number,
  r: number,
  c: string,
  smoke: StackStyle | null,
): void {
  const foot = h * 0.16,
    top = r * 0.66,
    at = (t: number) => r + (top - r) * t; // de straal op een deel van de hoogte
  bx(g, r * 2.6, foot, r * 2.6, c, x, 0, z);
  bx(g, r * 2.8, 0.035, r * 2.8, C.ashlar, x, foot, z);
  cy(g, r, h - foot, c, x, foot, z, 16, top);
  for (const t of detail ? [0.22, 0.44, 0.66] : [])
    cy(g, at(t) + 0.006, 0.02, C.dmetal, x, foot + (h - foot) * t, z, 16);
  cy(g, top + 0.024, 0.045, C.ashlar, x, h - 0.11, z, 16);
  cy(g, top + 0.012, 0.065, c, x, h - 0.065, z, 16);
  cy(g, top * 0.74, 0.008, C.dark, x, h - 0.004, z, 12);
  if (smoke) stack(g, x, h, z, smoke);
}

/** Een staande tank met een bol dak, banden en een laddertje aan de voorkant. */
export function tank(g: T3.Object3D, x: number, y: number, z: number, r: number, h: number, c: string): void {
  cy(g, r, h, c, x, y, z, 16);
  const roof = turned(
    'tankdak',
    [
      [1.02, 0],
      [1.0, 0.05],
      [0.78, 0.19],
      [0.42, 0.29],
      [0, 0.33],
    ],
    detail ? 16 : 8,
  );
  mk(roof, mat(c), g, x, y + h, z, r, r, r);
  for (const t of detail ? [0.02, 0.36, 0.7] : []) cy(g, r * 1.02, 0.014, darker(c), x, y + h * t, z, 16);
  if (!detail) return;
  const rungs = joined('tankladder' + h.toFixed(2), j => {
    for (const e of [-0.025, 0.025]) j.add(GB, e, 0, 0.012, 0.007, h, 0.007);
    for (let k = 1; k * 0.05 < h; k++) j.add(GB, 0, k * 0.05, 0.012, 0.05, 0.006, 0.006);
  });
  mk(rungs, mat(C.dmetal), g, x + r * 0.5, y, z + r * 0.87, 1, 1, 1, 0.52);
}

/** Een vakwerkmast van staal: vier poten van `foot` naar `top` (halve breedte), met liggers en kruisen. */
export function lattice(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  foot: number,
  top: number,
  h: number,
  floors: number,
  c: string,
  thick = 0.02,
): void {
  const name = `mast${foot.toFixed(2)}-${top.toFixed(2)}-${h.toFixed(2)}-${floors}-${thick}-${detail ? 1 : 0}`;
  const shape = joined(name, j => {
    // Een hoek van de mast op een deel van de hoogte
    const corner = (side: number, t: number): Spot => {
      const w = foot + (top - foot) * t,
        a = (side * Math.PI) / 2 + Math.PI / 4;
      return [Math.sin(a) * w * Math.SQRT2, h * t, Math.cos(a) * w * Math.SQRT2];
    };
    for (let side = 0; side < 4; side++) {
      beam(j, corner(side, 0), corner(side, 1), thick);
      for (let k = 0; k < floors; k++) {
        const low = k / floors,
          high = (k + 1) / floors;
        beam(j, corner(side, high), corner(side + 1, high), thick * 0.7);
        beam(j, corner(side, low), corner(side + 1, high), thick * 0.55);
        if (detail) beam(j, corner(side + 1, low), corner(side, high), thick * 0.55);
      }
    }
  });
  mk(shape, mat(c), g, x, y, z, 1, 1, 1);
}

/** Een hekje van dunne buis langs een rij punten, `h` hoog: voor een bordes of een plat dak. */
export function railing(
  g: T3.Object3D,
  name: string,
  points: readonly (readonly [number, number])[],
  y: number,
  h: number,
  c: string,
): void {
  const shape = joined(`reling-${name}-${detail ? 1 : 0}`, j => {
    for (let i = 0; i < points.length; i++) {
      const [px, pz] = points[i];
      j.add(GB, px, 0, pz, 0.012, h, 0.012);
      if (!i) continue;
      const [ox, oz] = points[i - 1];
      beam(j, [ox, h, oz], [px, h, pz], 0.012);
      if (detail) beam(j, [ox, h * 0.5, oz], [px, h * 0.5, pz], 0.007);
    }
  });
  mk(shape, mat(c), g, 0, y, 0, 1, 1, 1);
}

/** Een zaagtanddak: schuine dakvlakken met een rechte glazen kant ertussen, zoals op een oude fabriek. */
export function sawtooth(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  teeth: number,
  c: string,
): void {
  const step = w / teeth,
    slope = Math.hypot(step, h),
    lean = Math.atan2(h, step);
  for (let k = 0; k < teeth; k++) {
    const left = x - w / 2 + k * step;
    // Het schuine vlak loopt van links omhoog naar rechts; rechts zit het glas (de kant die je ziet)
    const sheet = bx(g, slope + 0.03, 0.03, d + 0.04, c, left + step / 2, y + h / 2, z);
    sheet.rotation.z = lean;
    mk(GB, WIN, g, left + step - 0.012, y + 0.03, z, 0.012, h - 0.05, d * 0.94).castShadow = false;
    bx(g, 0.03, 0.035, d + 0.03, C.dmetal, left + step - 0.01, y, z);
    if (detail)
      for (let i = 1; i < 6; i++)
        bx(g, 0.02, h - 0.03, 0.014, C.dmetal, left + step - 0.006, y + 0.02, z - d / 2 + (d * i) / 6);
    // De driehoek aan de voor- en achterkant
    const side = joined(`zaagtand${step.toFixed(2)}x${h.toFixed(2)}x${d.toFixed(2)}`, j => {
      j.triangle([0, 0, d / 2, step, 0, d / 2, step, h, d / 2], [0, 0, 1]);
      j.triangle([step, 0, -d / 2, 0, 0, -d / 2, step, h, -d / 2], [0, 0, -1]);
    });
    mk(side, mat(C.brick), g, left, y, z, 1, 1, 1);
  }
}

/** Een groot wiel met spaken, rechtop, met de as langs x (of langs z met `turn` = een kwartslag). */
export function spokedWheel(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  c: string,
  turn = 0,
): void {
  if (!detail) {
    // Van ver: een schijf
    const disc = joined('schijfwiel', j => j.add(gCyl(1, 1, 9), -0.08, 0, 0, 1, 0.16, 1, 0, 0, -Math.PI / 2));
    mk(disc, mat(c), g, x, y, z, r, r, r, turn);
    return;
  }
  const shape = joined('spaakwiel', j => {
    const n = 14;
    for (let k = 0; k < n; k++) {
      const t = (k / n) * TAU;
      j.add(GB, 0, -Math.cos(t) * 0.94, Math.sin(t) * 0.94, 0.2, 0.15, (TAU * 0.98) / n, 0, -t);
      if (k % 2 === 0) j.add(GB, 0, 0, 0, 0.1, 0.92, 0.09, 0, t);
    }
    j.add(gCyl(1, 1, 8), -0.16, 0, 0, 0.17, 0.32, 0.17, 0, 0, -Math.PI / 2);
  });
  mk(shape, mat(c), g, x, y, z, r, r, r, turn);
}
