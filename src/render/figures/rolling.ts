// Wat wagens, geschut en vliegende machines laten zien: rijden, richten, vuren en kapotgaan, met hun bemanning.
import { BOSS_SCALE } from '../../data/bosses';
import { clip } from './bake';
import { HORSE_PART } from './beasts';
import type { Look } from './dress';
import { aimOf, facing, ownTime, rankOf, struck, wear, type Act, type Fighter } from './fighters';
import { MACHINE_PART, machineKind } from './machines';
import { bits, horseCoat } from './mounts';
import { HORSE_PACE } from './riding';
import { burn, cannonFire, dust, exhaust } from './shots';
import {
  METRE,
  angleTo,
  frame,
  moveRole,
  newMate,
  newRole,
  play,
  playMate,
  readPlace,
  type Mate,
  type Role,
} from './stage';
import { teamColour } from './team';
import { fighterLook } from './uniforms';
import { clamp01, pick01, pickOne } from './vec';
import { MACHINES, type Machine, type Post } from './vehicles';

/** Verkoold: zo ziet een kapotte machine eruit. */
const CHARRED = 0x2b2825,
  CHARRED_TEAM = 0x3d302a;

/** Verf, en bij een veteraan ringen op de loop en een vlag. */
function paintLook(m: Machine, e: Fighter): Look {
  const chance = pick01(e.id * 4.7);
  return {
    kind: m.kind,
    clothA: pickOne(m.paint, chance),
    clothB: 0xff3a2a,
    hair: 0x3a342c,
    skin: 0x8a6a44,
    parts: 0,
    size: m.size,
    woman: false,
  };
}
function honours(rank: number): number {
  return rank >= 3
    ? bits([MACHINE_PART.rings, MACHINE_PART.flag])
    : rank >= 2
      ? bits([MACHINE_PART.rings])
      : 0;
}

/** Laat een bemanningslid naar zijn plek lopen. Geeft true als hij er is. */
function goTo(r: Role, mate: Mate, to: Post): boolean {
  const dx = to.at[0] - mate.left,
    dz = to.at[2] - mate.ahead,
    far = Math.hypot(dx, dz),
    step = 2.6 * frame.dt;
  mate.up = to.at[1];
  if (far > 0.05 && r.onScreen) {
    mate.left += (dx / far) * Math.min(step, far);
    mate.ahead += (dz / far) * Math.min(step, far);
  } else {
    mate.left = to.at[0];
    mate.ahead = to.at[2];
  }
  const walking = far > 0.35 && r.onScreen,
    goal = walking ? Math.atan2(dx, dz) : to.turn;
  mate.turn += angleTo(mate.turn, goal) * Math.min(1, frame.dt * 9);
  if (walking) playMate(r, mate, 'walk', frame.time * 1.7, 0.15);
  return !walking;
}
/** De bemanning: duwen, laden en vuren, of rustig wachten. */
function actCrew(r: Role, m: Machine, e: Fighter, ready: number, driving: boolean): void {
  const first = m.pulls ? 2 : 0; // (de eerste twee bij een strijdwagen zijn de paarden)
  (m.crew ?? []).forEach((c, i) => {
    const mate = r.mates[first + i],
      time = ownTime(e) + i * 0.37;
    if (!goTo(r, mate, driving && c.push ? c.push : c.post)) return;
    if (driving) {
      const step = clip(c.rides).stride;
      playMate(r, mate, c.rides, step ? r.way / (step * r.look.size) + i * 0.4 : time * 7, 0.2);
      return;
    }
    const works = ready >= 0 && (!c.busy || (ready > c.busy[0] && ready < c.busy[1]));
    if (works && c.busy) playMate(r, mate, c.fires, (ready - c.busy[0]) * r.rate * 0.8, 0.25);
    else if (works)
      playMate(r, mate, c.fires, c.fires === 'spearFight' ? ((r.hits % 2) + ready) / 2 : ready, 0.15);
    else playMate(r, mate, c.waits, c.waits === 'drive' ? time * 5 : time, 0.3);
  });
}
/** De twee paarden van een strijdwagen. */
function actTeam(r: Role, e: Fighter, driving: boolean): void {
  const v = r.speed / (METRE * r.look.size),
    pace =
      v < HORSE_PACE.middleFrom!
        ? HORSE_PACE.slow
        : v < HORSE_PACE.fastFrom!
          ? HORSE_PACE.middle
          : HORSE_PACE.fast;
  for (let i = 0; i < 2; i++) {
    const horse = r.mates[i];
    if (driving) playMate(r, horse, pace, r.way / (clip(pace).stride * r.look.size) + i * 0.13, 0.25);
    else playMate(r, horse, 'horseStand', ownTime(e) + i * 0.4, 0.3);
  }
}

/** Een wagen, een stuk geschut of een tank. */
export function onWheels(m: Machine): Act {
  const roll = m.moves + 'Roll',
    fire = m.moves + 'Fire',
    wait = m.moves + 'Wait',
    wreck = m.moves + 'Wreck',
    stride = (): number => clip(roll).stride;
  const dress = (r: Role, e: Fighter) => {
    const team = teamColour(e),
      rank = rankOf(e),
      key = m.kind + rank;
    for (const a of r.actors) a.team = team;
    for (const mate of r.mates) mate.actor.team = team;
    if (r.lookKey === key) return;
    r.lookKey = key;
    wear(r.actors[0], r.look);
    r.actors[0].parts = honours(rank);
    (m.crew ?? []).forEach((c, i) => {
      const actor = r.mates[(m.pulls ? 2 : 0) + i].actor;
      wear(actor, fighterLook(c.wears, e.id * 7 + i, rank));
      if (c.tool) actor.parts |= bits([c.tool]);
    });
  };
  return {
    tall: m.tall,
    long: m.long,
    wide: m.wide,
    start(e) {
      const r = newRole(e, paintLook(m, e), '');
      if (m.pulls)
        for (const s of [1, -1]) {
          const horse = newMate('paard', [s * 0.42, 0, 0.6]),
            [coat, mane] = horseCoat(e.id);
          Object.assign(horse.actor, { skin: coat, hair: mane });
          horse.actor.parts = bits([HORSE_PART.bridle, HORSE_PART.harness]);
          r.mates.push(horse);
        }
      for (const c of m.crew ?? []) r.mates.push(newMate(c.wears.kind, c.post.at, c.post.turn));
      r.timerBefore = e.cd;
      dress(r, e);
      return r;
    },
    step(r, e, reach) {
      dress(r, e);
      readPlace(e);
      const moved = moveRole(r, 0, 0),
        body = r.actors[0],
        size = METRE * r.look.size,
        shot = struck(r, e);
      r.way += moved / size;
      const { angle, ready } = aimOf(r, e, reach, true),
        driving = r.speed > 0.2;
      if (m.turret) {
        // De koepel draait in zijn eigen tempo naar het doel, en zonder doel weer naar voren
        const goal = angle === angle ? angleTo(r.angle, angle) : 0,
          most = 2.4 * frame.dt;
        body.aim += Math.max(-most, Math.min(most, angleTo(body.aim, goal)));
      } else if (!driving) facing(r, e, angle, 0.9);
      if (shot && m.mouth && r.onScreen) shootFrom(r, m, body.aim);
      if (driving) {
        play(r, roll, r.way / stride(), 0.15);
        dust(r, moved, m.tracks ? 0.35 : 0.6, m.tracks ? 0.1 : 0.07);
      } else if (ready >= 0) play(r, fire, ready >= (m.loaded ?? 1) && e.cd <= 0 ? m.loaded! : ready, 0.12);
      else play(r, wait, 0, 0.3);
      if (m.tracks) {
        // (bij rupsbanden schuiven de schakels mee; dat getal staat op de plek van de vorige houding)
        r.changedAt = -9;
        r.oldRow = (r.way * 7) % 1;
      }
      if (m.engine && r.onScreen && Math.random() < frame.dt * (driving ? 7 : 1.2))
        exhaust(r, m.engine.back, m.engine.high);
      if (m.pulls) actTeam(r, e, driving);
      actCrew(r, m, e, ready, driving);
    },
    fall(r, age) {
      const body = r.actors[0],
        long = clip(wreck).seconds;
      play(r, wreck, Math.min(0.9999, age / long), 0.08);
      if (m.engine) {
        burn(r, age, r.look.size * 1.1, m.tall * METRE * r.look.size * 0.6);
        body.clothA = CHARRED;
        body.team = CHARRED_TEAM;
      }
      if (m.tracks) {
        r.changedAt = -9;
        r.oldRow = (r.way * 7) % 1;
      }
      // Paarden en bemanning vallen ernaast
      r.mates.forEach((mate, i) => {
        const horse = m.pulls && i < 2,
          name = horse ? 'horseFall' : i % 2 ? 'fallBack' : 'fallFront';
        playMate(r, mate, name, Math.min(0.9999, Math.max(0, age - i * 0.07) / clip(name).seconds), 0.12);
        if (!horse) mate.up *= 1 - clamp01(age / 0.4);
      });
      // (een wrak blijft langer liggen dan een gevallene)
      return m.crew ? 1 : long + 3;
    },
  };
}
/** Vuur uit de loop: waar de mond nu is, hangt af van de draaiing van de koepel. */
function shootFrom(r: Role, m: Machine, aim: number): void {
  const mouth = m.mouth!,
    size = METRE * r.look.size,
    pivot = m.turret?.pivot ?? 0,
    way = r.angle + aim;
  cannonFire(
    r.x + (Math.sin(r.angle) * pivot + Math.sin(way) * mouth.far) * size,
    mouth.high * size,
    r.z + (Math.cos(r.angle) * pivot + Math.cos(way) * mouth.far) * size,
    way,
    mouth.how,
  );
}

// ---- Drones ----

/** Zo hoog vliegt een drone (tegels). */
const HOVER = 0.92;
/** Een drone: zweeft, hangt voorover bij het vliegen en stort neer. */
export function flying(key: string, size: number, paint: number[]): Act {
  const boss = key.startsWith('baas');
  return {
    tall: 1.3,
    wide: 0.3,
    start(e) {
      const look: Look = {
        kind: machineKind(key),
        clothA: pickOne(paint, pick01(e.id * 2.3)),
        clothB: e.kind === 'u' ? 0x6fe0ff : 0xff3a2a,
        hair: 0,
        skin: 0,
        parts: 0,
        size,
        woman: false,
      };
      const r = newRole(e, look, key);
      r.timerBefore = e.cd;
      wear(r.actors[0], look);
      return r;
    },
    step(r, e, reach) {
      r.actors[0].team = teamColour(e);
      readPlace(e);
      moveRole(r, 0, 0);
      const m = METRE * r.look.size,
        { angle } = aimOf(r, e, reach, false);
      r.lift = (HOVER * (boss ? 1.35 : 1) + Math.sin(frame.time * 3 + e.id) * 0.05) / m;
      if (r.speed < 0.4 || angle === angle) facing(r, e, angle, 0.85);
      if (struck(r, e) && r.onScreen) {
        // (om en om uit de linker- en de rechterloop)
        const side = (r.hits % 2 ? 0.17 : -0.17) * m,
          fx = Math.sin(r.angle),
          fz = Math.cos(r.angle);
        cannonFire(
          r.x + fx * 0.7 * m + fz * side,
          (r.lift - 0.15) * m,
          r.z + fz * 0.7 * m - fx * side,
          r.angle,
          'light',
        );
      }
      play(r, r.speed > 0.6 ? 'droneFly' : 'droneHover', (frame.time + e.id * 0.013) / 0.09, 0.25);
    },
    fall(r, age) {
      // Tollend omlaag, en ontploffen op de grond
      const m = METRE * r.look.size,
        down = 0.62,
        part = clamp01(age / down);
      r.lift = Math.max(0.22, (HOVER / m) * (1 - part * part));
      if (part < 1) r.angle += frame.dt * 9;
      else burn(r, age - down, r.look.size, 0.12);
      play(r, 'droneWreck', 0, 0.2);
      r.actors[0].clothA = part < 1 ? r.look.clothA : CHARRED;
      return down;
    },
  };
}

/** Wagens, geschut en machines op hun sleutel (zie fighterKey), of null. */
export function machineAct(key: string): Act | null {
  if (key === 'drone') return flying(key, 1.0, [0x7f8a92, 0x747e86, 0x8a9094]);
  if (key === 'baas7') return flying(key, 1.0 * BOSS_SCALE, [0x4a4550]);
  const m = MACHINES[key];
  return m ? onWheels(m) : null;
}
