// Lopen in formatie: elke soldaat krijgt een eigen plek, samen vormen ze een blok, een rij, een wig of een losse groep.
import type { Formation, Unit } from '../types';
import { TAU, W } from '../config';
import {
  FORMATION_GAP,
  FORMATION_KEYS,
  arrivalPaces,
  closeTogether,
  facingTo,
  formationGoals,
  roomFor,
  rowGoals,
  unitRole,
  type FormationUnit,
} from '../data/army';
import { UNITS } from '../data/units';
import { straightWay } from '../world/pathfinding';
import { connected, partsFor } from '../world/reach';
import { giveOrder, lastPlace } from './orders';
import { G } from './state';
import { canStand } from './walking';

interface Point {
  x: number;
  y: number;
}
type WalkOrder = 'move' | 'amove' | 'patrol';
interface MoveOptions {
  /** Samen oplopen in het tempo van de traagste (gewoon), of ieder op volle snelheid (zoals bij Naar huis). */
  keepPace?: boolean;
  /** Pas na de opdrachten die ze al hebben (met Shift). */
  later?: boolean;
}

/**
 * Laat soldaten naar (tx, ty) lopen met opdracht `order`. Met twee of meer gaan ze in formatie: voorhoede voorop,
 * schutters erachter, geschut achteraan. Staan ze bij elkaar, dan komen ze samen aan in het tempo van de traagste
 * (u.pace, zie walk in game/soldiers.ts).
 */
export function formationMove(
  units: Unit[],
  tx: number,
  ty: number,
  order: WalkOrder,
  options: MoveOptions = {},
): void {
  if (!units.length) return;
  const from = startsOf(units, options.later),
    facing = facingTo(from, tx, ty, lookOf(units)),
    goals =
      units.length > 1
        ? formationGoals(from, tx, ty, FORMATION_GAP, formOf(units), facing)
        : [{ x: tx, y: ty }];
  sendAll(units, from, goals, facing, { x: tx, y: ty }, order, options);
}

/** Laat soldaten op een rij gaan staan, precies op de lijn die je trok. */
export function rowMove(
  units: Unit[],
  a: Point,
  b: Point,
  order: WalkOrder,
  options: MoveOptions = {},
): void {
  if (!units.length) return;
  const from = startsOf(units, options.later),
    { goals, facing } = rowGoals(from, a, b);
  sendAll(units, from, goals, facing, null, order, options);
}

/** Kies een opstelling. Staan ze stil bij elkaar, dan gaan ze er meteen in staan. */
export function setFormation(units: Unit[], form: Formation): void {
  for (const u of units) u.form = form;
  const still = units.every(u => u.order === 'guard' && !u.tgt);
  if (!still || !closeTogether(units)) return;
  const x = units.reduce((sum, u) => sum + u.x, 0) / units.length,
    y = units.reduce((sum, u) => sum + u.y, 0) / units.length;
  formationMove(units, x, y, 'move');
}

/** De opstelling van een groep: die van de meesten. */
export function formOf(units: Unit[]): Formation {
  const count = (form: Formation) => units.filter(u => (u.form ?? 'block') === form).length;
  return FORMATION_KEYS.reduce((best, form) => (count(form) > count(best) ? form : best));
}

/** Waar ze beginnen: hier, of (met Shift) waar hun laatste opdracht ophoudt. */
const startsOf = (units: Unit[], later = false): FormationUnit[] =>
  units.map(u => {
    const { x, y } = later ? lastPlace(u) : u;
    return { x, y, role: unitRole(UNITS[u.k]), room: roomFor(UNITS[u.k]) };
  });

/** Welke kant een groep nu op kijkt. Weten we dat niet, dan van je stamhuis af. */
function lookOf(units: Unit[]): Point {
  let x = 0,
    y = 0;
  for (const u of units) {
    if (u.face === undefined) continue;
    x += Math.sin(u.face);
    y += Math.cos(u.face);
  }
  const length = Math.hypot(x, y);
  if (length > 0.1) return { x: x / length, y: y / length };
  const outward = facingTo([G.home], units[0].x, units[0].y);
  return outward;
}

function sendAll(
  units: Unit[],
  from: FormationUnit[],
  goals: Point[],
  facing: Point,
  target: Point | null,
  order: WalkOrder,
  { keepPace = true, later = false }: MoveOptions,
): void {
  const spots = freeSpots(units, goals, target),
    // Samen oplopen kan alleen als ze bij elkaar beginnen; verspreid over de kaart loopt ieder op eigen tempo
    together = keepPace && closeTogether(from),
    paces = together
      ? arrivalPaces(
          units.map((u, k) => ({
            dist: Math.hypot(spots[k].x - from[k].x, spots[k].y - from[k].y),
            spd: UNITS[u.k].spd,
          })),
        )
      : units.map(() => 0),
    face = Math.atan2(facing.x, facing.y);
  units.forEach((u, k) => giveOrder(u, { order, ...spots[k], pace: paces[k], face }, later));
}

/* ---------- Elke soldaat een eigen plek ---------- */

// Zo groot (in tegels) is het vakje dat één soldaat bezet houdt
const CELL = 0.6;
const cellAt = (x: number, y: number): number => Math.floor(x / CELL) * 1000 + Math.floor(y / CELL);
/** Zo ver van zijn plek of van het doel zoeken we hoogstens naar een andere plek. */
const NEAR = 2.5,
  FAR = 9;

/**
 * Ligt een plek in een gebouw, in het water, achter een muur of staat er al een andere soldaat? Dan een vrije plek
 * ernaast. `target` is het punt waar je klikte: ze blijven aan dezelfde kant van muren en gebouwen als dat punt.
 */
function freeSpots(units: Unit[], goals: Point[], target: Point | null): Point[] {
  const group = new Set(units),
    taken = new Set<number>();
  for (const u of G.us) if (!group.has(u)) taken.add(cellOfPost(u));
  return units.map((u, k) => {
    const goal = goals[k];
    if (UNITS[u.k].fly) return goal;
    const middle = target ?? goal,
      sameSide = (x: number, y: number) => !target || straightWay(target.x, target.y, x, y, true),
      fits = (x: number, y: number) => isFree(x, y, taken) && canReach(middle, x, y) && sameSide(x, y);
    const spot = openSpot(goal, NEAR, fits) ?? openSpot(middle, FAR, fits) ?? goal;
    taken.add(cellAt(spot.x, spot.y));
    return spot;
  });
}
function cellOfPost(u: Unit): number {
  const { x, y } = lastPlace(u);
  return u.order === 'guard' ? cellAt(u.gx, u.gy) : cellAt(x, y);
}
const isFree = (x: number, y: number, taken: Set<number>): boolean =>
  canStand(x, y) && !taken.has(cellAt(x, y));
function canReach(from: Point, x: number, y: number): boolean {
  const start = (from.y | 0) * W + (from.x | 0);
  // (klikte je in het water of op een berg, dan is elke plek ernaast goed)
  return !canStand(from.x, from.y) || connected(partsFor(true), start, (y | 0) * W + (x | 0));
}

/** De plek zelf, of zoekend in steeds grotere kringen de eerste die past. Null als er niets is. */
function openSpot(at: Point, reach: number, fits: (x: number, y: number) => boolean): Point | null {
  if (fits(at.x, at.y)) return { x: at.x, y: at.y };
  for (let r = CELL; r <= reach; r += CELL) {
    const places = Math.ceil((TAU * r) / CELL);
    for (let k = 0; k < places; k++) {
      const x = at.x + Math.cos((k / places) * TAU) * r,
        y = at.y + Math.sin((k / places) * TAU) * r;
      if (fits(x, y)) return { x, y };
    }
  }
  return null;
}

/** Een vrije plek voor één soldaat bij (x, y), zoals het verzamelpunt van een kazerne. */
export function placeFor(u: Unit, x: number, y: number): Point {
  return freeSpots([u], [{ x, y }], { x, y })[0];
}
