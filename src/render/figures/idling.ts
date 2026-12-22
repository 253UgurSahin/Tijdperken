// Vrije tijd: wat dorpelingen doen als er geen werk is. Ze zitten bij het vuur, staan in een kringetje te praten,
// vissen aan de waterkant of maken een ommetje. Alleen beeld: voor de spelregels staan ze gewoon te wachten.
import type { Villager } from '../../types';
import { W } from '../../config';
import { allBuildings } from '../../game/players';
import { G } from '../../game/state';
import { darkness } from '../../game/time';
import { TER } from '../../world/generate';
import { bmap, inb, node, road, ter, walkable } from '../../world/world';
import type { Gear } from './gear';
import { frame, place, play, turnTo, type Circle, type Pastime, type Role } from './stage';
import { pick01 } from './vec';

/** Zo snel wandelt iemand die geen haast heeft (tegels per seconde). */
export const STROLL = 0.55;
/** Hoe ver hij daarvoor weg wil van de plek waar hij volgens de spelregels staat (tegels). */
const TO_FIRE = 4,
  TO_CIRCLE = 1.9,
  TO_WATER = 4,
  TO_WANDER = 1.8;
/** Rond een vuur is plaats voor zeven mensen, op deze afstand van het midden (tegels). */
const SEATS = 7,
  SEAT_FROM = 0.47;
/** Met hoeveel mensen je in een kringetje staat. */
const IN_CIRCLE = 4;
const TAU = Math.PI * 2;

const circles: Circle[] = [];
let nextPlan = 0;

/** Is hier open grond: geen gebouw, weg, boom of water? */
function openGround(x: number, z: number): boolean {
  const tx = Math.floor(x),
    tz = Math.floor(z);
  if (!inb(tx, tz)) return false;
  const i = tz * W + tx;
  return walkable(tx, tz) && !node[i] && !bmap[i] && !road[i];
}
/** Open grond, met ook wat ruimte eromheen. */
export const roomAt = (x: number, z: number, room: number): boolean =>
  openGround(x - room, z - room) &&
  openGround(x + room, z - room) &&
  openGround(x - room, z + room) &&
  openGround(x + room, z + room);
/** Kan hij er in een rechte lijn heen zonder door een gebouw of boom te lopen? */
export function clearWay(r: Role, x: number, z: number): boolean {
  for (let k = 1; k < 5; k++) {
    const tx = Math.floor(r.x + ((x - r.x) * k) / 5),
      tz = Math.floor(r.z + ((z - r.z) * k) / 5);
    if (!inb(tx, tz) || !walkable(tx, tz) || node[tz * W + tx]) return false;
  }
  return true;
}
const farFrom = (r: Role, x: number, z: number): number => Math.hypot(r.e.x - x, r.e.y - z);

/** Klaar met deze bezigheid: even niets, daarna kiest hij iets nieuws. */
export function endPastime(r: Role): void {
  const circle = r.pastime?.circle;
  if (circle) circle.members = circle.members.filter(m => m !== r);
  if (r.pastime) r.restUntil = frame.time + 2 + 4 * pick01(r.e.id + frame.n);
  r.pastime = null;
}

/** Iets om te doen, op deze plek en ongeveer zo lang (seconden). */
const pastime = (
  r: Role,
  what: Pastime['what'],
  x: number,
  z: number,
  face: number,
  long: number,
): Pastime => ({
  what,
  x,
  z,
  face,
  until: frame.time + long * (0.7 + 0.6 * pick01(r.e.id * 3 + frame.n)),
  circle: null,
  seat: -1,
});

/** Een vrije plek bij een vuur in de buurt. */
function byTheFire(r: Role, taken: Set<string>): Pastime | null {
  const reach = darkness() > 0.2 ? TO_FIRE * 1.5 : TO_FIRE;
  for (const b of allBuildings()) {
    if (b.type !== 'campfire' || !b.done) continue;
    const x = b.x + 0.5,
      z = b.y + 0.5;
    if (farFrom(r, x, z) > reach) continue;
    // De vrije plek die het dichtst bij hem is
    let best = -1,
      least = 99;
    for (let k = 0; k < SEATS; k++) {
      if (taken.has(b.id + ':' + k)) continue;
      const a = (k / SEATS) * TAU,
        d = Math.hypot(r.x - x - Math.sin(a), r.z - z - Math.cos(a));
      if (d < least) {
        least = d;
        best = k;
      }
    }
    if (best < 0) continue;
    const a = (best / SEATS) * TAU,
      sx = x + Math.sin(a) * SEAT_FROM,
      sz = z + Math.cos(a) * SEAT_FROM;
    if (!clearWay(r, x + Math.sin(a) * 0.7, z + Math.cos(a) * 0.7)) continue;
    taken.add(b.id + ':' + best);
    return { ...pastime(r, 'fire', sx, sz, a + Math.PI, 70), seat: b.id * SEATS + best };
  }
  return null;
}

/** Aanschuiven bij een kringetje, of er samen met een ander een beginnen. */
function inCircle(r: Role, free: Role[]): Pastime | null {
  const join = (c: Circle): Pastime => {
    c.members.push(r);
    return { ...pastime(r, 'talk', c.x, c.z, 0, 60), until: c.until, circle: c };
  };
  for (const c of circles)
    if (c.members.length < c.most && farFrom(r, c.x, c.z) < TO_CIRCLE && clearWay(r, c.x, c.z))
      return join(c);
  for (const other of free) {
    if (other === r || other.pastime || farFrom(r, other.e.x, other.e.y) > TO_CIRCLE) continue;
    const c = newCircle(r, other);
    if (!c) return null;
    circles.push(c);
    c.members.push(other);
    other.pastime = { ...pastime(other, 'talk', c.x, c.z, 0, 60), until: c.until, circle: c };
    return join(c);
  }
  return null;
}
/** Een open plek tussen twee mensen in, niet te dicht bij een ander kringetje. */
function newCircle(a: Role, b: Role): Circle | null {
  const mx = (a.x + b.x) / 2,
    mz = (a.z + b.z) / 2,
    chance = pick01(a.e.id * 5 + frame.n);
  for (let k = 0; k < 17; k++) {
    // (eerst precies ertussenin, dan steeds verder eromheen)
    const far = k === 0 ? 0 : k < 9 ? 0.6 : 1.2,
      x = mx + Math.sin(k * 0.785 + chance * TAU) * far,
      z = mz + Math.cos(k * 0.785 + chance * TAU) * far;
    if (!roomAt(x, z, 0.3) || !clearWay(a, x, z) || !clearWay(b, x, z)) continue;
    if (circles.some(c => Math.hypot(c.x - x, c.z - z) < 1)) continue;
    return {
      x,
      z,
      members: [],
      most: chance < 0.4 ? 2 : chance < 0.7 ? 3 : IN_CIRCLE,
      turn: chance * TAU,
      // Soms gaan ze er lekker bij zitten in het gras (niet als het regent)
      sitting: !G.rain && pick01(b.e.id * 7 + frame.n) < 0.35,
      until: frame.time + 25 + 30 * chance,
    };
  }
  return null;
}

/** Een plekje aan de waterkant om te vissen. */
function byTheWater(r: Role, fishers: Role[]): Pastime | null {
  const cx = Math.floor(r.e.x),
    cz = Math.floor(r.e.y);
  let best: Pastime | null = null,
    least = TO_WATER;
  for (let tz = cz - TO_WATER; tz <= cz + TO_WATER; tz++)
    for (let tx = cx - TO_WATER; tx <= cx + TO_WATER; tx++) {
      if (!openGround(tx, tz)) continue;
      for (let side = 0; side < 4; side++) {
        const a = (side * Math.PI) / 2,
          dx = Math.round(Math.sin(a)),
          dz = Math.round(Math.cos(a));
        if (!inb(tx + dx, tz + dz) || ter[(tz + dz) * W + tx + dx] !== TER.WATER) continue;
        const x = tx + 0.5 + dx * 0.15,
          z = tz + 0.5 + dz * 0.15,
          d = farFrom(r, x, z);
        if (d >= least || !clearWay(r, x, z)) continue;
        if (fishers.some(f => Math.hypot(f.pastime!.x - x, f.pastime!.z - z) < 0.7)) continue;
        least = d;
        best = pastime(r, 'fish', x, z, a, 60);
      }
    }
  return best;
}

/** Een ommetje: ergens in de buurt gaan staan rondkijken. */
function wander(r: Role): Pastime | null {
  for (let k = 0; k < 8; k++) {
    const a = pick01(r.e.id * 13 + frame.n + k) * TAU,
      far = 0.5 + (TO_WANDER - 0.5) * pick01(r.e.id * 17 + frame.n + k),
      x = r.e.x + Math.sin(a) * far,
      z = r.e.y + Math.cos(a) * far;
    if (roomAt(x, z, 0.15) && clearWay(r, x, z)) return pastime(r, 'wander', x, z, a, 14);
  }
  return null;
}

/** Een paar keer per seconde: wie niets te doen heeft, kiest iets om te doen. */
export function planFreeTime(roles: Iterable<Role>): void {
  if (frame.time < nextPlan && frame.time > nextPlan - 5) return;
  nextPlan = frame.time + 0.7;
  const free: Role[] = [],
    fishers: Role[] = [],
    seats = new Set<string>();
  for (const r of roles) {
    const v = r.e as Villager;
    if (v.state !== 'idle' || v.hidden || !r.onScreen || !r.idleSince || frame.time - r.idleSince < 0.8) {
      if (r.pastime) endPastime(r);
      continue;
    }
    if (r.pastime && frame.time > r.pastime.until) endPastime(r);
    const p = r.pastime;
    if (!p) {
      if (frame.time > r.restUntil) free.push(r);
    } else if (p.what === 'fire') seats.add(Math.floor(p.seat / SEATS) + ':' + (p.seat % SEATS));
    else if (p.what === 'fish') fishers.push(r);
  }
  // Wie alleen overblijft, gaat iets anders doen
  for (let k = circles.length - 1; k >= 0; k--)
    if (circles[k].members.length < 2) {
      for (const lonely of circles[k].members) endPastime(lonely);
      circles.splice(k, 1);
    }
  for (const r of free) {
    if (r.pastime) continue; // (net door een ander meegevraagd)
    const mood = pick01(r.e.id * 31 + frame.n);
    r.pastime =
      (mood < 0.3 && byTheWater(r, fishers)) ||
      (mood < 0.8 && byTheFire(r, seats)) ||
      inCircle(r, free) ||
      wander(r);
    if (r.pastime?.what === 'fish') fishers.push(r);
    if (!r.pastime) r.restUntil = frame.time + 4;
  }
}

/** Waar hij voor zijn bezigheid moet zijn, vanaf zijn plek volgens de spelregels. */
export function pastimeGoal(r: Role, goal: { x: number; z: number }): void {
  const p = r.pastime!,
    c = p.circle;
  if (c) {
    const many = c.members.length,
      a = c.turn + (c.members.indexOf(r) / many) * TAU,
      far = c.sitting ? 0.24 + 0.03 * many : 0.12 + 0.03 * many;
    p.x = c.x + Math.sin(a) * far;
    p.z = c.z + Math.cos(a) * far;
    p.face = a + Math.PI;
  }
  goal.x = p.x - place.x;
  goal.z = p.z - place.z;
}

/** Hij is er: doen waar hij voor kwam. Geeft terug wat hij vasthoudt, of undefined als hij alleen maar rondkijkt. */
export function enjoy(r: Role): Gear | null | undefined {
  const p = r.pastime!,
    t = frame.time + r.e.id * 3.7;
  if (p.what === 'wander') return undefined;
  turnTo(r, p.face, 0.93);
  if (p.what === 'fire') {
    play(r, 'sit', t / 12, 0.8);
    return null;
  }
  if (p.what === 'fish') {
    play(r, 'fish', t / 13, 0.5);
    return 'rod';
  }
  // In een kringetje: om de beurt vertellen, de anderen luisteren
  const c = p.circle!,
    turn = Math.floor(frame.time / 6.5 + c.turn * 3) % c.members.length,
    speaks = c.members[turn] === r;
  if (c.sitting) play(r, speaks ? 'sitTalk' : 'sit', t / (speaks ? 6 : 12), 0.8);
  else if (speaks) play(r, 'talk', t / 7.5, 0.4);
  else play(r, pick01(r.e.id) < 0.6 ? 'listen' : 'wait', t / 9, 0.4);
  return null;
}

/** Nieuw spel: alle kringetjes weg. */
export function forgetPastimes(): void {
  circles.length = 0;
  nextPlan = 0;
}
