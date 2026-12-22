// Wat soldaten doen: lopen, op wacht staan, vechten, en daarna de volgende opdracht uit hun rij.
import type { Building, Camp, Foe, RivalBuilding, Target, Unit, Villager } from '../types';
import { screenRight } from '../core/view';
import { UNITS } from '../data/units';
import { dist } from '../util/math';
import { nearestRivalBuilding, nextRivalBuilding } from './rivals';
import { pickEnemy, placeBonus } from './aim';
import { veteranMul } from './army';
import { reachOf } from './bodies';
import { add, mul } from './bonus';
import { restInside, walkInside } from './crew';
import {
  armyHungry,
  bonusAgainst,
  fire,
  hit,
  isDead,
  isIntruder,
  nearestEnemyBuilding,
  nearestIntruder,
} from './military';
import { foesAbout, people } from './near';
import { orderDone } from './orders';
import { isOpponent } from './players';
import { sfxAt } from './signals';
import { G } from './state';
import { spotAround } from './surround';
import { armsMul } from './upgrades';
import { chase, gapTo, middle, moveToward, stepTo } from './walking';

/** Zoveel seconden tussen twee keer om zich heen kijken. */
const LOOK_EVERY = 0.4;
/** Zo ver van zijn post gaat een soldaat op wacht hoogstens achter een vijand aan. */
const GUARD_RANGE = 11;

/** Eén speltik van een soldaat (van de speler die aan de beurt is). */
export function uUpdate(u: Unit, dt: number): void {
  const speed = UNITS[u.k].spd * mul('army.speed') * mul('move.all');
  u.anim += dt;
  u.cd -= dt;
  if (u.flash) u.flash -= dt;
  if (u.hidden) return restInside(u, dt); // hij zit in een toren
  if (u.swing && u.swing > 0) u.swing -= dt;
  heal(u, dt);
  if (u.tgt && isDead(u.tgt)) targetGone(u);
  u.scan -= dt;
  if (u.scan <= 0) {
    u.scan = LOOK_EVERY;
    lookAround(u);
  }
  if (u.tgt) fight(u, u.tgt, dt, speed);
  else walk(u, dt, speed);
}

/** Rusten op wacht geneest. Met honger geneest niemand (zie armyHungry). */
function heal(u: Unit, dt: number): void {
  if (u.hp >= u.mhp || armyHungry()) return;
  const resting = u.order === 'guard' && !u.tgt ? 1.5 : 0,
    bonus = 2 * add('heal'); // het leger geneest dubbel zo snel als het volk
  u.hp = Math.min(u.mhp, u.hp + dt * (resting + bonus));
}

/* ---------- Om zich heen kijken ---------- */

/** Zoek een vijand die bij zijn opdracht past. */
function lookAround(u: Unit): void {
  // Gewoon lopen is gewoon lopen: zo kun je ook wegkomen uit een gevecht. Vechten onderweg = aanvalsmars.
  if (u.order === 'move' || u.order === 'enter') return;
  if (u.tgt && u.order === 'attack') return;
  const U = UNITS[u.k],
    stance = u.stance || 'guard',
    roaming = u.order === 'amove' || u.order === 'patrol',
    sight = roaming ? 8 : stance === 'hold' ? 0.3 : stance === 'aggr' ? GUARD_RANGE : 7,
    // Wie ver kan schieten, kijkt ook verder
    reach = stance === 'hold' && !roaming ? reachOf(u) + sight : Math.max(sight, reachOf(u) + 1);
  watchBehind(u);
  const enemy = pickEnemy(u, reach),
    // In een aanvalsmars of op achtervolgen ook gebouwen in de buurt; geschut kiest die het liefst
    siege = U.bonus?.vs === 'camp',
    building = (roaming || stance === 'aggr') && (siege || !enemy) ? hostileBuilding(u, reach) : null,
    target = siege ? building || enemy : enemy || building;
  if (target) {
    if (mayGoAfter(u, target, stance)) setTarget(u, target);
    return;
  }
  // Op wacht verdedigt hij je land vanzelf, ook ver van zijn post. Daarna loopt hij terug.
  const defender = u.order === 'guard' && stance !== 'hold';
  if (u.tgt && u.order === 'guard' && dist(u.x, u.y, u.gx, u.gy) > 10 && !(defender && intrudes(u.tgt)))
    setTarget(u, null);
  if (!u.tgt && defender) setTarget(u, helpFriend(u) || nearestIntruder(u.x, u.y, U.air));
}
const intrudes = (t: Target): boolean => (t.kind === 'f' || t.kind === 'u') && isIntruder(t);

function setTarget(u: Unit, t: Target | null): void {
  if (t === u.tgt) return;
  u.tgt = t;
  u.path = null;
}

/** Op wacht gaat hij niet te ver van zijn post af; met een andere opdracht of op achtervolgen wel. */
function mayGoAfter(u: Unit, t: Target, stance: string): boolean {
  if (stance === 'aggr' || u.order !== 'guard') return true;
  const at = middle(t),
    reach = reachOf(u);
  return dist(at.x, at.y, u.gx, u.gy) < (stance === 'hold' ? reach + 0.5 : Math.max(GUARD_RANGE, reach + 2));
}

/** Vecht er een vriend vlakbij? Dan helpt hij mee, ook als hij die vijand zelf nog niet zag. */
function helpFriend(u: Unit): Target | null {
  const friend = people.nearest(
    u.x,
    u.y,
    9,
    e => e.kind === 'u' && e !== u && e.owner === u.owner && e.cd > 0 && !!e.tgt && !isDead(e.tgt),
  );
  const target = friend?.kind === 'u' ? friend.tgt : null;
  if (!target || (target.kind !== 'f' && target.kind !== 'u')) return null;
  const flying = target.kind === 'f' ? target.air : UNITS[target.k].fly;
  if (flying && !UNITS[u.k].air) return null;
  return dist(target.x, target.y, u.x, u.y) < 13 ? target : null;
}

/**
 * Een kamp of gebouw van een vijand in de buurt. Alleen van wie het oorlog mee is: zo begin je niet per ongeluk een
 * oorlog.
 */
function hostileBuilding(u: Unit, reach: number): Target | null {
  let best: Camp | RivalBuilding | Building | null = nearestRivalBuilding(u.x, u.y, reach, 0, true);
  best ??= nearestEnemyBuilding(u.x, u.y, reach);
  if (best) return best;
  return G.camps.find(c => c.alive && dist(u.x, u.y, c.x + 1, c.y + 1) < reach) ?? null;
}

/* ---------- Vechten ---------- */

/** Het doel is er niet meer: verder met het volgende, of de opdracht zit erop. */
function targetGone(u: Unit): void {
  const fallen = u.tgt!,
    next = u.order === 'attack' ? nextTarget(u) : null;
  setTarget(u, next);
  u.scan = 0; // meteen weer om zich heen kijken
  if (next || u.order !== 'attack') return;
  // In een veroverde stad blijven ze staan; na een gevecht met vijanden lopen ze terug naar hun post
  if (fallen.kind === 'rb' || fallen.kind === 'b') {
    u.gx = u.x;
    u.gy = u.y;
  }
  orderDone(u);
}
/** Wat nu? Een muur: door naar het echte doel. Een gebouw: het volgende gebouw. */
function nextTarget(u: Unit): Target | null {
  const fallen = u.tgt!;
  if (u.breach && u.breach.wall === fallen) return isDead(u.breach.goal) ? null : u.breach.goal;
  if (fallen.kind === 'rb') return nextRivalBuilding(fallen);
  if (fallen.kind === 'b') return nearestEnemyBuilding(fallen.x, fallen.y, 14, fallen.owner);
  return null;
}

function fight(u: Unit, t: Target, dt: number, speed: number): void {
  const holding = u.stance === 'hold' && u.order === 'guard';
  if (gapTo(u.x, u.y, t) <= reachOf(u)) {
    if (u.cd <= 0) strike(u, t);
    // Tussen twee klappen door: afstand houden, of verder naar zijn eigen plek rond het doel
    else if (!holding && !stepBack(u, dt, speed)) closeIn(u, t, dt, speed);
    if (!u.path?.length) faceTarget(u, t);
    return;
  }
  if (holding) {
    u.tgt = null;
    return;
  }
  const spot = spotAround(u, t);
  chase(u, spot.x, spot.y, dt, speed);
}

function faceTarget(u: Unit, t: Target): void {
  const at = middle(t);
  u.dir = screenRight(at.x - u.x, at.y - u.y) < 0 ? -1 : 1;
}

/** Een klap of een schot. */
function strike(u: Unit, t: Target): void {
  const U = UNITS[u.k];
  u.cd = U.rate;
  u.swing = 0.2;
  u.path = null;
  if (U.proj)
    fire(u, u.x, u.y, t, {
      dmg: udmg(u, t),
      splash: U.splash,
      big: U.big,
      col: U.fly ? '#7ff7ff' : U.splash ? '#ffbd6b' : '#fff3c4',
      h0: U.fly ? 22 : 12,
      snd: U.snd,
    });
  else {
    if (U.snd) sfxAt(U.snd, u.x, u.y, 0.15);
    hit(t, udmg(u, t), u.owner, u);
  }
}

/**
 * Schade tegen doel t: basis × waar hij sterk tegen is × waar hij staat (heuvel, in de rug) × wapens × onderzoek ×
 * rang. Met honger (geen voedsel) doet het leger half zoveel schade.
 */
function udmg(u: Unit, t: Target): number {
  return (
    UNITS[u.k].dmg *
    bonusAgainst(u.k, t) *
    placeBonus(u, t) *
    armsMul() *
    mul('army.dmg') *
    (u.k === 'drone' || u.k === 'exo' ? mul('robot.dmg') : 1) *
    veteranMul(u) *
    (armyHungry() ? 0.5 : 1)
  );
}

/** Hij kan het doel al raken, maar schuift tussen twee klappen door naar zijn eigen plek: zo is er plaats voor meer. */
function closeIn(u: Unit, t: Target, dt: number, speed: number): void {
  if (u.cd < 0.15) return;
  const spot = spotAround(u, t);
  if (dist(u.x, u.y, spot.x, spot.y) > 0.35) stepTo(u, spot.x, spot.y, speed * 0.7 * dt);
}

/** Wie van dichtbij vecht en binnen deze afstand komt, daar stapt een schutter voor achteruit. */
const TOO_CLOSE = 1.8;
/** Achteruit gaat het langzamer: een vijand haalt hem dus altijd in. */
const BACKWARDS = 0.6;

/** Een schutter onthoudt wie er te dichtbij komt (niet als hij moet blijven staan). */
function watchBehind(u: Unit): void {
  const U = UNITS[u.k];
  if (U.r < 3 || U.big || U.splash || u.stance === 'hold') return;
  const close = (e: Foe | Unit | Villager) =>
    e.kind === 'f'
      ? !e.retreat && !e.proj && e.tgt === u
      : e.kind === 'u' && !e.hidden && isOpponent(e.owner) && !UNITS[e.k].proj;
  u.wary =
    foesAbout.nearest(u.x, u.y, TOO_CLOSE + 0.8, close) ?? people.nearest(u.x, u.y, TOO_CLOSE + 0.8, close);
}
function stepBack(u: Unit, dt: number, speed: number): boolean {
  const e = u.wary;
  if (!e || isDead(e) || u.cd < 0.2) return false;
  const d = dist(u.x, u.y, e.x, e.y);
  // (op wacht loopt hij niet eindeloos achteruit)
  if (d > TOO_CLOSE || d < 0.01 || (u.order === 'guard' && dist(u.x, u.y, u.gx, u.gy) > 6)) return false;
  stepTo(u, u.x + (u.x - e.x) / d, u.y + (u.y - e.y) / d, speed * BACKWARDS * dt);
  return true;
}

/* ---------- Lopen ---------- */

function walk(u: Unit, dt: number, speed: number): void {
  if (u.order === 'enter') return walkInside(u, dt, speed);
  if (u.order === 'guard') {
    // Terug naar zijn post
    if (dist(u.x, u.y, u.gx, u.gy) > 0.8 || u.path) moveToward(u, u.gx, u.gy, dt, speed);
    return;
  }
  // In formatie lopen ze samen in het tempo van de langzaamste (zie game/formation.ts).
  // Vechten doen ze wel op hun eigen snelheid.
  const pace =
    u.pace && u.order !== 'attack' ? Math.min(speed, u.pace * mul('army.speed') * mul('move.all')) : speed;
  if (!moveToward(u, u.gx, u.gy, dt, pace)) return;
  if (u.order === 'patrol') turnAround(u);
  else orderDone(u);
}
/** Bij patrouilleren loopt hij heen en weer tussen twee punten. */
function turnAround(u: Unit): void {
  const { gx, gy } = u;
  u.gx = u.px!;
  u.gy = u.py!;
  u.px = gx;
  u.py = gy;
  u.path = null;
}
