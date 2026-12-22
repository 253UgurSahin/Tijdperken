// De aanvallen die 's nachts komen: hoe groot ze zijn, waar ze vandaan komen en wie er meekomt.
import type { Tile } from '../types';
import { store } from '../core/store';
import { CN, H, W } from '../config';
import { difficulty, raidMatch, type RaidMatch } from '../data/difficulty';
import { spreadOut } from '../data/finale';
import { ROLES, roleFor, type FoeRole } from '../data/foes';
import { FOES } from '../data/units';
import { dist } from '../util/math';
import { isUnl, walkable } from '../world/world';
import { newBand } from './bands';
import { mul } from './bonus';
import { bossForRaid } from './bosses';
import { allyHelp, yourPower } from './diplomacy';
import { raidBoost } from './finale';
import { compass } from './military';
import { NOBODY, manyPlayers, playerAt } from './players';
import { out, sfx, toast } from './signals';
import { G } from './state';

// Komen ze van meer kanten: zoveel seconden speltijd tussen de groepen
const WAVE_GAP = 20;

/**
 * Is aanval nummer `raidNumber` (1 = de eerste) de oefennacht? De allereerste aanval in je allereerste spel
 * is klein en zwak, zodat je rustig leert hoe een nacht gaat (geen uitdaging: daar gelden de regels van de
 * uitdaging). Ook de voorspelling (komt de kampioen mee?) gebruikt deze regel.
 */
export const isPracticeRaid = (raidNumber: number): boolean =>
  raidNumber === 1 && !!G.practice && !G.scenario && !G.peaceful;

/* ---------- Waarvandaan ---------- */

/**
 * De rand van je land: tegels met wildernis ernaast. Daar komen aanvallers binnen. (Het land van een andere speler
 * telt niet als wildernis: ze komen niet door de tuin van de buren.)
 */
export function landEdge(): Tile[] {
  const edge: Tile[] = [];
  const wild = (x: number, y: number) => !isUnl(x, y) && !(manyPlayers() && playerAt(x, y) !== NOBODY);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!G.unl[(y >> 4) * CN + (x >> 4)]) {
        x |= 15; // dit gebied is niet van jou: sla deze 16 tegels in één keer over
        continue;
      }
      if (!walkable(x, y)) continue;
      if (wild(x - 1, y) || wild(x + 1, y) || wild(x, y - 1) || wild(x, y + 1)) edge.push([x, y]);
    }
  return edge;
}

/**
 * Van hoeveel kanten aanval nummer `raidNumber` komt. Meestal één; vanaf de IJzertijd komt elke derde aanval van
 * twee kanten, en tijdens de finale komen ze van drie kanten (zie game/finale.ts).
 */
function raidSides(raidNumber: number): number {
  const twoSides = G.age >= 2 && raidNumber > 3 && raidNumber % 3 === 0;
  return Math.max(raidBoost().sides, twoSides ? 2 : 1);
}

/** De plekken waar een aanval begint: ver uit elkaar op de rand van je land. */
function pickSides(edge: Tile[], raidNumber: number): Tile[] {
  return spreadOut(edge, raidSides(raidNumber), (Math.random() * edge.length) | 0);
}

/** 's Avonds zien verkenners al waar ze vandaan komen: zo weet je waar je leger moet staan. */
export function scoutRaid(): void {
  G.raidFrom = pickSides(landEdge(), G.raids + 1);
}
/** Uit welke richting(en) de aanval van vannacht komt, zoals "noorden en westen". Leeg als niemand het nog weet. */
export const raidDirection = (): string => directions(G.raidFrom);

const directions = (sides: Tile[]): string => joinWords([...new Set(sides.map(([x, y]) => compass(x, y)))]);
// "noorden", "noorden en westen", "noorden, oosten en zuiden"
const joinWords = (list: string[]): string =>
  list.length > 1 ? `${list.slice(0, -1).join(', ')} en ${list[list.length - 1]}` : (list[0] ?? '');

/* ---------- De aanval ---------- */

export function spawnRaid(): void {
  G.raids++;
  const match = raidMatchNow(),
    practice = isPracticeRaid(G.raids),
    n = practice ? 2 : raidSize(match),
    // Elke aanval iets taaier, maar niet eindeloos. Op Meedogenloos hebben aanvallers meer levens,
    // en tegen een sterk leger ook (zie raidMatch in data/difficulty.ts).
    scale = Math.min(2.5, 1 + G.raids * 0.05) * difficulty(G.diff).raidHp * match.hp * (practice ? 0.5 : 1),
    edge = landEdge();
  if (!edge.length) return;
  G.stats.raidDay = G.day; // voor de prestaties "doorsta ... aanvallen" (zie game/time.ts)
  // Ze komen waar de verkenners ze zagen. (Kocht je daar intussen land, dan beginnen ze aan de nieuwe rand.)
  const onEdge = new Set(edge.map(([x, y]) => y * W + x)),
    known = G.raidFrom.length > 0 && G.raidFrom.every(([x, y]) => onEdge.has(y * W + x)),
    sides = known ? G.raidFrom : pickSides(edge, G.raids);
  G.raidFrom = [];
  const groups = sides.map(side => ({
    side,
    band: newBand(),
    spots: edge.filter(e => dist(e[0], e[1], side[0], side[1]) < 7),
    size: 0,
    led: false,
  }));
  const seen = new Map<number, number>(), // hoeveel er van elke soort al zijn (voor hun rol)
    roles: FoeRole[] = [];
  for (let k = 0; k < n; k++) {
    const type = foeType(k),
      nth = seen.get(type) ?? 0,
      group = groups[k % groups.length],
      spot = group.spots[(Math.random() * group.spots.length) | 0];
    let role = roleFor(type, nth, G.raids);
    seen.set(type, nth + 1);
    // (één aanvoerder per groep is genoeg)
    if (role === 'leader' && group.led) role = undefined;
    if (role === 'leader') group.led = true;
    if (role) roles.push(role);
    G.spawnQ.push({
      type,
      role,
      x: spot[0] + 0.5,
      y: spot[1] + 0.5,
      scale,
      // Meerdere groepen komen na elkaar, met WAVE_GAP seconden ertussen: zo blijft het te verdedigen
      at: G.t + group.size * 0.5 + (k % groups.length) * WAVE_GAP,
      pl: G.nr,
      band: group.band,
      meet: group.side,
    });
    group.size++;
  }
  // Na een nieuw tijdperk (en een rustige nacht) leidt een kampioen de aanval: hij komt mee met de eerste groep
  const boss = bossForRaid(G.raids);
  if (boss) {
    const [first] = groups,
      spot = first.spots[(Math.random() * first.spots.length) | 0];
    G.spawnQ.push({
      type: boss.foe,
      x: spot[0] + 0.5,
      y: spot[1] + 0.5,
      scale,
      at: G.t + 2.5,
      boss: boss.age,
      pl: G.nr,
      band: first.band,
      meet: first.side,
    });
  }
  announce(n, sides, roles, practice);
  allyHelp(); // bondgenoten sturen misschien soldaten (zie game/diplomacy.ts)
}

/** Welke soort vijand nummer k is: meestal van jouw tijdperk, met wat oudere ertussen. Drones komen met pantserwagens. */
function foeType(k: number): number {
  const a = G.age;
  if (a === 7) return k % 2 ? 7 : 6;
  return k % 3 === 0 && a > 0 ? a - 1 : a;
}

function announce(n: number, sides: Tile[], roles: FoeRole[], practice: boolean): void {
  const who = FOES[G.age].n.toLowerCase(),
    from = directions(sides),
    special = specialists(roles),
    [x, y] = sides[0];
  store.notePos = [x, y];
  toast(
    practice
      ? `Oefennacht: ${n} zwakke ${who} uit het ${from}. Je stamhuis houdt ze wel tegen.`
      : `Aanval! ${n} × ${who} uit het ${from}${special && `, met ${special}`}.`,
    'bad',
  );
  sfx('alarm');
  out.raidPing(x, y, sides.slice(1));
}
/** "2 dieven en 1 stormram": wie er iets bijzonders kan. Leeg als het allemaal gewone vechters zijn. */
export function specialists(roles: FoeRole[]): string {
  const counts = new Map<FoeRole, number>();
  for (const role of roles) if (role !== 'wolf') counts.set(role, (counts.get(role) ?? 0) + 1);
  const list = [...counts].map(
    ([role, n]) => `${n} ${n === 1 ? ROLES[role].n.toLowerCase() : ROLES[role].many}`,
  );
  return joinWords(list);
}

/* ---------- Hoe groot ---------- */

// Hoe groot de volgende aanval is: groeit met elke aanval en elk tijdperk, maar blijft te overzien.
// (Latere vijanden zijn per stuk al veel sterker, dus het aantal groeit rustig.)
// Daarna past hij zich aan bij je leger: groter tegen een sterk leger, kleiner tegen een zwak
// (zie raidMatch).
// Tijdens de finale komt daar nog eens keer twee bij, boven op het gewone maximum.
export function raidSize(match: RaidMatch = raidMatchNow()): number {
  const diff = difficulty(G.diff); // Zwaar en Meedogenloos sturen grotere groepen
  const base = 2 + Math.floor((G.raids + 1) * 0.9) + G.age;
  const usual = Math.min(diff.raidMax, Math.round(base * diff.raidSize * mul('raid.size')));
  return Math.round(usual * match.size) * raidBoost().size;
}

/** Hoe zwaar de volgende aanval wordt, vergeleken met de sterkte van jouw leger en torens. */
function raidMatchNow(): RaidMatch {
  return raidMatch(yourPower(), G.age, G.raids);
}
