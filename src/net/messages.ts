// De berichten tussen de browser en de server als je samen speelt: de wachtkamer, praten en bevelen.
// (Wat er in de wereld gebeurt, gaat als bytes over de lijn: zie net/frame.ts en net/mirror.ts.)
import { cleanDiff } from '../data/difficulty';
import { MAP_SIZES, NORMAL_SIZE, cleanMap, cleanMapSize } from '../data/maps';
import { DEFAULT_PEOPLE, PEOPLE } from '../data/peoples';
import { MAX_PLAYERS, PLAYER_COLOURS } from '../data/players';
import { MAX_RIVALS, cleanRivalCount } from '../data/rivals';
import { SELECTABLE_VICTORIES } from '../data/victories';
import { cleanCode, codeFromSeed, randomSeed } from '../util/seedcode';
import type { Command } from '../game/commands/shapes';
import type { WorldStart } from './mirror';

/** Browser en server moeten dezelfde versie van deze berichten spreken. Verander je iets, tel er dan één bij op. */
export const LINE_VERSION = 1;

// ---- De wachtkamer ----

/** Hoe jullie spelen: samen tegen de computer, in teams, of ieder voor zich. */
export type RoomMode = 'coop' | 'teams' | 'ffa';
export const ROOM_MODES: RoomMode[] = ['coop', 'teams', 'ffa'];

/** De keuzes voor de wereld, van wie het spel maakte. */
export interface RoomOptions {
  mode: RoomMode;
  map: string;
  /** Kaartgrootte, of 0: past zich aan aan hoeveel jullie met zijn hoeveel zijn. */
  size: number;
  diff: number;
  rivals: number;
  victories: string[];
  /** Komen er 's nachts aanvallers? */
  raids: boolean;
  /** Zaadcode van de wereld. */
  code: string;
}

/** Een plek in de wachtkamer. */
export interface Seat {
  name: string;
  people: string;
  team: number;
  colour: string;
  ready: boolean;
  /** Is deze speler er nu? */
  online: boolean;
}

/** De wachtkamer zoals iedereen hem ziet. */
export interface RoomView {
  code: string;
  seats: Seat[];
  /** De plek van wie de instellingen kiest. */
  host: number;
  options: RoomOptions;
  started: boolean;
}

/** Wat je over jezelf kunt kiezen. */
export type SeatChoice = Partial<Pick<Seat, 'name' | 'people' | 'team' | 'colour' | 'ready'>>;

// ---- Van de browser naar de server ----

export type ToServer =
  /** Maak een nieuw spel. */
  | { m: 'create'; v: number; name: string; people?: string }
  /** Doe mee met een spel. `token`: je was er al. `seat`: neem de plek over van iemand die weg is. */
  | { m: 'join'; v: number; code: string; name: string; people?: string; token?: string; seat?: number }
  | { m: 'me'; me: SeatChoice }
  | { m: 'options'; options: Partial<RoomOptions> }
  | { m: 'kick'; seat: number }
  | { m: 'begin' }
  | { m: 'leave' }
  | { m: 'chat'; text: string; team: boolean }
  /** Wijs een plek aan op de kaart, voor je team. */
  | { m: 'point'; x: number; y: number }
  | { m: 'do'; c: Command }
  /** Waar je kijkt: van daar hoor en zie je de effecten. */
  | { m: 'look'; x: number; y: number; r: number }
  /** Er ging iets mis: stuur alles nog een keer. */
  | { m: 'again' }
  | { m: 'ping'; at: number };

// ---- Van de server naar de browser ----

export type ToBrowser =
  | { m: 'room'; room: RoomView; you: number; token: string }
  /** Het spel is al bezig. Hier zijn de plekken van wie er nu niet is: was jij een van hen? */
  | { m: 'choose'; code: string; seats: { seat: number; name: string }[] }
  /** Het spel begint (of je komt terug): dit is de wereld, en jij bent speler `nr`. */
  | { m: 'start'; nr: number; world: WorldStart }
  | { m: 'chat'; from: number; text: string; team: boolean }
  | { m: 'point'; from: number; x: number; y: number }
  /** Het lukte niet. `gone`: je bent niet (meer) in dit spel. */
  | { m: 'no'; text: string; gone?: boolean }
  | { m: 'ping'; at: number };

// ---- Netjes maken wat er van buiten komt ----

const NAME_LENGTH = 16;
const CHAT_LENGTH = 200;
/** Haal rare tekens weg (regeleinden, onzichtbare tekens) en maak de tekst niet te lang. */
const cleanText = (raw: unknown, longest: number): string =>
  typeof raw === 'string'
    ? raw
        .replace(/[\p{C}\s]+/gu, ' ')
        .trim()
        .slice(0, longest)
    : '';
/** Een naam komt overal in beeld: daarom zonder tekens die in een webpagina iets betekenen. */
export const cleanName = (raw: unknown): string =>
  cleanText(raw, 60)
    .replace(/'/g, '’')
    .replace(/[<>&"`\\]/g, '')
    .trim()
    .slice(0, NAME_LENGTH) || 'Speler';
export const cleanChat = (raw: unknown): string => cleanText(raw, CHAT_LENGTH);

/** Waarmee een nieuw spel begint. */
export const firstOptions = (): RoomOptions => ({
  mode: 'coop',
  map: cleanMap(),
  size: 0,
  diff: 1,
  rivals: 1,
  victories: ['age'],
  raids: true,
  code: codeFromSeed(randomSeed()),
});

/** Deze manieren om te winnen passen bij deze keuzes. (Overleven en Verovering lukken voor alle teams tegelijk.) */
export const victoriesFor = ({ mode, rivals }: Pick<RoomOptions, 'mode' | 'rivals'>) =>
  SELECTABLE_VICTORIES.filter(v => {
    if (mode !== 'coop' && (v.k === 'survive' || v.k === 'conquest')) return false;
    return !v.needsRivals || rivals > 0;
  });

/** De keuzes `now`, met daaroverheen wat er in `raw` staat, voor zover dat klopt. */
export function changeOptions(now: RoomOptions, raw: unknown): RoomOptions {
  const o = { ...now, ...(raw && typeof raw === 'object' ? (raw as Partial<RoomOptions>) : {}) };
  const mode = ROOM_MODES.includes(o.mode) ? o.mode : now.mode,
    rivals = Number.isInteger(o.rivals) ? cleanRivalCount(Math.min(o.rivals, MAX_RIVALS)) : now.rivals;
  const chosen = Array.isArray(o.victories) ? o.victories : now.victories,
    allowed = victoriesFor({ mode, rivals }).map(v => v.k),
    victories = allowed.filter(k => chosen.includes(k));
  return {
    mode,
    rivals,
    map: typeof o.map === 'string' ? cleanMap(o.map) : now.map,
    size: o.size === 0 ? 0 : cleanMapSize(o.size),
    diff: cleanDiff(o.diff),
    victories: victories.length ? victories : ['age'],
    raids: !!o.raids,
    code: (typeof o.code === 'string' && cleanCode(o.code)) || now.code,
  };
}

/** Jouw plek `now`, met je nieuwe keuzes. Een kleur die een ander al heeft, krijg je niet. */
export function changeSeat(now: Seat, raw: unknown, others: Seat[]): Seat {
  const c: SeatChoice = raw && typeof raw === 'object' ? raw : {};
  const colourFree = PLAYER_COLOURS.some(p => p.hex === c.colour) && !others.some(o => o.colour === c.colour);
  return {
    ...now,
    name: c.name === undefined ? now.name : cleanName(c.name),
    people: c.people === undefined ? now.people : cleanPeople(c.people, now.people),
    team: Number.isInteger(c.team) && c.team! >= 0 && c.team! < MAX_PLAYERS ? c.team! : now.team,
    colour: colourFree ? c.colour! : now.colour,
    ready: typeof c.ready === 'boolean' ? c.ready : now.ready,
  };
}
/** Een volk dat echt bestaat, of anders `instead`. */
export const cleanPeople = (raw: unknown, instead = DEFAULT_PEOPLE): string =>
  typeof raw === 'string' && Object.hasOwn(PEOPLE, raw) ? raw : instead;

/** Welk team hoort bij welke plek? Samen zit iedereen in één team; ieder voor zich heeft elk zijn eigen. */
export const teamOf = (seat: number, seats: Seat[], mode: RoomMode): number =>
  mode === 'coop' ? 0 : mode === 'ffa' ? seat : seats[seat].team;

/** De kaartgrootte voor zoveel spelers, als er niets gekozen is. */
export const sizeFor = (players: number, chosen: number): number => {
  if (chosen) return Math.max(chosen, smallestFor(players));
  return smallestFor(players);
};
const smallestFor = (players: number): number => {
  if (players <= 3) return NORMAL_SIZE;
  return players <= 5 ? MAP_SIZES[1].n : MAP_SIZES[2].n;
};

/** Waarom kan het spel nog niet beginnen? Leeg als het wel kan. */
export function whyNotBegin(seats: Seat[], options: RoomOptions): string {
  if (seats.length > 1 && options.mode === 'teams') {
    const teams = new Set(seats.map(s => s.team));
    if (teams.size < 2) return 'Iedereen zit in hetzelfde team. Kies twee teams, of speel samen.';
  }
  if (seats.length < 2 && options.mode !== 'coop') return 'Je hebt minstens één tegenstander nodig.';
  const waiting = seats.filter(s => s.online && !s.ready);
  if (waiting.length) return `Nog niet klaar: ${waiting.map(s => s.name).join(', ')}.`;
  return '';
}
