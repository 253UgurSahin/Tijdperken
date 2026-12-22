// Padvinding: hoe dorpelingen en soldaten om obstakels heen lopen (A*-zoekmethode).
import type { Foe, Mobile, Path, Tile, Unit } from '../types';
import { screenRight } from '../core/view';
import { H, W, onMapSize } from '../config';
import { mul } from '../game/bonus';
import { G } from '../game/state';
import { clamp } from '../util/math';
import { connected, partsFor, type Walk } from './reach';
import { blk, bmap, passable, road } from './world';

// Werkgeheugen per tegel (kosten, waar je vandaan kwam, en of een tegel al bekeken is); zo groot als de kaart
let gS = new Float32Array(W * H),
  came = new Int32Array(W * H),
  stp = new Uint32Array(W * H),
  cls = new Uint32Array(W * H);
let stamp = 0;
// De open lijst van het zoeken: een binaire hoop met de laagste kosten (f) bovenaan, met bij elke kosten de tegel (i).
// Twee rijen getallen in plaats van een lijst met paartjes: dat scheelt veel tijd en geheugen. Groeit als het nodig is.
let heapF = new Float64Array(4096),
  heapI = new Int32Array(4096),
  heapN = 0;
function heapPush(f: number, i: number) {
  if (heapN === heapF.length) {
    const biggerF = new Float64Array(heapN * 2),
      biggerI = new Int32Array(heapN * 2);
    biggerF.set(heapF);
    biggerI.set(heapI);
    heapF = biggerF;
    heapI = biggerI;
  }
  let k = heapN++;
  heapF[k] = f;
  heapI[k] = i;
  // Omhoog schuiven zolang de ouder hogere kosten heeft
  while (k > 0) {
    const p = (k - 1) >> 1;
    if (heapF[p] <= heapF[k]) break;
    heapSwap(p, k);
    k = p;
  }
}
/** Haal de tegel met de laagste kosten uit de hoop. */
function heapPop(): number {
  const top = heapI[0];
  heapN--;
  if (heapN) {
    heapF[0] = heapF[heapN];
    heapI[0] = heapI[heapN];
    // Omlaag schuiven zolang een kind lagere kosten heeft
    let k = 0;
    for (;;) {
      const l = 2 * k + 1,
        r = l + 1;
      let m = k;
      if (l < heapN && heapF[l] < heapF[m]) m = l;
      if (r < heapN && heapF[r] < heapF[m]) m = r;
      if (m === k) break;
      heapSwap(m, k);
      k = m;
    }
  }
  return top;
}
function heapSwap(a: number, b: number) {
  const f = heapF[a],
    i = heapI[a];
  heapF[a] = heapF[b];
  heapI[a] = heapI[b];
  heapF[b] = f;
  heapI[b] = i;
}
onMapSize(() => {
  gS = new Float32Array(W * H);
  came = new Int32Array(W * H);
  stp = new Uint32Array(W * H);
  cls = new Uint32Array(W * H);
  stamp = 0;
});
// Hoeveel tegels een gewone zoektocht mag bekijken (gewone kaart: 40000); op een grotere kaart zijn routes langer
const searchLimit = () => Math.round((40000 * W) / 256);

// Zoeken kost rekentijd. Lopen er honderd soldaten tegelijk weg, dan verdelen we het zoeken over een paar speltikken:
// is het genoeg geweest voor deze tik, dan wacht de rest op zijn beurt (dat merk je niet: een tik duurt 1/30 seconde).
const TILES_PER_TICK = 9000;
let searchTime = -1,
  searched = 0;
/** Mag er deze speltik nog een route gezocht worden? */
export function mayFindPath(): boolean {
  if (searchTime !== G.t) {
    searchTime = G.t;
    searched = 0;
  }
  return searched < TILES_PER_TICK;
}
/** Hoeveel tegels er in deze speltik al bekeken zijn (voor de tests). */
export const tilesSearched = (): number => searched;

// Dwars door een gebouw lopen telt als zoveel tegels extra: liever eromheen
const THROUGH_HOUSE = 3;
// Door een muur breken telt als zoveel tegels extra (alleen bij een route dwars door muren, zie wallOnTheWay)
const THROUGH_WALL = 14;
// De acht richtingen: eerst recht, dan schuin
const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1],
  STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1];

/**
 * Zoek een route van (sx, sy) naar (tx, ty), of null als die er niet is. `free` zegt hoe je loopt: alleen in je
 * eigen gebied (false), overal (true), als een vijand (2) of dwars door muren (3), zie Walk in reach.ts.
 * `maxSteps`: zoveel tegels mag het zoeken hoogstens bekijken (lange routes mogen meer).
 */
export function findPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  free: Walk,
  maxSteps = searchLimit(),
): Path | null {
  sx = clamp(sx, 0, W - 1);
  sy = clamp(sy, 0, H - 1);
  tx = clamp(tx, 0, W - 1);
  ty = clamp(ty, 0, H - 1);
  if (sx === tx && sy === ty) return [];
  const start = sy * W + sx,
    goal = ty * W + tx,
    parts = partsFor(free),
    goalClosed = !parts[goal];
  // Naar een muur of poort mag je ook lopen (om hem aan te vallen), maar niet naar water of een berg
  if (goalClosed && (!free || !passable(goal))) return null;
  // Geen verbinding met het doel (een ander eiland, of een dichte muur)? Dan hoeven we niet te zoeken.
  if (!connected(parts, start, goal)) return null;
  if (goalClosed) parts[goal] = 1;
  const path = search(start, goal, parts, free, maxSteps);
  if (goalClosed) parts[goal] = 0;
  return path;
}

function search(start: number, goal: number, parts: Int32Array, free: Walk, maxSteps: number): Path | null {
  mayFindPath(); // begint een nieuwe telling als dit een nieuwe speltik is
  stamp++;
  heapN = 0;
  const tx = goal % W,
    ty = (goal / W) | 0;
  // Wat een stap kost per soort weg (0 = geen weg): sneller lopen = goedkoper (één keer uitgerekend)
  const costByTier = [1, 1 / roadBoost(1), 1 / roadBoost(2), 1 / roadBoost(3)];
  // Het gebouw waar je vandaan komt of heen gaat, telt niet als omweg
  const fromHouse = bmap[start],
    toHouse = bmap[goal];
  // Dorpelingen zoeken ook naar een omweg over een weg (daarom telt de afstand voor hen iets lichter mee).
  // Soldaten en vijanden gaan rechter op hun doel af: dat scheelt heel veel zoeken.
  const scale = free === false ? 0.7 : 1.001;
  const guess = (x: number, y: number) => {
    const dx = Math.abs(x - tx),
      dy = Math.abs(y - ty);
    return (dx + dy - 0.586 * Math.min(dx, dy)) * scale;
  };
  gS[start] = 0;
  stp[start] = stamp;
  came[start] = -1;
  heapPush(guess(start % W, (start / W) | 0), start);
  let looked = 0,
    found = false;
  while (heapN) {
    const c = heapPop();
    if (c === goal) {
      found = true;
      break;
    }
    if (cls[c] === stamp) continue;
    cls[c] = stamp;
    if (++looked > maxSteps) break; // geef op bij heel lange routes
    const cx = c % W,
      cy = (c / W) | 0;
    for (let k = 0; k < 8; k++) {
      const nx = cx + STEP_X[k],
        ny = cy + STEP_Y[k];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (!parts[ni]) continue;
      // Schuin mag alleen als het niet door de hoek van een muur gaat
      if (k > 3 && (!parts[cy * W + nx] || !parts[ny * W + cx])) continue;
      let cost = (k > 3 ? 1.414 : 1) * costByTier[road[ni]];
      if (free === 3 && blk[ni]) cost += THROUGH_WALL;
      else if (bmap[ni] && !blk[ni] && bmap[ni] !== fromHouse && bmap[ni] !== toHouse) cost += THROUGH_HOUSE;
      const total = gS[c] + cost;
      if (stp[ni] !== stamp || total < gS[ni]) {
        stp[ni] = stamp;
        gS[ni] = total;
        came[ni] = c;
        heapPush(total + guess(nx, ny), ni);
      }
    }
  }
  searched += looked;
  if (!found) return null;
  const path: Tile[] = [];
  for (let k = goal; k !== start && k >= 0; k = came[k]) path.push([k % W, (k / W) | 0]);
  return path.reverse();
}

// ---- Soldaten en vijanden: vloeiend lopen in plaats van van tegel naar tegel ----

// Zo ver (in tegels) kijken we hoogstens of er een rechte weg is
const LINE_REACH = 70;
// Half zo breed als een soldaat: een rechte weg moet breed genoeg zijn
const SHOULDER = 0.24;

/** Kun je hier in een rechte lijn heen lopen, zonder muur, water of gebouw ertussen? */
export function straightWay(x0: number, y0: number, x1: number, y1: number, free: Walk): boolean {
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length > LINE_REACH) return false;
  if (length < 0.01) return true;
  const parts = partsFor(free),
    fromHouse = bmap[(y0 | 0) * W + (x0 | 0)],
    toHouse = bmap[(y1 | 0) * W + (x1 | 0)];
  const open = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const i = (y | 0) * W + (x | 0),
      house = bmap[i];
    return !!parts[i] && (!house || !!blk[i] || house === fromHouse || house === toHouse);
  };
  const steps = Math.ceil(length / 0.35),
    sideX = -(y1 - y0) / length,
    sideY = (x1 - x0) / length;
  for (let k = 1; k <= steps; k++) {
    const part = k / steps,
      x = x0 + (x1 - x0) * part,
      y = y0 + (y1 - y0) * part;
    // Aan het begin en het eind mag je vlak langs een muur staan
    const wide = SHOULDER * Math.min(1, part * length, (1 - part) * length);
    if (!open(x + sideX * wide, y + sideY * wide) || !open(x - sideX * wide, y - sideY * wide)) return false;
  }
  return true;
}

/**
 * De route voor een soldaat of vijand naar precies (x, y): recht erop af als dat kan, en anders om de obstakels heen
 * met zo min mogelijk bochten. Null als er geen route is. (Een punt van de route is een tegel plus een halve.)
 */
export function marchPath(
  e: { x: number; y: number },
  x: number,
  y: number,
  free: Walk,
  maxSteps = searchLimit(),
): Path | null {
  if (straightWay(e.x, e.y, x, y, free)) return [[x - 0.5, y - 0.5]];
  const tiles = findPath(e.x | 0, e.y | 0, x | 0, y | 0, free, maxSteps);
  if (!tiles) return null;
  return shorten(e, tiles, x, y, free);
}
/** Hoeveel tegels lopen het is over deze route. */
export function pathLength(e: { x: number; y: number }, path: Path): number {
  let length = 0,
    fromX = e.x,
    fromY = e.y;
  for (const [x, y] of path) {
    length += Math.hypot(x + 0.5 - fromX, y + 0.5 - fromY);
    fromX = x + 0.5;
    fromY = y + 0.5;
  }
  return length;
}
/** Sla tegels over waar je ook recht langs kunt. Stukken over een weg blijven: daar loop je sneller. */
function shorten(e: { x: number; y: number }, tiles: Tile[], x: number, y: number, free: Walk): Path {
  const spots: Tile[] = tiles.slice(0, -1);
  spots.push([x - 0.5, y - 0.5]);
  const path: Path = [];
  let fromX = e.x,
    fromY = e.y;
  for (let k = 0; k < spots.length; k++) {
    // Zo ver mogelijk vooruit kijken, in stappen
    let far = k;
    while (far + 1 < spots.length && far - k < 24) {
      const next = spots[far + 1];
      if (!straightWay(fromX, fromY, next[0] + 0.5, next[1] + 0.5, free)) break;
      far++;
    }
    path.push(spots[far]);
    fromX = spots[far][0] + 0.5;
    fromY = spots[far][1] + 0.5;
    k = far;
  }
  return path;
}

/** Zo dichtbij (in tegels) telt een tussenpunt als gehaald: anders verdringen ze zich allemaal om één punt. */
const CORNER = 0.7;

/** Loop een stukje verder over een route van marchPath. Geeft true als hij er is. */
export function march(e: Unit | Foe, dt: number, spd: number, free: Walk): boolean {
  const path = e.path;
  while (path && path.length > 1) {
    const [x, y] = path[0];
    if (Math.abs(x + 0.5 - e.x) > CORNER || Math.abs(y + 0.5 - e.y) > CORNER) break;
    if (!straightWay(e.x, e.y, path[1][0] + 0.5, path[1][1] + 0.5, free)) break;
    path.shift();
  }
  return follow(e, dt, spd);
}

/**
 * De muur die in de weg staat op de beste route van (x, y) naar het doel, of null. Zo breken vijanden door de muur
 * waar ze langs moeten, en niet zomaar door de dichtstbijzijnde. `closed` zegt welke muren hen tegenhouden.
 */
export function wallOnTheWay(
  e: { x: number; y: number },
  x: number,
  y: number,
  closed: (i: number) => boolean,
): Tile | null {
  const route = findPath(e.x | 0, e.y | 0, x | 0, y | 0, 3);
  return route?.find(([tx, ty]) => blk[ty * W + tx] && closed(ty * W + tx)) ?? null;
}

/** Hoeveel sneller je over een weg van soort rt loopt (als factor boven 1): pad +34%, klinkers +46%, asfalt +58%. */
export const roadBoost = (rt: number): number => (rt ? 1 + (0.22 + rt * 0.12) * mul('road') : 1);
export function follow(e: Mobile, dt: number, spd: number): boolean {
  if (!e.path || !e.path.length) return true;
  spd *= roadBoost(road[(e.y | 0) * W + (e.x | 0)]);
  const p = e.path[0],
    tx = p[0] + 0.5,
    ty = p[1] + 0.5,
    dx = tx - e.x,
    dy = ty - e.y,
    d = Math.hypot(dx, dy),
    st = spd * dt;
  {
    const sd = screenRight(dx, dy);
    if (sd) e.dir = sd < 0 ? -1 : 1;
  }
  if (d <= st) {
    e.x = tx;
    e.y = ty;
    e.path.shift();
    return !e.path.length;
  }
  e.x += (dx / d) * st;
  e.y += (dy / d) * st;
  return false;
}
