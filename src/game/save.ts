// Een spel omzetten naar tekst en terug. Waar die tekst bewaard wordt, staat in ui/storage.ts (browser).
import type { Building, GameState, Offer, OfferKind, RivalOffer, Stance } from '../types';
import { CX, CY, H, TH, TW, W, setMapSize } from '../config';
import { ACHIEVEMENT } from '../data/achievements';
import { BLESSING } from '../data/blessings';
import { B } from '../data/buildings';
import { UNITS, FOES } from '../data/units';
import { TK } from '../data/tech';
import { cleanDiff } from '../data/difficulty';
import { cleanMapSize } from '../data/maps';
import { cleanPendingBoss } from '../data/bosses';
import { cleanActiveEvent, cleanBuffs, cleanEventsSeen, cleanFollowups } from '../data/events';
import { cleanFinale, resetCharge } from '../data/finale';
import { cleanMods } from '../data/modifiers';
import { DEFAULT_PEOPLE, PEOPLE } from '../data/peoples';
import { RKEYS } from '../data/resources';
import { OLD_AGE } from '../data/saveslots';
import { cleanScenarioState } from '../data/scenarios';
import { VICTORY } from '../data/victories';
import { cleanWonders } from '../data/wonders';
import { cleanGroups } from '../data/army';
import { restoreKills } from './army';
import { computeAvail, computeCaches } from './caches';
import { settleLoadedGrades } from './houses';
import { spawnFoe, spawnUnit, spawnVillager } from './entities';
import { loadRivals, saveRivals } from './rivals';
import type { SavedRival } from './rivals';
import { note, out } from './signals';
import { G, bById, baseState, gameOpts, setGame } from './state';
import { refreshWonders } from './wonders';
import { markRoadsChanged, migrateOldTown } from './roads';
import { fromBase64, packZeros, toBase64, unpackZeros } from '../util/pack';
import { amt, bmap, buildLists, genWorld, node, road, setBlk } from '../world/world';

// Kaartrijen inpakken: veel nullen worden kort opgeschreven (zie util/pack.ts). Oude opslag heeft dit nog niet.
const packArray = (bytes: Uint8Array): string => toBase64(packZeros(bytes));
const unpackArray = (text: string, length: number, packed: boolean): Uint8Array =>
  packed ? unpackZeros(fromBase64(text), length) : fromBase64(text);
/** Waar de camera staat: gaat mee in de opslag, zodat je verdergaat waar je keek. */
export interface SavedView {
  x: number;
  y: number;
  z?: number;
}
/** Het hele spel als tekst. `view`: de camera van de speler. */
export function serialize(view: SavedView | null = null): string {
  const g: Record<string, unknown> = {};
  for (const k of [
    'age',
    'res',
    't',
    'clock',
    'day',
    'unl',
    'raids',
    'tools',
    'carryCap',
    'autoTrain',
    'peaceful',
    'won',
    'bought',
    'stats',
    'nid',
    'trainQ',
    'log',
    'toolLvl',
    'armsLvl',
    'rain',
    'groups',
    'hist',
    'stance',
    'diff',
    'tech',
    'research',
    'forceRaid',
    'lastEvent',
    'event',
    'offer',
    'buffs',
    'followups',
    'eventsSeen',
    'nextMeteor',
    'blessings',
    'blessingQueue',
    'people',
    'achieved',
    'result',
    'countedAsPlayed',
    'opts',
    'wonBy',
    'scenario',
    'mods',
    'wonders',
    'traderDay',
    'finale',
    'boss',
    'regrow', // gekapte bomen die terug moeten groeien
    'spawnQ', // aanvallers die nog komen
    'meteor',
    'starMeteor',
    'training',
    'trainT',
  ] as const)
    g[k] = G[k];
  return JSON.stringify({
    v: 4,
    size: W,
    ages: 9,
    seed: G.seed,
    g,
    // Wegen, grondstoffen en hoeveelheden op de kaart, ingepakt (pack: 1)
    pack: 1,
    rn: 1, // gemaakt met het wegennet: bij laden niet nog eens gratis paden geven
    road: packArray(road),
    node: packArray(node),
    amt: packArray(new Uint8Array(amt.buffer)),
    bs: G.bs.map(b => ({
      id: b.id,
      type: b.type,
      lvl: b.lvl || 0,
      x: b.x,
      y: b.y,
      hp: b.hp,
      done: b.done,
      prog: b.prog,
      bt: b.bt,
      on: b.on,
      q: b.q,
      rally: b.rally,
      rf: b.roadFree ? 1 : undefined,
      // Welvaart van een huis en zijn klokje (niet 'gt': dat is het klokje van een centrale)
      gr: b.grade,
      grt: b.gradeT ? Math.round(b.gradeT) : undefined,
    })),
    // Het nummer (id) bewaren we, zodat groepen na het laden nog kloppen; kills = overwinningen (veteranen)
    vs: G.vs.map(v => ({ x: v.x, y: v.y, name: v.name, job: v.job, hp: v.hp, id: v.id })),
    us: G.us.map(u => ({
      k: u.k,
      x: u.x,
      y: u.y,
      hp: u.hp,
      st: u.stance || 'guard',
      id: u.id,
      kills: u.kills || 0,
    })),
    camps: G.camps.map(c => ({
      id: c.id,
      x: c.x,
      y: c.y,
      tier: c.tier,
      hp: c.hp,
      mhp: c.mhp,
      alive: c.alive,
    })),
    // Een bewaker die net gesneuveld is maar nog in de lijst staat, niet bewaren (anders sterft hij twee keer)
    guards: G.foes
      .filter(f => f.camp && !f.dead)
      .map(f => ({ type: f.type, x: f.x, y: f.y, hp: f.hp, mhp: f.mhp, dmg: f.dmg, camp: f.camp })),
    // Een aanval die bezig is (geen kampbewakers, geen soldaten van rivalen: die bewaart saveRivals)
    raiders: G.foes
      .filter(f => !f.camp && !f.rival && !f.dead && !f.retreat)
      .map(f => ({ type: f.type, x: f.x, y: f.y, hp: f.hp, mhp: f.mhp, dmg: f.dmg, boss: f.boss })),
    rivals: saveRivals(), // rivalen met hun gebouwen en soldaten (zie game/rivals.ts)
    cam: view ?? undefined,
    cv: 2,
  });
}
/** Wat er in localStorage staat (opslagformaat v4). */
interface SaveData {
  v: number;
  size: number;
  ages?: number;
  seed: number;
  g: Partial<GameState>;
  /**
   * Wegen, grondstoffen en hoeveelheden op de kaart (base64). Met pack: 1 zijn de nullen ingepakt
   * (zie util/pack.ts); oudere opslag heeft dat nog niet.
   */
  road?: string;
  node: string;
  amt: string;
  pack?: number;
  /** 1: opslag met het wegennet. Ontbreekt bij oudere opslag: die krijgt bij laden gratis paden. */
  rn?: number;
  bs: (Pick<Building, 'id' | 'type' | 'x' | 'y' | 'hp' | 'done' | 'prog' | 'bt' | 'on' | 'q' | 'rally'> & {
    lvl: number;
    /** 1: dit gebouw hoeft geen weg (zie Building.roadFree). */
    rf?: number;
    /** Welvaart van een huis (zie Building.grade). Ontbreekt bij oudere opslag: dan meteen de goede trede. */
    gr?: number;
    /** Klokje van de welvaart, in hele seconden. */
    grt?: number;
  })[];
  /** Opslag van vóór de groepen heeft geen id bij dorpelingen, en van vóór de veteranen geen kills. */
  vs: { x: number; y: number; name: string; job: string; hp: number; id?: number }[];
  us: { k: string; x: number; y: number; hp: number; st?: Stance; id?: number; kills?: number }[];
  camps: { id: number; x: number; y: number; tier: number; hp: number; mhp: number; alive: boolean }[];
  /** dmg ontbreekt in opslagen van vóór november 2026: dan rekenen we hem uit het kampniveau. */
  guards: { type: number; x: number; y: number; hp: number; mhp: number; dmg?: number; camp: number }[];
  /** Aanvallers die onderweg waren (ontbreekt in oudere opslag). */
  raiders?: { type: number; x: number; y: number; hp: number; mhp: number; dmg: number; boss?: number }[];
  /** Rivalen met hun gebouwen en soldaten (ontbreekt in opslag van vóór de rivalen). */
  rivals?: SavedRival[];
  cam?: SavedView;
  cv?: number;
}
/**
 * Is dit een opslag die we kunnen laden? Alles wat we straks nodig hebben, controleren we hier eerst:
 * de vorm (lijsten die er moeten zijn), de kaartgegevens (base64 die te lezen is) en de sleutels van
 * gebouwen, eenheden en onderzoek. Pas als dit goed is, raken we het lopende spel aan.
 */
function checkSave(s: SaveData): string {
  if (!s || typeof s !== 'object') return 'geen opslag';
  if (s.v !== 4) return 'onbekende versie';
  if (cleanMapSize(s.size) !== s.size) return 'onbekende kaartgrootte';
  if (!s.g || typeof s.g !== 'object' || typeof s.seed !== 'number') return 'spelstand ontbreekt';
  for (const k of ['bs', 'vs', 'us', 'camps', 'guards'] as const)
    if (!Array.isArray(s[k])) return `lijst ${k} ontbreekt`;
  if (typeof s.node !== 'string' || typeof s.amt !== 'string') return 'kaart ontbreekt';
  const packed = s.pack === 1,
    n = s.size * s.size;
  try {
    if (unpackArray(s.node, n, packed).length !== n) return 'kaart heeft de verkeerde maat';
    if (unpackArray(s.amt, n * 2, packed).length !== n * 2) return 'voorraden hebben de verkeerde maat';
    if (s.road && unpackArray(s.road, n, packed).length !== n) return 'wegen hebben de verkeerde maat';
  } catch (e) {
    return 'kaart is niet te lezen';
  }
  for (const o of s.bs)
    if (!o || typeof o.x !== 'number' || typeof o.y !== 'number') return 'gebouw zonder plek';
  return '';
}

// Een nummer uit de opslag, of een vaste waarde als het er niet (goed) in staat
const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

const OFFER_KINDS: readonly OfferKind[] = ['trade', 'ask', 'ally', 'demand', 'peace'];
const isRes = (k: unknown): k is string => typeof k === 'string' && RKEYS.includes(k);
/**
 * Het bericht van de handelaar of een rivaal uit de opslag, of null als het verlopen of kapot is, of als de
 * rivaal er niet meer is. Opslag van daarvóór heeft geen bericht.
 */
function cleanOffer(o: unknown): Offer | RivalOffer | null {
  if (!o || typeof o !== 'object') return null;
  const v = o as Partial<RivalOffer> & Partial<Offer>;
  if (!Number.isFinite(v.until) || v.until! <= G.t) return null;
  // Ruil en betalen moeten om een bestaande grondstof en een echt getal gaan
  if (v.want !== undefined && (!isRes(v.want) || !Number.isFinite(v.amt))) return null;
  if (v.give !== undefined && (!isRes(v.give) || !Number.isFinite(v.price))) return null;
  if (v.from === undefined) {
    // De handelaar: altijd een ruil
    return v.want && v.give ? (v as Offer) : null;
  }
  const r = G.rivals.find(x => x.id === v.from);
  if (!r || r.dead || !v.kind || !OFFER_KINDS.includes(v.kind)) return null;
  return v as RivalOffer;
}

/** Wat er uit een opslag kwam dat niet bij de regels hoort: waar de camera stond (of null: niet bekend). */
export interface LoadedGame {
  view: SavedView | null;
}
/**
 * Een spel laden uit tekst: dat wordt het lopende spel. Geeft null als de tekst geen goede opslag is (dan is er
 * niets veranderd). Gaat het halverwege mis, dan komt er een fout: wie laadt, zet dan zelf het oude spel terug.
 */
export function loadGame(str: string): LoadedGame | null {
  const s: SaveData = JSON.parse(str);
  const problem = checkSave(s);
  if (problem) {
    console.warn('Opslag niet geladen: ' + problem);
    return null;
  }
  // Gebouwen, eenheden en onderzoek die niet (meer) bestaan, slaan we over in plaats van te crashen
  s.bs = s.bs.filter(o => B[o.type]);
  s.us = s.us.filter(o => UNITS[o.k]);
  s.vs = s.vs.filter(o => o && typeof o.x === 'number');
  s.camps = s.camps.filter(c => c && typeof c.x === 'number');
  s.guards = s.guards.filter(o => FOES[o.type]);
  // Eerst de kaartgrootte van deze opslag: de spelstand en de wereld hieronder hangen ervan af
  setMapSize(s.size);
  // De keuzes van het nieuw-spelscherm. Opslag van daarvóór: volk en moeilijkheid uit het spel, de rest standaard
  // (een continent, winnen met de sterrenpoort). De kaartsoort is nodig om dezelfde wereld te maken.
  const opts = gameOpts(s.seed, { people: s.g.people, diff: s.g.diff, ...s.g.opts, size: s.size });
  setGame(baseState(s.seed));
  genWorld(s.seed, opts.map);
  Object.assign(G, s.g);
  G.opts = opts;
  // Uitdaging en spelregels: opslag van daarvóór (of een uitdaging die niet meer bestaat) is een gewoon spel.
  // Dit moet vóór het terugzetten van soldaten: spelregels kunnen hun levens veranderen.
  G.scenario = cleanScenarioState(s.g.scenario);
  G.mods = cleanMods(s.g.mods);
  // Al gewonnen in opslag van vóór de keuze: dat was altijd met de sterrenpoort. Een uitdaging wint met haar doel.
  const knownVictory = !!s.g.wonBy && !!VICTORY[s.g.wonBy];
  const wonChallenge = s.g.wonBy === 'scenario' && !!G.scenario;
  // In beide gevallen staat er een sleutel in s.g.wonBy
  const wonBy = knownVictory || wonChallenge ? s.g.wonBy! : 'stargate';
  G.wonBy = G.won ? wonBy : '';
  // Opslag van vóór de negen tijdperken: zet oude tijdperk- en vijandnummers om
  const fromOld = s.ages !== 9;
  if (fromOld) G.age = OLD_AGE[G.age] ?? G.age;
  G.groups = cleanGroups(s.g.groups); // groep 1 tot 5; opslag zonder groepen begint zonder
  // Zegeningen: opslag van vóór de zegeningen mag er meteen één kiezen.
  // Dit moet vóór het terugzetten van soldaten, want die krijgen hun levens mede door zegeningen.
  if (!Array.isArray(s.g.blessings)) {
    G.blessings = [];
    G.blessingQueue = [{ age: G.age, at: 0 }];
  }
  G.blessings = G.blessings.filter(k => BLESSING[k]); // zegeningen die niet meer bestaan vallen weg
  // Gebeurtenissen: tijdelijke bonussen, vervolgen en het open kaartje. Ook vóór de soldaten (levens).
  G.buffs = cleanBuffs(s.g.buffs);
  // Opslag van vóór de tijdelijke bonussen: een lopend oogstfeest wordt er gewoon één
  // (buff.work is dan de speltijd waarop het feest ophoudt)
  if (s.g.buff && s.g.buff.work! > G.t)
    G.buffs.push({
      k: 'feast',
      n: 'Oogstfeest',
      g: '⚘',
      d: 'Al het verzamelwerk 25% sneller',
      bonus: { 'gather.all': 0.25 },
      until: s.g.buff.work!,
    });
  delete G.buff;
  G.followups = cleanFollowups(s.g.followups);
  G.eventsSeen = cleanEventsSeen(s.g.eventsSeen);
  G.event = cleanActiveEvent(s.g.event);
  // Wereldwonderen (ook vóór de soldaten: het Colosseum geeft levens). Opslag van daarvóór: geen wonderen,
  // en de handelaar van het Oost-Indisch Huis is nog niet geweest. Na de gebouwen kijken we het nog na.
  G.wonders = cleanWonders(s.g.wonders);
  // Number.isInteger geeft alleen true bij een heel getal: dan is traderDay er zeker
  G.traderDay = Number.isInteger(s.g.traderDay) ? s.g.traderDay! : 0;
  // De finale en de kampioen die nog komt. Opslag van daarvóór: geen finale en geen kampioen.
  // (Een kampioen die in het veld stond, komt terug met de volgende aanval: aanvallers worden niet bewaard.)
  G.finale = cleanFinale(s.g.finale);
  G.boss = cleanPendingBoss(s.g.boss);
  // Volk: opslag van vóór de volken (of met een volk dat niet meer bestaat) speelt als Friezen
  if (!PEOPLE[G.people]) G.people = DEFAULT_PEOPLE;
  if (!Array.isArray(G.blessingQueue)) G.blessingQueue = [];
  // Grondstoffen die toen nog niet bestonden (buskruit, sterrenmetaal, ...) beginnen op 0;
  // anders telt 'undefined' als genoeg en wordt de voorraad NaN
  for (const k of RKEYS) if (!Number.isFinite(G.res[k])) G.res[k] = 0;
  // De grafiek-geschiedenis had toen minder kolommen: begin die opnieuw
  G.hist = fromOld ? [] : G.hist || [];
  G.offer = null; // komt na de rivalen terug (zie cleanOffer hieronder)
  G.stats = Object.assign(baseState(0).stats, s.g.stats);
  // Prestaties en score: opslag van vóór het profiel begint zonder (het spel telt dan nog mee)
  G.achieved = Array.isArray(s.g.achieved) ? s.g.achieved.filter(k => ACHIEVEMENT[k]) : [];
  G.result = s.g.result || null;
  G.countedAsPlayed = !!s.g.countedAsPlayed;
  G.log = s.g.log || [];
  G.toolLvl = s.g.toolLvl || 0;
  G.armsLvl = s.g.armsLvl || 0;
  G.tech = G.tech || {};
  if (G.research && !TK[G.research.k]) G.research = null; // onderzoek dat niet meer bestaat
  G.diff = cleanDiff(G.diff);
  // Teruggroei, aanvallers in de wachtrij, meteoriet en training: oudere opslag heeft ze niet
  G.regrow = Array.isArray(s.g.regrow) ? s.g.regrow.filter(r => r && Number.isFinite(r.i)) : [];
  G.spawnQ = Array.isArray(s.g.spawnQ) ? s.g.spawnQ.filter(q => q && FOES[q.type]) : [];
  G.meteor = s.g.meteor && typeof s.g.meteor === 'object' ? s.g.meteor : null;
  G.starMeteor = !!s.g.starMeteor;
  G.training = !!s.g.training;
  G.trainT = num(s.g.trainT, 0);
  // Opslag van vóór deze teller: stond de vredige modus aan (of speel je Vredig), dan telt dat als gebruikt
  if (G.peaceful || G.diff === 0) G.stats.peaceUsed = true;
  const packed = s.pack === 1;
  if (s.road) road.set(unpackArray(s.road, road.length, packed));
  node.set(unpackArray(s.node, node.length, packed));
  amt.set(new Uint16Array(unpackArray(s.amt, amt.length * 2, packed).buffer));
  buildLists();
  bById.clear();
  for (const { rf, gr, grt, ...o } of s.bs) {
    const d = B[o.type];
    const b: Building = {
      ...o,
      roadFree: !!rf,
      // Een huis uit een oude opslag (-1) krijgt meteen zijn welvaart, zodat een oude stad niet krimpt
      grade: typeof gr === 'number' ? gr : o.done && d.pop ? -1 : undefined,
      gradeT: grt || 0,
      kind: 'b',
      cd: 0,
      ct: 0,
      // Elke centrale op een ander punt in zijn stooktijd: dan beslissen ze niet allemaal in dezelfde tik
      gt: d.gen ? Math.random() * (d.gen.t ?? 0) : 0,
      run: false,
      qt: 0,
      act: 0,
      q: o.q || [],
    };
    G.bs.push(b);
    bById.set(b.id, b);
    for (let dy = 0; dy < d.size; dy++)
      for (let dx = 0; dx < d.size; dx++) bmap[(b.y + dy) * W + b.x + dx] = b.id;
    if (b.done) setBlk(b, true);
  }
  for (const o of s.vs) {
    const v = spawnVillager(o.x, o.y);
    v.name = o.name;
    v.job = o.job;
    v.hp = o.hp;
    if (o.id) v.id = o.id; // opslag van daarvóór: een nieuw nummer (de groep raakt die dorpeling dan kwijt)
  }
  for (const o of s.us) {
    const u = spawnUnit(o.k, o.x, o.y);
    restoreKills(u, o.kills); // opslag van vóór de veteranen: 0 overwinningen
    u.hp = Math.min(o.hp, u.mhp);
    u.stance = o.st || 'guard';
    if (o.id) u.id = o.id;
  }
  G.camps = s.camps.map(c => ({ ...c, kind: 'c' as const }));
  for (const o of s.guards) {
    const c = G.camps.find(c => c.id === o.camp);
    if (!c) continue;
    // Zelfde sterkte als bij het neerzetten van het kamp (zie spawnCampGuards in game/state.ts)
    const f = spawnFoe(fromOld ? (OLD_AGE[o.type] ?? o.type) : o.type, o.x, o.y, 1 + c.tier * 0.15, c);
    f.hp = o.hp;
    f.mhp = o.mhp;
    f.dmg = num(o.dmg, f.dmg);
    f.hx = c.x + 1 + (Math.random() - 0.5) * 3;
    f.hy = c.y + 1 + (Math.random() - 0.5) * 3;
  }
  // Een aanval die bezig was, gaat gewoon door (anders telde hij straks ten onrechte als doorstaan)
  for (const o of s.raiders || []) {
    if (!FOES[o.type]) continue;
    const f = spawnFoe(o.type, o.x, o.y, 1);
    f.hp = num(o.hp, f.hp);
    f.mhp = num(o.mhp, f.mhp);
    f.dmg = num(o.dmg, f.dmg);
    if (o.boss) f.boss = o.boss;
    f.aggro = true;
  }
  // Rivalen: opslag van daarvóór heeft er geen. Het gekozen aantal is wat er in het spel zit.
  loadRivals(s.rivals);
  G.opts.rivals = G.rivals.length;
  // Een openstaand bericht (handelaar of rivaal) blijft staan: anders ontliep je een eis door te laden
  G.offer = cleanOffer(s.g.offer);
  // Wereldwonderen: wie welk wonder heeft, volgt uit de gebouwen die er nu weer staan
  refreshWonders();
  // Laadde de poort op, maar staat hij er niet meer? Dan is die lading weg (zoals bij een verwoeste poort)
  const gateStands = G.bs.some(b => b.type === 'stargate' && b.done);
  if (G.finale && !G.finale.done && !gateStands) resetCharge(G.finale);
  // Wegen zijn geladen: het net opnieuw uitrekenen. Een opslag van vóór de wegen krijgt gratis paden.
  markRoadsChanged();
  const oldTown = !s.rn;
  if (oldTown) migrateOldTown();
  worldReady(false);
  if (oldTown) note('Nieuw: gebouwen werken pas goed aan een weg. Je dorp kreeg gratis paden.', 'good');
  return { view: savedView(s) };
}
/** Waar de camera stond. Heel oude opslag (cv is dan geen 2) bewaarde die plek nog in schermpunten. */
function savedView(s: SaveData): SavedView | null {
  if (!s.cam) return null;
  const { x, y, z = 1 } = s.cam;
  if (s.cv === 2) return { x, y, z };
  const tileX = (x / TW + y / TH) / 2,
    tileY = (y / TH - x / TW) / 2,
    onMap = tileX >= 0 && tileX <= W && tileY >= 0 && tileY <= H;
  return onMap ? { x: tileX, y: tileY, z } : { x: CX, y: CY, z };
}
/** De wereld staat klaar (net gemaakt of geladen): alles uitrekenen, en dan mag het scherm hem tonen. */
export function worldReady(fresh: boolean): void {
  computeCaches();
  settleLoadedGrades(); // huizen uit een oude opslag: welvaart pas na weg, bereik en sfeer (zie game/houses.ts)
  computeAvail();
  out.worldReady(fresh);
}
