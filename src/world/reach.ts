// Wie kan waar komen? De kaart is verdeeld in stukken: binnen één stuk kun je overal heen lopen. Water, bergen en
// muren scheiden de stukken. Zo weten we meteen dat een route onmogelijk is, zonder eerst de halve kaart af te zoeken.
import { CN, H, W } from '../config';
import { G } from '../game/state';
import { landParts } from './generate';
import { blk, gateOpen, passable, ter, wallVersion } from './world';

/**
 * Hoe iemand loopt: false = alleen in zijn eigen gebied (dorpelingen), true = overal (soldaten),
 * 2 = als een vijand (alle poorten zijn dicht), 3 = over alle begaanbare grond, ook door muren heen.
 */
export type Walk = boolean | 2 | 3;

/** Per tegel het nummer van het stuk land waar hij bij hoort; 0 = daar kun je niet lopen. */
interface PartsMap {
  parts: Int32Array;
  /** Waarvoor dit klopt: verandert er een muur, een gebied of de hele wereld, dan rekenen we het opnieuw uit. */
  world: Uint8Array;
  walls: number;
  land: number;
}
const known = new Map<string, PartsMap>();
let queue = new Int32Array(0);

/** Een getal dat verandert als jouw gebied groter of kleiner wordt. */
function landMark(): number {
  let mark = 7;
  for (let c = 0; c < CN * CN; c++) mark = (mark * 31 + G.unl[c]) | 0;
  return mark;
}

/** De stukken land voor deze manier van lopen (van de speler die aan de beurt is). */
export function partsFor(walk: Walk): Int32Array {
  const key = walk === false ? 'land' + G.nr : walk === true ? 'team' + G.team : walk === 2 ? 'foe' : 'all',
    walls = walk === 3 ? 0 : wallVersion,
    land = walk === false ? landMark() : 0,
    old = known.get(key);
  if (old && old.world === ter && old.walls === walls && old.land === land) return old.parts;
  // Een andere wereld: dan klopt er niets meer van wat we wisten
  if (old && old.world !== ter) known.clear();
  const parts = walk === 3 ? landParts(ter, W, H) : split(openTiles(walk));
  known.set(key, { parts, world: ter, walls, land });
  return parts;
}

/** Op welke tegels je zo mag lopen (-1 = ja, 0 = nee). */
function openTiles(walk: Walk): Int32Array {
  const open = new Int32Array(W * H);
  for (let i = 0; i < open.length; i++) {
    if (!passable(i) || blk[i] === 1) continue;
    // Een poort is open voor je eigen mensen (op je eigen land altijd), en dicht voor vijanden
    if (blk[i] === 2 && (walk === 2 || (walk === true && !gateOpen(i)))) continue;
    if (walk === false && !G.unl[((i / W) >> 4) * CN + ((i % W) >> 4)]) continue;
    open[i] = -1;
  }
  return open;
}

/** Geef elk stuk dat aan elkaar vastzit een eigen nummer: 1, 2, 3, ... */
function split(open: Int32Array): Int32Array {
  if (queue.length !== open.length) queue = new Int32Array(open.length);
  let id = 0;
  for (let start = 0; start < open.length; start++) {
    if (open[start] !== -1) continue;
    id++;
    let tail = 0;
    open[start] = id;
    queue[tail++] = start;
    for (let head = 0; head < tail; head++) {
      const c = queue[head],
        x = c % W;
      if (x > 0 && open[c - 1] === -1) {
        open[c - 1] = id;
        queue[tail++] = c - 1;
      }
      if (x < W - 1 && open[c + 1] === -1) {
        open[c + 1] = id;
        queue[tail++] = c + 1;
      }
      if (c >= W && open[c - W] === -1) {
        open[c - W] = id;
        queue[tail++] = c - W;
      }
      if (c < open.length - W && open[c + W] === -1) {
        open[c + W] = id;
        queue[tail++] = c + W;
      }
    }
  }
  return open;
}

/** Kun je van tegel a naar tegel b? Staat een van de twee in een muur, dan telt de grond ernaast. */
export function connected(parts: Int32Array, a: number, b: number): boolean {
  if (parts[a] && parts[b]) return parts[a] === parts[b];
  const from = partsAt(parts, a);
  return partsAt(parts, b).some(part => from.includes(part));
}
/** Kunnen je dorpelingen van tegel a naar tegel b lopen, over je eigen land? */
export const villagersReach = (a: number, b: number): boolean => connected(partsFor(false), a, b);
/** Kunnen je dorpelingen vanaf het stamhuis op deze tegel komen? */
export const reachFromHome = (x: number, y: number): boolean =>
  villagersReach((G.home.y | 0) * W + (G.home.x | 0), (y | 0) * W + (x | 0));
function partsAt(parts: Int32Array, i: number): number[] {
  if (parts[i]) return [parts[i]];
  const x = i % W,
    around = [];
  if (x > 0) around.push(parts[i - 1]);
  if (x < W - 1) around.push(parts[i + 1]);
  if (i >= W) around.push(parts[i - W]);
  if (i < parts.length - W) around.push(parts[i + W]);
  return around.filter(part => part > 0);
}
