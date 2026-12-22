// Niets te doen, of klaar met werken: dan gaat een dorpeling gezellig bij het vuur, de markt of het stamhuis staan.
import type { Building, Villager } from '../types';
import { DAYLEN } from '../config';
import { B } from '../data/buildings';
import { dist } from '../util/math';
import { walkTo } from './footpath';
import { goHome } from './shelter';
import { G } from './state';
import { raidNight } from './time';
import { isHungry } from './work';
import { placeAround } from './workplace';

/** Zo ver (in tegels) loopt iemand om gezellig bij de anderen te gaan staan. */
const WORTH_THE_WALK = 24;

/** Waar het gezellig is: een kampvuur, de markt of een fontein. En anders het stamhuis. */
const isCosy = (b: Building): boolean => b.type === 'campfire' || !!B[b.type].market || b.type === 'fountain';
function meetingPlace(v: Villager): Building | null {
  let best: Building | null = null,
    bestDistance = WORTH_THE_WALK;
  for (const b of G.bs) {
    if (!b.done || !(isCosy(b) || b.type === 'townhall')) continue;
    const d = dist(v.x, v.y, b.x + 0.5, b.y + 0.5) + (b.type === 'townhall' ? 10 : 0);
    if (d >= bestDistance) continue;
    bestDistance = d;
    best = b;
  }
  return best;
}
/** Loop naar een plek waar het gezellig is. Geeft false als hij daar al staat, of als die er niet is. */
function joinTheOthers(v: Villager, on: 'rest' | 'evening'): boolean {
  if (v.on === on && v.spot && dist(v.x, v.y, v.spot.x, v.spot.y) < 0.3) return false;
  const place = meetingPlace(v),
    at = place && placeAround(v, place);
  if (!at) return false;
  v.spot = at;
  return walkTo(v, at.x, at.y, on, at.face);
}

/** Hij heeft geen werk: naar de anderen, en daar blijven tot er weer iets te doen is. */
export function rest(v: Villager): void {
  if (joinTheOthers(v, 'rest')) return;
  v.state = 'idle';
  v.on = 'rest';
  v.wait = 1.5;
}

/* ---------- De avond ---------- */

/** Een rustige avond: het is nog geen `until` uur, en er komt vannacht geen aanval. */
const isQuietEvening = (until: number): boolean => G.clock > 12 && G.clock < until && !G.bell && !raidNight();
/** Even bij de anderen zitten. Dat is iets anders dan zonder werk zijn: dan sta je ook in de lijst met I. */
function haveTimeOff(v: Villager): void {
  if (joinTheOthers(v, 'evening')) return;
  v.state = 'idle';
  v.on = 'evening';
  v.wait = 1.5;
}

/** Rond dit uur gaat iedereen slapen, de een wat eerder dan de ander. */
const BEDTIME = 21;
/** Het is te donker om te werken: eerst nog even bij het vuur zitten, en dan slapen. */
export function endTheDay(v: Villager): void {
  if (isQuietEvening(BEDTIME + (v.id % 8) * 0.12)) haveTimeOff(v);
  else goHome(v);
}

/**
 * Bij het licht van het dorp kun je 's avonds doorwerken. Drie van de vier mensen nemen dan toch even pauze bij het
 * vuur: één keer per avond, zodra ze hun vracht hebben weggebracht. Zoveel seconden, met het lopen erbij.
 */
const BREAK_LASTS = 10;
const LAST_BREAK = 21.3;
/** Verder dan dit (in tegels) loopt hij er niet voor om. */
const BREAK_WITHIN = 9;
/** Mag hij nu pauze? Als er honger is, werkt iedereen door. */
function mayHaveABreak(v: Villager): boolean {
  // (is zijn laatste pauze minder dan een halve dag geleden, dan was dat vanavond al)
  const hadOne = v.breakUntil !== undefined && G.t - v.breakUntil < DAYLEN / 2,
    keepsWorking = v.id % 4 === 0;
  if (hadOne || keepsWorking || !isQuietEvening(LAST_BREAK) || isHungry()) return false;
  return G.bs.some(b => b.done && isCosy(b) && dist(v.x, v.y, b.x + 0.5, b.y + 0.5) < BREAK_WITHIN);
}
/** Is het tijd voor pauze, dan gaat hij nu naar het vuur. Geeft false als hij gewoon doorwerkt. */
export function takeABreak(v: Villager): boolean {
  const isOnBreak = (v.breakUntil ?? 0) > G.t;
  if (!isOnBreak && !mayHaveABreak(v)) return false;
  if (!isOnBreak) v.breakUntil = G.t + BREAK_LASTS;
  haveTimeOff(v);
  return true;
}
