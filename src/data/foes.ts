// Rollen van vijanden: een dief, een brandstichter, een stormram, ... Wat ze willen en hoe sterk ze zijn. Puur.

/** Een vijand zonder rol is een gewone vechter: hij valt aan wie of wat er het dichtst bij staat. */
export type FoeRole = 'wolf' | 'thief' | 'torch' | 'ram' | 'archer' | 'sneak' | 'leader';

export interface RoleDef {
  n: string;
  /** Meer dan één: "2 dieven". */
  many: string;
  /** Wat hij doet, en wat jij eraan kunt doen. */
  t: string;
  /** Zoveel keer de levens, schade en snelheid van de gewone vijand van zijn tijdperk. */
  hp: number;
  dmg: number;
  spd: number;
  /** Zo ver kan hij gooien of schieten (ontbreekt: net zo ver als de gewone vijand). */
  r?: number;
  /** Zoveel keer zijn schade tegen gebouwen, muren en torens. */
  siege?: number;
}

export const ROLES: Record<FoeRole, RoleDef> = {
  wolf: {
    n: 'Wolf',
    many: 'wolven',
    t: 'Jaagt op wie buiten het licht loopt en vlucht als hij gewond is. Kampvuren houden hem weg.',
    hp: 1,
    dmg: 1,
    spd: 1,
  },
  thief: {
    n: 'Dief',
    many: 'dieven',
    t: 'Steelt uit je opslag en rent ermee weg. Versla hem op tijd, dan krijg je alles terug.',
    hp: 0.75,
    dmg: 0.6,
    spd: 1.2,
  },
  torch: {
    n: 'Brandstichter',
    many: 'brandstichters',
    t: 'Gooit fakkels naar je huizen. Bouwers blussen het vuur.',
    hp: 0.8,
    dmg: 0.6,
    spd: 1.05,
    r: 2.4,
  },
  ram: {
    n: 'Stormram',
    many: 'stormrammen',
    t: 'Slaat muren en torens stuk. Pijlen doen hem half zoveel: stuur er vechters op af.',
    hp: 1.8,
    dmg: 0.7,
    spd: 0.7,
    siege: 3,
  },
  archer: {
    n: 'Schutter',
    many: 'schutters',
    t: 'Blijft op afstand en stapt achteruit. Ruiters halen hem in.',
    hp: 0.65,
    dmg: 0.85,
    spd: 1,
    r: 4.5,
  },
  sneak: {
    n: 'Sluiper',
    many: 'sluipers',
    t: 'Pas te zien als hij vlakbij is. Hij zoekt dorpelingen en loopt om je leger heen.',
    hp: 0.7,
    dmg: 1.2,
    spd: 1.15,
  },
  leader: {
    n: 'Aanvoerder',
    many: 'aanvoerders',
    t: 'Zijn groep slaat 20% harder. Versla je hem, dan verliezen ze sneller de moed.',
    hp: 1.7,
    dmg: 1.15,
    spd: 0.95,
  },
};
export const ROLE_KEYS = Object.keys(ROLES) as FoeRole[];

/** Sommige rollen heten per tijdperk anders (het nummer is de soort vijand, zie FOES in data/units.ts). */
const OWN_NAMES: Partial<Record<FoeRole, Record<number, string>>> = {
  leader: { 0: 'Leidwolf', 1: 'Roverhoofdman', 2: 'Krijgsheer', 4: 'Kaperkapitein', 8: 'Piratenkapitein' },
  ram: { 4: 'Kanonnier', 5: 'Kanonnier', 6: 'Muurbreker', 8: 'Muurbreker' },
  archer: { 1: 'Slingeraar', 2: 'Speerwerper', 3: 'Boogschutter' },
};
export const roleName = (role: FoeRole, type: number): string => OWN_NAMES[role]?.[type] ?? ROLES[role].n;

/**
 * Wie er in een groep meekomt, per soort vijand: de eerste krijgt de eerste rol, de tweede de tweede, enzovoort
 * (null = een gewone vechter). Is de lijst op, dan begint hij opnieuw.
 */
const GROUPS: (FoeRole | null)[][] = [
  ['wolf'],
  [null, 'thief', null, 'archer', null],
  [null, 'torch', 'leader', null, 'archer', null, 'torch', null],
  [null, 'ram', null, 'leader', 'archer', null, 'thief', null, 'archer'],
  [null, 'torch', 'leader', null, 'thief', null, 'sneak', 'ram'],
  [null, 'ram', 'leader', null, 'sneak', null, 'torch', null],
  [null, 'ram', null, null],
  [null],
  [null, 'leader', 'thief', null, 'sneak', null, 'ram'],
];

/**
 * De rol van een aanvaller. `nth`: de hoeveelste van zijn soort in deze groep (vanaf 0), `raids`: de hoeveelste
 * aanval dit is. De eerste twee aanvallen zijn gewone vechters: zo leer je het rustig.
 */
export function roleFor(type: number, nth: number, raids: number): FoeRole | undefined {
  const group = GROUPS[type] ?? [];
  if (type > 0 && raids <= 2) return undefined;
  return group[nth % group.length] ?? undefined;
}

/** Een dief neemt een deel van je voorraad mee, maar nooit meer dan een zak vol. */
export function stolenAmount(stock: number, age: number): number {
  return Math.floor(Math.min(stock * 0.12, 20 + age * 15));
}

/** Zoveel seconden zitten er tussen twee fakkels van dezelfde brandstichter. */
export const TORCH_EVERY = 6;
/** Zo lang (seconden) brandt een gebouw na een fakkel, en zoveel van zijn levens kost dat per seconde. */
export const FIRE_TIME = 12;
export const FIRE_LOSS = 0.012;
/** Een brand maakt een gebouw nooit helemaal kapot: onder dit deel van zijn levens dooft hij. */
export const FIRE_STOPS_AT = 0.12;

/** Zoveel harder slaat een groep met een aanvoerder erbij. */
export const LEADER_BONUS = 1.2;

/**
 * Geeft een groep het op? `left` van de `size` staan er nog. Zonder aanvoerder (als ze er een hadden) verliezen ze
 * de moed eerder. Een klein groepje vecht door.
 */
export function losesHeart(left: number, size: number, leaderFell: boolean): boolean {
  return size >= 4 && left > 0 && left <= size * (leaderFell ? 0.55 : 0.3);
}
