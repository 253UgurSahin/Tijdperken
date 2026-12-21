// Een eigen gebouw afbreken: je krijgt een deel van de kosten terug.
import type { Building } from '../types';
import { store } from '../core/store';
import { W } from '../config';
import { B } from '../data/buildings';
import { UNITS } from '../data/units';
import { bmap, setBlk } from '../world/world';
import { gain } from './economy';
import { burst } from './fx';
import { buildCost } from './placement';
import { toast } from './signals';
import { G, bById } from './state';
import { unhide } from './villagers';
import { canDemolish, noDemolishText, refreshWonders } from './wonders';

/** Breek gebouw b af. Van een bouwplaats krijg je driekwart van de kosten terug, van een af gebouw de helft. */
export function demolish(b: Building): boolean {
  // Het stamhuis, een af wereldwonder en een sterrenpoort die oplaadt breek je niet af
  if (!canDemolish(b)) {
    toast(noDemolishText(b), 'bad');
    return false;
  }
  setBlk(b, false);
  const d = B[b.type],
    share = b.done ? 0.5 : 0.75,
    cost = buildCost(b.type); // terug wat het nu kost, dus met bonussen
  for (const k in cost) G.res[k] += Math.floor(cost[k] * share);
  b.q.forEach(k => gain(UNITS[k].cost)); // wie nog in de wachtrij stond, krijg je helemaal terug
  b.dead = true;
  for (let dy = 0; dy < d.size; dy++) for (let dx = 0; dx < d.size; dx++) bmap[(b.y + dy) * W + b.x + dx] = 0;
  G.bs = G.bs.filter(x => x !== b);
  // Eerst wie erin zat naar buiten (unhide zoekt het gebouw nog op), dan pas uit de lijst
  for (const v of G.vs) if (v.hidden && v.shelter === b.id) unhide(v);
  bById.delete(b.id);
  if (!d.wall) toast(`${d.n} afgebroken.`);
  burst(b.x + 0.5, b.y + 0.5, '#8a7a62');
  // Een wonder (of de bouwplaats ervan) weg: zet de lijst met eigenaars en de bonussen opnieuw
  if (d.wonder) refreshWonders();
  store.uiDirty = true;
  return true;
}
