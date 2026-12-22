// Wat soldaten en vijanden laten zien: op wacht staan, optrekken, vechten en schieten.
import type { Foe, Target, Unit } from '../../types';
import { store } from '../../core/store';
import { B } from '../../data/buildings';
import { unitRank } from '../../game/army';
import { FOEK } from '../people';
import { BLOWS, type Weapon } from './fightclips';
import { muzzleFire } from './shots';
import { frame, moveRole, newRole, play, readPlace, turnTo, walkAlong, type Role } from './stage';
import { teamColour } from './team';
import { fighterLook, uniformOf, type Uniform } from './uniforms';
import { clamp01, pick01 } from './vec';

export type Fighter = Unit | Foe;

/** De sleutel van zijn tenue: de soort soldaat, de soort vijand, of 'baas' met het tijdperk van een kampioen. */
function uniformKey(e: Fighter): string {
  if (e.kind === 'u') return e.k;
  if (e.rival) return e.uk!; // (een soldaat van een rivaal heeft altijd een soort: zie spawnRivalUnit)
  return e.boss ? 'baas' + e.boss : FOEK[e.type];
}
/** Het tenue van deze soldaat of vijand, of undefined als hij (nog) niet te voet is. */
export const uniformFor = (e: Fighter): Uniform | undefined => uniformOf(uniformKey(e));

/** De namen van de bewegingen per wapen (één keer samengesteld, niet elk beeldje). */
const MOVES = Object.fromEntries(
  (Object.keys(BLOWS) as Weapon[]).map(w => [
    w,
    { guard: w + 'Guard', march: w + 'March', rush: w + 'Rush', run: w + 'Run', fight: w + 'Fight' },
  ]),
) as Record<Weapon, { guard: string; march: string; rush: string; run: string; fight: string }>;

/** Een nieuwe soldaat of vijand op het toneel. */
export function fighterRole(e: Fighter, uniform: Uniform): Role {
  const r = newRole(e, fighterLook(uniform, e.id, 0), '');
  r.timerBefore = e.cd;
  dress(r, e, uniform);
  return r;
}
/** Kleren en teamkleur; een nieuwe rang geeft een mantel en later goud. */
function dress(r: Role, e: Fighter, uniform: Uniform): void {
  const body = r.actors[0];
  body.team = teamColour(e);
  const rank = e.kind === 'u' ? unitRank(e) : 0,
    key = uniform.kind + rank;
  if (r.lookKey === key) return;
  r.lookKey = key;
  const look = (r.look = fighterLook(uniform, e.id, rank));
  body.kind = look.kind;
  body.clothA = look.clothA;
  body.clothB = look.clothB;
  body.hair = look.hair;
  body.skin = look.skin;
  body.parts = look.parts;
}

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

/** Eén soldaat of vijand bijwerken: plek, beweging, klappen en schoten. */
export function actFighter(r: Role, e: Fighter, uniform: Uniform, reach: number): void {
  dress(r, e, uniform);
  readPlace(e);
  const moved = moveRole(r, 0, 0),
    moves = MOVES[uniform.weapon];
  // De herlaadtijd (cd) springt omhoog op het moment van een klap of schot, en loopt daarna terug naar nul
  const cd = e.cd;
  if (cd > r.timerBefore + 0.02) {
    r.hits++;
    r.rate = cd;
    if (uniform.shot && r.onScreen) muzzleFire(r, uniform.shot);
  }
  if (cd !== r.timerBefore) r.beat = frame.time;
  r.timerBefore = cd;
  if (r.speed > 0.35) {
    walkAlong(r, moved, moves.march, moves.rush, moves.run);
    return;
  }
  const hasAim = readAim(e.tgt),
    near = hasAim && Math.hypot(aim.x - r.x, aim.z - r.z) < reach + ALMOST,
    // (bij een geweer hoort herladen erbij, ook als er even niemand meer is)
    loading = cd > 0 && frame.time - r.beat < 0.25 && (near || !!uniform.shot);
  if (hasAim) turnTo(r, Math.atan2(aim.x - r.x, aim.z - r.z), 0.75);
  if (near || loading) {
    // Hoe ver hij is op weg naar de volgende klap (tussen twee speltikken in doorgerekend)
    const left = cd + (1 - store.alpha) / 30,
      ready = loading ? clamp01(1 - left / Math.max(0.05, r.rate)) : 0.9,
      blows = BLOWS[uniform.weapon];
    play(r, moves.fight, ((r.hits % blows) + ready) / blows, 0.12);
    return;
  }
  play(r, moves.guard, frame.time / (9 + 2 * pick01(e.id)) + pick01(e.id * 3), 0.3);
}
