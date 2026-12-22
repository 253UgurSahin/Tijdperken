// Soldaten en vijanden staan niet op elkaar: wie te dicht bij een ander staat, schuift zacht opzij.
//
// Wie rustig staat, maakt plaats voor wie erlangs moet. Wie vecht, houdt zijn plek: zo is een rij soldaten echt een
// muur waar vijanden niet zomaar doorheen lopen. Niemand wordt een muur, het water of een gebouw in geduwd.
import type { Building, Foe, RivalBuilding, Unit } from '../types';
import { H, W } from '../config';
import { B } from '../data/buildings';
import { UNITS } from '../data/units';
import { blk, bmap } from '../world/world';
import { rbById } from './rivals';
import { G, bById } from './state';
import { canStand, flies } from './walking';

type Body = Unit | Foe;

/** Een klein beetje overlap mag: anders blijven ze eindeloos schuiven en trillen. */
const SLACK = 0.05;
/** Elke speltik verdwijnt dit deel van de overlap, met een grens aan hoe ver je in één tik schuift. */
const SOFTNESS = 0.3;
const MOST_PER_TICK = 0.07;

/** Hoeveel ruimte iemand inneemt: van het midden tot zijn schouder, in tegels. */
export function shoulder(e: Body): number {
  const kind = e.kind === 'u' ? UNITS[e.k] : e;
  if (kind.big || (e.kind === 'f' && e.boss)) return 0.46;
  if (kind.ride || (e.kind === 'u' && UNITS[e.k].splash)) return 0.38;
  return 0.31;
}

/** Wat iemand aan het doen is: rustig staan, lopen, vechten, of blijven staan omdat jij dat zei. */
type Doing = 'stands' | 'walks' | 'fights' | 'holds';
function doing(e: Body): Doing {
  // (cd loopt af na een klap of een schot: is hij nog bezig, dan is hij in gevecht)
  if (e.tgt && e.cd > 0) return 'fights';
  if (e.path || e.tgt) return 'walks';
  if (e.kind === 'f') return 'stands';
  if (e.order !== 'guard') return 'walks';
  return e.stance === 'hold' ? 'holds' : 'stands';
}
/** Hoe makkelijk hij opzij gaat: 1 = maakt meteen plaats, 0 = blijft staan. */
const FOR_A_FRIEND: Record<Doing, number> = { stands: 1, walks: 0.4, fights: 0.3, holds: 0.15 };
const FOR_AN_ENEMY: Record<Doing, number> = { stands: 0.3, walks: 1, fights: 0.1, holds: 0.05 };

// De mensen op de kaart, per tegel aan elkaar geregen: first = de eerste op die tegel, next = wie er daarna komt.
// Zo kijkt iedereen alleen naar zijn buren, en blijft het ook met honderden soldaten snel.
let first = new Int32Array(0);
const bodies: Body[] = [],
  next: number[] = [],
  size: number[] = [],
  busy: Doing[] = [],
  shiftX: number[] = [],
  shiftY: number[] = [],
  /** Deze soldaat staat te dicht op een ander die daar ook hoort: dan schuift zijn post mee op. */
  crowded: boolean[] = [];

/** Duw iedereen die te dicht op een ander staat een klein stukje opzij (één keer per speltik). */
export function keepApart(): void {
  if (first.length !== W * H) first = new Int32Array(W * H);
  bodies.length = 0;
  for (const p of G.players) if (!p.over) for (const u of p.us) add(u);
  for (const f of G.foes) if (!f.retreat && !f.dead) add(f);
  for (let k = 0; k < bodies.length; k++) pushNeighbours(k);
  // (eerst iedereen van de kaart halen: na het schuiven kan iemand op een andere tegel staan)
  for (const e of bodies) first[cellOf(e)] = 0;
  for (let k = 0; k < bodies.length; k++) move(bodies[k], k);
}
function add(e: Body): void {
  const k = bodies.push(e) - 1,
    cell = cellOf(e);
  size[k] = shoulder(e);
  busy[k] = doing(e);
  shiftX[k] = 0;
  shiftY[k] = 0;
  crowded[k] = false;
  next[k] = first[cell];
  first[cell] = k + 1; // 0 betekent: niemand
}
const cellOf = (e: Body): number =>
  Math.min(H - 1, Math.max(0, e.y | 0)) * W + Math.min(W - 1, Math.max(0, e.x | 0));

/** Kijk wie er op dezelfde tegel en de tegels eromheen staan. Elk paar komt één keer aan de beurt. */
function pushNeighbours(k: number): void {
  const cell = cellOf(bodies[k]);
  pushAll(k, next[k]);
  pushAll(k, first[cell + 1]);
  pushAll(k, first[cell + W - 1]);
  pushAll(k, first[cell + W]);
  pushAll(k, first[cell + W + 1]);
}
function pushAll(k: number, other: number): void {
  for (; other; other = next[other - 1]) push(k, other - 1);
}

function push(a: number, b: number): void {
  const p = bodies[a],
    q = bodies[b],
    room = size[a] + size[b] - SLACK;
  let dx = q.x - p.x,
    dy = q.y - p.y;
  if (Math.abs(dx) >= room || Math.abs(dy) >= room) return;
  let d = Math.hypot(dx, dy);
  if (d >= room || flies(p) !== flies(q)) return;
  const overlap = room - d;
  if (d < 0.001) {
    // Precies op elkaar: kies een kant die bij hun nummers hoort (dan is het niet elke tik een andere)
    dx = Math.cos(p.id * 2.4 + q.id);
    dy = Math.sin(p.id * 2.4 + q.id);
    d = 1;
  }
  const friends = sameSide(p, q),
    yields = friends ? FOR_A_FRIEND : FOR_AN_ENEMY,
    partOfA = yields[busy[a]] / (yields[busy[a]] + yields[busy[b]]),
    strength = (overlap * SOFTNESS) / d;
  shiftX[a] -= dx * strength * partOfA;
  shiftY[a] -= dy * strength * partOfA;
  shiftX[b] += dx * strength * (1 - partOfA);
  shiftY[b] += dy * strength * (1 - partOfA);
  if (friends && busy[a] === 'stands' && busy[b] === 'stands') crowded[a] = crowded[b] = true;
}
/** Horen deze twee bij elkaar? (Twee vijanden gaan voor elkaar opzij, twee soldaten van één speler ook.) */
const sameSide = (p: Body, q: Body): boolean =>
  p.kind === 'u' && q.kind === 'u' ? p.owner === q.owner : p.kind === q.kind;

/** Schuif iemand op, als daar plaats is. */
function move(e: Body, k: number): void {
  let dx = shiftX[k],
    dy = shiftY[k];
  const air = flies(e),
    house = air ? 0 : houseUnder(e);
  // Wie niet onderweg is, hoort niet in een gebouw te staan: schuif hem naar buiten
  if (house && busy[k] !== 'walks') [dx, dy] = wayOut(e, house);
  const d = Math.hypot(dx, dy);
  if (d < 0.002) return;
  const part = Math.min(1, MOST_PER_TICK / d),
    x = e.x + dx * part,
    y = e.y + dy * part,
    fromX = e.x,
    fromY = e.y;
  if (air || canStand(x, y, house)) {
    e.x = x;
    e.y = y;
  } else if (canStand(x, e.y, house)) e.x = x;
  else if (canStand(e.x, y, house)) e.y = y;
  // Zijn plek was al bezet: dan houdt hij voortaan hiernaast de wacht (anders loopt hij steeds terug)
  if (crowded[k] && e.kind === 'u') {
    e.gx += e.x - fromX;
    e.gy += e.y - fromY;
  }
}
/** Het nummer van het gebouw waar iemand in staat (een poort telt niet), of 0. */
function houseUnder(e: Body): number {
  const cell = cellOf(e);
  return blk[cell] ? 0 : bmap[cell];
}
/** De kortste weg naar buiten uit gebouw `id`. */
function wayOut(e: Body, id: number): [number, number] {
  const house: Building | RivalBuilding | undefined = bById.get(id) ?? rbById.get(id);
  if (!house) return [0, 0];
  const s = B[house.type].size,
    exits: [number, number][] = [
      [house.x - 0.3, e.y],
      [house.x + s + 0.3, e.y],
      [e.x, house.y - 0.3],
      [e.x, house.y + s + 0.3],
    ];
  const open = exits.filter(([x, y]) => canStand(x, y)),
    ways = (open.length ? open : exits).map(([x, y]): [number, number] => [x - e.x, y - e.y]);
  return ways.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
}
