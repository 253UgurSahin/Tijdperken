// Ramen en deuren voor de bouwdoos: een kozijn met diepte, een vensterbank, roeden, luiken en een stoep voor de deur.
import * as T3 from 'three';
import { C, GB, M_, WIN, bx, detail, mat, mk, type Paint } from './kit';

/** Geschilderd hout van kozijnen, en van luiken en deuren (gedempte, oude kleuren). */
const FRAME = '#d6cdb9';
const SHUTTERS = ['#56604a', '#6a5a48', '#5a4a44', '#54616a'];

/** Losse vlakjes die samen één vorm worden; zo hoeft de onzichtbare achterkant van een kozijn niet getekend te worden. */
class Sheets {
  private spots: number[] = [];
  /** Een vlak met vier hoeken, tegen de klok in gezien vanaf de voorkant. */
  quad(a: number[], b: number[], c: number[], d: number[]): void {
    this.spots.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  /** Een lat op de muur (van x0,y0 tot x1,y1) die `out` ver uitsteekt, zonder achterkant. */
  bar(x0: number, y0: number, x1: number, y1: number, out: number, from = 0): void {
    this.quad([x0, y0, out], [x1, y0, out], [x1, y1, out], [x0, y1, out]);
    this.quad([x0, y1, out], [x1, y1, out], [x1, y1, from], [x0, y1, from]);
    this.quad([x0, y0, from], [x1, y0, from], [x1, y0, out], [x0, y0, out]);
    this.quad([x1, y0, out], [x1, y0, from], [x1, y1, from], [x1, y1, out]);
    this.quad([x0, y0, from], [x0, y0, out], [x0, y1, out], [x0, y1, from]);
  }
  /** Alleen de voorkant van een lat: voor dunne roeden in het glas. */
  strip(x0: number, y0: number, x1: number, y1: number, out: number): void {
    this.quad([x0, y0, out], [x1, y0, out], [x1, y1, out], [x0, y1, out]);
  }
  shape(): T3.BufferGeometry {
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(this.spots, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** Eén vlak van 1 bij 1 dat naar voren kijkt, met de onderkant op 0: het glas in een raam. */
export const PANE = (() => {
  const s = new Sheets();
  s.strip(-0.5, 0, 0.5, 1, 0);
  return s.shape();
})();
const FRAMES = new Map<string, T3.BufferGeometry>();
/** Het houtwerk van een raam van wd bij h: kozijn, vensterbank, een latei erboven en roeden. */
function frameShape(wd: number, h: number): T3.BufferGeometry {
  const key = wd.toFixed(3) + 'x' + h.toFixed(3);
  const cached = FRAMES.get(key);
  if (cached) return cached;
  const s = new Sheets(),
    half = wd / 2,
    f = Math.min(0.02, wd * 0.16);
  s.bar(-half - f, 0, -half, h, 0.02);
  s.bar(half, 0, half + f, h, 0.02);
  s.bar(-half - f, h, half + f, h + f, 0.024);
  s.bar(-half - f - 0.012, -0.022, half + f + 0.012, 0, 0.042);
  if (wd >= 0.07) s.strip(-0.004, 0, 0.004, h, 0.009);
  if (h >= 0.1) s.strip(-half, h * 0.6 - 0.004, half, h * 0.6 + 0.004, 0.009);
  const shape = s.shape();
  FRAMES.set(key, shape);
  return shape;
}

/** Eén raam op een muur: (x, y, z) is het midden van de onderkant, ry welke kant de muur op kijkt. */
export function windowAt(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  wd: number,
  h: number,
  ry = 0,
  shutters = false,
  frame: string = FRAME,
): void {
  const cs = Math.cos(ry),
    sn = Math.sin(ry);
  mk(PANE, WIN, g, x + sn * 0.004, y, z + cs * 0.004, wd, h, 1, ry);
  if (!detail) {
    // Van ver: alleen een licht vlak achter het glas, dat is genoeg voor een kozijn
    mk(
      PANE,
      mat(frame),
      g,
      x + sn * 0.002,
      y - 0.02,
      z + cs * 0.002,
      wd + 0.046,
      h + 0.046,
      1,
      ry,
    ).castShadow = false;
    return;
  }
  mk(frameShape(wd, h), mat(frame), g, x, y, z, 1, 1, 1, ry).castShadow = false;
  if (!shutters) return;
  const paint = mat(SHUTTERS[Math.abs(Math.round((x + z) * 7)) % SHUTTERS.length]),
    leaf = Math.min(0.05, wd * 0.48);
  for (const side of [-1, 1]) {
    const off = side * (wd / 2 + 0.022 + leaf / 2);
    mk(GB, paint, g, x + cs * off + sn * 0.006, y, z - sn * off + cs * 0.006, leaf, h, 0.016, ry).castShadow =
      false;
  }
}

/**
 * Ramen rondom een muurblok van w bij d met het midden op (cx, cz): `n` per kant, op hoogte y, h hoog en wd breed.
 * Luiken komen erbij als daar ruimte voor is.
 */
export function wins(
  g: T3.Object3D,
  w: number,
  d: number,
  y: number,
  h: number,
  n: number,
  cx = 0,
  cz = 0,
  wd = 0.12,
): void {
  for (let side = 0; side < 4; side++) {
    const ry = (side * Math.PI) / 2,
      cs = Math.cos(ry),
      sn = Math.sin(ry),
      wide = side % 2 ? d : w,
      deep = side % 2 ? w : d,
      roomy = wide / n - wd > 0.1;
    for (let i = 0; i < n; i++) {
      const u = -wide / 2 + (wide * (i + 0.5)) / n;
      windowAt(g, cx + cs * u + (sn * deep) / 2, y, cz - sn * u + (cs * deep) / 2, wd, h, ry, roomy);
    }
  }
}

/** Een deur in de voorkant (z = d / 2) van een gebouw: dw breed en dh hoog, met kozijn, stoepje en klink. */
export function door(
  g: T3.Object3D,
  _w: number,
  d: number,
  dw = 0.16,
  dh = 0.26,
  c: Paint = '#5b4531',
  x = 0,
): void {
  bx(g, dw, dh, 0.03, c, x, 0, d / 2 + 0.002);
  if (!detail) return;
  const front = d / 2;
  for (const side of [-1, 1])
    mk(GB, M_(FRAME), g, x + side * (dw / 2 + 0.012), 0, front + 0.01, 0.026, dh, 0.045);
  mk(GB, M_(FRAME), g, x, dh, front + 0.01, dw + 0.05, 0.028, 0.05);
  bx(g, dw + 0.1, 0.03, 0.11, C.stoned, x, 0, front + 0.06);
  bx(g, 0.014, 0.022, 0.014, C.bronze, x + dw * 0.34, dh * 0.46, front + 0.022);
}
