// De 3D-modellen van de wereldwonderen: herkenbare bouwwerken van drie bij drie tegels.
import * as T3 from 'three';
import { GB, M_, mk } from './kit';
import { cathedral } from './wonders/cathedral';
import { colosseum } from './wonders/colosseum';
import { deltaworks } from './wonders/deltaworks';
import { dolmen } from './wonders/dolmen';
import { eastindia } from './wonders/eastindia';
import { eiffel } from './wonders/eiffel';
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

// ---- De wonderen ----

/** Per wereldwonder een functie die zijn model bouwt in groep g. */
export const WONDER_MODELS: Record<string, (g: T3.Group) => void> = {
  dolmen,
  pyramid,
  colosseum,
  cathedral,
  eastindia,
  eiffel,
  deltaworks,
  spacestation,
  spacelift,
};
