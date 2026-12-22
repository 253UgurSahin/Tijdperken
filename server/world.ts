// Eén wereld op de server. Hij draait in een eigen draad: zo heeft elk spel zijn eigen spelregels en kaart in het
// geheugen, en merkt het ene spel niets van het andere. Hij rekent dertig keer per seconde, en vertelt de spelers
// tien keer per seconde wat er veranderde (zie src/net/mirror.ts).
import { parentPort, workerData } from 'node:worker_threads';
import { checkCommand } from '../src/game/commands/shapes';
import { runCommand } from '../src/game/commands';
import { asPlayer } from '../src/game/players';
import { loadGame, serialize } from '../src/game/save';
import { SIGNAL_NAMES, connectSignals, type Signals } from '../src/game/signals';
import { G, newGame } from '../src/game/state';
import { update } from '../src/game/update';
import { packFrame, packPlaces, type Place } from '../src/net/frame';
import { Mirror, OwnMirror, type News, type OwnNews } from '../src/net/mirror';
import type { FromWorld, ToWorld, WorldJob } from './talk';

const STEP = 1 / 30;
// Zoveel seconden tussen twee berichten aan de spelers
const NEWS_EVERY = 0.1;
// Raakt de server achter (drukke computer), dan haalt hij per keer hooguit zoveel stappen in
const MOST_STEPS = 16;

const server = parentPort!;
const tell = (message: FromWorld): void => server.postMessage(message);

/** Een speler die nu meekijkt: waar zijn camera staat, en welke seinen nog naar hem toe moeten. */
interface Viewer {
  mirror: OwnMirror;
  look: { x: number; y: number; r: number };
  signals: unknown[][];
  /** Wanneer een geluid voor het laatst klonk (speltijd): niet honderd keer hetzelfde tegelijk. */
  heard: Map<string, number>;
  tips: Set<string>;
}
const viewers = new Map<number, Viewer>();
/** Wie net binnenkwam: die krijgt na het volgende bericht eerst de hele wereld. */
const arriving = new Set<number>();

// ---- Seinen van de spelregels: klaarleggen voor wie ze aangaan ----

// Zoveel kleine effecten (vonken, geluiden) krijgt een speler hooguit per bericht
const MOST_EFFECTS = 40;
// Hakken tekent en laat je browser zelf horen (zie tickReplica in src/net/replica.ts)
const BROWSER_DOES = new Set<unknown>(['chips', 'chop']);
const PLACED = new Set<keyof Signals>(['soundAt', 'effect', 'shot']);

function heardJustNow(viewer: Viewer, name: string, gap: number): boolean {
  const now = performance.now() / 1000,
    before = viewer.heard.get(name) ?? -1;
  if (now - before < gap) return true;
  viewer.heard.set(name, now);
  return false;
}

/** Een sein voor de speler van wie de regels nu bezig zijn. */
function forPlayer(name: keyof Signals, args: unknown[]): void {
  const viewer = viewers.get(G.nr);
  if (!viewer) return;
  if (name === 'sound' && heardJustNow(viewer, String(args[0]), Number(args[1]))) return;
  if (name === 'tip') {
    const key = String(args[0]);
    if (viewer.tips.has(key)) return;
    viewer.tips.add(key);
  }
  viewer.signals.push([name, ...args]);
}

/** Een sein op een plek in de wereld: voor iedereen die daar kijkt. */
function forLookers(name: keyof Signals, args: unknown[]): void {
  if (BROWSER_DOES.has(args[0])) return;
  const [x, y] = (name === 'shot' ? args.slice(2, 4) : args.slice(1, 3)) as number[];
  for (const viewer of viewers.values()) {
    const { look } = viewer;
    if (Math.hypot(x - look.x, y - look.y) > look.r || viewer.signals.length > MOST_EFFECTS) continue;
    if (name === 'soundAt' && heardJustNow(viewer, String(args[0]), Number(args[3]))) continue;
    viewer.signals.push([name, ...args]);
  }
}

function connect(): void {
  const receiver: Record<string, (...args: unknown[]) => void> = {};
  for (const name of SIGNAL_NAMES) {
    if (name === 'worldReady') continue;
    receiver[name] = (...args) => (PLACED.has(name) ? forLookers(name, args) : forPlayer(name, args));
  }
  connectSignals(receiver as Partial<Signals>);
}

// ---- Berichten naar de spelers ----

/** Een plaats of kleur heeft geen twintig cijfers achter de komma nodig. */
const short = (_key: string, value: unknown): unknown =>
  typeof value === 'number' && !Number.isInteger(value) ? Math.round(value * 1000) / 1000 : value;

/** Eén bericht voor speler `nr`: wat er in de wereld veranderde, en wat er alleen voor hem is. */
function sendFrame(nr: number, viewer: Viewer, worldText: string, places: Uint16Array): void {
  const own: OwnNews & { x?: unknown[][] } = viewer.mirror.news();
  if (viewer.signals.length) own.x = viewer.signals.splice(0);
  const text = `{"w":${worldText},"m":${JSON.stringify(own, short)}}`;
  tell({ is: 'frame', nr, bytes: packFrame(text, places) });
}

let mirror: Mirror;
const forLine = (news: News, places: Place[]) => ({
  text: JSON.stringify(news, short),
  packed: packPlaces(places),
});

function sendNews(): void {
  const { news, places } = mirror.news();
  news.a = Math.round(performance.now());
  const now = forLine(news, places);
  for (const [nr, viewer] of viewers) if (!arriving.has(nr)) sendFrame(nr, viewer, now.text, now.packed);
  if (!arriving.size) return;
  // Wie net binnenkomt, krijgt eerst de kaart en alles wat de anderen al weten
  const all = mirror.everything();
  all.news.a = news.a;
  const everything = forLine(all.news, all.places),
    world = mirror.start();
  for (const nr of arriving) {
    const viewer = viewers.get(nr);
    if (!viewer) continue;
    tell({ is: 'start', nr, world });
    sendFrame(nr, viewer, everything.text, everything.packed);
  }
  arriving.clear();
}

// ---- Berichten van de spelers ----

server.on('message', (message: ToWorld) => {
  if (message.do === 'save') {
    tell({ is: 'save', text: serialize(), day: G.day, age: G.players[0].age });
    return;
  }
  const player = G.players[message.nr];
  if (!player) return;
  const viewer = viewers.get(message.nr);
  if (message.do === 'come') {
    player.name = message.name; // (wie een plek overneemt, brengt zijn eigen naam mee)
    viewers.set(message.nr, {
      mirror: new OwnMirror(player),
      look: { x: player.home.x, y: player.home.y, r: 40 },
      signals: [],
      heard: new Map(),
      tips: viewer?.tips ?? new Set(),
    });
    arriving.add(message.nr);
  } else if (message.do === 'go') viewers.delete(message.nr);
  else if (message.do === 'look' && viewer)
    viewer.look = { x: message.x, y: message.y, r: Math.min(80, message.r) };
  else if (message.do === 'command') {
    const command = checkCommand(message.command);
    if (command && !player.over) safely(() => asPlayer(player, () => runCommand(command)));
  }
});

// ---- De klok ----

let troubles = 0;
/** Gaat er iets mis in de regels, dan melden we dat, maar loopt het spel door. */
function safely(run: () => void): void {
  try {
    run();
  } catch (e) {
    troubles++;
    if (troubles <= 20)
      tell({ is: 'trouble', text: e instanceof Error ? (e.stack ?? e.message) : String(e) });
  }
}

let last = performance.now(),
  owed = 0,
  sinceNews = 0;
function tick(): void {
  const now = performance.now(),
    passed = Math.min(0.5, (now - last) / 1000);
  last = now;
  // Is er niemand, dan staat de tijd stil
  if (viewers.size) owed += passed * G.speed;
  for (let n = 0; owed >= STEP && n < MOST_STEPS; n++) {
    owed -= STEP;
    safely(() => update(STEP));
  }
  if (owed > STEP * 4) owed = 0;
  sinceNews += passed;
  if (sinceNews < NEWS_EVERY) return;
  sinceNews = Math.min(sinceNews - NEWS_EVERY, NEWS_EVERY);
  if (viewers.size) safely(sendNews);
}

function begin({ fresh, saved, raids }: WorldJob): void {
  connect();
  if (saved) {
    if (!loadGame(saved)) throw new Error('Dit bewaarde spel is niet te laden.');
  } else {
    newGame(fresh ?? {});
    if (!raids) G.peaceful = true;
  }
  G.speed = 1;
  mirror = new Mirror();
  mirror.news();
  setInterval(tick, 16);
}
begin(workerData as WorldJob);
