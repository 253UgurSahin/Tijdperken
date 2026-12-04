// Welk soort oppervlak bij een kleur van de 3D-bouwdoos hoort: metselwerk, planken, dakpannen, riet, pleister of metaal.

/*
 * De modellen zijn opgebouwd uit gekleurde blokken. Aan de kleur zien we wat het moet voorstellen: baksteenrood
 * is een muur, bruin is hout, leigrijs is een dak. De 3D-wereld tekent daar het passende patroon op (zie
 * render/surface.ts). Dit bestand is puur: alleen kleuren en getallen, dus te testen.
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
} as const;
export type SurfaceKind = (typeof SURFACE)[keyof typeof SURFACE];

// De vaste kleuren van de bouwdoos (dezelfde als C in render/kit.ts) en hun soort
const KNOWN: Record<string, SurfaceKind> = {
  aaa69b: SURFACE.masonry, // steen
  '86837b': SURFACE.masonry, // donkere steen
  a3553f: SURFACE.masonry, // baksteen
  c6a479: SURFACE.masonry, // leem
  '8a6a44': SURFACE.wood,
  '5f4630': SURFACE.wood,
  '566170': SURFACE.tiles, // leien
  a5523e: SURFACE.tiles, // dakpannen
  b8955a: SURFACE.thatch,
  e5dbc5: SURFACE.plaster,
  e9ecee: SURFACE.plaster, // wit
  b8b9b2: SURFACE.plaster, // beton
  '8e979f': SURFACE.metal,
  '4c5359': SURFACE.metal,
  b9853a: SURFACE.metal, // brons
  '6e5236': SURFACE.plain, // aarde: bruin, maar geen hout
};
// Kleuren die van een bekende kleur zijn afgeleid (een donkere plint, een lichte hoeksteen): zie sameSurfaceAs
const DERIVED = new Map<string, SurfaceKind>();

/** Maak van '#A3553F' of 'a3553f' de sleutel 'a3553f'. */
const keyOf = (hex: string): string => hex.replace('#', '').toLowerCase();

/** Deze kleur is een tint van `like` (iets donkerder of lichter): hij krijgt hetzelfde soort oppervlak. */
export function sameSurfaceAs(hex: string, like: string): void {
  const key = keyOf(hex);
  if (!(key in KNOWN)) DERIVED.set(key, surfaceOfHex(like));
}

/** Het soort oppervlak bij een kleur (als '#rrggbb' of 'rrggbb'). */
export function surfaceOfHex(hex: string): SurfaceKind {
  const key = keyOf(hex);
  if (key in KNOWN) return KNOWN[key];
  const derived = DERIVED.get(key);
  if (derived != null) return derived;
  return guessSurface(key);
}

/**
 * Een kleur die we niet kennen: we raden naar de tint. Bruin is hout, neutraal lichtgrijs is steen, bijna wit
 * is pleister. Al het andere (felle kleuren, groen, heel donker) blijft effen: liever geen patroon dan een fout
 * patroon, zoals bakstenen op een draak.
 */
function guessSurface(key: string): SurfaceKind {
  const r = parseInt(key.slice(0, 2), 16) / 255,
    g = parseInt(key.slice(2, 4), 16) / 255,
    b = parseInt(key.slice(4, 6), 16) / 255;
  if (Number.isNaN(r + g + b)) return SURFACE.plain;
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
    return SURFACE.wood;
  if (colourful < 0.1 && light >= 0.5 && light <= 0.74) return SURFACE.masonry;
  // (bij bijna wit zegt 'kleurig' weinig: daar tellen we het verschil tussen de drie kleuren zelf)
  if (light > 0.86 && spread < 0.12) return SURFACE.plaster;
  return SURFACE.plain;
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
