// Selecteren en opdrachten geven (lopen, aanvallen, verzamelen).
import type { Building, Camp, Foe, Mobile, RivalBuilding, TargetKind, Tile, Unit, Villager } from '../types';
import { store } from '../core/store';
import { sfx } from '../audio/sound';
import { CN, W } from '../config';
import { B } from '../data/buildings';
import { NODES } from '../data/nodes';
import { RES } from '../data/resources';
import { UNITS, onFoot } from '../data/units';
import { fxRing } from '../game/fx';
import { crewRoom } from '../game/crew';
import { canBuyChunk } from '../game/placement';
import { isOpponent, manyPlayers } from '../game/players';
import { isDamaged } from '../game/repair';
import { G, bById } from '../game/state';
import { middle } from '../game/walking';
import { sel } from '../core/sel';
import { mouse } from './input';
import { placeHere } from './placing';
import { proj, s2iso, s2t } from '../render/camera';
import { nearScreen, pickGroup } from '../render/picking';
import { BG3, CG3 } from '../render/sync';
import { RG3 } from '../render/rivals3d';
import { landOwner, rbById, rivalById } from '../game/rivals';
import { surpriseTarget } from '../game/diplomacy';
import { RIVAL } from '../data/rivals';
import { setExpand, toast } from '../ui/hud';
import { give } from '../ui/send';
import { confirmSurprise } from '../ui/surprise';
import { canDemolish, noDemolishText } from '../game/wonders';
import { bmap, inb, isUnl, node, nodeVis, road, walkable } from '../world/world';
import { VH, VW } from '../render/scene';

/** Alle soldaten die je kunt zien (wie in een toren zit, kun je niet aanwijzen). */
const armyInSight = () => G.us.filter(u => !u.hidden);
export const selVills = () => G.vs.filter(v => sel.vs.has(v.id));
export const selUnits = () => G.us.filter(u => sel.us.has(u.id));
const LIFT = (e: Mobile): number =>
  e.kind === 'u' ? (UNITS[e.k].fly ? 1 : 0.35) : e.kind === 'f' ? (e.air ? 1 : 0.35) : 0.35;
export const villAt = (X: number, Y: number) => nearScreen(G.vs, X, Y, 16, LIFT);
export const unitAt = (X: number, Y: number) => nearScreen(armyInSight(), X, Y, 16, LIFT);
export const foeAt = (X: number, Y: number) => nearScreen(G.foes, X, Y, 18, LIFT);
export function campAt(X: number, Y: number): Camp | undefined {
  const id = pickGroup(X, Y, CG3, 'camp');
  if (id != null) return G.camps.find(c => c.id === id && c.alive);
  const [tx, ty] = s2t(X, Y);
  return G.camps.find(
    c => c.alive && tx >= c.x - 0.6 && tx <= c.x + 2.6 && ty >= c.y - 0.6 && ty <= c.y + 2.6,
  );
}
/** Het gebouw op deze plek van het scherm, van welke speler ook, of null. */
function buildingAt(X: number, Y: number): Building | null {
  const id = pickGroup(X, Y, BG3, 'bid');
  if (id != null) {
    const b = bById.get(id);
    if (b) return b;
  }
  const [tx, ty] = s2t(X, Y),
    ix = Math.floor(tx),
    iy = Math.floor(ty);
  if (!inb(ix, iy)) return null;
  return bById.get(bmap[iy * W + ix]) || null;
}
/** Jouw gebouw op deze plek van het scherm, of null. */
export function bAtScreen(X: number, Y: number): Building | null {
  const b = buildingAt(X, Y);
  return b && b.owner === G.nr ? b : null;
}
/** Iets van een andere speler op deze plek van het scherm (alleen als je samen speelt), of null. */
export function otherAt(
  X: number,
  Y: number,
): { kind: 'unit' | 'villager' | 'building'; t: Unit | Villager | Building } | null {
  if (!manyPlayers()) return null;
  const others = G.players.filter(p => p.nr !== G.nr && !p.over),
    u = nearScreen(
      others.flatMap(p => p.us),
      X,
      Y,
      16,
      LIFT,
    );
  if (u) return { kind: 'unit', t: u };
  const v = nearScreen(
    others.flatMap(p => p.vs),
    X,
    Y,
    16,
    LIFT,
  );
  if (v) return { kind: 'villager', t: v };
  const b = buildingAt(X, Y);
  return b && b.owner !== G.nr ? { kind: 'building', t: b } : null;
}
/** Iets wat je soldaten kunnen aanvallen, met de naam die in het bevel hoort. */
interface Enemy {
  kind: TargetKind;
  t: Foe | Camp | RivalBuilding | Unit | Villager | Building;
}
/** Wat je op deze plek van het scherm kunt aanvallen: een vijand, een kamp, een rivaal of een tegenspeler. */
export function enemyAt(X: number, Y: number): Enemy | null {
  const f = foeAt(X, Y);
  if (f) return { kind: 'foe', t: f };
  const c = campAt(X, Y);
  if (c) return { kind: 'camp', t: c };
  const rb = rbAt(X, Y);
  if (rb) return { kind: 'rival', t: rb };
  const other = otherAt(X, Y);
  return other && isOpponent(other.t.owner) ? other : null;
}
/** Het gebouw van een rivaal op deze plek van het scherm, of null. */
export function rbAt(X: number, Y: number) {
  const id = pickGroup(X, Y, RG3, 'rbid');
  if (id != null && rbById.get(id)) return rbById.get(id);
  const [tx, ty] = s2t(X, Y),
    ix = Math.floor(tx),
    iy = Math.floor(ty);
  if (!inb(ix, iy)) return null;
  return rbById.get(bmap[iy * W + ix]) || null;
}
export function clearSel() {
  sel.vs.clear();
  sel.us.clear();
  sel.b = null;
  sel.camp = null;
  sel.node = -1;
  sel.road = -1;
  sel.rb = null;
  sel.rival = null;
  sel.rivalUnit = null;
  sel.other = null;
  store.demolishArm = 0;
}
/** Wie of wat er niet meer is (gesneuveld, afgebroken, veroverd), gaat ook uit de selectie. */
export function pruneSelection(): void {
  if (sel.vs.size) keepLiving(sel.vs, G.vs);
  if (sel.us.size) keepLiving(sel.us, armyInSight());
  if (sel.b !== null && !bById.has(sel.b)) sel.b = null;
  if (sel.other && !otherSelected()) sel.other = null;
  if (sel.camp !== null && !G.camps.some(c => c.id === sel.camp && c.alive)) sel.camp = null;
  if (sel.rb !== null && !rbById.has(sel.rb)) sel.rb = null;
  if (sel.rival !== null && !G.rivals.some(r => r.id === sel.rival && !r.dead)) {
    sel.rival = null;
    sel.rivalUnit = null;
  }
}
/** Wat je van een andere speler hebt aangeklikt, als het er nog is. */
export function otherSelected(): Unit | Villager | Building | undefined {
  if (!sel.other) return undefined;
  const { kind, id } = sel.other;
  if (kind === 'building') return bById.get(id);
  for (const p of G.players) {
    const found = kind === 'unit' ? p.us.find(u => u.id === id) : p.vs.find(v => v.id === id);
    if (found) return found;
  }
  return undefined;
}
function keepLiving(ids: Set<number>, living: { id: number }[]): void {
  const alive = new Set(living.map(e => e.id));
  for (const id of ids) if (!alive.has(id)) ids.delete(id);
}
/**
 * Rechtsklik (of tik) met een selectie: soldaten en dorpelingen doen wat bij die plek past. Met `later` (Shift) pas
 * na wat ze al moeten doen.
 */
function command(X: number, Y: number, tx: number, ty: number, later: boolean) {
  const us = [...sel.us],
    vs = [...sel.vs];
  let did = false;
  if (us.length) {
    const answer = commandSoldiers(us, X, Y, tx, ty, later);
    if (answer === 'wait') return true; // eerst een waarschuwing: nog niets doen
    did = true;
  }
  if (vs.length && commandWorkers(vs, X, Y, tx, ty)) {
    did = true;
    fxRing(Math.floor(tx) + 0.5, Math.floor(ty) + 0.5, '#ffffff');
  }
  if (did) sfx('tick');
  store.uiDirty = true;
  return did;
}
/** Soldaten: aanvallen wat er staat, of anders erheen lopen. 'wait' als er eerst een tweede klik nodig is. */
function commandSoldiers(
  us: number[],
  X: number,
  Y: number,
  tx: number,
  ty: number,
  later: boolean,
): 'done' | 'wait' {
  const enemy = enemyAt(X, Y);
  if (!enemy) {
    const tower = bAtScreen(X, Y),
      walkers = tower && crewRoom(tower) ? selUnits().filter(u => onFoot(UNITS[u.k])) : [];
    if (tower && walkers.length) {
      give({ c: 'enter', b: tower.id, us: walkers.map(u => u.id), vs: [], later });
      return 'done';
    }
    // Lopen; met meer soldaten in formatie (zie game/formation.ts)
    give({ c: 'move', us, x: tx, y: ty, mode: 'move', later });
    fxRing(tx, ty, '#ffffff');
    return 'done';
  }
  const { kind, t } = enemy;
  // Soldaten van een bondgenoot die jou helpen, val je niet aan
  if (t.kind === 'f' && t.helper) {
    toast(`Deze soldaten van ${RIVAL[rivalById(t.rival)?.k as string]?.n || 'je bondgenoot'} helpen jou.`);
    return 'wait';
  }
  // Zonder oorlog is dit een verrassingsaanval: eerst een waarschuwing, pas de tweede klik valt aan
  const rival = t.kind === 'f' || t.kind === 'c' || t.kind === 'rb' ? surpriseTarget(t) : null;
  if (rival && !confirmSurprise(rival)) return 'wait';
  give({ c: 'attack', us, kind, id: t.id, later });
  const at = middle(t);
  fxRing(at.x, at.y, '#c0473b');
  toast(`${us.length} ${us.length === 1 ? 'eenheid valt' : 'eenheden vallen'} aan.`);
  return 'done';
}
/** Je trok een rij met de rechtermuisknop: je soldaten gaan precies op die lijn staan. */
export function rowOrder(from: Tile, to: Tile, later: boolean): void {
  const mode = store.cmdMode ?? 'move';
  give({ c: 'row', us: [...sel.us], x: from[0], y: from[1], x2: to[0], y2: to[1], mode, later });
  if (!later) store.cmdMode = null;
  sfx('tick');
  store.uiDirty = true;
}
/** Dorpelingen: bouwen, op de akker werken, verzamelen of erheen lopen. Geeft false als er niets te doen valt. */
function commandWorkers(vs: number[], X: number, Y: number, tx: number, ty: number): boolean {
  const ix = Math.floor(tx),
    iy = Math.floor(ty),
    i = iy * W + ix,
    b = bAtScreen(X, Y);
  if (b && !b.done) {
    give({ c: 'buildAt', vs, b: b.id });
    toast(`${vs.length} × naar de bouwplaats.`);
  } else if (b && isDamaged(b)) {
    give({ c: 'fixAt', vs, b: b.id });
    toast(`${vs.length} × aan het repareren.`);
  } else if (b && crewRoom(b)) {
    give({ c: 'enter', b: b.id, us: [], vs });
  } else if (b && b.type === 'farm') {
    give({ c: 'farmAt', vs, b: b.id });
    toast(`${vs.length} × naar de akker.`);
  } else if (inb(ix, iy) && nodeVis(i) && !NODES[node[i]].pump && isUnl(ix, iy)) {
    give({ c: 'gatherAt', vs, i });
    toast(`${vs.length} × naar ${RES[NODES[node[i]].res].n.toLowerCase()}.`);
  } else if (walkable(ix, iy)) {
    give({ c: 'walkTo', vs, x: ix, y: iy });
  } else return false;
  return true;
}
export function leftClick(sx: number, sy: number, shift: boolean, ctrl?: boolean) {
  const [X, Y] = s2iso(sx, sy),
    [tx, ty] = s2t(sx, sy),
    ix = Math.floor(tx),
    iy = Math.floor(ty);
  if (store.expandMode) {
    const cx = ix >> 4,
      cy = iy >> 4;
    const rival = inb(ix, iy) && landOwner(cy * CN + cx);
    if (inb(ix, iy) && canBuyChunk(cx, cy)) give({ c: 'buyLand', cx, cy });
    else if (rival) toast(`Dit land is van ${RIVAL[rival.k].n}. Verwoest hun stamhuis om het te veroveren.`);
    else toast('Kies een gemarkeerd gebied dat aan je land grenst.');
    return;
  }
  if (store.placing) {
    placeHere(shift);
    return;
  }
  if (store.demoMode) {
    const b = bAtScreen(X, Y);
    // Het stamhuis, een af wereldwonder en een sterrenpoort die oplaadt breek je niet af (zie canDemolish)
    if (b && canDemolish(b)) give({ c: 'demolish', b: b.id });
    else if (inb(ix, iy) && road[iy * W + ix]) give({ c: 'roadRemove', i: iy * W + ix });
    else if (b) toast(noDemolishText(b), 'bad');
    return;
  }
  if (store.cmdMode && sel.us.size) {
    issueOrder(store.cmdMode, tx, ty, shift);
    return;
  }
  const u = unitAt(X, Y);
  if (u && ctrl) return selectSameType(u);
  if (u) {
    sfx('select');
    if (!shift) clearSel();
    sel.vs.clear();
    sel.b = null;
    if (sel.us.has(u.id) && shift) sel.us.delete(u.id);
    else sel.us.add(u.id);
    store.uiDirty = true;
    return;
  }
  const v = villAt(X, Y);
  if (v && ctrl) return selectSameType(v);
  if (v) {
    sfx('select');
    if (!shift) clearSel();
    sel.us.clear();
    sel.b = null;
    if (sel.vs.has(v.id) && shift) sel.vs.delete(v.id);
    else sel.vs.add(v.id);
    store.uiDirty = true;
    return;
  }
  if (sel.us.size && enemyAt(X, Y)) {
    command(X, Y, tx, ty, shift);
    return;
  }
  if (sel.vs.size && inb(ix, iy)) {
    const b = bAtScreen(X, Y),
      i = iy * W + ix;
    if ((b && (!b.done || b.type === 'farm')) || (nodeVis(i) && !NODES[node[i]].pump && isUnl(ix, iy))) {
      command(X, Y, tx, ty, shift);
      return;
    }
  }
  const b = bAtScreen(X, Y);
  if (b) {
    sfx('select');
    clearSel();
    sel.b = b.id;
    store.uiDirty = true;
    return;
  }
  const c = campAt(X, Y);
  if (c) {
    clearSel();
    sel.camp = c.id;
    store.uiDirty = true;
    return;
  }
  // Iets van een andere speler: bekijken
  const other = otherAt(X, Y);
  if (other) {
    sfx('select');
    clearSel();
    sel.other = { kind: other.kind, id: other.t.id };
    store.uiDirty = true;
    return;
  }
  // Iets van een rivaal: een gebouw selecteren, of bij een soldaat de rivaal zelf bekijken
  const rb = rbAt(X, Y);
  if (rb) {
    sfx('select');
    clearSel();
    sel.rb = rb.id;
    store.uiDirty = true;
    return;
  }
  const rf = foeAt(X, Y);
  if (rf && rf.rival) {
    sfx('select');
    clearSel();
    sel.rival = rf.rival;
    sel.rivalUnit = rf.id; // zo kan de kaart ook "Val deze soldaat aan" tonen
    store.uiDirty = true;
    return;
  }
  if (mouse.touch && (sel.us.size || sel.vs.size) && inb(ix, iy) && !nodeVis(iy * W + ix)) {
    command(X, Y, tx, ty, shift);
    return;
  }
  if (inb(ix, iy) && nodeVis(iy * W + ix)) {
    clearSel();
    sel.node = iy * W + ix;
    store.uiDirty = true;
    return;
  }
  // Een weg is een eigen stuk van je dorp: aanklikken toont het stuk net (gebouwen en eenheden gaan voor)
  if (inb(ix, iy) && road[iy * W + ix]) {
    sfx('select');
    clearSel();
    sel.road = iy * W + ix;
    store.uiDirty = true;
    return;
  }
  if (!shift) clearSel();
  store.uiDirty = true;
}
export function rightClick(sx: number, sy: number, shift: boolean) {
  const [X, Y] = s2iso(sx, sy),
    [tx, ty] = s2t(sx, sy);
  if (store.cmdMode) {
    store.cmdMode = null;
    store.uiDirty = true;
    return;
  }
  if (store.demoMode) {
    store.demoMode = false;
    store.uiDirty = true;
    return;
  }
  if (store.placing) {
    store.placing = null;
    store.uiDirty = true;
    return;
  }
  if (store.expandMode) {
    setExpand(false);
    return;
  }
  if (sel.vs.size || sel.us.size) {
    command(X, Y, tx, ty, shift);
    return;
  }
  const b = sel.b && bById.get(sel.b);
  if (b && B[b.type].train) {
    give({ c: 'rally', b: b.id, x: tx, y: ty });
    fxRing(tx, ty, '#ffffff');
    toast('Verzamelpunt gezet.');
    return;
  }
  clearSel();
  store.uiDirty = true;
}
function issueOrder(mode: 'amove' | 'patrol', tx: number, ty: number, later: boolean) {
  const us = [...sel.us],
    n = us.length;
  give({ c: 'move', us, x: tx, y: ty, mode, later });
  fxRing(tx, ty, mode === 'amove' ? '#e3584a' : '#e2b92c');
  toast(
    mode === 'amove'
      ? `Aanvalsmars: ${n} ${n === 1 ? 'eenheid' : 'eenheden'} vechten onderweg.`
      : `Patrouille: ${n} ${n === 1 ? 'eenheid loopt' : 'eenheden lopen'} heen en weer.`,
  );
  sfx('tick');
  // Houd je Shift vast, dan klik je zo nog een punt aan
  if (!later) store.cmdMode = null;
  store.uiDirty = true;
}
/** Eenheden en dorpelingen binnen een kader op het scherm (soldaten gaan voor als die erin staan). */
export function entitiesInBox(x0: number, y0: number, x1: number, y1: number) {
  const a = Math.min(x0, x1),
    b = Math.min(y0, y1),
    c = Math.max(x0, x1),
    d = Math.max(y0, y1);
  const inBox = (e: Unit | Villager) => {
    const [sx, sy] = proj(e.rx ?? e.x, 0.3, e.ry ?? e.y);
    return sx >= a && sx <= c && sy >= b && sy <= d;
  };
  const us = G.us.filter(u => !u.hidden && inBox(u));
  return { us, vs: us.length ? [] : G.vs.filter(v => !v.hidden && inBox(v)) };
}

/** Kader-selectie. Met add (Shift) komt het erbij in plaats van de oude selectie te vervangen. */
export function boxSelect(x0: number, y0: number, x1: number, y1: number, add?: boolean) {
  const { us, vs } = entitiesInBox(x0, y0, x1, y1);
  if (!add) clearSel();
  if (us.length) sel.vs.clear();
  us.forEach(u => sel.us.add(u.id));
  if (!us.length && !sel.us.size) vs.forEach(v => sel.vs.add(v.id));
  if (us.length || vs.length) sfx('select');
  store.uiDirty = true;
}

/** Selecteer alles van hetzelfde soort dat nu in beeld is (dubbelklik of Ctrl-klik). */
export function selectSameType(e: Unit | Villager) {
  const onScreen = (o: Unit | Villager) => {
    const [sx, sy, sz] = proj(o.rx ?? o.x, 0.3, o.ry ?? o.y);
    return sz < 1 && sx >= 0 && sy >= 0 && sx <= VW && sy <= VH;
  };
  clearSel();
  if (e.kind === 'u')
    G.us.filter(o => !o.hidden && o.k === e.k && onScreen(o)).forEach(o => sel.us.add(o.id));
  else G.vs.filter(o => !o.hidden && o.job === e.job && onScreen(o)).forEach(o => sel.vs.add(o.id));
  sfx('select');
  store.uiDirty = true;
}

/** De selectie van vóór Tab, en welke soort je daar nu van hebt gekozen. */
let tabbed: { all: number[]; kind: string } | null = null;
/** Tab: kies van je selectie één soort soldaat, bij elke druk de volgende, en daarna weer iedereen. */
export function selectNextKind(): void {
  const now = selUnits();
  const same = (kind: string) => G.us.filter(u => tabbed!.all.includes(u.id) && u.k === kind).map(u => u.id);
  // Koos je intussen zelf iets anders? Dan beginnen we opnieuw
  if (tabbed && same(tabbed.kind).join() !== now.map(u => u.id).join()) tabbed = null;
  tabbed ??= { all: now.map(u => u.id), kind: '' };
  const all = G.us.filter(u => tabbed!.all.includes(u.id)),
    kinds = Object.keys(UNITS).filter(k => all.some(u => u.k === k)),
    next = kinds[kinds.indexOf(tabbed.kind) + 1];
  sel.us.clear();
  for (const u of all) if (!next || u.k === next) sel.us.add(u.id);
  if (next) tabbed.kind = next;
  else tabbed = null;
  sfx('select');
  store.uiDirty = true;
}
