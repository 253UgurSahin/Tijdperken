// Samen spelen, aan de kant van de browser: in welk spel zit je, wie doen er mee, en wat zegt iedereen?
// De schermen (ui/lobby.ts en ui/friends.ts) luisteren hiernaar met listen().
import {
  LINE_VERSION,
  type RoomOptions,
  type RoomView,
  type SeatChoice,
  type ToBrowser,
  type ToServer,
} from '../net/messages';
import type { WorldStart } from '../net/mirror';
import { Line } from './line';

/** Een regel in het gesprek. Naam en kleur staan erbij: zo klopt hij ook nog als die speler weggaat. */
export interface Said {
  from: number;
  name: string;
  colour: string;
  text: string;
  /** Alleen voor je team. */
  team: boolean;
  at: number;
}

export const session = {
  room: null as RoomView | null,
  /** Jouw plek in dit spel. */
  you: 0,
  /** Is er nu verbinding? */
  connected: false,
  said: [] as Said[],
};

// ---- Luisteren ----

interface Events {
  /** Er veranderde iets in de wachtkamer, of aan wie er is. */
  room: [];
  said: [line: Said];
  /** De verbinding is er (weer), of viel weg. */
  connected: [yes: boolean];
  /** Het spel is al bezig: kies wie je bent. */
  choose: [seats: { seat: number; name: string }[]];
  /** De wereld komt eraan (of nog een keer, na een korte storing). */
  start: [nr: number, world: WorldStart];
  news: [bytes: ArrayBuffer];
  /** Iemand van je team wijst een plek aan. */
  point: [from: number, x: number, y: number];
  /** Iets lukte niet. */
  refused: [text: string];
  /** Je zit niet meer in dit spel (met de reden, of leeg als je zelf wegging). */
  end: [reason: string];
}
type Listener<K extends keyof Events> = (...args: Events[K]) => void;
const listeners = new Map<keyof Events, Listener<keyof Events>[]>();

export function listen<K extends keyof Events>(kind: K, listener: Listener<K>): void {
  const list = listeners.get(kind) ?? [];
  list.push(listener as Listener<keyof Events>);
  listeners.set(kind, list);
}
function tell<K extends keyof Events>(kind: K, ...args: Events[K]): void {
  for (const listener of listeners.get(kind) ?? []) (listener as Listener<K>)(...args);
}

// ---- Onthouden in deze browser: je naam, en de spellen waar je in zit ----

const NAME_KEY = 'tijdperken-naam',
  GAMES_KEY = 'tijdperken-samen';
/** Een spel waar je aan meedeed. Met het briefje (token) krijg je je eigen plek terug. */
export interface KnownGame {
  code: string;
  token: string;
  names: string[];
  at: number;
  /** Telt dit spel al mee bij "gespeeld" in je profiel? */
  counted?: boolean;
}
function read<T>(key: string, empty: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? empty;
  } catch {
    return empty;
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // (geen opslag in deze browser: dan onthouden we het alleen nu)
  }
}
export const myName = (): string => read(NAME_KEY, '');
export const rememberName = (name: string): void => write(NAME_KEY, name);

// Zoveel spellen onthouden we
const MOST_GAMES = 8;
export const knownGames = (): KnownGame[] => {
  const list = read<KnownGame[]>(GAMES_KEY, []);
  return Array.isArray(list) ? list.filter(game => game && typeof game.code === 'string') : [];
};
function rememberGame(room: RoomView, token: string): void {
  const names = room.seats.map(seat => seat.name),
    games = knownGames(),
    counted = games.find(game => game.code === room.code)?.counted,
    others = games.filter(game => game.code !== room.code);
  write(
    GAMES_KEY,
    [{ code: room.code, token, names, at: Date.now(), counted }, ...others].slice(0, MOST_GAMES),
  );
}
/** Doe je voor het eerst mee aan dit spel? Zo telt het na het verversen van de pagina niet nog een keer mee. */
export function firstTimeInGame(): boolean {
  const games = knownGames(),
    game = games.find(g => g.code === session.room?.code);
  if (!game || game.counted) return !game;
  game.counted = true;
  write(GAMES_KEY, games);
  return true;
}
export function forgetGame(code: string): void {
  write(
    GAMES_KEY,
    knownGames().filter(game => game.code !== code),
  );
}

// ---- De uitnodiging: een link met de code erin ----

const CODE_IN_LINK = 'spel';
/** De code uit de link waarmee je binnenkwam, of leeg. */
export const codeFromLink = (): string =>
  (new URLSearchParams(location.search).get(CODE_IN_LINK) ?? '').toUpperCase().slice(0, 8);
/** De link om vrienden mee uit te nodigen. */
export function inviteLink(code: string): string {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set(CODE_IN_LINK, code);
  return url.href;
}
/** Zet de code in de adresbalk (dan kom je na verversen vanzelf terug), of haal hem weer weg. */
function showInAddress(code: string): void {
  const url = code ? inviteLink(code) : new URL(location.pathname, location.href).href;
  try {
    history.replaceState(null, '', url);
  } catch {
    // (mag niet in elke omgeving; dan blijft het adres zoals het was)
  }
}

// ---- Meedoen en weggaan ----

let line: Line | null = null;

/** Maak een nieuw spel. */
export function createGame(name: string, people: string): void {
  connect({ m: 'create', v: LINE_VERSION, name, people });
}
/** Doe mee met een spel. `seat`: neem de plek over van iemand die er niet is. */
export function joinGame(code: string, name: string, people: string, seat?: number): void {
  const token = knownGames().find(game => game.code === code)?.token;
  connect({ m: 'join', v: LINE_VERSION, code, name, people, token, seat });
}

function connect(first: ToServer): void {
  line?.close();
  Object.assign(session, { room: null, connected: false, said: [] });
  line = new Line(
    () => {
      // Opnieuw verbinden? Dan gaan we terug naar ons eigen plekje
      const { room } = session,
        token = room && knownGames().find(game => game.code === room.code)?.token;
      return room && token ? { m: 'join', v: LINE_VERSION, code: room.code, name: myName(), token } : first;
    },
    { message: hear, news: bytes => tell('news', bytes), connected: lineChanged },
  );
}
function lineChanged(yes: boolean): void {
  session.connected = yes;
  tell('connected', yes);
}

/** Zeg iets tegen de server. */
export function say(message: ToServer): void {
  line?.send(message);
}
export const changeMe = (me: SeatChoice): void => say({ m: 'me', me });
export const changeOptions = (options: Partial<RoomOptions>): void => say({ m: 'options', options });

/** Weg uit dit spel. In een lopend spel blijft je dorp staan: je kunt later terugkomen. */
export function leaveGame(reason = ''): void {
  if (!line) return;
  say({ m: 'leave' });
  // (even wachten met ophangen: anders komt het bericht niet aan)
  const old = line;
  setTimeout(() => old.close(), 200);
  line = null;
  if (session.room && !session.room.started) forgetGame(session.room.code);
  session.room = null;
  session.connected = false;
  showInAddress('');
  tell('end', reason);
}
/** Hoe lang een berichtje heen en terug onderweg is (ms). */
export const lineDelay = (): number => line?.delay ?? 0;

// ---- Wat de server zegt ----

function hear(message: ToBrowser): void {
  switch (message.m) {
    case 'room':
      session.room = message.room;
      session.you = message.you;
      rememberGame(message.room, message.token);
      showInAddress(message.room.code);
      tell('room');
      return;
    case 'choose':
      tell('choose', message.seats);
      return;
    case 'start':
      session.you = message.nr;
      tell('start', message.nr, message.world);
      return;
    case 'chat': {
      const seat = session.room?.seats[message.from];
      const said: Said = {
        from: message.from,
        name: seat?.name ?? '',
        colour: seat?.colour ?? '',
        text: message.text,
        team: message.team,
        at: Date.now(),
      };
      session.said = [...session.said.slice(-99), said];
      tell('said', said);
      return;
    }
    case 'point':
      tell('point', message.from, message.x, message.y);
      return;
    case 'no':
      if (message.gone) leaveGame(message.text);
      else tell('refused', message.text);
      return;
  }
}
