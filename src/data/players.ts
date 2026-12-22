// Samen spelen: hoeveel mensen er mee kunnen doen, en de kleuren waaruit ze kiezen. Puur.

/** Zoveel mensen kunnen er samen in één wereld spelen. */
export const MAX_PLAYERS = 8;

/** Een kleur voor je dorp: vaste sleutel, naam en kleurcode. */
export interface PlayerColour {
  k: string;
  n: string;
  hex: string;
}

export const PLAYER_COLOURS: PlayerColour[] = [
  { k: 'blue', n: 'Blauw', hex: '#3d7fd9' },
  { k: 'red', n: 'Rood', hex: '#d1423a' },
  { k: 'green', n: 'Groen', hex: '#4fa845' },
  { k: 'yellow', n: 'Geel', hex: '#e5bd2f' },
  { k: 'purple', n: 'Paars', hex: '#8d56c9' },
  { k: 'orange', n: 'Oranje', hex: '#e58229' },
  { k: 'teal', n: 'Turquoise', hex: '#2fb3a8' },
  { k: 'pink', n: 'Roze', hex: '#e27aa8' },
];

/** De eerste kleur die nog niemand heeft. */
export const freeColour = (taken: string[]): string =>
  (PLAYER_COLOURS.find(c => !taken.includes(c.hex)) || PLAYER_COLOURS[0]).hex;

/** Namen van de teams, zoals je ze in de lobby ziet. */
export const TEAM_NAMES = ['Team 1', 'Team 2', 'Team 3', 'Team 4', 'Team 5', 'Team 6', 'Team 7', 'Team 8'];

// Hoe een speler in G.wonders staat: 'p' met zijn nummer erachter (zie WonderOwner in types.ts)
/** De sleutel van een speler als eigenaar van een wereldwonder: 'p2'. */
export const playerKey = (nr: number): string => `p${nr}`;
/** Het nummer van een speler uit zo'n sleutel, of null als de sleutel van iets anders is (zoals een rivaal). */
export const nrOfKey = (key: string): number | null => (/^p\d$/.test(key) ? Number(key.slice(1)) : null);
