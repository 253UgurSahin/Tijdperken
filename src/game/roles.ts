// Wat vijanden met een rol doen: een dief steelt, een brandstichter gooit fakkels, een stormram gaat naar je muren.
import type { Building, Foe, Target, Villager } from '../types';
import { store } from '../core/store';
import { TAU } from '../config';
import { B } from '../data/buildings';
import { ROLES, TORCH_EVERY, stolenAmount } from '../data/foes';
import { GATHER, RES } from '../data/resources';
import { dist } from '../util/math';
import { leaveBand, runAway } from './bands';
import { litAt } from './caches';
import { floater } from './fx';
import { canBurn, setOnFire } from './fire';
import { people } from './near';
import { ownPerPlayer } from './perplayer';
import { asPlayer } from './players';
import { note, sfx, toast } from './signals';
import { G } from './state';
import { canStand, middle, moveToward } from './walking';

/* ---------- Waar ze op af gaan ---------- */

/**
 * Het doel dat bij zijn rol past, of null als hij gewoon moet vechten. De speler die aan de beurt is, is de speler
 * waar deze vijand voor kwam.
 */
export function roleTarget(f: Foe): Target | null {
  switch (f.role) {
    case 'wolf':
      return prey(f);
    case 'thief':
      return closest(f, b => !!B[b.type].drop);
    case 'torch':
      return closest(f, b => !!B[b.type].pop && b.type !== 'townhall' && canBurn(b)) ?? closest(f, canBurn);
    case 'ram':
      return closest(f, b => !!B[b.type].wall || !!B[b.type].def);
    case 'sneak':
      return loneVillager(f) ?? unguarded(f);
    default:
      return null;
  }
}

/** Het dichtstbijzijnde gebouw dat voldoet. */
function closest(f: Foe, fits: (b: Building) => boolean): Building | null {
  let best: Building | null = null,
    bestDistance = Infinity;
  for (const b of G.bs) {
    const at = middle(b),
      d = dist(f.x, f.y, at.x, at.y);
    if (d < bestDistance && fits(b)) {
      bestDistance = d;
      best = b;
    }
  }
  return best;
}

/** Een wolf jaagt op mensen in het donker. Wie bij een vuur staat laat hij met rust, tenzij die hem slaat. */
function prey(f: Foe): Target | null {
  return people.nearest(f.x, f.y, 15, e => {
    if (e.dead || e.hidden) return false;
    return !litAt(e.x, e.y) || (e.kind === 'u' && e.tgt === f);
  });
}

/** Een dorpeling buiten, zonder soldaat in de buurt. */
function loneVillager(f: Foe): Villager | null {
  let best: Villager | null = null,
    bestDistance = 45;
  for (const v of G.vs) {
    if (v.hidden || v.dead) continue;
    const d = dist(f.x, f.y, v.x, v.y);
    if (d >= bestDistance || G.us.some(u => !u.hidden && dist(u.x, u.y, v.x, v.y) < 5)) continue;
    bestDistance = d;
    best = v;
  }
  return best;
}

/** Iedereen binnen? Dan zoekt een sluiper het gebouw waar niemand op let. */
function unguarded(f: Foe): Building | null {
  const guards = [
    ...G.us.filter(u => !u.hidden),
    ...G.bs.filter(b => b.done && B[b.type].def).map(b => middle(b)),
  ];
  let best: Building | null = null,
    bestScore = -Infinity;
  for (const b of G.bs) {
    if (!b.done || B[b.type].wall || B[b.type].def) continue;
    const at = middle(b),
      alone = Math.min(12, ...guards.map(g => dist(g.x, g.y, at.x, at.y))),
      score = alone - 0.4 * dist(f.x, f.y, at.x, at.y);
    if (score > bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}

/* ---------- Wat ze doen ---------- */

/** Zo lang (seconden) sluipt een wolf om het dorp heen voordat de honger het wint van zijn angst voor vuur. */
const PROWL_FOR = 30;
/** Zo ver van het midden van het dorp blijft hij dan: net buiten het licht. */
const PROWL_AT = 9;
/** Een wolf met minder dan dit deel van zijn levens gaat ervandoor. */
const WOLF_HURT = 0.4;

/** Een wolf zonder prooi loopt rondjes om het dorp. Geeft false als hij daar genoeg van heeft. */
export function prowl(f: Foe, dt: number): boolean {
  if (f.hp < f.mhp * WOLF_HURT) {
    runAway(f);
    return true;
  }
  if (f.tgt) return false;
  f.work = (f.work ?? 0) + dt;
  if (f.work > PROWL_FOR) return false;
  // Steeds een stukje verder op de cirkel, vanaf waar hij nu staat (een huis of een boom op zijn weg slaat hij over)
  const { x, y } = G.home,
    now = Math.atan2(f.y - y, f.x - x);
  for (let step = 0.35; step < TAU; step += 0.35) {
    const goalX = x + Math.cos(now + step) * PROWL_AT,
      goalY = y + Math.sin(now + step) * PROWL_AT;
    if (!canStand(goalX, goalY)) continue;
    moveToward(f, goalX, goalY, dt, f.spd * 0.6);
    return true;
  }
  return false;
}

/** Zo dichtbij moet iemand (of een toren) zijn om een sluiper te zien. */
const SEEN_AT = 4.5;
/** Een sluiper is niet te zien, tot hij vlakbij komt of toeslaat. */
export function sneakAlong(f: Foe): void {
  const near = (x: number, y: number) => dist(f.x, f.y, x, y) < SEEN_AT,
    seen =
      !!people.nearest(f.x, f.y, SEEN_AT, e => !e.hidden && !e.dead) ||
      G.bs.some(b => b.done && !!B[b.type].def && near(middle(b).x, middle(b).y));
  f.sly = !seen && !f.flash && f.cd <= 0;
  f.alpha = f.sly ? 0.3 : 1;
}

/**
 * Een klap die bij zijn rol hoort. Geeft true als het geen gewone klap meer is: een dief pakt spullen in plaats van
 * te slaan.
 */
export function roleStrike(f: Foe, t: Target): boolean {
  if (t.kind !== 'b') return false;
  if (f.role === 'torch') {
    // Eerst een nieuwe fakkel aansteken: zo staat niet meteen het hele dorp in brand
    if (canBurn(t) && G.t >= (f.work ?? 0)) {
      f.work = G.t + TORCH_EVERY;
      asPlayer(G.players[t.owner], () => setOnFire(t));
    }
    return false;
  }
  if (f.role !== 'thief' || !B[t.type].drop) return false;
  // Twee keer graaien, en dan is de zak vol
  f.work = (f.work ?? 0) + 1;
  if (f.work >= 2) asPlayer(G.players[t.owner], () => steal(f));
  return true;
}
/** Zoveel harder (of zachter) slaat hij door zijn rol. */
export const roleDamage = (f: Foe, t: Target): number =>
  f.role && (t.kind === 'b' || t.kind === 'rb') ? (ROLES[f.role].siege ?? 1) : 1;

// Wanneer deze speler voor het laatst hoorde dat er een dief bezig is
interface Told {
  at: number;
}
let told: Told = { at: -99 };
ownPerPlayer({ fresh: () => ({ at: -99 }), take: () => told, put: mine => (told = mine) });

/** De dief neemt een deel mee van wat er het meest ligt, en rent weg. */
function steal(f: Foe): void {
  const res = GATHER.reduce((a, b) => (G.res[b] > G.res[a] ? b : a)),
    amt = stolenAmount(G.res[res], G.age);
  f.work = 0;
  // Niets te halen? Dan vecht hij maar gewoon mee
  if (amt < 5) {
    f.role = undefined;
    f.tgt = null;
    return;
  }
  G.res[res] -= amt;
  f.loot = { res, amt };
  leaveBand(f);
  runAway(f);
  const text = `Een dief gaat ervandoor met ${amt} ${RES[res].n.toLowerCase()}!`;
  store.notePos = [f.x, f.y];
  if (G.t - told.at < 15) return note(text, 'bad');
  told.at = G.t;
  toast(`${text} Versla hem voordat hij weg is.`, 'bad');
  sfx('bad');
}
/** De dief is verslagen: de spullen gaan terug naar wie ze van waren. */
export function lootBack(f: Foe): void {
  const { res, amt } = f.loot!,
    owner = G.players[f.pl ?? 0];
  f.loot = null;
  owner.res[res] += amt;
  floater(f.x, f.y, `+${amt} terug`, RES[res].c);
  asPlayer(owner, () => note(`Je krijgt ${amt} ${RES[res].n.toLowerCase()} terug van de dief.`, 'good'));
}
/** Hij is ontkomen. */
export function gotAway(f: Foe): void {
  if (!f.loot) return;
  const { res, amt } = f.loot;
  f.loot = null;
  note(`Een dief is ontkomen met ${amt} ${RES[res].n.toLowerCase()}.`, 'bad');
}

/** Maak van een gewone vijand een dief, een schutter, een aanvoerder, ... */
export function giveRole(f: Foe): void {
  if (!f.role) return;
  const role = ROLES[f.role];
  f.hp *= role.hp;
  f.mhp *= role.hp;
  f.dmg *= role.dmg;
  f.spd *= role.spd;
  if (role.r && role.r > f.r) {
    f.r = role.r;
    f.proj = true;
  }
  // Een stormram is geen ruiter maar een zwaar gevaarte
  if (f.role === 'ram') {
    f.big = true;
    f.ride = false;
  }
}
