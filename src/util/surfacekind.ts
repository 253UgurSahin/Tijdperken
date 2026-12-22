// Welk soort oppervlak bij een kleur van de 3D-bouwdoos hoort: metselwerk, planken, dakpannen, riet, pleister of metaal.
import type { MaterialName } from '../data/materials';

/*
 * De modellen zijn opgebouwd uit gekleurde blokken. Aan de kleur zien we wat het moet voorstellen: baksteenrood
 * is een muur, bruin is hout, leigrijs is een dak. De 3D-wereld tekent daar het passende patroon op (zie
 * render/surface.ts) en, zodra ze geladen zijn, het echte materiaal (zie data/materials.ts).
 * Dit bestand is puur: alleen kleuren en getallen, dus te testen.
 */

/** De soorten oppervlak. Het getal gaat mee naar de videokaart (één getal per hoekpunt). */
export const SURFACE = {
  /** Geen patroon, alleen een fijne korrel: stof, verf, blad, rots en alles wat we niet herkennen. */
  plain: 0,
  /** Gemetselde stenen met voegen. */
  masonry: 1,
  /** Planken met naden en houtnerf. */
  wood: 2,
  /** Dakpannen of leien, in rijen. */
  tiles: 3,
  /** Riet of stro: lange strepen langs het dak omlaag. */
  thatch: 4,
  /** Glad pleister of beton, met lichte vlekken. */
  plaster: 5,
  /** Metaal: glad, het spiegelt de lucht. */
  metal: 6,
  /** Een houten balk die ligt: geen naden, de nerf loopt opzij. */
  beamFlat: 7,
  /** Een houten paal die staat: geen naden, de nerf loopt omhoog. */
  beamUp: 8,
  /** Doek: een vlag, vaandel of zeil dat golft in de wind (zie render/cloth.ts). */
  cloth: 9,
  /** Water in een put, bak of vijver: donker, glad en met kleine rimpels. */
  water: 10,
} as const;
export type SurfaceKind = (typeof SURFACE)[keyof typeof SURFACE];

/** Wat een kleur voorstelt: het patroon, en het echte materiaal dat erbij hoort (null: geen, dan blijft het effen). */
export interface Surface {
  kind: SurfaceKind;
  material: MaterialName | null;
}
const of = (kind: SurfaceKind, material: MaterialName | null): Surface => ({ kind, material });

/**
 * De vaste kleuren van de bouwdoos (C in render/kit.ts). Het zijn de gemiddelde kleuren van echte materialen: grijzer en
 * zachter dan je denkt. Het korrelige, het vuil en de lichte en donkere plekken komen uit het materiaal zelf.
 */
export const PAINT = {
  wood: '#876b4c',
  woodd: '#654f3a',
  log: '#75624c',
  thatch: '#a68d60',
  shingle: '#857a6a',
  slate: '#666a6e',
  tile: '#a5614a',
  stone: '#a59e90',
  stoned: '#857e72',
  ashlar: '#b3aa99',
  brick: '#9b614b',
  clay: '#b79a74',
  plaster: '#dccfb6',
  white: '#e2e0d9',
  concrete: '#aca9a0',
  metal: '#8a9095',
  dmetal: '#555a5e',
  corrugated: '#80868a',
  bronze: '#a5793f',
  glass: '#6fa7c4',
  soil: '#866a4b',
  field: '#775d41',
  paving: '#9d968a',
  cobble: '#8b857b',
  gravel: '#98907f',
  asphalt: '#66666a',
  grass: '#789241',
  sand: '#c0a97a',
  rock: '#8f887c',
  rubble: '#786f63',
  coal: '#35322f',
  water: '#2f453f',
  solar: '#33455f',
  /** Blad van struiken en bomen. */
  leaf: '#698a38',
  leafdark: '#4f6d30',
  /** Zaagvlakken en vers gezaagde planken. */
  cutwood: '#a88a62',
  /** Oude, bijna zwarte balken in een vakwerkmuur. */
  timber: '#5a4636',
  sack: '#a99571',
  wicker: '#94754a',
  hay: '#b0965a',
  earthenware: '#a2674a',
  /** Zwart gat: een deur die openstaat, een schietgat. */
  dark: '#2b2723',
} as const;

// Wat elke vaste kleur voorstelt (de sleutel is de kleur zonder #)
const KNOWN: Record<string, Surface> = Object.fromEntries(
  (
    [
      [PAINT.wood, SURFACE.wood, 'planken'],
      [PAINT.woodd, SURFACE.wood, 'planken'],
      [PAINT.log, SURFACE.wood, 'schors'],
      [PAINT.thatch, SURFACE.thatch, 'riet'],
      [PAINT.shingle, SURFACE.tiles, 'shingel'],
      [PAINT.slate, SURFACE.tiles, 'leisteen'],
      [PAINT.tile, SURFACE.tiles, 'dakpan'],
      [PAINT.stone, SURFACE.masonry, 'blokken'],
      [PAINT.stoned, SURFACE.masonry, 'veldsteen'],
      [PAINT.ashlar, SURFACE.masonry, 'hardsteen'],
      [PAINT.brick, SURFACE.masonry, 'baksteen'],
      [PAINT.clay, SURFACE.plaster, 'pleister'],
      [PAINT.plaster, SURFACE.plaster, 'pleister'],
      [PAINT.white, SURFACE.plaster, 'pleister'],
      [PAINT.concrete, SURFACE.plaster, 'beton'],
      [PAINT.metal, SURFACE.metal, 'verf'],
      [PAINT.dmetal, SURFACE.metal, 'staal'],
      [PAINT.corrugated, SURFACE.metal, 'golfplaat'],
      [PAINT.bronze, SURFACE.metal, 'verf'],
      [PAINT.soil, SURFACE.plain, 'aarde'], // bruin, maar geen hout
      [PAINT.field, SURFACE.plain, 'akker'],
      [PAINT.paving, SURFACE.masonry, 'tegel'],
      [PAINT.cobble, SURFACE.masonry, 'kei'],
      [PAINT.gravel, SURFACE.plain, 'grind'],
      [PAINT.asphalt, SURFACE.plain, 'asfalt'],
      [PAINT.grass, SURFACE.plain, 'gras'],
      [PAINT.sand, SURFACE.plain, 'zand'],
      [PAINT.rock, SURFACE.plain, 'rots'],
      [PAINT.rubble, SURFACE.plain, 'puin'],
      [PAINT.coal, SURFACE.plain, 'puin'],
      [PAINT.water, SURFACE.water, null],
      [PAINT.solar, SURFACE.metal, 'zonnepaneel'],
      [PAINT.leaf, SURFACE.plain, null],
      [PAINT.leafdark, SURFACE.plain, null],
      [PAINT.cutwood, SURFACE.wood, 'planken'],
      [PAINT.timber, SURFACE.wood, 'planken'],
      [PAINT.sack, SURFACE.plain, null],
      [PAINT.wicker, SURFACE.thatch, 'riet'],
      [PAINT.hay, SURFACE.thatch, 'riet'],
      [PAINT.earthenware, SURFACE.plain, null],
      [PAINT.dark, SURFACE.plain, null],
    ] as const
  ).map(([hex, kind, material]) => [hex.slice(1), of(kind, material)]),
);
// Kleuren die van een bekende kleur zijn afgeleid (een donkere plint, een lichte hoeksteen): zie sameSurfaceAs
const DERIVED = new Map<string, Surface>();

/** Maak van '#A3553F' of 'a3553f' de sleutel 'a3553f'. */
const keyOf = (hex: string): string => hex.replace('#', '').toLowerCase();

/** Deze kleur is een tint van `like` (iets donkerder of lichter): hij krijgt hetzelfde soort oppervlak. */
export function sameSurfaceAs(hex: string, like: string): void {
  const key = keyOf(hex);
  if (!(key in KNOWN)) DERIVED.set(key, describeHex(like));
}

/** Het soort oppervlak bij een kleur (als '#rrggbb' of 'rrggbb'). */
export const surfaceOfHex = (hex: string): SurfaceKind => describeHex(hex).kind;

/** Het soort oppervlak en het echte materiaal bij een kleur (als '#rrggbb' of 'rrggbb'). */
export function describeHex(hex: string): Surface {
  const key = keyOf(hex);
  if (key in KNOWN) return KNOWN[key];
  const derived = DERIVED.get(key);
  if (derived != null) return derived;
  return guessSurface(key);
}

const PLAIN = of(SURFACE.plain, null);
/**
 * Een kleur die we niet kennen: we raden naar de tint. Bruin is hout, neutraal lichtgrijs is steen, bijna wit
 * is pleister. Al het andere (felle kleuren, groen, heel donker) blijft effen: liever geen patroon dan een fout
 * patroon, zoals bakstenen op een draak.
 */
function guessSurface(key: string): Surface {
  const r = parseInt(key.slice(0, 2), 16) / 255,
    g = parseInt(key.slice(2, 4), 16) / 255,
    b = parseInt(key.slice(4, 6), 16) / 255;
  if (Number.isNaN(r + g + b)) return PLAIN;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    light = (max + min) / 2,
    spread = max - min,
    // Hoe kleurig (0 = grijs, 1 = fel), zoals de S in HSL
    colourful = spread === 0 ? 0 : spread / (1 - Math.abs(2 * light - 1));
  // De tint in graden (0 = rood, 30 = oranje/bruin, 60 = geel)
  let hue = 0;
  if (spread > 0) {
    if (max === r) hue = ((g - b) / spread) * 60;
    else if (max === g) hue = (2 + (b - r) / spread) * 60;
    else hue = (4 + (r - g) / spread) * 60;
    if (hue < 0) hue += 360;
  }
  if (hue >= 15 && hue <= 45 && colourful >= 0.15 && colourful <= 0.7 && light >= 0.12 && light <= 0.55)
    return of(SURFACE.wood, 'planken');
  if (colourful < 0.1 && light >= 0.5 && light <= 0.74) return of(SURFACE.masonry, 'hardsteen');
  // (bij bijna wit zegt 'kleurig' weinig: daar tellen we het verschil tussen de drie kleuren zelf)
  if (light > 0.86 && spread < 0.12) return of(SURFACE.plaster, 'pleister');
  return PLAIN;
}

/**
 * Hout is niet overal een wand van planken. Een dun, lang stuk is een balk of paal: daar horen geen naden op,
 * alleen de nerf in de lengte. `wide` en `deep` zijn de maten op de grond, `tall` de hoogte (in tegels).
 * Een grote platte plaat is de grond van een erf: die blijft effen.
 */
export function woodShape(wide: number, deep: number, tall: number): SurfaceKind {
  const long = Math.max(wide, deep);
  // Een grote, platte bruine plaat is de aarde van een erf, geen houten vloer
  if (tall < 0.07 && Math.min(wide, deep) > 0.6) return SURFACE.plain;
  // Een wand of vloer: in twee richtingen flink groot
  const sizes = [wide, deep, tall].sort((a, b) => b - a);
  if (sizes[1] >= 0.22) return SURFACE.wood;
  return tall > long ? SURFACE.beamUp : SURFACE.beamFlat;
}
