// Hoe dorpelingen hun werk kiezen, en waar ze staan als ze bezig zijn: alleen de getallen.

/* ---------- Welk werk ---------- */

/** Wat hij al deed, trekt zoveel keer harder: anders springt hij na elke vracht naar iets anders. */
const SAME_WORK = 1.7;
/** Moet hij zoveel tegels lopen (naar de bron, en met zijn vracht naar de opslag), dan trekt werk nog maar half. */
const HALF_PULL_AT = 30;

/**
 * Hoe hard werk trekt. `need` is hoe nodig het is (zie gatherPull in data/economy.ts), `trip` hoe ver hij ervoor
 * moet lopen, en `same` of hij dit al deed.
 */
export const workPull = (need: number, trip: number, same: boolean): number =>
  (need * (same ? SAME_WORK : 1)) / (1 + trip / HALF_PULL_AT);

/** Is er voor minder dan een minuut eten, dan gaat eten zoveel keer voor. */
export const HUNGER_FIRST = 3;
/** En wat je mist voor het gebouw dat je koos (maar nog niet kunt betalen) gaat zoveel keer voor. */
export const WISH_FIRST = 2.5;
/** Zoveel seconden spaart je dorp voor zo'n gebouw. Daarna kiest iedereen weer zoals anders. */
export const WISH_LASTS = 240;

/** Zoveel mensen passen er rond één boom, struik of rots. */
export const MOST_AT_SOURCE = 3;
/** Is er al iemand bezig, dan telt een bron zoveel tegels verder weg: zo neemt ieder zijn eigen boom. */
export const TAKEN_BY_OTHER = 7;

/** Zoveel dorpelingen gaan er uit zichzelf naar één bouwplaats. Wie bouwer is, mag altijd helpen (tot MOST_BUILDERS). */
export const HELPERS_AT_SITE = 3;
export const MOST_BUILDERS = 8;
/** Stuur je een groep, dan is een bouwplaats met zoveel bouwers wel vol; de rest gaat naar de volgende in de buurt. */
export const buildersFor = (size: number): number => Math.min(MOST_BUILDERS, 2 * size);
/** Een bouwer telt voor de volgende als zoveel tegels verder lopen: zo verdelen ze zich. */
export const BUILDER_THERE = 5;

/** Zo ver (in tegels) van de plek waar jij hem heen stuurde zoekt hij de volgende boom of akker. */
export const WORK_AREA = 14;
/** Is een klus klaar, dan kijkt een bouwer zo ver om zich heen of er nog iets te bouwen of te repareren is. */
export const NEXT_SITE_WITHIN = 9;
/** Zoveel klussen kan een dorpeling hoogstens onthouden (met Shift). */
export const MOST_ERRANDS = 20;

/* ---------- Waar hij staat ---------- */

/** Zoveel tegels blijft er tussen twee mensen die ergens bezig zijn. */
export const ELBOW_ROOM = 0.55;
/** Hoe ver van het midden van een bron je staat om erbij te kunnen: bij een boom een armlengte plus een bijl. */
const REACH: Record<string, number> = { tree: 0.46, bush: 0.47 };
export const reachFor = (source: string): number => REACH[source] ?? 0.56;
/** Zo ver staat een bouwer van de muur. */
export const FROM_WALL = 0.24;

/* ---------- Lopen ---------- */

/** Tegels per seconde, met lege handen en met een vracht. */
export const WALK_SPEED = 2.3;
export const LOADED_SPEED = 1.9;
/** Iedereen loopt net iets anders: zo loopt niemand precies gelijk op met een ander. */
export const ownPace = (id: number): number => 0.96 + (id % 5) * 0.02;
/** Zo ver houdt hij rechts van het midden van een pad (tegels): wie hem tegemoetkomt, loopt aan de andere kant. */
export const keepsRight = (id: number): number => 0.1 + (id % 3) * 0.07;
/** Komt iemand die loopt zo dicht bij een ander (tegels), dan stapt hij opzij: hooguit zoveel per speltik. */
export const PASSING_ROOM = 0.5;
export const PASSING_STEP = 0.035;
