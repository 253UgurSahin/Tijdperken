// Voorraad op het erf: stapels boomstammen, zakken, stenen en vaten naast de opslag en bij fabrieken.
import { H, W } from '../../config';
import { store } from '../../core/store';
import { B } from '../../data/buildings';
import { CART_LOAD, cartKindFor } from '../../data/carts';
import { RES } from '../../data/resources';
import { ringTiles } from '../../data/roads';
import { owedOutput } from '../../game/carts';
import { G } from '../../game/state';
import { hash2 } from '../../util/random';
import { TER, bmap, node, road, ter } from '../../world/world';
import { clip, rowAt } from './bake';
import './cartshapes';
import { drawActor, newActor, type Actor } from './draw';
import { GOODS, goodsColour, goodsOf } from './goods';
import { MARK, mark } from './marks';
import { METRE, depthInView, frame, lodAt } from './stage';

/** Zo vaak per seconde (en hoogstens zoveel stapels) kijken we opnieuw wat waar ligt. */
const EVERY = 0.5,
  MOST = 200;
/** Hoe groot een stapel getekend wordt. */
const SIZE = METRE * 0.86;

const piles: Actor[] = [];
let count = 0,
  countedAt = -9;

/** Eén stapel neerleggen: maat 1, 2 of 3 op plek (x, z). */
function putPile(x: number, z: number, res: string, size: number): void {
  if (count >= MOST) return;
  const a = (piles[count] ??= newActor('stapel1'));
  count++;
  a.kind = 'stapel' + size;
  a.x = x;
  a.z = z;
  a.size = SIZE;
  // (half zijn ze evenwijdig aan het gebouw, half dwars, en nooit helemaal recht)
  const chance = hash2(Math.floor(x), Math.floor(z), 5);
  a.angle = (chance < 0.5 ? 0 : Math.PI / 2) + ((chance * 7) % 0.3) - 0.15;
  a.clothA = goodsColour(res);
  a.parts = 1 << (GOODS[goodsOf(res)] - 1);
}

/** Hoe groot de stapel is: klein vanaf een paar stuks, middel vanaf honderd, groot vanaf duizend. */
const sizeFor = (amount: number): number => (amount < 100 ? 1 : amount < 1000 ? 2 : 3);

/**
 * Vrije plekjes vlak naast een gebouw: eerst de hoeken (daar loopt zelden een weg), dan de zijkanten. Een plek ligt
 * tegen het gebouw aan geschoven, zodat de stapels er duidelijk bij horen.
 */
function freeSpots(x: number, y: number, size: number, want: number): [number, number][] {
  const out: [number, number][] = [];
  if (!want) return out;
  const isCorner = (i: number) => {
    const tx = i % W,
      ty = (i / W) | 0;
    return (tx < x || tx >= x + size) && (ty < y || ty >= y + size);
  };
  const ring = ringTiles(x, y, size, W, H);
  // Hoeken vooraan (verst naar onder en rechts) eerst: die staan het best in beeld
  const order = [...ring.filter(isCorner).reverse(), ...ring.filter(i => !isCorner(i)).reverse()];
  for (const i of order) {
    // Niet op een weg, gebouw of grondstof, en niet in het water of op een rots
    if (road[i] || bmap[i] || node[i] || ter[i] === TER.WATER || ter[i] === TER.ROCK) continue;
    const tx = i % W,
      ty = (i / W) | 0;
    const toward = (t: number, lo: number) => (t < lo ? 0.2 : t >= lo + size ? -0.2 : 0);
    out.push([tx + 0.5 + toward(tx, x), ty + 0.5 + toward(ty, y)]);
    if (out.length >= want) break;
  }
  return out;
}

/** Wat er ligt bij de opslag (waar je het meest van hebt) en bij fabrieken (wat er klaarstaat voor de kar). */
function countStock(): void {
  count = 0;
  const top = Object.keys(G.res)
    .filter(k => RES[k] && G.res[k] >= 5)
    .sort((p, q) => G.res[q] - G.res[p])
    .slice(0, 3);
  const load = CART_LOAD[cartKindFor(G.age)];
  for (const b of G.bs) {
    if (!b.done) continue;
    const d = B[b.type];
    if (d.drop) {
      // Naast het gebouw, op vrije hoeken van het erf: elke grondstof een eigen stapel
      const spots = freeSpots(b.x, b.y, d.size, top.length);
      spots.forEach(([x, z], i) => putPile(x, z, top[i], sizeFor(G.res[top[i]])));
    } else if (d.conv) {
      // Wat de fabriek gemaakt heeft en nog niet is opgehaald: een stapel die groeit tot de kar komt
      const out = Object.keys(d.conv.out)[0],
        ready = owedOutput(b.id) + Math.min(1, b.ct / d.conv.t),
        size = Math.ceil(Math.min(1, ready / Math.min(load, 6)) * 3),
        spot = freeSpots(b.x, b.y, d.size, 1)[0];
      if (out && size > 0 && spot) putPile(spot[0], spot[1], out, size);
    }
  }
}

/** Elk beeldje: de stapels tekenen die in beeld zijn. */
export function showStock(): void {
  if (frame.dots) return;
  if (store.TM - countedAt > EVERY || store.TM < countedAt) {
    countedAt = store.TM;
    countStock();
  }
  const row = rowAt(clip('still'), 0);
  for (let i = 0; i < count; i++) {
    const a = piles[i],
      depth = depthInView(a.x, 0.1, a.z, 0.6);
    if (!depth) continue;
    a.row = a.oldRow = row;
    mark(MARK.shade, a.x, a.z, 0.3, 0, 0.26, 0.02);
    drawActor(a, lodAt(depth, 1.3), frame.shadows);
  }
}
