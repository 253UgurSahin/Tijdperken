// Wat vijanden doen: aanvallers, kampbewakers en soldaten van rivalen. Ze lopen, kiezen een doel en vechten.
import type { Building, Camp, Foe, Target, Unit, Villager } from '../types';
import { screenRight } from '../core/view';
import { B } from '../data/buildings';
import { FOES, UNITS } from '../data/units';
import { dist } from '../util/math';
import { placeBonus } from './aim';
import { atWarWithTeam, helpersNear } from './diplomacy';
import { isCharging } from './finale';
import { fire, hit, isDead, sideOf } from './military';
import { people } from './near';
import { allBuildings, manyPlayers } from './players';
import { rivalThink } from './rivals';
import { G } from './state';
import { spotAround } from './surround';
import { chase, gapTo, middle, moveToward, stepTo } from './walking';

// Een kamp opzoeken op nummer. Elke bewaker vraagt dit elke speltik: daarom een opzoeklijst, die opnieuw
// gemaakt wordt als de lijst met kampen verandert.
let campMap = new Map<number, Camp>(),
  campMapOf: Camp[] | null = null,
  campMapLen = -1;
function campById(id: number): Camp | undefined {
  if (campMapOf !== G.camps || campMapLen !== G.camps.length) {
    campMap = new Map(G.camps.map(c => [c.id, c]));
    campMapOf = G.camps;
    campMapLen = G.camps.length;
  }
  return campMap.get(id);
}

/* ---------- Een doel kiezen ---------- */

/**
 * Waar vijand f op afgaat. Eerst wie er vlakbij staat (van welke speler ook), en anders een gebouw van de speler
 * waar hij voor kwam. Een kampbewaker gaat nooit zelf op een gebouw af.
 */
export function foeTarget(f: Foe): Unit | Villager | Building | Foe | null {
  const reach = Math.max(f.camp ? 7 : 5.5, f.r + 0.5);
  const near = people.nearest(f.x, f.y, reach, e => {
    if (e.dead || e.hidden || !angryAt(f, e.owner)) return false;
    return e.kind === 'v' || !UNITS[e.k].fly || f.air || f.proj;
  });
  let best: Unit | Villager | Building | Foe | null = near,
    bestDistance = near ? dist(f.x, f.y, near.x, near.y) : reach;
  // Helpers van een bondgenoot vechten mee, dus vallen aanvallers ook hen aan
  for (const h of helpersNear(f.x, f.y, bestDistance)) {
    if (h.rival === f.rival) continue;
    const d = dist(f.x, f.y, h.x, h.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = h;
    }
  }
  return best || f.camp ? best : buildingToAttack(f);
}
function buildingToAttack(f: Foe): Building | null {
  let best: Building | null = null,
    bestDistance = Infinity;
  // Tijdens de finale gaan aanvallers liever op de sterrenpoort af (alsof hij 15 tegels dichterbij staat)
  const gateBias = isCharging() ? 15 : 0;
  for (const b of G.bs) {
    const at = middle(b),
      d = dist(f.x, f.y, at.x, at.y) - (B[b.type].def ? 3 : 0) - (b.type === 'stargate' ? gateBias : 0);
    if (d < bestDistance) {
      bestDistance = d;
      best = b;
    }
  }
  return best;
}
/** Valt deze vijand mensen van speler `nr` aan? Soldaten van een rivaal alleen wie ze aanvallen of met wie het oorlog is. */
function angryAt(f: Foe, nr: number): boolean {
  if (!f.rival || !manyPlayers()) return true;
  const team = G.players[nr].team;
  return (f.pl !== undefined && G.players[f.pl].team === team) || atWarWithTeam(f.rival, team);
}

// Bouwt iemand vlak bij een kamp, dan vallen de bewakers dat gebouw aan. Eén keer per seconde per kamp kijken.
const nearCamp = new WeakMap<Camp, { until: number; building: Building | null }>();
function buildingNearCamp(c: Camp): Building | null {
  const known = nearCamp.get(c);
  if (known && known.until > G.t && !(known.building && known.building.dead)) return known.building;
  const building = allBuildings().find(b => dist(b.x, b.y, c.x, c.y) < 8) || null;
  nearCamp.set(c, { until: G.t + 1, building });
  return building;
}

/* ---------- Elke speltik ---------- */

export function fUpdate(f: Foe, dt: number): void {
  f.anim += dt;
  f.cd = Math.max(0, f.cd - dt);
  if (f.flash) f.flash -= dt;
  if (f.swing && f.swing > 0) f.swing -= dt;
  if (f.retreat) {
    fadeAway(f, dt);
    return;
  }
  const hasTarget = f.camp ? guardCamp(f, dt) : f.rival ? rivalThink(f, dt) : raid(f, dt);
  if (hasTarget && f.tgt) fight(f, f.tgt, dt);
}

/** Hij trekt zich terug: hij loopt van je dorp weg en verdwijnt langzaam uit beeld. */
function fadeAway(f: Foe, dt: number): void {
  f.alpha -= dt * 0.35;
  const dx = f.x - G.home.x,
    dy = f.y - G.home.y,
    d = Math.hypot(dx, dy) || 1;
  f.x += (dx / d) * f.spd * dt;
  f.y += (dy / d) * f.spd * dt;
  if (f.alpha <= 0) f.dead = true;
}

/** Een kampbewaker. Geeft true als hij een doel heeft. */
function guardCamp(f: Foe, dt: number): boolean {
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
    f.tgt = foeTarget(f) || buildingNearCamp(c);
  }
  if (f.tgt && dist(f.x, f.y, f.hx, f.hy) > 12) f.tgt = null;
  f.aggro = !!f.tgt;
  if (!f.tgt && dist(f.x, f.y, f.hx, f.hy) > 0.8) moveToward(f, f.hx, f.hy, dt, f.spd * 0.7);
  return !!f.tgt;
}

/** Een aanvaller. Geeft true als hij een doel heeft. */
function raid(f: Foe, dt: number): boolean {
  f.rt -= dt;
  if (!f.tgt || isDead(f.tgt) || f.rt <= 0) {
    const next = foeTarget(f);
    if (next !== f.tgt) f.path = null;
    f.tgt = next;
    f.rt = 2;
  }
  return !!f.tgt;
}

/* ---------- Vechten ---------- */

function fight(f: Foe, t: Target, dt: number): void {
  const spot = () => spotAround(f, t, f.r >= 2 ? f.r - 0.5 : f.r * 0.55);
  if (gapTo(f.x, f.y, t) > f.r) {
    const { x, y } = spot();
    chase(f, x, y, dt, f.spd);
    return;
  }
  f.path = null;
  const at = middle(t);
  f.dir = screenRight(at.x - f.x, at.y - f.y) < 0 ? -1 : 1;
  if (f.cd <= 0) strike(f, t);
  else if (f.cd > 0.15) {
    // Tussen twee klappen door schuift hij naar zijn eigen plek rond het doel: zo is er plaats voor meer
    const { x, y } = spot();
    if (dist(f.x, f.y, x, y) > 0.35) stepTo(f, x, y, f.spd * 0.7 * dt);
  }
}
function strike(f: Foe, t: Target): void {
  f.cd = f.rate;
  f.swing = 0.2;
  const dmg = f.dmg * placeBonus(f, t);
  if (!f.proj) {
    hit(t, dmg, sideOf(f));
    return;
  }
  fire(f, f.x, f.y, t, {
    dmg,
    foe: f.helper ? 0 : 1, // een helper van een bondgenoot schiet op jouw vijanden
    ally: !!f.helper,
    allyOf: f.helper ? f.rival : 0,
    col: f.air ? '#ff6a5a' : '#ff9b6b',
    big: f.big,
    splash: f.splash ?? (f.big ? 1 : 0),
    h0: f.air ? 22 : 12,
    snd: f.uk ? f.snd : FOES[f.type].snd, // een rivaal heeft gewone soldaten, met hun eigen geluid
  });
}
