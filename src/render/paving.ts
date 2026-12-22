// Bestrating rond gebouwen: in oude tijden aangestampte aarde (zie wear.ts), later kinderkopjes en daarna stoeptegels.
import * as T3 from 'three';
import { H, W, onMapSize } from '../config';
import { B } from '../data/buildings';
import { allBuildings } from '../game/players';
import { G } from '../game/state';
import type { Building } from '../types';

/** Vakjes per tegel. */
const RES = 2;
/** Vanaf dit tijdperk liggen er kinderkopjes rond een gebouw, en vanaf dit tijdperk stoeptegels. */
const COBBLES_FROM = 3,
  TILES_FROM = 6;
/** Zo ver (in tegels) steekt de bestrating buiten het gebouw. */
const MARGIN = 0.75;
/** Deze staan gewoon in het gras of op hun eigen ondergrond. */
const UNPAVED = new Set(['farm', 'oilpump', 'campfire', 'lantern', 'streetlamp', 'dragon', 'dutchman']);

const makeMap = () => {
  const t = new T3.DataTexture(new Uint8Array(W * H * RES * RES * 4), W * RES, H * RES, T3.RGBAFormat);
  t.magFilter = t.minFilter = T3.LinearFilter;
  t.needsUpdate = true;
  return t;
};
/** Voor de shader van de grond: rood = kinderkopjes, groen = stoeptegels. */
export const PAVED = { value: makeMap() };
onMapSize(() => {
  PAVED.value.dispose();
  PAVED.value = makeMap();
});

/** Hoort hier bestrating bij? Geeft de plek van het getal in het plaatje (0 of 1), of -1. */
function pavingOf(b: Building): number {
  const d = B[b.type];
  if (!b.done || d.wall || d.road || UNPAVED.has(b.type)) return -1;
  const age = b.type === 'townhall' ? (G.players[b.owner] ?? G).age : d.age;
  return age >= TILES_FROM ? 1 : age >= COBBLES_FROM ? 0 : -1;
}

/** De bestrating op de tegels (x0, y0) tot en met (x1, y1) opnieuw: daar is gebouwd of gesloopt. */
export function rebuildPaving(x0: number, y0: number, x1: number, y1: number): void {
  const cx0 = Math.max(0, x0) * RES,
    cy0 = Math.max(0, y0) * RES,
    cx1 = Math.min(W, x1 + 1) * RES,
    cy1 = Math.min(H, y1 + 1) * RES,
    row = W * RES,
    out = PAVED.value.image.data as unknown as Uint8Array;
  if (cx1 <= cx0 || cy1 <= cy0) return;
  for (let cy = cy0; cy < cy1; cy++) out.fill(0, (cy * row + cx0) * 4, (cy * row + cx1) * 4);
  for (const b of allBuildings()) {
    const kind = pavingOf(b),
      size = B[b.type].size;
    if (kind < 0 || b.x > x1 + 1 || b.y > y1 + 1 || b.x + size < x0 - 1 || b.y + size < y0 - 1) continue;
    const fromX = Math.max(cx0, (b.x - 1) * RES),
      toX = Math.min(cx1, (b.x + size + 1) * RES),
      fromY = Math.max(cy0, (b.y - 1) * RES),
      toY = Math.min(cy1, (b.y + size + 1) * RES);
    for (let cy = fromY; cy < toY; cy++)
      for (let cx = fromX; cx < toX; cx++) {
        // Afstand (in tegels) van het midden van dit vakje tot het gebouw
        const u = (cx + 0.5) / RES,
          v = (cy + 0.5) / RES,
          gap = Math.hypot(Math.max(b.x - u, 0, u - b.x - size), Math.max(b.y - v, 0, v - b.y - size)),
          i = (cy * row + cx) * 4 + kind;
        out[i] = Math.max(out[i], Math.max(0, 1 - gap / MARGIN) * 255);
      }
  }
  PAVED.value.needsUpdate = true;
}

/** Ligt er op deze plek (in tegels) bestrating? Daar groeit geen gras. */
export function isPaved(x: number, y: number): boolean {
  const map = PAVED.value.image.data as unknown as Uint8Array,
    i = (Math.floor(y * RES) * W * RES + Math.floor(x * RES)) * 4;
  return Math.max(map[i], map[i + 1]) > 75;
}
