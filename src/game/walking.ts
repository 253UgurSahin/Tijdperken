// Hoe soldaten en vijanden lopen: achter een doel aan, of naar een plek op de kaart.
import type { Building, Foe, Target, Tile, Unit } from '../types';
import { screenRight } from '../core/view';
import { W } from '../config';
import { B } from '../data/buildings';
import { UNITS } from '../data/units';
import { clamp, dist } from '../util/math';
import { march, marchPath, mayFindPath, pathLength, straightWay, wallOnTheWay } from '../world/pathfinding';
import type { Walk } from '../world/reach';
import { blk, bmap, gateOpen, passable } from '../world/world';
import { isOpponent } from './players';
import { bById } from './state';

/** Vijanden komen niet door poorten; soldaten en helpers van een bondgenoot lopen zoals jouw eigen mensen. */
export const walkOf = (e: Unit | Foe): Walk => (e.kind === 'f' && !e.helper ? 2 : true);
/** Vliegt deze soldaat of vijand? */
export const flies = (e: Unit | Foe): boolean => (e.kind === 'u' ? !!UNITS[e.k].fly : e.air);

/** Het midden van een doel. */
export function middle(t: Target): { x: number; y: number } {
  if (t.kind === 'b' || t.kind === 'rb') {
    const half = B[t.type].size / 2;
    return { x: t.x + half, y: t.y + half };
  }
  return t.kind === 'c' ? { x: t.x + 1, y: t.y + 1 } : { x: t.x, y: t.y };
}
/** Hoe breed een rond doel is, van het midden tot de rand: een kamp of iemand die rondloopt. */
export const roundSize = (t: Target): number => (t.kind === 'c' ? 1.2 : t.kind === 'f' && t.big ? 0.4 : 0.25);

/** Hoeveel tegels er zitten tussen (x, y) en de rand van het doel: van een gebouw telt de dichtstbijzijnde kant. */
export function gapTo(x: number, y: number, t: Target): number {
  if (t.kind === 'b' || t.kind === 'rb') {
    const size = B[t.type].size;
    return Math.hypot(x - clamp(x, t.x, t.x + size), y - clamp(y, t.y, t.y + size));
  }
  const at = middle(t);
  return dist(x, y, at.x, at.y) - roundSize(t);
}

/** Mag je hier staan? Niet in het water, in een muur of in een gebouw (behalve waar je al in stond). */
export function canStand(x: number, y: number, from = 0): boolean {
  if (x < 0 || y < 0 || x >= W || y >= W) return false;
  const i = (y | 0) * W + (x | 0);
  return passable(i) && !blk[i] && (!bmap[i] || bmap[i] === from);
}

/** Een vlieger gaat overal recht overheen. Geeft true als hij er is. */
function flyTo(e: Unit | Foe, x: number, y: number, step: number): boolean {
  const dx = x - e.x,
    dy = y - e.y,
    d = Math.hypot(dx, dy);
  if (d <= step) {
    e.x = x;
    e.y = y;
    return true;
  }
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
  e.dir = screenRight(dx, dy) < 0 ? -1 : 1;
  return false;
}

/** Een stap recht naar (x, y). Staat er een muur, dan langs de muur schuiven. */
export function stepTo(e: Unit | Foe, x: number, y: number, step: number): void {
  const dx = x - e.x,
    dy = y - e.y,
    d = Math.hypot(dx, dy);
  if (d < 0.02) return;
  const part = Math.min(1, step / d),
    nx = e.x + dx * part,
    ny = e.y + dy * part,
    walk = walkOf(e);
  if (openFor(walk, nx, ny)) {
    e.x = nx;
    e.y = ny;
  } else if (openFor(walk, nx, e.y)) e.x = nx;
  else if (openFor(walk, e.x, ny)) e.y = ny;
  const side = screenRight(dx, dy);
  if (side) e.dir = side < 0 ? -1 : 1;
}
function openFor(walk: Walk, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= W || y >= W) return false;
  const i = (y | 0) * W + (x | 0);
  return passable(i) && (!blk[i] || (blk[i] === 2 && walk === true && gateOpen(i)));
}

/** Ga achter een doel aan: loop naar (x, y), een plek bij het doel. */
export function chase(e: Unit | Foe, x: number, y: number, dt: number, spd: number): void {
  if (flies(e)) {
    flyTo(e, x, y, spd * dt);
    return;
  }
  const walk = walkOf(e);
  e.pt -= dt;
  if (!e.path || e.pt <= 0) {
    // Is de weg vrij? Dan gewoon recht op het doel af: dat kost bijna geen rekenwerk.
    if (straightWay(e.x, e.y, x, y, walk)) {
      e.pt = 0.5;
      e.path = [];
    } else if (mayFindPath()) {
      e.pt = 1.3 + Math.random() * 0.5;
      e.path = marchPath(e, x, y, walk);
      if (!e.path || (e.kind === 'f' && isDetour(e, e.path, x, y))) breakThrough(e, x, y);
      e.path ??= [];
    } else if (!e.path) return; // even wachten: er wordt al genoeg gezocht (zie mayFindPath)
  }
  if (e.path.length) march(e, dt, spd, walk);
  else stepTo(e, x, y, spd * dt);
}

/** Is deze route heel veel langer dan recht erop af? Dan breekt een vijand liever door de muur. */
const isDetour = (e: Foe, path: Tile[], x: number, y: number): boolean =>
  pathLength(e, path) > 25 + 2.5 * dist(e.x, e.y, x, y);

/** Er staat een muur tussen: die moet eerst kapot. (Soldaten breken alleen muren van tegenstanders.) */
function breakThrough(e: Unit | Foe, x: number, y: number): void {
  const foe = walkOf(e) === 2;
  const closed = (i: number) => {
    const wall = bById.get(bmap[i]);
    return !!wall && (foe || isOpponent(wall.owner));
  };
  const spot = wallOnTheWay(e, x, y, closed),
    wall = spot && bById.get(bmap[spot[1] * W + spot[0]]);
  if (!wall || wall === e.tgt) return;
  attackWall(e, wall);
}
function attackWall(e: Unit | Foe, wall: Building): void {
  if (e.kind === 'f') e.rt = 6;
  else if (e.tgt) e.breach = { wall, goal: e.tgt };
  e.tgt = wall;
  e.path = null;
}

// Zo lang probeert iemand precies op zijn plek te komen als er al een ander staat
const PATIENCE = 2.5;

/** Loop naar (x, y). Geeft true als hij er is (of als er geen weg naartoe is). */
export function moveToward(e: Unit | Foe, x: number, y: number, dt: number, spd: number): boolean {
  const left = dist(e.x, e.y, x, y);
  if (left < 0.12) {
    e.path = null;
    return true;
  }
  if (flies(e)) return flyTo(e, x, y, spd * dt);
  // Bijna op zijn plek, maar er staat al iemand? Dan blijft hij na een tijdje staan waar hij staat.
  e.pt = left < 1.2 ? e.pt + dt : 0;
  if (e.pt > PATIENCE) {
    e.pt = 0;
    return stayHere(e);
  }
  const walk = walkOf(e);
  if (!e.path) {
    if (!mayFindPath() && !straightWay(e.x, e.y, x, y, walk)) return false;
    e.path = marchPath(e, x, y, walk);
    if (!e.path) return stayHere(e);
  }
  if (!march(e, dt, spd, walk)) return false;
  e.path = null;
  return true;
}
function stayHere(e: Unit | Foe): true {
  e.path = null;
  if (e.kind === 'u') {
    e.gx = e.x;
    e.gy = e.y;
  }
  return true;
}
