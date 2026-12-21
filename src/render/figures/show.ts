// Elk beeldje: alle figuren uit de spelstand op het toneel zetten en tekenen.
import type { Villager } from '../../types';
import * as T3 from 'three';
import { drag } from '../../input/input';
import { entitiesInBox } from '../../input/selection';
import { store } from '../../core/store';
import { G, sel } from '../../game/state';
import { darkness } from '../../game/time';
import { camDist, isFar } from '../camera';
import { outlineOn } from '../outline';
import { LAYER, puff } from '../particles';
import { S3 } from '../scene';
import { clip, rowAt } from './bake';
import { beginFigures, endFigures, startFigures, type Outline } from './draw';
import './gear';
import { MARK, beginMarks, endMarks, mark, startMarks } from './marks';
import './people';
import {
  beginFrame,
  depthInView,
  drawRole,
  frame,
  place,
  play,
  readPlace,
  sawHit,
  selectionRing,
  type Role,
} from './stage';
import { actVillager, pairTalkers, villagerRole } from './villagers';

const FG3 = new T3.Group();
FG3.matrixAutoUpdate = false;
S3.add(FG3);

/** Alle figuren op het toneel, op nummer (dorpelingen en soldaten hebben ieder hun eigen nummers). */
const villagers = new Map<number, Role>();
/** Wie net gevallen is: ligt nog even en verdwijnt dan. */
interface Fallen {
  r: Role;
  at: number;
  name: string;
  landed: boolean;
}
const fallen: Fallen[] = [];

let started = false,
  before = 0;

/** Figuren in het selectiekader dat je nu sleept. */
const boxed = new Set<unknown>();
function updateBox(): void {
  boxed.clear();
  if (!drag || drag.mode !== 'box') return;
  const { us, vs } = entitiesInBox(drag.sx, drag.sy, drag.lx, drag.ly);
  for (const e of us) boxed.add(e);
  for (const e of vs) boxed.add(e);
}
/** Welke omlijning: groen als hij geselecteerd is, licht als je hem aanwijst. */
function outlineOf(r: Role, chosen: boolean): Outline {
  if (chosen) return 1;
  const h = store.hover;
  return boxed.has(r.e) || (h && h.id === r.e.id && h.kind === r.e.kind) ? 2 : 0;
}

function showVillager(v: Villager): void {
  let r = villagers.get(v.id);
  if (!r) villagers.set(v.id, (r = villagerRole(v)));
  r.e = v;
  r.frame = frame.n;
  if (v.hidden) {
    r.onScreen = false;
    return;
  }
  readPlace(v);
  const depth = depthInView(place.x + r.offX, 0.3, place.z + r.offZ, 1);
  if (!depth) {
    leaveScreen(r);
    v.rx = r.x;
    v.ry = r.z;
    return;
  }
  actVillager(r, v);
  v.rx = r.x;
  v.ry = r.z;
  const chosen = sel.vs.has(v.id);
  if (sawHit(r, v.flash || 0)) sparks(r);
  if (frame.dots) mark(MARK.dot, r.x, r.z, 0.18 * frame.dotGrow, 0xf1e6c4, 0.54);
  else {
    mark(MARK.shade, r.x, r.z, 0.2, 0, 0.34 * r.shown, 0.02);
    drawRole(r, depth, outlineOf(r, chosen));
  }
  selectionRing(r, chosen, 0.26);
  r.onScreen = true;
}
/** Buiten beeld: alleen zijn plek onthouden, de rest hoeft niet. */
function leaveScreen(r: Role): void {
  r.onScreen = false;
  r.x = r.ruleX = place.x;
  r.z = r.ruleZ = place.z;
  r.speed = 0;
}

/** Vonkjes en stof bij een treffer. */
function sparks(r: Role): void {
  puff(LAYER.glow, 3, r.x, 0.45, r.z, 1.2, 1.2, 0.25, 0.035, 0.01, 0xffc070, 1, -4);
  puff(LAYER.glow, 2, r.x, 0.5, r.z, 1.8, 0.8, 0.18, 0.03, 0.01, 0xfff2d0, 1, -4);
}

/** Gesneuveld: omvallen in plaats van ineens verdwijnen. */
function fall(r: Role): void {
  const name = r.e.id % 2 ? 'fallBack' : 'fallFront';
  r.selectedAt = -9;
  fallen.push({ r, at: frame.time, name, landed: false });
}
/** Hoe lang een gevallene blijft liggen, en hoe lang het verdwijnen duurt (seconden). */
const LIE = 3.2,
  VANISH = 1.4;
function showFallen(): void {
  for (let i = fallen.length - 1; i >= 0; i--) {
    const f = fallen[i],
      r = f.r,
      age = frame.time - f.at,
      long = clip(f.name).seconds;
    if (age > long + LIE + VANISH) {
      fallen.splice(i, 1);
      continue;
    }
    const depth = depthInView(r.x, 0.2, r.z, 1);
    if (!depth || frame.dots) continue;
    play(r, f.name, Math.min(0.9999, age / long), 0.1);
    if (r.actors[1]) r.actors[1].parts = 0;
    if (!f.landed && age > long * 0.72) {
      f.landed = true;
      puff(LAYER.soft, 4, r.x, 0.05, r.z, 0.5, 0.2, 0.7, 0.05, 0.16, 0xb8a888, 0.5);
    }
    r.shown = 1 - Math.max(0, Math.min(1, (age - long - LIE) / VANISH));
    mark(MARK.shade, r.x, r.z, 0.26, 0, 0.3 * r.shown, 0.02);
    drawRole(r, depth, 0);
  }
}

/** Elk beeldje (na de gebouwen): alles bijwerken en klaarzetten. */
export function showFigures(): void {
  if (!started) {
    started = true;
    startMarks(FG3);
    startFigures(FG3);
  }
  const now = store.TM;
  beginFrame(now - before, outlineOn() && !isFar());
  before = now;
  beginFigures();
  beginMarks();
  updateBox();
  for (const v of G.vs) showVillager(v);
  for (const [id, r] of villagers)
    if (r.frame !== frame.n) {
      villagers.delete(id);
      // (naar binnen gegaan of weggehaald telt niet als gesneuveld)
      if (r.e.dead && !r.e.hidden && r.onScreen) fall(r);
    }
  pairTalkers(villagers.values());
  showFallen();
  endFigures(0.0014 * camDist());
  endMarks(1 - 0.5 * Math.min(1, darkness() / 0.78));
}

/** Nieuw spel: iedereen van het toneel. */
export function clearFigures(): void {
  villagers.clear();
  fallen.length = 0;
}
/** Voor tests en de proefpagina: de rij in de tabel van een beweging op moment t. */
export const poseRow = (name: string, t: number): number => rowAt(clip(name), t);
