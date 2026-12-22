// Dorpelingen lopen om elkaar heen: wie onderweg iemand tegenkomt, stapt een klein stukje naar rechts.
//
// Wie werkt of stilstaat, houdt zijn plek; en een soldaat loopt gewoon door. Zo blijft het simpel en snel.
import type { Villager } from '../types';
import { H, W } from '../config';
import { PASSING_ROOM, PASSING_STEP } from '../data/work';
import { bmap, walkable } from '../world/world';
import { G } from './state';

// Wie er rondloopt, per tegel aan elkaar geregen: first = de eerste op die tegel, next = wie daarna komt.
// Zo kijkt iedereen alleen naar wie er vlakbij is.
let first = new Int32Array(0);
const people: Villager[] = [],
  tiles: number[] = [],
  next: number[] = [];

/** Laat elke dorpeling die loopt een beetje opzij gaan voor wie hij tegenkomt (één keer per speltik). */
export function passEachOther(): void {
  if (first.length !== W * H) first = new Int32Array(W * H);
  people.length = 0;
  for (const p of G.players) if (!p.over) for (const v of p.vs) if (!v.hidden) add(v);
  for (let k = 0; k < people.length; k++) if (people[k].state === 'walk') stepAside(people[k], tiles[k]);
  for (let k = 0; k < people.length; k++) first[tiles[k]] = 0;
}
function add(v: Villager): void {
  const x = Math.min(W - 2, Math.max(1, v.x | 0)),
    y = Math.min(H - 2, Math.max(1, v.y | 0)),
    tile = y * W + x,
    k = people.push(v); // (het nummer plus één: 0 betekent dat er niemand is)
  tiles[k - 1] = tile;
  next[k - 1] = first[tile];
  first[tile] = k;
}

function stepAside(v: Villager, tile: number): void {
  let awayX = 0,
    awayY = 0;
  for (let row = -W; row <= W; row += W)
    for (let near = tile + row - 1; near <= tile + row + 1; near++)
      for (let k = first[near]; k; k = next[k - 1]) {
        const other = people[k - 1],
          dx = v.x - other.x,
          dy = v.y - other.y;
        if (other === v || Math.abs(dx) >= PASSING_ROOM || Math.abs(dy) >= PASSING_ROOM) continue;
        const d = Math.hypot(dx, dy);
        if (d >= PASSING_ROOM) continue;
        // (staan ze precies op elkaar, dan gaat ieder een eigen kant op)
        const close = (1 - d / PASSING_ROOM) / (d || 1);
        awayX += (d ? dx : Math.cos(v.id * 2.4)) * close;
        awayY += (d ? dy : Math.sin(v.id * 2.4)) * close;
      }
  const push = Math.hypot(awayX, awayY);
  if (push < 0.01) return;
  // Vooral opzij, en maar een klein beetje achteruit: anders blijven ze tegen elkaar aan lopen
  const step = (Math.min(1, push * 3) * PASSING_STEP) / push,
    x = v.x + (awayY + awayX * 0.4) * step,
    y = v.y + (-awayX + awayY * 0.4) * step;
  if (!isStreet(x, y)) return;
  v.x = x;
  v.y = y;
}
/** Kun je hier lopen, buiten de gebouwen? */
const isStreet = (x: number, y: number): boolean => walkable(x | 0, y | 0) && !bmap[(y | 0) * W + (x | 0)];
