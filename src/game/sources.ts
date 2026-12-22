// Wat er op jouw land te halen is: elke boom, struik en ader, en hoe ver die van een opslag ligt.
import type { Building, Villager } from '../types';
import { CN, CS, W } from '../config';
import { B } from '../data/buildings';
import { NODES } from '../data/nodes';
import { TAKEN_BY_OTHER } from '../data/work';
import { dist } from '../util/math';
import { amt, claims, node, unreach } from '../world/world';
import { litAt } from './caches';
import { ownPerPlayer } from './perplayer';
import { roadLinked } from './roads';
import { G } from './state';

/** De bronnen van één grondstof: hun tegels, en bij elke tegel hoe ver het naar de dichtstbijzijnde opslag is. */
interface Sources {
  tiles: number[];
  toStorage: number[];
}
const fresh = (): Record<string, Sources> => ({});
let sources = fresh();
ownPerPlayer({ fresh, take: () => sources, put: mine => (sources = mine) });

/** De opslagplaatsen die meedoen. (Een opslag zonder weg krijgt niets; het stamhuis ligt altijd aan de weg.) */
const storages = (): Building[] => G.bs.filter(b => b.done && B[b.type].drop && roadLinked(b));
const farFrom = (b: Building, x: number, y: number): number => {
  const half = B[b.type].size / 2;
  return dist(x, y, b.x + half, b.y + half);
};
export function nearestStorage(x: number, y: number): Building | null {
  let best: Building | null = null,
    bestDistance = Infinity;
  for (const b of storages()) {
    const d = farFrom(b, x, y);
    if (d >= bestDistance) continue;
    bestDistance = d;
    best = b;
  }
  return best;
}

/** Kijk opnieuw wat er op jouw land te halen is. Dat hoeft maar af en toe (zie recount in game/update.ts). */
export function findSources(): void {
  sources = fresh();
  const drops = storages();
  for (let c = 0; c < CN * CN; c++) {
    if (!G.unl[c]) continue;
    const x0 = (c % CN) * CS,
      y0 = ((c / CN) | 0) * CS;
    for (let y = y0; y < y0 + CS; y++)
      for (let x = x0; x < x0 + CS; x++) {
        const i = y * W + x;
        if (!node[i] || !amt[i]) continue;
        const { res, age, pump } = NODES[node[i]];
        if (pump || age > G.age) continue;
        let toStorage = Infinity;
        for (const b of drops) toStorage = Math.min(toStorage, farFrom(b, x + 0.5, y + 0.5));
        const list = (sources[res] ??= { tiles: [], toStorage: [] });
        list.tiles.push(i);
        list.toStorage.push(toStorage === Infinity ? 0 : toStorage);
      }
  }
}
/** Is er iets van deze grondstof op jouw land? */
export const hasSource = (res: string): boolean => !!sources[res]?.tiles.length;

/** Een bron, en hoeveel tegels lopen het kost (naar de bron, en met een vracht naar de opslag). */
export interface FoundSource {
  i: number;
  trip: number;
}
/**
 * De beste bron van deze soort: dichtbij hem en dichtbij een opslag, en het liefst waar nog niemand bezig is.
 * `area`: alleen binnen zoveel tegels van die plek (waar jij hem naartoe stuurde).
 */
export function bestSource(
  v: Villager,
  res: string,
  night: boolean,
  area?: { x: number; y: number; r: number },
): FoundSource | null {
  const list = sources[res];
  if (!list) return null;
  let best: FoundSource | null = null,
    bestTrip = Infinity;
  for (let k = 0; k < list.tiles.length; k++) {
    const i = list.tiles[k],
      x = (i % W) + 0.5,
      y = ((i / W) | 0) + 0.5;
    let trip = Math.hypot(x - v.x, y - v.y) + list.toStorage[k];
    if (trip >= bestTrip) continue;
    trip += claims[i] * TAKEN_BY_OTHER;
    if (area) {
      const away = dist(x, y, area.x, area.y);
      if (away > area.r) continue;
      trip += away * 2;
    }
    if (trip >= bestTrip || !node[i] || !amt[i] || unreach[i] > G.t) continue;
    if (NODES[node[i]].res !== res || (night && !litAt(x, y))) continue;
    bestTrip = trip;
    best = { i, trip };
  }
  return best;
}
/** Bronnen van dezelfde soort rond tegel i, de dichtstbijzijnde eerst (tegel i zelf vooraan). */
export function sourcesAround(i: number, within: number): number[] {
  const x = i % W,
    y = (i / W) | 0,
    far = (j: number) => dist(j % W, (j / W) | 0, x, y),
    list = sources[NODES[node[i]].res]?.tiles ?? [];
  return [i, ...list.filter(j => j !== i && node[j] && far(j) <= within).sort((a, b) => far(a) - far(b))];
}
