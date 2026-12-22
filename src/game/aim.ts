// Slim vechten: wie val je aan, en wanneer tellen je klappen harder? Voor soldaten én vijanden gelden dezelfde regels.
import type { Foe, Target, Unit, Villager } from '../types';
import { W } from '../config';
import { BACK_BONUS, HILL_BONUS } from '../data/army';
import { UNITS, bonusMul, type BonusTarget } from '../data/units';
import { BIOME, biome } from '../world/world';
import { byHand } from './bodies';
import { fairTarget } from './diplomacy';
import { foesAbout, people } from './near';
import { allUnits, isOpponent, manyPlayers } from './players';
import { G } from './state';
import { roomAround } from './surround';

/** Hoeveel soldaten er al op een doel af gaan, en hoeveel schade hun volgende klap samen doet. */
interface Aimed {
  count: number;
  damage: number;
}
let aimed = new Map<Target, Aimed>(),
  aimedAt = NaN,
  aimedIn: unknown = null;

/** Wie mikt op wie? Een paar keer per seconde opnieuw geteld. */
function aimedNow(): Map<Target, Aimed> {
  if (Math.abs(G.t - aimedAt) < 0.25 && aimedIn === G.players) return aimed;
  aimed = new Map();
  aimedAt = G.t;
  aimedIn = G.players;
  for (const u of allUnits()) if (u.tgt) addAim(u, u.tgt);
  return aimed;
}
function addAim(u: Unit, t: Target): void {
  const on = aimed.get(t) ?? { count: 0, damage: 0 };
  on.count++;
  on.damage += UNITS[u.k].dmg;
  aimed.set(t, on);
}

/** Is het doel een ruiter, een schutter, ...? Bij een soldaat van een speler staat dat bij zijn soort. */
const kindOf = (e: Foe | Unit | Villager): BonusTarget =>
  e.kind === 'u' ? { ...UNITS[e.k], kind: 'u', air: UNITS[e.k].fly } : e;

/**
 * Hoe graag soldaat u dit doel wil, in tegels: hoe lager, hoe liever. Een doel dat 2 punten lager uitkomt, mag dus
 * 2 tegels verder weg staan. Dichtbij gaat voor, maar ook: wie hem slaat, waar hij sterk tegen is, en wie bijna
 * verslagen is. Wie al genoeg aanvallers heeft, laat hij met rust.
 */
function wish(u: Unit, e: Foe | Unit | Villager, distance: number): number {
  const U = UNITS[u.k],
    current = e === u.tgt,
    on = aimed.get(e);
  let score = distance;
  if (current) score -= 1.5; // niet steeds van doel wisselen
  if (e.kind !== 'v' && e.tgt === u) score -= 1.5;
  if (e.kind === 'v') score += 6; // dorpelingen van een tegenstander pas als er geen soldaten meer zijn
  if (e.kind === 'f' && e.loot) score -= 3; // een dief: pak hem voordat hij ervandoor is
  score -= (bonusMul(U, kindOf(e)) - 1) * 2;
  score -= (1 - e.hp / e.mhp) * 1.5;
  if (on && !current) {
    if (on.damage >= e.hp) score += 4;
    if (byHand(U.r) && on.count >= roomAround(e, u)) score += 4;
  }
  // Een schutter schiet het liefst op wie hij nu al kan raken
  if (!byHand(U.r) && distance > U.r) score += 1;
  return score;
}

/** De beste vijand voor soldaat u binnen `reach` tegels, of null. */
export function pickEnemy(u: Unit, reach: number): Foe | Unit | Villager | null {
  aimedNow();
  const air = !!UNITS[u.k].air;
  let best: Foe | Unit | Villager | null = null,
    bestScore = Infinity;
  const look = (e: Foe | Unit | Villager, distance: number) => {
    const score = wish(u, e, distance);
    if (score >= bestScore) return;
    bestScore = score;
    best = e;
  };
  foesAbout.around(u.x, u.y, reach, (f, distance) => {
    if (!f.retreat && !f.dead && !f.sly && (air || !f.air) && fairTarget(f)) look(f, distance);
  });
  if (manyPlayers())
    people.around(u.x, u.y, reach, (e, distance) => {
      if (e.dead || e.hidden || !isOpponent(e.owner)) return;
      if (e.kind === 'v' || air || !UNITS[e.k].fly) look(e, distance);
    });
  // Meteen meetellen: zo kiest de volgende soldaat in dezelfde tik iemand anders als dit doel al genoeg krijgt
  if (best && best !== u.tgt) addAim(u, best);
  return best;
}

/**
 * Wie een vijand het liefst aanvalt binnen `reach` tegels. Meestal wie het dichtstbij staat, maar hij let ook op wie
 * hem slaat en wie bijna verslagen is. Een soldaat van een rivaal zoekt net als de jouwe zijn tegenhanger.
 */
export function pickVictim(
  f: Foe,
  reach: number,
  fits: (e: Unit | Villager) => boolean,
): Unit | Villager | null {
  let best: Unit | Villager | null = null,
    bestScore = Infinity;
  people.around(f.x, f.y, reach, (e, distance) => {
    if (!fits(e)) return;
    let score = distance;
    if (e === f.tgt) score -= 1.2;
    if (e.kind === 'u' && e.tgt === f) score -= 1.2;
    score -= 1 - e.hp / e.mhp;
    if (f.uk) score -= (bonusMul(UNITS[f.uk], kindOf(e)) - 1) * 1.5;
    if (score >= bestScore) return;
    bestScore = score;
    best = e;
  });
  return best;
}

/* ---------- Waar je staat telt mee ---------- */

/** Staat (x, y) op een heuvel? */
export const onHill = (x: number, y: number): boolean => biome[(y | 0) * W + (x | 0)] === BIOME.HILLS;

/** Is iemand in gevecht met een ander, en sta jij achter hem? */
function behind(a: Unit | Foe, t: Unit | Foe): boolean {
  const other = t.tgt;
  if (!other || other === a) return false;
  const lookX = other.x - t.x,
    lookY = other.y - t.y,
    toX = a.x - t.x,
    toY = a.y - t.y,
    length = Math.hypot(lookX, lookY) * Math.hypot(toX, toY);
  return length > 0 && (lookX * toX + lookY * toY) / length < -0.2;
}

/**
 * Hoeveel harder een klap aankomt door waar je staat: een schutter op een heuvel raakt wie lager staat harder,
 * en van dichtbij is een klap in de rug raak.
 */
export function placeBonus(a: Unit | Foe, t: Target): number {
  if (t.kind !== 'u' && t.kind !== 'f') return 1;
  const shoots = a.kind === 'u' ? UNITS[a.k].proj : a.proj;
  if (shoots) return onHill(a.x, a.y) && !onHill(t.x, t.y) ? HILL_BONUS : 1;
  return behind(a, t) ? BACK_BONUS : 1;
}
