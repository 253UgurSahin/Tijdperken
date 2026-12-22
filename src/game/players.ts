// Meerdere spelers in één wereld.
//
// De regels praten altijd over G: het spel zoals de speler het ziet die nu aan de beurt is. G.res is zíjn voorraad,
// G.bs zijn zíjn gebouwen; G.foes en G.day zijn voor iedereen hetzelfde. Met asPlayer() is even een andere speler
// aan de beurt. Alleen spelen? Dan is er één speler en verandert er nooit iets.
import type { Building, GameState, PlayerState, Unit, Villager, WorldState } from '../types';
import { CN, H, W } from '../config';
import { freshDrawers, putDrawers, takeDrawers } from './perplayer';
import { G, setGame } from './state';

/** Het nummer voor "van geen enkele speler": vijanden, kampen en rivalen. */
export const NOBODY = -1;

/** Alles wat de spelers delen. (TypeScript klaagt als hier een veld van de wereld ontbreekt.) */
const SHARED: Record<keyof WorldState, true> = {
  seed: true,
  players: true,
  t: true,
  clock: true,
  day: true,
  speed: true,
  foes: true,
  proj: true,
  fx: true,
  regrow: true,
  camps: true,
  spawnQ: true,
  nid: true,
  rain: true,
  diff: true,
  peaceful: true,
  opts: true,
  scenario: true,
  mods: true,
  rivals: true,
  meteor: true,
  nextMeteor: true,
  starMeteor: true,
};

// Een speler heeft zijn eigen velden gewoon bij zich. Een gedeeld veld is een doorgeefluik naar de wereld:
// schrijf je G.day, dan verandert de dag voor iedereen.
type HasWorld = { world: Record<string, unknown> };
const throughToWorld = {};
for (const key of Object.keys(SHARED))
  Object.defineProperty(throughToWorld, key, {
    enumerable: true,
    get(this: HasWorld) {
      return this.world[key];
    },
    set(this: HasWorld, value: unknown) {
      this.world[key] = value;
    },
  });

/** Zet een speler in deze wereld: `own` krijgt er alle velden van de wereld bij. */
export function joinWorld(own: PlayerState, world: WorldState): GameState {
  Object.defineProperty(own, 'world', { value: world });
  return Object.setPrototypeOf(own, throughToWorld) as GameState;
}

/** Wat elke speler onthoudt zolang een ander aan de beurt is (zie game/perplayer.ts). */
const closedDrawers = new WeakMap<GameState, unknown[]>();

function switchTo(player: GameState): void {
  if (player === G) return;
  closedDrawers.set(G, takeDrawers());
  putDrawers(closedDrawers.get(player) ?? freshDrawers());
  setGame(player);
}

/** Een ander spel (nieuw of geladen): deze speler is aan de beurt, en alles van het vorige spel is vergeten. */
export function startWith(player: GameState): void {
  putDrawers(freshDrawers());
  setGame(player);
}

/** Doe iets alsof `player` aan de beurt is. */
export function asPlayer<T>(player: GameState, run: () => T): T {
  if (player === G) return run();
  const before = G;
  switchTo(player);
  try {
    return run();
  } finally {
    switchTo(before);
  }
}

/** Doe iets voor al deze spelers, één voor één aan de beurt. */
export function asEach(players: GameState[], run: () => void): void {
  const before = G;
  try {
    for (const player of players) {
      switchTo(player);
      run();
    }
  } finally {
    switchTo(before);
  }
}

/** Speel je samen (of tegen elkaar)? */
export const manyPlayers = (): boolean => G.players.length > 1;
/** Alle spelers die nog meedoen. */
export const livingPlayers = (): GameState[] => G.players.filter(p => !p.over);
/** Wie nog meedoet van dit team (zonder nummer: het team van wie aan de beurt is). */
export const teamPlayers = (team = G.team): GameState[] => G.players.filter(p => !p.over && p.team === team);
/** De teams die nog meedoen. */
export const livingTeams = (): number[] => [...new Set(livingPlayers().map(p => p.team))];

/** Voor alle spelers die nog meedoen, één voor één aan de beurt. */
export function eachPlayer(run: () => void): void {
  asEach(livingPlayers(), run);
}
/** Voor het hele team van de speler die aan de beurt is. */
export function eachTeammate(run: () => void): void {
  asEach(teamPlayers(), run);
}

/** Is de speler met dit nummer een tegenstander van wie nu aan de beurt is? */
export const isOpponent = (nr: number): boolean =>
  nr !== G.nr && nr !== NOBODY && G.players[nr].team !== G.team;
/** De tegenstanders die nog meedoen. */
export const opponents = (): GameState[] => G.players.filter(p => !p.over && p.team !== G.team);

/** Eén willekeurige speler uit een lijst (of undefined als de lijst leeg is). */
export const anyOf = (players: GameState[]): GameState | undefined =>
  players[(Math.random() * players.length) | 0];

/** Het nummer van de speler van wie gebied `ci` is, of NOBODY. */
export const playerOnLand = (ci: number): number => G.players.findIndex(p => p.unl[ci] === 1);
/** Het nummer van de speler van wie tegel (x, y) is, of NOBODY. */
export const playerAt = (x: number, y: number): number =>
  x < 0 || y < 0 || x >= W || y >= H ? NOBODY : playerOnLand((y >> 4) * CN + (x >> 4));

// ---- Van iedereen samen (voor de weergave, en voor regels die over alle spelers gaan) ----

const gather = <T>(list: (player: GameState) => T[]): T[] =>
  G.players.length === 1 ? list(G.players[0]) : G.players.flatMap(list);
/** Alle gebouwen van alle spelers. */
export const allBuildings = (): Building[] => gather(p => p.bs);
/** Alle dorpelingen van alle spelers. */
export const allVillagers = (): Villager[] => gather(p => p.vs);
/** Alle soldaten van alle spelers. */
export const allUnits = (): Unit[] => gather(p => p.us);
