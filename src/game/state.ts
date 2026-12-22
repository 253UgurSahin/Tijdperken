// De spelstand (G): alles wat er nu in de wereld is. Ook een nieuw spel starten.
import type {
  Building,
  Camp,
  GameOpts,
  GameState,
  NewGameOptions,
  PlayerSetup,
  PlayerState,
  WorldState,
} from '../types';
import { CN, CX, CY, TAU, W, setMapSize } from '../config';
import { FIRST_BLESSING_AT } from '../data/blessings';
import { cleanDiff, difficulty } from '../data/difficulty';
import { NORMAL_SIZE, cleanMap, cleanMapSize } from '../data/maps';
import { cleanMods } from '../data/modifiers';
import { PLACES } from '../data/names';
import { NODES } from '../data/nodes';
import { DEFAULT_PEOPLE, PEOPLE } from '../data/peoples';
import { RKEYS } from '../data/resources';
import { cleanScenarioState, goalInSentence, scenarioDef, startOptions } from '../data/scenarios';
import type { ScenarioDef } from '../data/scenarios';
import { PLAYER_COLOURS } from '../data/players';
import { cleanRivalCount } from '../data/rivals';
import { cleanVictories } from '../data/victories';
import { placeBuilding, spawnFoe, spawnVillager } from './entities';
import { hasRule } from './mods';
import { asEach, joinWorld, startWith } from './players';
import { setupRivals } from './rivals';
import { layStartRoads } from './roads';
import { worldReady } from './save';
import { note } from './signals';
import { dist } from '../util/math';
import { mulberry32 } from '../util/random';
import { codeFromSeed, randomSeed } from '../util/seedcode';
import type { Home } from '../world/homes';
import { amt, buildLists, genWorld, inb, makeHomes, node, passable } from '../world/world';

/** Het lopende spel, zoals de speler het ziet die nu aan de beurt is (zie game/players.ts). */
export let G!: GameState;
/** Gebouwen op id, van alle spelers. */
export const bById = new Map<number, Building>();

/** Een lege wereld, nog zonder spelers. */
function baseWorld(seed: number): WorldState {
  return {
    seed,
    players: [],
    t: 0,
    clock: 7,
    day: 1,
    speed: 1,
    foes: [],
    proj: [],
    fx: [],
    regrow: [],
    camps: [],
    spawnQ: [],
    nid: 1,
    rain: 0,
    diff: 1,
    peaceful: false,
    opts: gameOpts(seed), // de keuzes van het nieuw-spelscherm (zie gameOpts hieronder)
    scenario: null, // de uitdaging van dit spel, of null (zie cleanScenarioState in data/scenarios.ts)
    mods: [], // spelregels van een uitdaging (sleutels uit data/modifiers.ts); het bonusregister telt ze mee
    rivals: [], // rivaliserende beschavingen (zie game/rivals.ts)
  };
}

/** Een speler die nog niets heeft. */
function basePlayer(nr: number, setup: PlayerSetup): PlayerState {
  const own: PlayerState = {
    nr,
    name: setup.name,
    team: setup.team,
    colour: setup.colour,
    home: { x: CX, y: CY },
    age: 0,
    res: {},
    unl: new Array(CN * CN).fill(0),
    bs: [],
    vs: [],
    us: [],
    log: [],
    raids: 0,
    tools: 1,
    carryCap: 10,
    autoTrain: true,
    trainQ: 0,
    toolLvl: 0,
    armsLvl: 0,
    groups: {},
    hist: [],
    offer: null,
    stance: 'guard',
    tech: {},
    research: null,
    people: PEOPLE[setup.people] ? setup.people : DEFAULT_PEOPLE, // je volk (sleutel uit data/peoples.ts)
    blessings: [], // gekozen zegeningen (sleutels uit data/blessings.ts)
    blessingQueue: [], // zegeningen die je nog mag kiezen, zie game/blessings.ts
    forceRaid: 0,
    // Gebeurtenissen (zie game/events.ts en data/events.ts)
    event: null, // het kaartje dat nu openstaat, of null
    lastEvent: 0, // speltijd van de laatste gebeurtenis
    buffs: [], // tijdelijke bonussen uit gebeurtenissen: { k, n, g, l, d, bonus, until }
    followups: [], // vervolgen die nog komen: { k, day, from }
    eventsSeen: [], // sleutels van de gebeurtenissen die al geweest zijn (de laatste 60)
    training: false,
    trainT: 0,
    won: false,
    wonBy: '', // waarmee je won (sleutel uit data/victories.ts), of leeg
    over: false,
    rebuild: null, // samen spelen: je bondgenoten bouwen je gevallen stamhuis weer op (zie game/fall.ts)
    bought: 0,
    hungry: false,
    // Tellers voor doelen, prestaties en de score
    stats: {
      gathered: 0,
      killed: 0,
      born: 0,
      camps: 0,
      trained: 0,
      knight: 0,
      walls: 0, // muren en poorten gebouwd
      survived: 0, // aanvallen doorstaan
      raidDay: 0, // de dag waarop de laatste aanval echt begon
      meteors: 0, // meteorieten ingeslagen
      rivals: 0, // rivalen verslagen
      wondersBuilt: 0, // wereldwonderen die jij afmaakte
      wonderRaces: 0, // wonderen die je afmaakte terwijl een rivaal hetzelfde wonder bouwde
      wondersTaken: 0, // wonderen die je veroverde door een rivaal te verslaan
      bosses: 0, // kampioenen verslagen (zie game/bosses.ts)
      alliances: 0, // bondgenootschappen gesloten (zie game/diplomacy.ts)
      treaties: 0, // handelsverdragen gesloten
      traded: 0, // grondstoffen ontvangen via handelsverdragen
      lost: 0, // dorpelingen en gebouwen (geen muren) die je kwijtraakte, voor de medailles van uitdagingen
      peaceUsed: false, // stond de vredige modus ooit aan in dit spel? (dan telt de score half)
    },
    achieved: [], // prestaties die je in dít spel voor het eerst haalde
    result: null, // de eindscore, zodra het spel gewonnen of verloren is (zie ui/results.ts)
    countedAsPlayed: false, // telt dit spel al mee bij "gespeeld" in je profiel?
    practice: false, // je allereerste spel: de eerste aanval is dan een oefening (zie isPracticeRaid)
    wonders: {}, // wie welk wereldwonder heeft: { pyramid: { by: 'you', day: 12 } } (zie data/wonders.ts)
    traderDay: 0, // de dag waarop de handelaar van het Oost-Indisch Huis voor het laatst kwam
    finale: null, // de sterrenpoort die oplaadt, of null zolang hij nog nooit af was (zie data/finale.ts)
    boss: null, // de kampioen die de volgende aanval leidt: { age }, of null (zie game/bosses.ts)
  };
  for (const k of RKEYS) own.res[k] = 0;
  return own;
}

/** Een leeg spel met deze spelers. Geeft de eerste speler terug. */
export function baseGame(seed: number, setups: PlayerSetup[]): GameState {
  const world = baseWorld(seed);
  // De teams krijgen hier de nummers 0, 1, 2, ...: rivalen houden per team bij wat ze ervan vinden
  const teams = [...new Set(setups.map(setup => setup.team))].sort((a, b) => a - b);
  world.players = setups.map((setup, nr) =>
    joinWorld(basePlayer(nr, { ...setup, team: teams.indexOf(setup.team) }), world),
  );
  return world.players[0];
}

/** Wie je bent als je alleen speelt: de enige speler. */
const soloSetup = (people = DEFAULT_PEOPLE): PlayerSetup => ({
  name: '',
  people,
  team: 0,
  colour: PLAYER_COLOURS[0].hex,
});

/** Een leeg spel voor één speler (bij het laden van een spel). */
export const baseState = (seed: number): GameState => baseGame(seed, [soloSetup()]);

/**
 * De keuzes voor een wereld, netjes gemaakt: wat ontbreekt of niet (meer) bestaat, wordt de standaard.
 * people: volk · diff: moeilijkheid · map: kaartsoort · seedCode: zaadcode · victories: manieren om te winnen
 * rivals: aantal rivalen (zonder keuze 0: zo hebben oude opslag en uitdagingen geen rivalen)
 * size: kaartgrootte (zonder keuze de gewone grootte, zoals oude opslag en uitdagingen)
 */
export function gameOpts(seed: number, o: Partial<GameOpts> = {}): GameOpts {
  const rivals = cleanRivalCount(o.rivals);
  return {
    people: o.people && PEOPLE[o.people] ? o.people : DEFAULT_PEOPLE,
    diff: cleanDiff(o.diff),
    map: cleanMap(o.map),
    seedCode: codeFromSeed(seed),
    victories: cleanVictories(o.victories, rivals),
    rivals,
    size: cleanMapSize(o.size),
  };
}

/**
 * Begin een nieuwe wereld. `o` zijn de keuzes van het nieuw-spelscherm: { seed, people, diff, map, size, victories }.
 * Zonder seed komt er een willekeurige wereld. Met `players` spelen er meer mensen mee, elk met een eigen dorp.
 * Een uitdaging: { scenario: { k, date }, people }. De uitdaging bepaalt dan zelf de wereld, de regels en het
 * begin (zie data/scenarios.ts); `people` geldt alleen als de uitdaging geen vast volk heeft.
 */
export function newGame(o: NewGameOptions = {}): void {
  const challenge = scenarioDef(o.scenario);
  if (challenge) o = { ...o, ...startOptions(challenge, o.people) };
  // Number.isInteger geeft alleen true bij een heel getal: dan is o.seed er zeker
  const seed = Number.isInteger(o.seed) && o.seed! >= 0 ? o.seed! : randomSeed();
  const opts = gameOpts(seed, o);
  const setups = o.players?.length ? o.players : [soloSetup(opts.people)];
  // Eerst de kaartgrootte: de spelstand en de wereld hieronder hangen ervan af
  setMapSize(opts.size);
  startWith(baseGame(seed, setups));
  G.opts = opts;
  // Uitdaging en spelregels meteen zetten: hun bonussen tellen mee voor alles wat hieronder gebouwd wordt
  G.scenario = cleanScenarioState(o.scenario);
  G.mods = cleanMods(o.mods);
  G.diff = G.opts.diff;
  G.peaceful = difficulty(G.diff).peaceful;
  genWorld(seed, G.opts.map);
  const homes = placeHomes(seed);
  if (hasRule('poorSoil')) thinOutNodes();
  buildLists();
  bById.clear();
  asEach(G.players, () => settle(homes[G.nr], challenge));
  genCamps(seed);
  // Rivalen ver weg op de kaart (een uitdaging heeft er geen: die kiest niets bij "rivals")
  setupRivals(G.opts.rivals, seed);
  // Paste er minder op de kaart dan gekozen (heel weinig land), dan telt wat er echt is
  if (G.rivals.length < G.opts.rivals) {
    G.opts.rivals = G.rivals.length;
    G.opts.victories = cleanVictories(G.opts.victories, G.rivals.length);
  }
  asEach(G.players, () => {
    note(`Je stam vestigt zich in ${placeName()}.`);
    if (challenge) note(`Uitdaging: ${challenge.n}. Doel: ${goalInSentence(challenge.goal)}.`, 'age');
    worldReady(true);
  });
}

/** Waar iedereen begint. Alleen: in het midden van de kaart. Samen: verspreid, met teamgenoten naast elkaar. */
export function placeHomes(seed: number): Home[] {
  if (G.players.length === 1)
    return [
      {
        x: CX,
        y: CY,
        chunks: [
          (CN / 2 - 1) * CN + CN / 2 - 1,
          (CN / 2 - 1) * CN + CN / 2,
          (CN / 2) * CN + CN / 2 - 1,
          (CN / 2) * CN + CN / 2,
        ],
      },
    ];
  return makeHomes(
    seed,
    G.players.map(p => p.team),
  );
}

/** De speler die aan de beurt is begint zijn dorp: een stamhuis, paden, dorpelingen en de eerste voorraad. */
function settle(home: Home, challenge: ScenarioDef | null): void {
  const level = difficulty(G.diff);
  G.home = { x: home.x, y: home.y };
  G.stats.peaceUsed = G.peaceful;
  // Sommige uitdagingen beginnen in een later tijdperk, met werktuigen en wapens die daarbij passen
  G.age = challenge ? challenge.startAge : 0;
  G.toolLvl = G.armsLvl = G.age;
  G.blessingQueue = [{ age: G.age, at: FIRST_BLESSING_AT }];
  Object.assign(G.res, (challenge && challenge.startRes) || level.start);
  // Startvoordeel van je volk: wat extra grondstoffen en soms extra dorpelingen
  const start = PEOPLE[G.people].start || {};
  for (const [r, n] of Object.entries(start.res || {})) G.res[r] += n;
  // Spelregel Rijke start: alles keer drie
  if (hasRule('richStart')) for (const r of RKEYS) G.res[r] *= 3;
  // Je begint met de vier gebieden rond je stamhuis
  for (const chunk of home.chunks) G.unl[chunk] = 1;
  const hall = placeBuilding('townhall', home.x - 1, home.y - 1, true);
  layStartRoads(hall); // gratis paden rond het stamhuis (zie game/roads.ts)
  const extra =
    (start.villagers || 0) + (challenge ? challenge.villagers : 0) + (hasRule('richStart') ? 3 : 0);
  const villagers = 5 + extra;
  for (let k = 0; k < villagers; k++)
    spawnVillager(home.x - 1 + (k % 3) * 0.7, home.y + 1.5 + Math.floor(k / 3) * 0.8);
}
// Spelregel Kale grond: elke boom, struik, rots en ertsader heeft de helft minder (een oliebron niet)
function thinOutNodes(): void {
  for (let i = 0; i < node.length; i++) {
    if (!node[i] || NODES[node[i]].pump) continue;
    amt[i] = Math.max(1, Math.round(amt[i] / 2));
  }
}
/** De naam van je dorp. Samen met anderen heeft elk dorp een andere naam. */
export const placeName = (nr = G.nr): string => PLACES[(G.seed + nr) % PLACES.length];

// Zo ver van een stamhuis (in tegels) begint er nooit een kamp: dat zou oneerlijk dichtbij zijn
const CAMP_FROM_HOME = 30;
// Hoe ver een kamp van je stamhuis ligt, per niveau (op een gewone kaart × 1,7)
const CAMP_RANGES = [
  [22, 28],
  [27, 35],
  [33, 42],
  [39, 48],
  [45, 54],
  [50, 58],
];
// Vijandelijke kampen: zwakke dichtbij, sterke ver weg. Op een gewone kaart twee per niveau.
// Op een grotere kaart staan die op dezelfde afstand van je stam, en komen er verderop extra
// sterke kampen bij: hoe meer extra ruimte, hoe meer kampen.
function genCamps(seed: number): void {
  const R = mulberry32(seed + 77),
    spread = (Math.min(W, NORMAL_SIZE) / 128) * 0.85,
    perTier = W >= 256 ? 2 : 1;
  if (G.players.length > 1) {
    // Samen: elk dorp heeft zijn eigen zwakke kampen; de sterke liggen in het midden, voor wie het eerst durft
    for (const { home } of G.players)
      for (let tier = 0; tier < 3; tier++) placeCamp(R, tier, CAMP_RANGES[tier], spread, spread, home);
    for (let k = 0; k < G.players.length + 2; k++)
      placeCamp(R, 3 + (k % 3), [0, W * 0.24], 1, spread, { x: CX, y: CY });
    return;
  }
  for (let tier = 0; tier < 6; tier++)
    for (let n = 0; n < perTier; n++) placeCamp(R, tier, CAMP_RANGES[tier], spread, spread);
  const extra = Math.round(12 * ((W * W) / (NORMAL_SIZE * NORMAL_SIZE) - 1) * 0.4);
  for (let k = 0; k < extra; k++) placeCamp(R, 4 + (k % 2), [100, W / 2 - 14], 1, spread);
}
/**
 * Zet één kamp neer op een afstand tussen range[0] en range[1] (keer `scale`) van `from`,
 * op droog land en minstens 14 × `spread` tegels van de andere kampen.
 */
function placeCamp(
  R: () => number,
  tier: number,
  range: number[],
  scale: number,
  spread: number,
  from = G.home,
): void {
  for (let tries = 0; tries < 300; tries++) {
    const a = R() * TAU,
      r = (range[0] + R() * (range[1] - range[0])) * scale;
    const x = Math.round(from.x + Math.cos(a) * r),
      y = Math.round(from.y + Math.sin(a) * r);
    if (!inb(x - 1, y - 1) || !inb(x + 2, y + 2)) continue;
    let ok = true;
    for (let dy = -1; dy <= 2; dy++)
      for (let dx = -1; dx <= 2; dx++) if (!passable((y + dy) * W + x + dx)) ok = false;
    if (!ok || G.camps.some(c => dist(c.x, c.y, x, y) < 14 * spread)) continue;
    if (G.players.some(p => dist(p.home.x, p.home.y, x, y) < CAMP_FROM_HOME)) continue;
    for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) node[(y + dy) * W + x + dx] = 0;
    const camp: Camp = {
      id: G.nid++,
      kind: 'c',
      x,
      y,
      tier,
      hp: 500 * (1 + tier * 1.2),
      mhp: 500 * (1 + tier * 1.2),
      alive: true,
    };
    G.camps.push(camp);
    spawnCampGuards(camp);
    return;
  }
}
function spawnCampGuards(c: Camp): void {
  const n = 3 + c.tier * 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    spawnFoe(
      // Het sterkste kamp heeft ook pantserwagens
      c.tier === 5 && k % 2 ? 6 : c.tier,
      c.x + 1 + Math.cos(a) * 2,
      c.y + 1 + Math.sin(a) * 2,
      1 + c.tier * 0.15,
      c,
    );
  }
}
export function setGame(v: GameState): GameState {
  G = v;
  return v;
}
