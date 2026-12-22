// Het brein van de dorpelingen: wat ze nu doen, en wat daarna komt.
//
// Eerst doet iemand wat jij hem opdroeg (game/errands.ts), dan wat er te bouwen of te repareren is, en anders haalt hij
// wat het hardst nodig is (game/work.ts). Bij gevaar en in het donker gaat hij naar binnen (game/shelter.ts).
import type { Building, Errand, VTarget, Villager } from '../types';
import { B } from '../data/buildings';
import { NI } from '../data/nodes';
import { HARD, RES } from '../data/resources';
import { LOADED_SPEED, WALK_SPEED, ownPace } from '../data/work';
import { wonderBuildRate } from '../data/wonders';
import { clamp, dist } from '../util/math';
import { follow, mayFindPath } from '../world/pathfinding';
import { amt, node } from '../world/world';
import { mul } from './bonus';
import { claimNode, farmCnt, litAt, siteCnt, wr } from './caches';
import { farmBoostFor } from './charm';
import { freePlaces } from './crew';
import { completeBuilding } from './entities';
import { nextErrand, stopNow } from './errands';
import { walkTo } from './footpath';
import { chips, floater } from './fx';
import { isDamaged, repairBit } from './repair';
import { endTheDay, rest, takeABreak } from './rest';
import { roadRate } from './roads';
import { flee, flightFrom, goInto, hide, rememberWork, restIndoors } from './shelter';
import { out, sfxAt } from './signals';
import { nearestStorage } from './sources';
import { G } from './state';
import { isNight, season } from './time';
import { bMaxHp, carryMax } from './upgrades';
import {
  areaAround,
  buildingOf,
  canSeeWork,
  findWork,
  pickBroken,
  pickSite,
  pickWork,
  type Work,
} from './work';
import { nextFurrow, placeAtBuilding, placeAtSource, placeOnFarm } from './workplace';

/* ---------- Eén speltik ---------- */

/** Zo vaak (seconden) kijkt iemand om zich heen: is er gevaar, of is er iets te bouwen? */
const LOOK_EVERY = 0.4;

export function vUpdate(v: Villager, dt: number): void {
  v.anim += dt;
  if (v.flash) v.flash -= dt; // de treffer-flits loopt af, anders zie je alleen de eerste treffer
  if (v.hidden) return restIndoors(v, dt);
  v.threat -= dt;
  if (v.threat <= 0) {
    v.threat = LOOK_EVERY;
    if (lookAround(v)) return;
  }
  switch (v.state) {
    case 'idle':
      if (v.wait > 0) v.wait -= dt;
      // (is er deze tik al veel gezocht, dan kiest hij de volgende tik: zie world/pathfinding.ts)
      else if (mayFindPath()) decide(v);
      break;
    case 'walk':
      if (follow(v, dt, walkSpeed(v))) arrive(v);
      break;
    case 'gather':
      doGather(v, dt);
      break;
    case 'build':
      doBuild(v, dt);
      break;
    case 'hold':
      v.wait -= dt;
      if (v.wait <= 0) v.state = 'idle';
      break;
  }
}
/** Kijk om je heen. Geeft true als hij daardoor iets anders gaat doen. */
function lookAround(v: Villager): boolean {
  if (v.on !== 'shelter') {
    const danger = flightFrom(v);
    if (danger) {
      if (mayFindPath()) flee(v, danger);
      else v.threat = 0; // meteen de volgende tik
      return true;
    }
  }
  // Onderweg naar werk dat er niet meer is? Dan loopt hij niet voor niets door
  if (v.state === 'walk' && v.tgt && isGone(v.tgt)) {
    stopNow(v);
    return true;
  }
  // Een bouwer die zolang iets anders deed, gaat weer bouwen zodra dat kan
  const waiting = v.state === 'gather' && v.job === 'build' && !v.errand;
  if (!waiting || !(pickBroken(v, isNight()) || pickSite(v, isNight()))) return false;
  stopNow(v);
  return true;
}
/** Is dit werk er niet meer? De boom is op, de bouwplaats is af, of het gebouw is weer heel. */
function isGone(t: VTarget): boolean {
  if (t.k === 'node') return !node[t.i] || !amt[t.i];
  if (t.k === 'site') return t.b.dead || t.b.done;
  return t.b.dead || (t.k === 'fix' && !isDamaged(t.b));
}
/** Sjouwen gaat trager, vluchten sneller, en elk tijdperk loopt iedereen iets sneller. */
const IN_PANIC = 1.2;
function walkSpeed(v: Villager): number {
  const base = v.carry.amt ? LOADED_SPEED : WALK_SPEED,
    panic = v.on === 'shelter' ? IN_PANIC : 1;
  return base * panic * ownPace(v.id) * (1 + G.age * 0.04) * mul('vill.speed') * mul('move.all');
}

/* ---------- Kiezen wat hij gaat doen ---------- */

function decide(v: Villager): void {
  const night = isNight();
  if (followErrand(v, night)) return;
  const damaged = pickBroken(v, night);
  if (damaged) return helpAt(v, damaged, 'fix');
  if (v.job === 'auto' || v.job === 'build') {
    const site = pickSite(v, night);
    if (site) return helpAt(v, site, 'site');
  }
  if (night && !v.carry.amt && takeABreak(v)) return;
  const work = pickWork(v, night);
  if (work) return goGather(v, work);
  if (v.carry.amt) return deliver(v);
  if (night) endTheDay(v);
  else rest(v);
}

/** Doe verder met wat jij hem opdroeg. Geeft false als er geen klus (meer) is. */
function followErrand(v: Villager, night: boolean): boolean {
  while (v.errand) {
    if (workOn(v, v.errand, night)) return true;
    nextErrand(v);
  }
  return false;
}
/** Ga naar deze klus toe. Geeft false als die klaar is, of niet meer kan. */
function workOn(v: Villager, errand: Errand, night: boolean): boolean {
  const b = buildingOf(errand.id);
  switch (errand.do) {
    case 'build':
      return !!b && !b.done && !b.dead && workAt(v, b, 'site', night);
    case 'fix':
      return !!b && isDamaged(b) && workAt(v, b, 'fix', night);
    case 'gather':
    case 'farm': {
      // Komt er nog iets achteraan, dan haalt hij één vracht en gaat hij door
      if (errand.begun && v.todo && !v.carry.amt) return false;
      const work = findWork(v, errand.res ?? 'food', night, areaAround(errand.x, errand.y));
      if (work) goGather(v, work);
      else if (night) endTheDay(v); // morgen verder
      return !!work || night;
    }
    case 'walk':
      return !errand.begun && walkTo(v, errand.x, errand.y, 'hold');
    case 'drop':
      if (v.carry.amt) deliver(v, b);
      return v.state === 'walk';
    case 'enter':
      if (!b || freePlaces(b) <= 0) return false;
      goInto(v, b);
      v.post = true;
      return true;
  }
}
/** Bouwen of repareren op een plek die jij aanwees. In het donker, zonder licht, begint hij pas 's ochtends. */
function workAt(v: Villager, b: Building, what: 'site' | 'fix', night: boolean): boolean {
  if (!night || litAt(b.x + 0.5, b.y + 0.5)) return goBuild(v, b, what);
  endTheDay(v);
  return true;
}
/** Uit zichzelf helpen bouwen of repareren: eerst brengt hij weg wat hij draagt. */
function helpAt(v: Villager, b: Building, what: 'site' | 'fix'): void {
  if (v.carry.amt) deliver(v);
  else goBuild(v, b, what);
}
function goBuild(v: Villager, b: Building, what: 'site' | 'fix'): boolean {
  rememberWork(v);
  const place = placeAtBuilding(v, b),
    size = B[b.type].size;
  v.tgt = { k: what, b };
  siteCnt.set(b.id, (siteCnt.get(b.id) || 0) + 1);
  if (!place) return walkTo(v, b.x + (v.id % size) + 0.5, b.y + size - 0.5, 'build');
  v.spot = place;
  return walkTo(v, place.x, place.y, 'build', place.face);
}
function goGather(v: Villager, { res, tgt }: Work): void {
  // Draagt hij nog iets anders? Dat brengt hij eerst weg
  if (v.carry.amt && v.carry.res !== res) return deliver(v);
  if (v.res !== res) {
    if (v.res && wr[v.res]) wr[v.res]--;
    wr[res] = (wr[res] || 0) + 1;
  }
  v.res = res;
  v.tgt = v.keep = tgt;
  v.spot = null;
  const place = placeToGather(v, tgt);
  v.spot = place;
  walkTo(v, place.x, place.y, 'gather', place.face);
}
function placeToGather(v: Villager, tgt: VTarget) {
  if (tgt.k === 'node') {
    claimNode(tgt.i);
    return placeAtSource(v, tgt.i);
  }
  farmCnt.set(tgt.b.id, (farmCnt.get(tgt.b.id) || 0) + 1);
  return placeOnFarm(v, tgt.b);
}
/** Breng wat hij draagt naar de dichtstbijzijnde opslag, of naar `storage` als jij die aanwees. */
function deliver(v: Villager, storage?: Building): void {
  const chosen = storage?.done && B[storage.type].drop ? storage : nearestStorage(v.x, v.y);
  rememberWork(v);
  if (!chosen) {
    v.state = 'idle';
    v.wait = 2;
    return;
  }
  // Tot vlak bij de muur, aan de kant waar hij vandaan komt
  const { size } = B[chosen.type];
  walkTo(
    v,
    clamp(v.x, chosen.x + 0.25, chosen.x + size - 0.25),
    clamp(v.y, chosen.y + 0.25, chosen.y + size - 0.25),
    'drop',
  );
}

/* ---------- Aankomen ---------- */

/** Zo lang (seconden) blijft iemand staan waar jij hem neerzette. */
const STAYS_FOR = 8;

function arrive(v: Villager): void {
  switch (v.on) {
    case 'gather':
      v.state = 'gather';
      v.timer = 0;
      if (v.errand) v.errand.begun = true;
      break;
    case 'build':
      v.state = 'build';
      break;
    case 'drop':
      putDown(v);
      v.state = 'idle';
      v.wait = 0;
      break;
    case 'sleep':
      hide(v, 'sleep');
      break;
    case 'shelter':
      hide(v, 'shelter');
      break;
    case 'hold':
      v.state = 'hold';
      v.wait = v.todo ? 0.2 : STAYS_FOR;
      if (v.errand) v.errand.begun = true;
      break;
    case 'evening':
    case 'rest':
      v.state = 'idle';
      v.wait = 1.5;
      return; // (`on` blijft staan: zo weet hij dat hij er al is)
    default:
      v.state = 'idle';
  }
  v.on = null;
}
/** Leg neer wat hij droeg: het gaat bij je voorraad. */
function putDown(v: Villager): void {
  const { res, amt: amount } = v.carry;
  if (res && amount) {
    G.res[res] += amount;
    G.stats.gathered += amount;
    floater(v.x, v.y, '+' + amount, RES[res].c);
    out.flyToBar(v.x, v.y, res); // een icoontje vliegt naar de teller bovenin (zie ui/flyres.ts)
    sfxAt('drop', v.x, v.y, 0.25);
  }
  v.carry = { res: null, amt: 0 };
}

/* ---------- Verzamelen ---------- */

/** Na zoveel keer oogsten loopt een boer door naar een andere plek op zijn akker. */
const NEXT_FURROW = 4;
const FURROW_SPEED = 0.4;

function doGather(v: Villager, dt: number): void {
  const t = v.tgt;
  if (!t || t.k === 'site' || t.k === 'fix') {
    v.state = 'idle';
    return;
  }
  if (isGone(t)) {
    v.tgt = v.keep = null;
    if (v.carry.amt >= carryMax() * 0.5) deliver(v);
    else v.state = 'idle';
    return;
  }
  const night = isNight();
  if (!canSeeWork(night, t)) {
    if (v.carry.amt) deliver(v);
    else endTheDay(v);
    return;
  }
  if (t.k === 'farm') walkFurrow(v, t.b, dt);
  v.tempo = gatherSpeed(v, t, night);
  v.timer += dt * v.tempo;
  while (v.timer >= 1) {
    v.timer -= 1;
    chips(v.x + v.dir * 0.3, v.y, RES[v.res!].c);
    if (t.k === 'node') {
      sfxAt('chop', v.x, v.y, 0.4);
      amt[t.i]--;
      if (amt[t.i] === 0) deplete(t.i);
    }
    v.carry.res = v.res;
    v.carry.amt++;
    if (v.carry.amt >= carryMax() || (t.k === 'node' && amt[t.i] === 0)) return deliver(v);
  }
}
/** Hoeveel hij per seconde verzamelt. */
function gatherSpeed(v: Villager, t: VTarget, night: boolean): number {
  const farm = t.k === 'farm' ? t.b : null;
  return (
    0.95 *
    G.tools *
    (1 + G.age * 0.05) *
    (1 + G.toolLvl * 0.15) *
    HARD[v.res!] *
    (night ? 0.75 : 1) *
    (G.hungry ? 0.5 : 1) *
    resourceBonus(v.res!) *
    (G.rain && !farm ? 0.9 : 1) *
    (farm ? mul('farm') : 1) *
    (farm ? mul('farm.plow') * farmBoostFor(farm) * roadRate(farm) : 1) * // waterput, molen en weg helpen
    mul('gather.all') // ook tijdelijke bonussen uit gebeurtenissen, zoals een oogstfeest
  );
}
/** Een boer werkt een stukje, en schuift dan op naar de volgende voor op zijn akker. */
function walkFurrow(v: Villager, farm: Building, dt: number): void {
  const done = v.carry.amt % NEXT_FURROW === NEXT_FURROW - 1 && v.timer + dt * (v.tempo ?? 1) >= 1;
  if (!v.spot || done) v.spot = nextFurrow(v, farm);
  const d = dist(v.x, v.y, v.spot.x, v.spot.y),
    step = Math.min(d, FURROW_SPEED * dt);
  if (d < 0.02) return;
  v.x += ((v.spot.x - v.x) / d) * step;
  v.y += ((v.spot.y - v.y) / d) * step;
}
/** Bonussen voor één soort grondstof: voedsel (ook het seizoen telt mee), hout, of steen en erts. */
function resourceBonus(res: string): number {
  if (res === 'food') return seasonFood() * mul('gather.food');
  if (res === 'wood') return mul('gather.wood');
  const rock = res === 'stone' || res === 'iron' || res === 'coal' ? mul('gather.rock') : 1;
  return mul('gather.mine') * rock;
}
// Hoeveel voedsel het seizoen geeft. In de winter kan een bonus (zoals bij de Friezen) helpen,
// maar nooit meer dan in een gewoon seizoen.
function seasonFood(): number {
  const sn = season();
  if (sn.n !== 'Winter') return sn.food;
  return Math.min(1, sn.food * mul('winter.food'));
}
/** Deze bron is op. Bomen en struiken groeien later weer aan. */
function deplete(i: number): void {
  const t = node[i],
    slower = season().n === 'Winter' ? 1.8 : 1;
  node[i] = 0;
  if (t === NI.tree) G.regrow.push({ i, t, at: G.t + 240 * slower });
  else if (t === NI.bush) G.regrow.push({ i, t, at: G.t + 150 * slower });
}

/* ---------- Bouwen en repareren ---------- */

function doBuild(v: Villager, dt: number): void {
  const t = v.tgt;
  if (!t || (t.k !== 'site' && t.k !== 'fix') || isGone(t)) return buildingDone(v);
  const { b } = t;
  // (repareren gaat ook in het donker door: dan is er een aanval)
  if (t.k === 'site' && isNight() && !litAt(b.x + 0.5, b.y + 0.5)) return endTheDay(v);
  const repairSpeed = (1 + G.age * 0.1) * mul('build.speed'),
    finished = t.k === 'site' ? buildBit(b, dt) : repairBit(b, dt, repairSpeed);
  if (finished) buildingDone(v);
}
function buildingDone(v: Villager): void {
  v.tgt = null;
  v.spot = null;
  v.state = 'idle';
}
/** Een dorpeling timmert `dt` seconden aan bouwplaats b. Geeft true als het gebouw af is. */
function buildBit(b: Building, dt: number): boolean {
  // Aan een wereldwonder werken bouwers samen: meer bouwers helpen, maar steeds minder (zie data/wonders.ts)
  const rate = B[b.type].wonder ? wonderBuildRate(siteCnt.get(b.id) || 1) : 1 + G.age * 0.1,
    full = bMaxHp(b);
  b.prog += dt * rate * mul('build.speed');
  b.hp = Math.min(full, b.hp + (full * 0.85 * dt) / b.bt);
  if (b.prog < b.bt) return false;
  completeBuilding(b);
  return true;
}

/** Heeft deze dorpeling niets te doen? Dan kun je hem met I kiezen. */
export const hasNoWork = (v: Villager): boolean =>
  !v.hidden && v.on !== 'evening' && (v.state === 'idle' || v.on === 'rest');
