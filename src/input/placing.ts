// Bouwen met de muis: waar het gebouw onder je muis komt te staan, en het bevel om het neer te zetten.
import type { Tile } from '../types';
import { store } from '../core/store';
import { B } from '../data/buildings';
import { canPlace } from '../game/placement';
import { sel } from '../core/sel';
import { toast } from '../ui/hud';
import { give } from '../ui/send';
import { mouse } from './input';

/** De tegel linksboven van het gebouw dat aan je muis hangt. */
export function ghostPos(): Tile {
  const s = B[store.placing!].size;
  return [Math.floor(mouse.tx - s / 2 + 0.5), Math.floor(mouse.ty - s / 2 + 0.5)];
}

/** Zet het gebouw neer dat aan je muis hangt. Met `keep` (Shift) kun je er daarna nog een zetten. */
export function placeHere(keep?: boolean): void {
  const type = store.placing!,
    [x, y] = ghostPos(),
    err = canPlace(type, x, y);
  // Kan het hier niet, dan blijft het gebouw aan je muis hangen
  if (err) {
    toast(err + '.', 'bad');
    return;
  }
  give({ c: 'place', type, x, y, vs: [...sel.vs] });
  if (!keep && !B[type].road && !B[type].wall) store.placing = null;
  store.uiDirty = true;
}

/** Een hele rij neerzetten, van tegel a naar tegel b (slepen met de muis). */
export function placeRow(a: Tile, b: Tile): void {
  give({ c: 'placeLine', type: store.placing!, x: a[0], y: a[1], x2: b[0], y2: b[1], vs: [...sel.vs] });
}

/** Alle wegen en muren weghalen op de lijn van tegel a naar tegel b (sloopmodus). */
export function demolishRow(a: Tile, b: Tile): void {
  give({ c: 'demolishLine', x: a[0], y: a[1], x2: b[0], y2: b[1] });
}
