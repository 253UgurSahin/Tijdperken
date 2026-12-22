// Wat soldaten en vijanden laten zien: op wacht staan, optrekken, vechten en schieten.
import type { Foe, Target, Unit } from '../../types';
import { store } from '../../core/store';
import { B } from '../../data/buildings';
import { unitRank } from '../../game/army';
import { isCheering } from '../../game/joy';
import { clip } from './bake';
import { newActor, type Actor } from './draw';
import type { Look } from './dress';
import { BLOWS, type Weapon } from './fightclips';
import { ROGUE, TORCH_TOP, foeKind } from './foes';
import { burn, muzzleFire, torchFlame } from './shots';
import { HUMAN } from './rig';
import { frame, moveRole, newRole, play, readPlace, turnTo, walkAlong, type Pace, type Role } from './stage';
import { teamColour } from './team';
import { fighterLook, foeFigure, type Uniform } from './uniforms';
import { clamp01, pick01 } from './vec';

export type Fighter = Unit | Foe;

/** Wat voor soldaat of vijand het is: de soort, zijn rol, of 'baas' met het tijdperk van een kampioen. */
export function fighterKey(e: Fighter): string {
  if (e.kind === 'u') return e.k;
  if (e.rival) return e.uk!; // (een soldaat van een rivaal heeft altijd een soort: zie spawnRivalUnit)
  return e.boss ? 'baas' + e.boss : foeFigure(e.type, e.role);
}
/** Heeft hij de moed verloren? Dan rent hij weg, ook als hij niet hard vooruitkomt. */
export const isFleeing = (e: Fighter): boolean => e.kind === 'f' && e.plan === 'flee';
/** Is hij de aanvoerder van zijn groep? Dan draagt hij een mantel en een banier (zie leaderGear in foes.ts). */
export const isLeader = (e: Fighter): boolean => e.kind === 'f' && e.role === 'leader' && e.type > 0;
export const LEADER_GEAR = foeKind('aanvoerder');
/** Zoveel groter is een aanvoerder dan zijn mannen. */
const LEADER_SIZE = 1.1;
/** Zo komt een soort soldaat of vijand op het toneel, en zo gedraagt hij zich daar. */
export interface Act {
  /** Hoe hoog hij is (meters): voor het detail en voor de naam boven een kampioen. */
  tall: number;
  /** Hoe lang hij is, als dat meer uitmaakt dan zijn hoogte (een tank ziet er eerder grof uit dan een mens). */
  long?: number;
  /** Straal van zijn ring (tegels). */
  wide: number;
  start(e: Fighter): Role;
  /** Eén beeldje: plek, beweging, klappen en schoten. `reach` = hoe ver zijn wapen reikt. */
  step(r: Role, e: Fighter, reach: number): void;
  /** Gesneuveld: hoe hij er `age` seconden later bij ligt. Geeft terug hoe lang het vallen duurt (seconden). */
  fall(r: Role, age: number): number;
}

/** Kleuren en losse delen van een figuur aantrekken. */
export function wear(a: Actor, look: Look): void {
  a.kind = look.kind;
  a.clothA = look.clothA;
  a.clothB = look.clothB;
  a.hair = look.hair;
  a.skin = look.skin;
  a.parts = look.parts;
}
export const rankOf = (e: Fighter): number => (e.kind === 'u' ? unitRank(e) : 0);

/** De namen van de bewegingen per wapen (één keer samengesteld, niet elk beeldje). */
const MOVES = Object.fromEntries(
  (Object.keys(BLOWS) as Weapon[]).map(w => [
    w,
    { guard: w + 'Guard', fight: w + 'Fight', slow: w + 'March', middle: w + 'Rush', fast: w + 'Run' },
  ]),
) as Record<Weapon, Pace & { guard: string; fight: string }>;

const aim = { x: 0, z: 0 };
/** Waar zijn doel staat (van een gebouw het midden). Geeft false als er geen doel (meer) is. */
function readAim(t: Target | null): boolean {
  if (!t || t.dead || t.x == null) return false;
  const half = t.kind === 'b' ? B[t.type].size / 2 : 0;
  aim.x = t.x + half;
  aim.z = t.y + half;
  return true;
}
/** Hoe ver hij kan slaan of schieten, met wat ruimte (gebouwen en grote doelen zijn dikker dan een punt). */
const ALMOST = 1.6;

/** Net een klap of schot? De herlaadtijd (cd) springt dan omhoog, en loopt daarna terug naar nul. */
export function struck(r: Role, e: Fighter): boolean {
  const cd = e.cd,
    hit = cd > r.timerBefore + 0.02;
  if (hit) {
    r.hits++;
    r.rate = cd;
  }
  if (cd !== r.timerBefore) r.beat = frame.time;
  r.timerBefore = cd;
  return hit;
}
/** Waar hij op mikt, als er een doel is en dat dichtbij genoeg staat. */
export interface Aiming {
  /** Kijkrichting naar het doel (NaN zonder doel). */
  angle: number;
  near: boolean;
  /** Hoe ver hij is op weg naar de volgende klap (0..1), of -1 als hij niet vecht. */
  ready: number;
}
const aiming: Aiming = { angle: NaN, near: false, ready: -1 };
/** `reloads` = herladen hoort bij het wapen, dus hij gaat ermee door als er even geen vijand meer is. */
export function aimOf(r: Role, e: Fighter, reach: number, reloads: boolean): Aiming {
  const hasAim = readAim(e.tgt);
  aiming.angle = hasAim ? Math.atan2(aim.x - r.x, aim.z - r.z) : NaN;
  aiming.near = hasAim && Math.hypot(aim.x - r.x, aim.z - r.z) < reach + ALMOST;
  const loading = e.cd > 0 && frame.time - r.beat < 0.25 && (aiming.near || reloads);
  // (tussen twee speltikken in doorgerekend)
  const left = e.cd + (1 - store.alpha) / 30;
  aiming.ready = loading ? clamp01(1 - left / Math.max(0.05, r.rate)) : aiming.near ? 0.9 : -1;
  return aiming;
}
/** Een tijd die bij elk figuur anders loopt, zodat ze niet allemaal tegelijk om zich heen kijken. */
export const ownTime = (e: Fighter): number => frame.time / (9 + 2 * pick01(e.id)) + pick01(e.id * 3);

/** Waar hij heen draait als hij stilstaat: naar zijn doel, of anders zoals zijn groep opgesteld staat. */
export function facing(r: Role, e: Fighter, aimAngle: number, quick: number): void {
  if (aimAngle === aimAngle) turnTo(r, aimAngle, quick);
  else if (e.kind === 'u' && e.face !== undefined) turnTo(r, e.face, 0.9);
}

/** Iemand die valt: naar voren of naar achteren. */
export function fallDown(r: Role, age: number): number {
  const name = r.e.id % 2 ? 'fallBack' : 'fallFront',
    long = clip(name).seconds;
  play(r, name, Math.min(0.9999, age / long), 0.1);
  return long;
}

const LOOT = 1 << (ROGUE.loot - 1);
/** Een soldaat of vijand te voet. */
export function onFoot(uniform: Uniform): Act {
  const moves = MOVES[uniform.weapon],
    blows = BLOWS[uniform.weapon];
  /** Kleren en teamkleur; een nieuwe rang geeft een mantel en later goud. */
  const dress = (r: Role, e: Fighter) => {
    const body = r.actors[0],
      key = uniform.kind + rankOf(e);
    for (const a of r.actors) a.team = teamColour(e);
    if (r.lookKey !== key) {
      r.lookKey = key;
      r.look = fighterLook(uniform, e.id, rankOf(e));
      if (isLeader(e)) r.look.size *= LEADER_SIZE;
      wear(body, r.look);
    }
    // Een dief met buit draagt een zak op zijn rug
    body.parts = e.kind === 'f' && e.loot ? r.look.parts | LOOT : r.look.parts;
  };
  return {
    tall: 1.76,
    wide: uniform.wide ?? 0.24,
    start(e) {
      const r = newRole(e, fighterLook(uniform, e.id, 0), '');
      r.timerBefore = e.cd;
      if (isLeader(e)) r.actors.push(newActor(LEADER_GEAR));
      dress(r, e);
      return r;
    },
    step(r, e, reach) {
      dress(r, e);
      readPlace(e);
      const moved = moveRole(r, 0, 0);
      if (struck(r, e) && uniform.shot && r.onScreen) muzzleFire(r, uniform.shot);
      if (uniform.torch && r.onScreen) torchFlame(r, HUMAN.toolR, TORCH_TOP);
      if (r.speed > 0.35) {
        walkAlong(r, moved, moves, isFleeing(e));
        return;
      }
      const { angle, ready } = aimOf(r, e, reach, !!uniform.shot);
      facing(r, e, angle, 0.75);
      if (ready >= 0) play(r, moves.fight, ((r.hits % blows) + ready) / blows, 0.12);
      else if (e.kind === 'u' && isCheering(e.owner)) play(r, 'shout', frame.time / 0.9 + pick01(e.id), 0.25);
      else play(r, moves.guard, ownTime(e), 0.3);
    },
    fall(r, age) {
      // (een mech ontploft en rookt na)
      if (uniform.weapon === 'mech') burn(r, age, 1.2);
      return fallDown(r, age);
    },
  };
}
