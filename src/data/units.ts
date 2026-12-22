// Je eigen soldaten en de vijanden. `bonus`: extra schade tegen een soort doel (zie bonusMul).
// `people`: deze soldaat hoort bij één volk (zie data/peoples.ts); andere volken kunnen hem niet trainen.
// `note`: korte extra uitleg voor de speler, bij de knop om hem te trainen.
import type { FoeDef, UnitDef } from '../types';
export const UNITS: Record<string, UnitDef> = {
  spear: {
    n: 'Speerdrager',
    bonus: { vs: 'ride', mul: 2, d: 'dubbele schade tegen ruiters' },
    src: 'barracks',
    age: 0,
    hp: 70,
    dmg: 7,
    r: 0.9,
    rate: 1,
    spd: 2.2,
    cost: { food: 40, wood: 20 },
    t: 7,
  },
  slinger: {
    n: 'Slingeraar',
    src: 'barracks',
    age: 0,
    hp: 45,
    dmg: 5,
    r: 3.5,
    rate: 1.3,
    spd: 2.2,
    cost: { food: 30, stone: 20 },
    t: 7,
    proj: 1,
  },
  warrior: {
    n: 'Bronzen krijger',
    src: 'barracks',
    age: 1,
    hp: 120,
    dmg: 12,
    r: 0.9,
    rate: 1,
    spd: 2.1,
    cost: { food: 50, bronze: 10 },
    t: 8,
  },
  chariot: {
    n: 'Strijdwagen',
    bonus: { vs: 'proj', mul: 1.5, d: 'sterk tegen schutters' },
    src: 'barracks',
    age: 1,
    hp: 150,
    dmg: 11,
    r: 0.9,
    rate: 1,
    spd: 3.3,
    cost: { food: 60, wood: 40, bronze: 10 },
    t: 9,
    ride: 1,
  },
  swordsman: {
    n: 'Zwaardvechter',
    src: 'barracks',
    age: 2,
    hp: 170,
    dmg: 15,
    r: 0.9,
    rate: 1,
    spd: 2.1,
    cost: { food: 55, iron: 15 },
    t: 8,
  },
  // Alleen voor de Noormannen (zie data/peoples.ts): vervangt daar de zwaardvechter.
  // Slaat vaker toe en loopt iets sneller, maar heeft minder levens.
  berserker: {
    n: 'Berserker',
    people: 'norse',
    note: 'eigen soldaat van de Noormannen: slaat vaker toe (elke 0,7 s, zwaardvechter elke 1 s) en loopt iets sneller, maar heeft minder leven (135 tegen 170)',
    src: 'barracks',
    age: 2,
    hp: 135,
    dmg: 15,
    r: 0.9,
    rate: 0.7,
    spd: 2.3,
    cost: { food: 55, iron: 15 },
    t: 8,
  },
  javelin: {
    n: 'Speerwerper',
    bonus: { vs: 'ride', mul: 1.25, d: 'iets sterker tegen ruiters' },
    src: 'barracks',
    age: 2,
    hp: 75,
    dmg: 9,
    r: 4.2,
    rate: 1.2,
    spd: 2.3,
    cost: { food: 45, wood: 30, iron: 5 },
    t: 8,
    proj: 1,
  },
  archer: {
    n: 'Boogschutter',
    src: 'barracks',
    age: 3,
    hp: 85,
    dmg: 11,
    r: 5,
    rate: 1.2,
    spd: 2.2,
    cost: { food: 50, wood: 40 },
    t: 8,
    proj: 1,
  },
  knight: {
    n: 'Ridder',
    bonus: { vs: 'proj', mul: 1.5, d: 'sterk tegen schutters' },
    src: 'barracks',
    age: 3,
    hp: 240,
    dmg: 20,
    r: 0.9,
    rate: 1.1,
    spd: 3,
    cost: { food: 80, iron: 30, gold: 10 },
    t: 11,
    ride: 1,
  },
  trebuchet: {
    n: 'Blijde',
    snd: 'thud',
    bonus: { vs: 'camp', mul: 3, d: 'driedubbele schade tegen kampen en gebouwen van rivalen' },
    src: 'siege',
    age: 3,
    hp: 220,
    dmg: 60,
    r: 8,
    rate: 4,
    spd: 1.1,
    cost: { wood: 150, stone: 60, iron: 20 },
    t: 16,
    proj: 1,
    splash: 1.5,
  },
  musketeer: {
    n: 'Musketier',
    snd: 'musket',
    bonus: { vs: 'ride', mul: 1.5, d: 'sterk tegen ruiters' },
    src: 'barracks',
    age: 4,
    hp: 125,
    dmg: 16,
    r: 5,
    rate: 1.6,
    spd: 2.2,
    cost: { food: 60, iron: 5, powder: 8 },
    t: 8,
    proj: 1,
  },
  pikeman: {
    n: 'Pikenier',
    bonus: { vs: 'ride', mul: 2, d: 'dubbele schade tegen ruiters' },
    src: 'barracks',
    age: 4,
    hp: 230,
    dmg: 16,
    r: 1.1,
    rate: 1,
    spd: 2.1,
    cost: { food: 55, wood: 20, iron: 20 },
    t: 8,
  },
  cuirassier: {
    n: 'Kurassier',
    snd: 'musket',
    bonus: { vs: 'proj', mul: 1.5, d: 'sterk tegen schutters' },
    src: 'barracks',
    age: 4,
    hp: 320,
    dmg: 24,
    r: 0.9,
    rate: 1.1,
    spd: 3.1,
    cost: { food: 90, iron: 30, gold: 10, powder: 5 },
    t: 11,
    ride: 1,
  },
  bombard: {
    n: 'Kartouw',
    snd: 'cannon',
    bonus: { vs: 'camp', mul: 3, d: 'driedubbele schade tegen kampen en gebouwen van rivalen' },
    src: 'siege',
    age: 4,
    hp: 260,
    dmg: 55,
    r: 7,
    rate: 3,
    spd: 1.2,
    cost: { wood: 80, iron: 40, powder: 20 },
    t: 14,
    proj: 1,
    splash: 1.4,
  },
  rifle: {
    n: 'Fuselier',
    snd: 'musket',
    src: 'barracks',
    age: 5,
    hp: 160,
    dmg: 18,
    r: 5,
    rate: 1.3,
    spd: 2.2,
    cost: { food: 60, steel: 10 },
    t: 9,
    proj: 1,
  },
  fieldgun: {
    n: 'Veldkanon',
    snd: 'cannon',
    bonus: { vs: 'camp', mul: 3, d: 'driedubbele schade tegen kampen en gebouwen van rivalen' },
    src: 'workshop',
    age: 5,
    hp: 220,
    dmg: 45,
    r: 6,
    rate: 3,
    spd: 1.4,
    cost: { steel: 40, coal: 20 },
    t: 14,
    proj: 1,
    splash: 1.3,
  },
  soldier: {
    n: 'Soldaat',
    snd: 'gun',
    src: 'barracks',
    age: 6,
    hp: 220,
    dmg: 8,
    r: 5.5,
    rate: 0.35,
    spd: 2.4,
    cost: { food: 70, steel: 15 }, // geen brandstof: zo kun je je ook zonder olie verdedigen
    t: 9,
    proj: 1,
    air: 1,
  },
  tank: {
    n: 'Tank',
    snd: 'cannon',
    bonus: { vs: 'camp', mul: 2, d: 'dubbele schade tegen kampen en gebouwen van rivalen' },
    src: 'workshop',
    age: 6,
    hp: 950,
    dmg: 60,
    r: 6,
    rate: 2.4,
    spd: 1.8,
    cost: { steel: 90, fuel: 25 },
    t: 18,
    proj: 1,
    splash: 1.4,
    big: 1,
  },
  rocket: {
    n: 'Raketwerper',
    snd: 'rocket',
    bonus: { vs: 'big', mul: 2.5, d: 'sterk tegen pantser' },
    src: 'workshop',
    age: 6,
    hp: 320,
    dmg: 42,
    r: 9,
    rate: 3.5,
    spd: 1.9,
    cost: { steel: 60, fuel: 20 },
    t: 15,
    proj: 1,
    splash: 1.8,
  },
  exo: {
    n: 'Exo-soldaat',
    snd: 'laser',
    src: 'barracks',
    age: 7,
    hp: 380,
    dmg: 14,
    r: 6,
    rate: 0.35,
    spd: 2.6,
    cost: { food: 80, steel: 30, battery: 8 },
    t: 11,
    proj: 1,
    air: 1,
  },
  drone: {
    n: 'Gevechtsdrone',
    snd: 'gun',
    bonus: { vs: 'air', mul: 1.5, d: 'sterk tegen drones' },
    src: 'hangar',
    age: 7,
    hp: 130,
    dmg: 12,
    r: 4,
    rate: 0.4,
    spd: 4.2,
    cost: { chips: 6, battery: 6, steel: 10 },
    t: 8,
    proj: 1,
    air: 1,
    fly: 1,
  },
  plasma: {
    n: 'Plasmasoldaat',
    snd: 'laser',
    src: 'barracks',
    age: 8,
    hp: 520,
    dmg: 20,
    r: 6.5,
    rate: 0.4,
    spd: 2.7,
    cost: { food: 90, starmetal: 10, fusion: 4 },
    t: 11,
    proj: 1,
    air: 1,
  },
  mech: {
    n: 'Mech',
    snd: 'cannon',
    bonus: { vs: 'big', mul: 1.5, d: 'sterk tegen pantser' },
    src: 'mechbay',
    age: 8,
    hp: 1700,
    dmg: 70,
    r: 7,
    rate: 1.8,
    spd: 1.9,
    cost: { steel: 150, starmetal: 20, fusion: 8 },
    t: 20,
    proj: 1,
    splash: 1.3,
    big: 1,
    air: 1,
  },
};
// Vijanden per tijdperk (index = tijdperk). ride = ruiters, proj = schieten, big = pantser, air = vliegt.
export const FOES: FoeDef[] = [
  { n: 'Wolven', one: 'Wolf', hp: 30, dmg: 4, spd: 2.3, r: 0.9, rate: 1 },
  { n: 'Plunderaars', one: 'Plunderaar', hp: 65, dmg: 7, spd: 1.7, r: 0.9, rate: 1.1 },
  { n: 'Barbaren', one: 'Barbaar', hp: 100, dmg: 9, spd: 1.8, r: 0.9, rate: 1.1 },
  { n: 'Roofridders', one: 'Roofridder', hp: 140, dmg: 12, spd: 2, r: 0.9, rate: 1.2, ride: 1 },
  { n: 'Kapers', one: 'Kaper', snd: 'musket', hp: 120, dmg: 12, spd: 1.7, r: 4, rate: 1.5, proj: 1 },
  { n: 'Huurlingen', one: 'Huurling', snd: 'musket', hp: 160, dmg: 12, spd: 1.6, r: 3.5, rate: 1.4, proj: 1 },
  {
    n: 'Pantserwagens',
    one: 'Pantserwagen',
    snd: 'cannon',
    hp: 380,
    dmg: 22,
    spd: 1.3,
    r: 4.5,
    rate: 2.2,
    proj: 1,
    big: 1,
  },
  {
    n: 'Vijandelijke drones',
    one: 'Vijandelijke drone',
    snd: 'gun',
    hp: 95,
    dmg: 9,
    spd: 3.1,
    r: 3,
    rate: 1,
    proj: 1,
    air: 1,
  },
  {
    n: 'Ruimtepiraten',
    one: 'Ruimtepiraat',
    snd: 'laser',
    hp: 320,
    dmg: 15,
    spd: 2.2,
    r: 5,
    rate: 1,
    proj: 1,
  },
];

/**
 * Hoeveel voedsel een soldaat per minuut eet. Soldaten uit latere tijdperken eten meer; zware eenheden met
 * pantser (zoals tanks en mechs) de helft extra, en ruiters een kwart extra (het paard eet mee).
 * Zo eet een leger van 30 in de Industriële tijd ±300 per minuut: ongeveer een vijfde van wat
 * 15 boeren dan oogsten.
 */
export function foodUpkeep(unit: UnitDef): number {
  const perMinute = 4 + 1.2 * unit.age;
  const heavy = unit.big ? 1.5 : unit.ride ? 1.25 : 1;
  return perMinute * heavy;
}

/** Van het midden tot de schouder van iemand te voet, in tegels. */
export const ON_FOOT = 0.31;
/** Hoe breed een soldaat of vijand is: een machine of een paard is meer dan een tegel lang. */
export function bodySize(kind: { big?: boolean | 1; ride?: boolean | 1; splash?: number }): number {
  if (kind.big) return 0.55;
  return kind.ride || kind.splash ? 0.5 : ON_FOOT;
}

/** Loopt hij gewoon te voet? (Geen paard, wagen, kanon of vlieger: alleen zo iemand past in een toren.) */
export const onFoot = (unit: UnitDef): boolean => !unit.fly && !unit.big && !unit.ride && !unit.splash;

/**
 * Wat bonusMul van een doel wil weten: de soort (`kind`), en of het een ruiter (ride), gepantserd (big),
 * een vlieger (air) of een schutter (proj) is.
 */
export interface BonusTarget {
  kind: string;
  ride?: boolean | 1;
  big?: boolean | 1;
  air?: boolean | 1;
  proj?: boolean | 1;
}

/** Extra schade van eenheid `unit` tegen doel `target` (1 = geen bonus).
 *  Zo hebben eenheden een duidelijke rol: pieken tegen ruiters, geschut tegen kampen, enz. */
export function bonusMul(unit: UnitDef, target: BonusTarget | null | undefined): number {
  const b = unit.bonus;
  if (!b || !target) return 1;
  // Een kamp is geen vijand maar een gebouw: daar kijken we naar het soort doel.
  // Geschut is ook sterk tegen de gebouwen van rivalen ('rb') en van andere spelers ('b').
  const match = b.vs === 'camp' ? ['c', 'rb', 'b'].includes(target.kind) : !!target[b.vs];
  return match ? b.mul : 1;
}

/** Welke soldaten sterk zijn tegen `unit`, van dit tijdperk en de twee ervoor: daar moet hij voor oppassen. */
export function beatenBy(unit: UnitDef, age: number): string[] {
  const target = { ...unit, kind: 'u', air: unit.fly };
  return Object.keys(UNITS).filter(k => {
    const U = UNITS[k];
    return !U.people && U.age <= age && U.age >= age - 2 && bonusMul(U, target) >= 1.5;
  });
}
