// Doek voor de bouwdoos: vlaggen, vaandels en zeilen die zacht golven in de wind.
import * as T3 from 'three';
import { C, M_, bx, cy, detail, mk, paint, sp, type Paint } from './kit';
import { SURFACE } from '../util/surfacekind';
import { WIND } from './wind';

/*
 * Een doek is een dun vel van losse vakjes. Elk hoekpunt weet hoe los het hangt: aan de stok 0, en verder weg meer. De
 * videokaart laat losse punten meer golven (zie CLOTH_WAVE). Zo beweegt elke vlag zonder dat de computer er per beeldje
 * iets voor doet, en blijft hij één geheel met zijn gebouw.
 */

/** Hoe een doek vastzit: aan een stok opzij (een vlag) of aan een lat bovenaan (een vaandel). */
type Hung = 'pole' | 'rod';
/** De omtrek van een doek: bij elke plek opzij (0..1) de onder- en bovenrand. */
type Edge = (across: number) => [bottom: number, top: number];

const SHEETS = new Map<string, T3.BufferGeometry>();
/**
 * Een vel doek van w breed. Het attribuut `sway` zegt per hoekpunt hoe ver het van de stok of lat af hangt (met een min
 * aan de achterkant, want die moet dezelfde kant op golven als de voorkant) en of het een vlag (0) of een vaandel (1) is.
 */
function sheet(name: string, w: number, hung: Hung, columns: number, rows: number, edge: Edge) {
  const cached = SHEETS.get(name);
  if (cached) return cached;
  const spots: number[] = [],
    normals: number[] = [],
    sway: number[] = [];
  const left = hung === 'pole' ? 0 : -w / 2,
    ceiling = edge(0.5)[1];
  for (const side of [1, -1])
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < rows; j++) {
        const corner = (di: number, dj: number) => {
          const across = (i + di) / columns,
            [bottom, top] = edge(across),
            x = left + across * w,
            y = bottom + ((top - bottom) * (j + dj)) / rows;
          spots.push(x, y, 0);
          normals.push(0, 0, side);
          sway.push(side * Math.max(1e-4, hung === 'pole' ? x : ceiling - y), hung === 'pole' ? 0 : 1);
        };
        // Twee driehoeken per vakje; aan de achterkant andersom, zodat ook die naar buiten kijkt
        const [p, q] = side > 0 ? [0, 1] : [1, 0];
        corner(p, 0);
        corner(q, 0);
        corner(q, 1);
        corner(p, 0);
        corner(q, 1);
        corner(p, 1);
      }
  const shape = new T3.BufferGeometry();
  shape.setAttribute('position', new T3.Float32BufferAttribute(spots, 3));
  shape.setAttribute('normal', new T3.Float32BufferAttribute(normals, 3));
  shape.setAttribute('sway', new T3.Float32BufferAttribute(sway, 2));
  SHEETS.set(name, shape);
  return shape;
}

/** De baan langs de stok en de zoom van een vlag of vaandel: ongebleekt linnen. */
const LINEN = '#d9ceb2';

/** Een vlag aan een stok van h hoog. */
export function flagpole(g: T3.Object3D, x: number, y: number, z: number, h = 0.7, c: Paint = paint.team) {
  cy(g, 0.013, h, C.woodd, x, y, z, 5, 0.009);
  const wide = 0.27,
    high = 0.17,
    top = y + h - high - 0.015;
  if (!detail) {
    bx(g, wide, high, 0.015, c, x + wide / 2, top, z);
    return;
  }
  // Aan de losse kant iets smaller en iets doorgezakt; langs de stok een baan van linnen
  const edge: Edge = across => [0.012 * across, high - 0.022 * across];
  const field = sheet('vlag', wide, 'pole', 7, 2, edge);
  mk(field, M_(c), g, x + 0.008, top, z, 1, 1, 1);
  bx(g, 0.03, high + 0.004, 0.006, LINEN, x + 0.02, top - 0.002, z);
  sp(g, 0.02, C.bronze, x, y + h + 0.008, z);
}

/** Een vaandel van wd breed en `long` lang aan een lat, met een inkeping onderaan. (x, y, z) is het midden van de lat. */
export function banner(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  wd = 0.16,
  long = 0.36,
  ry = 0,
  c: Paint = paint.team,
) {
  if (!detail) {
    bx(g, wd, long, 0.015, c, x, y - long, z, ry);
    return;
  }
  const notch = Math.min(0.06, long * 0.2);
  const name = `vaandel${wd.toFixed(2)}x${long.toFixed(2)}`;
  const edge: Edge = across => [-long + (1 - Math.abs(across - 0.5) * 2) * notch, 0];
  mk(sheet(name, wd, 'rod', 4, 5, edge), M_(c), g, x, y, z, 1, 1, 1, ry);
  bx(g, wd + 0.008, 0.035, 0.008, LINEN, x, y - 0.045, z, ry);
  bx(g, wd + 0.05, 0.016, 0.016, C.woodd, x, y - 0.008, z, ry);
}

/** Een vaandel in de kleur van het dorp op de hoek van een gebouw van `size` tegels: zo zie je van wie het is. */
export function teamBanner(g: T3.Object3D, size: number): void {
  const at = size * 0.44,
    h = 0.62 + size * 0.12;
  cy(g, 0.013, h, C.woodd, -at, 0, at, 5, 0.01);
  banner(g, -at, h - 0.03, at + 0.018, 0.15, 0.32);
}

/** Vanaf dit getal is een oppervlak doek (zie SURFACE in util/surfacekind.ts). */
const IS_CLOTH = (SURFACE.cloth - 0.5).toFixed(1);
/** De waarden die de golven nodig hebben. */
export const CLOTH_UNIFORMS = { uWind: WIND };
/**
 * In de vertex-shader, na beginnormal_vertex: laat doek golven. surf.x is hoe los het punt hangt (min aan de achterkant),
 * surf.z is -2 voor een vaandel dat aan een lat hangt. De golf loopt van de stok af, en de richting van het vlak kantelt
 * mee: daardoor zie je lichte en donkere plooien. Een vaandel hangt vaak tegen een muur: dat beweegt alleen naar voren.
 */
export const CLOTH_WAVE = `
  float clothPush = 0.0;
  if (surf.w > ${IS_CLOTH}) {
    float loose = abs(surf.x), side = surf.x < 0.0 ? -1.0 : 1.0;
    bool hangs = surf.z < -1.5;
    float when = dot(modelMatrix[3].xz, vec2(1.3, 2.1)) + dot(position.xz, vec2(0.9, 1.4));
    float waves = hangs ? 8.0 : 17.0, height = hangs ? 0.04 : 0.14;
    float beat = loose * waves - uWind * (hangs ? 1.7 : 5.2) + when;
    float slow = sin(uWind * 0.8 + when);
    float lean = hangs ? 0.07 + 0.03 * slow : 0.2 * slow;
    clothPush = side * loose * (height * sin(beat) + lean);
    float slope = height * (sin(beat) + loose * waves * cos(beat)) + lean;
    objectNormal = normalize(objectNormal +
      (hangs ? vec3(0.0, side * slope, 0.0) : -cross(vec3(0.0, 1.0, 0.0), objectNormal) * slope));
  }`;

/**
 * Na shadowmap_vertex: doek vangt geen schaduw van zichzelf. (In de schaduwkaart hangt het stil; een golf erachter zou
 * anders donkere vegen krijgen.)
 */
export const CLOTH_SHADOW = `
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    if (surf.w > ${IS_CLOTH}) vDirectionalShadowCoord[0].z -= 0.0015;
  #endif`;
