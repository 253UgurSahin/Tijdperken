// Dieren op het erf: koeien en schapen bij de akkers, paarden bij de kazerne en honden bij de huizen.
// Alleen beeld: de spelregels weten er niets van, je kunt ze niet aanklikken en ze worden niet bewaard.
import type { Building } from '../../types';
import { allBuildings } from '../../game/players';
import { G } from '../../game/state';
import { B } from '../../data/buildings';
import { clip } from './bake';
import { villagerLook, type Look } from './dress';
import { extraVillager } from './extra';
import { wear } from './fighters';
import { clearWay, roomAt } from './idling';
import { MARK, mark } from './marks';
import { horseCoat } from './mounts';
import {
  METRE,
  angleTo,
  depthInView,
  drawRole,
  frame,
  moveRole,
  newRole,
  place,
  play,
  turnTo,
} from './stage';
import type { Role } from './stage';
import { pick01, pickOne } from './vec';

type Beast = 'koe' | 'schaap' | 'paard' | 'hond';

/** Hoe een dier beweegt: loopje, rusten, eten, loopsnelheid (tegels per seconde) en hoogte (meters). */
const HABITS: Record<Beast, { walk: string; stand: string; graze: string; pace: number; tall: number }> = {
  koe: { walk: 'oxWalk', stand: 'oxStand', graze: 'oxGraze', pace: 0.3, tall: 1.6 },
  schaap: { walk: 'wolfWalk', stand: 'wolfStand', graze: 'sheepGraze', pace: 0.26, tall: 1 },
  paard: { walk: 'horseWalk', stand: 'horseStand', graze: 'horseGraze', pace: 0.42, tall: 2 },
  hond: { walk: 'wolfTrot', stand: 'wolfStand', graze: 'wolfStand', pace: 0.95, tall: 1 },
};
const COATS: Record<Beast, number[]> = {
  koe: [0x3a2c24, 0x8a4f2c, 0x241f1d, 0xa9784c],
  schaap: [0xe6dcc6, 0xdcd0b8, 0xefe8d8, 0xcdbfa6, 0x6a5546],
  paard: [0x6e4328],
  hond: [0x8a6238, 0x2e2722, 0xc09a62, 0x6f6458, 0xd8c8ae],
};

/** Hoeveel dieren er hoogstens tegelijk rondlopen, en hoe ver van huis (tegels vanaf de rand van het gebouw). */
const MOST = 18,
  FROM_HOME = 1.7;

interface Animal {
  role: Role;
  kind: Beast;
  home: Building;
  goalX: number;
  goalZ: number;
  until: number;
  grazing: boolean;
}
const animals = new Map<string, Animal>();
let nextLook = 0;

/** Welke dieren er bij een gebouw horen. Hangt alleen af van het nummer van het gebouw, dus het blijft zo. */
function herdOf(b: Building): [Beast, number] | null {
  const chance = pick01(b.id * 2.7 + 1);
  switch (b.type) {
    case 'farm':
      if (G.age > 7) return null;
      return chance < 0.4 ? ['koe', 2] : chance < 0.85 ? ['schaap', 3] : null;
    case 'windmill':
      return ['schaap', 2];
    case 'barracks':
      return G.age > 1 && G.age < 6 ? ['paard', 2] : null;
    case 'campfire':
      return chance < 0.5 ? ['hond', 1] : null;
    case 'hut':
    case 'house':
    case 'stonehouse':
      return chance < 0.22 ? ['hond', 1] : null;
    default:
      return null;
  }
}

/** Een open plek bij huis waar het dier vanaf hier in een rechte lijn heen kan. */
function newSpot(a: Animal): boolean {
  const size = B[a.home.type].size,
    r = a.role;
  for (let k = 0; k < 6; k++) {
    const angle = Math.random() * Math.PI * 2,
      far = size / 2 + 0.35 + Math.random() * (FROM_HOME - 0.35),
      x = a.home.x + size / 2 + Math.sin(angle) * far,
      z = a.home.y + size / 2 + Math.cos(angle) * far;
    if (!roomAt(x, z, 0.28) || !clearWay(r, x, z)) continue;
    // Niet boven op een ander dier
    let free = true;
    for (const other of animals.values())
      if (other !== a && Math.hypot(other.goalX - x, other.goalZ - z) < 0.6) free = false;
    if (!free) continue;
    a.goalX = x;
    a.goalZ = z;
    return true;
  }
  return false;
}

function newAnimal(key: string, kind: Beast, home: Building, n: number): void {
  const id = home.id * 5 + n,
    size = B[home.type].size,
    body = extraVillager(id);
  // Ergens naast het gebouw beginnen; staat daar iets, dan proberen we het later nog eens
  for (let k = 0; k < 8; k++) {
    const angle = pick01(id * 3.3 + k) * Math.PI * 2,
      far = size / 2 + 0.5 + 0.8 * pick01(id + k);
    body.x = home.x + size / 2 + Math.sin(angle) * far;
    body.y = home.y + size / 2 + Math.cos(angle) * far;
    if (roomAt(body.x, body.y, 0.28)) break;
    if (k === 7) return;
  }
  const look: Look = {
      ...villagerLook(id, 0, 'auto'),
      kind,
      parts: 0,
      size: 0.9 + 0.16 * pick01(id * 7.1),
      skin: pickOne(COATS[kind], pick01(id * 9.7)),
      hair: 0x2c2620,
    },
    role = newRole(body, look, '');
  if (kind === 'paard') [look.skin, look.hair] = horseCoat(id);
  wear(role.actors[0], look);
  role.angle = pick01(id * 4.9) * Math.PI * 2;
  const until = frame.time + 3 + 12 * pick01(id * 6.3);
  animals.set(key, { role, kind, home, goalX: body.x, goalZ: body.y, until, grazing: n % 2 === 0 });
}

/** Af en toe: welke dieren horen er nu in beeld te zijn? */
function callHerds(): void {
  if (frame.time < nextLook && frame.time > nextLook - 5) return;
  nextLook = frame.time + 1.1;
  const wanted = new Set<string>();
  for (const b of allBuildings()) {
    if (wanted.size >= MOST) break;
    if (!b.done || b.hp <= 0) continue;
    const herd = herdOf(b);
    if (!herd || !depthInView(b.x + 1, 0, b.y + 1, 3.5)) continue;
    for (let n = 0; n < herd[1]; n++) {
      const key = b.id + ':' + n;
      wanted.add(key);
      const known = animals.get(key);
      if (!known || known.kind !== herd[0]) newAnimal(key, herd[0], b, n);
    }
  }
  for (const key of animals.keys()) if (!wanted.has(key)) animals.delete(key);
}

/** Eén dier: naar zijn plekje lopen, en daar een poos staan eten of rondkijken. */
function live(a: Animal): void {
  const r = a.role,
    habit = HABITS[a.kind],
    scale = METRE * r.look.size;
  if (frame.time > a.until) {
    a.until = frame.time + (newSpot(a) ? 9 + 16 * Math.random() : 2);
    a.grazing = Math.random() < 0.7;
  }
  const dx = a.goalX - r.x,
    dz = a.goalZ - r.z,
    far = Math.hypot(dx, dz);
  place.x = r.x;
  place.z = r.z;
  if (far > 0.04) {
    // Eerst draaien, dan pas lopen: een dier schuift niet opzij
    const heading = Math.atan2(dx, dz),
      straight = Math.max(0, Math.cos(angleTo(r.angle, heading))),
      step = Math.min(far, habit.pace * straight * Math.min(0.1, frame.dt));
    turnTo(r, heading, 0.95);
    place.x += (dx / far) * step;
    place.z += (dz / far) * step;
  }
  const depth = depthInView(place.x, 0.3, place.z, 0.8);
  if (!depth) {
    // (buiten beeld loopt hij gewoon door, maar we rekenen verder niets uit)
    r.x = place.x;
    r.z = place.z;
    r.onScreen = false;
    return;
  }
  const moved = moveRole(r, 0, 0);
  r.onScreen = true;
  r.way += moved / scale;
  if (far > 0.04) play(r, habit.walk, r.way / clip(habit.walk).stride, 0.35);
  else {
    const name = a.grazing ? habit.graze : habit.stand;
    play(r, name, (frame.time + r.e.id * 1.7) / clip(name).seconds, 0.8);
  }
  mark(
    MARK.shade,
    r.x,
    r.z,
    (a.kind === 'koe' || a.kind === 'paard' ? 0.34 : 0.2) * r.look.size,
    0,
    0.3,
    0.02,
  );
  drawRole(r, depth, 0, habit.tall);
}

/** Elk beeldje: alle dieren bij de huizen en akkers. Op de laagste kwaliteit laten we ze weg. */
export function showLivestock(): void {
  if (frame.dots || frame.coarse) return;
  callHerds();
  for (const a of animals.values()) live(a);
}

/** Nieuw spel: weg met de dieren van het vorige dorp. */
export function forgetLivestock(): void {
  animals.clear();
  nextLook = 0;
}
