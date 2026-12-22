// Omsingelen: wie samen hetzelfde doel aanvalt, krijgt ieder een eigen plek eromheen. Zo staan ze niet op één hoop.
import type { Foe, Target, Unit } from '../types';
import { TAU, W } from '../config';
import { B } from '../data/buildings';
import { connected, partsFor } from '../world/reach';
import { byHand, roundSize, shoulder, standOff } from './bodies';
import { G } from './state';
import { canStand, flies, middle, walkOf } from './walking';

/** Zoveel ruimte (tegels) blijft er tussen de schouders van twee vechters naast elkaar. */
const BETWEEN = 0.04;
/** Zoveel mogen ze elkaar raken voordat een plek niet meer vrij is. */
const TOUCHING = 0.05;
/** Zoveel tegels zit er tussen de rug van de ene rij en de borst van de volgende. */
const BEHIND = 0.13;
const MOST_ROWS = 8;
/** Zoveel seconden blijft een plek nog van iemand die er niets meer mee doet (gesneuveld, of een ander doel). */
const KEEP_FOR = 2.5;
/** Was er geen plek, dan kijkt hij pas na zoveel seconden opnieuw. */
const TRY_AGAIN = 1;

/** De plek van één vechter, gemeten vanaf het midden van het doel (dat kan zelf ook lopen), en tot wanneer. */
interface Spot {
  dx: number;
  dy: number;
  /** Hoe ver zijn kring van het doel ligt. */
  away: number;
  /** Hoe breed hij is (zie shoulder in game/bodies.ts). */
  size: number;
  who: number;
  until: number;
  /** Er was geen plek voor hem: hij wacht tot er een vrijkomt. */
  waits?: boolean;
}
const spotsOf = new WeakMap<Target, Spot[]>();

/** Een kring om een doel. Om een gebouw loopt hij met de muren mee. */
interface Ring {
  /** Half zo groot als het gebouw (0 bij iets ronds), en hoe ver de kring daar vanaf ligt. */
  half: number;
  away: number;
  /** Hoeveel vechters van deze breedte er op passen. */
  places: number;
}
function ringAround(t: Target, distance: number, size: number): Ring {
  const half = t.kind === 'b' || t.kind === 'rb' ? B[t.type].size / 2 : 0,
    away = distance + roundSize(t),
    length = 8 * half + TAU * away;
  return { half, away, places: Math.max(1, Math.floor(length / (2 * size + BETWEEN))) };
}
/** Plek nummer `place` op een kring, gemeten vanaf het midden van het doel. */
function pointOn(ring: Ring, place: number): { dx: number; dy: number } {
  const angle = (place / ring.places) * TAU,
    x = Math.cos(angle),
    y = Math.sin(angle),
    wall = ring.half ? ring.half / Math.max(Math.abs(x), Math.abs(y)) : 0;
  return { dx: x * (wall + ring.away), dy: y * (wall + ring.away) };
}

/** Hoeveel vechters zoals `e` passen er in de eerste kring om dit doel? */
export const roomAround = (t: Target, e: Unit | Foe): number =>
  ringAround(t, standOff(e), shoulder(e)).places;

/**
 * De plek van `e` rond doel `t`. De dichtstbijzijnde vrije plek is voor hem; is de eerste kring vol, dan komt hij
 * erachter te staan.
 */
export function spotAround(e: Unit | Foe, t: Target): { x: number; y: number } {
  const { x, y } = middle(t),
    spots = spotsOf.get(t) ?? [],
    mine = spots.find(s => s.who === e.id);
  if (mine && mine.until > G.t && (mine.waits || flies(e) || canStand(x + mine.dx, y + mine.dy))) {
    if (!mine.waits) mine.until = G.t + KEEP_FOR;
    return { x: x + mine.dx, y: y + mine.dy };
  }
  const busy = spots.filter(s => s.until > G.t && s !== mine),
    size = shoulder(e),
    distance = standOff(e);
  spotsOf.set(t, busy);
  for (let row = 0; row < MOST_ROWS; row++) {
    const ring = ringAround(t, rowDistance(distance, row, size), size),
      { place, crowded } = nearestPlace(e, x, y, ring, size, busy);
    if (place) {
      busy.push({ ...place, away: ring.away, size, who: e.id, until: G.t + KEEP_FOR });
      return { x: x + place.dx, y: y + place.dy };
    }
    // Deze kring is niet vol maar onbereikbaar: er staat een muur om het doel. Dan heeft een kring erbuiten geen zin.
    if (!crowded) break;
  }
  busy.push({ dx: 0, dy: 0, away: -9, size: 0, who: e.id, until: G.t + TRY_AGAIN, waits: true });
  return { x, y };
}
/** De volgende rij van schutters staat dichterbij (dan kan die ook schieten); wie van dichtbij vecht, staat erachter. */
function rowDistance(distance: number, row: number, size: number): number {
  const step = row * (2 * size + BEHIND);
  return byHand(distance) ? distance + step : Math.max(1.5, distance - step);
}

/** Staan twee mensen op deze plekken in elkaar? */
function overlaps(s: Spot, at: { dx: number; dy: number }, size: number): boolean {
  const dx = s.dx - at.dx,
    dy = s.dy - at.dy,
    room = s.size + size - TOUCHING;
  return dx * dx + dy * dy < room * room;
}

/** De dichtstbijzijnde vrije plek op deze kring waar hij kan komen. `crowded`: er staan anderen in de weg. */
function nearestPlace(
  e: Unit | Foe,
  x: number,
  y: number,
  ring: Ring,
  size: number,
  busy: Spot[],
): { place: { dx: number; dy: number } | null; crowded: boolean } {
  const parts = flies(e) ? null : partsFor(walkOf(e)),
    here = (e.y | 0) * W + (e.x | 0),
    // Alleen wie op deze kring staat, of vlak ervoor of erachter, kan in de weg staan
    neighbours = busy.filter(s => Math.abs(s.away - ring.away) < s.size + size);
  let place: { dx: number; dy: number } | null = null,
    bestDistance = Infinity,
    crowded = false;
  for (let k = 0; k < ring.places; k++) {
    const at = pointOn(ring, k),
      toX = x + at.dx,
      toY = y + at.dy,
      d = Math.hypot(toX - e.x, toY - e.y);
    if (d >= bestDistance) continue;
    if (neighbours.some(s => overlaps(s, at, size))) {
      crowded = true;
      continue;
    }
    if (parts && !(canStand(toX, toY) && connected(parts, here, (toY | 0) * W + (toX | 0)))) continue;
    place = at;
    bestDistance = d;
  }
  return { place, crowded };
}
