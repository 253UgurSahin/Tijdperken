// Groepen aanvallers: ze verzamelen zich eerst, lopen dan samen op, en slaan op de vlucht als ze verliezen.
import type { Building, Foe } from '../types';
import { losesHeart } from '../data/foes';
import { RIVAL, verb } from '../data/rivals';
import { dist } from '../util/math';
import { asPlayer } from './players';
import { rivalById, startReturn } from './rivals';
import { toast } from './signals';
import { G } from './state';

interface Band {
  /** Zoveel man telde de groep op zijn grootst. */
  size: number;
  /** Er was een aanvoerder bij. */
  led: boolean;
  /** Zo lang (seconden) staan ze al op elkaar te wachten. */
  waited: number;
  marching: boolean;
}
let bands = new Map<number, Band>(),
  /** Hoeveel vijanden er op elk gebouw af gaan (op nummer van het gebouw). */
  attackers = new Map<number, number>(),
  world: unknown = null,
  untilLook = 0;

/** Zoveel seconden tussen twee keer kijken hoe het met de groepen gaat. */
const LOOK_EVERY = 0.5;
/** Langer dan dit wachten ze niet op elkaar. */
const MOST_WAITING = 14;
/** Zo ver reikt de stem van een aanvoerder. */
const EARSHOT = 8;
/** Zo lang (seconden) rent iemand hoogstens weg voordat hij uit beeld verdwijnt. */
const RUN_FOR = 25;

/** Een nieuw nummer voor een groep. */
export const newBand = (): number => G.nid++;

/** Is deze groep al onderweg? Wie dan nog aankomt, gaat er meteen achteraan. */
export const isMarchingBand = (nr: number): boolean => !!bands.get(nr)?.marching;

/** Hoeveel vijanden er al op dit gebouw af gaan: zo verdelen ze zich. */
export const attackersOf = (b: Building): number => attackers.get(b.id) ?? 0;

export function updateBands(dt: number): void {
  if (world !== G.players) {
    world = G.players;
    bands = new Map();
  }
  untilLook -= dt;
  if (untilLook > 0) return;
  untilLook = LOOK_EVERY;
  const groups = new Map<number, Foe[]>();
  attackers = new Map();
  for (const f of G.foes) {
    if (f.dead || f.retreat) continue;
    if (f.tgt?.kind === 'b') attackers.set(f.tgt.id, (attackers.get(f.tgt.id) ?? 0) + 1);
    if (!f.band || f.plan === 'flee' || (f.rival && f.mode !== 'march' && f.mode !== 'raid')) continue;
    const men = groups.get(f.band);
    if (men) men.push(f);
    else groups.set(f.band, [f]);
  }
  for (const nr of bands.keys()) if (!groups.has(nr) && !stillComing(nr)) bands.delete(nr);
  for (const [nr, men] of groups) lead(nr, men);
}
const stillComing = (nr: number): number => G.spawnQ.filter(s => s.band === nr).length;

/** Kijk hoe het met een groep gaat: nog wachten, aanvallen of vluchten? */
function lead(nr: number, men: Foe[]): void {
  const rival = men[0].rival,
    band = bands.get(nr) ?? { size: 0, led: false, waited: 0, marching: !!rival },
    coming = stillComing(nr),
    leader = men.find(f => f.role === 'leader' || f.boss);
  bands.set(nr, band);
  band.size = Math.max(band.size, men.length + coming);
  if (leader) band.led = true;
  for (const f of men) f.led = !!leader && f !== leader && dist(f.x, f.y, leader.x, leader.y) < EARSHOT;
  if (!band.marching) {
    gather(band, men, coming);
    return;
  }
  // (met een kampioen erbij vechten ze door)
  if (coming || leader?.boss || !losesHeart(men.length, band.size, band.led && !leader)) return;
  const people = rival ? RIVAL[rivalById(rival)!.k] : null,
    who = people ? `${people.n} ${verb(people, 'slaat', 'slaan')}` : 'De aanvallers slaan',
    target = G.players[men[0].pl ?? 0];
  for (const f of men) (rival ? startReturn : runAway)(f);
  asPlayer(target, () => toast(`${who} op de vlucht!`, 'good'));
}

/** Verzamelen: pas als iedereen er is, gaan ze samen op pad. Komt er iemand op hen af, dan meteen. */
function gather(band: Band, men: Foe[], coming: number): void {
  band.waited += LOOK_EVERY;
  const complete = !coming && men.every(f => f.plan !== 'gather' || dist(f.x, f.y, f.hx, f.hy) < 3),
    disturbed = men.some(f => f.tgt || f.hp < f.mhp);
  if (!complete && !disturbed && band.waited < MOST_WAITING) return;
  band.marching = true;
  // Samen op pad in het tempo van de langzaamste; vechten doen ze op hun eigen snelheid (zie fight in game/foes.ts)
  const pace = Math.min(...men.map(f => f.spd));
  for (const f of men) {
    f.plan = undefined;
    f.pace = pace;
    f.path = null;
    f.rt = 0;
  }
}

/** Deze vijand gaat ervandoor: terug naar waar hij vandaan kwam. */
export function runAway(f: Foe): void {
  f.plan = 'flee';
  f.tgt = null;
  f.path = null;
  f.sly = false;
  f.alpha = 1;
  f.until = G.t + RUN_FOR;
}
/** Hij gaat alleen verder (een dief met zijn buit): zijn groep telt hem niet als verlies. */
export function leaveBand(f: Foe): void {
  const band = f.band && bands.get(f.band);
  if (band) band.size--;
  f.band = undefined;
}
