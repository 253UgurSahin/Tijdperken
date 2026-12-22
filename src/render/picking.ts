// Uitzoeken waar je op klikt.
import type { Mobile } from '../types';
import type * as T3 from 'three';
import { proj, pxu, rayAt } from './camera';

/** Een figuur dat je kunt aanklikken (alleen vijanden kunnen zich terugtrekken). */
type Clickable = Mobile & { retreat?: boolean };
export function nearScreen<T extends Clickable>(
  list: T[],
  X: number,
  Y: number,
  r: number,
  lift: (e: T) => number,
): T | null {
  let best: T | null = null,
    bd = Math.max(r, pxu() * 0.42);
  for (const e of list) {
    if (e.hidden || e.retreat) continue;
    // (de getekende plek: een houthakker staat naast zijn boom, niet erin)
    const [sx, sy, sz] = proj(e.rx ?? e.x, lift(e), e.ry ?? e.y);
    if (sz > 1) continue;
    const d = Math.hypot(sx - X, sy - Y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
// Is dit onderdeel echt te zien (ook alle ouders zichtbaar)?
function visibleUp(o: T3.Object3D): boolean {
  for (let p: T3.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
export function pickGroup(X: number, Y: number, grp: T3.Object3D, key: string): number | null {
  const hits = rayAt(X, Y).intersectObjects(grp.children, true);
  for (const h of hits) {
    const o = h.object;
    // (three.js kijkt bij aanwijzen niet naar `visible`: het onzichtbare grove of fijne model slaan we over)
    // (een `touch`-blok is altijd onzichtbaar: dat staat op de plek van een levende draak of schip, zie legends/shared.ts)
    if (!visibleUp(o.userData.touch ? o.parent! : o)) continue;
    if (o.userData[key] != null) return o.userData[key];
  }
  return null;
}
