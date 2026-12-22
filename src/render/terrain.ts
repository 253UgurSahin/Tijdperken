// De grond: de vorm van het land, met heuvels, bergen en oevers.
// (Kleuren en wegen: landmap.ts en groundshader.ts · water: water.ts)
import * as T3 from 'three';
import { H, W, onMapSize } from '../config';
import { mat } from './kit';
import { S3 } from './scene';
import { hash2 } from '../util/random';
import { dressTerrain } from './terrainlook';
import { updateWaterDepth } from './water';
import { TER, mountainHeight, ter } from '../world/world';

/** Het materiaal van de grond. De kleuren, wegen en grondsoorten tekent de videokaart zelf (zie terrainlook.ts). */
export const TMAT = new T3.MeshStandardMaterial({ roughness: 0.95 });
dressTerrain(TMAT);
// De grond in vierkante stukken van TERRAIN_PIECE tegels: wat buiten beeld ligt, slaat de videokaart over.
// (Op een grote kaart is de grond een half miljoen driehoekjes; dichtbij zie je er maar een paar duizend van.)
const TERRAIN_PIECE = 64;
const TGROUP = new T3.Group();
S3.add(TGROUP);
/** Kleur van elke soort weg als [r, g, b] (0 = geen weg), voor de minikaart en de pictogrammen. */
export const RC: ([number, number, number] | null)[] = [null, [176, 152, 108], [168, 166, 156], [78, 82, 88]];
// Hoogte van elk hoekpunt van de grond (W+1 bij H+1), voor dingen die óp de bergen staan
let heights = new Float32Array((W + 1) * (H + 1));
/** Hoogte van de grond op punt (x, z), tussen de hoekpunten in geschat. */
export function groundHeight(x: number, z: number): number {
  const x0 = Math.max(0, Math.min(W - 1, Math.floor(x))),
    z0 = Math.max(0, Math.min(H - 1, Math.floor(z))),
    fx = Math.max(0, Math.min(1, x - x0)),
    fz = Math.max(0, Math.min(1, z - z0)),
    at = (xx: number, zz: number) => heights[zz * (W + 1) + xx],
    top = at(x0, z0) + (at(x0 + 1, z0) - at(x0, z0)) * fx,
    bottom = at(x0, z0 + 1) + (at(x0 + 1, z0 + 1) - at(x0, z0 + 1)) * fx;
  return top + (bottom - top) * fz;
}
export function buildTerrain() {
  for (const m of TGROUP.children as T3.Mesh[]) m.geometry.dispose();
  TGROUP.clear();
  const g = new T3.PlaneGeometry(W, H, W, H);
  g.rotateX(-Math.PI / 2);
  g.translate(W / 2, 0, H / 2);
  const p = g.attributes.position as T3.BufferAttribute;
  for (let k = 0; k < p.count; k++) {
    const x = Math.round(p.getX(k)),
      z = Math.round(p.getZ(k));
    // Elke hoekpunt kijkt naar de 4 tegels eromheen: water zakt omlaag, bergen rijzen op
    let wc = 0,
      rc = 0,
      rise = 0,
      n = 0;
    for (const [dx, dz] of [
      [-1, -1],
      [0, -1],
      [-1, 0],
      [0, 0],
    ]) {
      const xx = x + dx,
        zz = z + dz;
      if (xx < 0 || zz < 0 || xx >= W || zz >= H) continue;
      n++;
      const t = ter[zz * W + xx];
      if (t === TER.WATER) wc++;
      else if (t === TER.ROCK) {
        rc++;
        rise += 1.3 + mountainHeight(zz * W + xx) * 4.5 + hash2(x, z, 77) * 0.6; // grillige toppen
      }
    }
    // Midden in een berg: extra hobbels, zodat de toppen grilliger worden en er rotswanden ontstaan
    const crag = rc === n ? (hash2(x, z, 78) - 0.4) * 0.9 : 0;
    if (rc) p.setY(k, (rise / n) * (rc === n ? 1 : 0.4) + crag);
    // Een oeverpunt ligt altijd iets ónder het water (dat ligt op −0,16, zie water.ts). Lag het er precies op
    // of boven, dan vochten land en water om dezelfde pixels (flikkeren) en verdween een smalle of schuine
    // rivier in blokjes onder de oever.
    else p.setY(k, wc === n && n ? -0.55 : wc ? -0.2 - (0.24 * (wc - 1)) / Math.max(1, n - 1) : 0);
    heights[z * (W + 1) + x] = p.getY(k);
  }
  g.computeVertexNormals();
  updateWaterDepth(heights);
  // Eerst de hele grond (dan lopen de stukken naadloos in elkaar over), daarna in stukken knippen
  for (let z0 = 0; z0 < H; z0 += TERRAIN_PIECE)
    for (let x0 = 0; x0 < W; x0 += TERRAIN_PIECE) TGROUP.add(terrainPiece(g, x0, z0));
  g.dispose();
}
/** Een stuk grond van TERRAIN_PIECE bij TERRAIN_PIECE tegels vanaf tegel (x0, z0), geknipt uit de hele grond `g`. */
function terrainPiece(g: T3.BufferGeometry, x0: number, z0: number): T3.Mesh {
  const w = Math.min(TERRAIN_PIECE, W - x0),
    h = Math.min(TERRAIN_PIECE, H - z0),
    n = (w + 1) * (h + 1),
    srcPos = (g.attributes.position as T3.BufferAttribute).array,
    srcNrm = (g.attributes.normal as T3.BufferAttribute).array,
    pos = new Float32Array(n * 3),
    nrm = new Float32Array(n * 3),
    index: number[] = [];
  let k = 0;
  for (let z = 0; z <= h; z++)
    for (let x = 0; x <= w; x++, k++) {
      const s = (z0 + z) * (W + 1) + x0 + x; // hetzelfde hoekpunt in de hele grond
      for (let c = 0; c < 3; c++) {
        pos[k * 3 + c] = srcPos[s * 3 + c];
        nrm[k * 3 + c] = srcNrm[s * 3 + c];
      }
    }
  // Twee driehoekjes per tegel, in dezelfde volgorde als three.js dat bij een vlak doet
  for (let z = 0; z < h; z++)
    for (let x = 0; x < w; x++) {
      const a = z * (w + 1) + x,
        b = a + w + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const piece = new T3.BufferGeometry();
  piece.setIndex(index);
  piece.setAttribute('position', new T3.BufferAttribute(pos, 3));
  piece.setAttribute('normal', new T3.BufferAttribute(nrm, 3));
  piece.computeBoundingSphere();
  const m = new T3.Mesh(piece, TMAT);
  m.receiveShadow = true;
  // Na de gebouwen, bomen en rotsen tekenen: dan slaat de videokaart de grond eronder over (early-Z)
  m.renderOrder = 1;
  return m;
}
// De rand van de kaart: een donkere wand omlaag aan alle vier de kanten
const SKIRT = new T3.Group();
S3.add(SKIRT);
function buildSkirt() {
  for (const m of SKIRT.children as T3.Mesh[]) m.geometry.dispose();
  SKIRT.clear();
  const sk = mat('#3a2f25');
  for (const [x, z, ry, l] of [
    [W / 2, H, 0, W],
    [W, H / 2, Math.PI / 2, H],
    [W / 2, 0, Math.PI, W],
    [0, H / 2, -Math.PI / 2, H],
  ]) {
    const m = new T3.Mesh(new T3.PlaneGeometry(l, 6), sk);
    m.position.set(x, -3, z);
    m.rotation.y = ry;
    SKIRT.add(m);
  }
}
buildSkirt();

// Een andere kaartgrootte: hoogtes en rand opnieuw op maat (de grond zelf volgt bij de nieuwe wereld)
onMapSize(() => {
  heights = new Float32Array((W + 1) * (H + 1));
  buildSkirt();
});
