// Torens: op wie ze schieten, en wat het helpt als er mensen in zitten. Puur.

export type TowerAim = 'near' | 'strong' | 'weak';

/** Waar een toren op mikt: de naam op de knop en de uitleg erbij. */
export const TOWER_AIMS: Record<TowerAim, { n: string; t: string }> = {
  near: { n: 'Dichtstbij', t: 'Schiet op wie het dichtst bij de toren is' },
  strong: { n: 'Sterkste', t: 'Schiet op wie de meeste levens heeft, zoals een aanvoerder of stormram' },
  weak: { n: 'Zwakste', t: 'Maakt eerst af wie bijna verslagen is' },
};
export const TOWER_AIM_KEYS = Object.keys(TOWER_AIMS) as TowerAim[];
/** De volgende keuze op de knop. */
export const nextAim = (aim: TowerAim): TowerAim =>
  TOWER_AIM_KEYS[(TOWER_AIM_KEYS.indexOf(aim) + 1) % TOWER_AIM_KEYS.length];

/** Zoveel mensen passen er in een toren, en in het stamhuis. */
export const TOWER_ROOM = 4;
export const HALL_ROOM = 8;
/** Zoveel sneller schiet een toren per persoon binnen: een soldaat helpt meer dan een dorpeling. */
export const SOLDIER_HELP = 0.25;
export const VILLAGER_HELP = 0.1;
