// Tussenresultaten die elke halve seconde opnieuw worden berekend: licht, stroom, wie wat verzamelt,
// en hoeveel je van elke grondstof op voorraad wilt hebben.
import type { Building, BuildingDef, Cost } from '../types';
import { W } from '../config';
import { AGE_UP } from '../data/ages';
import { B } from '../data/buildings';
import { NEXT_VILLAGERS, VILLAGER_FOOD, basePower, plentyOf, wantedStock } from '../data/economy';
import { NI } from '../data/nodes';
import { GATHER, RES, RKEYS } from '../data/resources';
import { trainCost } from './entities';
import { villagersToCome } from './population';
import { armyUpkeep } from './military';
import { buildCost } from './placement';
import { needsFixing } from './repair';
import { G } from './state';
import { darkness } from './time';
import { mul } from './bonus';
import { bLight, bRate } from './upgrades';
import { updateRoadNet, roadRate } from './roads';
import { findSources, hasSource } from './sources';
import { dist } from '../util/math';
import { updateCharm } from './charm';
import { updateCoverage } from './coverage';
import { reachFromHome } from '../world/reach';
import { amt, claims, isUnl, node, nodeLists } from '../world/world';
import { ownPerPlayer } from './perplayer';

/** Een centrale gaat aan of uit: de voorraad stroom meteen bijwerken, zodat de volgende centrale dat ook ziet. */
export const adjustPowerSup = (delta: number): void => {
  powerSup += delta;
  powerRatio = powerDem ? Math.min(1, powerSup / powerDem) : 1;
};

/** Lichtbronnen (plek, straal, warm of koud licht). */
export let lights: { x: number; y: number; r: number; warm: boolean }[] = [],
  powerRatio = 1,
  powerSup = 0,
  powerDem = 0,
  /** Wat er te verzamelen valt (1 of true), en hoeveel dorpelingen per grondstof werken. */
  avail: Record<string, number | boolean> = {},
  wr: Record<string, number> = {},
  /** Grondstoffen die gebouwen of soldaten nodig hebben (1 = nodig). */
  demand: Record<string, number> = {},
  /** Wat je nu spaart: de kosten van het volgende tijdperk (of in het laatste tijdperk de sterrenpoort). */
  goal: Cost = {},
  /** Wat het gebouw kost dat je koos maar nog niet kunt betalen (zie G.wish). Leeg als je nergens voor spaart. */
  wished: Cost = {},
  /** Zoveel verbruiken je werkende gebouwen per minuut; bij voedsel ook wat je volk en leger eten. */
  usePerMin: Record<string, number> = {},
  /** Hoeveel je van elke grondstof op voorraad wilt hebben (zie wantedStock in data/economy.ts). */
  wanted: Record<string, number> = {},
  /** Hoeveel dorpelingen op weg zijn naar elke bouwplaats en akker (op id). */
  siteCnt = new Map<number, number>(),
  farmCnt = new Map<number, number>();
/** Gebouwen die gerepareerd of geblust moeten worden: muren en torens eerst. */
export let broken: Building[] = [];
/** De tegels waar deze speler dorpelingen naartoe stuurde (zie claimNode). */
let claimed: number[] = [];

ownPerPlayer({
  fresh: () => ({
    lights: [] as typeof lights,
    powerRatio: 1,
    powerSup: 0,
    powerDem: 0,
    avail: {},
    wr: {},
    demand: {},
    goal: {},
    wished: {},
    usePerMin: {},
    wanted: {},
    siteCnt: new Map<number, number>(),
    farmCnt: new Map<number, number>(),
    broken: [] as Building[],
    claimed: [] as number[],
  }),
  take: () => ({
    lights,
    powerRatio,
    powerSup,
    powerDem,
    avail,
    wr,
    demand,
    goal,
    wished,
    usePerMin,
    wanted,
    siteCnt,
    farmCnt,
    broken,
    claimed,
  }),
  put(own) {
    ({ lights, powerRatio, powerSup, powerDem, avail, wr, demand, goal, wished, usePerMin, wanted } = own);
    ({ siteCnt, farmCnt, broken, claimed } = own);
  },
});

/** Er gaat een dorpeling naar bron i: zo verdelen ze zich over de bronnen. */
export function claimNode(i: number): void {
  claims[i] = Math.min(255, claims[i] + 1);
  claimed.push(i);
}
/** Hoeveel stroom centrale b levert als hij draait. Alleen voor gebouwen met `gen` (een centrale). */
export const genPower = (b: Building): number => B[b.type].gen!.power * bRate(b) * mul('power') * roadRate(b);
/**
 * Gebruikt dit gebouw nu stroom? Niet als het niets te doen heeft: een fabriek of pomp die vanzelf pauzeert,
 * een pomp op een lege bron, of een kazerne of werkplaats zonder wachtrij.
 */
function needsPower(b: Building): boolean {
  const d = B[b.type];
  if (b.plenty) return false;
  if (d.train) return b.q.length > 0;
  if (d.pump) {
    const i = b.y * W + b.x;
    return node[i] === NI.oil && amt[i] > 0;
  }
  return true;
}
export function computeCaches(): void {
  updateRoadNet();
  powerSup = 0;
  powerDem = 0;
  let hall = false;
  for (const b of G.bs) {
    if (!b.done) continue;
    const d = B[b.type];
    if (b.type === 'townhall') hall = true;
    if (d.gen && b.on) {
      const pw = genPower(b);
      if (d.gen.solar) powerSup += pw * (darkness() > 0.3 ? 0.15 : 1);
      else if (b.run) powerSup += pw;
    }
    if (d.power && b.on && needsPower(b)) powerDem += d.power;
  }
  // Noodstroom: het stamhuis geeft vanaf de Industriële tijd altijd een beetje (zie data/economy.ts)
  if (hall) powerSup += basePower(G.age);
  powerRatio = powerDem ? Math.min(1, powerSup / powerDem) : 1;
  updateCharm(); // sfeer van huizen en hulp voor akkers (zie game/charm.ts)
  updateCoverage(); // welke tegels binnen bereik van voorzieningen liggen (zie game/coverage.ts)
  lights = [];
  for (const b of G.bs) {
    if (!b.done) continue;
    const d = B[b.type];
    if (!d.light) continue;
    if (d.power && powerRatio < 0.3) continue;
    if (d.gen && !d.gen.solar && !b.run) continue;
    lights.push({
      x: b.x + d.size / 2,
      y: b.y + d.size / 2,
      r: bLight(b),
      warm: b.type === 'campfire' || b.type === 'lantern' || (b.type === 'townhall' && G.age < 5),
    });
  }
  for (const i of claimed) claims[i] = 0;
  claimed = [];
  wr = {};
  siteCnt.clear();
  farmCnt.clear();
  for (const v of G.vs) {
    if (v.hidden) continue;
    // Wie even zijn vracht wegbrengt, komt zo terug: zijn boom of akker blijft van hem
    const t = v.tgt ?? (v.on === 'drop' ? v.keep : null);
    if (t) {
      if (t.k === 'node') claimNode(t.i);
      else if (t.k === 'farm') farmCnt.set(t.b.id, (farmCnt.get(t.b.id) || 0) + 1);
      else siteCnt.set(t.b.id, (siteCnt.get(t.b.id) || 0) + 1);
    }
    if (v.res && (v.state === 'gather' || v.state === 'walk')) wr[v.res] = (wr[v.res] || 0) + 1;
  }
  const guards = (b: Building) => (B[b.type].wall || B[b.type].def ? 0 : 1);
  broken = G.bs.filter(needsFixing).sort((a, b) => guards(a) - guards(b));
  demand = {};
  for (const b of G.bs) {
    if (!b.done || !b.on || b.plenty) continue;
    const d = B[b.type];
    const inp = d.conv ? d.conv.in : d.gen && d.gen.in;
    if (inp) for (const k in inp) demand[k] = 1;
  }
  if (G.us.length || G.bs.some(b => b.q.length)) demand.food = 1;
  computeStockNeeds();
}

/** Wat je nu spaart: de stap naar het volgende tijdperk, of in het laatste tijdperk de sterrenpoort. */
function goalCost(): Cost {
  const next = AGE_UP[G.age + 1];
  if (next) return next.cost;
  // Een uitdaging heeft geen keuze hoe je wint; anders telt de poort alleen als je daarmee wilt winnen
  const gateWins = !!G.scenario || G.opts.victories.includes('stargate');
  return gateWins && !G.bs.some(b => b.type === 'stargate') ? B.stargate.cost : {};
}

/** Spaar je voor een gebouw? Dan kost dat zoveel. Kun je het betalen, of duurt het te lang, dan is het sparen klaar. */
function wishCost(): Cost {
  const { wish } = G;
  if (!wish) return {};
  const cost = buildCost(wish.type),
    paid = Object.keys(cost).every(k => G.res[k] >= cost[k]);
  if (!paid && G.t < wish.until) return cost;
  G.wish = null;
  return {};
}

/**
 * Wat een fabriek of pomp maakt. Leeg bij gebouwen die niets verbruiken (zoals een windmolen):
 * die hoeven nooit te pauzeren, want stilstaan spaart dan niets.
 */
function productOf(d: BuildingDef): string[] {
  if (d.pump) return [d.pump.res];
  if (d.conv && Object.keys(d.conv.in).length) return Object.keys(d.conv.out);
  return [];
}

/** Voedsel voor de volgende paar dorpelingen die het stamhuis traint, zolang er plek voor ze is. */
function trainingFood(): number {
  if (!G.autoTrain && G.trainQ <= 0) return 0;
  return Math.min(villagersToCome(), NEXT_VILLAGERS) * trainCost();
}

/**
 * Per grondstof: hoeveel je werkende gebouwen per minuut verbruiken, en hoeveel je op voorraad wilt hebben.
 * Daarna kijkt elke fabriek of pomp of er genoeg is van wat hij maakt: dan pauzeert hij vanzelf.
 */
function computeStockNeeds(): void {
  goal = goalCost();
  wished = wishCost();
  usePerMin = {};
  const use = (k: string, perMinute: number) => (usePerMin[k] = (usePerMin[k] || 0) + perMinute);
  // Centrales stoken alleen als de noodstroom van het stamhuis niet genoeg is
  const plantsBurn = powerDem > basePower(G.age);
  for (const b of G.bs) {
    if (!b.done || !b.on) continue;
    const d = B[b.type];
    if (d.conv && !b.plenty) {
      const speed = bRate(b) * mul('conv.speed');
      for (const k in d.conv.in) use(k, ((d.conv.in[k] * 60) / d.conv.t) * speed);
    }
    // Een centrale zonder zonlicht heeft altijd een stooktijd (t), zie data/buildings
    if (d.gen && d.gen.in && plantsBurn) for (const k in d.gen.in) use(k, (d.gen.in[k] * 60) / d.gen.t!);
  }
  // Voedsel: je volk en je leger eten elke minuut, en nieuwe dorpelingen kosten ook voedsel
  use('food', G.vs.length * VILLAGER_FOOD + armyUpkeep());
  wanted = {};
  for (const k of RKEYS) {
    const once = (goal[k] || 0) + (wished[k] || 0) + (k === 'food' ? trainingFood() : 0);
    wanted[k] = wantedStock({ goal: once, perMinute: usePerMin[k] || 0, age: G.age });
  }
  // Genoeg van het product? Dan pauzeert de fabriek (met twee grenzen, zodat hij niet hapert)
  for (const b of G.bs) {
    const made = productOf(B[b.type]);
    b.plenty = made.length > 0 && made.every(k => plentyOf(G.res[k], wanted[k], !!b.plenty));
  }
}
export function computeAvail(): void {
  findSources();
  avail = {};
  for (const r of GATHER) {
    const farm = r === 'food' && G.bs.some(b => b.type === 'farm' && b.done);
    if (farm || (RES[r].age <= G.age && hasSource(r))) avail[r] = 1;
  }
  // Olie pomp je op: is er een oliebron binnen je gebied waar je kunt komen? (de coach gebruikt dit)
  if (G.age >= RES.oil.age)
    avail.oil = nodeLists[NI.oil].some(i => {
      const x = i % W,
        y = (i / W) | 0;
      return node[i] === NI.oil && amt[i] > 0 && isUnl(x, y) && reachFromHome(x, y);
    });
}
export function litAt(x: number, y: number): boolean {
  for (const L of lights) if (dist(x, y, L.x, L.y) <= L.r - 0.3) return true;
  return false;
}
