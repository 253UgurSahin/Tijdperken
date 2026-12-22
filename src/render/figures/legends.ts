// De levende bewoners van legendarische bouwwerken: de draak op zijn rots. Alleen beeld, buiten de spelregels om.
import { B } from '../../data/buildings';
import { allBuildings } from '../../game/players';
import { darkness } from '../../game/time';
import { store } from '../../core/store';
import { sel } from '../../core/sel';
import type { Building } from '../../types';
import { LAYER, emit, puff } from '../particles';
import { clip, pointOn } from './bake';
import { DRAGON, DRAGON_TIME, MOUTH, NOSE } from './dragonrig';
import { extraVillager } from './extra';
import type { Look } from './dress';
import type { Outline } from './draw';
import { METRE, depthInView, drawRole, frame, newRole, play, type Role } from './stage';
import { LEGEND_BEINGS } from './statue';
import type { V3 } from './vec';

interface Being {
  role: Role;
  /** Wanneer hij verscheen (voor het langzaam opdoemen), en of zijn gebouw er dit beeldje nog staat. */
  since: number;
  seen: number;
}
const beings = new Map<number, Being>();
/** Zo hoog zijn ze ongeveer (meters): bepaalt hoeveel detail ze krijgen. */
const TALL = 6;
/** Seconden om te verschijnen en te verdwijnen. */
const APPEAR = 1.6;

function newBeing(b: Building): Being {
  const look: Look = {
      kind: LEGEND_BEINGS[b.type].kind,
      clothA: 0xffffff,
      clothB: 0xffffff,
      hair: 0xffffff,
      skin: 0xffffff,
      parts: 0,
      size: 1,
      woman: false,
    },
    body = extraVillager(b.id),
    role = newRole(body, look, ''),
    half = B[b.type].size / 2;
  role.x = b.x + half;
  role.z = b.y + half;
  role.angle = Math.PI / 4; // (met zijn gezicht naar de camera)
  return { role, since: frame.time, seen: 0 };
}

const spot: number[] = [0, 0, 0],
  aim: number[] = [0, 0, 0];
/** Waar een punt van een bot nu in de wereld is (tegels). */
function inWorld(r: Role, bone: number, p: V3, out: number[]): void {
  pointOn(r.row, bone, p, out);
  const m = METRE * r.look.size,
    cos = Math.cos(r.angle),
    sin = Math.sin(r.angle),
    [x, y, z] = out;
  out[0] = r.x + (x * cos + z * sin) * m;
  out[1] = y * m;
  out[2] = r.z + (z * cos - x * sin) * m;
}

/** Vuur uit de bek: een straal die uitwaaiert, met rook aan het eind en in het donker een gloed eromheen. */
function breatheFire(r: Role): void {
  inWorld(r, DRAGON.head, MOUTH, spot);
  inWorld(r, DRAGON.head, [MOUTH[0] - 0.12, MOUTH[1] - 0.42, MOUTH[2] + 0.9], aim);
  const way = aim.map((v, k) => v - spot[k]),
    long = Math.hypot(way[0], way[1], way[2]) || 1;
  const drops = Math.min(8, Math.ceil(frame.dt * 130));
  for (let k = 0; k < drops; k++) {
    // Een gloeiende kern met oranje en rode tongen eromheen (gewone kleur: zo is het vuur ook overdag niet wit)
    const core = k % 3 === 0,
      speed = 2.1 + 0.9 * Math.random(),
      wide = core ? 0.16 : 0.42,
      v = way.map(w => (w / long) * speed + (Math.random() - 0.5) * wide),
      early = Math.random() * 0.12;
    emit(
      core ? LAYER.glow : LAYER.soft,
      spot[0] + v[0] * early,
      spot[1] + v[1] * early,
      spot[2] + v[2] * early,
      v[0],
      v[1],
      v[2],
      (core ? 0.26 : 0.36) + 0.24 * Math.random(),
      0.07,
      core ? 0.2 : 0.3,
      core ? 0xffd070 : Math.random() < 0.55 ? 0xff8a1e : 0xe0400c,
      core ? 0.7 : 0.6,
      0.6,
    );
  }
  if (Math.random() < frame.dt * 9)
    puff(
      LAYER.soft,
      1,
      aim[0] + way[0] * 1.6,
      aim[1] + way[1] * 1.6,
      aim[2] + way[2] * 1.6,
      0.25,
      0.4,
      1.8,
      0.12,
      0.42,
      0x4a4440,
      0.4,
    );
  if (Math.random() < frame.dt * 10)
    emit(LAYER.glow, aim[0], aim[1], aim[2], 0, 0, 0, 0.35, 1, 1.3, 0xff7a20, 0.1 + 0.16 * darkness());
}

function liveDragon(r: Role, id: number): void {
  // Zo'n dertig seconden rust, en dan één keer vuur
  const beat = (frame.time + id * 7.3) % (DRAGON_TIME.fire + 2.5 * DRAGON_TIME.rest),
    t = beat / DRAGON_TIME.fire;
  if (t < 1) {
    play(r, 'dragonFire', t, 0.5);
    if (t > DRAGON_TIME.from && t < DRAGON_TIME.to) breatheFire(r);
    return;
  }
  const rest = clip('dragonRest'),
    way = (beat - DRAGON_TIME.fire) / rest.seconds;
  play(r, 'dragonRest', way, 0.7);
  // Bij het uitademen een pluimpje rook uit de neus
  const breath = (way * 3) % 1;
  if (breath > 0.3 && breath < 0.62 && Math.random() < frame.dt * 7) {
    inWorld(r, DRAGON.head, NOSE, spot);
    puff(LAYER.soft, 1, spot[0], spot[1], spot[2], 0.12, 0.16, 1.5, 0.03, 0.15, 0x6e6660, 0.3);
  }
}

/** Staat dit gebouw geselecteerd, of wijst de muis ernaar? */
function outlineOf(b: Building): Outline {
  if (sel.b === b.id) return 1;
  return store.hover && store.hover.kind === 'b' && store.hover.id === b.id ? 2 : 0;
}

/** Elk beeldje: alle bewoners van legendarische gebouwen. */
export function showLegends(): void {
  for (const b of allBuildings()) {
    if (!LEGEND_BEINGS[b.type] || !b.done || b.hp <= 0) continue;
    let being = beings.get(b.id);
    if (!being) beings.set(b.id, (being = newBeing(b)));
    being.seen = frame.n;
    show(being, b, 1);
  }
  for (const [id, being] of beings) if (being.seen !== frame.n) beings.delete(id);
}

function show(being: Being, b: Building, shown: number): void {
  const r = being.role,
    depth = depthInView(r.x, 0.9, r.z, 2.4);
  r.onScreen = depth > 0;
  if (!depth) return;
  liveDragon(r, b.id);
  r.shown = shown * Math.min(1, (frame.time - being.since) / APPEAR);
  drawRole(r, depth, outlineOf(b), TALL);
}

/** Nieuw spel: iedereen weg. */
export function forgetLegends(): void {
  beings.clear();
}
