// Maakt van de twee plaatjes van een materiaal de gegevens voor de videokaart, met alle verkleinde versies erbij.
import { MATERIALS } from '../data/materials';
import { STYLE } from './style';

/** Een plaatje als losse kleurgetallen (rood, groen, blauw, dekking), zoals een canvas het teruggeeft. */
export interface Pixels {
  data: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Eén materiaal klaar voor de videokaart. Elke lijst begint met het grote plaatje; elk volgende is half zo groot
 * (zo flikkert een muur van ver niet).
 */
export interface PackedMaterial {
  size: number;
  /** Rood, groen en blauw (gemiddeld 0,5) en als vierde getal hoe hoog het oppervlak daar ligt. */
  colour: Uint8Array[];
  /** De helling opzij en omhoog (0,5 = vlak), hoe ruw het is, en 255. */
  detail: Uint8Array[];
}

/** Het midden tussen zwart (0) en wit (255): het gemiddelde van elke foto. */
const GREY = 127.5;
const clampByte = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

/** Halveert een plaatje: elke vier pixels worden er één, met hun gemiddelde. */
function halve(from: Float32Array, size: number, channels: number): Float32Array {
  const half = size >> 1,
    to = new Float32Array(half * half * channels);
  for (let y = 0; y < half; y++)
    for (let x = 0; x < half; x++) {
      const a = (y * 2 * size + x * 2) * channels,
        b = a + size * channels,
        t = (y * half + x) * channels;
      for (let c = 0; c < channels; c++)
        to[t + c] = (from[a + c] + from[a + channels + c] + from[b + c] + from[b + channels + c]) / 4;
    }
  return to;
}

/**
 * `colour` is het kleurplaatje (maat bij maat). `quads` is twee keer zo breed en hoog en heeft vier grijze vakken:
 * linksboven de helling opzij, rechtsboven de helling omhoog, linksonder de ruwheid, rechtsonder de hoogte
 * (zie scripts/textures/maak_texturen.py).
 * `photo`: hoeveel je van de foto ziet (de rest wordt het gemiddelde grijs, dus de kleur blijft gelijk). `relief`: hoe
 * diep de bobbels zijn.
 */
export function packMaterial(colour: Pixels, quads: Pixels, photo = 1, relief = 1): PackedMaterial {
  const size = colour.width,
    n = size * size;
  if (colour.height !== size || quads.width !== size * 2 || quads.height !== size * 2)
    throw new Error(`Materiaal heeft de verkeerde maat: ${colour.width}x${colour.height}`);
  // Vier getallen per pixel voor de kleur, en vier voor de helling (x, y, z) en de ruwheid
  let shade: Float32Array = new Float32Array(n * 4),
    slope: Float32Array = new Float32Array(n * 4);
  const row = quads.width * 4;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4,
        q = y * row + x * 4;
      for (let c = 0; c < 3; c++) shade[i + c] = GREY + (colour.data[i + c] - GREY) * photo;
      shade[i + 3] = quads.data[q + size * row + size * 4];
      const nx = (quads.data[q] / GREY - 1) * relief,
        ny = (quads.data[q + size * 4] / GREY - 1) * relief;
      slope[i] = nx;
      slope[i + 1] = ny;
      slope[i + 2] = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      slope[i + 3] = quads.data[q + size * row] / 255;
    }
  const out: PackedMaterial = { size, colour: [], detail: [] };
  for (let s = size; s >= 1; s >>= 1) {
    const c = new Uint8Array(s * s * 4),
      d = new Uint8Array(s * s * 4);
    for (let i = 0; i < s * s * 4; i += 4) {
      for (let k = 0; k < 4; k++) c[i + k] = clampByte(shade[i + k]);
      // Wijzen de hellingen onder één pixel allerlei kanten op, dan is hun gemiddelde pijltje korter. Zo'n ruw
      // stukje moet van ver ook ruw glimmen, anders gaat het glinsteren.
      const length = Math.hypot(slope[i], slope[i + 1], slope[i + 2]) || 1,
        bumpy = Math.min(1, (1 - length) / length);
      d[i] = clampByte((slope[i] + 1) * 127.5);
      d[i + 1] = clampByte((slope[i + 1] + 1) * 127.5);
      d[i + 2] = clampByte(Math.sqrt(Math.min(1, slope[i + 3] ** 2 + bumpy)) * 255);
      d[i + 3] = 255;
    }
    out.colour.push(c);
    out.detail.push(d);
    if (s > 1) {
      shade = halve(shade, s, 4);
      slope = halve(slope, s, 4);
    }
  }
  return out;
}

/** Pak het materiaal met dit laagnummer in, zo rustig als in de lijst met materialen staat. */
export const packLayer = (layer: number, colour: Pixels, quads: Pixels): PackedMaterial =>
  packMaterial(colour, quads, MATERIALS[layer].photo, STYLE.relief);
