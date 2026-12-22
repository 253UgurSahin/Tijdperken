// De 3D-modellen van de wereldwonderen: herkenbare bouwwerken van drie bij drie tegels.
import * as T3 from 'three';
import { TAU } from '../config';
import { GB, M_, bx, cy, gCyl, mat, mk } from './kit';
import { cathedral } from './wonders/cathedral';
import { colosseum } from './wonders/colosseum';
import { deltaworks } from './wonders/deltaworks';
import { dolmen } from './wonders/dolmen';
import { eastindia } from './wonders/eastindia';
import { pyramid } from './wonders/pyramid';
import { spacelift } from './wonders/spacelift';
import { spacestation } from './wonders/spacestation';

/*
 * Elk model staat in het midden van zijn plek: x en z lopen van -1,5 tot 1,5 (één tegel = 1).
 * De camera kijkt vanaf de kant van +x en +z: daar staan de voorkanten en de details.
 */

// ---- Hulpjes ----

const UP = new T3.Vector3(0, 1, 0),
  DIR = new T3.Vector3();

/** Een balk van punt (x0, y0, z0) naar punt (x1, y1, z1), met een vierkante doorsnede van w. */
export function beam(
  g: T3.Object3D,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  w: number,
  c: string,
) {
  DIR.set(x1 - x0, y1 - y0, z1 - z0);
  const length = DIR.length();
  const o = mk(GB, M_(c), g, x0, y0, z0, w, length, w);
  o.quaternion.setFromUnitVectors(UP, DIR.normalize());
  return o;
}

/** Een vast "toevalsgetal" tussen 0 en 1 per nummer: zo ziet elke kei er anders uit, maar altijd hetzelfde. */
export const wobble = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Een ronde boog (halve ring) die rechtop staat, zoals onder de Eiffeltoren. */
const ARCH = new T3.TorusGeometry(1, 0.06, 4, 14, Math.PI);

// ---- De wonderen ----

/** Per wereldwonder een functie die zijn model bouwt in groep g. */
export const WONDER_MODELS: Record<string, (g: T3.Group) => void> = {
  dolmen,
  pyramid,
  colosseum,
  cathedral,
  eastindia,
  eiffel(g) {
    // Eiffeltoren: vier gebogen poten van staal die samenkomen in één spits, met twee platforms
    const IRON = '#7d5d45',
      DARK = '#5e4433';
    bx(g, 2.95, 0.04, 2.95, '#cbbd96');
    for (const x of [-0.75, 0.75]) bx(g, 0.9, 0.08, 0.22, '#5d8a3e', x, 0.04, 1.3);
    // Hoe breed de toren is op hoogte y: onderaan breed, naar boven steeds smaller (een mooie bocht)
    const half = (y: number) => 0.07 + 0.95 * Math.exp(-y * 1.35);
    const LEVELS = [0, 0.32, 0.62, 0.95, 1.3, 1.75, 2.25, 2.8, 3.3];
    const thick = (y: number) => 0.03 + 0.17 * Math.exp(-y * 1.1);
    const CORNERS = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];
    for (let i = 0; i < LEVELS.length - 1; i++) {
      const y0 = LEVELS[i] + 0.04,
        y1 = LEVELS[i + 1] + 0.04,
        r0 = half(LEVELS[i]),
        r1 = half(LEVELS[i + 1]);
      for (const [sx, sz] of CORNERS)
        beam(g, sx * r0, y0, sz * r0, sx * r1, y1, sz * r1, thick(LEVELS[i]), IRON);
      if (i === 0) continue; // onderaan zitten de bogen
      // Kruisverbanden op alle vier de zijden: het bekende vakwerk
      const w = 0.022;
      for (const s of [1, -1]) {
        beam(g, s * r0, y0, -r0, s * r1, y1, r1, w, IRON);
        beam(g, s * r0, y0, r0, s * r1, y1, -r1, w, IRON);
        beam(g, -r0, y0, s * r0, r1, y1, s * r1, w, IRON);
        beam(g, r0, y0, s * r0, -r1, y1, s * r1, w, IRON);
      }
    }
    // Bogen tussen de poten, op elke zijde
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      const arch = mk(ARCH, M_(IRON), g, Math.sin(a) * 0.74, 0.04, Math.cos(a) * 0.74, 0.6, 0.6, 0.6);
      arch.rotation.y = a;
    }
    // Eerste en tweede platform, met een reling
    const p1 = half(0.62) + 0.14,
      p2 = half(1.3) + 0.08;
    bx(g, p1 * 2, 0.08, p1 * 2, DARK, 0, 0.64, 0);
    bx(g, p1 * 2 + 0.02, 0.05, p1 * 2 + 0.02, IRON, 0, 0.74, 0);
    bx(g, p2 * 2, 0.06, p2 * 2, DARK, 0, 1.32, 0);
    bx(g, p2 * 2 + 0.02, 0.04, p2 * 2 + 0.02, IRON, 0, 1.4, 0);
    // De top: een huisje, een antenne en een rood lampje
    bx(g, 0.2, 0.14, 0.2, DARK, 0, 3.34, 0);
    cy(g, 0.012, 0.4, '#8a8f94', 0, 3.48, 0, 4);
    mk(gCyl(1, 1, 6), mat('#ff4a3a', { e: '#ff4a3a' }), g, 0, 3.86, 0, 0.025, 0.04, 0.025);
  },

  deltaworks,
  spacestation,
  spacelift,
};
