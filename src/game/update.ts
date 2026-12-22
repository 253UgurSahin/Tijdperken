// Eén speltik: werkt alles in de wereld een klein stapje bij.
import type { Arrival, Foe, Unit } from '../types';
import { VILLAGER_FOOD } from '../data/economy';
import { NODES } from '../data/nodes';
import { RKEYS } from '../data/resources';
import { TK } from '../data/tech';
import { bUpdate } from './buildings';
import { computeAvail, computeCaches } from './caches';
import { spawnFoe, spawnVillager, trainCost } from './entities';
import { makeOffer, th, updateEvents } from './events';
import { expireRivalOffer } from './diplomacy';
import { pruneGroups } from './army';
import { isMarchingBand, updateBands } from './bands';
import { updateBell } from './bell';
import { updateCamps } from './camps';
import { countCrews } from './crew';
import { fUpdate } from './foes';
import { armyUpkeep, isRaider, updateProj } from './military';
import { uUpdate } from './soldiers';
import { passEachOther } from './passing';
import { keepApart } from './spacing';
import { updateRivals } from './rivals';
import { giveRole } from './roles';
import { G } from './state';
import { advanceClock, isNight } from './time';
import { add, applyBonusChange, mul } from './bonus';
import { hasRule } from './mods';
import { bMaxHp, researchTime } from './upgrades';
import { updateGrades } from './houses';
import { vUpdate } from './villagers';
import { dist } from '../util/math';
import { amt, bmap, node, nodeLists } from '../world/world';
import { updateMeteors } from './meteors';
import { checkVictory } from './victory';
import { makeBoss } from './bosses';
import { rebuildHall } from './fall';
import { updateFinale } from './finale';
import { ownPerPlayer } from './perplayer';
import { allUnits, allVillagers, asEach, asPlayer, eachPlayer, livingPlayers, opponents } from './players';
import { note, sfx, toast } from './signals';
import { redraw } from '../core/redraw';

/** Onthoud waar alles stond vóór de volgende speltik, zodat de weergave ertussen kan tekenen. */
export function rememberPositions() {
  for (const list of [allVillagers(), allUnits(), G.foes, G.proj])
    for (const e of list) {
      e.prevX = e.x;
      e.prevY = e.y;
    }
}

// Niet alles hoeft elke speltik: deze klokjes tellen af tot het weer nodig is (ieder heeft zijn eigen)
interface Timers {
  /** Voorraadplekken, stroom, bereik, ... (game/caches.ts). */
  caches: number;
  /** Wat er in je gebied te halen is. */
  avail: number;
  /** De grafiek van je voorraad. */
  history: number;
  /** Hoe lang je al vastzit zonder volk en zonder eten (zie rescueIfStuck). */
  stuck: number;
}
const newTimers = (): Timers => ({ caches: 0, avail: 0, history: 0, stuck: 0 });
let timers = newTimers();
ownPerPlayer({ fresh: newTimers, take: () => timers, put: mine => (timers = mine) });

/** Eén speltik: eerst de klok, dan elk dorp, dan de vijanden, en als laatste de rest van de wereld. */
export function update(dt: number) {
  const living = livingPlayers();
  if (!living.length) return;
  G.t += dt;
  advanceClock(dt);
  asEach(living, () => {
    if (!G.over) updateTown(dt);
  });
  updateBands(dt); // aanvallers verzamelen, lopen samen op, en vluchten als ze verliezen (zie game/bands.ts)
  updateCamps(dt); // de patrouilles van de kampen lopen hun rondes
  updateFoes(dt);
  keepApart(); // soldaten en vijanden staan niet op elkaar (zie game/spacing.ts)
  passEachOther(); // en dorpelingen lopen om elkaar heen (zie game/passing.ts)
  updateRivals(dt); // rivaliserende beschavingen: bouwen, trainen, aanvallen (zie game/rivals.ts)
  eachPlayer(() => updateFinale(dt)); // de sterrenpoort laadt op (zie game/finale.ts)
  updateMeteors(dt);
  updateProj(dt);
  eachPlayer(() => repairHall(dt));
  growBack(dt);
}

/** Het dorp van de speler die aan de beurt is: handelaar, onderzoek, gebeurtenissen, eten, gebouwen, volk en leger. */
function updateTown(dt: number): void {
  traders(dt);
  updateResearch(dt);
  rescueIfStuck(dt);
  rebuildHall(); // samen spelen: je bondgenoten bouwen een gevallen stamhuis weer op (zie game/fall.ts)
  // Genezen (bijv. door Kruidenkunde): je volk krijgt elke seconde levens terug
  const heal = add('heal');
  if (heal) for (const v of G.vs) if (!v.hidden) v.hp = Math.min(v.mhp, v.hp + dt * heal);
  // Gebeurtenissen met keuzes, hun vervolgen en tijdelijke bonussen (zie game/events.ts)
  updateEvents(dt);
  recount(dt);
  eat(dt);
  for (const b of G.bs) bUpdate(b, dt);
  for (const v of G.vs) vUpdate(v, dt);
  for (const u of G.us) uUpdate(u, dt);
  updateBell(dt); // de alarmbel stopt vanzelf als het weer veilig is
}

/** De reizende handelaar, en aanbiedingen die verlopen. */
function traders(dt: number): void {
  // Af en toe komt er een langs (bij de Hanze vaker, met Gesloten grenzen nooit)
  const tradersCome = !G.offer && !hasRule('noTrade') && G.day >= 2 && !isNight();
  if (tradersCome && Math.random() < (dt / 420) * mul('trader.rate')) makeOffer();
  // Met het Oost-Indisch Huis (bonus 'trader.daily') komt er elke ochtend zeker een handelaar
  const dailyTrader = add('trader.daily') > 0 && G.traderDay !== G.day && G.clock >= 8 && !isNight();
  if (dailyTrader && !G.offer && !hasRule('noTrade')) {
    G.traderDay = G.day;
    makeOffer();
  }
  if (!G.offer || G.t <= G.offer.until) return;
  // Een bericht van een rivaal zonder antwoord telt als nee (zie game/diplomacy.ts)
  if (G.offer.from) expireRivalOffer();
  else {
    G.offer = null;
    redraw('offer');
    note('De handelaar is verder getrokken.');
  }
}

function updateResearch(dt: number): void {
  if (!G.research) return;
  G.research.t += dt;
  const T = TK[G.research.k];
  if (G.research.t < researchTime(T)) return;
  // Via het bonusregister: geeft het onderzoek meer levens, dan groeit wat er al staat mee
  applyBonusChange(() => (G.tech[T.k] = 1));
  G.research = null;
  toast(`Onderzoek klaar: ${T.n}. ${T.d}.`, 'good');
  sfx('upgrade');
  redraw('upg');
}

/** Wat maar af en toe hoeft: de voorraadgrafiek, de tussenstanden en kijken of je gewonnen hebt. */
function recount(dt: number): void {
  timers.history -= dt;
  if (timers.history <= 0) {
    timers.history = 10;
    G.hist.push(RKEYS.map(k => Math.round(G.res[k])));
    if (G.hist.length > 60) G.hist.shift();
  }
  timers.caches -= dt;
  if (timers.caches <= 0) {
    timers.caches = 0.5;
    computeCaches();
    updateGrades(0.5); // huizen groeien of vervallen langzaam (zie game/houses.ts)
    countCrews(); // wie er in een toren zit en meeschiet (zie game/crew.ts)
    pruneGroups(); // is iedereen van een groep gesneuveld, dan is de groep ook weg
    checkVictory(); // een gekozen doel gehaald, zoals 30 nachten of de Gouden Eeuw?
  }
  timers.avail -= dt;
  if (timers.avail <= 0) {
    timers.avail = 2;
    computeAvail();
  }
}

/** Je volk en je leger eten (zie VILLAGER_FOOD in data/economy.ts en armyUpkeep in game/military.ts). */
function eat(dt: number): void {
  const eatPerMinute = G.vs.length * VILLAGER_FOOD + armyUpkeep();
  G.res.food -= (eatPerMinute / 60) * dt;
  if (G.res.food < 0) {
    G.res.food = 0;
    G.hungry = true;
    // Maar één melding, ook als er af en toe een klein beetje voedsel binnenkomt
    if (!G.hungerTold) {
      G.hungerTold = true;
      toast(
        G.us.length
          ? 'Er is geen voedsel meer. Je volk werkt half zo snel en je leger vecht slechter.'
          : 'Er is geen voedsel meer. Je volk werkt half zo snel.',
        'bad',
      );
    }
  } else if (G.res.food > 20) G.hungry = false;
  // Weer voedsel voor minstens een minuut eten: dan is de honger echt voorbij
  if (G.hungerTold && !G.hungry && G.res.food >= Math.max(100, eatPerMinute)) {
    G.hungerTold = false;
    note('Er is weer voedsel: je volk en je leger zijn weer op krachten.', 'good');
  }
}

/** Alle vijanden doen hun ding, elk bij de speler waar hij voor komt. En wie nog moet komen, komt. */
function updateFoes(dt: number): void {
  // Soldaten van een rivaal kunnen tijdens hun beurt naar huis gaan: dan verandert hun speler. Vandaar per vijand.
  for (const f of G.foes) if (!f.dead) asPlayer(G.players[f.pl ?? 0], () => fUpdate(f, dt));
  // Alleen een nieuwe lijst maken als er echt iemand gesneuveld is (scheelt elke speltik werk en geheugen)
  if (G.foes.some(f => f.dead)) G.foes = G.foes.filter(f => !f.dead);
  if (G.spawnQ.length && G.peaceful) G.spawnQ = []; // vredig gezet terwijl er nog aanvallers aankwamen
  const now = G.spawnQ.filter(s => s.at <= G.t);
  if (!now.length) return;
  G.spawnQ = G.spawnQ.filter(s => s.at > G.t);
  for (const s of now) asPlayer(G.players[s.pl ?? 0], () => arrive(s));
}
/** Een aanvaller komt aan bij de speler die aan de beurt is. */
function arrive(s: Arrival): void {
  const f = spawnFoe(s.type, s.x, s.y, s.scale);
  f.pl = G.nr;
  f.role = s.role;
  giveRole(f);
  // Eerst verzamelen met de rest van zijn groep; is die al onderweg, dan gaat hij er meteen achteraan
  f.band = s.band;
  if (s.band && s.meet && !isMarchingBand(s.band)) {
    f.plan = 'gather';
    f.hx = s.meet[0] + 0.5;
    f.hy = s.meet[1] + 0.5;
  }
  // Bonussen kunnen aanvallers sterker of zwakker maken
  f.hp *= mul('raid.hp');
  f.mhp *= mul('raid.hp');
  if (s.boss) makeBoss(f, s.boss); // de kampioen van deze aanval (zie game/bosses.ts)
}

/** Je stamhuis herstelt vanzelf zolang er geen aanvallers zijn. */
function repairHall(dt: number): void {
  const h = th();
  if (!h || !h.done) return;
  const full = bMaxHp(h);
  if (h.hp >= full) return;
  const close = (e: Foe | Unit) => dist(e.x, e.y, h.x + 1, h.y + 1) < 12;
  // Kampbewakers en rivalen thuis tellen alleen als ze dichtbij zijn; helpers van een bondgenoot zijn geen gevaar
  const threat = (f: Foe) => !f.retreat && !f.helper && (isRaider(f) || close(f));
  if (G.foes.some(threat) || opponents().some(p => p.us.some(close))) return;
  h.hp = Math.min(full, h.hp + (full * dt) / 240);
}

/** Gekapte bomen en geplukte struiken groeien na een tijd terug. */
function growBack(dt: number): void {
  if (!G.regrow.length || Math.random() >= dt) return;
  G.regrow = G.regrow.filter(r => {
    if (r.at > G.t) return true;
    if (!node[r.i] && !bmap[r.i]) {
      node[r.i] = r.t;
      amt[r.i] = NODES[r.t].amt[0];
      nodeLists[r.t].push(r.i);
    }
    return false;
  });
}

// Niemand meer over en geen eten om iemand op te leiden: dan zat het spel muurvast (geen verlies, maar ook
// niets te doen). Na een halve minuut sluit een zwerver zich aan, zodat je weer verder kunt.
function rescueIfStuck(dt: number): void {
  const stuck = !G.vs.length && !G.training && G.res.food < trainCost();
  timers.stuck = stuck ? timers.stuck + dt : 0;
  if (timers.stuck < 30) return;
  timers.stuck = 0;
  const home = th();
  if (!home) return;
  spawnVillager(home.x + 1, home.y + 2.4);
  toast('Een zwerver sluit zich bij je stam aan.', 'good');
}
