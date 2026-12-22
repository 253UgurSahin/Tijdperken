// Ieder zijn eigen plek: rond een boom of rots, op de akker, langs de muur van een bouwplaats, of naast elkaar op straat.
import type { Building, Villager } from '../types';
import { W } from '../config';
import { B } from '../data/buildings';
import { NODES } from '../data/nodes';
import { ELBOW_ROOM, FROM_WALL, reachFor } from '../data/work';
import { dist } from '../util/math';
import { hash2 } from '../util/random';
import { connected, partsFor } from '../world/reach';
import { bmap, node, walkable } from '../world/world';
import { G } from './state';

/** Een plek om te staan, en welke kant hij dan op kijkt (dezelfde hoek als `face` bij een soldaat). */
export interface Place {
  x: number;
  y: number;
  face?: number;
}

/** Werkt er niemand anders op deze plek, en is er ook niemand naar onderweg? */
function isFree(v: Villager, x: number, y: number): boolean {
  for (const other of G.vs) {
    const spot = other.spot;
    if (!spot || other === v) continue;
    const dx = spot.x - x,
      dy = spot.y - y;
    if (dx * dx + dy * dy < ELBOW_ROOM * ELBOW_ROOM) return false;
  }
  return true;
}
/** Kun je hier staan? (Op eigen land, en niet in een muur, het water of een gebouw.) */
const isOpen = (x: number, y: number): boolean => walkable(x | 0, y | 0) && !bmap[(y | 0) * W + (x | 0)];
const facing = (x: number, y: number, toX: number, toY: number): number => Math.atan2(toX - x, toY - y);

/* ---------- Bij een bron ---------- */

/** Het midden van een boom of rots: die staan nooit precies midden op hun tegel (zie render/nodes.ts). */
function middleOfSource(i: number): { x: number; y: number } {
  const x = i % W,
    y = (i / W) | 0;
  return {
    x: x + 0.5 + (hash2(x, y, 31) - 0.5) * 0.3,
    y: y + 0.5 + (hash2(x, y, 32) - 0.5) * 0.3,
  };
}
/** Eerst de kant waar hij vandaan komt, en dan steeds iets verder om de bron heen. */
const AROUND = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI];

export function placeAtSource(v: Villager, i: number): Place {
  const { x, y } = middleOfSource(i),
    reach = reachFor(NODES[node[i]].k),
    from = Math.atan2(v.y - y, v.x - x);
  const at = (turn: number): Place => {
    const px = x + Math.cos(from + turn) * reach,
      py = y + Math.sin(from + turn) * reach;
    return { x: px, y: py, face: facing(px, py, x, y) };
  };
  const places = AROUND.map(at).filter(p => isOpen(p.x, p.y));
  return places.find(p => isFree(v, p.x, p.y)) ?? places[v.id % Math.max(1, places.length)] ?? at(0);
}

/* ---------- Op de akker ---------- */

/** Een akker is 2 bij 2 tegels: daar passen negen mensen, in drie rijen. */
const ROWS = [0.4, 1, 1.6];
const NEXT_ROW = 0.6;
const placesOnFarm = (b: Building): Place[] =>
  ROWS.flatMap(dx => ROWS.map(dy => ({ x: b.x + dx, y: b.y + dy })));

/** De dichtstbijzijnde vrije plek op akker b. */
export function placeOnFarm(v: Villager, b: Building): Place {
  const far = (p: Place) => dist(v.x, v.y, p.x, p.y),
    free = placesOnFarm(b).filter(p => isFree(v, p.x, p.y));
  return free.sort((p, q) => far(p) - far(q))[0] ?? { x: b.x + 1, y: b.y + 1 };
}
/** Hij is hier klaar: een plek ernaast, één rij verder. (Nooit schuin: dan loopt hij niemand voor de voeten.) */
export function nextFurrow(v: Villager, b: Building): Place {
  const from = v.spot ?? v,
    beside = (p: Place) => Math.abs(Math.abs(p.x - from.x) + Math.abs(p.y - from.y) - NEXT_ROW) < 0.05,
    free = placesOnFarm(b).filter(p => beside(p) && isFree(v, p.x, p.y));
  return free[(Math.random() * free.length) | 0] ?? from;
}

/* ---------- Bij een gebouw ---------- */

/** Een plek langs de muur van gebouw b, of null als daar nergens plaats is. Bouwers verdelen zich om het gebouw. */
export function placeAtBuilding(v: Villager, b: Building): Place | null {
  const { size, wall } = B[b.type],
    perSide = Math.max(1, Math.floor(size / 0.6)),
    parts = partsFor(false),
    here = (v.y | 0) * W + (v.x | 0);
  let best: Place | null = null,
    bestScore = Infinity;
  const consider = (x: number, y: number, face: number) => {
    if (!isOpen(x, y) || !connected(parts, here, (y | 0) * W + (x | 0)) || !isFree(v, x, y)) return;
    let score = dist(v.x, v.y, x, y) + crowdAt(v, x, y);
    if (wall) score += 0.6 * dist(x, y, G.home.x, G.home.y); // aan de kant van het dorp sta je veilig
    if (score >= bestScore) return;
    bestScore = score;
    best = { x, y, face };
  };
  for (let k = 0; k < perSide; k++) {
    const along = ((k + 0.5) / perSide) * size;
    consider(b.x + along, b.y + size + FROM_WALL, Math.PI);
    consider(b.x + along, b.y - FROM_WALL, 0);
    consider(b.x - FROM_WALL, b.y + along, Math.PI / 2);
    consider(b.x + size + FROM_WALL, b.y + along, -Math.PI / 2);
  }
  return best;
}
/** Staan er al mensen vlakbij, dan loopt een bouwer liever een stukje door. */
function crowdAt(v: Villager, x: number, y: number): number {
  let crowd = 0;
  for (const other of G.vs)
    if (other !== v && other.spot && dist(other.spot.x, other.spot.y, x, y) < 1.1) crowd++;
  return crowd;
}

/** Zoveel tegels staan mensen in een kring van elkaar af, en zoveel kringen passen er om een vuur of plein. */
const IN_CIRCLE = 0.7;
const CIRCLES = 4;
/** Een plek in de kring rond gebouw b (een vuur, de markt), met je gezicht ernaartoe. Null als het vol is. */
export function placeAround(v: Villager, b: Building): Place | null {
  const { x, y } = { x: b.x + B[b.type].size / 2, y: b.y + B[b.type].size / 2 },
    from = Math.atan2(v.y - y, v.x - x);
  for (let circle = 0; circle < CIRCLES; circle++) {
    const r = B[b.type].size / 2 + IN_CIRCLE * (circle + 1),
      count = Math.floor((2 * Math.PI * r) / IN_CIRCLE);
    // Eerst aan zijn eigen kant, en dan steeds verder om het vuur heen
    for (let k = 0; k < count; k++) {
      const turn = from + (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * 2 * Math.PI) / count,
        px = x + Math.cos(turn) * r,
        py = y + Math.sin(turn) * r;
      if (isOpen(px, py) && isFree(v, px, py)) return { x: px, y: py, face: facing(px, py, x, y) };
    }
  }
  return null;
}
/** Een vrije plek naast gebouw b, het liefst aan de voorkant. `nth`: zo komt niet iedereen op dezelfde plek uit. */
export function besideDoor(b: Building, nth: number): [number, number] {
  const { size } = B[b.type],
    front: [number, number][] = [],
    back: [number, number][] = [];
  for (let k = 0; k < size; k++) {
    front.push([b.x + k + 0.5, b.y + size + 0.4], [b.x + size + 0.4, b.y + k + 0.5]);
    back.push([b.x - 0.4, b.y + k + 0.5], [b.x + k + 0.5, b.y - 0.4]);
  }
  const free = (spots: [number, number][]) => spots.filter(([x, y]) => isOpen(x, y)),
    open = free(front).length ? free(front) : free(back);
  return open.length ? open[nth % open.length] : [b.x + 0.5, b.y + size + 0.4];
}

/* ---------- Ergens op de kaart ---------- */

/** Vrije plekken rond (x, y) voor n mensen, van binnen naar buiten. */
export function placesAround(x: number, y: number, n: number): Place[] {
  const places: Place[] = isOpen(x, y) ? [{ x, y }] : [];
  for (let ring = 1; places.length < n && ring < 12; ring++) {
    const r = ring * 0.75,
      count = ring * 6;
    for (let k = 0; k < count && places.length < n; k++) {
      const turn = (k / count) * Math.PI * 2 + ring,
        px = x + Math.cos(turn) * r,
        py = y + Math.sin(turn) * r;
      if (isOpen(px, py)) places.push({ x: px, y: py });
    }
  }
  return places;
}
