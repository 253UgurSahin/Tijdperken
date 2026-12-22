// De echte materialen (steen, hout, dakpannen, gras, ...): welke er zijn en hoe groot hun plaatje in de wereld is.

/** Eén materiaal. De plaatjes staan in public/textures/ (gemaakt met scripts/textures/). */
export interface MaterialInfo {
  name: string;
  /** Zoveel tegels breed is het plaatje voordat het zich herhaalt (een tegel is ongeveer 3,2 meter). */
  tiles: number;
}

/**
 * Alle materialen, in een vaste volgorde: het nummer in deze lijst is de laag op de videokaart. De namen zijn gelijk
 * aan die in scripts/textures/materialen.py.
 *
 * De maten zijn wat groter dan in het echt (een baksteen is hier zo'n 14 centimeter hoog in plaats van 7). Op ware
 * grootte zie je van bovenaf geen stenen meer, alleen ruis.
 */
const LIST = [
  // Muren
  { name: 'veldsteen', tiles: 1.15 },
  { name: 'blokken', tiles: 1.5 },
  { name: 'hardsteen', tiles: 1.3 },
  { name: 'baksteen', tiles: 1.2 },
  { name: 'pleister', tiles: 1.8 },
  { name: 'beton', tiles: 1.6 },
  // Hout
  { name: 'planken', tiles: 1.0 },
  { name: 'balk', tiles: 0.7 },
  { name: 'schors', tiles: 0.6 },
  // Daken
  { name: 'riet', tiles: 1.1 },
  { name: 'dakpan', tiles: 1.3 },
  { name: 'leisteen', tiles: 1.9 },
  { name: 'shingel', tiles: 1.3 },
  // Metaal en techniek
  { name: 'golfplaat', tiles: 1.0 },
  { name: 'staal', tiles: 1.2 },
  { name: 'verf', tiles: 1.1 },
  { name: 'zonnepaneel', tiles: 1.0 },
  // Grond
  { name: 'gras', tiles: 1.6 },
  { name: 'wei', tiles: 2.4 },
  { name: 'bos', tiles: 1.6 },
  { name: 'aarde', tiles: 2.0 },
  { name: 'grind', tiles: 1.3 },
  { name: 'kei', tiles: 1.4 },
  { name: 'tegel', tiles: 1.3 },
  { name: 'asfalt', tiles: 4.0 },
  { name: 'zand', tiles: 2.0 },
  { name: 'rots', tiles: 2.0 },
  { name: 'sneeuw', tiles: 2.2 },
  { name: 'akker', tiles: 1.4 },
  { name: 'zout', tiles: 2.0 },
  { name: 'puin', tiles: 1.6 },
] as const satisfies readonly MaterialInfo[];

export const MATERIALS: readonly MaterialInfo[] = LIST;
export type MaterialName = (typeof LIST)[number]['name'];

/** Het laagnummer van elk materiaal: LAYER.baksteen is 3. */
export const LAYER = Object.fromEntries(LIST.map((m, i) => [m.name, i])) as Record<MaterialName, number>;
/** Dit laagnummer betekent: geen echt materiaal, alleen de effen kleur. */
export const NO_LAYER = -1;
