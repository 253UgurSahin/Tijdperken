// Bomen, rotsen en ertsen tekenen (veel tegelijk, dus "instanced").
import * as T3 from 'three';
import { H, TAU, W } from '../config';
import { NODES } from '../data/nodes';
import { G } from '../game/state';
import { S3, VH, VW } from './scene';
import { hash2, vnoise } from '../util/random';
import { BIOME, TER, biome, bmap, ground, node, ter } from '../world/world';
import { settled } from '../game/rivals';
import { groundHeight } from './terrain';
import { camDist, isFar, s2t } from './camera';
import { loadTreeAtlas } from './treeatlas';
import { TREE_MATERIALS, treeShadow } from './treelook';
import { REAL_ROCKS, cragShapes, rockLook, rockMaterial, rockShape } from './rocks';
import { REAL_TREES, treeShape, type TreeDetail } from './treeshapes';

const NGROUP = new T3.Group();
S3.add(NGROUP);
const isTree = (kind: string): boolean => REAL_TREES.includes(kind);
const shapes = new Map<string, T3.BufferGeometry>();
/** De vorm van een soort boom, rots of erts (één keer gemaakt). */
function shapeOf(kind: string, detail: TreeDetail): T3.BufferGeometry {
  const key = `${kind}-${detail}`;
  let shape = shapes.get(key);
  if (!shape) shapes.set(key, (shape = isTree(kind) ? treeShape(kind, detail) : rockShape(kind, detail)));
  return shape;
}
/** Vanaf deze afstand van de camera (in tegels) krijgt alles zijn lichte vorm: een boom is dan een handvol kaartjes. */
const FEW_CARDS_DIST = 44;

// Losse rotsblokken op de bergen: zo zijn de bergen niet glad maar ruw en rotsig.
// Ze staan half in de grond en krijgen bovenop de berg een laagje sneeuw (lichtere kleur).
const CRAG_MAX = 4000;
const CRAG_LOOK = rockMaterial({ stone: '#ffffff' }, true);
const CRAGS = cragShapes().map(shape => {
  const m = new T3.InstancedMesh(shape, CRAG_LOOK, CRAG_MAX);
  m.count = 0;
  m.receiveShadow = m.castShadow = true;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T3.DynamicDrawUsage);
  NGROUP.add(m);
  return m;
});
const SNOWC = new T3.Color('#e6ecf2');
function placeCrags(x0: number, x1: number, y0: number, y1: number, area: Quad) {
  const n = [0, 0, 0],
    // Ver uitgezoomd zie je losse rotsen nauwelijks: dan minder
    few = Math.min(1, 32 / camDist()) * (richTrees ? 1 : 0.5);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = y * W + x;
      if (ter[i] !== TER.ROCK || !inQuad(area, x + 0.5, y + 0.5)) continue;
      // Aan de rand van een berg (bij de wand) vaker een uitstekende rots dan bovenop
      const edge =
        ter[i - 1] !== TER.ROCK ||
        ter[i + 1] !== TER.ROCK ||
        ter[i - W] !== TER.ROCK ||
        ter[i + W] !== TER.ROCK;
      if (hash2(x, y, 60) > (edge ? 0.65 : 0.25) * few) continue;
      const kind = (hash2(x, y, 61) * 3) | 0;
      if (n[kind] >= CRAG_MAX) continue;
      const h1 = hash2(x, y, 63),
        h2 = hash2(x, y, 65),
        px = x + 0.2 + h1 * 0.6,
        pz = y + 0.2 + h2 * 0.6,
        gy = groundHeight(px, pz),
        sc = 0.3 + hash2(x, y, 67) * 0.3;
      // Platte, hoekige rotsplaten die half in de berg steken
      _v.set(px, gy - sc * 0.35, pz);
      _q.setFromEuler(_e.set((h2 - 0.5) * 0.7, h1 * TAU, (h1 - 0.5) * 0.6));
      _s.set(sc * 1.4, sc * (0.55 + h2 * 0.35), sc);
      _m4.compose(_v, _q, _s);
      CRAGS[kind].setMatrixAt(n[kind], _m4);
      // Kleur van de berg op die plek, iets donkerder; hoog op de berg met sneeuw
      const g = i * 3,
        tone = 0.78 + h1 * 0.2;
      _c.setRGB((ground[g] / 255) * tone, (ground[g + 1] / 255) * tone, (ground[g + 2] / 255) * tone);
      _c.lerp(SNOWC, Math.min(0.55, Math.max(0, (gy - 3.8) / 1.2)));
      if (!settled(x, y)) _c.multiply(LOCKED);
      CRAGS[kind].setColorAt(n[kind], _c);
      n[kind]++;
    }
  CRAGS.forEach((m, k) => {
    m.count = n[k];
    m.visible = n[k] > 0;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
}
/**
 * De getekende vormen van één soort: van heel dichtbij (close), gewoon (near) en ver weg (far). Ze delen dezelfde
 * plekken en kleuren; er is er steeds maar één zichtbaar.
 */
type NodeMeshes = Partial<Record<TreeDetail, T3.InstancedMesh>> & { far: T3.InstancedMesh };
let NI3: Record<string, NodeMeshes> = {};
const allMeshes = (set: NodeMeshes): T3.InstancedMesh[] => Object.values(set);
// Op "laag" minder soorten bomen, eenvoudiger vormen en minder losse rotsblokken: dat scheelt veel tekenwerk
let richTrees = true;
/** Tot welke afstand van de camera (in tegels) bomen hun rijke vorm van dichtbij krijgen. */
let lushDist = 0;
/** Rijke bomen en bergen aan (middel/hoog) of uit (laag), en tot welke afstand de bomen hun rijke vorm krijgen. */
export function setNodeDetail(rich: boolean, lush = 0): void {
  loadTreeAtlas();
  const other = rich !== richTrees;
  richTrees = rich;
  lushDist = lush;
  if (!Object.keys(NI3).length) return; // (er staat nog geen wereld)
  if (other) rebuildNodes(true);
  else applyNodeLook();
}
/** Welke vorm een soort nu krijgt. Op Laag een stap eenvoudiger; van rotsen zijn er weinig, dus die blijven gewoon. */
function detailNow(kind: string): TreeDetail {
  if (farLook || fewCards) return 'far';
  if (richTrees) return closeLook ? 'close' : 'near';
  return closeLook || !isTree(kind) ? 'near' : 'far';
}
const nodeVar = (i: number) => {
  const k = NODES[node[i]].k;
  if (k !== 'tree') return k;
  const x = i % W,
    y = (i / W) | 0;
  return treeKind(x, y, biome[i]);
};
/**
 * Welke soort boom er op een tegel staat. In een bos staan soorten in groepen bij elkaar, met hier en daar een andere
 * ertussen: sparren op de ene plek, berken en eiken op de andere.
 */
function treeKind(x: number, y: number, land: number): string {
  const h = hash2(x, y, 21),
    other = richTrees && hash2(x, y, 22) < 0.45, // ongeveer de helft krijgt de tweede vorm
    // Zachte vlekken van een tegel of tien (0..1), uitgerekt zodat de meeste plekken duidelijk één kant kiezen
    patch = (seed: number) => (vnoise(x / 8, y / 8, seed) - 0.5) * 1.7 + 0.5;
  const highland = land === BIOME.HILLS || land === BIOME.MOUNTAIN;
  if (h < Math.min(0.88, Math.max(0.12, patch(23) + (highland ? 0.25 : 0)))) {
    if (hash2(x, y, 25) < (highland || land === BIOME.BEACH ? 0.45 : 0.14)) return 'scots';
    return other ? 'pineTall' : 'pine';
  }
  const pick = hash2(x, y, 24);
  if (pick < 0.07) return 'apple';
  if (pick < 0.14 && land !== BIOME.FOREST) return 'poplar';
  if (hash2(x, y, 26) < Math.min(0.85, Math.max(0.15, patch(27)))) return other ? 'birchPair' : 'birch';
  return other ? 'oakWide' : 'oak';
}
const _m4 = new T3.Matrix4(),
  _q = new T3.Quaternion(),
  _v = new T3.Vector3(),
  _s = new T3.Vector3(),
  _e = new T3.Euler(),
  _c = new T3.Color(),
  LOCKED = new T3.Color(0.68, 0.7, 0.76);
// Alleen bronnen in en rond het beeld worden getekend: op een grote kaart scheelt dat veel.
// Het getekende stuk is het beeld op de grond (de vier hoeken), ruim naar buiten opgerekt. Pas als het beeld
// daar buiten komt (schuiven, zoomen, draaien), zetten we alles opnieuw neer (zie nodesNeedUpdate).
/** Een vierhoek op de kaart: vier hoekpunten [x, y] in tegels, op volgorde rondom. */
type Quad = [number, number][];
let drawnArea: Quad | null = null,
  drawnSize = 0;
// Ver uitgezoomd (zie isFar in camera.ts): geen schaduw van bomen en rotsen, en geen kleine onderdelen
let farLook = false;
// Dichtbij genoeg voor de rijke bomen (zie lushDist), en zo ver dat alles zijn lichte vorm krijgt
let closeLook = false,
  fewCards = false;
/** Is de camera dichtbij genoeg voor de rijke bomen? Met wat speling, anders flikkert het bij het zoomen. */
function wantClose(): boolean {
  return camDist() < lushDist * (closeLook ? 1.08 : 1);
}
const wantFewCards = (): boolean => camDist() > FEW_CARDS_DIST * (fewCards ? 0.94 : 1);

/** De vier hoeken van het beeld op de grond, het midden ertussen en de afstand tot de verste hoek. */
function viewOnGround() {
  const quad: Quad = [s2t(0, 0), s2t(VW, 0), s2t(VW, VH), s2t(0, VH)];
  const cx = (quad[0][0] + quad[1][0] + quad[2][0] + quad[3][0]) / 4,
    cy = (quad[0][1] + quad[1][1] + quad[2][1] + quad[3][1]) / 4,
    size = Math.max(...quad.map(([x, y]) => Math.hypot(x - cx, y - cy)));
  return { quad, cx, cy, size };
}
/** Rek een vierhoek op vanuit (cx, cy): elke hoek k keer zo ver weg, plus nog m tegels. */
function stretch(quad: Quad, cx: number, cy: number, k: number, m: number): Quad {
  return quad.map(([x, y]) => {
    const f = k + m / (Math.hypot(x - cx, y - cy) || 1);
    return [cx + (x - cx) * f, cy + (y - cy) * f];
  });
}
/** Ligt punt (x, y) in de vierhoek? Dan ligt het voor elke rand aan dezelfde kant. */
function inQuad(q: Quad, x: number, y: number): boolean {
  let left = false,
    right = false;
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = q[k],
      [bx, by] = q[(k + 1) % 4],
      side = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (side > 0) left = true;
    else if (side < 0) right = true;
  }
  return !(left && right);
}
/** Opnieuw neerzetten? Als het beeld buiten het getekende stuk komt, flink kleiner is of ver/dichtbij wisselt. */
export function nodesNeedUpdate(): boolean {
  const area = drawnArea;
  if (!area || isFar() !== farLook) return true;
  // Dichterbij of verder weg: alleen een andere vorm tonen, de plekken blijven dezelfde
  if (wantClose() !== closeLook || wantFewCards() !== fewCards) applyNodeLook();
  const view = viewOnGround();
  if (view.size < drawnSize * 0.5) return true;
  return stretch(view.quad, view.cx, view.cy, 1, 2).some(([x, y]) => !inQuad(area, x, y));
}
function applyNodeLook() {
  closeLook = !farLook && wantClose();
  fewCards = wantFewCards();
  for (const kind in NI3) {
    const shown = NI3[kind][detailNow(kind)];
    for (const m of allMeshes(NI3[kind])) {
      m.castShadow = !farLook && kind !== 'oil' && kind !== 'sand';
      // Lege vormen onzichtbaar: dan slaat three.js ze helemaal over (geen shader en geen buffers klaarzetten)
      m.visible = m === shown && m.count > 0;
    }
  }
}

// Per tegel: welke vorm (variant) en welk nummer (instance) erop staat, van wat er nu getekend is
const placedAt = new Map<number, [string, number]>();
const GONE = new T3.Matrix4().makeScale(0, 0, 0);
/**
 * Eén bron is weg (boom gekapt, steen opgebruikt): alleen die ene onzichtbaar maken in plaats van alle bomen en
 * stenen in beeld opnieuw neer te zetten. Dat gebeurde om de paar seconden en gaf een hapering.
 */
export function hideNode(i: number): void {
  const at = placedAt.get(i);
  if (!at) return; // niet in beeld: dan staat hij er ook niet
  placedAt.delete(i);
  // (alle vormen van deze soort, dichtbij en ver weg, delen één buffer met plekken: één keer schrijven is genoeg)
  const first = NI3[at[0]]?.far;
  if (!first) return;
  first.setMatrixAt(at[1], GONE);
  first.instanceMatrix.needsUpdate = true;
}
export function rebuildNodes(full?: boolean): void {
  placedAt.clear();
  const view = viewOnGround(),
    area = stretch(view.quad, view.cx, view.cy, 1.3, 8),
    xs = area.map(p => p[0]),
    ys = area.map(p => p[1]);
  drawnArea = area;
  drawnSize = view.size;
  const x0 = Math.max(0, Math.floor(Math.min(...xs))),
    x1 = Math.min(W - 1, Math.ceil(Math.max(...xs))),
    y0 = Math.max(0, Math.floor(Math.min(...ys))),
    y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
  if (full) {
    for (const k in NI3)
      for (const m of allMeshes(NI3[k])) {
        NGROUP.remove(m);
        m.dispose(); // (de buffers met plekken en kleuren meteen vrijgeven, niet pas bij de garbage collector)
      }
    NI3 = {};
    const cnt: Record<string, number> = {};
    for (let i = 0; i < W * H; i++)
      if (node[i]) {
        const v = nodeVar(i);
        cnt[v] = (cnt[v] || 0) + 1;
      }
    for (const v of [...REAL_TREES, ...REAL_ROCKS]) {
      const cap = (cnt[v] || 0) + 200, // ruimte voor nieuwe bronnen (teruggroei, meteorieten)
        look = isTree(v) ? TREE_MATERIALS[v] : rockLook(v),
        make = (detail: TreeDetail) => {
          const m = new T3.InstancedMesh(shapeOf(v, detail), look, cap);
          m.receiveShadow = true;
          m.count = 0;
          m.instanceMatrix.setUsage(T3.DynamicDrawUsage);
          m.frustumCulled = false;
          if (isTree(v)) m.customDepthMaterial = treeShadow(v);
          NGROUP.add(m);
          return m;
        };
      // Alle vormen gebruiken dezelfde buffers met plekken en kleuren: die schrijven we maar één keer.
      // (Eerst één kleur zetten, zodat de kleurbuffer bestaat voor we hem delen.)
      const far = make('far'),
        set: NodeMeshes = { far };
      far.setColorAt(0, new T3.Color(1, 1, 1));
      for (const detail of richTrees ? (['near', 'close'] as const) : (['near'] as const)) {
        const m = (set[detail] = make(detail));
        m.instanceMatrix = far.instanceMatrix;
        m.instanceColor = far.instanceColor;
      }
      NI3[v] = set;
    }
  }
  const n: Record<string, number> = {};
  for (const v in NI3) n[v] = 0;
  for (let yy = y0; yy <= y1; yy++)
    for (let xx = x0; xx <= x1; xx++) {
      const i = yy * W + xx,
        t = node[i];
      if (!t || bmap[i] || NODES[t].age > G.age) continue;
      if (!inQuad(area, xx + 0.5, yy + 0.5)) continue;
      const v = nodeVar(i),
        set = NI3[v];
      if (!set) continue;
      const k = n[v],
        first = set.far;
      if (k >= first.instanceMatrix.count) {
        // Vol: alles opnieuw opbouwen met meer ruimte
        if (!full) return rebuildNodes(true);
        continue;
      }
      const x = i % W,
        y = (i / W) | 0,
        h1 = hash2(x, y, 31),
        h2 = hash2(x, y, 32),
        h3 = hash2(x, y, 33),
        sc = v === 'oil' || v === 'sand' ? 1 : 0.82 + h3 * 0.38;
      _v.set(x + 0.5 + (h1 - 0.5) * 0.3, 0, y + 0.5 + (h2 - 0.5) * 0.3);
      _q.setFromEuler(_e.set(0, h1 * TAU, 0));
      _s.set(sc, sc * (v.startsWith('pine') ? 0.9 + h2 * 0.4 : 1), sc);
      _m4.compose(_v, _q, _s);
      // Elke boom of steen een net iets andere tint, zodat een bos niet uit klonen bestaat
      const lk = !settled(x, y), // wildernis (niet van jou of een rivaal) is donkerder
        tint = 0.86 + h3 * 0.24;
      _c.setRGB(tint * (0.96 + h1 * 0.08), tint * (0.97 + h2 * 0.05), tint * 0.96);
      if (lk) _c.multiply(LOCKED);
      // (alle vormen van deze soort delen één buffer, dus één keer schrijven is genoeg)
      first.setMatrixAt(k, _m4);
      first.setColorAt(k, _c);
      placedAt.set(i, [v, k]);
      n[v] = k + 1;
    }
  for (const v in NI3) {
    for (const m of allMeshes(NI3[v])) m.count = n[v];
    const first = NI3[v].far;
    first.instanceMatrix.needsUpdate = true;
    if (first.instanceColor) first.instanceColor.needsUpdate = true;
  }
  farLook = isFar();
  applyNodeLook();
  placeCrags(x0, x1, y0, y1, area);
}
