// In de browser: een kopie van de wereld die op de server draait (zie net/mirror.ts).
//
// De kopie heeft dezelfde vorm als een gewoon spel: G is jouw dorp, G.players zijn alle spelers. Daardoor werken het
// beeld, de menu's en de muis precies zoals wanneer je alleen speelt. Alleen rekent deze browser het spel niet zelf
// uit: hij zet neer wat de server stuurt, en laat kleine dingen (een zwaaiende bijl, een vliegende pijl) zelf bewegen.
import type {
  Building,
  Camp,
  Foe,
  GameState,
  Mobile,
  Projectile,
  Rival,
  RivalBuilding,
  RivalTie,
  Target,
  Unit,
  VTarget,
  Villager,
} from '../types';
import { W, setMapSize } from '../config';
import { store } from '../core/store';
import { redraw } from '../core/redraw';
import { B } from '../data/buildings';
import { diplomacyStart } from '../data/diplomacy';
import { RES, RKEYS } from '../data/resources';
import { UNITS } from '../data/units';
import { computeAvail, computeCaches } from '../game/caches';
import { chips } from '../game/fx';
import { isDead } from '../game/military';
import { middle } from '../game/walking';
import { NOBODY, startWith } from '../game/players';
import { bindRival, rbById, rebuildLand, rivalById } from '../game/rivals';
import { markRoadsChanged } from '../game/roads';
import { out, sfxAt, type ShotLook } from '../game/signals';
import { G, bById, baseGame, placeHomes } from '../game/state';
import { fromBase64, unpackZeros } from '../util/pack';
import { amt, bmap, buildLists, genWorld, node, nodeLists, road, setBlk, unreach } from '../world/world';
import type { Place } from './frame';
import type { News, OwnNews, WorldStart } from './mirror';
import { KINDS, OWN, SHAPES, TIE, WORLD, type Kind, type Shape, type Way } from './shape';

/** Alles met een nummer: gebouwen, dorpelingen, soldaten, vijanden en kampen. */
const things = new Map<number, Target>();
/** Zoek iets op zijn nummer op. */
export const thingById = (id: number): Target | undefined => things.get(id);

// Meldingen van je eigen scherm krijgen nummers vanaf hier: zo botsen ze nooit met die van de server
const OWN_NUMBERS = 1e9;
// Zoveel regels bewaart het logboek (net als in game/signals.ts)
const LOG_SIZE = 40;

// ---- Beginnen ----

/** Begin met een kopie: maak dezelfde kaart als de server, met daarop nog niemand. Jij bent speler `nr`. */
export function startReplica(start: WorldStart, nr: number): void {
  setMapSize(start.size);
  startWith(baseGame(start.seed, start.players));
  G.opts = start.opts;
  genWorld(start.seed, start.opts.map);
  placeHomes(start.seed);
  const tiles = W * W;
  road.set(unpackZeros(fromBase64(start.road), tiles));
  node.set(unpackZeros(fromBase64(start.node), tiles));
  amt.set(new Uint16Array(unpackZeros(fromBase64(start.amt), tiles * 2).buffer));
  buildLists();
  bById.clear();
  rbById.clear();
  things.clear();
  G.nid = OWN_NUMBERS;
  startWith(G.players[nr]);
  Object.assign(clocks, { caches: 0, avail: 0, history: 0 });
}

/**
 * Het eerste bericht is binnen: alles uitrekenen wat het scherm nodig heeft, en dan mag het beeld aan.
 * `fresh`: je begint net (en komt niet terug na een korte storing).
 */
export function replicaReady(fresh = true): void {
  for (const e of moving()) forgetPath(e);
  recount();
  computeAvail();
  out.worldReady(fresh);
}

// ---- Wat er veranderde ----

/** Hoe een ding eruitziet voordat de server er iets over vertelde. */
const BLANK: { [K in Exclude<Kind, 'player'>]: (id: number) => unknown } = {
  rival: (id): Rival =>
    bindRival({
      id,
      k: '',
      p: '',
      age: 0,
      bank: 0,
      war: 0,
      trainT: 0,
      trained: 0,
      x: 0,
      y: 0,
      chunks: [],
      bs: [],
      attacks: 0,
      grewDay: 0,
      alarm: -1e9,
      buildWait: 0,
      wonderPot: 0,
      wonderWait: 0,
      dead: false,
      deadDay: 0,
      ties: G.players.map(blankTie),
    }),
  camp: (id): Camp => ({ id, kind: 'c', x: 0, y: 0, tier: 0, hp: 1, mhp: 1, alive: true }),
  building: (id): Building => ({
    id,
    kind: 'b',
    owner: 0,
    type: 'hut',
    x: 0,
    y: 0,
    hp: 1,
    done: false,
    prog: 0,
    bt: 1,
    on: true,
    ct: 0,
    cd: 0,
    gt: 0,
    run: false,
    q: [],
    qt: 0,
    act: 0,
  }),
  rivalBuilding: (id): RivalBuilding => ({
    id,
    kind: 'rb',
    rival: 0,
    type: 'hut',
    x: 0,
    y: 0,
    hp: 1,
    mhp: 1,
    done: false,
    prog: 0,
    bt: 1,
    cd: 0,
  }),
  villager: (id): Villager => ({
    id,
    kind: 'v',
    owner: 0,
    x: 0,
    y: 0,
    name: '',
    job: 'auto',
    state: 'idle',
    path: null,
    carry: { res: null, amt: 0 },
    hp: 1,
    mhp: 1,
    timer: Math.random(),
    wait: 0,
    tgt: null,
    keep: null,
    res: null,
    threat: 0,
    anim: Math.random() * 9,
    hidden: false,
    dir: 1,
  }),
  unit: (id): Unit => ({
    id,
    kind: 'u',
    owner: 0,
    k: 'spear',
    x: 0,
    y: 0,
    hp: 1,
    mhp: 1,
    cd: 0,
    path: null,
    order: 'guard',
    gx: 0,
    gy: 0,
    tgt: null,
    scan: 0,
    anim: Math.random() * 9,
    dir: 1,
    pt: 0,
  }),
  foe: (id): Foe => ({
    id,
    kind: 'f',
    type: 0,
    x: 0,
    y: 0,
    hp: 1,
    mhp: 1,
    dmg: 0,
    spd: 0,
    r: 1,
    rate: 1,
    air: false,
    proj: false,
    big: false,
    cd: 0,
    path: null,
    tgt: null,
    rt: 0,
    pt: 0,
    anim: Math.random() * 9,
    dir: 1,
    alpha: 1,
    camp: 0,
    hx: 0,
    hy: 0,
  }),
};
const blankTie = (): RivalTie => ({
  ...diplomacyStart('builder', G.diff),
  trader: 0,
  giftDay: 0,
  angry: -1e9,
});

const find = (kind: Kind, id: number): object | undefined => {
  if (kind === 'player') return G.players[id];
  if (kind === 'rival') return rivalById(id) ?? undefined;
  return things.get(id);
};

// Bij deze velden is "niets" echt null (en niet: ontbreekt)
const NULL_FIELDS = new Set(['res', 'on']);
/** Van een waarde in een bericht terug naar de waarde zoals het spel hem kent. */
function inward(way: Way, field: string, wire: unknown): unknown {
  switch (way) {
    case 'link':
      return things.get(wire as number) ?? null;
    case 'goal':
      return wire ? readGoal(wire as string) : null;
    case 'load':
      return readLoad((wire as string) || '');
    case 'json':
    case 'slow':
      return wire;
    default:
      return wire ?? (NULL_FIELDS.has(field) ? null : undefined);
  }
}
/** 'n80' is een bron op tegel 80, 'f12' is akker 12 en 's12' is bouwplaats 12. */
function readGoal(text: string): VTarget | null {
  const nr = Number(text.slice(1));
  if (text[0] === 'n') return { k: 'node', i: nr };
  const b = bById.get(nr);
  return b ? { k: text[0] === 'f' ? 'farm' : 'site', b } : null;
}
function readLoad(text: string): Villager['carry'] {
  const [res, amount] = text.split(' ');
  return res ? { res, amt: Number(amount) } : { res: null, amt: 0 };
}

/** Zet de velden uit een bericht op hun plek, vanaf plek `at` in de rij. Geeft de namen van wat er veranderde. */
function setFields(shape: Shape, thing: object, row: unknown[], at = 0): string[] {
  const values = thing as Record<string, unknown>,
    changed: string[] = [];
  for (let k = at; k + 1 < row.length; k += 2) {
    const [field, way] = shape[row[k] as number];
    values[field] = inward(way, field, row[k + 1]);
    changed.push(field);
  }
  return changed;
}

/**
 * Een bericht van de server: zo staat de wereld er nu voor. `shown`: hoe ver het beeld was tussen het vorige bericht
 * en dat daarvoor (0 tot 1). Iedereen loopt vanaf waar hij nu getekend wordt naar zijn nieuwe plek.
 */
export function applyNews(news: News, places: Place[], shown = 1): void {
  G.t = news.t;
  G.clock = news.c;
  if (news.w) worldChanged(news.w);
  const land = { changed: false },
    fresh: [Kind, object][] = [];
  for (let k = 0; k < (news.d?.length ?? 0); k += 3) remove(news.d![k + 1], news.d![k + 2] === 1);
  // Eerst alles wat nieuw is klaarzetten: daarna kan het naar elkaar verwijzen
  for (const row of news.e ?? []) {
    const kind = KINDS[row[0] as number],
      id = row[1] as number;
    if (kind === 'player' || find(kind, id)) continue;
    const thing = BLANK[kind](id);
    if (kind === 'rival') G.rivals.push(thing as Rival);
    else things.set(id, thing as Target);
    fresh.push([kind, thing as object]);
  }
  for (const row of news.e ?? []) change(row, land);
  for (const [kind, thing] of fresh) settleIn(kind, thing);
  if (news.g) tilesChanged(news.g);
  walk(places, shown);
  if (land.changed) rebuildLand();
}

function worldChanged(row: unknown[]): void {
  const fell = G.meteor?.falling ? G.meteor : null;
  const changed = setFields(WORLD, G, row);
  if (changed.includes('speed')) redraw('speed');
  if (fell && !G.meteor) crater(fell.x, fell.y);
}
/** Na een inslag is de grond zwart. (De ertsen eromheen komen als gewone tegels binnen.) */
let crater: (x: number, y: number) => void = () => {};
/** De regels van een inslag geven hier door hoe een krater gemaakt wordt. */
export const setCrater = (make: (x: number, y: number) => void): void => {
  crater = make;
};

/** Een bestaand ding is veranderd (of een nieuw ding krijgt zijn velden). */
function change(row: unknown[], land: { changed: boolean }): void {
  const kind = KINDS[row[0] as number],
    thing = find(kind, row[1] as number);
  if (!thing) return;
  const health = (thing as { hp?: number }).hp ?? 0;
  if (kind === 'building' && bById.has((thing as Building).id)) {
    // Een ander soort gebouw, of net klaar: eerst van de kaart halen, dan opnieuw neerleggen
    const b = thing as Building;
    lift(b);
    setFields(SHAPES.building, b, row, 2);
    lay(b);
  } else {
    const changed = setFields(SHAPES[kind], thing, row, 2);
    if (kind === 'rival' && (changed.includes('chunks') || changed.includes('dead'))) land.changed = true;
    if (kind === 'player' && (changed.includes('unl') || changed.includes('colour'))) store.mapVersion++;
    if (changed.includes('swing')) swung(thing as Unit | Foe);
  }
  // Minder levens dan net: hij licht even op
  const e = thing as { hp?: number; flash?: number };
  if (e.hp !== undefined && e.hp < health && row.length < 12) e.flash = HIT_FLASH;
}
const HIT_FLASH = 0.12;

/** Iemand slaat of schiet: daarna moet hij even wachten (zo ziet het beeld dat hij aan het vechten is). */
function swung(e: Unit | Foe): void {
  e.cd = e.kind === 'u' ? UNITS[e.k].rate : e.rate;
}

/** Een nieuw ding heeft zijn velden: nu hoort het bij zijn speler, rivaal of de wereld. */
function settleIn(kind: Kind, thing: object): void {
  if (kind === 'building') {
    const b = thing as Building;
    playerOf(b).bs.push(b);
    bById.set(b.id, b);
    lay(b);
  } else if (kind === 'rivalBuilding') {
    const b = thing as RivalBuilding;
    rivalById(b.rival)?.bs.push(b);
    rbById.set(b.id, b);
    cover(b, b.id);
    store.mapVersion++;
  } else if (kind === 'villager') playerOf(thing as Villager).vs.push(thing as Villager);
  else if (kind === 'unit') playerOf(thing as Unit).us.push(thing as Unit);
  else if (kind === 'foe') G.foes.push(thing as Foe);
  else if (kind === 'camp') G.camps.push(thing as Camp);
}
const playerOf = (e: { owner: number }): GameState => G.players[e.owner];

/** Iets is er niet meer. `beaten`: verslagen of verwoest (en niet zomaar vertrokken). */
function remove(id: number, beaten: boolean): void {
  const thing = things.get(id);
  if (!thing) return;
  things.delete(id);
  thing.dead = true;
  // Wie gewoon vertrekt, valt niet om in beeld
  if (!beaten) thing.hidden = true;
  const without = <T extends object>(list: T[]) => list.filter(o => o !== (thing as object));
  if (thing.kind === 'b') {
    lift(thing);
    bById.delete(id);
    playerOf(thing).bs = without(playerOf(thing).bs);
  } else if (thing.kind === 'rb') {
    cover(thing, 0);
    rbById.delete(id);
    const r = rivalById(thing.rival);
    if (r) r.bs = without(r.bs);
    store.mapVersion++;
  } else if (thing.kind === 'v') playerOf(thing).vs = without(playerOf(thing).vs);
  else if (thing.kind === 'u') playerOf(thing).us = without(playerOf(thing).us);
  else if (thing.kind === 'f') G.foes = without(G.foes);
  else G.camps = without(G.camps);
}

// ---- Gebouwen op de kaart ----

/** Zet op alle tegels onder dit gebouw zijn nummer (of 0: weer leeg). */
function cover(b: Building | RivalBuilding, id: number): void {
  const { size } = B[b.type];
  for (let dy = 0; dy < size; dy++)
    for (let dx = 0; dx < size; dx++) {
      const i = (b.y + dy) * W + b.x + dx;
      if (id || bmap[i] === b.id) bmap[i] = id;
    }
}
function lay(b: Building): void {
  cover(b, b.id);
  if (b.done) setBlk(b, true);
  townChanged();
}
function lift(b: Building): void {
  if (b.done) setBlk(b, false);
  cover(b, 0);
  townChanged();
}
function townChanged(): void {
  store.mapVersion++;
  markRoadsChanged();
}

/** Tegels die anders zijn: [tegel, bron, hoeveel, weg, tegel, ...]. */
function tilesChanged(list: number[]): void {
  let looks = false;
  for (let k = 0; k + 3 < list.length; k += 4) {
    const [i, source, amount, way] = [list[k], list[k + 1], list[k + 2], list[k + 3]];
    if (road[i] !== way) {
      road[i] = way;
      markRoadsChanged();
      looks = true;
    }
    if (node[i] !== source) {
      node[i] = source;
      looks = true;
      if (source) {
        nodeLists[source].push(i);
        unreach[i] = 0;
      }
    }
    amt[i] = amount;
  }
  if (looks) store.mapVersion++;
}

// ---- Lopen ----

const moving = (): Mobile[] => [...G.players.flatMap(p => [...p.vs, ...p.us]), ...G.foes];

/** Iedereen vertrekt vanaf waar hij nu getekend staat, en loopt naar zijn nieuwe plek. */
function walk(places: Place[], shown: number): void {
  for (const e of moving()) {
    e.prevX = between(e.prevX, e.x, shown);
    e.prevY = between(e.prevY, e.y, shown);
  }
  for (const { id, x, y } of places) {
    const e = things.get(id);
    if (!e) continue;
    // Net nieuw, of ineens heel ergens anders (uit een gebouw gekomen): daar staan, niet erheen glijden
    const far = Math.abs(e.x - x) + Math.abs(e.y - y) > 6;
    e.x = x;
    e.y = y;
    if (far) {
      e.prevX = x;
      e.prevY = y;
    }
  }
}
const between = (from: number | undefined, to: number, part: number): number =>
  from === undefined ? to : from + (to - from) * part;
function forgetPath(e: Mobile): void {
  e.prevX = e.x;
  e.prevY = e.y;
}

// ---- Alleen voor jou ----

/** Bij deze velden moet een deel van het scherm opnieuw gemaakt worden. */
const REDRAW: Record<string, string[]> = {
  offer: ['offer'],
  event: ['ev'],
  buffs: ['buffs'],
  followups: ['buffs'],
  research: ['upg'],
  tech: ['upg'],
};

/** Wat de server alleen aan jou vertelt: je voorraad, je keuzes, je logboek. */
export function applyOwn(news: OwnNews): void {
  if (news.o) for (const field of setFields(OWN, G, news.o)) redraw(...(REDRAW[field] ?? []));
  Object.assign(G.res, news.r);
  Object.assign(G.stats, news.s);
  if (news.l) {
    G.log.unshift(...news.l);
    G.log.length = Math.min(G.log.length, LOG_SIZE);
  }
  for (const row of news.b ?? []) {
    const r = rivalById(row[0] as number);
    if (r) setFields(TIE, r.ties[G.team], row, 1);
  }
  if (news.b) redraw('rivals', 'ins');
  for (const [nr, res] of news.m ?? []) if (G.players[nr]) G.players[nr].res = res;
}

// ---- Wat je browser zelf laat bewegen ----

/** Een schot: de pijl of kogel vliegt hier zelf naar zijn doel. */
export function showShot(from: number, at: number, x: number, y: number, look: ShotLook): void {
  const t = things.get(at),
    shooter = things.get(from);
  if (shooter?.kind === 'b') shooter.cd = B[shooter.type].def?.rate ?? 1;
  if (!t) return;
  const aim = middle(t);
  const shot: Projectile = {
    ...look,
    x,
    y,
    prevX: x,
    prevY: y,
    t,
    lx: aim.x,
    ly: aim.y,
    dmg: 0,
    owner: NOBODY,
    ally: false,
    allyOf: 0,
  };
  G.proj.push(shot);
}

/** Alle pijlen en kogels een stuk verder (één keer per bericht: het beeld tekent ze er vloeiend tussenin). */
export function flyShots(dt: number): void {
  // Wie de vorige keer aankwam, is nu op zijn doel getekend: weg ermee
  if (G.proj.some(p => p.done)) G.proj = G.proj.filter(p => !p.done);
  for (const p of G.proj) {
    p.prevX = p.x;
    p.prevY = p.y;
    if (!isDead(p.t)) ({ x: p.lx, y: p.ly } = middle(p.t));
    const dx = p.lx - p.x,
      dy = p.ly - p.y,
      away = Math.hypot(dx, dy),
      step = p.spd * dt;
    p.done = away <= step + 0.15;
    p.x = p.done ? p.lx : p.x + (dx / away) * step;
    p.y = p.done ? p.ly : p.y + (dy / away) * step;
  }
}

// Net als op de server (zie game/update.ts): dit hoeft niet elk beeldje
const clocks = { caches: 0, avail: 0, history: 0 };

/** Elk beeldje: zwaaien, hakken en oplichten gaat hier vanzelf door. `near`: kijk je daar? */
export function tickReplica(dt: number, near: (x: number, y: number) => boolean): void {
  for (const player of G.players) {
    for (const b of player.bs) {
      if (b.flash) b.flash -= dt;
      if (b.cd > 0) b.cd -= dt;
      if (b.act > 0) b.act -= dt;
      const { conv } = B[b.type];
      if (conv && b.done && b.on && !b.plenty && !b.starved && !b.saving) b.ct = Math.min(conv.t, b.ct + dt);
    }
    for (const v of player.vs) {
      countDown(v, dt);
      if (v.state === 'gather' && v.tempo) work(v, dt * v.tempo, near);
    }
    for (const u of player.us) fightClock(u, dt);
  }
  for (const f of G.foes) fightClock(f, dt);
  for (const r of G.rivals) for (const b of r.bs) if (b.flash) b.flash -= dt;
}
function countDown(e: Mobile, dt: number): void {
  e.anim += dt;
  if (e.flash) e.flash -= dt;
}
function fightClock(e: Unit | Foe, dt: number): void {
  countDown(e, dt);
  if (e.swing && e.swing > 0) e.swing -= dt;
  if (e.cd > 0) e.cd -= dt;
}
/** Een dorpeling hakt door: bij elke slag vliegen er spaanders en hoor je een tik. */
function work(v: Villager, part: number, near: (x: number, y: number) => boolean): void {
  v.timer += part;
  if (v.timer < 1) return;
  v.timer %= 1;
  if (!v.res || !near(v.x, v.y)) return;
  chips(v.x + v.dir * 0.3, v.y, RES[v.res].c);
  if (v.tgt?.k === 'node') sfxAt('chop', v.x, v.y, 0.4);
}

/** Af en toe opnieuw tellen wat het scherm wil weten: stroom, licht, bereik en wat er te halen is. */
export function recountReplica(dt: number): void {
  clocks.caches -= dt;
  if (clocks.caches <= 0) {
    clocks.caches = 0.5;
    recount();
  }
  clocks.avail -= dt;
  if (clocks.avail <= 0) {
    clocks.avail = 2;
    computeAvail();
  }
  clocks.history -= dt * G.speed;
  if (clocks.history <= 0) {
    clocks.history = 10;
    G.hist.push(RKEYS.map(k => Math.round(G.res[k])));
    if (G.hist.length > 60) G.hist.shift();
  }
}
/** Of een fabriek pauzeert, weet de server: dat laten we staan zoals hij het stuurde. */
function recount(): void {
  const plenty = G.bs.map(b => b.plenty);
  computeCaches();
  G.bs.forEach((b, k) => (b.plenty = plenty[k]));
}
