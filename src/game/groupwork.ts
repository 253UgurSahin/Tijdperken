// Een groep dorpelingen aan het werk zetten: ze verdelen zich vanzelf over de bomen, akkers of bouwplaatsen rond je klik.
import type { Building, Villager } from '../types';
import { W } from '../config';
import { B } from '../data/buildings';
import { MOST_AT_SOURCE, NEXT_SITE_WITHIN, WORK_AREA, buildersFor } from '../data/work';
import { dist } from '../util/math';
import { errandAt, errandAtSource, giveErrand } from './errands';
import { isDamaged } from './repair';
import { sourcesAround } from './sources';
import { G } from './state';
import { farmSlots } from './upgrades';
import { placesAround } from './workplace';

const middle = (b: Building): { x: number; y: number } => ({
  x: b.x + B[b.type].size / 2,
  y: b.y + B[b.type].size / 2,
});
/** Wie het dichtst bij (x, y) is, gaat voor. */
const nearestFirst = (vs: Villager[], x: number, y: number): Villager[] =>
  [...vs].sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));

/**
 * Verdeel mensen over plekken: elke plek krijgt er hoogstens `room` van, de voorste plekken eerst. Is alles vol, dan
 * gaat de rest naar de eerste plek.
 */
function divide<T>(
  vs: Villager[],
  places: T[],
  room: (place: T) => number,
  send: (v: Villager, to: T) => void,
): void {
  const left = places.map(room);
  for (const v of vs) {
    const k = left.findIndex(n => n > 0);
    if (k >= 0) left[k]--;
    send(v, places[Math.max(0, k)]);
  }
}
/** Hoeveel anderen (niet uit deze groep) zijn hier al mee bezig? */
function othersAt(vs: Villager[], b: Building): number {
  const group = new Set(vs);
  return G.vs.filter(v => !group.has(v) && !!v.tgt && v.tgt.k !== 'node' && v.tgt.b === b).length;
}

/** Bouwen aan b. Is het vol, dan nemen de anderen de bouwplaatsen eromheen (zoals de rest van een muur). */
export function sendToBuild(vs: Villager[], b: Building, later = false): void {
  workOnBuildings(vs, b, 'build', t => !t.done, later);
}
/** Repareren of blussen, op dezelfde manier verdeeld. */
export function sendToFix(vs: Villager[], b: Building, later = false): void {
  workOnBuildings(vs, b, 'fix', isDamaged, later);
}
function workOnBuildings(
  vs: Villager[],
  b: Building,
  what: 'build' | 'fix',
  needs: (b: Building) => boolean,
  later: boolean,
): void {
  const at = middle(b),
    far = (t: Building) => dist(middle(t).x, middle(t).y, at.x, at.y),
    others = G.bs.filter(t => t !== b && !t.dead && needs(t) && far(t) < NEXT_SITE_WITHIN),
    sites = [b, ...others.sort((p, q) => far(p) - far(q))];
  divide(
    nearestFirst(vs, at.x, at.y),
    sites,
    t => buildersFor(B[t.type].size) - (t === b ? 0 : othersAt(vs, t)),
    (v, t) => giveErrand(v, errandAt(t, what), later),
  );
}

/** Verzamelen rond tegel i: ieder zijn eigen boom. Pas als er te weinig zijn, staan er meer bij dezelfde. */
export function sendToGather(vs: Villager[], i: number, later = false): void {
  const group = new Set(vs),
    taken = new Set(
      G.vs.filter(v => !group.has(v) && v.tgt?.k === 'node').map(v => (v.tgt as { i: number }).i),
    ),
    around = sourcesAround(i, WORK_AREA / 2).filter(j => j === i || !taken.has(j)),
    // Twee of drie keer dezelfde rij: zo komt er pas een tweede bij als elke boom er een heeft
    rounds = Array.from({ length: MOST_AT_SOURCE }, () => around).flat();
  divide(
    nearestFirst(vs, (i % W) + 0.5, ((i / W) | 0) + 0.5),
    rounds,
    () => 1,
    (v, j) => giveErrand(v, errandAtSource(j), later),
  );
}

/** Werken op akker b. Is die vol, dan nemen de anderen de akkers in de buurt. */
export function sendToFarm(vs: Villager[], b: Building, later = false): void {
  const far = (t: Building) => dist(t.x, t.y, b.x, b.y),
    others = G.bs.filter(t => t !== b && t.type === 'farm' && t.done && !t.dead && far(t) < WORK_AREA),
    farms = [b, ...others.sort((p, q) => far(p) - far(q))];
  divide(
    nearestFirst(vs, b.x + 1, b.y + 1),
    farms,
    t => farmSlots(t) - othersAt(vs, t),
    (v, t) => giveErrand(v, errandAt(t, 'farm'), later),
  );
}

/** Ergens heen lopen, ieder op een eigen plek rond (x, y). */
export function sendWalking(vs: Villager[], x: number, y: number, later = false): void {
  const places = placesAround(x, y, vs.length);
  nearestFirst(vs, x, y).forEach((v, k) => {
    const at = places[k % Math.max(1, places.length)] ?? { x, y };
    giveErrand(v, { do: 'walk', x: at.x, y: at.y }, later);
  });
}
/** Breng wat ze dragen naar opslag b. Wie niets draagt, gaat gewoon door met zijn werk. */
export function sendToStorage(vs: Villager[], b: Building, later = false): void {
  for (const v of vs) if (later || v.carry.amt) giveErrand(v, errandAt(b, 'drop'), later);
}
