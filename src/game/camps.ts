// Vijandelijke kampen: bewakers op hun post, een patrouille, elkaar te hulp komen, en groeien als je ze laat liggen.
import type { Building, Camp, Cost, Foe, Target } from '../types';
import { store } from '../core/store';
import { TAU } from '../config';
import {
  GROWN_HP,
  GROW_DAYS,
  GUARDED_WITHIN,
  MOST_GROWN,
  campGuards,
  campLoot as lootOf,
  patrolSize,
} from '../data/camps';
import { dist } from '../util/math';
import { mul } from './bonus';
import { spawnFoe } from './entities';
import { compass, isDead } from './military';
import { allBuildings, eachPlayer } from './players';
import { note } from './signals';
import { G } from './state';
import { canStand, moveToward } from './walking';

// Een kamp opzoeken op nummer. Elke bewaker vraagt dit elke speltik: daarom een opzoeklijst, die opnieuw
// gemaakt wordt als de lijst met kampen verandert.
let campMap = new Map<number, Camp>(),
  campMapOf: Camp[] | null = null,
  campMapLen = -1;
export function campById(id: number): Camp | undefined {
  if (campMapOf !== G.camps || campMapLen !== G.camps.length) {
    campMap = new Map(G.camps.map(c => [c.id, c]));
    campMapOf = G.camps;
    campMapLen = G.camps.length;
  }
  return campMap.get(id);
}

/** Het kamp dat deze plek bewaakt, als dat er is. */
export const campGuarding = (x: number, y: number): Camp | undefined =>
  G.camps.find(c => c.alive && dist(x, y, c.x + 1, c.y + 1) < GUARDED_WITHIN);

/** Wat jij krijgt als je dit kamp verovert. */
export const campLoot = (c: Camp): Cost => lootOf(c.tier, c.grown, mul('loot'));

/* ---------- Bewaken ---------- */

/** Zo ver van het midden loopt de patrouille haar rondes, en zo lang (seconden) duurt een heel rondje. */
const PATROL_AT = 6;
const PATROL_TIME = 60;
/** Tot zo ver van het kamp gaan de bewakers samen achter iemand aan. */
const GUARD_AT = 12;

/** Wie een kamp aanvalt, krijgt het hele kamp over zich heen: één bewaker roept de rest erbij. */
const alarms = new WeakMap<Camp, { target: Target; until: number }>();
function raiseAlarm(c: Camp, target: Target): void {
  alarms.set(c, { target, until: G.t + 5 });
}
function calledTo(c: Camp): Target | null {
  const alarm = alarms.get(c);
  if (!alarm || alarm.until < G.t || isDead(alarm.target)) return null;
  const { x, y } = alarm.target;
  return dist(x, y, c.x + 1, c.y + 1) < GUARD_AT ? alarm.target : null;
}

/** Bouwt iemand vlak bij een kamp, dan vallen de bewakers dat gebouw aan. Eén keer per seconde per kamp kijken. */
const nearCamp = new WeakMap<Camp, { until: number; building: Building | null }>();
function buildingNearCamp(c: Camp): Building | null {
  const known = nearCamp.get(c);
  if (known && known.until > G.t && !(known.building && known.building.dead)) return known.building;
  const building = allBuildings().find(b => dist(b.x, b.y, c.x, c.y) < 8) || null;
  nearCamp.set(c, { until: G.t + 1, building });
  return building;
}

/** Een kampbewaker. `look` zoekt wie er vlakbij hem staat. Geeft true als hij een doel heeft. */
export function guardCamp(f: Foe, dt: number, look: (f: Foe) => Target | null): boolean {
  const c = campById(f.camp);
  if (!c || !c.alive) {
    f.camp = 0;
    f.retreat = true;
    return false;
  }
  f.rt -= dt;
  // (zonder doel wachten we ook even: anders zoekt elke bewaker zonder doel elke tik opnieuw)
  if (f.rt <= 0 || (f.tgt && isDead(f.tgt))) {
    f.rt = 1;
    const seen = look(f);
    if (seen) raiseAlarm(c, seen);
    f.tgt = seen || calledTo(c) || buildingNearCamp(c);
  }
  if (f.tgt && dist(f.x, f.y, c.x + 1, c.y + 1) > GUARD_AT + 2) f.tgt = null;
  f.aggro = !!f.tgt;
  if (!f.tgt && dist(f.x, f.y, f.hx, f.hy) > 0.8) moveToward(f, f.hx, f.hy, dt, f.spd * 0.7);
  return !!f.tgt;
}

let untilPatrol = 0;
/** Af en toe: de patrouille van elk kamp krijgt een volgend punt op haar ronde. */
export function updateCamps(dt: number): void {
  untilPatrol -= dt;
  if (untilPatrol > 0) return;
  untilPatrol = 2.5;
  for (const [camp, guards] of guardsPerCamp())
    for (let k = 0; k < patrolSize(guards.length); k++) {
      const angle = (G.t / PATROL_TIME) * TAU + camp.id + k * Math.PI,
        x = camp.x + 1 + Math.cos(angle) * PATROL_AT,
        y = camp.y + 1 + Math.sin(angle) * PATROL_AT;
      if (!canStand(x, y)) continue; // water of een berg: hij slaat dit stukje over
      guards[k].hx = x;
      guards[k].hy = y;
    }
}
function guardsPerCamp(): Map<Camp, Foe[]> {
  const guards = new Map<Camp, Foe[]>();
  for (const f of G.foes) {
    const camp = f.camp && !f.dead && campById(f.camp);
    if (!camp) continue;
    const list = guards.get(camp);
    if (list) list.push(f);
    else guards.set(camp, [f]);
  }
  return guards;
}

/* ---------- Groeien ---------- */

/** De bewakers van een nieuw kamp, in een kring eromheen. */
export function spawnCampGuards(c: Camp): void {
  const n = campGuards(c.tier);
  for (let k = 0; k < n; k++) addGuard(c, k, n);
}
function addGuard(c: Camp, k: number, n: number): void {
  const angle = (k / n) * TAU;
  spawnFoe(
    c.tier === 5 && k % 2 ? 6 : c.tier, // het sterkste kamp heeft ook pantserwagens
    c.x + 1 + Math.cos(angle) * 2,
    c.y + 1 + Math.sin(angle) * 2,
    1 + c.tier * 0.15,
    c,
  );
}

/** Elke ochtend: een aangevallen kamp herstelt zich, en een kamp dat je met rust laat groeit langzaam. */
export function campsAtDawn(): void {
  const guards = guardsPerCamp();
  for (const c of G.camps) {
    if (!c.alive) continue;
    const here = guards.get(c)?.length ?? 0,
      full = campGuards(c.tier, c.grown);
    if (here < full || c.hp < c.mhp) {
      // Er is gevochten: ze vullen de rijen aan, en groeien voorlopig niet
      c.day = G.day;
      c.hp = Math.min(c.mhp, c.hp + c.mhp / 2);
      if (here < full) addGuard(c, here, full);
    } else if (G.day - (c.day ?? 1) >= GROW_DAYS && (c.grown ?? 0) < MOST_GROWN) grow(c, here);
  }
}
function grow(c: Camp, guards: number): void {
  c.day = G.day;
  c.grown = (c.grown ?? 0) + 1;
  c.mhp *= 1 + GROWN_HP;
  c.hp = c.mhp;
  addGuard(c, guards, guards + 1);
  // Wie er dichtbij woont, hoort ervan
  eachPlayer(() => {
    if (dist(c.x, c.y, G.home.x, G.home.y) > 45) return;
    store.notePos = [c.x + 1, c.y + 1];
    note(`Het kamp in het ${compass(c.x, c.y)} groeit: meer bewakers, maar ook meer buit.`, 'bad');
  });
}
