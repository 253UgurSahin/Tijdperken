// Opdrachten voor een soldaat: wat hij nu doet, en wat er daarna komt. (Met Shift geef je er een paar achter elkaar.)
import type { Unit, UnitOrder } from '../types';
import { UNITS, onFoot } from '../data/units';
import { comeOut, crewRoom } from './crew';
import { bById } from './state';
import { findTarget } from './targets';

/** Zoveel opdrachten onthoudt een soldaat hoogstens. */
const MOST_ORDERS = 20;

/** Geef een soldaat een opdracht. Met `later` begint hij er pas aan als hij klaar is met wat hij al moest doen. */
export function giveOrder(u: Unit, o: UnitOrder, later = false): void {
  // (patrouilleren houdt nooit vanzelf op: daar kan niets achteraan komen)
  const busy = u.order !== 'guard' && u.order !== 'patrol';
  if (later && busy) {
    u.todo ??= [];
    if (u.todo.length < MOST_ORDERS) u.todo.push(o);
    return;
  }
  u.todo = [];
  startOrder(u, o);
}

/** Begin aan een opdracht. Geeft false als dat niet kan: het doel of de toren is er niet meer. */
function startOrder(u: Unit, o: UnitOrder): boolean {
  const target = o.order === 'attack' && o.kind ? findTarget(o.kind, o.id!) : null;
  if (o.order === 'attack' && !target) return false;
  if (o.order === 'enter' && !canEnter(u, o.id!)) return false;
  if (u.tower !== undefined) comeOut(u);
  if (o.order === 'enter') u.tower = o.id;
  u.order = o.order;
  u.tgt = target ?? null;
  u.path = null;
  u.breach = null;
  u.pt = 0;
  // Bij een aanval blijft zijn post waar hij was: daar gaat hij na het gevecht weer heen
  if (target) return true;
  u.pace = o.pace ?? 0;
  u.face = o.face;
  u.px = u.x;
  u.py = u.y;
  u.gx = o.x;
  u.gy = o.y;
  return true;
}

/** Is dit een toren van hemzelf waar mensen in passen? (Een paard of een tank kan niet mee naar boven.) */
function canEnter(u: Unit, id: number): boolean {
  const b = bById.get(id);
  return !!b && b.owner === u.owner && crewRoom(b) > 0 && onFoot(UNITS[u.k]);
}

/** Zijn opdracht zit erop: door met de volgende, of hier op wacht. */
export function orderDone(u: Unit): void {
  u.pace = 0;
  u.breach = null;
  u.order = 'guard';
  while (u.todo?.length) if (startOrder(u, u.todo.shift()!)) return;
}

/** Stoppen met alles: vanaf nu houdt hij de wacht op de plek waar hij staat. */
export function guardHere(u: Unit): void {
  u.tgt = null;
  u.path = null;
  u.breach = null;
  u.todo = [];
  u.order = 'guard';
  u.gx = u.x;
  u.gy = u.y;
  if (!u.hidden) u.tower = undefined;
}

/** Waar hij straks staat, als al zijn opdrachten erop zitten. */
export function lastPlace(u: Unit): { x: number; y: number } {
  const last = u.todo?.at(-1);
  if (last) return last;
  return u.order === 'move' || u.order === 'amove' ? { x: u.gx, y: u.gy } : u;
}
