import type { Building, Foe, GameState, NewGameOptions, OfferKind, Rival, Unit } from './types';
// Alleen tijdens ontwikkelen (npm run dev): handige hulpjes in de browserconsole
// en voor automatische tests, bijv. window.__tp.G of __tp.place('hut', x, y).
import { store } from './core/store';
import { B } from './data/buildings';
import { G, newGame } from './game/state';
import { placeBuilding } from './game/entities';
import { cam } from './render/scene';
import { centerOn } from './render/camera';
import * as world from './world/world';

/** De hulpjes op window.__tp (alleen in dev-modus); de velden met ? komen er hieronder bij. */
interface DevTools {
  readonly G: GameState;
  store: typeof store;
  B: typeof B;
  cam: typeof cam;
  world: typeof world;
  /** Een getal is de seed. */
  newGame: (o?: number | NewGameOptions) => void;
  centerOn: typeof centerOn;
  place: (type: string, x: number, y: number) => Building;
  GLOWS?: typeof GLOWS;
  gpu?: typeof gpuReport;
  /** De 3D-scène (R3.info: hoeveel er getekend wordt) en de beeldkwaliteit: __tp.quality.setQuality('mid'). */
  scene3d?: typeof scene3d;
  quality?: typeof quality;
  /** Het laden van de echte materialen: __tp.materials.materialProgress. */
  materials?: typeof materials;
  caches?: typeof caches;
  config?: typeof config;
  meteor?: () => void;
  nodes3d?: typeof nodes3d;
  terrain3d?: typeof terrain3d;
  sel?: typeof sel;
  proj?: typeof proj;
  setAge?: (n: number) => void;
  rich?: (n?: number) => void;
  unit?: (k: string, x: number, y: number) => Unit;
  foe?: (type: number, x: number, y: number) => Foe;
  bonus?: typeof bonus;
  tech?: (k: string) => void;
  ageUp?: () => void;
  bless?: () => void;
  saves?: typeof saves;
  unlockPeoples?: () => void;
  playAs?: (people: string, diff?: number) => void;
  profile?: typeof profile;
  achievements?: typeof achievements;
  checkAchievements?: () => void;
  endGame?: (won?: boolean, by?: string) => void;
  victory?: typeof victory;
  /** Geeft de nieuwe dag terug. */
  day?: (n: number) => number;
  scenarios?: typeof scenarios;
  challengeState?: typeof challenge;
  challenge?: (k: string, people?: string) => void;
  /** Geeft de nieuwe speltijd terug. */
  time?: (t: number) => number;
  events?: typeof events;
  /** Geeft false als de gebeurtenis nu niet kan (bijv. een bosbrand zonder bos). */
  event?: (k: string) => boolean;
  /** Geeft terug hoeveel vervolgen er nu klaarstaan. */
  followNow?: (k: string) => number;
  rivals?: typeof rivals;
  run?: (seconds?: number) => void;
  rivalHome?: (i?: number) => void;
  rivalAge?: (i?: number) => void;
  rivalAttack?: (i?: number, n?: number) => void;
  wonders?: typeof wonders;
  /** Geeft de rivaal terug, of null als die er niet is. */
  rivalWonder?: (i?: number) => Rival | null;
  myWonder?: (k: string, x: number, y: number) => Building;
  finale?: typeof finale;
  bosses?: typeof bosses;
  /** Zet een afgebouwde sterrenpoort neer (standaard vlak bij je stamhuis). */
  gate?: (x?: number, y?: number) => Building;
  /** Zet de lading van de poort: 0.9 is 90%. */
  charge?: (frac: number) => void;
  bossRaid?: (age?: number) => void;
  roads?: typeof roads;
  /** Gebouwen die niet aan de weg liggen, als 'soort@x,y'. */
  unlinked?: () => string[];
  diplomacy?: typeof diplomacy;
  /** Geeft de rivaal terug (leeg als die er niet is). */
  rel?: (i?: number, value?: number) => Rival | undefined;
  /** Geeft false als er nu geen bericht van die soort kan. */
  rivalOffer?: (i?: number, kind?: OfferKind) => boolean;
  diplo?: (i?: number) => void;
  allyHelp?: (i?: number) => void;
  houses?: typeof houses;
  /** Zet de welvaart van een huis meteen op n (0 vervallen .. 4 prachtig). */
  grade?: (b: Building, n: number) => void;
  army?: typeof army;
  formation?: typeof formation;
  armyUI?: typeof armyUI;
  /** Geeft soldaat u meteen n overwinningen (standaard 3) en geeft hem terug. */
  kills?: (u: Unit, n?: number) => Unit;
  carts?: typeof carts;
  /** n karren tussen willekeurige gebouwen aan de weg (om te meten en voor plaatjes); geeft hoeveel er rijden. */
  cartStress?: (n: number) => number;
  cinematic?: typeof cinematic;
  /** Het filmische moment van een nieuw tijdperk, zonder echt een tijdperk verder te gaan. */
  cine?: () => void;
  fireworks?: () => void;
  hallHit?: () => void;
  bRec?: typeof bRec;
  coverage?: typeof coverage;
  /** Zet het bereik van een voorziening aan ('water', 'market', ...) of uit (null). */
  cover?: (k: string | null) => void;
}
declare global {
  interface Window {
    __tp?: DevTools;
  }
}

window.__tp = {
  get G() {
    return G;
  },
  store,
  B,
  cam,
  world,
  // newGame() of newGame({ seed, people, diff, map, victories }); een getal is de seed
  newGame: o => newGame(typeof o === 'number' ? { seed: o } : o),
  centerOn,
  place: (type, x, y) => placeBuilding(type, x, y, true),
};
import { GLOWS } from './render/decals';
window.__tp.GLOWS = GLOWS;
import { gpuReport } from './render/gpustats';
window.__tp.gpu = gpuReport;
import * as scene3d from './render/scene';
import * as quality from './render/quality';
window.__tp.scene3d = scene3d;
window.__tp.quality = quality;
import * as materials from './render/matload';
window.__tp.materials = materials;
import * as caches from './game/caches';
window.__tp.caches = caches;
import * as config from './config';
window.__tp.config = config;
// Laat binnen een tel een meteoriet aankondigen
window.__tp.meteor = () => {
  // __tp bestaat hier zeker: dit hulpje staat er zelf op
  window.__tp!.G.nextMeteor = window.__tp!.G.t;
};
import * as nodes3d from './render/nodes';
import * as terrain3d from './render/terrain';
window.__tp.nodes3d = nodes3d;
window.__tp.terrain3d = terrain3d;
import { sel } from './core/sel';
import { proj } from './render/camera';
window.__tp.sel = sel;
window.__tp.proj = proj;
// Spring naar een tijdperk, krijg veel grondstoffen, of zet een eenheid neer
import { onAgeChange } from './ui/age';
import { RKEYS } from './data/resources';
import { spawnUnit, spawnFoe } from './game/entities';
import { computeAvail } from './game/caches';
window.__tp.setAge = n => {
  G.age = n;
  computeAvail();
  onAgeChange();
};
window.__tp.rich = (n = 5000) => RKEYS.forEach(k => (G.res[k] = n));
window.__tp.unit = (k, x, y) => spawnUnit(k, x, y);
window.__tp.foe = (type, x, y) => spawnFoe(type, x, y, 1);
// Bonusregister bekijken, en onderzoek meteen klaar zetten: __tp.tech('forging')
import * as bonus from './game/bonus';
window.__tp.bonus = bonus;
window.__tp.tech = k => bonus.applyBonusChange(() => (G.tech[k] = 1));
// Zegeningen: meteen naar het volgende tijdperk (met banner en keuze), of nu een keuze krijgen
import { enterNextAge } from './game/age';
import { earnBlessing } from './game/blessings';
window.__tp.ageUp = () => enterNextAge();
window.__tp.bless = () => earnBlessing();
// Opslaan en laden testen zonder de opslag van de browser: __tp.saves.loadText(__tp.saves.gameText())
import * as saves from './ui/storage';
window.__tp.saves = saves;
// Volken: speel alle volken vrij (zonder nep-prestaties in je profiel te zetten), of begin meteen als een volk
import { PEOPLES } from './data/peoples';
import * as profile from './core/profile';
window.__tp.unlockPeoples = () => {
  for (const p of PEOPLES) {
    // Het profiel is er altijd: core/profile.ts laadt het meteen bij het opstarten
    if (p.locked) profile.addPeople(store.profile!, p.k);
  }
  profile.saveProfile();
};
window.__tp.playAs = (people, diff = 1) => newGame({ people, diff });
// Prestaties en score: het profiel bekijken, alles kijken wat je nu haalt, of meteen winnen of verliezen
import * as achievements from './ui/results';
window.__tp.profile = profile;
window.__tp.achievements = achievements;
window.__tp.checkAchievements = () => achievements.checkAchievements();
window.__tp.endGame = (won = true, by = 'stargate') => {
  if (won) {
    G.won = true;
    G.wonBy = by;
  } else G.over = true;
  achievements.endGame(won, 0);
};
// Winnen: kijk nu of een gekozen doel gehaald is, of spring naar een dag (bijv. __tp.day(31) voor 30 nachten)
import * as victory from './game/victory';
window.__tp.victory = victory;
window.__tp.day = n => (G.day = n);
// Uitdagingen: begin er meteen een (__tp.challenge('siege') of __tp.challenge('daily')), of spring in de tijd
import * as scenarios from './data/scenarios';
import * as challenge from './game/scenario';
window.__tp.scenarios = scenarios;
window.__tp.challengeState = challenge;
window.__tp.challenge = (k, people) =>
  newGame({ scenario: { k, date: k === 'daily' ? scenarios.dateKey() : '' }, people });
window.__tp.time = t => (G.t = t);
// Gebeurtenissen: laat er meteen één zien (__tp.event('tulips')), of zet een vervolg klaar voor vandaag
import { EVENT } from './data/events';
import * as events from './game/events';
window.__tp.events = events;
window.__tp.event = k => {
  G.event = null;
  return events.startEvent(EVENT[k]);
};
window.__tp.followNow = k => G.followups.push({ k, day: G.day, from: 'traveler' });
// Rivalen: bekijk ze (__tp.rivals), laat er een meteen aanvallen of een tijdperk verder gaan,
// of laat de tijd snel lopen zonder te tekenen (__tp.run(200) = één dag)
import * as rivals from './game/rivals';
import { rememberPositions, update } from './game/update';
window.__tp.rivals = rivals;
window.__tp.run = (seconds = 60) => {
  for (let t = 0; t < seconds && !G.over; t += 1 / 30) {
    rememberPositions();
    update(1 / 30);
  }
};
window.__tp.rivalHome = (i = 0) => {
  const r = G.rivals[i];
  if (r) centerOn(r.x + 1, r.y + 1, true);
};
window.__tp.rivalAge = (i = 0) => rivals.rivalAgeUp(G.rivals[i]);
window.__tp.rivalAttack = (i = 0, n = 4) => {
  const r = G.rivals[i];
  // Te weinig soldaten thuis? Dan eerst een paar laten verschijnen
  const units = rivals.rivalUnitsFor(r);
  while (rivals.rivalArmy(r).filter(f => f.mode === 'home').length < n) rivals.spawnRivalUnit(r, units[0]);
  rivals.launchAttack(
    r,
    rivals
      .rivalArmy(r)
      .filter(f => f.mode === 'home')
      .slice(0, n),
  );
};
// Wereldwonderen: bekijk wie wat heeft (__tp.wonders), geef een rivaal (Bouwer) meteen genoeg spaargeld
// voor zijn volgende wonder (__tp.rivalWonder()), of zet een wonder van jou meteen neer (__tp.myWonder('pyramid'))
import * as wonders from './game/wonders';
import { costValue } from './data/rivals';
import { WONDERS, wonderStartDay } from './data/wonders';
window.__tp.wonders = wonders;
window.__tp.rivalWonder = (i = G.rivals.findIndex(r => r.p === 'bouwer')) => {
  const r = G.rivals[i];
  if (!r) return null;
  r.wonderPot = Math.max(...WONDERS.map(k => costValue(B[k].cost)));
  r.wonderWait = 0;
  // Rivalen sparen pas vanaf een vaste dag: spring daarom zo nodig vooruit naar die dag
  G.day = Math.max(G.day, wonderStartDay(WONDERS[r.age]));
  return r;
};
window.__tp.myWonder = (k, x, y) => placeBuilding(k, x, y, true);
// Finale en kampioenen: zet meteen een afgebouwde sterrenpoort neer (de finale begint), zet de lading
// (__tp.charge(0.9) = 90%), of laat nu een aanval komen met de kampioen van dit tijdperk (__tp.bossRaid())
import { spawnRaid } from './game/military';
import * as finale from './game/finale';
import * as bosses from './game/bosses';
window.__tp.finale = finale;
window.__tp.bosses = bosses;
window.__tp.gate = (x = G.bs[0].x + 5, y = G.bs[0].y - 3) => placeBuilding('stargate', x, y, true);
window.__tp.charge = frac => {
  if (G.finale && G.finale.need > 0) G.finale.hours = G.finale.need * frac;
};
window.__tp.bossRaid = (age = Math.max(1, G.age)) => {
  G.boss = { age, day: 0 }; // dag 0: meteen klaar, zonder rustnacht
  spawnRaid();
};
// Het wegennet: __tp.roads is game/roads.ts, __tp.unlinked() geeft wat niet aan de weg ligt
import * as roads from './game/roads';
window.__tp.roads = roads;
window.__tp.unlinked = () => roads.unlinkedBuildings().map(b => `${b.type}@${b.x},${b.y}`);
// Diplomatie: zet een relatie (__tp.rel(0, 70)), laat een rivaal een bericht sturen (__tp.rivalOffer(0, 'ask')),
// open het venster (__tp.diplo()), of laat een bondgenoot meteen helpen (__tp.allyHelp(0))
import * as diplomacy from './game/diplomacy';
import { showDiplomacy } from './ui/diplomacy';
window.__tp.diplomacy = diplomacy;
window.__tp.rel = (i = 0, value = 0) => {
  const r = G.rivals[i];
  if (r) diplomacy.changeRelation(r, value - r.rel);
  return r;
};
window.__tp.rivalOffer = (i = 0, kind = 'trade') => {
  G.offer = null;
  return diplomacy.makeRivalOffer(G.rivals[i], kind);
};
window.__tp.diplo = (i = -1) => showDiplomacy(G.rivals[i]?.id || 0);
window.__tp.allyHelp = (i = 0) => {
  const r = G.rivals[i];
  if (!r) return;
  r.ally = true;
  r.atWar = false;
  diplomacy.sendHelpers(r);
};
// Welvaart van huizen: __tp.houses is game/houses.ts, __tp.grade(b, 4) maakt een huis meteen prachtig
import * as houses from './game/houses';
window.__tp.houses = houses;
window.__tp.grade = (b, n) => {
  b.grade = n;
  b.gradeT = 0;
};
// Legerbesturing: groepen, veteranen en formatie (__tp.formation.formationMove(__tp.G.us, x, y, 'move')),
// of geef een soldaat meteen overwinningen: __tp.kills(u, 8) maakt hem elite
import * as army from './game/army';
import * as formation from './game/formation';
import * as armyUI from './ui/army';
window.__tp.army = army;
window.__tp.formation = formation;
window.__tp.armyUI = armyUI;
window.__tp.kills = (u, n = 3) => {
  for (let k = 0; k < n; k++) army.creditKill(u);
  return u;
};
// Karren op de weg: __tp.carts.carts (wat er rijdt), __tp.cartStress(300) (veel karren tegelijk, om te meten)
import * as carts from './game/carts';
window.__tp.carts = carts;
window.__tp.cartStress = n => carts.cartStress(n);
// Juice en opslagplekken: het filmische moment van een nieuw tijdperk zonder echt een tijdperk verder te gaan
// (__tp.cine()), vuurwerk (__tp.fireworks()), een treffer op het stamhuis (__tp.hallHit()), of de plekken bekijken
// (__tp.saves.listSlots()) en opslaan op een plek (__tp.saves.saveToSlot('2'))
import * as cinematic from './render/cinematic';
import { startFireworks } from './render/fireworks';
import { hallHit } from './ui/hud';
window.__tp.cinematic = cinematic;
window.__tp.cine = () => cinematic.startAgeCinematic();
window.__tp.fireworks = () => startFireworks();
window.__tp.hallHit = () => hallHit();
import { bRec } from './render/sync';
window.__tp.bRec = bRec; // 3D-gegevens per gebouw, bijv. __tp.bRec.get(id).m.scale (het opveren bij opleveren)
// Bereik van voorzieningen: __tp.coverage.checkCoverage() (0 = de bijgehouden tellers kloppen), __tp.cover('water')
import * as coverage from './game/coverage';
window.__tp.coverage = coverage;
window.__tp.cover = k => {
  store.coverView = k;
};
