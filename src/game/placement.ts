// Gebouwen plaatsen en nieuw gebied kopen.
import type { Building, Cost, Tile, Villager } from '../types';
import { legendBlocked } from '../data/legends';
import { WISH_LASTS } from '../data/work';
import { store } from '../core/store';
import { CN, CS, W } from '../config';
import { B, ROADS } from '../data/buildings';
import { NI, NODES } from '../data/nodes';
import { RES } from '../data/resources';
import { computeAvail } from './caches';
import { has, pay } from './economy';
import { placeBuilding } from './entities';
import { fxRing } from './fx';
import { G, bById } from './state';
import { mul } from './bonus';
import { ruleAllowsBuilding } from './mods';
import { roadTier } from './upgrades';
import { NOBODY, playerOnLand } from './players';
import { landOwner } from './rivals';
import { canDemolish, wonderBlocked } from './wonders';
import {
  buildRoadLink,
  markRoadsChanged,
  planRoadLink,
  roadLinkCost,
  roadLinked,
  updateRoadNet,
} from './roads';
import { LINK_AUTO, needsRoad } from '../data/roads';
import { fmt } from '../util/textformat';
import { demolish } from './demolish';
import { sendToBuild } from './groupwork';
import { reachFromHome } from '../world/reach';
import { TER, amt, bmap, inb, isUnl, node, nodeVis, passable, road, ter } from '../world/world';
import { SUCCESSOR, canMake } from '../data/succession';
import { chunkCostFor } from '../data/economy';
import { out, sfx, toast } from './signals';

/** Wat een gebouw nu kost. Muren en poorten worden goedkoper door bonussen (zoals 'wall.cost'). */
export function buildCost(type: string): Cost {
  const d = B[type];
  if (d.road) return ROADS[roadTier()].cost; // een weg kost wat de wegsoort van jouw tijdperk kost
  const factor = d.wall ? mul('wall.cost') : 1;
  if (factor === 1) return d.cost;
  const cost: Cost = {};
  for (const k in d.cost) cost[k] = Math.round(d.cost[k] * factor);
  return cost;
}
/**
 * Je koos een gebouw dat je nog niet kunt betalen: wie zelf zijn werk kiest, haalt nu eerst wat je ervoor mist (zie
 * goesFirst in game/work.ts).
 */
export function wishFor(type: string): void {
  if (G.age < B[type].age || has(buildCost(type))) return;
  G.wish = { type, until: G.t + WISH_LASTS };
}
/** Wat het volgende stuk land kost (zie chunkCostFor in data/economy.ts). Bonussen maken het goedkoper. */
export const chunkCost = (): Cost => chunkCostFor(G.age, G.bought, mul('chunk.cost'));
export function canBuyChunk(cx: number, cy: number): boolean {
  if (cx < 0 || cy < 0 || cx >= CN || cy >= CN || G.unl[cy * CN + cx]) return false;
  // Land van een rivaal kun je niet kopen: dat moet je veroveren (verwoest zijn stamhuis)
  if (landOwner(cy * CN + cx)) return false;
  // Land van een andere speler ook niet
  if (playerOnLand(cy * CN + cx) !== NOBODY) return false;
  return [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(([dx, dy]) => {
    const x = cx + dx,
      y = cy + dy;
    return x >= 0 && y >= 0 && x < CN && y < CN && G.unl[y * CN + x];
  });
}
/** Kan er iemand vanaf het stamhuis in dit gebied komen, al is het maar op één tegel? */
function peopleCanEnter(cx: number, cy: number): boolean {
  for (let y = cy * CS; y < cy * CS + CS; y++)
    for (let x = cx * CS; x < cx * CS + CS; x++) if (passable(y * W + x) && reachFromHome(x, y)) return true;
  return false;
}
export function buyChunk(cx: number, cy: number) {
  const c = chunkCost();
  if (!has(c)) {
    toast('Te weinig grondstoffen voor dit gebied.', 'bad');
    return;
  }
  pay(c);
  G.unl[cy * CN + cx] = 1;
  G.bought++;
  computeAvail();
  const found = new Set();
  for (let y = cy * CS; y < cy * CS + CS; y++)
    for (let x = cx * CS; x < cx * CS + CS; x++) {
      const n = node[y * W + x];
      if (n && NODES[n].age <= G.age && !['tree', 'bush', 'rock', 'sand'].includes(NODES[n].k))
        found.add(NODES[n].n.toLowerCase());
    }
  toast('Nieuw gebied ontgonnen' + (found.size ? `. Gevonden: ${[...found].join(', ')}.` : '.'), 'good');
  if (!peopleCanEnter(cx, cy))
    toast('Je dorpelingen kunnen hier nog niet komen: er ligt water of een berg tussen.', 'bad');
  fxRing(cx * CS + 8, cy * CS + 8, '#ffffff');
  store.uiDirty = true;
}
const CLEAR = new Set(['tree', 'bush', 'rock', 'sand']);
export function lackText(c: Cost): string {
  const m = Object.keys(c)
    .filter(k => G.res[k] < c[k])
    .map(k => `${fmt(Math.ceil(c[k] - G.res[k]))} ${RES[k].n.toLowerCase()}`);
  return m.length > 1 ? m.slice(0, -1).join(', ') + ' en ' + m[m.length - 1] : m[0] || '';
}
export function canPlace(type: string, x: number, y: number, skipCost?: boolean): string | null {
  const d = B[type];
  if (G.age < d.age) return 'Nog niet ontdekt';
  if (!ruleAllowsBuilding(type)) return 'Geen leger in deze uitdaging';
  // Een wereldwonder bestaat maar één keer per wereld (zie game/wonders.ts)
  if (d.wonder && wonderBlocked(type)) return wonderBlocked(type);
  if (!canMake(type, G.age)) return 'Verouderd: bouw een ' + B[SUCCESSOR[type]].n.toLowerCase();
  if (d.road) {
    if (!isUnl(x, y)) return 'Buiten je gebied';
    const i = y * W + x;
    if (ter[i] === TER.WATER) return 'Hier is water';
    if (ter[i] === TER.ROCK) return 'Hier zijn bergen';
    if (bmap[i]) return 'Hier staat al iets';
    // Bomen, struiken, losse stenen en zand gaan weg voor een weg (zie placeLine); ertsaders niet
    if (nodeVis(i) && !CLEAR.has(NODES[node[i]].k)) return NODES[node[i]].n + ' in de weg';
    if (road[i] >= roadTier()) return 'Hier ligt al een weg';
    if (!skipCost && !has(buildCost(type))) return 'Nog ' + lackText(buildCost(type)) + ' nodig';
    return null;
  }
  for (let dy = 0; dy < d.size; dy++)
    for (let dx = 0; dx < d.size; dx++) {
      const xx = x + dx,
        yy = y + dy;
      if (!inb(xx, yy)) return 'Buiten de kaart';
      if (!isUnl(xx, yy)) return 'Buiten je gebied';
      const i = yy * W + xx;
      if (ter[i] === TER.WATER) return 'Hier is water';
      if (ter[i] === TER.ROCK) return 'Hier zijn bergen';
      if (bmap[i]) return 'Hier staat al iets';
      // Een weg is net als een akker een eigen stuk van je dorp: daar bouw je niet overheen (een poort mag wel)
      if (road[i] && !d.gate) return 'Hier ligt een weg';
      if (d.needNode) {
        if (node[i] !== NI.oil) return 'Een oliepomp moet op een oliebron staan';
      } else if (nodeVis(i) && !CLEAR.has(NODES[node[i]].k)) return NODES[node[i]].n + ' in de weg';
      if (G.camps.some(c => c.alive && xx >= c.x - 1 && xx <= c.x + 2 && yy >= c.y - 1 && yy <= c.y + 2))
        return 'Hier ligt een vijandelijk kamp';
    }
  // Achter water, bergen of je eigen dichte muur komt er nooit een bouwer: dan bleef het voor altijd een bouwplaats
  if (!d.wall && !reachFromHome(x, y)) return 'Hier kunnen je dorpelingen niet komen';
  // Een legendarisch monument kun je maar één keer hebben (zie data/legends.ts)
  const legendTaken = legendBlocked(type, G.bs);
  if (legendTaken) return legendTaken;
  if (type === 'command' && G.bs.some(b => b.type === 'command'))
    return 'Er kan maar één commandocentrum zijn';
  if (type === 'stargate' && G.bs.some(b => b.type === 'stargate'))
    return 'Er kan maar één sterrenpoort zijn';
  if (!skipCost && !has(buildCost(type))) return 'Nog ' + lackText(buildCost(type)) + ' nodig';
  if (d.wall && G.vs.some(v => !v.hidden && (v.x | 0) === x && (v.y | 0) === y)) return 'Er staat iemand';
  return null;
}
export function lineTiles(a: Tile, b: Tile): Tile[] {
  const t: Tile[] = [];
  const sx = Math.sign(b[0] - a[0]) || 1,
    sy = Math.sign(b[1] - a[1]) || 1;
  for (let x = a[0]; x !== b[0] + sx; x += sx) t.push([x, a[1]]);
  for (let y = a[1] + sy; y !== b[1] + sy && a[1] !== b[1]; y += sy) t.push([b[0], y]);
  return t.slice(0, 60);
}
/**
 * Leg één tegel weg aan op plek i, in de wegsoort van nu. Een boom of struik in de weg wordt gekapt (refund: dat
 * levert wat hout of voedsel op), een steen of zand geruimd. Roep daarna markRoadsChanged() aan.
 */
// quiet: geen effectring, zodat een gratis pad (zoals bij een oude save) geen vuurwerk door het dorp geeft
export function layRoadTile(i: number, refund: boolean, quiet = false): void {
  if (node[i] && CLEAR.has(NODES[node[i]].k)) {
    const k = NODES[node[i]].k;
    if (refund && k === 'tree') G.res.wood += 5;
    else if (refund && k === 'bush') G.res.food += 2;
    node[i] = 0;
    amt[i] = 0;
    if (!quiet) fxRing((i % W) + 0.5, ((i / W) | 0) + 0.5, '#9c6b3c');
  }
  road[i] = roadTier();
}
/**
 * Zet een hele rij van hetzelfde neer, van tegel a naar tegel b (wegen, muren, huizen). Waar het niet kan of te
 * duur is, blijft een gat. `helpers` gaan er meteen aan bouwen, of met `later` na wat ze al moeten doen.
 */
export function placeLine(type: string, a: Tile, b: Tile, helpers: Villager[], later = false): void {
  const d = B[type],
    cost = buildCost(type);
  let n = 0,
    first: Building | null = null,
    why: string | null = null;
  for (const [x, y] of lineTiles(a, b)) {
    const err = canPlace(type, x, y);
    if (err) {
      why = why || err;
      continue;
    }
    pay(cost);
    n++;
    if (d.road) layRoadTile(y * W + x, true);
    else {
      const site = placeBuilding(type, x, y, false);
      first = first || site;
      if (!d.wall) out.supply(site.id, cost); // ook bij een hele rij: karren met bouwstof
    }
  }
  if (!n) {
    if (why) toast(why + '.', 'bad');
    return;
  }
  sfx('place');
  if (d.road) markRoadsChanged();
  if (first) sendToBuild(helpers, first, later);
  toast(
    d.road
      ? `${n} ${n === 1 ? 'stuk' : 'stukken'} ${ROADS[roadTier()].n.toLowerCase()} aangelegd.`
      : `${n} × ${d.n.toLowerCase()} uitgezet.`,
  );
  store.uiDirty = true;
}
/**
 * Zet één gebouw neer, met de linkerbovenhoek op tegel (x, y). `helpers` gaan er meteen aan bouwen, of met `later` na
 * wat ze al moeten doen.
 */
export function placeOne(type: string, x: number, y: number, helpers: Villager[], later = false): void {
  if (B[type].road || B[type].wall) {
    placeLine(type, [x, y], [x, y], helpers, later);
    return;
  }
  const err = canPlace(type, x, y);
  if (err) {
    toast(err + '.', 'bad');
    if (!canPlace(type, x, y, true)) wishFor(type); // het past wel, maar je kunt het nog niet betalen
    return;
  }
  const cost = buildCost(type);
  pay(cost);
  const b = placeBuilding(type, x, y, false);
  sfx('place');
  sendToBuild(helpers, b, later);
  toast(roadToast(b) || `${B[type].n} uitgezet. Dorpelingen komen het bouwen.`);
  out.supply(b.id, cost); // een kar met bouwstof rijdt erheen (alleen om te zien)
  store.uiDirty = true;
}

/**
 * Een nieuw gebouw dat een weg nodig heeft: een kort pad (hooguit LINK_AUTO tegels) legt het spel vanzelf aan.
 * Geeft de melding daarover, of '' als er niets over de weg te zeggen is. Plaatsen weigeren we nooit om een weg.
 */
function roadToast(b: Building): string {
  const d = B[b.type];
  if (!needsRoad(d)) return '';
  updateRoadNet();
  const plan = planRoadLink(b, LINK_AUTO);
  if (plan && plan.length && has(roadLinkCost(plan))) {
    const n = buildRoadLink(b, false, LINK_AUTO);
    if (n) return `${d.n} uitgezet, met ${n} ${n === 1 ? 'stuk' : 'stukken'} pad naar de weg.`;
  }
  if (roadLinked(b)) return '';
  out.tip(
    'road',
    'Tip: gebouwen werken pas goed als ze aan een weg naar het stamhuis liggen. Zonder weg werken ze maar op een derde en brengt niemand iets naar een opslag. Sleep een pad, of tik op het gebouw en kies Pad aanleggen.',
    'good',
  );
  return `${d.n} uitgezet, maar nog niet aan de weg: leg een pad aan.`;
}
/**
 * Sloopmodus: alle paden en muren op de lijn van tegel a naar tegel b weghalen (gebouwen niet: die breek je
 * met een klik af, zodat je er niet per ongeluk een meesleept). Geeft hoeveel er weg is.
 */
export function demolishLine(a: Tile, b: Tile): number {
  let n = 0;
  for (const [x, y] of lineTiles(a, b)) {
    const i = y * W + x;
    if (!isUnl(x, y)) continue; // buiten je eigen land blijf je er met je handen af
    if (road[i]) {
      road[i] = 0;
      n++;
      continue;
    }
    const bld = bById.get(bmap[i]);
    if (bld && bld.owner === G.nr && B[bld.type].wall && canDemolish(bld)) {
      demolish(bld);
      n++;
    }
  }
  if (n) {
    sfx('boom');
    markRoadsChanged();
  }
  return n;
}
