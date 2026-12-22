// Ruiters en wolven: paarden stappen, draven en galopperen, en de ruiter beweegt mee in het zadel.
import { clip } from './bake';
import { BEAST } from './beastrig';
import { HORSE_PART } from './beasts';
import type { Look } from './dress';
import {
  aimOf,
  facing,
  ownTime,
  rankOf,
  struck,
  wear,
  type Act,
  type Fighter,
  LEADER_GEAR,
  isFleeing,
  isLeader,
} from './fighters';
import { bits, horseLook, type Rider } from './mounts';
import { dust } from './shots';
import {
  blendOf,
  frame,
  moveRole,
  newMate,
  newRole,
  play,
  playMate,
  readPlace,
  turnTo,
  walkAlong,
  type Pace,
  type Role,
} from './stage';
import { teamColour } from './team';
import { fighterLook } from './uniforms';
import { pick01, pickOne } from './vec';

/** Stappen, draven en galopperen (tempo in meters per seconde). */
export const HORSE_PACE: Pace = {
  slow: 'horseWalk',
  middle: 'horseTrot',
  fast: 'horseGallop',
  middleFrom: 2.2,
  fastFrom: 5.2,
};
/** Hier zit een ruiter (meters), en zo hoog zitten zijn heupen boven die van iemand die staat. */
const SADDLE: [number, number, number] = [0, 1.45, 0.02],
  SEAT = 0.655;

/** De mantel en banier van een aanvoerder zitten aan de ruiter vast: precies dezelfde plek en houding. */
function wearAlong(r: Role): void {
  const [man, gear] = r.mates;
  if (gear) Object.assign(gear, man, { actor: gear.actor });
}

/** Een ruiter te paard. */
export function onHorse(rider: Rider): Act {
  const w = rider.weapon,
    moves = {
      guard: w + 'Guard',
      ride: w + 'Ride',
      gallop: w + 'Gallop',
      charge: w + 'Charge',
      fight: w + 'Fight',
    };
  const dress = (r: Role, e: Fighter) => {
    const horse = r.actors[0],
      man = r.mates[0].actor,
      rank = rankOf(e),
      key = rider.kind + rank;
    horse.team = teamColour(e);
    for (const mate of r.mates) mate.actor.team = horse.team;
    if (r.lookKey === key) return;
    r.lookKey = key;
    wear(man, fighterLook(rider, e.id, rank));
    wear(horse, r.look);
    if (rank >= 3) horse.parts |= bits([HORSE_PART.gold]);
  };
  const act: Act = {
    tall: 2.5,
    wide: 0.4,
    start(e) {
      const r = newRole(e, horseLook(rider, e.id), '');
      r.mates.push(newMate(rider.kind, [0, 0, 0], 0, { bone: BEAST.chest, at: SADDLE }));
      if (isLeader(e)) r.mates.push(newMate(LEADER_GEAR, [0, 0, 0]));
      r.timerBefore = e.cd;
      dress(r, e);
      return r;
    },
    step(r, e, reach) {
      dress(r, e);
      readPlace(e);
      const man = r.mates[0],
        moved = moveRole(r, 0, 0);
      struck(r, e);
      const { angle, near, ready } = aimOf(r, e, reach, false);
      if (r.speed > 0.3) {
        walkAlong(r, moved, HORSE_PACE, isFleeing(e));
        const fast = r.clip === clip(HORSE_PACE.fast);
        // Vlak voor de vijand gaat de lans omlaag en de sabel omhoog
        playMate(
          r,
          man,
          near || (angle === angle && fast) ? moves.charge : fast ? moves.gallop : moves.ride,
          r.step,
          0.25,
        );
        if (fast) dust(r, moved, 0.9);
        return;
      }
      facing(r, e, angle, 0.8);
      if (ready >= 0) {
        // (een op de drie klappen steigert het paard)
        play(r, r.hits % 3 === 1 ? 'horseFight' : 'horseDance', ready, 0.14);
        playMate(r, man, moves.fight, ((r.hits % 2) + ready) / 2, 0.12);
        return;
      }
      play(r, 'horseStand', ownTime(e), 0.3);
      playMate(r, man, moves.guard, ownTime(e) + 0.3, 0.3);
    },
    // Het paard zakt op zijn zij en de ruiter wordt eruit geworpen
    fall(r, age) {
      const man = r.mates[0],
        long = clip('horseFall').seconds,
        name = r.e.id % 2 ? 'fallBack' : 'fallFront',
        part = Math.min(1, age / 0.5);
      play(r, 'horseFall', Math.min(0.9999, age / long), 0.12);
      man.seat = null;
      playMate(r, man, name, Math.min(0.9999, age / clip(name).seconds), 0.2);
      man.up = SEAT * (1 - blendOf(man)) * (1 - part * part);
      man.left = 0.95 * part;
      man.ahead = 0.55 * part;
      return Math.max(long, clip(name).seconds);
    },
  };
  return {
    ...act,
    step(r, e, reach) {
      act.step(r, e, reach);
      wearAlong(r);
    },
    fall(r, age) {
      const long = act.fall(r, age);
      wearAlong(r);
      return long;
    },
  };
}

// ---- Wolven ----

const WOLF_PACE: Pace = {
  slow: 'wolfWalk',
  middle: 'wolfTrot',
  fast: 'wolfRun',
  middleFrom: 1.5,
  fastFrom: 4.5,
};
const WOLF_COATS = [0x7d776e, 0x6b645a, 0x8a8174, 0x5a544c, 0x77695a];
/** Een wolf: sluipt, rent en bijt. */
export const wolfAct: Act = {
  tall: 1,
  wide: 0.24,
  start(e) {
    const look: Look = {
      kind: 'wolf',
      clothA: 0,
      clothB: 0,
      hair: 0x3a342c,
      skin: pickOne(WOLF_COATS, pick01(e.id * 3.1)),
      parts: 0,
      size: 1.02 + 0.16 * pick01(e.id * 7.7),
      woman: false,
    };
    const r = newRole(e, look, 'wolf');
    r.timerBefore = e.cd;
    wear(r.actors[0], look);
    return r;
  },
  step(r, e, reach) {
    readPlace(e);
    const moved = moveRole(r, 0, 0);
    r.actors[0].team = teamColour(e);
    struck(r, e);
    if (r.speed > 0.25) {
      walkAlong(r, moved, WOLF_PACE, isFleeing(e));
      return;
    }
    const { angle, ready } = aimOf(r, e, reach, false);
    if (angle === angle) turnTo(r, angle, 0.75);
    if (ready >= 0) play(r, 'wolfFight', ready, 0.12);
    else play(r, 'wolfStand', (frame.time + e.id * 1.7) / 8, 0.3);
  },
  fall(r, age) {
    const long = clip('wolfFall').seconds;
    play(r, 'wolfFall', Math.min(0.9999, age / long), 0.1);
    return long;
  },
};
