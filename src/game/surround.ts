// Omsingelen: wie samen hetzelfde doel aanvalt, krijgt ieder een eigen plek eromheen. Zo staan ze niet op één hoop.
import type { Foe, Target, Unit } from '../types';
import { TAU, W } from '../config';
import { B } from '../data/buildings';
import { connected, partsFor } from '../world/reach';
import { G } from './state';
import { canStand, flies, middle, roundSize, walkOf } from './walking';

/** Zoveel tegels zit er tussen twee vechters naast elkaar. */
const ELBOW_ROOM = 0.66;
/** Zo ver achter elkaar staan de rijen als er meer vechters zijn dan er om het doel heen passen. */
const NEXT_ROW = 0.75;
const MOST_ROWS = 8;
/** Zoveel seconden blijft een plek nog van iemand die er niets meer mee doet (gesneuveld, of een ander doel). */
const KEEP_FOR = 2.5;

/** De plek van één vechter: hoe ver van de rand van het doel, de hoeveelste op die cirkel, en tot wanneer. */
interface Spot {
  distance: number;
  place: number;
  who: number;
  until: number;
}
const spotsOf = new WeakMap<Target, Spot[]>();

/** Een kring om een doel. Om een gebouw loopt hij met de muren mee. */
interface Ring {
  x: number;
  y: number;
  /** Half zo groot als het gebouw (0 bij iets ronds), en hoe ver de kring daar vanaf ligt. */
  half: number;
  away: number;
  /** Hoeveel vechters er op deze kring passen. */
  places: number;
}
function ringAround(t: Target, distance: number): Ring {
  const at = middle(t),
    square = t.kind === 'b' || t.kind === 'rb',
    half = square ? B[t.type].size / 2 : 0,
    away = distance + (square ? 0 : roundSize(t)),
    length = 8 * half + TAU * away;
  return { ...at, half, away, places: Math.max(1, Math.floor(length / ELBOW_ROOM)) };
}
function pointOn(ring: Ring, place: number): { x: number; y: number } {
  const angle = (place / ring.places) * TAU,
    dx = Math.cos(angle),
    dy = Math.sin(angle),
    wall = ring.half ? ring.half / Math.max(Math.abs(dx), Math.abs(dy)) : 0;
  return { x: ring.x + dx * (wall + ring.away), y: ring.y + dy * (wall + ring.away) };
}

/** Hoeveel vechters van dichtbij passen er in de eerste kring om dit doel? */
export const roomAround = (t: Target): number => ringAround(t, 0.5).places;

/**
 * De plek van `e` rond doel `t`, op `distance` tegels van de rand. De dichtstbijzijnde vrije plek is voor hem;
 * is de eerste kring vol, dan komt hij erachter te staan.
 */
export function spotAround(e: Unit | Foe, t: Target, distance: number): { x: number; y: number } {
  const spots = spotsOf.get(t) ?? [],
    mine = spots.find(s => s.who === e.id);
  if (mine && mine.until > G.t) {
    const at = pointOn(ringAround(t, mine.distance), mine.place);
    if (flies(e) || canStand(at.x, at.y)) {
      mine.until = G.t + KEEP_FOR;
      return at;
    }
  }
  const busy = spots.filter(s => s.until > G.t && s !== mine);
  spotsOf.set(t, busy);
  for (let row = 0; row < MOST_ROWS; row++) {
    const away = rowDistance(distance, row),
      ring = ringAround(t, away),
      taken = new Set(busy.filter(s => s.distance === away).map(s => s.place)),
      place = nearestPlace(e, ring, taken);
    if (place >= 0) {
      busy.push({ distance: away, place, who: e.id, until: G.t + KEEP_FOR });
      return pointOn(ring, place);
    }
    // Deze kring is niet vol maar onbereikbaar: er staat een muur om het doel. Dan heeft een kring erbuiten geen zin.
    if (!taken.size) break;
  }
  return middle(t);
}
/** De volgende rij van schutters staat dichterbij (dan kan die ook schieten); wie van dichtbij vecht, staat erachter. */
const rowDistance = (distance: number, row: number): number =>
  distance > 2 ? Math.max(1.5, distance - row * NEXT_ROW) : distance + row * NEXT_ROW;

/** De dichtstbijzijnde vrije plek op deze kring waar hij kan komen, of -1. */
function nearestPlace(e: Unit | Foe, ring: Ring, taken: Set<number>): number {
  if (taken.size >= ring.places) return -1;
  const air = flies(e),
    parts = air ? null : partsFor(walkOf(e)),
    here = (e.y | 0) * W + (e.x | 0);
  let best = -1,
    bestDistance = Infinity;
  for (let place = 0; place < ring.places; place++) {
    if (taken.has(place)) continue;
    const at = pointOn(ring, place),
      d = Math.hypot(at.x - e.x, at.y - e.y);
    if (d >= bestDistance) continue;
    if (parts && !(canStand(at.x, at.y) && connected(parts, here, (at.y | 0) * W + (at.x | 0)))) continue;
    best = place;
    bestDistance = d;
  }
  return best;
}
