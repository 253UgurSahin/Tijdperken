// Het echte blad van de wereldboom: honderden plukjes eikenblad, met hetzelfde materiaal als de bomen in het bos.
import * as T3 from 'three';
import { LEAF_BALLS } from '../figures/treerig';
import { METRE } from '../figures/rig';
import { usingMaterials } from '../matload';
import { treesReady } from '../treeatlas';
import { TREE_MATERIALS, treeShadow } from '../treelook';
import { giantCrown } from '../treeshapes';

/** De soort waarvan we het materiaal lenen: de kleur loopt dan mee met de seizoenen. */
const KIND = 'oakWide';
/** Hoeveel plukjes blad, van dichtbij en van verder weg. */
const CARDS = [760, 260];
const shapes: T3.BufferGeometry[] = [];
const shapeFor = (lod: number): T3.BufferGeometry =>
  (shapes[lod] ??= giantCrown(
    LEAF_BALLS.map(b => ({
      at: [b.at[0] * METRE, b.at[1] * METRE, b.at[2] * METRE],
      wide: b.wide * METRE,
      tall: b.tall * METRE,
    })),
    CARDS[lod],
    lod ? 0.62 : 0.4,
  ));

/** Kan het echte blad getekend worden? (Niet op lage kwaliteit, en niet zolang het plaatje nog laadt.) */
export const realLeaves = (): boolean => usingMaterials() && treesReady();

/** Een kruin voor één boom. Hij is er één uit een reeks: dan is zijn shader dezelfde als die van het bos. */
export function makeCrown(): T3.InstancedMesh {
  const m = new T3.InstancedMesh(shapeFor(0), TREE_MATERIALS[KIND], 1);
  m.setColorAt(0, new T3.Color('#ffffff'));
  m.setMatrixAt(0, new T3.Matrix4());
  m.customDepthMaterial = treeShadow(KIND);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false; // (figures/legends.ts zet hem alleen aan als de boom in beeld is)
  return m;
}
/** Kies hoeveel detail de kruin krijgt (0 = dichtbij). */
export function crownDetail(m: T3.InstancedMesh, lod: number): void {
  m.geometry = shapeFor(lod);
}
