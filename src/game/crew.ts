// Mensen in een toren (of in het stamhuis): ze zijn daar veilig en schieten mee.
import type { Building, Unit, Villager } from '../types';
import { store } from '../core/store';
import { B } from '../data/buildings';
import { HALL_ROOM, SOLDIER_HELP, TOWER_ROOM, VILLAGER_HELP } from '../data/towers';
import { walkable } from '../world/world';
import { orderDone } from './orders';
import { G, bById } from './state';
import { unhide } from './villagers';
import { chase, gapTo, middle } from './walking';

/** Hoeveel mensen er in dit gebouw kunnen om mee te schieten (0 = daar kun je niet in). */
export function crewRoom(b: Building): number {
  if (!b.done || b.dead || !B[b.type].def) return 0;
  return b.type === 'townhall' ? HALL_ROOM : TOWER_ROOM;
}

/* ---------- Tellen ---------- */

/** Per toren (op nummer): hoeveel sneller hij schiet, en hoeveel mensen er nog naartoe onderweg zijn. */
const help = new Map<number, number>(),
  coming = new Map<number, number>();
export const crewHelp = (b: Building): number => help.get(b.id) ?? 1;
/** Zoveel plekken zijn er nog vrij (wie onderweg is, telt al mee). */
export const freePlaces = (b: Building): number => crewRoom(b) - (b.crew ?? 0) - (coming.get(b.id) ?? 0);

/** Zit deze dorpeling in een toren mee te schieten? (Wie slaapt, doet niet mee.) */
const shelters = (v: Villager): boolean => v.hidden && v.state === 'shelter';

/** Tel wie waar binnen zit, van de speler die aan de beurt is. */
export function countCrews(): void {
  for (const b of G.bs) {
    if (!B[b.type].def) continue;
    if (b.crew) b.crew = 0;
    help.delete(b.id);
    coming.delete(b.id);
  }
  for (const u of G.us)
    if (u.hidden) join(u.tower!, SOLDIER_HELP);
    else if (u.order === 'enter') keepPlace(u.tower!);
  for (const v of G.vs)
    if (shelters(v)) join(v.shelter!, VILLAGER_HELP);
    else if (v.on === 'shelter') keepPlace(v.shelter!);
}
function join(id: number, bonus: number): void {
  const b = bById.get(id);
  if (!b || (b.crew ?? 0) >= crewRoom(b)) return;
  b.crew = (b.crew ?? 0) + 1;
  help.set(id, crewHelp(b) + bonus);
}
/** Er is iemand onderweg naar toren `id`: houd een plek voor hem vrij. */
export function keepPlace(id: number): void {
  coming.set(id, (coming.get(id) ?? 0) + 1);
}

/* ---------- Soldaten naar binnen en naar buiten ---------- */

/** Zo ver van de muur stapt een soldaat naar binnen (tegels). */
const AT_THE_DOOR = 0.45;

/** Eén speltik van een soldaat die een toren in moet. */
export function walkInside(u: Unit, dt: number, speed: number): void {
  const b = bById.get(u.tower!);
  if (!b || !crewRoom(b)) {
    u.tower = undefined;
    orderDone(u);
    return;
  }
  if (gapTo(u.x, u.y, b) > AT_THE_DOOR) {
    const { x, y } = middle(b);
    chase(u, x, y, dt, speed);
    return;
  }
  // Is de toren vol, dan houdt hij er vlak naast de wacht
  if ((b.crew ?? 0) >= crewRoom(b)) {
    u.gx = u.x;
    u.gy = u.y;
    u.tower = undefined;
    orderDone(u);
    return;
  }
  const { x, y } = middle(b);
  u.hidden = true;
  u.x = x;
  u.y = y;
  u.tgt = null;
  u.path = null;
  u.order = 'guard';
  countCrews();
  store.uiDirty = true;
}

/** Eén speltik van een soldaat die binnen zit: daar rust hij uit. */
export function restInside(u: Unit, dt: number): void {
  const b = bById.get(u.tower!);
  if (!b || !crewRoom(b)) return comeOut(u);
  u.hp = Math.min(u.mhp, u.hp + dt * 2);
}

/** Een soldaat komt weer naar buiten, naast de toren. (Was hij er nog niet in, dan gaat hij niet meer.) */
export function comeOut(u: Unit): void {
  const b = bById.get(u.tower!);
  u.tower = undefined;
  if (!u.hidden) return;
  u.hidden = false;
  if (b) [u.x, u.y] = doorOf(b, u.id);
  u.gx = u.x;
  u.gy = u.y;
  countCrews();
  store.uiDirty = true;
}
/** Iedereen komt uit dit gebouw naar buiten: soldaten en dorpelingen. */
export function everyoneOut(b: Building): void {
  for (const u of G.us)
    if (u.tower === b.id) {
      if (u.order === 'enter') u.order = 'guard'; // hij was nog onderweg: dan houdt hij hier de wacht
      if (!u.hidden) [u.gx, u.gy] = [u.x, u.y];
      comeOut(u);
    }
  for (const v of G.vs) if (v.hidden && v.shelter === b.id) unhide(v);
  countCrews();
}
/** Een vrije plek naast het gebouw: het liefst aan de voorkant. */
function doorOf(b: Building, nth: number): [number, number] {
  const size = B[b.type].size,
    front: [number, number][] = [],
    back: [number, number][] = [];
  for (let k = 0; k < size; k++) {
    front.push([b.x + k + 0.5, b.y + size + 0.4], [b.x + size + 0.4, b.y + k + 0.5]);
    back.push([b.x - 0.4, b.y + k + 0.5], [b.x + k + 0.5, b.y - 0.4]);
  }
  const free = (spots: [number, number][]) => spots.filter(([x, y]) => walkable(x | 0, y | 0)),
    open = free(front).length ? free(front) : free(back);
  return open.length ? open[nth % open.length] : [b.x + 0.5, b.y + size + 0.4];
}
