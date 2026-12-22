// Alles wat een speler kan doen, als lijst: de naam van elk bevel en wat erbij hoort.
// Een bevel is een klein berichtje, zoals { c: 'stop', us: [12, 15] }. Alleen spelen? Dan gaat het meteen naar de
// regels. Samen spelen? Dan gaat het naar de server, die eerst nakijkt of het berichtje klopt (checkCommand).

import type { Formation, Stance, TargetKind } from '../../types';
import { GROUP_KEYS } from '../../data/army';
import { LARGEST_MAP } from '../../data/maps';
import { TOWER_AIM_KEYS } from '../../data/towers';

/** Kijkt of een waarde klopt. Zo weten ook de types wat er in een bevel zit. */
type Check<T> = (value: unknown) => value is T;

/**
 * Alle getallen hebben een grens. Dat moet: vraagt iemand met een vals bericht om een muur van een miljard tegels, dan
 * zou de server daar nooit mee klaar zijn.
 */
const between =
  (low: number, high: number): Check<number> =>
  (value): value is number =>
    typeof value === 'number' && value >= low && value <= high;
/** Een heel getal van 0 tot en met `most`. */
const upTo =
  (most: number): Check<number> =>
  (value): value is number =>
    between(0, most)(value) && Number.isInteger(value);
/** Een plek op de kaart. Net buiten de rand mag: daar kun je met de muis ook naar wijzen. */
const place = between(-LARGEST_MAP, 2 * LARGEST_MAP);
/** De kolom of de rij van een tegel, en het nummer van een tegel (rij × breedte + kolom). */
const tile = upTo(LARGEST_MAP - 1),
  tileNr = upTo(LARGEST_MAP * LARGEST_MAP - 1);
/** Het nummer van iets in het spel: een soldaat, een gebouw, een kamp. */
const id = upTo(2 ** 31);
/** Hoeveel je er in één keer wilt: soldaten, dorpelingen, of de zoveelste uit een rijtje. */
const few = upTo(200);
/** Hoeveel je van een grondstof stuurt. */
const amount = upTo(1_000_000);
/**
 * Een naam uit een van onze lijsten, zoals 'house'. Woorden die JavaScript zelf op elke lijst zet (zoals 'toString')
 * mogen niet: opzoeken zou dan iets geven wat er niet in hoort.
 */
const text: Check<string> = (value): value is string =>
  typeof value === 'string' && value.length <= 40 && !(value in {});
const yesNo: Check<boolean> = (value): value is boolean => typeof value === 'boolean';
// Meer nummers dan dit in één bevel kan niet kloppen: zoveel mensen past er niet op de kaart
const MOST_IDS = 2000;
const ids: Check<number[]> = (value): value is number[] =>
  Array.isArray(value) && value.length <= MOST_IDS && value.every(id);
function oneOf<T extends string>(...options: T[]): Check<T> {
  return (value): value is T => typeof value === 'string' && (options as string[]).includes(value);
}
/** Dit deel mag ook ontbreken. */
function maybe<T>(check: Check<T>): Check<T | undefined> {
  return (value): value is T | undefined => value === undefined || check(value);
}

/**
 * Waar je op mikt: een vijand of soldaat van een rivaal (foe), een kamp, een gebouw van een rivaal (rival), of iets
 * van een andere speler: een soldaat (unit), een dorpeling (villager) of een gebouw (building).
 */
const targetKind = oneOf<TargetKind>('foe', 'camp', 'rival', 'unit', 'villager', 'building');
const stance = oneOf<Stance>('guard', 'hold', 'aggr');
const walkMode = oneOf('move', 'amove', 'patrol');

export const COMMANDS = {
  // ---- soldaten (us: hun nummers) ----
  // later (met Shift): pas na wat ze al moeten doen
  /** Loop naar een plek. amove: vecht onderweg. patrol: loop heen en weer. together: samen aankomen. */
  move: { us: ids, x: place, y: place, mode: walkMode, together: maybe(yesNo), later: maybe(yesNo) },
  /** Ga op een rij staan, van (x, y) tot (x2, y2). */
  row: { us: ids, x: place, y: place, x2: place, y2: place, mode: walkMode, later: maybe(yesNo) },
  /** De opstelling waarin ze lopen en staan: een blok, een rij, een wig of los van elkaar. */
  formation: { us: ids, form: oneOf<Formation>('block', 'line', 'wedge', 'loose') },
  attack: { us: ids, kind: targetKind, id, later: maybe(yesNo) },
  stop: { us: ids },
  stance: { us: ids, stance },
  /** Wat nieuwe soldaten uit zichzelf doen. */
  newStance: { stance },
  /** Maak van deze soldaten en dorpelingen groep g (1 tot 5). */
  group: { g: oneOf(...GROUP_KEYS), ids },

  // ---- dorpelingen (vs: hun nummers) ----
  // Een groep verdeelt zich over de bomen, akkers of bouwplaatsen eromheen. later (met Shift): achteraan in hun rij
  buildAt: { vs: ids, b: id, later: maybe(yesNo) },
  farmAt: { vs: ids, b: id, later: maybe(yesNo) },
  /** Verzamel op tegel i. */
  gatherAt: { vs: ids, i: tileNr, later: maybe(yesNo) },
  /** Breng wat ze dragen naar opslag b. */
  dropAt: { vs: ids, b: id, later: maybe(yesNo) },
  walkTo: { vs: ids, x: place, y: place, later: maybe(yesNo) },
  /** Vergeet alle klussen, en ga verder met je gewone werk. */
  forget: { vs: ids },
  /** Een vaste taak: een grondstof, 'build' (bouwen) of 'auto' (kies zelf). */
  job: { vs: ids, job: text },
  /** Eén dorpeling meer of minder op deze taak. */
  moreWork: { job: text },
  lessWork: { job: text },
  /** Stuur de n dichtstbijzijnde vrije dorpelingen naar tegel i, of naar bouwplaats b. */
  sendTo: { i: tileNr, n: few },
  helpBuild: { b: id },
  trainVillager: {},
  autoTrain: { on: yesNo },
  /** Zoekt iemand zonder werk (of een bouwer zonder bouwwerk) zelf iets nuttigs? */
  selfWork: { on: yesNo },

  // ---- verdedigen ----
  /** De alarmbel: iedereen naar binnen, of weer aan het werk. */
  bell: { on: yesNo },
  /** Ga toren b in om mee te schieten. */
  enter: { b: id, us: ids, vs: ids, later: maybe(yesNo) },
  /** Stuur wie er het dichtst bij is toren b in, of laat iedereen eruit. */
  man: { b: id },
  leave: { b: id },
  /** Waar toren b op mikt (all: al je torens). */
  aim: { b: id, pick: oneOf(...TOWER_AIM_KEYS), all: maybe(yesNo) },
  /** Deze dorpelingen repareren (of blussen) gebouw b. */
  fixAt: { vs: ids, b: id, later: maybe(yesNo) },

  // ---- bouwen en slopen ----
  /** Spaar voor dit gebouw: wie zelf zijn werk kiest, haalt eerst wat je ervoor mist. */
  wish: { type: text },
  /** Zet een gebouw neer. vs: dorpelingen die het gaan bouwen (later: na wat ze al moeten doen). */
  place: { type: text, x: tile, y: tile, vs: ids, later: maybe(yesNo) },
  /** Een hele rij van hetzelfde (wegen, muren) van (x, y) naar (x2, y2). */
  placeLine: { type: text, x: tile, y: tile, x2: tile, y2: tile, vs: ids, later: maybe(yesNo) },
  demolish: { b: id },
  demolishLine: { x: tile, y: tile, x2: tile, y2: tile },
  roadRemove: { i: tileNr },
  /** Leg een pad van gebouw b naar de dichtstbijzijnde weg. */
  roadLink: { b: id },
  buyLand: { cx: tile, cy: tile },

  // ---- gebouwen ----
  /** Gebouw aan of uit. */
  power: { b: id, on: yesNo },
  rally: { b: id, x: place, y: place },
  train: { b: id, unit: text, n: few },
  /** Haal nummer `index` uit de wachtrij (je krijgt de kosten terug). */
  cancelTrain: { b: id, index: few },
  buy: { b: id, res: text },
  sell: { b: id, res: text },

  // ---- verbeteren ----
  upgrade: { b: id },
  upgradeType: { type: text },
  upgradeAll: {},
  tools: {},
  arms: {},
  research: { tech: text },
  renewType: { type: text },
  renewAll: {},
  renewRoads: {},
  /** Maak alles weer heel, of alleen gebouw b. */
  repair: { b: maybe(id) },
  ageUp: {},

  // ---- keuzes ----
  blessing: { k: text },
  skipBlessing: {},
  event: { choice: few },
  /** Antwoord op een aanbod (van de handelaar of van een rivaal). */
  offer: { yes: yesNo },
  diplomacy: { rival: id, action: text },
  /** Samen spelen: stuur grondstoffen naar teamgenoot nummer `to`. */
  gift: { to: few, res: text, n: amount },
  peaceful: { on: yesNo },
  speed: { s: few },
};

type Shapes = typeof COMMANDS;
export type CommandName = keyof Shapes;
/** Wat er bij een bevel hoort, zoals { us, x, y, mode } bij 'move'. */
export type CommandArgs<K extends CommandName> = {
  [P in keyof Shapes[K] as undefined extends Checked<Shapes[K][P]> ? never : P]: Checked<Shapes[K][P]>;
} & {
  [P in keyof Shapes[K] as undefined extends Checked<Shapes[K][P]> ? P : never]?: Checked<Shapes[K][P]>;
};
type Checked<C> = C extends Check<infer T> ? T : never;
/** Eén bevel: de naam (c) en wat erbij hoort. */
export type Command = { [K in CommandName]: { c: K } & CommandArgs<K> }[CommandName];

/** Is dit een goed bevel? Van buiten (over het netwerk) kan van alles komen: dan geeft dit null. */
export function checkCommand(raw: unknown): Command | null {
  if (!raw || typeof raw !== 'object') return null;
  const given = raw as Record<string, unknown>,
    name = given.c;
  if (typeof name !== 'string' || !Object.hasOwn(COMMANDS, name)) return null;
  const shape = COMMANDS[name as CommandName] as Record<string, Check<unknown>>;
  for (const part in shape) if (!shape[part](given[part])) return null;
  return raw as Command;
}
