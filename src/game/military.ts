// Gevechten: schade, schoten, en wie er in de buurt is.
import type {
  Building,
  Camp,
  Foe,
  GameState,
  Mobile,
  Projectile,
  RivalBuilding,
  Target,
  Unit,
  Villager,
} from '../types';
import { store } from '../core/store';
import { CN, W } from '../config';
import { B } from '../data/buildings';
import { RES } from '../data/resources';
import { UNITS, bonusMul, foodUpkeep } from '../data/units';
import { computeAvail } from './caches';
import { gain } from './economy';
import { beam, boom, burst, floater } from './fx';
import { G, bById } from './state';
import { dist } from '../util/math';
import { landOwner, rivalBuildingDestroyed, rivalHurt, startReturn, rbById } from './rivals';
import { bmap, isUnl, setBlk } from '../world/world';
import { wonderDestroyed } from './wonders';
import { bossDefeated } from './bosses';
import { gateDestroyed, gateHurt } from './finale';
import { atWarWith, commonEnemyBeaten, fairTarget } from './diplomacy';
import { creditKill } from './army';
import { campLoot } from './camps';
import { everyoneOut } from './crew';
import { lootBack } from './roles';
import { theWonder } from '../data/wonders';
import { hallFell } from './fall';
import { celebrate } from './joy';
import { foesAbout, people } from './near';
import { NOBODY, asPlayer, isOpponent, manyPlayers, opponents, playerOnLand } from './players';
import { middle } from './walking';
import { note, out, sfx, sfxAt, toast, type ShotLook } from './signals';

/** Een schot: schade, spatschade, laser, kleur, groot projectiel, beginhoogte, van een vijand, geluid. */
interface FireOpts {
  dmg: number;
  splash?: number;
  laser?: boolean | 1;
  col?: string;
  big?: boolean | 1;
  h0?: number;
  foe?: boolean | 0 | 1;
  /** Geschoten door een helper van een bondgenoot, en van welke rivaal die is. */
  ally?: boolean;
  allyOf?: number;
  snd?: string;
}

export const isDead = (t: Target | null | undefined): boolean | undefined =>
  !t || t.dead || t.hidden || (t.kind === 'c' && !t.alive) || (t.kind === 'f' && t.retreat);
/** Voor welke speler vecht deze aanvaller? Soldaten en torens voor hun eigenaar, een helper voor wie hij helpt. */
export function sideOf(a: Target): number {
  if (a.kind === 'u' || a.kind === 'b' || a.kind === 'v') return a.owner;
  return a.kind === 'f' && a.helper ? (a.pl ?? 0) : NOBODY;
}
/**
 * Doel t krijgt schade. `side`: het nummer van de speler die aanvalt, of NOBODY (vijanden).
 * `by`: de soldaat die raakte (of niets). Verslaat hij zo een vijand, dan telt die overwinning voor hem.
 */
export function hit(t: Target, dmg: number, side: number, by: Unit | null = null): void {
  if (isDead(t)) return;
  // De gevolgen zijn voor de eigenaar van het doel; is dat een vijand, dan voor de speler die aanvalt
  const whose = 'owner' in t ? t.owner : side;
  if (whose === NOBODY) damage(t, dmg, side, by);
  else asPlayer(G.players[whose], () => damage(t, dmg, side, by));
}
function damage(t: Target, dmg: number, side: number, by: Unit | null): void {
  const hpBefore = t.hp;
  t.hp -= dmg;
  t.flash = 0.12;
  sfxAt('hit', t.x, t.y, t.kind === 'b' || t.kind === 'c' || t.kind === 'rb' ? 0.15 : 0.3);
  if ('rival' in t && t.rival && side !== NOBODY) rivalHurt(t); // een rivaal merkt dat je hem aanvalt
  if (t.kind === 'b' && t.type === 'stargate') gateHurt(t, hpBefore); // waarschuwing tijdens de finale
  if (t.kind === 'b' && t.type === 'townhall') out.hallHit(); // rode flits aan de rand van het scherm
  if (t.hp > 0) return;
  t.dead = true;
  if (t.kind === 'b') destroyBuilding(t, side);
  else if (t.kind === 'rb') rivalBuildingDestroyed(t);
  else if (t.kind === 'v') {
    G.stats.lost++; // voor de medailles van uitdagingen
    G.vs = G.vs.filter(x => x !== t);
    store.notePos = [t.x, t.y];
    toast(`${t.name} is omgekomen.`, 'bad');
    burst(t.x, t.y, '#a39378');
  } else if (t.kind === 'u') {
    G.us = G.us.filter(x => x !== t);
    burst(t.x, t.y, '#a39378');
    // Verslagen door een andere speler: die krijgt de overwinning
    if (side !== NOBODY)
      asPlayer(G.players[side], () => {
        G.stats.killed++;
        creditKill(by);
      });
  } else if (t.kind === 'f' && t.helper) {
    burst(t.x, t.y, '#a39378'); // een helper van een bondgenoot sneuvelt: geen vijand van jou
  } else if (t.kind === 'f') {
    G.stats.killed++;
    creditKill(by); // na genoeg overwinningen wordt hij veteraan (zie game/army.ts)
    burst(t.x, t.y, '#a39378');
    if (t.loot) lootBack(t); // hij had jouw spullen (zie game/roles.ts)
    if (t.boss) {
      bossDefeated(t); // een kampioen: extra zegening (zie game/bosses.ts)
      commonEnemyBeaten('boss'); // rivalen waarmee het vrede is, vinden dat goed (zie game/diplomacy.ts)
    }
    if (Math.random() < 0.35) {
      const n = 5 + G.age * 3;
      G.res.food += n;
      floater(t.x, t.y, '+' + n, RES.food.c);
    }
  } else if (t.kind === 'c') campDestroyed(t);
}
function destroyBuilding(b: Building, side: number) {
  const d = B[b.type];
  b.dead = true;
  setBlk(b, false);
  for (let dy = 0; dy < d.size; dy++) for (let dx = 0; dx < d.size; dx++) bmap[(b.y + dy) * W + b.x + dx] = 0;
  G.bs = G.bs.filter(x => x !== b);
  // Eerst wie erin schuilde naar buiten (comeOutside zoekt het gebouw nog op), dan pas uit de lijst
  everyoneOut(b);
  bById.delete(b.id);
  if (!d.wall) G.stats.lost++; // muren tellen niet: die zijn er juist om stuk te gaan
  for (let k = 0; k < 6; k++) burst(b.x + Math.random() * d.size, b.y + Math.random() * d.size, '#8a7a62');
  out.shake(d.wall ? 0.15 : 0.5);
  sfxAt('boom', b.x, b.y);
  if (side !== NOBODY && !d.wall) {
    const text = `Je verwoest ${d.wonder ? theWonder(b.type) : `een ${d.n.toLowerCase()}`} van ${G.name}.`;
    asPlayer(G.players[side], () => note(text, 'good'));
  }
  if (b.type === 'townhall') {
    hallFell(b, side); // verloren, of je bondgenoten bouwen het weer op (zie game/fall.ts)
  } else if (d.wonder) {
    wonderDestroyed(b); // het wonder is weer vrij (zie game/wonders.ts)
  } else if (d.win) {
    gateDestroyed(); // de sterrenpoort: de lading is weg (zie game/finale.ts)
  } else if (d.wall) {
    note(`${d.n} doorbroken.`, 'bad');
  } else {
    store.notePos = [b.x + d.size / 2, b.y + d.size / 2];
    toast(`${d.n} is verwoest.`, 'bad');
  }
  store.uiDirty = true;
}
function campDestroyed(c: Camp) {
  c.alive = false;
  G.stats.camps++;
  out.hitStop(0.25); // een korte "klap" (zie main.ts)
  out.shake(0.4);
  gain(campLoot(c));
  const ci = ((c.y + 1) >> 4) * CN + ((c.x + 1) >> 4);
  let extra = '';
  if (!landOwner(ci) && playerOnLand(ci) === NOBODY) {
    G.unl[ci] = 1;
    extra = ' Het gebied is nu van jou.';
  }
  for (let k = 0; k < 10; k++) burst(c.x + Math.random() * 2, c.y + Math.random() * 2, '#b9822f');
  store.notePos = [c.x + 1, c.y + 1];
  toast(`Vijandelijk kamp veroverd! Buit binnengehaald.${extra}`, 'good');
  commonEnemyBeaten('camp'); // een gezamenlijke vijand minder: rivalen vinden dat goed (zie game/diplomacy.ts)
  sfx('age');
  celebrate();
  floater(c.x + 1, c.y + 1, 'BUIT', '#e2b92c');
  computeAvail();
  store.uiDirty = true;
}
export function fire(from: Target, x: number, y: number, t: Target, o: FireOpts) {
  // Geluid hoort bij het wapen (musket, kanon, laser, ...); vijanden iets minder vaak
  sfxAt(o.snd || 'shot', x, y, o.foe ? 0.3 : 0.12);
  const by = from && from.kind === 'u' ? from : null; // een soldaat van een speler: hij krijgt de overwinning
  if (o.laser) {
    hit(t, o.dmg, sideOf(from), by);
    beam(x, y, t.x, t.y, '#5ff0ff');
    return;
  }
  const p = middle(t);
  const look: ShotLook = {
    spd: o.big ? 11 : 15,
    splash: o.splash || 0,
    col: o.col || '#fff3c4',
    foe: !!o.foe,
    big: !!o.big,
    h0: o.h0 || 14,
  };
  out.shot(from.id, t.id, x, y, look);
  G.proj.push({
    ...look,
    x,
    y,
    t,
    lx: p.x,
    ly: p.y,
    dmg: o.dmg,
    owner: sideOf(from),
    ally: !!o.ally, // geschoten door een helper van een bondgenoot
    allyOf: o.allyOf || 0, // van welke rivaal die helper is (zijn eigen volk raakt hij niet)
    by,
  });
}
export function updateProj(dt: number) {
  if (!G.proj.length) return;
  for (const p of G.proj) {
    if (!isDead(p.t)) {
      const q = middle(p.t);
      p.lx = q.x;
      p.ly = q.y;
    }
    const dx = p.lx - p.x,
      dy = p.ly - p.y,
      d = Math.hypot(dx, dy),
      st = p.spd * dt;
    if (d <= st + 0.15) {
      p.done = true;
      // Wat er geraakt wordt, hangt af van wie er schoot
      asPlayer(p.owner === NOBODY ? G : G.players[p.owner], () => land(p));
    } else {
      p.x += (dx / d) * st;
      p.y += (dy / d) * st;
    }
  }
  if (G.proj.some(p => p.done)) G.proj = G.proj.filter(p => !p.done);
}

/** Een schot komt aan. */
function land(p: Projectile): void {
  if (!p.splash) {
    // Pijlen en kogels blijven steken in een stormram: daar heb je vechters of geschut voor nodig
    const blocked = p.t.kind === 'f' && p.t.role === 'ram' && !p.big;
    if (!isDead(p.t)) hit(p.t, blocked ? p.dmg / 2 : p.dmg, p.owner, p.by);
    return;
  }
  // Wie in de ontploffing staat: bij een vijandelijk schot mensen van spelers, anders vijanden
  const victims = splashVictims(p);
  for (const e of victims) hit(e, p.dmg, p.owner, p.by);
  // Het doel zelf altijd raken (ook als het niet in de lijst staat, zoals een gebouw of een helper)
  if (!isDead(p.t) && !(victims as Target[]).includes(p.t) && (p.foe || p.t.kind === 'b'))
    hit(p.t, p.dmg, p.owner, p.by);
  if (!p.foe && !p.ally) splashBuildings(p);
  boom(p.lx, p.ly, p.splash);
}

/** Een ontploffing van een speler raakt ook kampen en gebouwen van wie zijn vijand is. */
function splashBuildings(p: Projectile): void {
  for (const c of G.camps)
    if (c.alive && dist(c.x + 1, c.y + 1, p.lx, p.ly) <= p.splash + 1) hit(c, p.dmg, p.owner);
  const reached = (b: Building | RivalBuilding) => {
    const s = B[b.type].size / 2;
    return dist(b.x + s, b.y + s, p.lx, p.ly) <= p.splash + s;
  };
  // Gebouwen van rivalen in de ontploffing (een kopie van de lijst: er kan er een instorten).
  // Alleen van wie je in oorlog bent, of het gebouw waar je op mikte: zo begint geen oorlog per ongeluk.
  for (const b of [...rbById.values()])
    if ((b === p.t || atWarWith(b.rival)) && reached(b)) hit(b, p.dmg, p.owner);
  for (const other of opponents())
    for (const b of [...other.bs]) if (b !== p.t && reached(b)) hit(b, p.dmg, p.owner);
}
/**
 * Wie een ontploffing raakt. Een vijandelijk schot: alle mensen van spelers. Een schot van een helper van een
 * bondgenoot: jouw aanvallers (niet zijn eigen volk, niet de andere helpers). Het schot van een speler: vijanden
 * en mensen van zijn tegenstanders, maar geen helpers en geen soldaten van een rivaal waarmee het vrede is
 * (behalve waar hij op mikte).
 */
function splashVictims(p: Projectile): Mobile[] {
  const victims: Mobile[] = [];
  if (!p.foe)
    foesAbout.around(p.lx, p.ly, p.splash, e => {
      const fair = p.ally
        ? !e.helper && e.rival !== p.allyOf && (!e.rival || isRaider(e) || isMarching(e))
        : e === p.t || fairTarget(e);
      if (fair) victims.push(e);
    });
  if (p.foe || manyPlayers())
    people.around(p.lx, p.ly, p.splash, e => {
      if (!e.hidden && (p.foe || isOpponent(e.owner))) victims.push(e);
    });
  return victims;
}
/**
 * De dichtstbijzijnde vijand binnen r tegels: aanvallers, kampbewakers, soldaten van tegenstanders, en als die er
 * niet zijn hun dorpelingen. Zonder `air` geen vliegers.
 */
export function nearestFoe(x: number, y: number, r: number, air?: boolean | 1): Foe | Unit | Villager | null {
  // (niet de soldaten van een rivaal waarmee het vrede is, zie fairTarget in game/diplomacy.ts)
  const foe = foesAbout.nearest(
    x,
    y,
    r,
    f => !f.retreat && !f.dead && !f.sly && (!f.air || !!air) && fairTarget(f),
  );
  if (!manyPlayers()) return foe;
  const reach = foe ? dist(x, y, foe.x, foe.y) : r;
  return (
    people.nearest(
      x,
      y,
      reach,
      e => e.kind === 'u' && isOpponent(e.owner) && !e.dead && (!UNITS[e.k].fly || !!air),
    ) ||
    foe ||
    people.nearest(x, y, r, e => e.kind === 'v' && isOpponent(e.owner) && !e.dead && !e.hidden)
  );
}
/** Het dichtstbijzijnde gebouw van een tegenstander binnen r tegels (muren alleen als er niets anders is). */
export function nearestEnemyBuilding(x: number, y: number, r: number, owner?: number): Building | null {
  let best: Building | null = null,
    bd = r;
  for (const other of opponents()) {
    if (owner !== undefined && other.nr !== owner) continue;
    for (const b of other.bs) {
      if (B[b.type].wall) continue;
      const s = B[b.type].size / 2,
        d = dist(x, y, b.x + s, b.y + s) - s;
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
  }
  return best;
}
/** Deze spelers liggen eruit: wie op hen afging, gaat weg (soldaten van een rivaal gaan naar huis). */
export function sendHome(players: number[]): void {
  G.spawnQ = G.spawnQ.filter(s => !players.includes(s.pl ?? 0));
  for (const f of G.foes) {
    if (f.pl === undefined || !players.includes(f.pl)) continue;
    if (f.rival && !f.helper) startReturn(f);
    else f.retreat = true;
  }
}

/** In welke richting (x, y) ligt, gezien vanaf je dorp: "noorden", "zuidwesten". */
export function compass(x: number, y: number): string {
  const a = (Math.atan2(y - G.home.y, x - G.home.x) * 180) / Math.PI;
  const dirs = [
    'oosten',
    'zuidoosten',
    'zuiden',
    'zuidwesten',
    'westen',
    'noordwesten',
    'noorden',
    'noordoosten',
  ];
  return dirs[((Math.round(a / 45) % 8) + 8) % 8];
}

// Een aanvaller: geen kampbewaker, en geen soldaat van een rivaal die thuis, onderweg of op de terugweg is
// (Wie op de vlucht is telt niet meer, behalve een dief met jouw spullen: die moet je nog pakken.)
const attacking = (f: Foe): boolean =>
  !f.retreat && !f.dead && !f.camp && !(f.rival && f.mode !== 'raid') && (f.plan !== 'flee' || !!f.loot);
// Kwam hij voor jou? (Zonder nummer: oude opslag, dan altijd.)
export const forMe = (f: Foe): boolean => (f.pl ?? G.nr) === G.nr;

/**
 * Valt deze vijand nu je land aan? Kampbewakers tellen niet. Van een rivaal tellen alleen soldaten
 * die echt aanvallen: niet die thuis op wacht staan, nog onderweg zijn of naar huis lopen.
 */
export const isRaider = (f: Foe): boolean => attacking(f) && forMe(f);

/** Is deze soldaat van een rivaal nog onderweg naar je stad? Dan is hij er nog niet, maar komt hij wel. */
export const isMarching = (f: Foe): boolean =>
  !!f.rival && f.mode === 'march' && !f.retreat && !f.dead && forMe(f);

/**
 * Valt deze vijand (of soldaat van een tegenstander) je land aan? Ja als hij in je gebied staat, of jouw
 * gebouwen, volk of leger aanvalt. Soldaten op wacht gaan daar vanzelf op af.
 */
export function isIntruder(f: Foe | Unit): boolean {
  // (Een groep die zich nog verzamelt, laten ze staan: zo blijven je soldaten bij je torens tot het begint)
  if (f.kind === 'f' ? !attacking(f) || f.sly || f.plan === 'gather' : f.dead || f.hidden) return false;
  if (isUnl(f.x | 0, f.y | 0)) return true;
  const t = f.tgt;
  return !!t && 'owner' in t && t.owner === G.nr && !isDead(t);
}

// De aanvallers in je land, één keer per speltik opgezocht: er kunnen veel soldaten tegelijk zoeken
let intruderList: (Foe | Unit)[] = [];
let intruderTime = -1;
let intruderGame: GameState | null = null;
function intruders(): (Foe | Unit)[] {
  if (intruderTime !== G.t || intruderGame !== G) {
    intruderTime = G.t;
    intruderGame = G;
    intruderList = G.foes.filter(isIntruder);
    for (const other of opponents()) intruderList.push(...other.us.filter(isIntruder));
  }
  return intruderList;
}

/** De dichtstbijzijnde aanvaller in je land (zie isIntruder), of null. Zonder `air` geen vliegers. */
export function nearestIntruder(x: number, y: number, air?: boolean | 1): Foe | Unit | null {
  let best: Foe | Unit | null = null,
    bestDist = Infinity;
  for (const f of intruders()) {
    if ((f.kind === 'f' ? f.air : UNITS[f.k].fly) && !air) continue;
    const d = dist(x, y, f.x, f.y);
    if (d < bestDist) {
      bestDist = d;
      best = f;
    }
  }
  return best;
}

/** Extra schade van een soort soldaat tegen doel t (zie bonus in data/units.ts). */
export function bonusAgainst(k: string, t: Target): number {
  // Is het doel een soldaat van een andere speler, dan staat bij zijn soort of hij een ruiter, tank, ... is
  return bonusMul(UNITS[k], t.kind === 'u' ? { ...UNITS[t.k], kind: 'u', air: UNITS[t.k].fly } : t);
}

/** Hoeveel voedsel je leger nu per minuut eet (zie foodUpkeep in data/units.ts). */
export function armyUpkeep(): number {
  let perMinute = 0;
  for (const u of G.us) perMinute += foodUpkeep(UNITS[u.k]);
  return perMinute;
}

/** Heeft je leger honger? Zolang er geen voedsel is, doen soldaten half zoveel schade en genezen ze niet. */
export function armyHungry(): boolean {
  return G.hungry && G.us.length > 0;
}
