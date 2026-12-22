// Wat er over de lijn gaat als je samen speelt: per soort ding de velden die je browser nodig heeft.
//
// De server rekent het spel uit en stuurt tien keer per seconde wat er veranderd is (zie net/mirror.ts). Je browser
// houdt daarmee een kopie van de wereld bij (zie net/replica.ts) en tekent die. Een veld dat hier niet in staat,
// kent alleen de server. Komt er een veld bij dat het scherm nodig heeft, zet het dan hier in de lijst.

/**
 * Hoe een veld over de lijn gaat:
 * - as:    zoals het is (getal, tekst of ja/nee)
 * - whole: afgerond op een heel getal (levens)
 * - tenth, cent: afgerond op een tiende of een honderdste
 * - bar:   een balk die steeds voller wordt: hooguit twee keer per seconde
 * - clock: een klokje waar je zelden naar kijkt: om de twee seconden (je browser telt er zelf bij op)
 * - kick:  begint bij een slag of een ronde en loopt vanzelf af: alleen sturen als hij opnieuw begint
 * - link:  een verwijzing naar iets anders in de wereld: alleen het nummer
 * - goal:  waar een dorpeling mee bezig is: een bron, akker, bouwplaats of kapot gebouw
 * - load:  wat een dorpeling draagt
 * - json:  een lijstje of object
 * - slow:  een lijstje of object met een klokje erin: hooguit twee keer per seconde
 */
export type Way =
  'as' | 'whole' | 'tenth' | 'cent' | 'bar' | 'clock' | 'kick' | 'link' | 'goal' | 'load' | 'json' | 'slow';

/** De velden van één soort ding. De volgorde is het nummer van het veld in een bericht. */
export type Shape = readonly (readonly [field: string, way: Way])[];

/** Gebouwen van spelers. */
const BUILDING: Shape = [
  ['type', 'as'],
  ['x', 'as'],
  ['y', 'as'],
  ['owner', 'as'],
  ['done', 'as'],
  ['hp', 'whole'],
  ['mhp', 'whole'],
  ['prog', 'bar'],
  ['bt', 'as'],
  ['on', 'as'],
  ['run', 'as'],
  ['act', 'kick'],
  ['aim', 'cent'],
  ['lvl', 'as'],
  ['pop_t', 'as'],
  ['starved', 'as'],
  ['blocked', 'as'],
  ['plenty', 'as'],
  ['saving', 'as'],
  ['roadFree', 'as'],
  ['rally', 'json'],
  ['q', 'json'],
  ['qt', 'bar'],
  ['ct', 'clock'],
  ['grade', 'as'],
  ['gradeT', 'clock'],
  ['fire', 'whole'],
  ['pick', 'as'],
  ['crew', 'as'],
];

const VILLAGER: Shape = [
  ['owner', 'as'],
  ['name', 'as'],
  ['job', 'as'],
  ['state', 'as'],
  ['hp', 'whole'],
  ['mhp', 'whole'],
  ['hidden', 'as'],
  ['dir', 'as'],
  ['res', 'as'],
  ['on', 'as'],
  ['carry', 'load'],
  ['tgt', 'goal'],
  ['tempo', 'tenth'],
  ['face', 'cent'],
  ['errand', 'json'],
  ['todo', 'json'],
];

/** Soldaten van spelers. */
const UNIT: Shape = [
  ['owner', 'as'],
  ['k', 'as'],
  ['hp', 'whole'],
  ['mhp', 'whole'],
  ['hidden', 'as'],
  ['dir', 'as'],
  ['order', 'as'],
  ['stance', 'as'],
  ['kills', 'as'],
  ['gx', 'tenth'],
  ['gy', 'tenth'],
  ['px', 'tenth'],
  ['py', 'tenth'],
  ['tgt', 'link'],
  ['swing', 'kick'],
  ['form', 'as'],
  ['face', 'cent'],
  ['todo', 'json'],
  ['tower', 'as'],
];

/** Vijanden, en soldaten van rivalen. */
const FOE: Shape = [
  ['type', 'as'],
  ['hp', 'whole'],
  ['mhp', 'whole'],
  ['hidden', 'as'],
  ['dir', 'as'],
  ['big', 'as'],
  ['air', 'as'],
  ['ride', 'as'],
  ['proj', 'as'],
  ['rate', 'as'],
  ['r', 'as'],
  ['camp', 'as'],
  ['boss', 'as'],
  ['pl', 'as'],
  ['rival', 'as'],
  ['uk', 'as'],
  ['mode', 'as'],
  ['helper', 'as'],
  ['retreat', 'as'],
  ['aggro', 'as'],
  ['alpha', 'tenth'],
  ['hx', 'tenth'],
  ['hy', 'tenth'],
  ['until', 'whole'],
  ['tgt', 'link'],
  ['swing', 'kick'],
  ['role', 'as'],
  ['loot', 'json'],
  ['plan', 'as'],
  ['sly', 'as'],
];

const CAMP: Shape = [
  ['x', 'as'],
  ['y', 'as'],
  ['tier', 'as'],
  ['hp', 'whole'],
  ['mhp', 'whole'],
  ['alive', 'as'],
  ['grown', 'as'],
];

/** Gebouwen van rivalen. */
const RIVAL_BUILDING: Shape = [
  ['rival', 'as'],
  ['type', 'as'],
  ['x', 'as'],
  ['y', 'as'],
  ['done', 'as'],
  ['hp', 'whole'],
  ['mhp', 'whole'],
  ['prog', 'bar'],
  ['bt', 'as'],
  ['aim', 'cent'],
];

/** Rivalen: wat iedereen van ze kan zien. (Wat ze van jouw team vinden, staat in TIE.) */
const RIVAL: Shape = [
  ['k', 'as'],
  ['p', 'as'],
  ['age', 'as'],
  ['x', 'as'],
  ['y', 'as'],
  ['chunks', 'json'],
  ['attacks', 'as'],
  ['wonderPot', 'bar'],
  ['dead', 'as'],
  ['deadDay', 'as'],
];

/** Spelers: wat iedereen van elkaar kan zien. */
const PLAYER: Shape = [
  ['name', 'as'],
  ['team', 'as'],
  ['colour', 'as'],
  ['people', 'as'],
  ['home', 'json'],
  ['age', 'as'],
  ['unl', 'json'],
  ['won', 'as'],
  ['wonBy', 'as'],
  ['over', 'as'],
  ['rebuild', 'json'],
  ['finale', 'slow'],
  ['joy', 'tenth'],
];

/** Alle soorten dingen. De plek in deze lijst is het nummer van de soort in een bericht. */
export const KINDS = [
  'player',
  'rival',
  'camp',
  'building',
  'rivalBuilding',
  'villager',
  'unit',
  'foe',
] as const;
export type Kind = (typeof KINDS)[number];

export const SHAPES: Record<Kind, Shape> = {
  player: PLAYER,
  rival: RIVAL,
  camp: CAMP,
  building: BUILDING,
  rivalBuilding: RIVAL_BUILDING,
  villager: VILLAGER,
  unit: UNIT,
  foe: FOE,
};
/** Wat kan lopen: de plek hiervan gaat apart over de lijn, zo klein mogelijk (zie net/frame.ts). */
export const MOVING: readonly Kind[] = ['villager', 'unit', 'foe'];

/** De wereld zelf, behalve de tijd (die staat in elk bericht). */
export const WORLD: Shape = [
  ['day', 'as'],
  ['speed', 'as'],
  ['rain', 'as'],
  ['diff', 'as'],
  ['peaceful', 'as'],
  ['meteor', 'json'],
  ['nextMeteor', 'whole'],
  ['starMeteor', 'as'],
];

/** Wat alleen jij van jouw dorp hoeft te weten. */
export const OWN: Shape = [
  ['raids', 'as'],
  ['tools', 'as'],
  ['carryCap', 'as'],
  ['autoTrain', 'as'],
  ['selfWork', 'as'],
  ['trainQ', 'as'],
  ['toolLvl', 'as'],
  ['armsLvl', 'as'],
  ['groups', 'json'],
  ['offer', 'json'],
  ['stance', 'as'],
  ['tech', 'json'],
  ['research', 'slow'],
  ['blessings', 'json'],
  ['blessingQueue', 'json'],
  ['forceRaid', 'as'],
  ['event', 'json'],
  ['lastEvent', 'whole'],
  ['buffs', 'json'],
  ['followups', 'json'],
  ['eventsSeen', 'json'],
  ['training', 'as'],
  ['trainT', 'bar'],
  ['bought', 'as'],
  ['hungry', 'as'],
  ['wonders', 'json'],
  ['traderDay', 'as'],
  ['boss', 'json'],
  ['bell', 'as'],
  ['raidFrom', 'json'],
];

/** Wat een rivaal van jouw team vindt (zie RivalTie in types.ts). */
export const TIE: Shape = [
  ['rel', 'tenth'],
  ['trade', 'json'],
  ['tradeT', 'bar'],
  ['tradeShort', 'as'],
  ['ally', 'as'],
  ['atWar', 'as'],
  ['warDay', 'as'],
  ['lastAttack', 'as'],
  ['raidDay', 'as'],
  ['threatDay', 'as'],
  ['spareUntil', 'as'],
  ['retry', 'json'],
  ['gifts', 'tenth'],
  ['helpDay', 'as'],
  ['offerDay', 'as'],
  ['trader', 'as'],
  ['giftDay', 'as'],
  ['angry', 'whole'],
];
