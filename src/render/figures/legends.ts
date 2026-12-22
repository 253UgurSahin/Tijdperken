// De levende bewoners van legendarische bouwwerken: de draak op zijn rots. Alleen beeld, buiten de spelregels om.
import type * as T3 from 'three';
import { B } from '../../data/buildings';
import { allBuildings } from '../../game/players';
import { darkness } from '../../game/time';
import { store } from '../../core/store';
import { sel } from '../../core/sel';
import type { Building } from '../../types';
import { crownDetail, makeCrown, realLeaves } from '../legends/treecrown';
import { LAYER, emit, puff } from '../particles';
import { S3 } from '../scene';
import { clip, pointOn } from './bake';
import { DRAGON, DRAGON_TIME, MOUTH, NOSE } from './dragonrig';
import { extraVillager } from './extra';
import type { Look } from './dress';
import type { Outline } from './draw';
import { SAILING } from './shiprig';
import { METRE, depthInView, drawRole, frame, newRole, play, type Role } from './stage';
import { LEGEND_BEINGS } from './statue';
import { LAMPS, TREE, TREE_TIME } from './treerig';
import { CROWN } from './worldtree';
import type { V3 } from './vec';

interface Being {
  role: Role;
  /** Het echte blad van de wereldboom. */
  crown?: T3.InstancedMesh;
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
  role.angle = Math.PI / 4 + LEGEND_BEINGS[b.type].turn; // (de camera kijkt vanaf de hoek van een tegel)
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

/** De wereldboom: echt blad als dat kan, anders de eenvoudige kruin; en vuurvliegjes die opstijgen. */
function liveTree(being: Being, id: number, depth: number): void {
  const r = being.role,
    real = realLeaves() && r.shown > 0.99;
  play(r, 'treeStand', frame.time / TREE_TIME + id * 0.31, 0);
  for (const a of r.actors) a.parts = real ? 0 : 1 << (CROWN - 1);
  if (real) {
    if (!being.crown) {
      being.crown = makeCrown();
      being.crown.position.set(r.x, 0, r.z);
      being.crown.rotation.y = r.angle;
      S3.add(being.crown);
    }
    crownDetail(being.crown, depth < 16 ? 0 : 1);
  }
  if (being.crown) being.crown.visible = real;
  if (Math.random() < frame.dt * 2.5) {
    const a = Math.random() * Math.PI * 2,
      far = 0.35 + 0.65 * Math.random();
    const from: V3 = [r.x + Math.cos(a) * far, 0.1 + 0.9 * Math.random(), r.z + Math.sin(a) * far];
    emit(LAYER.glow, ...from, 0.03, 0.09, -0.03, 3.5, 0.035, 0.01, 0xb6ffb0, 0.55 + 0.4 * darkness());
  }
  // Warm licht dat uit de holte valt, en 's avonds een gloed om de lantaarns
  if (Math.random() < frame.dt * 5) {
    inWorld(r, 0, [0, 1.5, 1.4], spot);
    emit(LAYER.glow, spot[0], spot[1], spot[2], 0, 0, 0, 0.9, 0.3, 0.42, 0xffb84a, 0.05 + 0.09 * darkness());
  }
  if (Math.random() < frame.dt * 9 * darkness()) {
    const k = Math.floor(Math.random() * LAMPS.length),
      { at, rope } = LAMPS[k];
    inWorld(r, TREE.lamps + k, [at[0], at[1] - rope, at[2]], spot);
    emit(LAYER.glow, spot[0], spot[1], spot[2], 0, 0, 0, 1.1, 0.3, 0.36, 0xffb04a, 0.1);
  }
}

/** Het spookschip: het deint boven zijn poel, met slierten mist die langzaam wegdrijven. */
function liveShip(r: Role, id: number): void {
  play(r, 'ghostSail', frame.time / SAILING + id * 0.31, 0);
  const often = (perSecond: number) => Math.random() < frame.dt * perSecond;
  if (often(7)) {
    // Mist over het water, tot buiten de rand
    const a = Math.random() * Math.PI * 2,
      far = 0.95 * Math.sqrt(Math.random()),
      drift = 0.03 + 0.05 * Math.random();
    emit(
      LAYER.soft,
      r.x + Math.cos(a) * far,
      0.06 + 0.1 * Math.random(),
      r.z + Math.sin(a) * far,
      Math.cos(a + 1) * drift,
      0.012,
      Math.sin(a + 1) * drift,
      4 + 2.5 * Math.random(),
      0.24,
      0.62,
      0xbfe4da,
      0.045 + 0.085 * darkness(),
    );
  }
  if (often(5)) {
    // Flarden die van de kiel omlaag zakken
    const far = (Math.random() - 0.5) * 1.7;
    emit(
      LAYER.soft,
      r.x + Math.sin(r.angle) * far,
      0.5 + 0.08 * Math.random(),
      r.z + Math.cos(r.angle) * far,
      0.02,
      -0.12,
      0.02,
      2.6,
      0.12,
      0.4,
      0x9fe8d8,
      0.05 + 0.1 * darkness(),
    );
  }
  if (often(4)) emit(LAYER.glow, r.x, 0.3, r.z, 0, 0, 0, 1.2, 1.2, 1.5, 0x2fd8be, 0.035 + 0.07 * darkness());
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
  for (const [id, being] of beings)
    if (being.seen !== frame.n) {
      dropCrown(being);
      beings.delete(id);
    }
}

function show(being: Being, b: Building, shown: number): void {
  const r = being.role,
    depth = depthInView(r.x, 1.1, r.z, 2.6);
  r.onScreen = depth > 0;
  if (being.crown && !depth) being.crown.visible = false;
  if (!depth) return;
  // (alleen de draak komt aanvliegen: het schip en de boom stonden er tijdens het bouwen al)
  r.shown = b.type === 'dragon' ? shown * Math.min(1, (frame.time - being.since) / APPEAR) : shown;
  if (b.type === 'dragon') liveDragon(r, b.id);
  else if (b.type === 'dutchman') liveShip(r, b.id);
  else liveTree(being, b.id, depth);
  drawRole(r, depth, outlineOf(b), TALL);
}

function dropCrown(being: Being): void {
  if (!being.crown) return;
  S3.remove(being.crown);
  being.crown.dispose(); // (de vorm en het materiaal zijn gedeeld: die blijven)
}

/** Nieuw spel: iedereen weg. */
export function forgetLegends(): void {
  for (const being of beings.values()) dropCrown(being);
  beings.clear();
}
