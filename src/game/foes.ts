// Wat vijanden doen: aanvallers, kampbewakers en soldaten van rivalen. Ze lopen, kiezen een doel en vechten.
import type { Building, Foe, Target, Unit, Villager } from '../types';
import { screenRight } from '../core/view';
import { B } from '../data/buildings';
import { FOES, UNITS } from '../data/units';
import { dist } from '../util/math';
import { LEADER_BONUS } from '../data/foes';
import { pickVictim, placeBonus } from './aim';
import { attackersOf } from './bands';
import { reachOf } from './bodies';
import { guardCamp } from './camps';
import { atWarWithTeam, helpersNear } from './diplomacy';
import { isCharging } from './finale';
import { bonusAgainst, fire, hit, isDead, sideOf } from './military';
import { manyPlayers } from './players';
import { rivalThink } from './rivals';
import { gotAway, prowl, roleDamage, roleStrike, roleTarget, sneakAlong } from './roles';
import { G } from './state';
import { spotAround } from './surround';
import { chase, gapTo, middle, moveToward, stepTo } from './walking';

/* ---------- Een doel kiezen ---------- */

/**
 * Waar vijand f op afgaat. Eerst wie er vlakbij staat (van welke speler ook), en anders een gebouw van de speler
 * waar hij voor kwam. Een kampbewaker gaat nooit zelf op een gebouw af.
 */
export function foeTarget(f: Foe): Unit | Villager | Building | Foe | null {
  const reach = sightOf(f);
  // Geschut van een rivaal is er voor je gebouwen, niet voor wie er toevallig langsloopt
  if (f.uk && UNITS[f.uk].bonus?.vs === 'camp' && f.mode === 'raid') {
    const building = buildingToAttack(f);
    if (building) return building;
  }
  const near = nearbyVictim(f, reach);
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
/** Zo ver kijkt hij om zich heen. */
const sightOf = (f: Foe): number => Math.max(f.camp ? 7 : 5.5, reachOf(f) + 0.5);
/** Wie er vlakbij staat en waar hij het liefst mee vecht (zie pickVictim in game/aim.ts). */
const nearbyVictim = (f: Foe, reach = sightOf(f)): Unit | Villager | null =>
  pickVictim(f, reach, e => {
    if (e.dead || e.hidden || !angryAt(f, e.owner)) return false;
    return e.kind === 'v' || !UNITS[e.k].fly || f.air || f.proj;
  });
function buildingToAttack(f: Foe): Building | null {
  let best: Building | null = null,
    bestScore = Infinity;
  // Tijdens de finale gaan aanvallers liever op de sterrenpoort af (alsof hij 15 tegels dichterbij staat)
  const gateBias = isCharging() ? 15 : 0;
  for (const b of G.bs) {
    const at = middle(b);
    let score = dist(f.x, f.y, at.x, at.y);
    if (B[b.type].def) score -= 3;
    if (b.type === 'stargate') score -= gateBias;
    // Staan er al veel om dit gebouw heen, dan kiest hij liever een ander
    if (b !== f.tgt) score += Math.min(8, attackersOf(b) * 0.5);
    if (score < bestScore) {
      bestScore = score;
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
  const hasTarget = f.camp ? guardCamp(f, dt, foeTarget) : f.rival ? rivalThink(f, dt) : raid(f, dt);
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

/** Een aanvaller van deze nacht. Geeft true als hij een doel heeft. */
function raid(f: Foe, dt: number): boolean {
  if (f.plan === 'flee') {
    flee(f, dt);
    return false;
  }
  f.rt -= dt;
  if (!f.tgt || isDead(f.tgt) || f.rt <= 0) {
    // Nog aan het verzamelen: dan let hij alleen op wie er vlakbij komt
    const next = f.plan === 'gather' ? nearbyVictim(f) : roleTarget(f) || (f.role !== 'wolf' && foeTarget(f));
    if (next !== f.tgt) f.path = null;
    f.tgt = next || null;
    f.rt = 1.5 + Math.random();
  }
  if (f.role === 'sneak') sneakAlong(f);
  if (f.role === 'wolf' && f.plan !== 'gather') {
    if (prowl(f, dt)) return false;
    f.tgt ??= foeTarget(f); // de honger wint: nu valt hij toch het dorp aan
  }
  if (!f.tgt && f.plan === 'gather') moveToward(f, f.hx, f.hy, dt, f.spd);
  return !!f.tgt;
}

/** Op de vlucht: terug naar waar hij vandaan kwam. Daar verdwijnt hij uit beeld. */
function flee(f: Foe, dt: number): void {
  if (!moveToward(f, f.hx, f.hy, dt, f.spd * 1.15) && G.t < f.until!) return;
  f.retreat = true;
  gotAway(f);
}

/* ---------- Vechten ---------- */

function fight(f: Foe, t: Target, dt: number): void {
  const gap = gapTo(f.x, f.y, t);
  if (gap > reachOf(f)) {
    const { x, y } = spotAround(f, t);
    // Van ver weg loopt de groep samen op, in het tempo van de langzaamste (zie game/bands.ts)
    chase(f, x, y, dt, f.pace && !f.rival && gap > 9 ? f.pace : f.spd);
    return;
  }
  f.path = null;
  const at = middle(t);
  f.dir = screenRight(at.x - f.x, at.y - f.y) < 0 ? -1 : 1;
  if (f.cd <= 0) strike(f, t);
  else if (keepAway(f, t, dt)) return;
  else if (f.cd > 0.15) {
    // Tussen twee klappen door schuift hij naar zijn eigen plek rond het doel: zo is er plaats voor meer
    const { x, y } = spotAround(f, t);
    if (dist(f.x, f.y, x, y) > 0.35) stepTo(f, x, y, f.spd * 0.7 * dt);
  }
}
/** Een schutter stapt achteruit voor iemand die van dichtbij met hem wil vechten. */
function keepAway(f: Foe, t: Target, dt: number): boolean {
  const shy = f.role === 'archer' || (f.rival && f.r >= 3);
  if (!shy || !f.proj || f.big || f.air || f.cd < 0.2 || t.kind !== 'u' || UNITS[t.k].proj) return false;
  const d = dist(f.x, f.y, t.x, t.y);
  if (d > 1.8 || d < 0.01) return false;
  stepTo(f, f.x + (f.x - t.x) / d, f.y + (f.y - t.y) / d, f.spd * 0.6 * dt);
  return true;
}
function strike(f: Foe, t: Target): void {
  f.cd = f.rate;
  f.swing = 0.2;
  if (roleStrike(f, t)) return;
  const dmg =
    f.dmg *
    placeBonus(f, t) *
    roleDamage(f, t) *
    (f.led ? LEADER_BONUS : 1) *
    // Een soldaat van een rivaal is net zo sterk tegen zijn tegenhanger als die van jou
    (f.uk ? bonusAgainst(f.uk, t) : 1);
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
