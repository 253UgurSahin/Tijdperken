// Maakt het 3D-model van elk gebouw: zoekt de bouwtekening op en voegt de onderdelen samen.
import type { Building, RivalBuilding } from '../types';
import * as T3 from 'three';
import { W } from '../config';
import { B } from '../data/buildings';
import { bById } from '../game/state';
import { bmap } from '../world/world';
import { ARMY_MODELS } from './armymodels';
import { DECO_MODELS } from './decomodels';
import { styleOf } from './furniture';
import { GATE_MODELS } from './gatemodel';
import { HOME_MODELS } from './homemodels';
import { mergeStatic, paint, props, setDetail, teamBanner } from './kit';
import { LEGEND_MODELS } from './legendmodels';
import type { ModelFn } from './modeltypes';
import { TOWNHALL_MODELS } from './townhalls';
import { makeWall } from './wallmodels';
import { WONDER_MODELS } from './wondermodels';
import { WORK_MODELS } from './workmodels';

export { makeCamp } from './campmodels';

/** De bouwtekening van elk soort gebouw. */
const MODELS: Record<string, ModelFn> = {
  ...TOWNHALL_MODELS,
  ...HOME_MODELS,
  ...WORK_MODELS,
  ...ARMY_MODELS,
  ...DECO_MODELS,
  ...GATE_MODELS,
  ...WONDER_MODELS,
  ...LEGEND_MODELS,
};

/** Gebouwen die je in elk tijdperk gebruikt: die gaan met de tijd mee, van hout en riet tot beton en staal. */
const GROWS_WITH_AGE = new Set(['storage', 'farm', 'barracks', 'gate', 'temple']);
/** Welk uiterlijk een gebouw in dit tijdperk heeft. Verandert dit getal, dan moet het model opnieuw gemaakt worden. */
export function lookOf(type: string, age: number): number {
  if (type === 'townhall') return age;
  return GROWS_WITH_AGE.has(type) ? styleOf(age) : 0;
}

// Muren: een paal met armen naar de buurmuren
export function wallMask(b: Building | RivalBuilding): number {
  let m = 0;
  const n = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  n.forEach(([dx, dy], k) => {
    const o = bById.get(bmap[(b.y + dy) * W + b.x + dx]);
    if (o && B[o.type].wall) m |= 1 << k;
  });
  return m;
}

/**
 * Maak het model van een gebouw (van jou of een rivaal); zonder b (null) voor een voorbeeld of pictogram.
 * `fine` = false geeft de grove versie zonder kleine details, voor ver uitgezoomd (zie sync.ts).
 */
export function makeBuilding(
  type: string,
  age: number,
  b?: Building | RivalBuilding | null,
  fine = true,
): T3.Group {
  const g = new T3.Group(),
    d = B[type];
  setDetail(fine);
  // Elk gebouw een eigen tint (zie bakeColours in kit.ts); het nummer van het gebouw is daarvoor genoeg
  if (b) g.userData.seed = b.id;
  if (d.wall) makeWall(g, type, b ? wallMask(b) : 0, age);
  else {
    (MODELS[type] || MODELS.storage)(g, age, b);
    if (b) props(g, d.size, d.cat, b.id);
    if (paint.mark && d.cat !== 'deco' && d.cat !== 'light' && !d.road) teamBanner(g, d.size);
  }
  setDetail(true);
  return mergeStatic(g);
}
