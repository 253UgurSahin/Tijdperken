// Elk beeldje: alle figuren uit de spelstand op het toneel zetten en tekenen.
import type { Foe, Villager } from '../../types';
import * as T3 from 'three';
import { drag } from '../../input/input';
import { entitiesInBox } from '../../input/selection';
import { store } from '../../core/store';
import { sel } from '../../core/sel';
import { UNITS } from '../../data/units';
import { allUnits, allVillagers, isOpponent } from '../../game/players';
import { G } from '../../game/state';
import { darkness } from '../../game/time';
import { camDist, isFar } from '../camera';
import { markOrder } from '../effects';
import { outlineOn } from '../outline';
import { LAYER, puff } from '../particles';
import { S3 } from '../scene';
import { beginFigures, endFigures, startFigures, type Outline } from './draw';
import { actOf } from './acts';
import { fallDown, type Act, type Fighter } from './fighters';
import './gear';
import { forgetCarts, showCarts } from './haulage';
import { forgetPastimes, planFreeTime } from './idling';
import { forgetLegends, showLegends } from './legends';
import { forgetLivestock, showLivestock } from './livestock';
import { MARK, beginMarks, endMarks, mark, startMarks } from './marks';
import './people';
import {
  METRE,
  beginFrame,
  depthInView,
  drawRole,
  frame,
  place,
  readPlace,
  sawHit,
  selectionRing,
  type Role,
} from './stage';
import { showStock } from './stock';
import { markColour } from './team';
import { actVillager, villagerRole } from './villagers';

const FG3 = new T3.Group();
FG3.matrixAutoUpdate = false;
S3.add(FG3);

/** Alle figuren op het toneel, op nummer (dorpelingen en soldaten hebben ieder hun eigen nummers). */
const villagers = new Map<number, Role>(),
  fighters = new Map<number, Role>();
/** Wie net gevallen is: ligt nog even en verdwijnt dan. */
interface Fallen {
  r: Role;
  at: number;
  /** Hoe hij valt (zie Act in fighters.ts), en hoe hoog hij was. */
  act: (r: Role, age: number) => number;
  tall: number;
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
function showFighter(e: Fighter): void {
  const act = actOf(e);
  if (!act) return;
  let r = fighters.get(e.id);
  if (!r) fighters.set(e.id, (r = act.start(e)));
  r.e = e;
  r.frame = frame.n;
  // (wie in een toren zit, zie je niet)
  if (e.kind === 'u' && e.hidden) {
    r.onScreen = false;
    return;
  }
  const chosen = e.kind === 'u' && sel.us.has(e.id);
  if (e.kind === 'u') {
    // Nieuw looporder voor een geselecteerde eenheid: een markering op de bestemming
    // (orderX is NaN zolang we hem nog niet eerder zagen)
    const changed = !Number.isNaN(r.orderX) && (e.gx !== r.orderX || e.gy !== r.orderZ);
    if (chosen && changed && (e.order === 'move' || e.order === 'amove'))
      markOrder(e.gx, e.gy, e.order === 'amove');
    r.orderX = e.gx;
    r.orderZ = e.gy;
  }
  readPlace(e);
  const depth = depthInView(place.x, 0.3, place.z, 1.2 * r.look.size * Math.max(1, act.tall / 1.76));
  // (wie vlucht, vervaagt aan de rand van de kaart, en een sluiper zie je bijna niet)
  r.shown = e.kind === 'f' ? e.alpha : 1;
  if (!depth || r.shown <= 0.05) {
    leaveScreen(r);
    e.rx = r.x;
    e.ry = r.z;
    return;
  }
  act.step(r, e, e.kind === 'u' ? UNITS[e.k].r : e.r);
  e.rx = r.x;
  e.ry = r.z;
  if (sawHit(r, e.flash || 0)) sparks(r);
  const colour = markColour(e),
    big = e.kind === 'f' && e.boss ? r.look.size : 1;
  if (frame.dots) mark(MARK.dot, r.x, r.z, 0.25 * big * frame.dotGrow, colour, 0.94);
  else {
    mark(MARK.shade, r.x, r.z, 0.83 * act.wide * r.look.size, 0, 0.34 * r.shown, 0.02);
    mark(MARK.ring, r.x, r.z, act.wide * big, colour, ringCover(e, chosen) * r.shown);
    drawRole(r, depth, outlineOf(r, chosen), sizeFor(act));
  }
  selectionRing(r, chosen, act.wide * 1.2);
  r.onScreen = true;
}

/** Hoe duidelijk de ring in de teamkleur is: bij je eigen leger rustig, bij tegenstanders goed te zien. */
function ringCover(e: Fighter, chosen: boolean): number {
  if (chosen) return 0.2; // (die heeft de groene selectiering al)
  return e.kind === 'f' || isOpponent(e.owner) ? 0.62 : 0.34;
}

/** De maat (meters) die telt voor hoe fijn hij getekend wordt. */
const sizeFor = (act: Act): number => Math.max(act.tall, 0.6 * (act.long ?? 0));

/** Hoe hoog de naam en levensbalk van een kampioen moeten zweven (tegels), of undefined als hij hier niet staat. */
export function bossTop(f: Foe): number | undefined {
  const r = fighters.get(f.id),
    act = actOf(f);
  return r && act ? METRE * r.look.size * act.tall * 1.17 : undefined;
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
  const e = r.e,
    act = e.kind === 'v' ? null : actOf(e as Fighter);
  r.selectedAt = -9;
  fallen.push({
    r,
    at: frame.time,
    act: act?.fall ?? fallDown,
    tall: act ? sizeFor(act) : 1.76,
    landed: false,
  });
}
/** Hoe lang een gevallene blijft liggen, en hoe lang het verdwijnen duurt (seconden). */
const LIE = 3.2,
  VANISH = 1.4;
function showFallen(): void {
  for (let i = fallen.length - 1; i >= 0; i--) {
    const f = fallen[i],
      r = f.r,
      age = frame.time - f.at,
      depth = depthInView(r.x, 0.2, r.z, 1.5),
      long = f.act(r, age);
    if (age > long + LIE + VANISH) {
      fallen.splice(i, 1);
      continue;
    }
    if (!depth || frame.dots) continue;
    if (r.actors[1]) r.actors[1].parts = 0;
    if (!f.landed && age > long * 0.72) {
      f.landed = true;
      puff(LAYER.soft, 4, r.x, 0.05, r.z, 0.5, 0.2, 0.7, 0.05, 0.16, 0xb8a888, 0.5);
    }
    r.shown = 1 - Math.max(0, Math.min(1, (age - long - LIE) / VANISH));
    mark(MARK.shade, r.x, r.z, 0.15 * f.tall, 0, 0.3 * r.shown, 0.02);
    drawRole(r, depth, 0, f.tall);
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
  for (const v of allVillagers()) showVillager(v);
  for (const u of allUnits()) showFighter(u);
  for (const f of G.foes) showFighter(f);
  for (const cast of [villagers, fighters])
    for (const [id, r] of cast)
      if (r.frame !== frame.n) {
        cast.delete(id);
        // (naar binnen gegaan, gevlucht of weggehaald telt niet als gesneuveld)
        if (r.e.dead && !r.e.hidden && !r.e.retreat && r.onScreen) fall(r);
      }
  planFreeTime(villagers.values());
  showFallen();
  showCarts();
  showStock();
  showLivestock();
  showLegends();
  endFigures(0.0014 * camDist());
  endMarks(1 - 0.5 * Math.min(1, darkness() / 0.78));
}

/** Nieuw spel: iedereen van het toneel. */
export function clearFigures(): void {
  villagers.clear();
  fighters.clear();
  fallen.length = 0;
  forgetPastimes();
  forgetCarts();
  forgetLivestock();
  forgetLegends();
}
