// Gedeelde types: hoe spelgegevens, de spelstand en eenheden eruitzien.
// Typen van losse speldata (zegeningen, gebeurtenissen, volken, ...) staan bij hun lijst in src/data/.
import type { FoeRole } from './data/foes';
import type { TowerAim } from './data/towers';

/** Hoeveelheid per grondstof, bijv. `{ wood: 30, stone: 10 }`. */
export type Cost = Record<string, number>;
/** Een tegel `[x, y]`. */
export type Tile = [number, number];
export type Path = Tile[];

// ---------- vaste spelgegevens ----------
export interface ResDef {
  n: string;
  c: string;
  age: number;
  cr?: 1;
}
export interface AgeDef {
  n: string;
  y: string;
  r: string;
  title: string;
  sub: string;
  lvl: string;
  acc: string;
}
export interface AgeUpDef {
  cost: Cost;
  pop: number;
  need: string[];
}
export interface Chapter {
  t: string;
  s: string;
  o: [string, () => boolean][];
}
export interface NodeDef {
  k: string;
  res: string;
  amt: [number, number];
  age: number;
  n: string;
  pump?: 1;
}
export interface DefenseDef {
  r: number;
  dmg: number;
  rate: number;
  air?: 1;
  splash?: number;
  laser?: 1;
}
export interface BuildingDef {
  n: string;
  cat: string;
  age: number;
  size: number;
  hp: number;
  cost: Cost;
  /** Hoogte, voor effecten en labels boven het gebouw. */
  h: number;
  desc?: string;
  pop?: number;
  drop?: 1;
  light?: number;
  def?: DefenseDef;
  nobuild?: 1;
  work?: number;
  train?: string;
  conv?: { in: Cost; out: Cost; t: number };
  gen?: { power: number; in?: Cost; t?: number; solar?: 1 };
  pump?: { res: string; t: number };
  power?: number;
  needNode?: string;
  once?: string;
  market?: 1;
  win?: 1;
  wall?: 1;
  gate?: 1;
  road?: 1;
  /** Geluid bij het werk (zie audio/sound.ts). */
  snd?: string;
  /**
   * Sfeer voor huizen in de buurt (zie data/charm.ts): versiering geeft plus (v > 0), lawaai en rook van een
   * fabriek min (v < 0). `r` is het bereik in tegels.
   */
  charm?: { v: number; r: number };
  /** Hulp voor akkers in de buurt: `farm` = zoveel sneller oogsten (0,2 = 20%), binnen `r` tegels. */
  aura?: { farm: number; r: number };
  /** Een voorziening voor huizen in de buurt (zie data/services.ts): `k` = welke, `r` = bereik in tegels. */
  serve?: { k: string; r: number };
  // Alleen bij wereldwonderen (zie data/wonders.ts):
  wonder?: boolean;
  /** Lidwoord ('de' of 'het'), en of de naam meervoud is. */
  article?: string;
  plural?: boolean;
  /** Eigen bouwtijd in seconden. */
  bt?: number;
  bonus?: Bonus;
  /** Korte uitleg van de bonus. */
  perk?: string;
  /** Een legendarisch monument (zie data/legends.ts): je kunt er maar één van hebben. */
  legend?: boolean;
}
export interface RoadDef {
  n: string;
  cost: Cost;
}
export interface UnitDef {
  n: string;
  src: string;
  age: number;
  hp: number;
  dmg: number;
  r: number;
  rate: number;
  spd: number;
  cost: Cost;
  t: number;
  proj?: 1;
  splash?: number;
  air?: 1;
  big?: 1;
  fly?: 1;
  ride?: 1;
  /** Extra schade tegen een soort doel: ruiters, pantser, vliegers, schutters of kampen (zie bonusMul). */
  bonus?: { vs: 'ride' | 'big' | 'air' | 'proj' | 'camp'; mul: number; d: string };
  /** Hoort bij één volk (zie data/peoples.ts). */
  people?: string;
  /** Korte extra uitleg bij de knop om hem te trainen. */
  note?: string;
  snd?: string;
}
export interface FoeDef {
  n: string;
  /** Eén van hen. */
  one: string;
  hp: number;
  dmg: number;
  spd: number;
  r: number;
  rate: number;
  proj?: 1;
  big?: 1;
  air?: 1;
  ride?: 1;
  snd?: string;
}
export interface TechDef {
  k: string;
  age: number;
  n: string;
  g: string;
  d: string;
  cost: Cost;
  t: number;
  /** Wat het onderzoek oplevert (sleutels uit data/bonus.ts). */
  bonus: Bonus;
}

// ---------- gebouwen, dorpelingen, soldaten, vijanden ----------
interface Hittable {
  id: number;
  x: number;
  y: number;
  hp: number;
  dead?: boolean;
  hidden?: boolean;
  flash?: number;
  /** Plek bij de vorige speltik, om vloeiend tussen twee tikken in te tekenen. */
  prevX?: number;
  prevY?: number;
  /** Waar de 3D-weergave hem op dit moment tekent. */
  rx?: number;
  ry?: number;
}

export interface Building extends Hittable {
  kind: 'b';
  /** Nummer van de speler van wie dit is (alleen spelen: altijd 0). Ook bij dorpelingen en soldaten. */
  owner: number;
  type: string;
  /** Samen spelen: de meeste levens van dit gebouw, zoals de server het uitrekent (zie fullHp in game/upgrades.ts). */
  mhp?: number;
  done: boolean;
  /** Bouwvoortgang (seconden werk) en totale bouwtijd. */
  prog: number;
  bt: number;
  on: boolean;
  /** Klok van fabriek/pomp, herlaadtijd van de verdediging, klok van de centrale. */
  ct: number;
  cd: number;
  gt: number;
  run: boolean;
  /** Wachtrij voor training (soorten eenheden) en de klok daarvan. */
  q: string[];
  qt: number;
  /** Hoe lang er nog zichtbaar gewerkt wordt (rook, gloed), in seconden. */
  act: number;
  lvl?: number;
  pop_t?: number;
  starved?: boolean;
  blocked?: boolean;
  rally?: { x: number; y: number } | null;
  aim?: number;
  /** Een fabriek of pomp pauzeert vanzelf: er is genoeg van wat hij maakt (zie game/caches.ts). Niet bewaard. */
  plenty?: boolean;
  /** De grondstof die een fabriek bewaart voor het volgende tijdperk, of leeg (zie game/buildings.ts). */
  saving?: string;
  /** Hoeft geen weg: een gebouw uit een oude opslag dat er niet aan te leggen was (zie game/roads.ts). */
  roadFree?: boolean;
  /** Welvaart van een huis, 0 (vervallen) tot 4 (prachtig); -1 = uit een oude opslag (zie game/houses.ts). */
  grade?: number;
  /** Klokje van de welvaart: omhoog als het huis groeit, omlaag (negatief) als het vervalt. */
  gradeT?: number;
  /** Het brandt nog zoveel seconden (zie game/fire.ts). */
  fire?: number;
  /** Een toren: op wie hij het liefst schiet (ontbreekt: wie het dichtstbij is). */
  pick?: TowerAim;
  /** Een toren of het stamhuis: zoveel mensen schieten er van binnen mee (zie game/crew.ts). */
  crew?: number;
}

/** Waar een dorpeling aan werkt: een bron, een akker, een bouwplaats, of een gebouw dat kapot is (fix). */
export type VTarget =
  | { k: 'node'; i: number }
  | { k: 'farm'; b: Building }
  | { k: 'site'; b: Building }
  | { k: 'fix'; b: Building };
export type VState = 'idle' | 'walk' | 'gather' | 'build' | 'hold' | 'sleep' | 'shelter';

export interface Villager extends Hittable {
  kind: 'v';
  owner: number;
  name: string;
  /** 'auto', 'build' of een grondstof. */
  job: string;
  state: VState;
  path: Path | null;
  carry: { res: string | null; amt: number };
  mhp: number;
  timer: number;
  /** Hoe snel hij nu verzamelt: zoveel slagen per seconde. */
  tempo?: number;
  wait: number;
  tgt: VTarget | null;
  keep: VTarget | null;
  res: string | null;
  threat: number;
  anim: number;
  /** Kijkrichting op het scherm: -1 links, 1 rechts. */
  dir: number;
  hidden: boolean;
  /** Wat de dorpeling doet bij aankomst. */
  on?: string | null;
  /** Het gebouw waar hij schuilt of slaapt (of naartoe loopt om dat te doen). */
  shelter?: number;
  /** Jij zette hem in een toren: daar blijft hij, ook als het veilig is. */
  post?: boolean;
  /** De klus die jij hem gaf, en wat er daarna komt (met Shift, zie game/errands.ts). */
  errand?: Errand | null;
  todo?: Errand[];
  /** De plek waar hij werkt of naartoe loopt: daar gaat niemand anders staan (zie game/workplace.ts). */
  spot?: { x: number; y: number } | null;
  /** Welke kant hij op kijkt als hij bezig is, bijvoorbeeld naar zijn boom (hoek, net als bij een soldaat). */
  face?: number;
  /** Tot dan (speltijd) neemt hij pauze bij het vuur, eens per avond (zie game/rest.ts). */
  breakUntil?: number;
}
/** Een klus voor een dorpeling (zie game/errands.ts). */
export interface Errand {
  /** Bouwen, repareren, iets halen, op de akker werken, ergens heen lopen, afleveren, of een toren in. */
  do: 'build' | 'fix' | 'gather' | 'farm' | 'walk' | 'drop' | 'enter';
  x: number;
  y: number;
  /** Het nummer van het gebouw. */
  id?: number;
  /** Bij halen: de tegel van de bron, en welke grondstof het is. */
  i?: number;
  res?: string;
  /** Hij is eraan begonnen (of er aangekomen). */
  begun?: boolean;
}

/** Wat een soldaat aan het doen is. enter: hij gaat een toren in om mee te schieten. */
export type Order = 'guard' | 'move' | 'attack' | 'amove' | 'patrol' | 'enter';
export type Stance = 'guard' | 'hold' | 'aggr';
/** Hoe een groep soldaten staat en loopt: in een blok, een brede rij, een wig of ver uit elkaar (zie data/army.ts). */
export type Formation = 'block' | 'line' | 'wedge' | 'loose';
/** Wat een soldaat kan aanvallen, met de naam die in een bevel staat (zie findTarget in game/targets.ts). */
export type TargetKind = 'foe' | 'camp' | 'rival' | 'unit' | 'villager' | 'building';
/** Een opdracht voor een soldaat (zie game/orders.ts). */
export interface UnitOrder {
  order: Exclude<Order, 'guard'>;
  /** Waarheen. Bij een aanval: waar het doel stond toen je klikte (voor de lijn op de kaart). */
  x: number;
  y: number;
  /** Het tempo waarin ze samen oplopen; 0 of niets = op volle snelheid. */
  pace?: number;
  /** Welke kant hij op kijkt als hij er is (zie `face` bij Unit). */
  face?: number;
  /** Alleen bij een aanval: wat voor doel het is. */
  kind?: TargetKind;
  /** Het nummer van het doel, of van de toren waar hij in moet. */
  id?: number;
}

export interface Unit extends Hittable {
  kind: 'u';
  owner: number;
  k: string;
  mhp: number;
  cd: number;
  path: Path | null;
  order: Order;
  gx: number;
  gy: number;
  px?: number;
  py?: number;
  tgt: Target | null;
  scan: number;
  anim: number;
  dir: number;
  pt: number;
  /** De toren waar hij in zit (dan is hij hidden), of waar hij naartoe loopt (zie game/crew.ts). */
  tower?: number;
  stance?: Stance;
  swing?: number;
  /** Verslagen vijanden: na 3, 8 en 15 wordt hij veteraan, elite en held (zie game/army.ts). */
  kills?: number;
  /** Looptempo in formatie, zodat de groep samen aankomt; 0 = op volle snelheid (zie formationMove). */
  pace?: number;
  /** Hij breekt eerst door deze muur van een tegenstander, op weg naar `goal`. */
  breach?: { wall: Building; goal: Target } | null;
  /** De opstelling waarin hij met een groep loopt; zonder keuze een blok. */
  form?: Formation;
  /** Wat hij hierna gaat doen, op volgorde (opdrachten met Shift). */
  todo?: UnitOrder[];
  /** Welke kant hij op kijkt als hij op zijn plek staat: een hoek, zoals Math.atan2(dx, dy). */
  face?: number;
  /** Een schutter stapt achteruit voor deze vijand: die komt te dichtbij. */
  wary?: Foe | Unit | Villager | null;
}

export interface Foe extends Hittable {
  kind: 'f';
  type: number;
  mhp: number;
  dmg: number;
  spd: number;
  r: number;
  rate: number;
  air: boolean;
  proj: boolean;
  big: boolean;
  cd: number;
  path: Path | null;
  tgt: Target | null;
  rt: number;
  pt: number;
  anim: number;
  dir: number;
  alpha: number;
  /** Het kamp dat deze vijand bewaakt; 0 bij een aanval. */
  camp: number;
  /**
   * De speler waar deze vijand op afgaat (of, bij een helper, die hij helpt). Ontbreekt bij kampbewakers en bij
   * soldaten van een rivaal die thuis zijn: die vechten met iedereen die te dichtbij komt.
   */
  pl?: number;
  /** Wachtpost: waar hij naar terugloopt als het rustig is. */
  hx: number;
  hy: number;
  retreat?: boolean;
  aggro?: boolean;
  swing?: number;
  // Alleen bij soldaten van een rivaal (zie spawnRivalUnit in game/rivals.ts):
  /** Nummer van de rivaal. */
  rival?: number;
  /** Soort soldaat (sleutel uit UNITS). */
  uk?: string;
  /** Thuis op wacht, onderweg naar jou, aan het aanvallen of op weg naar huis. */
  mode?: RivalMode;
  ride?: boolean;
  splash?: number;
  snd?: string;
  /** Speltijd waarop de mars of aanval voorbij is. */
  until?: number;
  /** Gezamenlijk looptempo van de groep op weg naar jou. */
  pace?: number;
  /** Een soldaat van een bondgenoot die jou komt helpen (zie sendHelpers in game/diplomacy.ts). */
  helper?: boolean;
  /** Speltijd waarop die helper aankwam. */
  since?: number;
  /** Een kampioen die een aanval leidt: het tijdperk waar hij bij hoort (zie data/bosses.ts). */
  boss?: number;
  /** Wat hij in zijn groep doet (zie data/foes.ts); ontbreekt bij een gewone vechter. */
  role?: FoeRole;
  /** Een dief met jouw spullen: versla hem voordat hij weg is, dan krijg je ze terug. */
  loot?: { res: string; amt: number } | null;
  /** De groep waar hij bij hoort (zie game/bands.ts). */
  band?: number;
  /** Nog aan het verzamelen, of op de vlucht. Ontbreekt: hij valt aan. */
  plan?: 'gather' | 'flee';
  /** Er loopt een aanvoerder in de buurt: dan slaat hij harder. */
  led?: boolean;
  /** Een sluiper die nog niemand gezien heeft. */
  sly?: boolean;
  /** Een klokje voor zijn rol: hoe lang een wolf al rondsluipt, of wanneer een brandstichter weer een fakkel heeft. */
  work?: number;
}
/** Wat een soldaat van een rivaal doet: thuis op wacht, op mars, aanvallen, naar huis, of jou helpen. */
export type RivalMode = 'home' | 'march' | 'raid' | 'return' | 'help';

export interface Camp extends Hittable {
  kind: 'c';
  tier: number;
  mhp: number;
  alive: boolean;
  /** Hoe vaak het al gegroeid is omdat niemand het aanviel (zie game/camps.ts). */
  grown?: number;
  /** De dag waarop het voor het laatst groeide of werd aangevallen. */
  day?: number;
}

/** Een gebouw van een rivaal (zie addBuilding in game/rivals.ts). Jouw gebouwen zijn `Building`. */
export interface RivalBuilding extends Hittable {
  kind: 'rb';
  /** Nummer van de rivaal. */
  rival: number;
  type: string;
  mhp: number;
  done: boolean;
  /** Bouwvoortgang en bouwtijd in seconden. */
  prog: number;
  bt: number;
  /** Herlaadtijd van een toren. */
  cd: number;
  aim?: number;
}

/** Een handelsverdrag: elke minuut geef je `giveAmt` van `give` en krijg je `getAmt` van `get`. */
export interface TradeDeal {
  give: string;
  giveAmt: number;
  get: string;
  getAmt: number;
}

/** De diplomatie met een rivaal (zie diplomacyStart in data/diplomacy.ts en game/diplomacy.ts). */
export interface Diplomacy {
  /** Relatie, van −100 (vijandig) tot 100 (beste vrienden). */
  rel: number;
  /** Het handelsverdrag (of null), en seconden sinds de laatste ruil. */
  trade: TradeDeal | null;
  tradeT: number;
  /** De handel wacht omdat je te weinig hebt (dan komt er maar één melding). */
  tradeShort?: boolean;
  /** Bondgenootschap, en oorlog (verklaard door jou of door hen) sinds dag `warDay`. */
  ally: boolean;
  atWar: boolean;
  warDay: number;
  /** Dag van hun laatste aanval op jou (of van de vrede of een betaalde eis). */
  lastAttack: number;
  /** Dag waarop ze je echt voor het laatst aanvielen: terugslaan is dan geen verraad. */
  raidDay: number;
  /** Je weigerde hun eis: op deze dag vallen ze aan (0 = niet). */
  threatDay: number;
  /** Je betaalde hun eis: tot deze dag vallen ze niet aan (0 = niet). */
  spareUntil: number;
  /** Per actie de dag vanaf wanneer je het opnieuw mag vragen. */
  retry: Record<string, number>;
  /** Geschenken van de laatste tijd (zakt 1 per dag). */
  gifts: number;
  /** Dag waarop ze je voor het laatst hulp stuurden, en dag van hun volgende bericht. */
  helpDay: number;
  offerDay: number;
}

/** Alles wat een rivaal van één team vindt en onthoudt. */
export interface RivalTie extends Diplomacy {
  /** De speler die het handelsverdrag sloot: die ruilt. */
  trader: number;
  /** Dag van hun laatste geschenk, en speltijd van de laatste aanval op hen. */
  giftDay: number;
  angry: number;
}

/**
 * Een rivaliserende beschaving (zie newRival in game/rivals.ts). De velden van RivalTie (relatie, oorlog, handel)
 * gelden voor het team van de speler die nu aan de beurt is: ze staan per team in `ties`.
 */
export interface Rival extends RivalTie {
  /** Per team wat ze van dat team vinden. */
  ties: RivalTie[];
  /** Klein nummer: soldaten en gebouwen verwijzen hiernaar. */
  id: number;
  /** Naam en kleur (sleutel uit data/rivals.ts). */
  k: string;
  /** Karakter: bouwer, krijger of handelaar. */
  p: string;
  age: number;
  /** Spaarpot voor gebouwen en tijdperken, en die voor soldaten. */
  bank: number;
  war: number;
  /** Seconden tot de volgende soldaat klaar is, en hoeveel er al getraind zijn. */
  trainT: number;
  trained: number;
  /** Linkerbovenhoek van hun stamhuis. */
  x: number;
  y: number;
  /** De gebieden (nummers) die van hen zijn. */
  chunks: number[];
  bs: RivalBuilding[];
  attacks: number;
  /** Alleen in oude opslag: de dag van de volgende aanval (bij het laden weggehaald, zie cleanDiplomacy). */
  nextAttack?: number;
  grewDay: number;
  /** Speltijd van de laatste treffer op hun stad. */
  alarm: number;
  buildWait: number;
  /** Spaarpot voor een wereldwonder, en hoe lang ze niet proberen er een neer te zetten. */
  wonderPot: number;
  wonderWait: number;
  dead: boolean;
  deadDay: number;
}

export type Target = Building | Villager | Unit | Foe | Camp | RivalBuilding;
export type Mobile = Villager | Unit | Foe;
/**
 * Iets wat je aanvalt, met wat de diplomatie erover vraagt: van welke rivaal is het (`rival`, alleen bij
 * soldaten en gebouwen van een rivaal) en is het een helper van een bondgenoot? Bij de rest is dat leeg.
 */
export type AttackTarget = Target & { rival?: number; helper?: boolean };

export interface Projectile {
  x: number;
  y: number;
  t: Target;
  lx: number;
  ly: number;
  dmg: number;
  splash: number;
  spd: number;
  col: string;
  foe: boolean;
  /** De speler die schoot (een soldaat of toren), of -1 bij een schot van een vijand. */
  owner: number;
  /** Geschoten door een helper van een bondgenoot, en van welke rivaal die is (anders 0). */
  ally: boolean;
  allyOf: number;
  /** Jouw soldaat die schoot (anders null): verslaat het schot een vijand, dan telt dat voor hem. */
  by?: Unit | null;
  big: boolean;
  h0: number;
  done?: boolean;
  prevX?: number;
  prevY?: number;
}

export type Fx =
  | { type: 'beam'; x: number; y: number; x2: number; y2: number; life: number; col: string }
  | { type: 'boom'; x: number; y: number; life: number; r: number; max?: number }
  | { type: 'smoke'; x: number; y: number; z: number; vz: number; life: number; max: number; col?: string }
  | { type: 'float'; x: number; y: number; z: number; txt: string; col: string; life: number; max: number }
  | {
      type: 'chip';
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      life: number;
      max: number;
      col: string;
    }
  | { type: 'ring'; x: number; y: number; life: number; max: number; col: string };

export interface LogEntry {
  d: number;
  t: string;
  k: string;
  x?: number;
  y?: number;
  id: number;
}
/** Een aanbod van de reizende handelaar: je krijgt `amt` van `want` voor `price` van `give`. */
export interface Offer {
  want: string;
  amt: number;
  give: string;
  price: number;
  until: number;
  /** Een aanbod van de handelaar heeft geen afzender; een bericht van een rivaal wel (zie RivalOffer). */
  from?: undefined;
}
/** Wat een rivaal je stuurt: een ruil, een vraag om hulp, een verbond, een eis of vrede. */
export type OfferKind = 'trade' | 'ask' | 'ally' | 'demand' | 'peace';
/**
 * Een bericht van een rivaal (zie makeRivalOffer in game/diplomacy.ts), in hetzelfde kaartje als de
 * handelaar. Bij een ruil krijg je `amt` van `want`; bij een ruil, vraag of eis betaal je `price` van `give`.
 */
export interface RivalOffer {
  /** Nummer van de rivaal die het stuurt. */
  from: number;
  kind: OfferKind;
  /** Speltijd waarop het bericht verloopt: geen antwoord telt als nee. */
  until: number;
  /** De zin zonder de naam (voor het kaartje), en de hele zin (voor het logboek). */
  line?: string;
  text?: string;
  want?: string;
  amt?: number;
  give?: string;
  price?: number;
  /** Bij een eis: zoveel dagen vallen ze niet aan als je betaalt. */
  spareDays?: number;
}
/** Het kaartje van een gebeurtenis dat nu openstaat (zie startEvent in game/events.ts). */
export interface GameEvent {
  /** Sleutel uit data/events.ts. */
  k: string;
  /** Speltijd waarop de laatste keuze vanzelf gebeurt. */
  until: number;
  text: string;
  /** De gebeurtenis waar dit een vervolg op is, of leeg. */
  from: string;
  /** Tegel van de bosbrand. */
  fx?: number;
  fy?: number;
}

/** Een bonus: per sleutel uit data/bonus.ts hoeveel erbij, bijv. `{ 'army.dmg': 0.15 }` is 15% meer schade. */
export type Bonus = Record<string, number>;

/** Een tijdelijke bonus uit een gebeurtenis (zie addBuff in game/events.ts). */
export interface Buff {
  k: string;
  n: string;
  /** Pictogram. */
  g: string;
  /** De gekozen knop (ontbreekt bij oude opslag). */
  l?: string;
  d: string;
  bonus: Bonus;
  /** Speltijd waarop de bonus voorbij is. */
  until: number;
}

/** Een vervolg op een gebeurtenis dat nog komt: gebeurtenis k op dag `day`, na gebeurtenis `from`. */
export interface Followup {
  k: string;
  day: number;
  from: string;
}

/** Een zegening die je nog mag kiezen: bij welk tijdperk, en vanaf welke speltijd. */
export interface BlessingSlot {
  age: number;
  at: number;
  /** De beloning voor een verslagen kampioen: dan liggen er andere kaarten (zie game/bosses.ts). */
  boss?: boolean;
}

/** De sterrenpoort die oplaadt (zie data/finale.ts en game/finale.ts). */
export interface FinaleState {
  /** Zoveel uur (op de klok) laadt de poort al op, en zoveel uur moet hij in totaal (0 = verwoest). */
  hours: number;
  need: number;
  /** Alle rivalen zijn al opgeroepen voor hun grote aanval. */
  rivalsCalled: boolean;
  /** Helemaal opgeladen: de poort is open. */
  done: boolean;
  /** Zo vaak werd de poort verwoest tijdens het opladen. */
  resets: number;
}

/** De kampioen die de volgende aanval leidt: het tijdperk waar hij bij hoort (zie game/bosses.ts). */
export interface PendingBoss {
  age: number;
  /** De dag van het nieuwe tijdperk; hij komt pas na een rustige nacht (0 = meteen klaar, zoals oude opslag). */
  day: number;
}

/**
 * Wie een wereldwonder heeft, gezien door één speler, en sinds welke dag. `by` is 'you' (jij), de sleutel van een
 * rivaal, of bij een andere speler zijn nummer met een p ervoor: 'p2'.
 */
export interface WonderOwner {
  by: string;
  day: number;
}

/** De keuzes van het nieuw-spelscherm (zie gameOpts in game/state.ts). */
export interface GameOpts {
  people: string;
  diff: number;
  map: string;
  seedCode: string;
  /** Manieren om te winnen (sleutels uit data/victories.ts). */
  victories: string[];
  rivals: number;
  /** Kaartgrootte: n bij n tegels (zie MAP_SIZES in data/maps.ts). */
  size: number;
}

/** Een speler die meedoet aan een nieuw spel (zie newGame in game/state.ts). */
export interface PlayerSetup {
  name: string;
  /** Volk (sleutel uit data/peoples.ts). */
  people: string;
  /** Wie hetzelfde teamnummer heeft, speelt samen. */
  team: number;
  colour: string;
}

/**
 * Wat je aan newGame meegeeft (zie game/state.ts): de keuzes van het nieuw-spelscherm, of een uitdaging.
 * Wat ontbreekt, wordt de standaard; zonder seed komt er een willekeurige wereld.
 */
export interface NewGameOptions {
  seed?: number;
  people?: string;
  diff?: number;
  map?: string;
  victories?: string[];
  rivals?: number;
  /** Kaartgrootte (zie MAP_SIZES in data/maps.ts); zonder keuze de gewone grootte. */
  size?: number;
  /** Spelregels (sleutels uit data/modifiers.ts); komen van de uitdaging. */
  mods?: string[];
  /** De uitdaging: sleutel, en bij de wereld van de dag de datum. */
  scenario?: { k: string; date: string };
  /** Samen spelen: wie er meedoen. Zonder deze lijst speel je alleen. */
  players?: PlayerSetup[];
}

/** De uitdaging van dit spel (zie cleanScenarioState in data/scenarios.ts). */
export interface ScenarioState {
  k: string;
  /** Datum van de wereld van de dag, zoals "2026-10-15"; anders leeg. */
  date: string;
  /** Speltijd waarop het doel gehaald werd, of null. */
  doneAt: number | null;
  /** 'time' als de tijd op was, anders leeg. */
  failed: '' | 'time';
  warned: number;
}

/** Eén regel van de eindscore (zie gameScore in data/score.ts). */
export interface ScoreRow {
  k: string;
  n: string;
  count: number;
  per: number;
  pts: number;
}

/** Eén afgelopen spel, zoals het in het profiel staat (zie scoreNow in game/achievements.ts). */
export interface GameRecord {
  score: number;
  medal: string;
  won: boolean;
  /** Waarmee je won; ontbreekt in profielen van vóór de keuze hoe je wint. */
  wonBy?: string;
  age: number;
  day: number;
  people: string;
  diff: number;
  /** Speelde je met de vredige modus aan? Ontbreekt in oudere profielen. */
  peaceful?: boolean;
  // Alleen bij een uitdaging:
  scenario?: string;
  date?: string;
  /** Tijd of verlies waarmee de medaille gehaald is (lager is beter). */
  value?: number;
  time?: number;
  losses?: number;
  /** Wanneer het spel in het profiel kwam (tijd in ms). */
  at?: number;
}

/** De eindscore van een spel: de profielregel plus de losse regels van de score. */
export interface GameResult extends GameRecord {
  at: number;
  rows: ScoreRow[];
  raw: number;
  sum: number;
  factor: number;
  /** Was het een nieuw record? */
  record: boolean;
}

/** Het spelersprofiel (zie core/profile.ts). Blijft bewaard, ook na een nieuw spel. */
export interface Profile {
  /** Prestatie → wanneer gehaald (tijd in ms). */
  achievements: Record<string, number>;
  games: number;
  wins: number;
  best: { score: number; perPeople: Record<string, number>; perDiff: Record<string, number> };
  unlockedPeoples: string[];
  /** Je laatste spellen, nieuwste eerst. */
  recent: GameRecord[];
  /** Per uitdaging: beste medaille, beste tijd of minste verlies, en hoe vaak gewonnen. */
  scenarios: Record<string, { medal: string; best: number | null; wins: number }>;
  /** Per datum: je beste spel in de wereld van de dag. */
  daily: Record<string, { score: number; medal: string; won: boolean }>;
}

/**
 * Tellers voor doelen, prestaties en de score. Per getrainde soort eenheid komt er een teller bij
 * (sleutel uit UNITS); daarom mag er elke sleutel in staan.
 */
export interface Stats {
  gathered: number;
  killed: number;
  born: number;
  camps: number;
  trained: number;
  knight: number;
  /** Muren en poorten gebouwd. */
  walls: number;
  /** Aanvallen doorstaan, en de dag waarop de laatste aanval echt begon. */
  survived: number;
  raidDay: number;
  meteors: number;
  /** Rivalen verslagen. */
  rivals: number;
  wondersBuilt: number;
  /** Wonderen afgemaakt terwijl een rivaal hetzelfde wonder bouwde. */
  wonderRaces: number;
  /** Wonderen veroverd door een rivaal te verslaan. */
  wondersTaken: number;
  /** Kampioenen verslagen (zie game/bosses.ts). */
  bosses: number;
  /** Bondgenootschappen en handelsverdragen gesloten, en grondstoffen ontvangen via verdragen. */
  alliances: number;
  treaties: number;
  traded: number;
  /** Dorpelingen en gebouwen (geen muren) die je kwijtraakte. */
  lost: number;
  /** Stond de vredige modus ooit aan in dit spel? Dan telt de score half. */
  peaceUsed: boolean;
  [unit: string]: number | boolean;
}

/** Een aanvaller die nog moet verschijnen; `boss` is het tijdperk van de kampioen die de aanval leidt. */
export interface Arrival {
  type: number;
  x: number;
  y: number;
  scale: number;
  /** Speltijd waarop hij verschijnt. */
  at: number;
  boss?: number;
  /** Op welke speler hij afgaat (ontbreekt in oude opslag: dan speler 0). */
  pl?: number;
  role?: FoeRole;
  /** Zijn groep, en waar die zich verzamelt. */
  band?: number;
  meet?: Tile;
}

/** De wereld: wat voor alle spelers hetzelfde is. */
export interface WorldState {
  seed: number;
  /** Iedereen die meedoet; hun plek in de lijst is hun nummer. Speel je alleen, dan ben jij de enige. */
  players: GameState[];
  /** Speltijd in seconden, uur van de dag (0-24) en dagnummer. */
  t: number;
  clock: number;
  day: number;
  speed: number;
  foes: Foe[];
  proj: Projectile[];
  fx: Fx[];
  regrow: { i: number; t: number; at: number }[];
  camps: Camp[];
  /** Aanvallers die nog komen. */
  spawnQ: Arrival[];
  /** Het volgende vrije nummer, voor alles wat een nummer krijgt. */
  nid: number;
  rain: number;
  diff: number;
  peaceful: boolean;
  opts: GameOpts;
  /** De uitdaging van dit spel, of null. */
  scenario: ScenarioState | null;
  /** Spelregels van een uitdaging (sleutels uit data/modifiers.ts). */
  mods: string[];
  rivals: Rival[];
  /** Aangekondigde of vallende meteoriet, en wanneer de volgende komt. */
  meteor?: Meteor | null;
  nextMeteor?: number;
  starMeteor?: boolean;
}

/** Eén speler: zijn dorp, zijn voorraad en alles wat hij koos. */
export interface PlayerState {
  /** Nummer (en plek in de lijst met spelers), naam, team en kleur. */
  nr: number;
  name: string;
  team: number;
  colour: string;
  /** Waar het dorp begon: het midden van het eerste stamhuis. */
  home: { x: number; y: number };
  age: number;
  res: Record<string, number>;
  /** Gebieden (CN × CN) die van jou zijn: 1 = van jou. */
  unl: number[];
  bs: Building[];
  vs: Villager[];
  us: Unit[];
  log: LogEntry[];
  raids: number;
  tools: number;
  carryCap: number;
  autoTrain: boolean;
  /** Zoekt iemand zonder werk (of een bouwer zonder bouwwerk) zelf iets nuttigs? */
  selfWork: boolean;
  /** Tot dan (speltijd) juicht het hele dorp: zie game/joy.ts. */
  joy: number;
  /** Je koos een gebouw dat je nog niet kunt betalen: tot dan (speltijd) halen ze eerst wat je ervoor mist. */
  wish: { type: string; until: number } | null;
  trainQ: number;
  toolLvl: number;
  armsLvl: number;
  groups: Record<string, number[]>;
  hist: number[][];
  /** Het kaartje bovenaan: een aanbod van de handelaar of een bericht van een rivaal, of null. */
  offer: Offer | RivalOffer | null;
  stance: Stance;
  tech: Record<string, number>;
  research: { k: string; t: number } | null;
  /** Je volk (sleutel uit data/peoples.ts). */
  people: string;
  /** Gekozen zegeningen (sleutels uit data/blessings.ts) en die je nog mag kiezen. */
  blessings: string[];
  blessingQueue: BlessingSlot[];
  forceRaid: number;
  /** Waar de aanval van vannacht vandaan komt: verkenners zien dat 's avonds al. Leeg = nog niets gezien. */
  raidFrom: Tile[];
  /** De alarmbel luidt: iedereen schuilt binnen tot het veilig is. */
  bell: boolean;
  /** Gebeurtenissen: het kaartje dat nu openstaat, en de speltijd van de laatste. */
  event: GameEvent | null;
  lastEvent: number;
  /** Tijdelijke bonussen uit gebeurtenissen. */
  buffs: Buff[];
  /** Vervolgen die nog komen. */
  followups: Followup[];
  /** Gebeurtenissen die al geweest zijn (de laatste 60). */
  eventsSeen: string[];
  /** Alleen in oude opslag (het oogstfeest); bij laden wordt het een tijdelijke bonus. */
  buff?: { work?: number };
  training: boolean;
  trainT: number;
  won: boolean;
  /** Waarmee je won (sleutel uit data/victories.ts, of 'scenario'), of leeg. */
  wonBy: string;
  /** Verloren: je stamhuis is gevallen (samen spelen: van het hele team). */
  over: boolean;
  /**
   * Samen spelen: speltijd waarop je bondgenoten je gevallen stamhuis weer hebben opgebouwd, en waar het stond
   * (zie game/fall.ts). Anders null.
   */
  rebuild: { at: number; x: number; y: number } | null;
  bought: number;
  /** Geen voedsel: je volk werkt half zo snel en je leger vecht slechter (zie update in game/update.ts). */
  hungry: boolean;
  /** De speler kreeg al de melding dat er geen voedsel is; de volgende komt pas als er weer genoeg is. */
  hungerTold?: boolean;
  stats: Stats;
  /** Prestaties die je in dít spel voor het eerst haalde. */
  achieved: string[];
  /** De eindscore, zodra het spel gewonnen of verloren is. */
  result: GameResult | null;
  /** Telt dit spel al mee bij "gespeeld" in je profiel? */
  countedAsPlayed: boolean;
  /** Je allereerste spel: dan is de eerste aanval een oefening. (Opslag van vroeger weet dit niet.) */
  practice?: boolean;
  /** Wie welk wereldwonder heeft, gezien door deze speler (zie WonderOwner). */
  wonders: Record<string, WonderOwner>;
  /** De dag waarop de handelaar van het Oost-Indisch Huis voor het laatst kwam. */
  traderDay: number;
  /** De sterrenpoort die oplaadt, of null zolang hij nog nooit af was. */
  finale: FinaleState | null;
  /** De kampioen die de volgende aanval leidt, of null. */
  boss: PendingBoss | null;
}

/**
 * Het spel zoals één speler het ziet: zijn eigen dorp én de gedeelde wereld. Zo hoeven de regels niet steeds te
 * vragen wat van wie is: G.res is de voorraad van wie er nu aan de beurt is, G.foes is voor iedereen hetzelfde
 * (zie game/players.ts).
 */
export interface GameState extends WorldState, PlayerState {}

/** Wat de knop van de coach doet: een gebouw neerzetten (b) of iets anders (k). */
export interface CoachAct {
  l: string;
  b?: string;
  /** speed: de tijd op 2× zetten (als je alleen nog hoeft te wachten). road: pad aanleggen naar gebouw id. */
  k?: 'age' | 'alarm' | 'expand' | 'sel' | 'speed' | 'road';
  id?: number;
  /** Bij uitbreiden: de grondstof die je zoekt. */
  r?: string;
}

export interface Meteor {
  x: number;
  y: number;
  t: number;
  falling: boolean;
  /** Bij welke speler hij neerkomt: de ertsen passen bij wat die speler nodig heeft. */
  pl?: number;
}
