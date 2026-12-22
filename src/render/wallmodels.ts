// De 3D-modellen van muren en poorten: palissade, stenen muur en beton, die aansluiten op hun buren.
import * as T3 from 'three';
import { crenelAt, stakes, timberFrame } from './furniture';
import { bx, C, darker, detail, flagpole, gr, type Paint, pr } from './kit';

/** De vier kanten waar een muur aan kan sluiten: bit 0 = noord (-z), 1 = oost (+x), 2 = zuid, 3 = west. */
const WALL_SIDES: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/** Loopt de muur hier recht door (en is er dus geen hoekpijler nodig)? */
const straight = (m: number) => m === 5 || m === 10;

/** Eén stuk muur of poort. `m` zegt aan welke kanten de muur doorloopt (zie WALL_SIDES). */
export function makeWall(g: T3.Group, type: string, m: number, age: number) {
  const arms = WALL_SIDES.filter((_, k) => (m >> k) & 1);
  if (type === 'palisade') {
    // Een dichte rij aangepunte boomstammen met een ligger erachter
    const pts: [number, number][] = [[0, 0]];
    for (const [dx, dz] of arms) for (const f of [0.125, 0.25, 0.375, 0.5]) pts.push([dx * f, dz * f]);
    stakes(g, 'muur' + m, pts, 0.7, 0.13);
    for (const [dx, dz] of arms) {
      const u = dx * 0.25 + dz * 0.055,
        v = dz * 0.25 + dx * 0.055;
      bx(g, dx ? 0.5 : 0.03, 0.045, dz ? 0.5 : 0.03, C.woodd, u, 0.46, v);
    }
    return;
  }
  if (type === 'gate') {
    gateHouse(g, !!(m & 5) && !(m & 10), age >= 3);
    return;
  }
  if (type === 'concrete') {
    // Beton met een voet, naden tussen de platen en prikkeldraad op stalen steunen
    bx(g, 0.3, 0.8, 0.3, C.concrete);
    bx(g, 0.34, 0.05, 0.34, darker(C.concrete), 0, 0.78, 0);
    for (const [dx, dz] of arms) {
      bx(g, dx ? 0.5 : 0.2, 0.72, dz ? 0.5 : 0.2, C.concrete, dx * 0.25, 0, dz * 0.25);
      bx(g, dx ? 0.5 : 0.32, 0.14, dz ? 0.5 : 0.32, darker(C.concrete), dx * 0.25, 0, dz * 0.25);
      if (!detail) continue;
      for (const y of [0.78, 0.85])
        bx(g, dx ? 0.5 : 0.008, 0.008, dz ? 0.5 : 0.008, C.dmetal, dx * 0.25, y, dz * 0.25);
      bx(g, 0.02, 0.18, 0.02, C.dmetal, dx * 0.38, 0.7, dz * 0.38);
    }
    return;
  }
  // Stenen muur: een brede voet, een weergang en kantelen; op hoeken en einden een pijler
  const H = 0.66,
    THICK = 0.26;
  if (!straight(m)) {
    bx(g, 0.4, H + 0.12, 0.4, C.stone);
    bx(g, 0.45, 0.06, 0.45, C.ashlar, 0, H + 0.12, 0);
    crenelAt(g, 0.45, 0.45, 0, H + 0.18, 0, C.stone, 2);
  }
  for (const [dx, dz] of arms) {
    const cx = dx * 0.25,
      cz = dz * 0.25;
    bx(g, dx ? 0.5 : THICK, H, dz ? 0.5 : THICK, C.stone, cx, 0, cz);
    if (detail) bx(g, dx ? 0.5 : THICK + 0.06, 0.12, dz ? 0.5 : THICK + 0.06, C.stoned, cx, 0, cz);
    bx(g, dx ? 0.5 : THICK + 0.04, 0.035, dz ? 0.5 : THICK + 0.04, C.ashlar, cx, H, cz);
    // Kantelen aan beide kanten van de weergang
    for (const side of [-1, 1])
      for (const f of [0.13, 0.38])
        bx(
          g,
          dx ? 0.14 : 0.07,
          0.13,
          dz ? 0.14 : 0.07,
          C.stone,
          dx * f + dz * side * (THICK / 2 - 0.02),
          H + 0.03,
          dz * f + dx * side * (THICK / 2 - 0.02),
        );
  }
}

/** De poort: twee torentjes met een dubbele deur ertussen. `across` = de muur loopt van voor naar achter. */
function gateHouse(g: T3.Group, across: boolean, stony: boolean): void {
  const turn = across ? 0 : Math.PI / 2;
  // Een plek in de poort: `u` langs de doorgang (dwars op de muur), `v` langs de muur
  const at = (u: number, v: number): [number, number] => (across ? [v, u] : [u, v]);
  const wall = stony ? C.stone : C.wood,
    H = 0.98;
  for (const e of [-1, 1]) {
    const [x, z] = at(0, e * 0.37);
    bx(g, 0.26, H, 0.26, wall, x, 0, z);
    if (!stony) timberFrame(g, 0.26, H, 0.26, x, 0, z, 1);
    if (stony) {
      bx(g, 0.31, 0.05, 0.31, C.ashlar, x, H, z);
      crenelAt(g, 0.31, 0.31, x, H + 0.05, z, C.stone, 2);
    } else pr(g, 0.36, 0.26, 0.36, C.shingle, x, H, z);
  }
  // Een houten galerij boven de doorgang
  const span = (w: number, h: number, d: number, c: Paint, y: number, out = 0) => {
    const [x, z] = at(out, 0);
    return bx(g, w, h, d, c, x, y, z, turn);
  };
  span(0.5, 0.06, 0.24, C.timber, 0.64);
  span(0.5, 0.2, 0.2, wall, 0.7);
  gableAcross(g, turn, stony);
  // De dubbele deur, met ijzeren banden
  span(0.48, 0.62, 0.05, C.wood, 0);
  span(0.014, 0.62, 0.056, C.dark, 0);
  if (detail) for (const y of [0.14, 0.44]) span(0.46, 0.03, 0.062, C.dmetal, y);
  const [fx, fz] = at(0, 0.37);
  flagpole(g, fx, stony ? H + 0.05 : H + 0.24, fz, 0.42);
}
const gableAcross = (g: T3.Group, turn: number, stony: boolean) =>
  gr(g, 0.5, 0.16, 0.34, stony ? C.slate : C.shingle, 0, 0.9, 0, turn);
