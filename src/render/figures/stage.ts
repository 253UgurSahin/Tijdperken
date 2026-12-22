// Het toneel: onthoudt per figuur waar hij getekend wordt en wat hij doet, en zet hem elk beeldje klaar voor het
// tekenen. Alleen beeld: de spelregels merken hier niets van.
import type { Foe, Mobile } from '../../types';
import { store } from '../../core/store';
import { G } from '../../game/state';
import { camDist } from '../camera';
import { CAM3, DPR, VH, sun } from '../scene';
import { ROW_SIZE, bakedOk, clip, poseRows, rowAt, type Clip } from './bake';
import { drawActor, newActor, type Actor, type Outline } from './draw';
import type { Look } from './dress';
import { FIGURE_UNIFORMS } from './look';
import { MARK, mark } from './marks';
import { METRE } from './rig';
import type { Lod } from './shape';
import { lerp, pick01, type V3 } from './vec';

/** Een figuur uit de spelstand (alleen vijanden hebben een soort, een rivaal of een terugtocht). */
export type Figure = Mobile & Partial<Pick<Foe, 'rival' | 'uk' | 'retreat' | 'type' | 'boss' | 'alpha'>>;

export { METRE };

/** Welke beweging er speelt, en de laatste houding van de vorige (voor een zachte overgang). */
export interface Motion {
  clip: Clip | null;
  row: number;
  oldRow: number;
  changedAt: number;
  fade: number;
}
/** Iemand die bij een figuur hoort maar zelf beweegt: een ruiter, een menner of een kanonnier. */
export interface Mate extends Motion {
  actor: Actor;
  /** Zijn plek vanaf het figuur (meters: links, omhoog, vooruit) en hoeveel hij gedraaid staat. */
  left: number;
  up: number;
  ahead: number;
  turn: number;
  /** Zit hij ergens op (een zadel)? Dan gaat hij mee met dat punt aan dat bot. */
  seat: { bone: number; at: V3 } | null;
}

/** Een kringetje mensen dat staat of zit te praten (zie idling.ts). */
export interface Circle {
  x: number;
  z: number;
  members: Role[];
  /** Hoeveel er hoogstens bij passen, waar de eerste staat (hoek), en of ze erbij zitten. */
  most: number;
  turn: number;
  sitting: boolean;
  until: number;
}
/** Wat een dorpeling in zijn vrije tijd doet: waar, welke kant hij dan op kijkt, en tot wanneer. */
export interface Pastime {
  what: 'fire' | 'talk' | 'fish' | 'wander';
  x: number;
  z: number;
  face: number;
  until: number;
  circle: Circle | null;
  /** Zijn plek bij het vuur (nummer). */
  seat: number;
}

/** Wat we per figuur onthouden tussen twee beeldjes. */
export interface Role extends Motion {
  e: Figure;
  look: Look;
  /** Verandert dit (tijdperk, taak), dan krijgt het figuur een ander uiterlijk. */
  lookKey: string;
  /** De getekende delen: eerst het lijf (of het paard, de wagen), daarna gereedschap. Ze bewegen samen. */
  actors: Actor[];
  /** Wie er verder bij hoort en zelf beweegt. */
  mates: Mate[];
  /** Plek volgens de spelregels bij het vorige beeldje (tussen twee speltikken in). */
  ruleX: number;
  ruleZ: number;
  /** De getekende plek, en hoe ver die nu naast de plek van de spelregels ligt (bijvoorbeeld naast een boom). */
  x: number;
  z: number;
  offX: number;
  offZ: number;
  /** Hoogte boven de grond (meters): voor wat vliegt. */
  lift: number;
  /** Kijkrichting, tempo (tegels per seconde, uitgemiddeld) en hoe ver hij in zijn pas is. */
  angle: number;
  speed: number;
  step: number;
  /** Laatst gebruikte detail, zodat het niet heen en weer springt. */
  lod: Lod;
  flashBefore: number;
  hitAt: number;
  selectedAt: number;
  /** Het beeldje waarin hij voor het laatst meedeed, en of hij toen op het scherm stond. */
  frame: number;
  onScreen: boolean;
  /** Hoe zichtbaar hij is (0..1). */
  shown: number;
  /** Werkritme: waar hij in zijn slag is, hoe vaak per seconde, en hoeveel slagen er al waren. */
  beat: number;
  rate: number;
  hits: number;
  perSwing: number;
  timerBefore: number;
  /** Hoe ver hij in totaal kwam (meters): zo ver draaien wielen en rupsen. */
  way: number;
  /** Hoe ver hij kwam sinds het laatste stofwolkje (tegels). */
  dusty: number;
  /** Aan welke kant hij van een boom of gebouw staat (hoek, of nummer van de zijde). */
  side: number;
  sideGoal: number;
  settled: boolean;
  edge: number;
  /** De bestemming van zijn laatste looporder (om een nieuw order te herkennen). */
  orderX: number;
  orderZ: number;
  /** Sinds wanneer hij niets te doen heeft, wat hij dan doet, en vanaf wanneer hij weer iets nieuws kiest. */
  idleSince: number;
  pastime: Pastime | null;
  restUntil: number;
  /** Tot wanneer hij juicht, en het laatst geziene tijdperk van zijn dorp. */
  joyUntil: number;
  ageSeen: number;
}

export function newRole(e: Figure, look: Look, lookKey: string): Role {
  const x = e.x,
    z = e.y;
  return {
    e,
    look,
    lookKey,
    actors: [newActor(look.kind)],
    mates: [],
    ruleX: x,
    ruleZ: z,
    x,
    z,
    offX: 0,
    offZ: 0,
    lift: 0,
    angle: 0,
    speed: 0,
    step: pick01(e.id),
    clip: null,
    row: 0,
    oldRow: 0,
    changedAt: -9,
    fade: 0.16,
    lod: 1,
    flashBefore: 0,
    hitAt: -9,
    selectedAt: -9,
    frame: 0,
    onScreen: false,
    shown: 1,
    beat: 0,
    rate: 1,
    hits: 0,
    perSwing: 1,
    timerBefore: 0,
    way: 0,
    dusty: 0,
    side: 0,
    sideGoal: 0,
    settled: false,
    edge: -1,
    orderX: NaN,
    orderZ: NaN,
    idleSince: 0,
    pastime: null,
    restUntil: 0,
    joyUntil: 0,
    ageSeen: 99,
  };
}

/** Een ruiter of bemanningslid; `at` = zijn plek vanaf het figuur (meters: links, omhoog, vooruit). */
export function newMate(kind: string, at: V3, turn = 0, seat: Mate['seat'] = null): Mate {
  return {
    actor: newActor(kind),
    left: at[0],
    up: at[1],
    ahead: at[2],
    turn,
    seat,
    clip: null,
    row: 0,
    oldRow: 0,
    changedAt: -9,
    fade: 0.16,
  };
}

/** Alles wat voor het hele beeldje geldt (één keer uitgerekend). */
export const frame = {
  /** Volgnummer en duur van dit beeldje (seconden). */
  n: 0,
  dt: 1 / 60,
  /** Tijd in seconden (loopt ook door als het spel stilstaat, zodat figuren blijven ademen). */
  time: 0,
  /** Ver uitgezoomd: alleen stippen. En hoeveel een stip dan groter wordt. */
  dots: false,
  dotGrow: 1,
  shadows: true,
  outlines: true,
  /** Lage kwaliteit: een stap grover, zonder fijne patronen. */
  coarse: false,
  /** Hoeveel figuren er getekend zijn. Bij een grote menigte (crowd > 1) worden ze wat eerder grover. */
  drawn: 0,
  crowd: 1,
};
// Het beeld van de camera, als losse getallen (geen nieuwe objecten per beeldje)
const V = new Float64Array(16);
let reachX = 1,
  reachY = 1,
  pixelScale = 1;

/** Ver uitgezoomd worden figuren stippen van een paar pixels. */
const DOT_DIST = 27 / 0.22,
  DOT_PX = 3.4;

/** Begin van een beeldje: camera, kwaliteit en tijd vastleggen. */
export function beginFrame(dt: number, outlines: boolean): void {
  const p = CAM3.projectionMatrix.elements,
    v = CAM3.matrixWorldInverse.elements;
  for (let col = 0; col < 4; col++)
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += p[k * 4 + row] * v[col * 4 + k];
      V[col * 4 + row] = sum;
    }
  reachX = p[0];
  reachY = p[5];
  // Hoeveel pixels één tegel op afstand 1 is (op een scherp scherm wat meer, want daar zie je meer)
  pixelScale = (VH / 2) * p[5] * Math.min(1.5, Math.max(1, DPR));
  frame.n++;
  frame.dt = Math.min(0.1, Math.max(0.001, dt));
  frame.time = store.TM;
  frame.dots = camDist() > DOT_DIST;
  const perTile = pixelScale / camDist();
  frame.dotGrow = frame.dots ? Math.max(1, DOT_PX / (0.25 * perTile)) : 1;
  frame.shadows = sun.castShadow && !frame.dots;
  frame.outlines = outlines;
  frame.coarse = store.quality === 'low';
  // (langzaam meeschuiven, zodat niet iedereen op hetzelfde moment van detail wisselt)
  const crowd = Math.min(1.7, Math.max(1, frame.drawn / 150));
  frame.crowd += (crowd - frame.crowd) * Math.min(1, frame.dt * 0.8);
  frame.drawn = 0;
  FIGURE_UNIFORMS.uFine.value = frame.coarse ? 0 : 1;
}

/** Hoe ver dit punt van de camera is (diepte), of 0 als het met een marge van `around` tegels buiten beeld valt. */
export function depthInView(x: number, y: number, z: number, around: number): number {
  const w = V[3] * x + V[7] * y + V[11] * z + V[15];
  if (w < 0.1) return 0;
  const sx = V[0] * x + V[4] * y + V[8] * z + V[12],
    sy = V[1] * x + V[5] * y + V[9] * z + V[13];
  if (Math.abs(sx) > w + around * reachX || Math.abs(sy) > w + around * reachY) return 0;
  return w;
}

/** De plek tussen de vorige en de huidige speltik in; bij een sprong (teleport) meteen de nieuwe plek. */
export const place = { x: 0, z: 0 };
export function readPlace(e: Figure): void {
  place.x = e.x;
  place.z = e.y;
  if (e.prevX == null || Math.abs(e.x - e.prevX) + Math.abs(e.y - e.prevY!) > 2) return;
  place.x = e.prevX + (e.x - e.prevX) * store.alpha;
  place.z = e.prevY! + (e.y - e.prevY!) * store.alpha;
}

/** Zo snel schuift een figuur naast zijn plek volgens de spelregels (tegels per seconde). */
const SHIFT = 3.2;
/**
 * Zet het figuur op zijn nieuwe plek: volgens de spelregels, plus een verschuiving (goalX, goalZ) waar hij rustig
 * naartoe schuift (`pace` tegels per seconde). Meet meteen hoe hard hij gaat.
 */
export function moveRole(r: Role, goalX: number, goalZ: number, pace = SHIFT * Math.max(1, G.speed)): number {
  const jump = Math.abs(place.x - r.ruleX) + Math.abs(place.z - r.ruleZ) > 2;
  r.ruleX = place.x;
  r.ruleZ = place.z;
  if (jump || !r.onScreen) {
    // Net in beeld of verplaatst: meteen goed zetten, zonder te schuiven
    r.offX = goalX;
    r.offZ = goalZ;
  } else {
    const dx = goalX - r.offX,
      dz = goalZ - r.offZ,
      far = Math.hypot(dx, dz),
      most = pace * frame.dt;
    const k = far > most ? most / far : 1;
    r.offX += dx * k;
    r.offZ += dz * k;
  }
  const x = r.ruleX + r.offX,
    z = r.ruleZ + r.offZ;
  let moved = Math.hypot(x - r.x, z - r.z);
  if (jump || !r.onScreen || moved > 1.5) moved = 0;
  const heading = moved > 0.0015 ? Math.atan2(x - r.x, z - r.z) : NaN;
  r.x = x;
  r.z = z;
  r.speed += (moved / frame.dt - r.speed) * (1 - Math.pow(0.8, frame.dt * 60));
  if (r.speed > 0.3 && heading === heading) turnTo(r, heading);
  return moved;
}

/** Hoeveel je van richting a naar richting b moet draaien, de kortste kant op. */
export function angleTo(a: number, b: number): number {
  const d = b - a;
  return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
}
/** Draai rustig naar een richting (de kortste kant op). */
export function turnTo(r: Role, goal: number, quick = 0.84): void {
  r.angle += angleTo(r.angle, goal) * (1 - Math.pow(quick, frame.dt * 60));
}

/** Speel een beweging: `t` is het moment (0..1). Bij een andere beweging dan net loopt hij er zacht in over. */
function playOn(m: Motion, live: boolean, name: string, t: number, fade: number): void {
  const next = clip(name);
  if (m.clip !== next) {
    m.oldRow = m.clip ? Math.round(m.row) : rowAt(next, t);
    m.changedAt = m.clip && live ? frame.time : -9;
    m.fade = fade;
    m.clip = next;
  }
  m.row = rowAt(next, t);
}
export const play = (r: Role, name: string, t: number, fade = 0.16): void =>
  playOn(r, r.onScreen, name, t, fade);
/** Hetzelfde voor een ruiter of bemanningslid van figuur r. */
export const playMate = (r: Role, m: Mate, name: string, t: number, fade = 0.16): void =>
  playOn(m, r.onScreen, name, t, fade);

/** Drie manieren van vooruitkomen, en vanaf welk tempo (meters per seconde) de tweede en de derde beginnen. */
export interface Pace {
  slow: string;
  middle: string;
  fast: string;
  middleFrom?: number;
  fastFrom?: number;
}
/** Lopen, draven of rennen: de pas volgt precies de afgelegde weg, zodat voeten niet schuiven. */
export function walkAlong(r: Role, moved: number, pace: Pace, hurry = false): void {
  const v = hurry ? Infinity : r.speed / (METRE * r.look.size),
    { slow, middle, fast, middleFrom = 3.4, fastFrom = 7.7 } = pace;
  // (met wat speling, zodat hij op de grens niet heen en weer springt)
  const now = r.clip === clip(slow) ? 0 : r.clip === clip(middle) ? 1 : r.clip === clip(fast) ? 2 : -1;
  const name =
      v < middleFrom * (now === 0 ? 1.06 : 0.94)
        ? slow
        : v < fastFrom * (now === 2 ? 0.96 : 1.04)
          ? middle
          : fast,
    stride = clip(name).stride * METRE * r.look.size;
  r.step += Math.min(moved / stride, 2.8 * frame.dt);
  r.step -= Math.floor(r.step);
  play(r, name, r.step, 0.2);
}

/** Bij welk detail hoort deze hoogte op het scherm (pixels)? Met wat speling rond de grenzen. */
function chooseLod(r: Role, pixels: number): Lod {
  const p = (pixels * (r.lod === 0 ? 1.08 : r.lod === 2 ? 0.93 : 1)) / frame.crowd;
  let lod: Lod = p > 80 ? 0 : p > 32 ? 1 : 2;
  if (frame.coarse) lod = p > 60 ? 1 : 2;
  r.lod = lod;
  frame.drawn++;
  return lod;
}

/** Hetzelfde voor iets dat stilligt (een stapel goederen): op deze diepte, zo hoog in meters. */
export function lodAt(depth: number, tall: number): Lod {
  const p = (tall * METRE * pixelScale) / depth / frame.crowd;
  if (frame.coarse) return p > 60 ? 1 : 2;
  return p > 80 ? 0 : p > 32 ? 1 : 2;
}

/** Meet een treffer: `flash` springt omhoog als hij geraakt wordt. Geeft true op dat moment. */
export function sawHit(r: Role, flash: number): boolean {
  const hit = flash > r.flashBefore + 0.05;
  r.flashBefore = flash;
  if (hit) r.hitAt = frame.time;
  return hit;
}

/** Hoeveel de vorige houding nog meetelt: van 1 naar 0, met een zacht begin en eind. */
export function blendOf(m: Motion): number {
  const since = frame.time - m.changedAt,
    k = since < m.fade ? 1 - since / m.fade : 0;
  return k * k * (3 - 2 * k);
}

const ride = { x: 0, y: 0, z: 0 };
/** Eén rij van een bot (draaiing en verschuiving) maal een punt. */
const along = (rows: Float32Array, i: number, p: V3): number =>
  rows[i] * p[0] + rows[i + 1] * p[1] + rows[i + 2] * p[2] + rows[i + 3];
/** Hoe ver een punt van het figuur (het zadel) nu van zijn rustplek af is (meters). */
function readSeat(row: number, bone: number, at: V3): void {
  const rows = poseRows().rows,
    first = Math.floor(row),
    // (tussen twee stappen van de beweging in)
    part = row - first,
    a = first * ROW_SIZE + bone * 12,
    b = a + ROW_SIZE;
  ride.x = lerp(along(rows, a, at), along(rows, b, at), part) - at[0];
  ride.y = lerp(along(rows, a + 4, at), along(rows, b + 4, at), part) - at[1];
  ride.z = lerp(along(rows, a + 8, at), along(rows, b + 8, at), part) - at[2];
}

/** Zet alle delen van een figuur op hun plek: zijn lijf, wat hij vasthoudt en wie er op of naast hem staat. */
export function placeParts(r: Role): void {
  const m = METRE * r.look.size,
    blend = blendOf(r),
    flash = Math.max(0, 1 - (frame.time - r.hitAt) / 0.12);
  for (const a of r.actors) {
    a.x = r.x;
    a.y = r.lift * m;
    a.z = r.z;
    a.angle = r.angle;
    a.row = r.row;
    a.oldRow = r.oldRow;
    a.blend = blend;
    a.size = m;
    a.flash = flash;
    a.shown = r.shown;
  }
  if (!r.mates.length) return;
  const sin = Math.sin(r.angle),
    cos = Math.cos(r.angle);
  for (const mate of r.mates) {
    ride.x = ride.y = ride.z = 0;
    if (mate.seat) readSeat(r.row, mate.seat.bone, mate.seat.at);
    const a = mate.actor,
      left = (mate.left + ride.x) * m,
      ahead = (mate.ahead + ride.z) * m;
    a.x = r.x + left * cos + ahead * sin;
    a.y = (r.lift + mate.up + ride.y) * m;
    a.z = r.z + ahead * cos - left * sin;
    a.angle = r.angle + mate.turn;
    a.row = mate.row;
    a.oldRow = mate.oldRow;
    a.blend = blendOf(mate);
    a.size = m;
    a.flash = flash;
    a.shown = r.shown;
  }
}

/** Zet het figuur klaar en teken het. `depth` = afstand tot de camera (zie depthInView). */
export function drawRole(r: Role, depth: number, outline: Outline, tall = 1.76): void {
  if (!bakedOk()) return;
  const lod = chooseLod(r, (tall * METRE * r.look.size * pixelScale) / depth),
    line = frame.outlines ? outline : 0;
  placeParts(r);
  // (lege handen hoeven we niet te tekenen)
  for (const a of r.actors) if (a.parts || !a.optional) drawActor(a, lod, frame.shadows, line);
  for (const mate of r.mates) drawActor(mate.actor, lod, frame.shadows, line);
}

/** Selectiering: verschijnt met een kort plopje en pulseert zacht. */
export function selectionRing(r: Role, on: boolean, radius: number): void {
  if (!on) {
    r.selectedAt = -9;
    return;
  }
  if (r.selectedAt < 0) r.selectedAt = frame.time;
  const pop = Math.max(0, 1 - (frame.time - r.selectedAt) / 0.22),
    cover = 0.75 + Math.sin(frame.time * 4) * 0.15 + pop * 0.1;
  mark(MARK.select, r.x, r.z, radius * (1 + pop * 0.6) * frame.dotGrow, 0x9fe28a, cover, 0.03);
}
