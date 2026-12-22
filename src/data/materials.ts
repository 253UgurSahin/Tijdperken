// De echte materialen (steen, hout, dakpannen, gras, ...): welke er zijn en hoe groot hun plaatje in de wereld is.

/** Eén materiaal. De plaatjes staan in public/textures/ (gemaakt met scripts/textures/). */
export interface MaterialInfo {
  name: string;
  /** Zoveel tegels breed is het plaatje voordat het zich herhaalt (een tegel is ongeveer 3,2 meter). */
  tiles: number;
  /** Hoeveel je van de foto ziet: 1 = alle korrels en vlekken, 0 = één egale kleur. (De rest: zie render/style.ts.) */
  photo: number;
}

/**
 * Alle materialen, in een vaste volgorde: het nummer in deze lijst is de laag op de videokaart. De namen zijn gelijk
 * aan die in scripts/textures/materialen.py.
 *
 * De maten zijn wat groter dan in het echt (een baksteen is hier zo'n 14 centimeter hoog in plaats van 7). Op ware
 * grootte zie je van bovenaf geen stenen meer, alleen ruis.
 *
 * Van de grond zie je het minst van de foto: gras en aarde zijn de achtergrond en moeten rustig zijn. Bij muren en daken
 * maken juist de voegen en pannen het mooi, dus daar meer.
 */
const LIST = [
  // Muren
  { name: 'veldsteen', tiles: 1.15, photo: 0.75 },
  { name: 'blokken', tiles: 1.5, photo: 0.75 },
  { name: 'hardsteen', tiles: 1.3, photo: 0.75 },
  { name: 'baksteen', tiles: 1.2, photo: 0.75 },
  { name: 'pleister', tiles: 1.8, photo: 0.6 },
  { name: 'beton', tiles: 1.6, photo: 0.6 },
  // Hout
  { name: 'planken', tiles: 1.0, photo: 0.7 },
  { name: 'balk', tiles: 0.7, photo: 0.65 },
  { name: 'schors', tiles: 0.6, photo: 0.65 },
  // Daken
  { name: 'riet', tiles: 1.1, photo: 0.6 },
  { name: 'dakpan', tiles: 1.3, photo: 0.8 },
  { name: 'leisteen', tiles: 1.9, photo: 0.75 },
  { name: 'shingel', tiles: 1.3, photo: 0.75 },
  // Metaal en techniek
  { name: 'golfplaat', tiles: 1.0, photo: 0.8 },
  { name: 'staal', tiles: 1.2, photo: 0.65 },
  { name: 'verf', tiles: 1.1, photo: 0.65 },
  { name: 'zonnepaneel', tiles: 1.0, photo: 1 },
  // Grond
  { name: 'gras', tiles: 1.6, photo: 0.4 },
  { name: 'wei', tiles: 2.4, photo: 0.4 },
  { name: 'bos', tiles: 1.6, photo: 0.45 },
  { name: 'aarde', tiles: 2.0, photo: 0.45 },
  { name: 'grind', tiles: 1.3, photo: 0.55 },
  { name: 'kei', tiles: 1.4, photo: 0.7 },
  { name: 'tegel', tiles: 1.3, photo: 0.75 },
  { name: 'asfalt', tiles: 4.0, photo: 0.5 },
  { name: 'zand', tiles: 2.0, photo: 0.5 },
  { name: 'rots', tiles: 2.0, photo: 0.6 },
  { name: 'sneeuw', tiles: 2.2, photo: 0.6 },
  { name: 'akker', tiles: 1.4, photo: 0.6 },
  { name: 'zout', tiles: 2.0, photo: 0.5 },
  { name: 'puin', tiles: 1.6, photo: 0.5 },
] as const satisfies readonly MaterialInfo[];

export const MATERIALS: readonly MaterialInfo[] = LIST;
export type MaterialName = (typeof LIST)[number]['name'];

/** Het laagnummer van elk materiaal: LAYER.baksteen is 3. */
export const LAYER = Object.fromEntries(LIST.map((m, i) => [m.name, i])) as Record<MaterialName, number>;
/** Dit laagnummer betekent: geen echt materiaal, alleen de effen kleur. */
export const NO_LAYER = -1;
