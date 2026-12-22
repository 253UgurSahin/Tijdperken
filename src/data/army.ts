// Legerregels zonder spelstand: rangen van veteranen, de rol van elke soldaat en plekken in een formatie.
import type { Formation, UnitDef } from '../types';
import { bodySize } from './units';

// Na zoveel verslagen vijanden stijgt een soldaat een rang (rang 1, 2 en 3)
export const RANK_AT: number[] = [3, 8, 15];
// Namen van de rangen; rang 0 is een gewone soldaat
export const RANK_NAMES: string[] = ['Rekruut', 'Veteraan', 'Elite', 'Held'];
// Elke rang geeft zoveel extra schade en levens
export const RANK_BONUS = 0.1;

/** De rang bij dit aantal overwinningen: 0 (nieuw) tot 3 (held). Zonder getal telt het als 0. */
export function rankFromKills(kills = 0): number {
  // Gewoon tellen (zonder nieuwe lijst): dit gebeurt elk beeld voor elke soldaat
  let rank = 0;
  for (const need of RANK_AT) if (kills >= need) rank++;
  return rank;
}

/** Vermenigvuldiger voor schade en levens bij deze rang: rang 2 geeft 1,2. */
export const rankMul = (rank: number): number => 1 + RANK_BONUS * rank;

/** Naam van een rang, zoals "Veteraan". */
export const rankName = (rank: number): string => RANK_NAMES[rank] || RANK_NAMES[0];

/** Hoeveel overwinningen er nog nodig zijn voor de volgende rang, of null als hij al held is. */
export function killsToNextRank(kills: number): number | null {
  const next = RANK_AT.find(need => kills < need);
  return next == null ? null : next - kills;
}

/** De soldaat met de meeste overwinningen (minstens één rang), of null als er geen veteraan is. */
export function bestVeteran<T extends { kills?: number }>(units: T[]): T | null {
  let best: T | null = null;
  for (const u of units) {
    const kills = u.kills || 0;
    // best heeft een rang, dus zeker overwinningen (kills)
    if (rankFromKills(kills) > 0 && (!best || kills > best.kills!)) best = u;
  }
  return best;
}

/** De rol van een soldaat in een formatie: voorhoede, schutter of geschut (zie unitRole). */
export type Role = 'front' | 'ranged' | 'siege';

// De drie rollen in een formatie, van voor naar achter
export const ROLE_ORDER: Role[] = ['front', 'ranged', 'siege'];
// Korte namen voor de speler: [één, meer]
export const ROLE_NAMES: Record<Role, [string, string]> = {
  front: ['voorhoede', 'voorhoede'],
  ranged: ['schutter', 'schutters'],
  siege: ['geschut', 'geschut'],
};

/** Naam van een rol bij n soldaten: "1 schutter", "3 schutters". */
export const roleWord = (role: Role, n: number): string => ROLE_NAMES[role][n === 1 ? 0 : 1];

/**
 * De rol van een soldaat in een formatie. Wie van dichtbij vecht (of zwaar gepantserd is, zoals een tank)
 * gaat voorop, geschut met ontploffingen achteraan, en alle andere schutters daartussen.
 */
export function unitRole(unit: UnitDef): Role {
  if (unit.r <= 1.5 || unit.big) return 'front';
  if (unit.splash) return 'siege';
  return 'ranged';
}

// Afstand tussen twee plekken in een formatie, in tegels
export const FORMATION_GAP = 0.9;
/** Zoveel ruimte heeft deze soldaat nodig naast een ander: een paard of een machine is breder dan een man. */
export const roomFor = (unit: UnitDef): number => 2 * bodySize(unit) + 0.1;
// In de losse opstelling staan ze zoveel keer verder uit elkaar
const LOOSE = 2;

/** De opstellingen waar je uit kiest: hoe ze heten en waar ze goed voor zijn. */
export const FORMATIONS: Record<Formation, { n: string; t: string }> = {
  block: { n: 'Blok', t: 'Dicht bij elkaar: voorhoede voor, schutters erachter. Goed voor alles' },
  line: { n: 'Rij', t: 'Breed en ondiep: bijna iedereen vecht meteen mee. Goed om je dorp te verdedigen' },
  wedge: { n: 'Wig', t: 'Een punt naar voren: breekt door een rij vijanden heen. Goed voor ruiters' },
  loose: { n: 'Los', t: 'Ver uit elkaar: een ontploffing raakt er minder. Goed tegen geschut' },
};
export const FORMATION_KEYS = Object.keys(FORMATIONS) as Formation[];

/** Hoeveel soldaten naast elkaar in een rij staan: niet te breed en niet te diep. */
export const rowWidth = (n: number): number => Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * 2))));
/** In een brede rij: twee rijen diep, tot 16 naast elkaar. */
const lineWidth = (n: number): number => Math.max(1, Math.min(n, 16, Math.max(5, Math.ceil(n / 2))));

/** Hoeveel er in elke rij staan. Een wig begint met één man vooraan en wordt naar achteren steeds breder. */
function rowsOf(count: number, width: number, wedge: boolean): number[] {
  const rows: number[] = [];
  for (let left = count; left > 0; left -= rows[rows.length - 1])
    rows.push(Math.min(left, wedge ? rows.length + 1 : width));
  return rows;
}

/** Een plek in een formatie: `side` = opzij (0 is het midden), `back` = hoe ver naar achteren. */
export interface FormationSlot {
  side: number;
  back: number;
}
type Slots = Record<Role, FormationSlot[]>;

/**
 * De plekken in een formatie, per rol. `roles` is de rol van elke soldaat.
 * Een plek is { side, back }: side = opzij (0 is het midden), back = hoe ver naar achteren.
 * De voorhoede staat vooraan, dan de schutters, het geschut achteraan. Elke rol begint een eigen rij.
 * Het midden van de hele formatie ligt op back = 0.
 */
export function formationSlots(roles: Role[], gap = FORMATION_GAP, form: Formation = 'block'): Slots {
  const space = form === 'loose' ? gap * LOOSE : gap,
    width = form === 'line' ? lineWidth(roles.length) : rowWidth(roles.length),
    slots = slotsInRows(roles, width, space, space, form === 'wedge');
  // Schuif alles op, zodat het midden van de formatie op het doel komt te liggen
  const all = ROLE_ORDER.flatMap(role => slots[role]),
    middle = all.reduce((sum, s) => sum + s.back, 0) / (all.length || 1);
  for (const s of all) s.back -= middle;
  return slots;
}
/** Zet iedereen in rijen: `gap` tegels naast elkaar, `depth` tegels achter elkaar. De eerste rij ligt op back = 0. */
function slotsInRows(roles: Role[], width: number, gap: number, depth: number, wedge = false): Slots {
  const slots: Slots = { front: [], ranged: [], siege: [] };
  let row = 0;
  for (const role of ROLE_ORDER) {
    const count = roles.filter(r => r === role).length;
    for (const inRow of rowsOf(count, width, wedge && role === 'front')) {
      for (let c = 0; c < inRow; c++)
        slots[role].push({ side: (c - (inRow - 1) / 2) * gap, back: row * depth });
      row++;
    }
  }
  return slots;
}

/** Een soldaat die in formatie gaat lopen: waar hij nu staat en zijn rol. */
export interface FormationUnit {
  x: number;
  y: number;
  role: Role;
  /** Zoveel ruimte heeft hij nodig (zie roomFor). De breedste bepaalt hoe ver iedereen uit elkaar staat. */
  room?: number;
}
const widest = (units: FormationUnit[], atLeast: number): number =>
  Math.max(atLeast, ...units.map(u => u.room ?? 0));
interface Point {
  x: number;
  y: number;
}
const centre = (units: Point[]): Point => ({
  x: units.reduce((sum, u) => sum + u.x, 0) / units.length,
  y: units.reduce((sum, u) => sum + u.y, 0) / units.length,
});

/** De kant die een groep op kijkt als hij naar (tx, ty) loopt. Staat hij er al, dan `otherwise` (anders naar boven). */
export function facingTo(units: Point[], tx: number, ty: number, otherwise: Point = { x: 0, y: -1 }): Point {
  if (!units.length) return otherwise;
  const from = centre(units),
    x = tx - from.x,
    y = ty - from.y,
    length = Math.hypot(x, y);
  return length < 0.5 ? otherwise : { x: x / length, y: y / length };
}

/**
 * Waar elke soldaat heen loopt bij een opdracht in formatie. `units` is een lijst { x, y, role },
 * (tx, ty) het doel. De voorkant kijkt in de looprichting: van het midden van de groep naar het doel.
 * Geeft een lijst { x, y }, in dezelfde volgorde als `units`.
 */
export function formationGoals(
  units: FormationUnit[],
  tx: number,
  ty: number,
  gap = FORMATION_GAP,
  form: Formation = 'block',
  facing = facingTo(units, tx, ty),
): Point[] {
  const slots = formationSlots(
    units.map(u => u.role),
    widest(units, gap),
    form,
  );
  return shareSlots(units, slots, { x: tx, y: ty }, facing);
}

// Een rij die je zelf trekt: minstens en hoogstens zoveel tegels tussen twee soldaten naast elkaar
const TIGHTEST = 0.8,
  WIDEST = 2.4;
/**
 * Een getrokken rij: de voorste rij staat precies op de lijn van `from` naar `to`, de rest erachter. Ze kijken van de
 * groep af (dus de kant op waar ze heen lopen).
 */
export function rowGoals(units: FormationUnit[], from: Point, to: Point): { goals: Point[]; facing: Point } {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 0.01,
    middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
    tightest = widest(units, TIGHTEST),
    width = Math.max(1, Math.min(units.length, Math.floor(length / tightest) + 1)),
    gap = width > 1 ? Math.min(WIDEST, length / (width - 1)) : tightest,
    walk = facingTo(units, middle.x, middle.y);
  // Haaks op de lijn, aan de kant waar de groep níet vandaan komt
  let facing = { x: -(to.y - from.y) / length, y: (to.x - from.x) / length };
  if (facing.x * walk.x + facing.y * walk.y < 0) facing = { x: -facing.x, y: -facing.y };
  const roles = units.map(u => u.role),
    slots = slotsInRows(roles, width, gap, Math.max(tightest, Math.min(gap, 1.1)));
  return { goals: shareSlots(units, slots, middle, facing), facing };
}

/** Verdeel de plekken over de soldaten. `at` is het punt waar side en back 0 zijn, `facing` de kant die ze op kijken. */
function shareSlots(units: FormationUnit[], slots: Slots, at: Point, facing: Point): Point[] {
  const { x: fx, y: fy } = facing,
    sx = -fy,
    sy = fx,
    goals = new Array<Point>(units.length);
  const forward = (u: FormationUnit) => u.x * fx + u.y * fy,
    sideways = (u: FormationUnit) => u.x * sx + u.y * sy;
  for (const role of ROLE_ORDER) {
    // Wie het verst vooruit staat, krijgt een plek in de voorste rij van zijn rol.
    // Binnen een rij krijgt wie links loopt ook een plek links: zo lopen ze elkaar niet voor de voeten.
    const mine = units.map((u, i) => ({ u, i })).filter(o => o.u.role === role);
    mine.sort((a, b) => forward(b.u) - forward(a.u));
    const rows: FormationSlot[][] = [];
    for (const s of slots[role]) {
      if (!rows.length || rows[rows.length - 1][0].back !== s.back) rows.push([]);
      rows[rows.length - 1].push(s);
    }
    let next = 0;
    for (const rowSlots of rows) {
      const group = mine.slice(next, next + rowSlots.length).sort((a, b) => sideways(a.u) - sideways(b.u));
      next += rowSlots.length;
      group.forEach((o, k) => {
        const s = rowSlots[k];
        goals[o.i] = { x: at.x + sx * s.side - fx * s.back, y: at.y + sy * s.side - fy * s.back };
      });
    }
  }
  return goals;
}

// Staat iemand verder dan dit (in tegels) van het midden van de groep, dan lopen ze niet samen op
export const TOGETHER_RANGE = 6;

/**
 * Staan deze soldaten bij elkaar? Een kleine groep: allemaal binnen 6 tegels van het midden. Een groot leger mag
 * meer ruimte innemen, want een lange rij is al gauw breder. `units` is een lijst { x, y }.
 */
export function closeTogether(units: { x: number; y: number }[]): boolean {
  if (units.length < 2) return false;
  const middle = centre(units),
    range = Math.max(TOGETHER_RANGE, 2 + 1.5 * Math.sqrt(units.length));
  return units.every(u => Math.hypot(u.x - middle.x, u.y - middle.y) <= range);
}

/**
 * Het looptempo van elke soldaat, zodat ze tegelijk aankomen. `units` is een lijst { dist, spd }:
 * hoe ver hij moet lopen en hoe snel hij kan. Wie verder moet, loopt sneller (nooit sneller dan hij kan),
 * zo haalt de voorhoede het geschut in. Niemand loopt trager dan de helft van de traagste,
 * want een omweg om een muur is langer dan de rechte lijn. Tempo 0 betekent: op volle snelheid.
 */
export function arrivalPaces(units: { dist: number; spd: number }[]): number[] {
  // Hoe lang de laatste erover doet: zoveel tijd krijgt iedereen
  const time = Math.max(0, ...units.map(u => u.dist / u.spd));
  if (!time) return units.map(() => 0);
  const slowest = Math.min(...units.map(u => u.spd));
  return units.map(u => Math.min(u.spd, Math.max(u.dist / time, slowest / 2)));
}

// Waar je staat telt mee: een schutter op een heuvel raakt 20% harder wie lager staat, en een klap in de rug
// (het doel vecht met iemand anders) komt 25% harder aan. Dat geldt ook voor vijanden.
export const HILL_BONUS = 1.2;
export const BACK_BONUS = 1.25;

// Groepen 1 tot en met 5 (sneltoetsen F1 tot F5)
export type GroupKey = '1' | '2' | '3' | '4' | '5';
export const GROUP_KEYS: GroupKey[] = ['1', '2', '3', '4', '5'];

/**
 * Groepen uit een opgeslagen spel netjes maken: alleen groep 1 tot 5, met een lijst nummers.
 * `raw` komt uit de opslag: een object met groepen (de inhoud kan van alles zijn), of niets.
 */
export function cleanGroups(raw: Record<string, unknown> | null | undefined): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const g of GROUP_KEYS) {
    const ids: number[] = Array.isArray(raw[g]) ? raw[g].filter(id => Number.isInteger(id)) : [];
    if (ids.length) out[g] = ids;
  }
  return out;
}
