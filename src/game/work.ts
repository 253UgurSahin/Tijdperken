// Slim werk kiezen: wat het hardst nodig is, wat dichtbij is, en niet steeds iets anders.
import type { Building, VTarget, Villager } from '../types';
import { W } from '../config';
import { B } from '../data/buildings';
import { gatherPull } from '../data/economy';
import { NODES } from '../data/nodes';
import { BASEW, GATHER } from '../data/resources';
import {
  BUILDER_THERE,
  HELPERS_AT_SITE,
  HUNGER_FIRST,
  MOST_AT_SOURCE,
  MOST_BUILDERS,
  WISH_FIRST,
  WORK_AREA,
  workPull,
} from '../data/work';
import { dist } from '../util/math';
import { amt, claims, node, unreach } from '../world/world';
import { avail, broken, farmCnt, litAt, siteCnt, usePerMin, wanted, wished, wr } from './caches';
import { isRaider } from './military';
import { isDamaged } from './repair';
import { dangerFrom } from './shelter';
import { bestSource, hasSource } from './sources';
import { G, bById } from './state';
import { carryMax, farmSlots } from './upgrades';

/** Werk dat hij kan gaan doen: iets halen (res) bij een bron of op een akker, en hoe ver dat lopen is. */
export interface Work {
  res: string;
  tgt: VTarget;
  trip: number;
}
type Area = { x: number; y: number; r: number };

const middleX = (b: Building): number => b.x + B[b.type].size / 2;
const middleY = (b: Building): number => b.y + B[b.type].size / 2;
const farFrom = (v: Villager, b: Building): number => dist(v.x, v.y, middleX(b), middleY(b));
/** Kun je hier nu werken? Overdag altijd, in het donker alleen bij licht. */
const canSee = (night: boolean, x: number, y: number): boolean => !night || litAt(x, y);
/** Kan hij bij deze boom of op deze akker (nog) werken, of is het daar te donker? */
export const canSeeWork = (night: boolean, t: VTarget): boolean =>
  t.k === 'node'
    ? canSee(night, (t.i % W) + 0.5, ((t.i / W) | 0) + 0.5)
    : canSee(night, middleX(t.b), middleY(t.b));

/* ---------- Bouwen en repareren ---------- */

/** De bouwplaats waar hij het beste kan helpen, of null: dichtbij, en waar nog weinig bouwers zijn. */
export function pickSite(v: Villager, night: boolean): Building | null {
  const most = v.job === 'build' ? MOST_BUILDERS : HELPERS_AT_SITE;
  let best: Building | null = null,
    bestScore = Infinity;
  for (const b of G.bs) {
    if (b.done || b.dead) continue;
    const there = siteCnt.get(b.id) || 0;
    if (there >= most || !canSee(night, b.x + 0.5, b.y + 0.5)) continue;
    const score = farFrom(v, b) + there * BUILDER_THERE;
    if (score >= bestScore) continue;
    bestScore = score;
    best = b;
  }
  return best;
}
/**
 * Een gebouw dat gerepareerd of geblust moet worden. Bouwers doen dat altijd (tijdens een aanval ook in het donker),
 * wie zelf zijn werk kiest alleen overdag.
 */
export function pickBroken(v: Villager, night: boolean): Building | null {
  if (!broken.length || (v.job !== 'build' && (v.job !== 'auto' || night))) return null;
  const most = v.job === 'build' ? 4 : 2,
    needsLight = night && !G.foes.some(isRaider);
  let best: Building | null = null,
    bestScore = 45;
  for (const b of broken) {
    const there = siteCnt.get(b.id) || 0;
    if (b.dead || there >= most || !canSee(needsLight, b.x + 0.5, b.y + 0.5)) continue;
    // (muren en torens gaan voor: die houden de rest veilig)
    const score = farFrom(v, b) + (B[b.type].wall || B[b.type].def || b.fire ? 0 : 12);
    if (score >= bestScore) continue;
    bestScore = score;
    best = b;
  }
  return best;
}
/** Het dichtstbijzijnde bouwwerk rond (x, y) dat nog niet af is, of dat kapot is. `skip`: wat niet meetelt. */
export function siteAround(
  x: number,
  y: number,
  within: number,
  needs: (b: Building) => boolean,
): Building | null {
  let best: Building | null = null,
    bestDistance = within;
  for (const b of G.bs) {
    if (b.dead || !needs(b)) continue;
    const d = dist(x, y, middleX(b), middleY(b));
    if (d >= bestDistance) continue;
    bestDistance = d;
    best = b;
  }
  return best;
}
/** Is dit een bouwplaats waar nog een bouwer bij kan? */
export const wantsBuilder = (b: Building): boolean => !b.done && (siteCnt.get(b.id) || 0) < HELPERS_AT_SITE;
export const wantsRepair = (b: Building): boolean => isDamaged(b) && (siteCnt.get(b.id) || 0) < 2;

/* ---------- Verzamelen ---------- */

/** Zoveel keer kiest hij hoogstens iets anders als er gevaar bij is. */
const OTHER_TRIES = 3;
/** Een bron waar vijanden bij staan, slaan we zoveel seconden over. */
const TOO_DANGEROUS_FOR = 8;

/** Is er plek op deze akker? Wie er al bij hoort, kan er altijd terug. */
export const farmHasRoom = (b: Building, mine = false): boolean =>
  !b.dead && b.done && (farmCnt.get(b.id) || 0) < farmSlots(b) + (mine ? 1 : 0);

/** Werk van deze soort dat het beste bij hem past, of null als het er niet is. */
export function findWork(v: Villager, res: string, night: boolean, area?: Area): Work | null {
  const again = backToWork(v, res, night);
  if (again) return again;
  const farm = res === 'food' ? bestFarm(v, night, area) : null;
  for (let k = 0; k < OTHER_TRIES; k++) {
    const source = bestSource(v, res, night, area);
    if (!source) break;
    const { i, trip } = source;
    if (farm && farm.trip <= trip) break;
    if (!dangerFrom((i % W) + 0.5, ((i / W) | 0) + 0.5, 7)) return { res, tgt: { k: 'node', i }, trip };
    unreach[i] = G.t + TOO_DANGEROUS_FOR;
  }
  return farm;
}
/** Waar hij net mee bezig was: dezelfde boom of akker, zolang daar nog wat te halen is. */
function backToWork(v: Villager, res: string, night: boolean): Work | null {
  const { keep } = v;
  if (!keep || keep.k === 'site' || keep.k === 'fix') return null;
  if (keep.k === 'farm') {
    const { b } = keep;
    if (res !== 'food' || !farmHasRoom(b, true) || !canSeeWork(night, keep)) return null;
    return dangerFrom(b.x + 1, b.y + 1, 7) ? null : { res, tgt: keep, trip: farFrom(v, b) };
  }
  const { i } = keep,
    x = (i % W) + 0.5,
    y = ((i / W) | 0) + 0.5;
  if (!node[i] || !amt[i] || NODES[node[i]].res !== res) return null;
  if (unreach[i] > G.t || claims[i] > MOST_AT_SOURCE || !canSeeWork(night, keep)) return null;
  return dangerFrom(x, y, 7) ? null : { res, tgt: keep, trip: dist(v.x, v.y, x, y) };
}
/** Een akker geeft altijd eten en raakt nooit op: die telt zoveel tegels dichterbij dan een struik. */
const FARM_AHEAD = 6;
function bestFarm(v: Villager, night: boolean, area?: Area): Work | null {
  let best: Building | null = null,
    bestTrip = Infinity;
  for (const b of G.bs) {
    if (b.type !== 'farm' || !farmHasRoom(b) || !canSee(night, middleX(b), middleY(b))) continue;
    if (area && dist(middleX(b), middleY(b), area.x, area.y) > area.r) continue;
    const trip = Math.max(0, farFrom(v, b) - FARM_AHEAD);
    if (trip >= bestTrip || dangerFrom(b.x + 1, b.y + 1, 7)) continue;
    bestTrip = trip;
    best = b;
  }
  return best && { res: 'food', tgt: { k: 'farm', b: best }, trip: bestTrip };
}

/**
 * Hoe nodig een grondstof is. Elke grondstof heeft een gewenste voorraad (zie wanted in game/caches.ts): wat eronder
 * zit, trekt meer naarmate het tekort groter is. Wie er al op werkt, telt mee: zo verdelen ze zich.
 */
function needFor(v: Villager, res: string): number {
  const others = Math.max(0, (wr[res] || 0) - (v.res === res ? 1 : 0)),
    // Wat al onderweg is (ongeveer een volle lading per dorpeling) telt mee: zo gaan er niet te veel heen
    expected = G.res[res] + others * carryMax(),
    pull = gatherPull(expected, wanted[res] || 0, BASEW[res]) / (1 + others * 0.5);
  return pull * goesFirst(res);
}
/** Eten gaat voor als er bijna niets meer is, en daarna wat je mist voor het gebouw dat je koos. */
function goesFirst(res: string): number {
  if (res === 'food' && G.res.food < (usePerMin.food || 0)) return HUNGER_FIRST;
  return (wished[res] || 0) > G.res[res] ? WISH_FIRST : 1;
}

/** Wat gaat hij halen? Eerst zijn vaste taak. Is daar niets voor, of heeft hij er geen, dan wat het beste past. */
export function pickWork(v: Villager, night: boolean): Work | null {
  const fixed = v.job !== 'auto' && v.job !== 'build';
  if (fixed) {
    const own = findWork(v, v.job, night);
    if (own) return own;
  }
  if (v.job !== 'auto' && !G.selfWork) return null;
  // Het hardst nodige eerst: dan hoeven we de rest meestal niet eens te zoeken
  const kinds = GATHER.filter(res => avail[res])
    .map(res => ({ res, need: needFor(v, res) }))
    .sort((a, b) => b.need - a.need);
  let best: Work | null = null,
    bestPull = 0;
  for (const { res, need } of kinds) {
    const same = v.res === res;
    if (workPull(need, 0, true) <= bestPull) break;
    if (workPull(need, 0, same) <= bestPull) continue;
    const work = findWork(v, res, night);
    if (!work) continue;
    const pull = workPull(need, work.trip, same);
    if (pull <= bestPull) continue;
    bestPull = pull;
    best = work;
  }
  return best;
}
/** Kan hij zijn vaste taak nu doen? (Zo weet het paneel of iemand intussen iets anders doet.) */
export const canDoJob = (job: string): boolean =>
  job === 'auto' || job === 'build' || hasSource(job) || (job === 'food' && !!avail.food);

/** Het gebied rond de plek waar jij hem naartoe stuurde. */
export const areaAround = (x: number, y: number): Area => ({ x, y, r: WORK_AREA });
export const buildingOf = (id: number | undefined): Building | undefined =>
  id === undefined ? undefined : bById.get(id);
