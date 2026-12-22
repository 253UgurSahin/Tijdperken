// Legerbesturing in het spel: groepen en veteranen (rangen na overwinningen).
import type { Unit, Villager } from '../types';
import { store } from '../core/store';
import { RANK_AT, rankFromKills, rankMul, rankName } from '../data/army';
import { UNITS } from '../data/units';
import { floater } from './fx';
import { G } from './state';
import { note, out, sfx } from './signals';

/** Je soldaten die buiten staan. Wie in een toren zit, blijft daar als je je leger ergens heen stuurt. */
export const armyOutside = (): Unit[] => G.us.filter(u => !u.tower);

/* ---------- Groepen ---------- */

/** Wie er nog leeft in groep g (en niet binnen zit): { us: soldaten, vs: dorpelingen }. */
export function groupMembers(g: string): { us: Unit[]; vs: Villager[] } {
  const ids = new Set(G.groups[g] || []);
  return { us: armyOutside().filter(u => ids.has(u.id)), vs: G.vs.filter(v => !v.hidden && ids.has(v.id)) };
}

/** Haal groepen weg waarvan niemand meer leeft (dorpelingen die binnen schuilen leven nog). */
export function pruneGroups(): void {
  for (const g of Object.keys(G.groups)) {
    const ids = new Set(G.groups[g]);
    if (!G.us.some(u => ids.has(u.id)) && !G.vs.some(v => ids.has(v.id))) delete G.groups[g];
  }
}

/** Maak van deze soldaten en dorpelingen groep g (een lege lijst haalt de groep weg). */
export function setGroup(g: string, ids: number[]): void {
  if (ids.length) G.groups[g] = [...ids];
  else delete G.groups[g];
}

/* ---------- Veteranen ---------- */

/** De rang van een soldaat: 0 (rekruut) tot 3 (held). */
export const unitRank = (u: Unit): number => rankFromKills(u.kills || 0);

/** Hoeveel sterker een soldaat is door zijn rang (schade en levens). */
export const veteranMul = (u: Unit): number => rankMul(unitRank(u));

/**
 * Een soldaat versloeg een vijand. Na 3, 8 en 15 overwinningen stijgt hij een rang:
 * dan krijgt hij 10% meer levens (en via veteranMul ook meer schade).
 */
export function creditKill(u: Unit | null | undefined): void {
  if (!u || u.kind !== 'u' || u.dead) return;
  const before = unitRank(u);
  u.kills = (u.kills || 0) + 1;
  const after = unitRank(u);
  if (after === before) return;
  const grow = rankMul(after) / rankMul(before);
  u.mhp *= grow;
  u.hp *= grow;
  floater(u.x, u.y, rankName(after) + '!', '#e2b92c');
  sfx('upgrade', 0.4);
  store.notePos = [u.x, u.y];
  note(`${UNITS[u.k].n} is nu ${rankName(after).toLowerCase()}: +10% schade en leven.`, 'good');
  // De allereerste veteraan: leg dan één keer uit hoe rangen werken
  out.tip(
    'veteran',
    `Je eerste veteraan! Na ${RANK_AT[0]}, ${RANK_AT[1]} en ${RANK_AT[2]} overwinningen stijgt een soldaat een rang: telkens +10% schade en leven.`,
    'good',
  );
  store.uiDirty = true;
}

/** Na het laden: het aantal overwinningen terugzetten, met de extra levens van zijn rang. */
export function restoreKills(u: Unit, kills: number | undefined): void {
  // Number.isInteger geeft alleen true bij een heel getal: dan is kills er zeker
  u.kills = Number.isInteger(kills) && kills! > 0 ? kills! : 0;
  u.mhp *= veteranMul(u);
}
