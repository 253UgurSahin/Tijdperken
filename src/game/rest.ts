// Geen werk: dan gaat een dorpeling bij het vuur, de markt of het stamhuis staan, waar je hem makkelijk vindt.
import type { Building, Villager } from '../types';
import { B } from '../data/buildings';
import { dist } from '../util/math';
import { walkTo } from './footpath';
import { G } from './state';
import { placeAtBuilding } from './workplace';

/** Zo ver (in tegels) loopt iemand om gezellig bij de anderen te gaan staan. */
const WORTH_THE_WALK = 24;

/** Waar het gezellig is: een kampvuur, de markt of een fontein. En anders het stamhuis. */
const isCosy = (b: Building): boolean => b.type === 'campfire' || !!B[b.type].market || b.type === 'fountain';
function meetingPlace(v: Villager): Building | null {
  let best: Building | null = null,
    bestDistance = WORTH_THE_WALK;
  for (const b of G.bs) {
    if (!b.done || !(isCosy(b) || b.type === 'townhall')) continue;
    const d = dist(v.x, v.y, b.x + 0.5, b.y + 0.5) + (b.type === 'townhall' ? 10 : 0);
    if (d >= bestDistance) continue;
    bestDistance = d;
    best = b;
  }
  return best;
}

/** Hij heeft niets te doen: naar een gezellige plek, en daar blijven tot er weer werk is. */
export function rest(v: Villager): void {
  v.state = 'idle';
  v.wait = 1.5;
  if (v.spot && dist(v.x, v.y, v.spot.x, v.spot.y) < 0.3) return; // hij staat er al
  const place = meetingPlace(v),
    at = place && placeAtBuilding(v, place);
  if (!at) return;
  v.spot = at;
  walkTo(v, at.x, at.y, 'rest', at.face);
}
