// Vijandelijke kampen: hoeveel bewakers, hoe ze groeien als je ze laat liggen, en wat er te halen is. Puur.
import type { Cost } from '../types';

/** Zoveel dagen met rust gelaten: dan groeit een kamp. Hoogstens zo vaak. */
export const GROW_DAYS = 4;
export const MOST_GROWN = 3;
/** Per keer groeien: zoveel meer levens voor het kamp, en zoveel meer buit voor jou. */
export const GROWN_HP = 0.15;
export const GROWN_LOOT = 0.25;

/** Zoveel bewakers heeft een kamp: meer in een zwaarder kamp, en één erbij voor elke keer dat het groeide. */
export const campGuards = (tier: number, grown = 0): number => 3 + tier * 2 + grown;

/**
 * Binnen zoveel tegels van een kamp jagen de bewakers iedereen weg. Daar gaat niemand uit zichzelf werken zolang het
 * kamp er staat: anders loopt een half dorp de hele dag heen en weer tussen het koper en de schuilplaats.
 */
export const GUARDED_WITHIN = 14;

/** Zoveel van hen lopen rondes in plaats van op hun post te staan. */
export const patrolSize = (guards: number): number => (guards >= 8 ? 2 : guards >= 4 ? 1 : 0);

/**
 * Wat er in een kamp te halen is. Het eerste kamp was meer waard dan je hele economie van dat moment: de buit begint
 * laag en groeit per kamp-niveau harder, zodat verder weg veroveren echt loont.
 */
export function campLoot(tier: number, grown = 0, bonus = 1): Cost {
  const loot: Cost = { food: 160, wood: 130, stone: 100 };
  if (tier >= 1) Object.assign(loot, { copper: 80, tin: 60 });
  if (tier >= 2) Object.assign(loot, { iron: 120, gold: 60, powder: 40 });
  if (tier >= 3) Object.assign(loot, { coal: 150, steel: 60 });
  if (tier >= 4) Object.assign(loot, { oil: 150, fuel: 60 });
  if (tier >= 5) Object.assign(loot, { chips: 40, battery: 40 });
  for (const res in loot)
    loot[res] = Math.round(loot[res] * (1 + tier * 0.8) * (1 + grown * GROWN_LOOT) * bonus);
  return loot;
}
