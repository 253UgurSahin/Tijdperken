// Bevelen voor je stad: bouwen, slopen, wegen, land kopen, soldaten trainen, handelen en verbeteren.
import type { Building } from '../../types';
import { W } from '../../config';
import { B } from '../../data/buildings';
import { MARKET_RES, RES } from '../../data/resources';
import { canMake } from '../../data/succession';
import { TK } from '../../data/tech';
import { UNITS } from '../../data/units';
import { bmap, isUnl, road } from '../../world/world';
import { ageUp } from '../age';
import { demolish } from '../demolish';
import { gain, has, pay } from '../economy';
import { burst } from '../fx';
import { buyChunk, canBuyChunk, demolishLine, placeLine, placeOne, wishFor } from '../placement';
import { renewBuilding, renewList, renewRoads, upgradable } from '../renew';
import { repairBuildings } from '../repair';
import { buildRoadLink, markRoadsChanged } from '../roads';
import { sfx, toast } from '../signals';
import { G } from '../state';
import { hasT, marketPrices, researchTime, upgCost, upgrade, upgradeArms, upgradeTools } from '../upgrades';
import type { CommandArgs } from './shapes';
import { myBuilding, workers } from './workers';

/** Zoveel soldaten mogen er tegelijk in één wachtrij staan. */
const QUEUE_MAX = 20;

/** Een melding na "verbeter alles": hoeveel het er werden, of dat je te weinig hebt. */
function reportCount(n: number, one: string, many: string, done: string): void {
  toast(n ? `${n} ${n === 1 ? one : many} ${done}.` : 'Te weinig grondstoffen.', n ? 'good' : 'bad');
}
/** Zoveel grondstoffen kost de volgende verbetering, alles bij elkaar. */
const totalCost = (b: Building): number => Object.values(upgCost(b)).reduce((sum, n) => sum + n, 0);

export const townCommands = {
  // ---- bouwen en slopen ----
  place({ type, x, y, vs, later }: CommandArgs<'place'>): void {
    if (Object.hasOwn(B, type)) placeOne(type, x, y, workers(vs), later);
  },
  placeLine({ type, x, y, x2, y2, vs, later }: CommandArgs<'placeLine'>): void {
    if (Object.hasOwn(B, type)) placeLine(type, [x, y], [x2, y2], workers(vs), later);
  },
  wish({ type }: CommandArgs<'wish'>): void {
    if (Object.hasOwn(B, type)) wishFor(type);
  },
  demolish({ b }: CommandArgs<'demolish'>): void {
    const mine = myBuilding(b);
    if (mine && demolish(mine)) sfx('boom');
  },
  demolishLine({ x, y, x2, y2 }: CommandArgs<'demolishLine'>): void {
    const n = demolishLine([x, y], [x2, y2]);
    if (n) toast(`${n} ${n === 1 ? 'stuk' : 'stukken'} weg of muur weggehaald.`);
  },
  roadRemove({ i }: CommandArgs<'roadRemove'>): void {
    const x = i % W,
      y = (i / W) | 0;
    if (!isUnl(x, y) || !road[i] || bmap[i]) return;
    road[i] = 0;
    markRoadsChanged();
    burst(x + 0.5, y + 0.5, '#8a7a62');
    sfx('tick');
  },
  roadLink({ b }: CommandArgs<'roadLink'>): void {
    const mine = myBuilding(b);
    if (!mine) return;
    const n = buildRoadLink(mine);
    if (!n) {
      toast('Dit pad lukt niet vanzelf: sleep zelf een pad naar je wegen.', 'bad');
      return;
    }
    sfx('place');
    toast(`${n} ${n === 1 ? 'stuk' : 'stukken'} pad aangelegd.`, 'good');
  },
  buyLand({ cx, cy }: CommandArgs<'buyLand'>): void {
    if (canBuyChunk(cx, cy)) buyChunk(cx, cy);
  },

  // ---- gebouwen ----
  power({ b, on }: CommandArgs<'power'>): void {
    const mine = myBuilding(b);
    if (mine) mine.on = on;
  },
  rally({ b, x, y }: CommandArgs<'rally'>): void {
    const mine = myBuilding(b);
    if (mine && B[mine.type].train) mine.rally = { x, y };
  },
  train({ b, unit, n }: CommandArgs<'train'>): void {
    const mine = myBuilding(b);
    // Alleen een soldaat van jouw volk en tijdperk, in het gebouw waar hij hoort
    if (!mine?.done || !Object.hasOwn(UNITS, unit) || UNITS[unit].src !== B[mine.type].train) return;
    if (!canMake(unit, G.age, G.people)) return;
    const { cost } = UNITS[unit];
    for (let k = 0; k < Math.min(n, 5) && has(cost) && mine.q.length < QUEUE_MAX; k++) {
      pay(cost);
      mine.q.push(unit);
    }
  },
  cancelTrain({ b, index }: CommandArgs<'cancelTrain'>): void {
    const mine = myBuilding(b),
      unit = mine?.q[index];
    if (!mine || !unit) return;
    mine.q.splice(index, 1);
    gain(UNITS[unit].cost);
    if (index === 0) mine.qt = 0; // wie nu getraind werd, begint opnieuw
  },
  buy({ b, res }: CommandArgs<'buy'>): void {
    const price = marketOf(b, res)?.buy;
    if (price === undefined || G.res.gold < price) return;
    G.res.gold -= price;
    G.res[res] += 100;
  },
  sell({ b, res }: CommandArgs<'sell'>): void {
    const price = marketOf(b, res)?.sell;
    if (price === undefined || G.res[res] < 100) return;
    G.res[res] -= 100;
    G.res.gold += price;
  },

  // ---- verbeteren ----
  upgrade({ b }: CommandArgs<'upgrade'>): void {
    const mine = myBuilding(b);
    if (mine) upgrade(mine);
  },
  upgradeType({ type }: CommandArgs<'upgradeType'>): void {
    if (!Object.hasOwn(B, type)) return;
    const n = G.bs.filter(b => b.type === type && upgradable(b)).filter(b => upgrade(b, true)).length;
    reportCount(n, `× ${B[type].n.toLowerCase()}`, `× ${B[type].n.toLowerCase()}`, 'verbeterd');
  },
  upgradeAll(): void {
    // De goedkoopste eerst: zo worden het er zoveel mogelijk
    const list = G.bs.filter(upgradable).sort((a, b) => totalCost(a) - totalCost(b));
    reportCount(list.filter(b => upgrade(b, true)).length, 'gebouw', 'gebouwen', 'verbeterd');
  },
  tools(): void {
    upgradeTools();
  },
  arms(): void {
    upgradeArms();
  },
  research({ tech }: CommandArgs<'research'>): void {
    const T = Object.hasOwn(TK, tech) ? TK[tech] : null;
    if (!T || G.research || hasT(tech) || T.age > G.age || !has(T.cost)) return;
    pay(T.cost);
    G.research = { k: T.k, t: 0 };
    toast(`Onderzoek gestart: ${T.n} (${Math.round(researchTime(T))}s).`);
  },
  renewType({ type }: CommandArgs<'renewType'>): void {
    if (!Object.hasOwn(B, type)) return;
    const n = G.bs.filter(b => b.type === type).filter(renewBuilding).length;
    reportCount(n, `× ${B[type].n.toLowerCase()}`, `× ${B[type].n.toLowerCase()}`, 'vernieuwd');
    if (n) sfx('upgrade');
  },
  renewAll(): void {
    const n = renewList().filter(renewBuilding).length;
    reportCount(n, 'gebouw', 'gebouwen', 'vernieuwd');
    if (n) sfx('upgrade');
  },
  renewRoads(): void {
    const n = renewRoads();
    reportCount(n, 'stuk weg', 'stukken weg', 'vernieuwd');
    if (n) sfx('upgrade');
  },
  repair({ b }: CommandArgs<'repair'>): void {
    const mine = b === undefined ? null : myBuilding(b);
    if (mine === undefined) return; // dit gebouw is er niet meer
    if (!repairBuildings(mine ? [mine] : undefined)) {
      toast('Te weinig grondstoffen.', 'bad');
      return;
    }
    toast(mine ? `${B[mine.type].n} is weer helemaal heel.` : 'Alle gebouwen hersteld.', 'good');
    sfx('done');
  },
  ageUp(): void {
    ageUp();
  },
};

/** De prijzen op markt b voor grondstof res, of null als je daar niet kunt handelen. */
function marketOf(id: number, res: string): { buy: number; sell: number } | null {
  const b = myBuilding(id);
  if (!b?.done || !B[b.type].market || !MARKET_RES.includes(res) || RES[res].age > G.age) return null;
  return marketPrices(b, res);
}
