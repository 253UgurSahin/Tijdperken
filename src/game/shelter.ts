// Naar binnen en weer naar buiten: slapen in de nacht, vluchten voor vijanden, en aan het werk als het veilig is.
import type { Building, Foe, Unit, Villager } from '../types';
import { B } from '../data/buildings';
import { clamp, dist } from '../util/math';
import { broken, siteCnt } from './caches';
import { crewRoom, freePlaces, keepPlace } from './crew';
import { fairTarget } from './diplomacy';
import { nextErrand } from './errands';
import { walkTo } from './footpath';
import { isRaider } from './military';
import { foesAbout, people } from './near';
import { isOpponent, manyPlayers } from './players';
import { G, bById } from './state';
import { isNight } from './time';
import { besideDoor } from './workplace';

/* ---------- Gevaar ---------- */

/** Wie is hier gevaarlijk, binnen r tegels? Iemand die aanvalt, of een soldaat van een tegenstander. */
export function dangerFrom(x: number, y: number, r: number): Foe | Unit | null {
  // (geen gevaar: wie vlucht, een kampbewaker op zijn post, een helper, of een buurvolk waarmee het vrede is)
  const foe = foesAbout.nearest(
    x,
    y,
    r,
    f => !f.retreat && !f.dead && !f.sly && (!f.camp || !!f.aggro) && fairTarget(f),
  );
  if (foe || !manyPlayers()) return foe;
  return people.nearest(x, y, r, e => e.kind === 'u' && !e.hidden && isOpponent(e.owner)) as Unit | null;
}
/** Voor wie moet hij nu naar binnen vluchten? Wie een muur repareert, blijft staan tot een vijand echt bij hem is. */
export function flightFrom(v: Villager): Foe | Unit | 'bell' | null {
  const brave = v.tgt?.k === 'fix' && v.hp > v.mhp / 2,
    danger = dangerFrom(v.x, v.y, brave ? 1.6 : 6);
  return danger ?? (G.bell ? 'bell' : null);
}

/* ---------- Naar binnen ---------- */

/** Luidt de bel, dan liever zoveel tegels verder naar een toren: daar kunnen ze meeschieten. */
const TOWER_PULL = 8;
/** Staat de vijand dichter bij dat huis dan jij, dan loop je hem in de armen: dan liever een ander huis. */
const PAST_THE_ENEMY = 18;

/**
 * Het beste huis om naartoe te gaan. Bij gevaar (`danger`) mag het ook een toren zijn waar nog plek is, en liever
 * niet langs de vijand heen.
 */
function nearestShelter(v: Villager, danger?: Foe | Unit | 'bell'): Building | null {
  let best: Building | null = null,
    bestScore = Infinity;
  for (const b of G.bs) {
    const { size, pop } = B[b.type],
      tower = !!danger && freePlaces(b) > 0;
    if (!b.done || (!pop && !tower)) continue;
    const x = b.x + size / 2,
      y = b.y + size / 2;
    let score = dist(v.x, v.y, x, y);
    if (danger && danger !== 'bell' && dist(danger.x, danger.y, x, y) < score + 1) score += PAST_THE_ENEMY;
    if (tower && G.bell) score -= TOWER_PULL;
    if (score >= bestScore) continue;
    bestScore = score;
    best = b;
  }
  return best;
}
/** Hij laat zijn werk even liggen, maar weet straks nog waar hij was. */
export function rememberWork(v: Villager): void {
  if (v.tgt?.k === 'node' || v.tgt?.k === 'farm') v.keep = v.tgt;
  v.tgt = null;
  v.spot = null;
}
function walkIn(v: Villager, b: Building, why: 'sleep' | 'shelter'): void {
  const { size } = B[b.type],
    x = clamp(Math.floor(v.x), b.x, b.x + size - 1),
    y = clamp(Math.floor(v.y), b.y, b.y + size - 1);
  v.shelter = b.id;
  walkTo(v, x + 0.5, y + 0.5, why);
}
export function goHome(v: Villager): void {
  rememberWork(v);
  const b = nearestShelter(v);
  if (b) return walkIn(v, b, 'sleep');
  v.state = 'idle';
  v.wait = 2;
}
export function flee(v: Villager, danger: Foe | Unit | 'bell'): void {
  const b = nearestShelter(v, danger);
  if (b) goInto(v, b);
}
/** Loop naar gebouw b en schuil daar. */
export function goInto(v: Villager, b: Building): void {
  rememberWork(v);
  keepPlace(b.id);
  walkIn(v, b, 'shelter');
}
/** Slapers worden niet allemaal tegelijk wakker: daar zit hoogstens zoveel seconden tussen. */
const WAKE_WITHIN = 2.5;
/** Hij is er: naar binnen. */
export function hide(v: Villager, why: 'sleep' | 'shelter'): void {
  const b = bById.get(v.shelter!);
  // Net te laat: de toren is vol. Dan maar naar een huis.
  if (b && why === 'shelter' && !B[b.type].pop) {
    if ((b.crew ?? 0) >= crewRoom(b)) return goHome(v);
    b.crew = (b.crew ?? 0) + 1;
  }
  v.hidden = true;
  v.state = why;
  v.tgt = null;
  v.path = null;
  v.spot = null;
  v.wait = why === 'sleep' ? Math.random() * WAKE_WITHIN : 3;
}

/* ---------- Naar buiten ---------- */

/** Kom naar buiten, naast de deur. */
export function comeOutside(v: Villager): void {
  const b = bById.get(v.shelter!);
  v.hidden = false;
  v.post = false;
  v.state = 'idle';
  v.wait = Math.random() * 0.6;
  if (b) [v.x, v.y] = besideDoor(b, v.id);
  if (v.errand?.do === 'enter') nextErrand(v); // hij is er geweest
}
/** Een bouwer die slaapt, wordt wakker als er vannacht een muur of toren kapot gaat. */
const neededOnTheWall = (v: Villager): boolean =>
  v.job === 'build' &&
  !G.bell &&
  broken.length > 0 &&
  (siteCnt.get(broken[0].id) || 0) < 2 &&
  (!!B[broken[0].type].wall || !!B[broken[0].type].def) &&
  G.foes.some(isRaider);

/** Eén speltik van iemand die binnen is: uitrusten, en af en toe kijken of hij weer naar buiten kan. */
export function restIndoors(v: Villager, dt: number): void {
  v.hp = Math.min(v.mhp, v.hp + dt * 2);
  if (!bById.has(v.shelter!)) return comeOutside(v); // het gebouw is weg
  if (v.state === 'sleep' && isNight()) {
    if (neededOnTheWall(v)) comeOutside(v);
    return;
  }
  if (v.post || (G.bell && v.state === 'shelter')) return;
  v.wait -= dt;
  if (v.wait > 0) return;
  if (dangerFrom(v.x, v.y, 9)) v.wait = 2;
  else comeOutside(v);
}
