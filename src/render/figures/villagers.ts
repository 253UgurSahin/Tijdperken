// Wat dorpelingen laten zien: lopen met vracht, hakken, zaaien, bouwen, een praatje maken en uitrusten.
import type { Villager } from '../../types';
import { W } from '../../config';
import { B } from '../../data/buildings';
import { RES } from '../../data/resources';
import { G, bById } from '../../game/state';
import { darkness } from '../../game/time';
import { hash2 } from '../../util/random';
import { bmap, inb, node, walkable } from '../../world/world';
import { newActor } from './draw';
import { villagerLook } from './dress';
import { GEAR, gearKind, type Gear } from './gear';
import { packColour } from './look';
import { PART } from './people';
import {
  frame,
  moveRole,
  newRole,
  place,
  play,
  readPlace,
  turnTo,
  walkAlong,
  type Pace,
  type Role,
} from './stage';
import { teamColour } from './team';
import { clamp01, pick01, smooth } from './vec';

/** Het tijdperk van zijn speler: met meer spelers kan dat per dorp verschillen. */
const ageOf = (v: Villager): number => G.players[v.owner]?.age ?? G.age;

/** Een nieuwe dorpeling op het toneel: een lijf en wat hij vasthoudt. */
export function villagerRole(v: Villager): Role {
  const age = ageOf(v),
    r = newRole(v, villagerLook(v.id, age, v.job), '');
  const gear = newActor(gearKind(age));
  gear.optional = true;
  r.actors.push(gear);
  dressUp(r, v);
  return r;
}
/** Ander tijdperk of andere taak: andere kleren. */
export function dressUp(r: Role, v: Villager): void {
  // Alleen met meer spelers dragen dorpelingen een sjaal in de kleur van hun dorp
  const age = ageOf(v),
    scarf = G.players.length > 1,
    key = age + v.job + scarf;
  if (r.lookKey === key) return;
  r.lookKey = key;
  const look = (r.look = villagerLook(v.id, age, v.job)),
    body = r.actors[0];
  body.kind = look.kind;
  body.clothA = look.clothA;
  body.clothB = look.clothB;
  body.hair = look.hair;
  body.skin = look.skin;
  body.parts = look.parts | (scarf ? 1 << (PART.scarf - 1) : 0);
  body.team = teamColour(v);
  r.actors[1].kind = gearKind(age);
}

// ---- Waar hij staat ----

/** Hoe ver je van het midden van een bron staat om erbij te kunnen (tegels). */
function reachOf(type: number): number {
  if (type === 1) return 0.46; // boom: een armlengte plus een bijl
  if (type === 2) return 0.47; // struik
  return 0.56; // rots of erts
}
const goal = { x: 0, z: 0 };
/** De richting waarin hij moet kijken als hij werkt (NaN: maakt niet uit). */
let workFacing = NaN;

/**
 * In de spelregels staat een dorpeling midden in de boom of het gebouw waar hij werkt. Dat zou er raar uitzien:
 * hier zetten we hem ernaast. Zolang hij binnen de rand is, blijft hij op de rand staan; loopt hij weg naar een
 * andere kant, dan loopt hij er netjes omheen.
 */
function stepAside(r: Role, v: Villager): void {
  // Ieder loopt een beetje naast het midden van het pad: zo lopen ze niet als een sliert achter elkaar
  const lane = v.id * 2.4;
  goal.x = Math.cos(lane) * 0.15;
  goal.z = Math.sin(lane) * 0.15;
  workFacing = NaN;
  const x = place.x,
    z = place.z,
    tx = Math.floor(x),
    tz = Math.floor(z);
  if (!inb(tx, tz)) return;
  const i = tz * W + tx;
  if (node[i]) {
    // (de boom staat zelf ook niet precies in het midden van zijn tegel: zie rebuildNodes in nodes.ts)
    const cx = tx + 0.5 + (hash2(tx, tz, 31) - 0.5) * 0.3,
      cz = tz + 0.5 + (hash2(tx, tz, 32) - 0.5) * 0.3,
      reach = reachOf(node[i]),
      dx = x - cx,
      dz = z - cz,
      d = Math.hypot(dx, dz),
      moving = v.state === 'walk';
    if (d >= reach) {
      r.side = Math.atan2(dx, dz);
      r.settled = false;
      return;
    }
    if (moving && d > 0.2) {
      r.sideGoal = Math.atan2(dx, dz);
      r.settled = false;
    } else if (!moving && !r.settled) {
      // Aangekomen: iedereen zoekt een eigen plekje rond de boom
      r.sideGoal = r.side + ((v.id % 5) - 2) * 0.42;
      r.settled = true;
    }
    let turn = r.sideGoal - r.side;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const most = (2.2 / reach) * frame.dt * Math.max(1, G.speed);
    r.side += Math.max(-most, Math.min(most, turn));
    goal.x = cx + Math.sin(r.side) * reach - x;
    goal.z = cz + Math.cos(r.side) * reach - z;
    workFacing = r.side + Math.PI;
    return;
  }
  r.settled = false;
  if (!bmap[i] || walkable(tx, tz) || v.on === 'sleep' || v.on === 'shelter') {
    r.edge = -1;
    return;
  }
  // In een gebouw: naar de dichtstbijzijnde muur, en daar blijven
  const b = bById.get(bmap[i]);
  if (!b) return;
  const s = B[b.type].size,
    room = 0.2,
    toEdge = [x - b.x + room, b.x + s + room - x, z - b.y + room, b.y + s + room - z];
  let best = 0;
  for (let k = 1; k < 4; k++) if (toEdge[k] < toEdge[best]) best = k;
  if (r.edge >= 0 && toEdge[r.edge] < toEdge[best] + 0.35) best = r.edge;
  r.edge = best;
  // (bouwers staan niet allemaal op een rij: ieder een stukje opzij)
  const along = v.state === 'build' ? (pick01(v.id) - 0.5) * 0.5 : 0;
  if (best < 2) {
    goal.x = best === 0 ? -toEdge[0] : toEdge[1];
    goal.z = along;
    workFacing = best === 0 ? Math.PI / 2 : -Math.PI / 2;
  } else {
    goal.z = best === 2 ? -toEdge[2] : toEdge[3];
    goal.x = along;
    workFacing = best === 2 ? 0 : Math.PI;
  }
}

// ---- Wat hij doet ----

/** Hoe een lading eruitziet, en of hij op de schouder of voor de buik gaat. */
const LOADS: Record<string, [Gear, 'Front' | 'Shoulder']> = {
  wood: ['logs', 'Shoulder'],
  food: ['basket', 'Front'],
  stone: ['stone', 'Front'],
  sand: ['sack', 'Shoulder'],
  oil: ['can', 'Front'],
};
/** Kleur van de inhoud van een mand (de kleuren van de balk bovenin zijn voor een mand soms te fel). */
const LOAD_COLOURS: Record<string, number> = { food: 0xb5523a };
const loadColour = (res: string): number => LOAD_COLOURS[res] ?? packColour(RES[res]?.c ?? '#8a6a44');

const gearBit = (g: Gear): number => 1 << (GEAR[g] - 1);

/** Het gereedschap bij een taak (om mee te lopen). */
function toolFor(v: Villager): Gear | null {
  if (v.on === 'build') return 'hammer';
  if (v.on !== 'gather' || !v.tgt) return null;
  if (v.tgt.k === 'farm') return 'hoe';
  if (v.res === 'wood') return 'axe';
  if (v.res === 'food') return null;
  return v.res === 'sand' ? 'shovel' : 'pick';
}

/**
 * Het werkritme volgen: v.timer loopt van 0 naar 1 en springt terug op het moment van de slag (dan klinkt ook het
 * geluid). Gaat het werk heel snel, dan telt één zwaai voor meerdere slagen.
 */
function followWork(r: Role, v: Villager): number {
  const timer = v.timer - Math.floor(v.timer);
  let step = timer - r.timerBefore;
  r.timerBefore = timer;
  if (step < -0.02) {
    step += 1;
    r.hits++;
    if (r.hits % r.perSwing === 0) {
      r.hits = 0;
      r.perSwing = Math.max(1, Math.ceil(r.rate / 1.45));
    }
  }
  r.rate += (Math.max(0, step) / frame.dt - r.rate) * Math.min(1, frame.dt * 2.5);
  // (de speltik is trager dan het beeld: we lopen zelf vloeiend door en trekken langzaam gelijk)
  let off = ((r.hits % r.perSwing) + timer) / r.perSwing - r.beat;
  off -= Math.round(off);
  r.beat += (frame.dt * r.rate) / r.perSwing + off * Math.min(1, frame.dt * 6);
  r.beat -= Math.floor(r.beat);
  // Werkt hij langzaam, dan duurt niet de slag langer maar het uitrusten ervoor
  const quick = Math.min(1, r.rate / r.perSwing / 0.85);
  if (quick > 0.98) return r.beat;
  const after = 0.14 * quick,
    before = 1 - 0.5 * quick;
  if (r.beat < after) return (r.beat / after) * 0.14;
  if (r.beat < before) return 0.14 + 0.36 * smooth(0, 1, (r.beat - after) / (before - after));
  return 0.5 + (0.5 * (r.beat - before)) / (1 - before);
}

/** Aan het werk bij een bron of op de akker. Geeft het gereedschap terug. */
function gather(r: Role, v: Villager): Gear | null {
  if (v.tgt?.k === 'farm') {
    // Op de akker wisselt het werk af: schoffelen, zaaien en maaien
    const turn = Math.floor(v.id * 0.37 + frame.time / 24) % 3,
      t = frame.time + v.id * 0.61;
    turnTo(r, ((v.id * 3) % 4) * (Math.PI / 2) + Math.sin(frame.time * 0.11 + v.id) * 0.5, 0.95);
    if (turn === 0) play(r, 'hoe', t / 1.7, 0.3);
    else if (turn === 1) play(r, 'sow', t / 2.1, 0.3);
    else play(r, 'reap', t / 1.6, 0.3);
    return turn === 0 ? 'hoe' : turn === 1 ? 'seedBag' : 'sickle';
  }
  if (workFacing === workFacing) turnTo(r, workFacing);
  const machine = ageOf(v) >= 6;
  if (v.res === 'food') {
    play(r, 'pick', (frame.time + v.id * 0.7) / 2.3, 0.25);
    return null;
  }
  if (v.res === 'sand') {
    play(r, 'dig', (frame.time + v.id * 0.7) / 1.8, 0.25);
    return 'shovel';
  }
  const beat = followWork(r, v);
  if (v.res === 'wood') {
    if (machine) play(r, 'sawTree', frame.time / 0.5 + v.id * 0.3, 0.25);
    else play(r, 'chop', beat, 0.25);
    return 'axe';
  }
  if (machine) play(r, 'drill', frame.time / 0.18 + v.id * 0.3, 0.25);
  else play(r, 'mine', beat, 0.25);
  return 'pick';
}

/** Zonder werk: rondkijken, uitrekken, wachten of een praatje maken. */
function idle(r: Role, v: Villager): void {
  if (r.idleSince === 0) r.idleSince = frame.time;
  const t = frame.time + v.id * 3.7,
    slot = Math.floor(t / 9),
    chance = pick01(v.id * 31 + slot);
  const other = r.partner;
  if (other && frame.time - r.idleSince > 0.6) {
    turnTo(r, Math.atan2(other.x - r.x, other.z - r.z), 0.93);
    // Om de beurt vertellen en luisteren
    const first = v.id < other.e.id,
      turn = Math.floor(frame.time / 8 + Math.min(v.id, other.e.id) * 0.3) % 2 === 0;
    if (first === turn) play(r, 'talk', t / 7.5, 0.35);
    else play(r, 'listen', t / 8, 0.35);
    return;
  }
  if (frame.time - r.idleSince > 4 && chance < 0.12) play(r, 'stretch', ((t / 9) % 1) * 2, 0.35);
  else if (chance < 0.4) play(r, 'wait', t / 10, 0.35);
  else play(r, 'idle', t / 11, 0.3);
}

/** Wat iemand met deze taak bij zich heeft als hij even stilstaat (null: niets). */
export function toolOfJob(job: string): Gear | null {
  if (job === 'auto') return null;
  if (job === 'build') return 'hammer';
  if (job === 'wood') return 'axe';
  if (job === 'food') return 'basket';
  if (job === 'oil') return 'can';
  return job === 'sand' ? 'shovel' : 'pick';
}
/** Rustig staan met dat ding in de handen; `res` = de grondstof in de mand (voor de kleur). */
export function restWith(r: Role, what: Gear | null, t: number, res: string): void {
  const front = what === 'basket' || what === 'can';
  play(r, !what ? 'idle' : front ? 'standFront' : what === 'hammer' ? 'standHammer' : 'standTool', t, 0.3);
  r.actors[1].parts = what ? gearBit(what) : 0;
  if (front) r.actors[1].clothA = loadColour(res);
}

/** Lopen met lege handen, met gereedschap, met vracht (op de schouder, voor de buik, ...) of in paniek. */
const EMPTY: Pace = { slow: 'walk', middle: 'jog', fast: 'run' },
  TOOL: Pace = { slow: 'walkTool', middle: 'jogTool', fast: 'runTool' },
  PANIC: Pace = { slow: 'panic', middle: 'panic', fast: 'panic' },
  LOADED = new Map<string, Pace>();
function loadedPace(how: string): Pace {
  let pace = LOADED.get(how);
  if (!pace) LOADED.set(how, (pace = { slow: 'walk' + how, middle: 'jog' + how, fast: 'jog' + how }));
  return pace;
}

/** Eén dorpeling bijwerken: plek, beweging, gereedschap en vracht. */
export function actVillager(r: Role, v: Villager): void {
  dressUp(r, v);
  readPlace(v);
  stepAside(r, v);
  const moved = moveRole(r, goal.x, goal.z),
    walking = v.state === 'walk' ? r.speed > 0.15 : r.speed > 0.45,
    gear = r.actors[1];
  let shows: Gear | null = null;
  if (v.state !== 'idle' && v.state !== 'hold') r.idleSince = 0;
  if (walking) {
    r.idleSince = 0;
    if (v.carry.amt > 0 && v.on !== 'gather') {
      const [what, how] = LOADS[v.carry.res!] ?? ['ore', 'Front'];
      walkAlong(r, moved, loadedPace(how));
      shows = what;
      gear.clothA = loadColour(v.carry.res!);
    } else if (v.on === 'shelter') walkAlong(r, moved, PANIC);
    else {
      shows = toolFor(v);
      walkAlong(r, moved, shows === 'hammer' || !shows ? EMPTY : TOOL);
      if (shows === 'hammer') shows = null;
    }
  } else if (v.state === 'gather') shows = gather(r, v);
  else if (v.state === 'build') {
    if (workFacing === workFacing) turnTo(r, workFacing);
    // Bouwers wisselen af: staand timmeren en geknield laag bij de grond
    const low = Math.floor(frame.time / 7 + v.id * 0.41) % 2 === 1,
      t = frame.time * (1.05 + 0.2 * pick01(v.id)) + v.id * 0.37;
    play(r, low ? 'hammerLow' : 'hammer', t, 0.35);
    shows = 'hammer';
  } else if (v.state === 'walk') play(r, 'idle', (frame.time + v.id * 3.7) / 11);
  else idle(r, v);
  gear.parts = (shows ? gearBit(shows) : 0) | (darkness() > 0.4 ? gearBit('lantern') : 0);
  // Naar binnen om te slapen of te schuilen: in de deuropening verdwijnen
  r.shown = 1;
  if (v.on === 'sleep' || v.on === 'shelter') {
    const tx = Math.floor(r.x),
      tz = Math.floor(r.z);
    if (inb(tx, tz) && bmap[tz * W + tx] && !walkable(tx, tz))
      r.shown = clamp01((Math.hypot(r.x - tx - 0.5, r.z - tz - 0.5) - 0.05) / 0.4);
  }
}

// ---- Een praatje maken ----
let nextMeeting = 0;
/** Een paar keer per seconde: wie staan er zonder werk bij elkaar? Die gaan met elkaar praten. */
export function pairTalkers(roles: Iterable<Role>): void {
  if (frame.time < nextMeeting && frame.time > nextMeeting - 5) return;
  nextMeeting = frame.time + 0.6;
  const free: Role[] = [];
  for (const r of roles) {
    if (r.e.kind !== 'v') continue;
    r.partner = null;
    const v = r.e as Villager;
    if (!v.hidden && r.onScreen && r.idleSince > 0 && r.speed < 0.1) free.push(r);
  }
  for (const a of free) {
    if (a.partner) continue;
    for (const b of free) {
      if (b === a || b.partner) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 0.22 || d > 1.1) continue;
      a.partner = b;
      b.partner = a;
      break;
    }
  }
}
