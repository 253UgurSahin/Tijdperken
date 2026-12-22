// Het Colosseum: een ovale arena met rijen bogen. Aan de voorkant is de buitenste muur ingestort, zodat je erin kijkt.
import * as T3 from 'three';
import { TAU } from '../../config';
import { hash2 } from '../../util/random';
import { bush } from '../greens';
import { joined, type Joined } from '../joined';
import { C, GB, bx, cy, detail, flagpole, gCyl, mat, mk, painted } from '../kit';
import { Wall, quad, type OnWall } from './walls';

/** De halve lengte en breedte van de ovaal, en de hoogte van één rij bogen. */
const RX = 1.36,
  RZ = 1.12,
  STOREY = 0.29,
  FLOOR = 0.06;
/** De zitplaatsen: de binnenste rij, de buitenste rij, en hoe hoog die liggen. */
const SEATS = { from: 0.47, to: 0.9, low: 0.14, high: 0.86 };
/** De tweede muur, die aan de voorkant nog staat. */
const INNER = 0.83;
const TRAVERTINE = painted('#d2c2a1', C.ashlar),
  WORN = painted('#c0ad8b', C.stone);

/** Een plek op de ovaal: `a` is de richting, `f` hoe ver van het midden (1 = de buitenmuur). */
const ring = (a: number, f: number, y: number): OnWall => [Math.cos(a) * RX * f, y, Math.sin(a) * RZ * f];
/** Hoe ver een plek naar de camera toe ligt: van -1,4 (achter) tot 1,4 (voor). */
const towards = (a: number) => Math.cos(a) + Math.sin(a);
/** Hoeveel rijen bogen er van de buitenmuur nog staan (4 = met de dichte bovenrand). */
function storeys(a: number): number {
  const front = towards(a);
  return front < 0.12 ? 4 : front < 0.42 ? 3 : front < 0.68 ? 2 : front < 0.85 ? 1 : 0;
}

/** Het stuk muur tussen de richtingen a0 en a1, op afstand f: waar het staat, waar het heen kijkt en hoe breed. */
function bay(j: Joined, a0: number, a1: number, f: number, y: number): { wall: Wall; wide: number } {
  const [x0, , z0] = ring(a0, f, 0),
    [x1, , z1] = ring(a1, f, 0),
    wide = Math.hypot(x1 - x0, z1 - z0);
  // (de richting naar buiten staat haaks op de lijn tussen de twee punten)
  const out = Math.atan2((z1 - z0) / wide, -(x1 - x0) / wide);
  return { wall: new Wall(j, (x0 + x1) / 2, y, (z0 + z1) / 2, out), wide };
}

/** De buitenmuur: bogen met halfzuilen ertussen, lijsten erboven en een dichte rand met raampjes bovenop. */
function outerWall(j: Joined, a0: number, a1: number, nr: number): void {
  const mid = (a0 + a1) / 2,
    rows = storeys(mid);
  if (!rows) return;
  for (let row = 0; row < Math.min(3, rows); row++) {
    const { wall, wide } = bay(j, a0, a1, 1, FLOOR + row * STOREY);
    wall.arched(wide, STOREY, { wide: wide * 0.56, spring: 0.13, deep: 0.1, steps: detail ? 6 : 3 });
    if (!detail) continue;
    wall.ledge(-wide / 2 - 0.014, 0.02, -wide / 2 + 0.018, STOREY - 0.05, 0.022, 1.04);
    wall.ledge(-wide / 2 - 0.02, 0, -wide / 2 + 0.024, 0.025, 0.03);
    wall.ledge(-wide / 2, STOREY - 0.05, wide / 2, STOREY - 0.012, 0.034, 1.06);
    if (row) wall.ledge(-wide / 2, 0, wide / 2, 0.03, 0.02);
  }
  if (rows < 4) return;
  // De bovenrand: om en om een raampje, met een afgebrokkelde bovenkant
  const { wall, wide } = bay(j, a0, a1, 1, FLOOR + 3 * STOREY),
    high = 0.25 - (hash2(nr, 3, 4) < 0.3 ? 0.05 : 0);
  wall.flat(-wide / 2, 0, wide / 2, high);
  if (!detail) return;
  wall.ledge(-wide / 2 - 0.01, 0, -wide / 2 + 0.014, high - 0.04, 0.016);
  wall.ledge(-wide / 2, high - 0.035, wide / 2, high, 0.034, 1.06);
  if (nr % 2) wall.flat(-0.024, 0.08, 0.024, 0.14, 0.003, 0.14);
}

/** De bovenkant, de binnenkant en de kapotte uiteinden van de buitenmuur. */
function wallBody(j: Joined, a0: number, a1: number, a2: number): void {
  const height = (a: number) => {
    const rows = storeys(a);
    return rows ? FLOOR + Math.min(3, rows) * STOREY + (rows > 3 ? 0.25 : 0) : 0;
  };
  const top = height((a0 + a1) / 2),
    next = height((a1 + a2) / 2);
  if (top) {
    quad(j, ring(a1, 1, top), ring(a0, 1, top), ring(a0, 0.9, top), ring(a1, 0.9, top), 0.95);
    quad(j, ring(a0, 0.9, 0.3), ring(a1, 0.9, 0.3), ring(a1, 0.9, top), ring(a0, 0.9, top), 0.82);
  }
  // Waar de buren lager zijn, kijk je tegen de afgebroken zijkant van de muur
  if (top > next) quad(j, ring(a1, 1, next), ring(a1, 0.9, next), ring(a1, 0.9, top), ring(a1, 1, top), 0.78);
  if (next > top) quad(j, ring(a1, 0.9, top), ring(a1, 1, top), ring(a1, 1, next), ring(a1, 0.9, next), 0.78);
}

/** De tweede muur, twee rijen hoog, met een versleten bovenkant. */
function innerWall(j: Joined, a0: number, a1: number, nr: number): void {
  if (towards((a0 + a1) / 2) < 0.1) return;
  for (let row = 0; row < 2; row++) {
    const { wall, wide } = bay(j, a0, a1, INNER, FLOOR + row * STOREY);
    wall.arched(wide, STOREY, { wide: wide * 0.58, spring: 0.12, deep: 0.1, steps: detail ? 6 : 3 });
    if (detail) wall.ledge(-wide / 2, STOREY - 0.035, wide / 2, STOREY - 0.01, 0.02, 1.05);
  }
  const top = FLOOR + 2 * STOREY,
    worn = top + hash2(nr, 5, 6) * 0.05;
  const { wall, wide } = bay(j, a0, a1, INNER, top);
  wall.flat(-wide / 2, 0, wide / 2, worn - top);
  quad(j, ring(a1, INNER, worn), ring(a0, INNER, worn), ring(a0, 0.74, worn), ring(a1, 0.74, worn), 0.9);
}

/** De tribune: rijen zitplaatsen die naar buiten toe steeds hoger liggen, met trappen en donkere ingangen. */
function seats(j: Joined, a0: number, a1: number, nr: number): void {
  const ROWS = detail ? 13 : 5,
    front = towards((a0 + a1) / 2) > 0.1,
    stairs = nr % 5 === 0;
  const out = (row: number) => SEATS.from + ((SEATS.to - SEATS.from) * row) / ROWS,
    up = (row: number) => SEATS.low + ((SEATS.high - SEATS.low) * row) / ROWS;
  for (let row = 0; row < ROWS; row++) {
    if (front && out(row + 1) > 0.77) break; // (de bovenste rijen zijn hier ingestort)
    const y = up(row),
      below = row ? up(row - 1) : FLOOR,
      door = detail && nr % 5 === 2 && (row === 4 || row === 9),
      worn = (stairs ? 0.72 : 0.9) + hash2(nr, row, 9) * 0.16;
    quad(
      j,
      ring(a0, out(row), below),
      ring(a1, out(row), below),
      ring(a1, out(row), y),
      ring(a0, out(row), y),
      door ? 0.12 : worn * 0.8,
    );
    quad(
      j,
      ring(a1, out(row + 1), y),
      ring(a0, out(row + 1), y),
      ring(a0, out(row), y),
      ring(a1, out(row), y),
      worn,
    );
  }
}

/** Een parasolden: een kale stam met een plat, breed scherm van naalden. */
function umbrellaPine(g: T3.Object3D, x: number, z: number, h: number): void {
  cy(g, 0.026, h, C.log, x, 0, z, 6, 0.018);
  bush(g, 0.2, x, h, z, C.leafdark, 0.36);
  if (detail) bush(g, 0.13, x + 0.09, h + 0.04, z - 0.05, C.leaf, 0.4);
}

export function colosseum(g: T3.Group): void {
  // Een plein van tegels in twee treden, en gras op de hoeken
  mk(gCyl(1, 1, detail ? 40 : 20), mat(C.cobble), g, 0, 0, 0, 1.49, 0.03, 1.27);
  mk(gCyl(1, 1, detail ? 40 : 20), mat(C.paving), g, 0, 0, 0, 1.43, FLOOR, 1.19);

  const BAYS = detail ? 40 : 20;
  const each = (put: (a0: number, a1: number, nr: number, a2: number) => void) => {
    for (let k = 0; k < BAYS; k++) put((k / BAYS) * TAU, ((k + 1) / BAYS) * TAU, k, ((k + 2) / BAYS) * TAU);
  };
  const outside = joined('colosseum-buiten' + BAYS, j => each((a0, a1, nr) => outerWall(j, a0, a1, nr)));
  mk(outside, mat(TRAVERTINE), g, 0, 0, 0, 1, 1, 1);
  const inside = joined('colosseum-binnen' + BAYS, j =>
    each((a0, a1, nr, a2) => {
      wallBody(j, a0, a1, a2);
      innerWall(j, a0, a1, nr);
      seats(j, a0, a1, nr);
    }),
  );
  mk(inside, mat(WORN), g, 0, 0, 0, 1, 1, 1);

  // De vloer van zand; de helft is open, en daar zie je de gangen waar de dieren wachtten
  mk(gCyl(1, 1, 32), mat(C.soil), g, 0, 0.05, 0, RX * 0.47, 0.012, RZ * 0.47);
  const sand = new T3.CylinderGeometry(1, 1, 1, 18, 1, false, Math.PI * 0.94, Math.PI * 1.12);
  mk(sand, mat(C.sand), g, 0, 0.09, 0, RX * 0.465, 0.07, RZ * 0.465);
  const cells = joined('colosseum-gangen' + (detail ? 1 : 0), j => {
    for (const x of [0.12, 0.22, 0.32, 0.42]) {
      const long = Math.sqrt(1 - (x / (RX * 0.47)) ** 2) * RZ * 0.9;
      j.add(GB, x, FLOOR, 0, 0.022, 0.062, long);
      if (detail) for (let k = -2; k <= 2; k++) j.add(GB, x + 0.05, FLOOR, k * long * 0.2, 0.08, 0.05, 0.016);
    }
  });
  mk(cells, mat(WORN), g, 0, 0, 0, 1, 1, 1);

  // Vaandels op de hoge muur, bomen op de hoeken en brokstukken voor de deur
  const TOP = FLOOR + 3 * STOREY + 0.24;
  for (const a of [Math.PI * 1.02, Math.PI * 1.25, Math.PI * 1.48]) {
    const [x, , z] = ring(a, 0.95, 0);
    flagpole(g, x, TOP, z, 0.42);
  }
  umbrellaPine(g, -1.33, 1.22, 0.62);
  umbrellaPine(g, 1.36, -1.2, 0.7);
  umbrellaPine(g, 1.38, 1.25, 0.5);
  if (!detail) return;
  for (const [x, z, s, turn] of [
    [0.92, 1.18, 0.1, 0.3],
    [1.08, 1.1, 0.07, 1.1],
    [1.22, 0.86, 0.09, 0.7],
    [0.72, 1.24, 0.06, 2],
  ]) {
    bx(g, s * 1.3, s * 0.7, s, TRAVERTINE, x, 0.03, z, turn);
  }
  const drum = cy(g, 0.045, 0.24, TRAVERTINE, 0.5, 0.075, 1.24, 12);
  drum.rotation.set(Math.PI / 2, 0, 1.2);
}
