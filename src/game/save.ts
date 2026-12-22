// Een spel omzetten naar tekst en terug. Waar die tekst bewaard wordt, staat in ui/storage.ts (browser).
import type {
  Building,
  Camp,
  Errand,
  Foe,
  Formation,
  GameOpts,
  GameState,
  Offer,
  OfferKind,
  PlayerSetup,
  RivalOffer,
  Stance,
  Tile,
} from '../types';
import { H, TH, TW, W, setMapSize } from '../config';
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
import { ROLES } from '../data/foes';
import { cleanMods } from '../data/modifiers';
import { DEFAULT_PEOPLE, PEOPLE } from '../data/peoples';
import { RKEYS } from '../data/resources';
import { OLD_AGE } from '../data/saveslots';
import { cleanScenarioState } from '../data/scenarios';
import { VICTORY } from '../data/victories';
import { cleanWonders } from '../data/wonders';
import { FORMATIONS, cleanGroups } from '../data/army';
import { restoreKills } from './army';
import { runAway } from './bands';
import { computeAvail, computeCaches } from './caches';
import { settleLoadedGrades } from './houses';
import { spawnFoe, spawnUnit, spawnVillager } from './entities';
import { restoreErrands } from './errands';
import { loadRivals, saveRivals } from './rivals';
import type { SavedRival } from './rivals';
import { giveRole } from './roles';
import { note, out } from './signals';
import { asEach, asPlayer, manyPlayers, startWith } from './players';
import { G, bById, baseGame, baseState, gameOpts, placeHomes } from './state';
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
/** Wat iedereen in de wereld deelt. */
const WORLD_KEYS = [
  't',
  'clock',
  'day',
  'peaceful',
  'nid',
  'rain',
  'diff',
  'nextMeteor',
  'opts',
  'scenario',
  'mods',
  'regrow', // gekapte bomen die terug moeten groeien
  'spawnQ', // aanvallers die nog komen
  'meteor',
  'starMeteor',
] as const;
/** Wat van één speler is. */
const PLAYER_KEYS = [
  'age',
  'res',
  'unl',
  'raids',
  'tools',
  'carryCap',
  'autoTrain',
  'selfWork',
  'won',
  'bought',
  'stats',
  'trainQ',
  'log',
  'toolLvl',
  'armsLvl',
  'groups',
  'hist',
  'stance',
  'tech',
  'research',
  'forceRaid',
  'lastEvent',
  'event',
  'offer',
  'buffs',
  'followups',
  'eventsSeen',
  'blessings',
  'blessingQueue',
  'people',
  'achieved',
  'result',
  'countedAsPlayed',
  'wonBy',
  'wonders',
  'traderDay',
  'finale',
  'boss',
  'training',
  'trainT',
  'bell',
  'raidFrom',
] as const;

function pick(keys: readonly (keyof GameState)[]): Record<string, unknown> {
  const g: Record<string, unknown> = {};
  for (const k of keys) g[k] = G[k];
  return g;
}
/** Het dorp van de speler die aan de beurt is: gebouwen, dorpelingen en soldaten. */
const savedTown = () => ({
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
    pick: b.pick, // waar een toren op mikt
  })),
  // Het nummer (id) bewaren we, zodat groepen na het laden nog kloppen; kills = overwinningen (veteranen)
  vs: G.vs.map(v => ({
    x: v.x,
    y: v.y,
    name: v.name,
    job: v.job,
    hp: v.hp,
    id: v.id,
    in: v.hidden && v.post ? v.shelter : undefined, // de toren waar jij hem in zette
    // Wat jij hem opdroeg (zie game/errands.ts)
    er: v.errand ? [v.errand, ...(v.todo ?? [])] : undefined,
  })),
  us: G.us.map(u => ({
    k: u.k,
    x: u.x,
    y: u.y,
    hp: u.hp,
    st: u.stance || 'guard',
    id: u.id,
    kills: u.kills || 0,
    form: u.form, // de gekozen opstelling (leeg = gewoon in een blok)
    in: u.hidden ? u.tower : undefined, // de toren waar hij in zit
  })),
});
/**
 * Samen spelen: wie er meedoet. Het dorp van de eerste speler staat los in de opslag (net als bij alleen spelen),
 * dat van de anderen staat hier.
 */
const savedPlayers = (): SavedPlayer[] =>
  G.players.map(({ name, people, team, colour, home, over, rebuild, nr }, k) => ({
    name,
    people,
    team,
    colour,
    home,
    over,
    rebuild,
    ...(nr === 0 ? {} : asPlayer(G.players[k], () => ({ g: pick(PLAYER_KEYS), ...savedTown() }))),
  }));

/** Het hele spel als tekst. `view`: de camera van de speler. */
export function serialize(view: SavedView | null = null): string {
  return JSON.stringify({
    v: 4,
    size: W,
    ages: 9,
    seed: G.seed,
    g: { ...pick(PLAYER_KEYS), ...pick(WORLD_KEYS) },
    // Wegen, grondstoffen en hoeveelheden op de kaart, ingepakt (pack: 1)
    pack: 1,
    rn: 1, // gemaakt met het wegennet: bij laden niet nog eens gratis paden geven
    road: packArray(road),
    node: packArray(node),
    amt: packArray(new Uint8Array(amt.buffer)),
    ...savedTown(),
    players: manyPlayers() ? savedPlayers() : undefined,
    camps: G.camps.map(c => ({
      id: c.id,
      x: c.x,
      y: c.y,
      tier: c.tier,
      hp: c.hp,
      mhp: c.mhp,
      alive: c.alive,
      grown: c.grown,
      day: c.day,
    })),
    // Een bewaker die net gesneuveld is maar nog in de lijst staat, niet bewaren (anders sterft hij twee keer)
    guards: G.foes
      .filter(f => f.camp && !f.dead)
      .map(f => ({ type: f.type, x: f.x, y: f.y, hp: f.hp, mhp: f.mhp, dmg: f.dmg, camp: f.camp })),
    // Een aanval die bezig is (geen kampbewakers, geen soldaten van rivalen: die bewaart saveRivals)
    raiders: G.foes
      .filter(f => !f.camp && !f.rival && !f.dead && !f.retreat)
      .map(f => ({
        type: f.type,
        x: f.x,
        y: f.y,
        hp: f.hp,
        mhp: f.mhp,
        dmg: f.dmg,
        boss: f.boss,
        pl: f.pl,
        role: f.role,
        band: f.band,
        loot: f.loot || undefined,
        plan: f.plan,
        home: [f.hx, f.hy], // waar hij vandaan kwam
      })),
    rivals: saveRivals(), // rivalen met hun gebouwen en soldaten (zie game/rivals.ts)
    cam: view ?? undefined,
    cv: 2,
  });
}
/** Een dorp in de opslag. */
interface SavedTown {
  g: Partial<GameState>;
  bs: (Pick<
    Building,
    'id' | 'type' | 'x' | 'y' | 'hp' | 'done' | 'prog' | 'bt' | 'on' | 'q' | 'rally' | 'pick'
  > & {
    lvl: number;
    /** 1: dit gebouw hoeft geen weg (zie Building.roadFree). */
    rf?: number;
    /** Welvaart van een huis (zie Building.grade). Ontbreekt bij oudere opslag: dan meteen de goede trede. */
    gr?: number;
    /** Klokje van de welvaart, in hele seconden. */
    grt?: number;
  })[];
  /** Opslag van vóór de groepen heeft geen id bij dorpelingen, en van vóór de veteranen geen kills. */
  vs: {
    x: number;
    y: number;
    name: string;
    job: string;
    hp: number;
    id?: number;
    in?: number;
    er?: Errand[];
  }[];
  us: {
    k: string;
    x: number;
    y: number;
    hp: number;
    st?: Stance;
    id?: number;
    kills?: number;
    form?: Formation;
    in?: number;
  }[];
}
/** Een speler in de opslag: wie het is, en (behalve bij de eerste) zijn dorp. */
interface SavedPlayer extends PlayerSetup, Partial<SavedTown> {
  home: GameState['home'];
  over: boolean;
  rebuild: GameState['rebuild'];
}
/** Wat er in localStorage staat (opslagformaat v4). */
interface SaveData extends SavedTown {
  v: number;
  size: number;
  ages?: number;
  seed: number;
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
  /** Alleen als er meer mensen meedoen. */
  players?: SavedPlayer[];
  camps: Pick<Camp, 'id' | 'x' | 'y' | 'tier' | 'hp' | 'mhp' | 'alive' | 'grown' | 'day'>[];
  /** dmg ontbreekt in opslagen van vóór november 2026: dan rekenen we hem uit het kampniveau. */
  guards: { type: number; x: number; y: number; hp: number; mhp: number; dmg?: number; camp: number }[];
  /** Aanvallers die onderweg waren (ontbreekt in oudere opslag). */
  raiders?: (Pick<Foe, 'type' | 'x' | 'y' | 'hp' | 'mhp' | 'dmg'> &
    Partial<Pick<Foe, 'boss' | 'pl' | 'role' | 'band' | 'loot' | 'plan'>> & { home?: Tile })[];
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
  if (s.players && !(Array.isArray(s.players) && s.players.length > 1)) return 'spelers kloppen niet';
  for (const town of townsIn(s)) {
    if (!town.g || !Array.isArray(town.bs) || !Array.isArray(town.vs) || !Array.isArray(town.us))
      return 'dorp van een speler ontbreekt';
    for (const o of town.bs)
      if (!o || typeof o.x !== 'number' || typeof o.y !== 'number') return 'gebouw zonder plek';
  }
  return '';
}
/** De dorpen in deze opslag, op volgorde van de spelers. (Het eerste staat los in de opslag.) */
const townsIn = (s: SaveData): SavedTown[] => [
  s,
  ...((s.players?.slice(1) as SavedTown[] | undefined) || []),
];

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
  // Eerst de kaartgrootte van deze opslag: de spelstand en de wereld hieronder hangen ervan af
  setMapSize(s.size);
  // De keuzes van het nieuw-spelscherm. Opslag van daarvóór: volk en moeilijkheid uit het spel, de rest standaard
  // (een continent, winnen met de sterrenpoort). De kaartsoort is nodig om dezelfde wereld te maken.
  const opts = gameOpts(s.seed, { people: s.g.people, diff: s.g.diff, ...s.g.opts, size: s.size });
  startWith(s.players ? baseGame(s.seed, s.players) : baseState(s.seed));
  genWorld(s.seed, opts.map);
  if (manyPlayers()) placeHomes(s.seed); // samen: bij elk dorp is de grond zo gemaakt dat je er kunt bouwen
  const towns = townsIn(s);
  loadWorld(s, opts);
  asEach(G.players, () => loadPlayer(towns[G.nr].g, s));
  loadMap(s);
  asEach(G.players, () => loadTown(towns[G.nr]));
  loadFoes(s);
  // Rivalen: opslag van daarvóór heeft er geen. Het gekozen aantal is wat er in het spel zit.
  loadRivals(s.rivals);
  G.opts.rivals = G.rivals.length;
  // Wereldwonderen: wie welk wonder heeft, volgt uit de gebouwen die er nu weer staan
  refreshWonders();
  // Wegen zijn geladen: het net opnieuw uitrekenen. Een opslag van vóór de wegen krijgt gratis paden.
  markRoadsChanged();
  const oldTown = !s.rn;
  if (oldTown) migrateOldTown();
  asEach(G.players, () => {
    // Een openstaand bericht (handelaar of rivaal) blijft staan: anders ontliep je een eis door te laden
    G.offer = cleanOffer(towns[G.nr].g.offer);
    // Laadde de poort op, maar staat hij er niet meer? Dan is die lading weg (zoals bij een verwoeste poort)
    const gateStands = G.bs.some(b => b.type === 'stargate' && b.done);
    if (G.finale && !G.finale.done && !gateStands) resetCharge(G.finale);
    worldReady(false);
  });
  if (oldTown) note('Nieuw: gebouwen werken pas goed aan een weg. Je dorp kreeg gratis paden.', 'good');
  return { view: savedView(s) };
}

/** Wat iedereen deelt: de tijd, het weer, de regels van dit spel en wat er nog komt. */
function loadWorld({ g }: SaveData, opts: GameOpts): void {
  for (const k of WORLD_KEYS) if (g[k] !== undefined) Object.assign(G, { [k]: g[k] });
  G.opts = opts;
  // Uitdaging en spelregels: opslag van daarvóór (of een uitdaging die niet meer bestaat) is een gewoon spel.
  // Dit moet vóór het terugzetten van soldaten: spelregels kunnen hun levens veranderen.
  G.scenario = cleanScenarioState(g.scenario);
  G.mods = cleanMods(g.mods);
  G.diff = cleanDiff(G.diff);
  // Teruggroei, aanvallers in de wachtrij en meteoriet: oudere opslag heeft ze niet
  G.regrow = Array.isArray(g.regrow) ? g.regrow.filter(r => r && Number.isFinite(r.i)) : [];
  G.spawnQ = Array.isArray(g.spawnQ) ? g.spawnQ.filter(q => q && FOES[q.type]) : [];
  G.meteor = g.meteor && typeof g.meteor === 'object' ? g.meteor : null;
  G.starMeteor = !!g.starMeteor;
}

/** Alles van een speler behalve zijn dorp, netjes gemaakt: oude opslag mist van alles. */
function loadPlayer(g: Partial<GameState>, s: SaveData): void {
  const me = s.players?.[G.nr];
  if (me) {
    G.home = me.home;
    G.over = !!me.over;
    G.rebuild = me.rebuild || null;
  }
  for (const k of PLAYER_KEYS) if (g[k] !== undefined) Object.assign(G, { [k]: g[k] });
  // Al gewonnen in opslag van vóór de keuze: dat was altijd met de sterrenpoort. Een uitdaging wint met haar doel.
  const knownVictory = !!g.wonBy && (!!VICTORY[g.wonBy] || g.wonBy === 'lastteam');
  const wonChallenge = g.wonBy === 'scenario' && !!G.scenario;
  // In beide gevallen staat er een sleutel in g.wonBy
  const wonBy = knownVictory || wonChallenge ? g.wonBy! : 'stargate';
  G.wonBy = G.won ? wonBy : '';
  // Opslag van vóór de negen tijdperken: zet oude tijdperk- en vijandnummers om
  const fromOld = s.ages !== 9;
  if (fromOld) G.age = OLD_AGE[G.age] ?? G.age;
  G.groups = cleanGroups(g.groups); // groep 1 tot 5; opslag zonder groepen begint zonder
  // Zegeningen: opslag van vóór de zegeningen mag er meteen één kiezen.
  // Dit moet vóór het terugzetten van soldaten, want die krijgen hun levens mede door zegeningen.
  if (!Array.isArray(g.blessings)) {
    G.blessings = [];
    G.blessingQueue = [{ age: G.age, at: 0 }];
  }
  G.blessings = G.blessings.filter(k => BLESSING[k]); // zegeningen die niet meer bestaan vallen weg
  // Gebeurtenissen: tijdelijke bonussen, vervolgen en het open kaartje. Ook vóór de soldaten (levens).
  G.buffs = cleanBuffs(g.buffs);
  // Opslag van vóór de tijdelijke bonussen: een lopend oogstfeest wordt er gewoon één
  // (buff.work is dan de speltijd waarop het feest ophoudt)
  if (g.buff && g.buff.work! > G.t)
    G.buffs.push({
      k: 'feast',
      n: 'Oogstfeest',
      g: '⚘',
      d: 'Al het verzamelwerk 25% sneller',
      bonus: { 'gather.all': 0.25 },
      until: g.buff.work!,
    });
  G.followups = cleanFollowups(g.followups);
  G.eventsSeen = cleanEventsSeen(g.eventsSeen);
  G.event = cleanActiveEvent(g.event);
  // Wereldwonderen (ook vóór de soldaten: het Colosseum geeft levens). Opslag van daarvóór: geen wonderen,
  // en de handelaar van het Oost-Indisch Huis is nog niet geweest. Na de gebouwen kijken we het nog na.
  G.wonders = cleanWonders(g.wonders);
  // Number.isInteger geeft alleen true bij een heel getal: dan is traderDay er zeker
  G.traderDay = Number.isInteger(g.traderDay) ? g.traderDay! : 0;
  // De finale en de kampioen die nog komt. Opslag van daarvóór: geen finale en geen kampioen.
  // (Een kampioen die in het veld stond, komt terug met de volgende aanval: aanvallers worden niet bewaard.)
  G.finale = cleanFinale(g.finale);
  G.boss = cleanPendingBoss(g.boss);
  // Volk: opslag van vóór de volken (of met een volk dat niet meer bestaat) speelt als Friezen
  if (!PEOPLE[G.people]) G.people = DEFAULT_PEOPLE;
  if (!Array.isArray(G.blessingQueue)) G.blessingQueue = [];
  // Grondstoffen die toen nog niet bestonden (buskruit, sterrenmetaal, ...) beginnen op 0;
  // anders telt 'undefined' als genoeg en wordt de voorraad NaN
  for (const k of RKEYS) if (!Number.isFinite(G.res[k])) G.res[k] = 0;
  // De grafiek-geschiedenis had toen minder kolommen: begin die opnieuw
  G.hist = fromOld ? [] : G.hist || [];
  G.offer = null; // komt na de rivalen terug (zie cleanOffer)
  G.stats = Object.assign(baseState(0).stats, g.stats);
  // Prestaties en score: opslag van vóór het profiel begint zonder (het spel telt dan nog mee)
  G.achieved = Array.isArray(g.achieved) ? g.achieved.filter(k => ACHIEVEMENT[k]) : [];
  G.result = g.result || null;
  G.countedAsPlayed = !!g.countedAsPlayed;
  G.log = g.log || [];
  G.toolLvl = g.toolLvl || 0;
  G.armsLvl = g.armsLvl || 0;
  G.tech = G.tech || {};
  if (G.research && !TK[G.research.k]) G.research = null; // onderzoek dat niet meer bestaat
  G.training = !!g.training;
  G.trainT = num(g.trainT, 0);
  G.bell = !!g.bell;
  G.raidFrom = Array.isArray(g.raidFrom) ? g.raidFrom : [];
  // Opslag van vóór deze teller: stond de vredige modus aan (of speel je Vredig), dan telt dat als gebruikt
  if (G.peaceful || G.diff === 0) G.stats.peaceUsed = true;
}

/** De kaart zoals hij was: wegen, grondstoffen en hoeveel er nog ligt. */
function loadMap(s: SaveData): void {
  const packed = s.pack === 1;
  if (s.road) road.set(unpackArray(s.road, road.length, packed));
  node.set(unpackArray(s.node, node.length, packed));
  amt.set(new Uint16Array(unpackArray(s.amt, amt.length * 2, packed).buffer));
  buildLists();
  bById.clear(); // de gebouwen komen hierna terug (zie loadTown)
}

/** Zet de gebouwen, dorpelingen en soldaten van een speler terug. Wat niet meer bestaat, slaan we over. */
function loadTown(town: SavedTown): void {
  for (const { rf, gr, grt, ...o } of town.bs) {
    const d = B[o.type];
    if (!d) continue;
    const b: Building = {
      ...o,
      roadFree: !!rf,
      // Een huis uit een oude opslag (-1) krijgt meteen zijn welvaart, zodat een oude stad niet krimpt
      grade: typeof gr === 'number' ? gr : o.done && d.pop ? -1 : undefined,
      gradeT: grt || 0,
      kind: 'b',
      owner: G.nr,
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
  for (const o of town.vs) {
    if (!o || typeof o.x !== 'number') continue;
    const v = spawnVillager(o.x, o.y);
    v.name = o.name;
    v.job = o.job;
    v.hp = o.hp;
    if (o.id) v.id = o.id; // opslag van daarvóór: een nieuw nummer (de groep raakt die dorpeling dan kwijt)
    if (o.in && bById.has(o.in)) {
      v.shelter = o.in;
      v.post = v.hidden = true;
      v.state = 'shelter';
    }
    if (Array.isArray(o.er)) restoreErrands(v, o.er);
  }
  for (const o of town.us) {
    if (!UNITS[o.k]) continue;
    const u = spawnUnit(o.k, o.x, o.y);
    restoreKills(u, o.kills); // opslag van vóór de veteranen: 0 overwinningen
    u.hp = Math.min(o.hp, u.mhp);
    u.stance = o.st || 'guard';
    if (o.form && o.form in FORMATIONS) u.form = o.form;
    if (o.id) u.id = o.id;
    if (o.in && bById.has(o.in)) {
      u.tower = o.in;
      u.hidden = true;
    }
  }
}

/** De kampen met hun bewakers, en een aanval die bezig was. */
function loadFoes(s: SaveData): void {
  const fromOld = s.ages !== 9;
  G.camps = s.camps.filter(c => c && typeof c.x === 'number').map(c => ({ ...c, kind: 'c' as const }));
  for (const o of s.guards) {
    const c = G.camps.find(c => c.id === o.camp);
    if (!c || !FOES[o.type]) continue;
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
    if (o.role && o.role in ROLES) f.role = o.role;
    giveRole(f); // (eerst zijn rol: zijn levens en kracht hieronder staan al in de opslag)
    f.hp = num(o.hp, f.hp);
    f.mhp = num(o.mhp, f.mhp);
    f.dmg = num(o.dmg, f.dmg);
    f.pl = G.players[o.pl ?? 0] ? (o.pl ?? 0) : 0;
    if (o.boss) f.boss = o.boss;
    f.band = o.band;
    f.loot = o.loot ?? null;
    if (o.home) [f.hx, f.hy] = o.home;
    if (o.plan === 'gather') f.plan = 'gather';
    if (o.plan === 'flee') runAway(f);
    f.aggro = true;
  }
}
/** Waar de camera stond. Heel oude opslag (cv is dan geen 2) bewaarde die plek nog in schermpunten. */
function savedView(s: SaveData): SavedView | null {
  if (!s.cam) return null;
  const { x, y, z = 1 } = s.cam;
  if (s.cv === 2) return { x, y, z };
  const tileX = (x / TW + y / TH) / 2,
    tileY = (y / TH - x / TW) / 2,
    onMap = tileX >= 0 && tileX <= W && tileY >= 0 && tileY <= H;
  return onMap ? { x: tileX, y: tileY, z } : { x: G.home.x, y: G.home.y, z };
}
/** De wereld staat klaar (net gemaakt of geladen): alles uitrekenen, en dan mag het scherm hem tonen. */
export function worldReady(fresh: boolean): void {
  computeCaches();
  settleLoadedGrades(); // huizen uit een oude opslag: welvaart pas na weg, bereik en sfeer (zie game/houses.ts)
  computeAvail();
  out.worldReady(fresh);
}
