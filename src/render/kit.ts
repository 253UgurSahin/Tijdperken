// Bouwdoos voor 3D-modellen: materialen, kleuren en basisvormen.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import { litShares } from './nightclock';
import { RAIN_WET, addSnow } from './weather';
import { LAYER, MATERIALS, NO_LAYER, type MaterialName } from '../data/materials';
import { PAINT, SURFACE, describeHex, sameSurfaceAs, woodShape, type Surface } from '../util/surfacekind';
import { useMaterials } from './matload';
import {
  SURFACE_COLOUR,
  SURFACE_FRAGMENT_PARS,
  SURFACE_RELIEF,
  SURFACE_VERTEX,
  SURFACE_VERTEX_PARS,
  reflectSky,
  surfaceUniforms,
} from './surface';
import { unfold } from './unfold';
import { CLOTH_SHADOW, CLOTH_UNIFORMS, CLOTH_WAVE } from './cloth';
import { bench, weaponRack } from './furniture';
import { barrel, crate } from './goods';
import { bush } from './greens';

export { lampSwitchAt, litShares } from './nightclock';

/** Materiaal-opties: e = gloeikleur, ei = gloeisterkte, m = metaalachtig, r = ruwheid, t = doorzichtig, o = dekking, b = zonder licht. */
export interface MatOpts {
  e?: T3.ColorRepresentation;
  ei?: number;
  m?: number;
  r?: number;
  t?: boolean | 1;
  o?: number;
  b?: boolean | 1;
}
/** Een kleur (gedeeld standaardmateriaal) of een kant-en-klaar materiaal. */
export type Paint = string | T3.Material;
const MC: Record<string, T3.MeshStandardMaterial | T3.MeshBasicMaterial> = {};
export function mat(
  c: T3.ColorRepresentation,
  o: MatOpts = {},
): T3.MeshStandardMaterial | T3.MeshBasicMaterial {
  const k =
    c +
    '|' +
    (o.e || '') +
    (o.ei ?? '') +
    (o.m || '') +
    (o.r ?? '') +
    (o.t ? 't' + o.o : '') +
    (o.b ? 'b' : '');
  if (MC[k]) return MC[k];
  const m = o.b
    ? new T3.MeshBasicMaterial({ color: c, transparent: !!o.t, opacity: o.o ?? 1, depthWrite: !o.t })
    : new T3.MeshStandardMaterial({
        color: c,
        // (geen flatShading: of een vlak hoekig of rond oogt, staat in de vorm zelf, zie gCyl en gIco)
        roughness: o.r ?? 0.88,
        metalness: o.m || 0,
        emissive: o.e || 0,
        emissiveIntensity: o.ei ?? 1,
        transparent: !!o.t,
        opacity: o.o ?? 1,
      });
  if (!o.b && !o.t && !o.e && !o.m && o.r == null) m.userData.vc = 1;
  // Metaal en glanzende materialen spiegelen de lucht: anders is metaal dof en donker
  if (o.m && !o.b) reflectSky(m as T3.MeshStandardMaterial);
  return (MC[k] = m);
}
/** Is dit 3D-object een mesh (een vorm met een materiaal)? */
export const isMesh = (o: T3.Object3D): o is T3.Mesh => (o as T3.Mesh).isMesh;

/**
 * Hoeveel detail de bouwdoos maakt. Aan (normaal): plinten, hoekstenen, luiken, nokbalken, stoepstenen en
 * zo meer. Uit: alleen de hoofdvormen, voor de grove versie van een gebouw die je ver uitgezoomd ziet (zie
 * makeBuilding in models.ts). Zo kost een stad van ver maar een fractie van dichtbij.
 */
export let detail = true;
export const setDetail = (on: boolean) => (detail = on);
/** Een onderdeel van een model met een gewoon materiaal (gemaakt met mat()). */
type SolidMesh = T3.Mesh<T3.BufferGeometry, T3.MeshStandardMaterial>;
// Zachte overgang van 0 naar 1 (zoals smoothstep in een shader)
const smooth01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// (ook gebruikt door crowd.ts, om de shader voor figuren in groepen vooraf klaar te maken)
export const VCMAT = new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
// Een figuur dat geraakt wordt licht heel even wit op. Gloed is een uniform: dezelfde shader, dus niets opnieuw bouwen.
export const VCMAT_HIT = VCMAT.clone();
VCMAT_HIT.emissive.set('#ffffff');
VCMAT_HIT.emissiveIntensity = 0.6;

/**
 * Hetzelfde materiaal voor gebouwen, met een echt oppervlak: metselwerk met voegen, planken met nerf, dakpannen,
 * riet, pleister of metaal, elk met reliëf (zie surface.ts). Dat zit in de shader zelf, per pixel in
 * wereldcoördinaten: geen extra vormen en maar één extra plaatje.
 */
// (een zwakke spiegeling van de lucht: genoeg voor metaal en een natte glans, zonder dat steen gaat glimmen)
const VCMAT_B = useMaterials(reflectSky(VCMAT.clone(), 0.6));
VCMAT_B.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, surfaceUniforms(), CLOTH_UNIFORMS);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uWind;\n' + SURFACE_VERTEX_PARS)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + CLOTH_WAVE)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normal * clothPush;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  ' + SURFACE_VERTEX)
    .replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n' + CLOTH_SHADOW);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + SURFACE_FRAGMENT_PARS)
    .replace('#include <color_fragment>', '#include <color_fragment>' + SURFACE_COLOUR)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + SURFACE_RELIEF);
  // Regen: bovenkanten (daken, akkers) worden wat donkerder en glanzender. Na normal_fragment_maps, want pas dan
  // is de richting van het vlak bekend; de belichting leest roughnessFactor daarna. Alleen in de wereld (nevel):
  // pictogrammen in het bouwmenu blijven droog.
  shader.uniforms.uRainWet = RAIN_WET;
  shader.fragmentShader = ('uniform float uRainWet;\n' + shader.fragmentShader).replace(
    '#include <normal_fragment_maps>',
    `#include <normal_fragment_maps>
    #ifdef USE_FOG
      if (uRainWet > 0.001) {
        float wetUp = inverseTransformDirection(normal, viewMatrix).y;
        float wetRoof = uRainWet * smoothstep(0.3, 0.7, wetUp);
        diffuseColor.rgb *= 1.0 - 0.15 * wetRoof;
        roughnessFactor = mix(roughnessFactor, 0.45, wetRoof);
      }
    #endif`,
  );
  // In de winter sneeuw op daken, akkers, plinten en wonderen (alleen dit materiaal: figuren, ramen, glas en
  // gloeiende delen blijven schoon). De korrel van hierboven maakt de rand van de sneeuw grillig.
  addSnow(shader, { lo: 0.3, hi: 0.62, max: 0.9, blotch: 'snowGrain * 0.5' });
};
// (zelfde shader-opbouw: three.js herkent dit materiaal zo als een eigen variant)
VCMAT_B.customProgramCacheKey = () => 'tp-building';
// Voeg vaste delen met hetzelfde materiaal samen tot één mesh: veel sneller tekenen.
export function mergeStatic(g: T3.Group): T3.Group {
  const parts = (g.children as SolidMesh[]).filter(
    o => o.isMesh && o.material.userData && o.material.userData.vc && !o.userData.lamp,
  );
  mergeParts(g, parts, true);
  // Ook de andere vaste delen (ramen, glas, gloeiende stukken) per materiaal samen: één mesh per materiaal
  const rest = (g.children as T3.Mesh[]).filter(
    o =>
      o.isMesh &&
      !o.name &&
      Object.keys(o.userData).length === 0 &&
      !(o.geometry.userData && o.geometry.userData.merged) &&
      !Array.isArray(o.material) &&
      !(o.material as T3.MeshStandardMaterial).map &&
      !(o.material as T3.Material).transparent,
  );
  const byMat = new Map<T3.Material, T3.Mesh[]>();
  for (const o of rest) {
    const m = o.material as T3.Material;
    byMat.set(m, [...(byMat.get(m) || []), o]);
  }
  for (const [m, list] of byMat) {
    if (list.length > 1) mergeSameMaterial(g, list, m);
    // Eén los raam of gloeiend stukje: net als bij een samengevoegde groep valt zijn schaduw in die van de muur
    else if (m === WIN || m === GLASS || isGlowing(m)) list[0].castShadow = false;
  }
  return g;
}

// Gloeit dit materiaal zelf (een gloeikleur die niet zwart is)?
const isGlowing = (m: T3.Material) => {
  const e = (m as T3.MeshStandardMaterial).emissive;
  return !!e && (e.r > 0 || e.g > 0 || e.b > 0);
};
/**
 * Een kopie van de vorm van een deel, op zijn plek gezet (matrix), met losse driehoeken. De richting van elk
 * vlakje (de normaal) gaat mee: die bepaalt of iets hoekig of rond belicht wordt, en dat moet na het
 * samenvoegen zo blijven. Een vorm zonder normalen krijgt ze hier (hoekig).
 */
function placedCopy(geo: T3.BufferGeometry, matrix: T3.Matrix4): T3.BufferGeometry {
  const q = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!q.attributes.normal) q.computeVertexNormals();
  q.applyMatrix4(matrix);
  return q;
}
// Delen met hetzelfde (bijzondere) materiaal tot één mesh, zonder kleuren per hoekpunt
function mergeSameMaterial(g: T3.Object3D, parts: T3.Mesh[], material: T3.Material): void {
  let n = 0;
  const gs = parts.map(o => {
    o.updateMatrix();
    const q = placedCopy(o.geometry, o.matrix);
    n += q.attributes.position.count;
    return q;
  });
  const pos = new Float32Array(n * 3),
    nrm = new Float32Array(n * 3);
  // Ramen en glas: elk deel krijgt zijn eigen nummer (winPane), zodat de raam-shader elke ruit als geheel aan
  // of uit zet. Ook een glazen koepel van honderden hoekpunten is zo één ruit (zie windowShader).
  const isWindow = material === WIN || material === GLASS;
  const paneIds = isWindow ? new Float32Array(n) : null;
  let k = 0;
  gs.forEach((q, part) => {
    const count = q.attributes.position.count;
    pos.set((q.attributes.position as T3.BufferAttribute).array, k * 3);
    nrm.set((q.attributes.normal as T3.BufferAttribute).array, k * 3);
    paneIds?.fill(part, k, k + count);
    k += count;
    q.dispose();
  });
  const mg = new T3.BufferGeometry();
  mg.setAttribute('position', new T3.BufferAttribute(pos, 3));
  mg.setAttribute('normal', new T3.BufferAttribute(nrm, 3));
  if (paneIds) mg.setAttribute('winPane', new T3.BufferAttribute(paneIds, 1));
  mg.computeBoundingSphere();
  mg.userData.merged = true; // hoort bij precies één model (zie disposeMerged)
  for (const o of parts) g.remove(o);
  const m = new T3.Mesh(mg, material);
  // Ramen, glas en gloeiende stukjes liggen plat op of in de muur: hun schaduw valt toch in die van de muur.
  // (Een los zwevend gloeiend deel, zoals een lichtbol, verliest zo ook zijn kleine schaduw: dat nemen we aan.)
  m.castShadow =
    parts.some(o => o.castShadow) && material !== WIN && material !== GLASS && !isGlowing(material);
  m.receiveShadow = parts.some(o => o.receiveShadow);
  g.add(m);
}

/**
 * Hetzelfde voor een figuurtje (dorpeling, soldaat, vijand): per bewegend deel (romp, arm, been, gereedschap)
 * worden de vaste stukjes één mesh. Een poppetje van een stuk of twaalf losse blokjes wordt zo vijf of zes
 * stukken: veel minder werk voor de grafische kaart als er honderden figuren rondlopen.
 * Delen die apart moeten blijven (met een naam, met userData zoals een rotor, of onzichtbaar zoals de vracht
 * die een dorpeling draagt) blijven los.
 */
export function mergeFigure(root: T3.Object3D): void {
  flattenLooseGroups(root);
  const groups: T3.Object3D[] = [];
  root.traverse(o => {
    if (!isMesh(o)) groups.push(o);
  });
  for (const g of groups) {
    const parts = (g.children as SolidMesh[]).filter(
      o =>
        o.isMesh &&
        o.visible &&
        !o.name &&
        !!o.material.userData &&
        !!o.material.userData.vc &&
        Object.keys(o.userData).length === 0,
    );
    mergeParts(g, parts, false);
  }
}

/*
 * Een groepje dat alleen vaste blokjes bij elkaar houdt (zoals het gereedschap in een hand) en waar verder
 * niets naar verwijst, lossen we op in zijn ouder: de blokjes krijgen meteen de goede plek. Zo kan
 * mergeFigure ze samenvoegen met de arm die ze vasthoudt. Groepjes waar wel iets naar verwijst (armen, benen,
 * de rotor van een drone: via userData) of met een naam blijven bestaan, want die bewegen.
 */
function flattenLooseGroups(root: T3.Object3D): void {
  const used = new Set<unknown>();
  root.traverse(o => {
    for (const v of Object.values(o.userData)) {
      used.add(v);
      // (bijv. userData.limbs = { lL, lR, aL, aR })
      if (v && typeof v === 'object' && !(v as T3.Object3D).isObject3D)
        for (const w of Object.values(v)) used.add(w);
    }
  });
  const loose: T3.Object3D[] = [];
  root.traverse(o => {
    if (
      o !== root &&
      !isMesh(o) &&
      o.type === 'Group' &&
      !o.name &&
      !used.has(o) &&
      Object.keys(o.userData).length === 0 &&
      o.children.length > 0 &&
      o.children.every(c => isMesh(c) && c.children.length === 0) &&
      o.parent
    )
      loose.push(o);
  });
  for (const g of loose) {
    const parent = g.parent!; // (zo gevonden: elk los groepje heeft een ouder)
    g.updateMatrix();
    for (const c of [...g.children]) {
      c.updateMatrix();
      c.matrix.premultiply(g.matrix);
      c.matrix.decompose(c.position, c.quaternion, c.scale);
      parent.add(c);
    }
    parent.remove(g);
  }
}

/**
 * Plak deze delen van groep g samen tot één mesh met kleuren per hoekpunt. Met `shade` worden muren onderaan
 * wat donkerder (voor gebouwen); figuurtjes houden hun eigen kleuren.
 */
function mergeParts(g: T3.Object3D, parts: SolidMesh[], shade: boolean): void {
  if (parts.length < 2) return;
  // Kleine dingen (een kozijn, bloemen, koopwaar) werpen geen schaduw. Ze komen achteraan in de vorm: dan kan de
  // videokaart ze bij het tekenen van de schaduwen in één keer overslaan
  const inShadow = (o: SolidMesh) => (o.castShadow ? 0 : 1);
  parts = [...parts].sort((a, b) => inShadow(a) - inShadow(b));
  const mg = bakeColours(
    parts.map(o => {
      o.updateMatrix();
      return [o, o.matrix];
    }),
    shade,
    // Elk gebouw een eigen, net iets andere tint (zie makeBuilding in models.ts)
    typeof g.userData.seed === 'number' ? g.userData.seed : undefined,
  );
  for (const o of parts) g.remove(o);
  const m = new T3.Mesh(mg, shade ? VCMAT_B : VCMAT);
  m.castShadow = shade || parts.some(o => o.castShadow);
  m.receiveShadow = shade || parts.some(o => o.receiveShadow);
  if (shade && parts.some(o => !o.castShadow)) skipInShadow(m, parts);
  g.add(m);
}
/** Teken in de schaduw alleen het eerste stuk van de vorm: de delen die zelf een schaduw werpen. */
function skipInShadow(m: T3.Mesh, parts: readonly SolidMesh[]): void {
  let points = 0;
  for (const o of parts)
    if (o.castShadow) points += o.geometry.index?.count ?? o.geometry.attributes.position.count;
  m.geometry.userData.shadowPoints = points;
  m.geometry.setDrawRange(0, points);
  m.onBeforeRender = drawWhole;
  m.onAfterRender = drawShadowPart;
}
// three.js tekent eerst alle schaduwen en dan pas het beeld zelf. Vlak voor het beeld gaat de vorm even helemaal open
const drawWhole: T3.Mesh['onBeforeRender'] = (_renderer, _scene, _camera, geometry) =>
  geometry.setDrawRange(0, Infinity);
const drawShadowPart: T3.Mesh['onAfterRender'] = (_renderer, _scene, _camera, geometry) =>
  geometry.setDrawRange(0, geometry.userData.shadowPoints as number);

/**
 * Het hele figuur als één vast beeldje, in de houding waarin het nu staat (armen en benen bewegen dan niet
 * meer). Voor ver uitgezoomd: dan is een figuur maar een paar pixels hoog. Alleen de zichtbare stukken met
 * een gewoon materiaal doen mee. Geeft null als er niets samen te voegen valt.
 */
export function mergeWhole(root: T3.Object3D): T3.Mesh | null {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(),
    items: [SolidMesh, T3.Matrix4][] = [];
  const walk = (o: T3.Object3D) => {
    if (!o.visible) return;
    const m = o as SolidMesh;
    if (m.isMesh && m.material.userData && m.material.userData.vc)
      items.push([m, toRoot.clone().multiply(m.matrixWorld)]);
    for (const c of o.children) walk(c);
  };
  for (const c of root.children) walk(c);
  if (items.length < 2) return null;
  const mesh = new T3.Mesh(bakeColours(items, false), VCMAT);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Een stuk is een "blok" voor de contactschaduw als het niet flinterdun is (geen dakpan, kozijn of latje)
const SOLID_VOLUME = 0.003,
  TOUCH = 0.03; // zo dicht bij een ander blok telt een hoekpunt als "in de hoek"
const tmpBox = new T3.Box3(),
  tmpV3 = new T3.Vector3();
// Een vast toevalsgetal (0..1) bij een gebouw (seed) en een nummer, altijd hetzelfde
const hash01 = (seed: number, n: number) => hash2(seed, n, 7);
/** Een tint als verhouding voor rood, groen en blauw (1 = de gewone kleur). */
type Tint = [number, number, number];
const NO_TINT: Tint = [1, 1, 1];
/**
 * Leien, dakpannen, riet, baksteen en pleister in een paar tinten. Elk gebouw krijgt per soort één tint (vast bij
 * zijn nummer), zodat een rij huizen er niet gekopieerd uitziet. De verschillen zijn klein en grijzig: het blijft
 * hetzelfde dorp. Kleuren die iets betekenen (het dak van de kazerne, de legerkleur, de ondergrond) doen niet mee.
 */
const PALETTE: { base: string; tints: Tint[] }[] = [
  // leien: grijs, donker antraciet, lichter en warmer grijs, een zweem paars
  {
    base: PAINT.slate,
    tints: [
      [1, 1, 1],
      [0.84, 0.85, 0.87],
      [1.14, 1.11, 1.05],
      [1.02, 0.95, 0.97],
    ],
  },
  // dakpannen: terracotta, dieper rood, oranjer, bruiner, verbleekt
  {
    base: PAINT.tile,
    tints: [
      [1, 1, 1],
      [0.86, 0.8, 0.8],
      [1.06, 1.12, 1.08],
      [0.86, 0.9, 0.92],
      [1.1, 1.12, 1.12],
    ],
  },
  // riet: verweerd strogeel, grijsbruin, vers
  {
    base: PAINT.thatch,
    tints: [
      [1, 1, 1],
      [0.82, 0.84, 0.9],
      [1.08, 1.07, 1.0],
    ],
  },
  // baksteen: rood, donker paarsbruin, oranjer, geelbruin
  {
    base: PAINT.brick,
    tints: [
      [1, 1, 1],
      [0.83, 0.8, 0.84],
      [1.08, 1.1, 1.04],
      [1.1, 1.3, 1.24],
    ],
  },
  // pleister: kalkwit, crème, koeler wit, oker
  {
    base: PAINT.plaster,
    tints: [
      [1, 1, 1],
      [1.0, 0.95, 0.88],
      [0.95, 0.97, 1.0],
      [0.97, 0.87, 0.74],
    ],
  },
];
// Welke kleur (als hex, zonder #) bij welke soort hoort: de basiskleur en de donkere en lichte randjes ervan
let paletteFamilies: Map<string, number> | null = null;
function paletteFamily(c: T3.Color): number | undefined {
  if (!paletteFamilies) {
    const families = new Map<string, number>();
    PALETTE.forEach((f, i) => {
      for (const hex of [f.base, darker(f.base), lighter(f.base)]) families.set(hex.slice(1), i);
    });
    paletteFamilies = families;
  }
  return paletteFamilies.get(c.getHexString());
}
// Bolle en grillige vormen (keien, kruinen, bollen): daar hoort geen patroon van stenen of planken op
const LUMPY_SHAPES = new Set(['IcosahedronGeometry', 'DodecahedronGeometry', 'OctahedronGeometry']);
const hex2 = (v: number) =>
  Math.round(Math.min(1, Math.max(0, v)) * 255)
    .toString(16)
    .padStart(2, '0');
/**
 * Het soort oppervlak en het echte materiaal van één deel: uit zijn kleur (zie util/surfacekind.ts), bijgestuurd door
 * zijn vorm. Een kei krijgt geen stenen of planken, en dun hout is een balk in plaats van een wand van planken.
 * `shape` is de vorm zoals gemaakt, `placed` dezelfde vorm op zijn plek (voor de maten).
 */
function surfaceOfPart(c: T3.Color, shape: T3.BufferGeometry, placed: T3.BufferGeometry): Surface {
  const look = describeHex(hex2(c.r) + hex2(c.g) + hex2(c.b));
  // Veel losse latjes aan elkaar (een hek, een ladder): houtnerf, maar geen naden van een plankenwand
  if (shape.userData.small && look.kind === SURFACE.wood) return { kind: SURFACE.plain, material: 'balk' };
  if (LUMPY_SHAPES.has(shape.type)) {
    // Een gladde bol (fijnheid 1 of meer) is een koepel: die houdt zijn eigen materiaal
    const smooth = ((shape as T3.IcosahedronGeometry).parameters?.detail ?? 0) > 0;
    if (look.kind === SURFACE.metal || smooth) return look;
    return { kind: SURFACE.plain, material: look.kind === SURFACE.masonry ? 'rots' : null };
  }
  if (look.kind !== SURFACE.wood) return look;
  if (!placed.boundingBox) placed.computeBoundingBox();
  const size = placed.boundingBox!.getSize(tmpV3); // (net uitgerekend)
  const kind = woodShape(size.x, size.z, size.y);
  if (kind === SURFACE.plain) return { kind, material: 'aarde' };
  return { kind, material: kind === SURFACE.wood ? look.material : 'balk' };
}
// Hout heeft een nerf: die moet langs de balk lopen
const WITH_GRAIN = new Set<MaterialName | null>(['planken', 'balk']);
/**
 * Vult voor één deel per hoekpunt vier getallen in: de plek op het plaatje van het materiaal (opzij en omhoog), de
 * laag van dat materiaal op de videokaart, en het soort patroon voor als de plaatjes er (nog) niet zijn.
 */
function bakeSurface(
  out: Float32Array,
  start: number,
  mesh: SolidMesh,
  matrix: T3.Matrix4,
  placed: T3.BufferGeometry,
  seed: number,
): void {
  const sway = mesh.geometry.getAttribute('sway') as T3.BufferAttribute | undefined;
  if (sway) {
    // Doek: hoe los elk punt hangt, en of het een vlag (-1) of een vaandel (-2) is; geen plaatje (zie cloth.ts)
    for (let i = 0; i < sway.count; i++)
      out.set([sway.getX(i), 0, NO_LAYER - sway.getY(i), SURFACE.cloth], (start + i) * 4);
    return;
  }
  const { kind, material } = surfaceOfPart(mesh.material.color, mesh.geometry, placed);
  const layer = material ? LAYER[material] : NO_LAYER,
    tiles = material ? MATERIALS[layer].tiles : 1,
    grain = WITH_GRAIN.has(material);
  const spots = unfold(mesh.geometry, matrix, placed, grain);
  // Elk gebouw begint op een andere plek in het plaatje, en elke balk ook: anders zie je steeds dezelfde steen of knoest
  const e = matrix.elements,
    shiftX = hash01(seed, 60) + (grain ? hash2(e[12] * 57 + seed, e[13] * 91 + e[14] * 33, 5) * 7 : 0),
    shiftY = grain ? hash2(e[14] * 71 + seed, e[13] * 37 + e[12] * 13, 6) * 7 : 0;
  for (let i = 0; i < spots.length / 2; i++) {
    const t = (start + i) * 4;
    out[t] = spots[i * 2] / tiles + shiftX;
    out[t + 1] = spots[i * 2 + 1] / tiles + shiftY;
    out[t + 2] = layer;
    out[t + 3] = kind;
  }
}
/**
 * Eén vorm met kleuren per hoekpunt uit losse delen, elk met zijn eigen plaatsing (matrix). Met `shade`
 * (gebouwen) worden muren onderaan wat donkerder en krijgen hoekpunten die tegen een ander blok aan liggen
 * (de voet van een muur op de vloer, de muur onder een dak) een zacht schaduwtje: zo komen de onderdelen
 * los van elkaar, zonder dat het de grafische kaart iets kost. `seed` geeft het gebouw een eigen tint.
 */
function bakeColours(items: [SolidMesh, T3.Matrix4][], shade: boolean, seed?: number): T3.BufferGeometry {
  let n = 0;
  const gs = items.map(([o, matrix]): [T3.BufferGeometry, T3.Color] => {
    const q = placedCopy(o.geometry, matrix);
    n += q.attributes.position.count;
    return [q, o.material.color];
  });
  // De blokken waar andere delen tegenaan kunnen liggen, iets ruimer genomen
  const blocks: T3.Box3[] = [];
  if (shade)
    for (const [q] of gs) {
      q.computeBoundingBox();
      const b = q.boundingBox!; // (net uitgerekend)
      const s = b.getSize(tmpV3);
      blocks.push(
        s.x * s.y * s.z >= SOLID_VOLUME ? b.clone().expandByScalar(TOUCH) : tmpBox.makeEmpty().clone(),
      );
    }
  // De eigen tint: rood, groen en blauw elk een paar procent anders
  let tr = 1,
    tg = 1,
    tb = 1;
  if (seed != null) {
    tr = 1 + (hash01(seed, 1) - 0.5) * 0.09;
    tg = 1 + (hash01(seed, 2) - 0.5) * 0.07;
    tb = 1 + (hash01(seed, 3) - 0.5) * 0.09;
  }
  // Per soort dak en muur de tint van dit gebouw (zie PALETTE); zonder seed (pictogram, voorbeeld) niet
  const tints =
    seed == null ? null : PALETTE.map((f, i) => f.tints[Math.floor(hash01(seed, 30 + i) * f.tints.length)]);
  const pos = new Float32Array(n * 3),
    nrm = new Float32Array(n * 3),
    col = new Float32Array(n * 3),
    // Het oppervlak per hoekpunt (alleen gebouwen: figuren hebben geen patroon), zie bakeSurface
    surf = shade ? new Float32Array(n * 4) : null;
  let k = 0;
  gs.forEach(([q, c], part) => {
    const cnt = q.attributes.position.count,
      p = (q.attributes.position as T3.BufferAttribute).array,
      // Sommige vormen (blad, bloemen) hebben zelf lichte en donkere plekken, zie joined.ts
      shades = q.getAttribute('shade') as T3.BufferAttribute | undefined;
    const family = tints ? paletteFamily(c) : undefined,
      tint = family == null || !tints ? NO_TINT : tints[family];
    pos.set(p, k * 3);
    nrm.set((q.attributes.normal as T3.BufferAttribute).array, k * 3);
    if (surf) bakeSurface(surf, k, items[part][0], items[part][1], q, seed ?? 0);
    for (let i = 0; i < cnt; i += 3) {
      // Per driehoek: liggende vlakken (vloeren, platen, daken) houden hun volle kleur
      const flat =
        !shade ||
        (Math.abs(p[i * 3 + 1] - p[i * 3 + 4]) < 1e-4 && Math.abs(p[i * 3 + 1] - p[i * 3 + 7]) < 1e-4);
      for (let j = i; j < i + 3 && j < cnt; j++) {
        // Muren worden onderaan wat donkerder, zoals in het echt (minder licht bij de grond)
        const y = p[j * 3 + 1];
        let f = flat ? 1 : 0.76 + 0.24 * smooth01(y / 0.5);
        if (shade) {
          tmpV3.set(p[j * 3], y, p[j * 3 + 2]);
          let touching = 0;
          for (let b = 0; b < blocks.length && touching < 2; b++)
            if (b !== part && blocks[b].containsPoint(tmpV3)) touching++;
          f *= touching === 0 ? 1 : touching === 1 ? 0.84 : 0.74;
        }
        if (shades) f *= shades.getX(j);
        col[(k + j) * 3] = c.r * f * tr * tint[0];
        col[(k + j) * 3 + 1] = c.g * f * tg * tint[1];
        col[(k + j) * 3 + 2] = c.b * f * tb * tint[2];
      }
    }
    k += cnt;
    q.dispose();
  });
  const mg = new T3.BufferGeometry();
  mg.setAttribute('position', new T3.BufferAttribute(pos, 3));
  mg.setAttribute('normal', new T3.BufferAttribute(nrm, 3));
  mg.setAttribute('color', new T3.BufferAttribute(col, 3));
  if (surf) mg.setAttribute('surf', new T3.BufferAttribute(surf, 4));
  mg.computeBoundingSphere();
  // Deze vorm hoort bij precies één model: weg ermee als het model weggaat (zie disposeMerged)
  mg.userData.merged = true;
  return mg;
}

/**
 * Een model gaat voorgoed uit beeld: geef de samengevoegde vormen vrij op de grafische kaart. (Gedeelde
 * vormen, zoals het blokje GB, blijven staan: die gebruikt de rest van de wereld ook.)
 */
export function disposeMerged(root: T3.Object3D): void {
  root.traverse(o => {
    if (isMesh(o) && o.geometry.userData.merged) {
      o.geometry.dispose();
      const hull = o.geometry.userData.hull as T3.BufferGeometry | undefined;
      if (hull) hull.dispose();
    }
  });
}

/**
 * De "schil" van een vorm voor de omlijning (zie render/outline.ts): dezelfde vorm, maar met afgeronde
 * normalen (het gemiddelde op elke hoek). Langs die normalen iets naar buiten duwen blaast de vorm netjes op,
 * ook op de hoeken van een blok. Wordt per vorm één keer gemaakt en bewaard.
 */
export function hullGeometry(geo: T3.BufferGeometry): T3.BufferGeometry {
  const cached = geo.userData.hull as T3.BufferGeometry | undefined;
  if (cached) return cached;
  const src = geo.index ? geo.toNonIndexed() : geo;
  const p = (src.attributes.position as T3.BufferAttribute).array,
    cnt = src.attributes.position.count;
  // Hoekpunten op (vrijwel) dezelfde plek krijgen één gedeelde normaal
  const key = (i: number) =>
    Math.round(p[i * 3] * 2000) +
    ',' +
    Math.round(p[i * 3 + 1] * 2000) +
    ',' +
    Math.round(p[i * 3 + 2] * 2000);
  const sum = new Map<string, [number, number, number]>(),
    keys: string[] = new Array(cnt);
  const a = new T3.Vector3(),
    b = new T3.Vector3(),
    c = new T3.Vector3();
  for (let i = 0; i < cnt; i += 3) {
    a.fromArray(p, i * 3);
    b.fromArray(p, i * 3 + 3);
    c.fromArray(p, i * 3 + 6);
    c.sub(b).cross(a.sub(b)).normalize(); // de normaal van deze driehoek
    for (let j = i; j < i + 3; j++) {
      const k = (keys[j] = key(j));
      const s = sum.get(k) || [0, 0, 0];
      s[0] += c.x;
      s[1] += c.y;
      s[2] += c.z;
      sum.set(k, s);
    }
  }
  const nrm = new Float32Array(cnt * 3);
  for (let j = 0; j < cnt; j++) {
    const s = sum.get(keys[j])!; // (zojuist voor elk hoekpunt gezet)
    a.set(s[0], s[1], s[2]).normalize();
    nrm[j * 3] = a.x;
    nrm[j * 3 + 1] = a.y;
    nrm[j * 3 + 2] = a.z;
  }
  const hull = new T3.BufferGeometry();
  hull.setAttribute(
    'position',
    new T3.BufferAttribute(p instanceof Float32Array ? p : new Float32Array(p), 3),
  );
  hull.setAttribute('normal', new T3.BufferAttribute(nrm, 3));
  hull.boundingSphere = geo.boundingSphere ? geo.boundingSphere.clone() : null;
  if (!hull.boundingSphere) hull.computeBoundingSphere();
  if (src !== geo) src.dispose();
  geo.userData.hull = hull;
  return hull;
}
export const M_ = (c: Paint): T3.Material => (typeof c === 'string' ? mat(c) : c);
export const WIN = new T3.MeshStandardMaterial({
  color: '#36424c',
  roughness: 0.4,
  metalness: 0.2,
  emissive: new T3.Color('#ffc46b'),
  emissiveIntensity: 0,
});
export const GLOWM = new T3.MeshStandardMaterial({
  color: '#5a2a10',
  emissive: new T3.Color('#ff8a2a'),
  emissiveIntensity: 1.4,
});
export const CYANM = new T3.MeshStandardMaterial({
  color: '#123c40',
  emissive: new T3.Color('#38e6e8'),
  emissiveIntensity: 1.2,
});
export const TEAM = '#2f6fd6',
  TEAMD = '#204c96',
  FOE = '#b8352c';
/**
 * De kleur van vlaggen en banieren op gebouwen (team; voor een rivaal zet render/rivals3d.ts hem even op zijn
 * kleur) en van vijanden (foe). Met de kleurenblindvriendelijke stand worden vijanden oranje in plaats van
 * rood: rood en groen (bos, gras) zijn voor veel mensen lastig uit elkaar te houden, oranje en blauw niet.
 * `version` telt mee in de sleutel van elk figuur, zodat ze bij het omzetten opnieuw gemaakt worden.
 */
export const paint = { team: TEAM, foe: FOE, foeBright: '#ff4a3a', version: 0, mark: false };
/**
 * Maak iets in de kleur van een speler (`colour`), met op elk gebouw een vaandel erbij (paint.mark). Zonder kleur, als je
 * alleen speelt, blijft alles zoals het is.
 */
export function withTeamColour<T>(colour: string | null, make: () => T): T {
  if (!colour) return make();
  const before = paint.team;
  paint.team = colour;
  paint.mark = true;
  try {
    return make();
  } finally {
    paint.team = before;
    paint.mark = false;
  }
}
export function setColorBlind(on: boolean): void {
  paint.foe = on ? '#d8821e' : FOE;
  paint.foeBright = on ? '#ffb13a' : '#ff4a3a';
  paint.version++;
}
export const GB = new T3.BoxGeometry(1, 1, 1);
GB.translate(0, 0.5, 0);
const GC: Record<string, T3.BufferGeometry> = {};
/** Vanaf zoveel zijden is een cilinder of kegel "rond" bedoeld; met minder is het een balk, paal of piramide. */
const ROUND_FROM = 8;
/** Zoveel zijden krijgt een ronde vorm van dichtbij minstens: dan zie je geen hoeken meer aan de rand. */
const ROUND_SIDES = 16;
/** En van ver hooguit zoveel: een stad heeft al gauw duizenden ronde palen, tonnen en schoorstenen. */
const ROUND_FAR = 9;
/** Een hoekige vorm: elk vlakje krijgt zijn eigen richting, zodat het licht per vlak anders valt. */
function faceted(g: T3.BufferGeometry): T3.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeVertexNormals();
  if (flat !== g) g.dispose();
  return flat;
}
/**
 * Een cilinder (of kegel als rt 0 is) van 1 hoog, met `s` zijden. Ronde vormen (8 zijden of meer) worden glad
 * belicht en krijgen van dichtbij extra zijden: zo is een toren of ton echt rond in plaats van achtkantig. De
 * hoekpunten van de oude vorm blijven op hun plek (we verdubbelen), dus wat ertegenaan gebouwd is, past nog.
 */
export function gCyl(rt: number, rb: number, s: number, th?: number): T3.BufferGeometry {
  const round = s >= ROUND_FROM;
  let sides = s;
  if (round && detail) while (sides < ROUND_SIDES) sides *= 2;
  else if (round) sides = Math.min(s, ROUND_FAR); // van ver zie je het verschil niet
  const k = rt + '_' + rb + '_' + sides + '_' + (th || 0);
  if (GC[k]) return GC[k];
  const g = new T3.CylinderGeometry(rt, rb, 1, sides, 1, false, 0, th || TAU);
  g.translate(0, 0.5, 0);
  return (GC[k] = round ? g : faceted(g));
}
/** Een bol uit driehoekjes. Fijnheid 0 is hoekig (een kei, een kruin); vanaf 1 is hij rond en glad belicht. */
export function gIco(d: number): T3.BufferGeometry {
  const k = 'i' + d;
  if (GC[k]) return GC[k];
  return (GC[k] = new T3.IcosahedronGeometry(1, d));
}
export function gDod(): T3.BufferGeometry {
  return GC.dod || (GC.dod = new T3.DodecahedronGeometry(1, 0));
}
export function gOct(): T3.BufferGeometry {
  return GC.oct || (GC.oct = new T3.OctahedronGeometry(1, 0));
}
/** Een hoekpunt in 3D: [x, y, z]. */
type Vec3 = [number, number, number];
/** Een liggend prisma van 1 bij 1 bij 1 met de nok in de lengte (x): de vorm van een eenvoudig zadeldak. */
export const GPRISM = (() => {
  const g = new T3.BufferGeometry(),
    v: number[] = [],
    P = (x: number, y: number, z: number) => v.push(x, y, z);
  const a: Vec3 = [-0.5, 0, -0.5],
    b: Vec3 = [-0.5, 0, 0.5],
    c: Vec3 = [-0.5, 1, 0],
    d: Vec3 = [0.5, 0, -0.5],
    e: Vec3 = [0.5, 0, 0.5],
    f: Vec3 = [0.5, 1, 0];
  const T = (p: Vec3, q: Vec3, r: Vec3) => {
    P(...p);
    P(...q);
    P(...r);
  };
  T(a, b, c);
  T(d, f, e);
  T(b, e, f);
  T(b, f, c);
  T(a, c, f);
  T(a, f, d);
  T(a, d, e);
  T(a, e, b);
  g.setAttribute('position', new T3.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
})();
/** Een piramide van 1 bij 1 bij 1: een spits of schilddak. */
export const GPYR = (() => {
  const g = new T3.ConeGeometry(Math.SQRT1_2, 1, 4);
  g.rotateY(Math.PI / 4);
  g.translate(0, 0.5, 0);
  return faceted(g);
})();
export function mk(
  geo: T3.BufferGeometry,
  m: T3.Material,
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  ry?: number,
): T3.Mesh {
  const o = new T3.Mesh(geo, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  if (ry) o.rotation.y = ry;
  o.castShadow = true;
  o.receiveShadow = true;
  g.add(o);
  return o;
}
export function bx(g: T3.Object3D, w: number, h: number, d: number, c: Paint, x = 0, y = 0, z = 0, ry = 0) {
  const o = mk(GB, M_(c), g, x, y, z, w, h, d, ry);
  // Een echte muur (groot genoeg, in een muurkleur) krijgt een plint en hoekstenen
  if (detail && typeof c === 'string' && WALLS.has(c) && h >= 0.3 && w >= 0.35 && d >= 0.35)
    wallTrim(g, w, h, d, c, x, y, z, ry);
  return o;
}
/**
 * De vorm van een blok met afgeronde staande hoeken, 1 breed, hoog en diep. De zijkant is glad belicht, zodat
 * het licht zacht om de hoek loopt; boven en onder is hij plat. Met `lying` ligt hij op zijn kant (as naar voren).
 */
function roundedBlock(lying: boolean): T3.BufferGeometry {
  const CORNER = 0.42; // hoe ver de hoek is afgerond (0,5 zou een cilinder zijn)
  const STEPS = 3; // stukjes per hoek
  // De omtrek, tegen de klok in van boven gezien: per hoek een kwart cirkel
  const rim: { x: number; z: number; nx: number; nz: number }[] = [];
  for (let corner = 0; corner < 4; corner++) {
    const cx = (corner === 0 || corner === 3 ? 1 : -1) * (0.5 - CORNER);
    const cz = (corner < 2 ? 1 : -1) * (0.5 - CORNER);
    for (let i = 0; i <= STEPS; i++) {
      const angle = (corner + i / STEPS) * (Math.PI / 2);
      const nx = Math.cos(angle);
      const nz = Math.sin(angle);
      rim.push({ x: cx + nx * CORNER, z: cz + nz * CORNER, nx, nz });
    }
  }
  const spots: number[] = [];
  const normals: number[] = [];
  const point = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    spots.push(x, y, z);
    normals.push(nx, ny, nz);
  };
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i];
    const b = rim[(i + 1) % rim.length];
    // De zijkant: twee driehoeken per stukje omtrek
    point(a.x, -0.5, a.z, a.nx, 0, a.nz);
    point(a.x, 0.5, a.z, a.nx, 0, a.nz);
    point(b.x, 0.5, b.z, b.nx, 0, b.nz);
    point(a.x, -0.5, a.z, a.nx, 0, a.nz);
    point(b.x, 0.5, b.z, b.nx, 0, b.nz);
    point(b.x, -0.5, b.z, b.nx, 0, b.nz);
    // Boven- en onderkant: een waaier vanuit het midden
    point(0, 0.5, 0, 0, 1, 0);
    point(b.x, 0.5, b.z, 0, 1, 0);
    point(a.x, 0.5, a.z, 0, 1, 0);
    point(0, -0.5, 0, 0, -1, 0);
    point(a.x, -0.5, a.z, 0, -1, 0);
    point(b.x, -0.5, b.z, 0, -1, 0);
  }
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(spots, 3));
  g.setAttribute('normal', new T3.Float32BufferAttribute(normals, 3));
  if (lying) g.rotateX(Math.PI / 2);
  g.translate(0, 0.5, 0);
  return g;
}
const ROUNDED_UP = roundedBlock(false);
const ROUNDED_LYING = roundedBlock(true);
/**
 * Een blok met afgeronde hoeken: voor lijven, armen en benen. Hij is even groot als een gewoon blok (bx), dus
 * kleren en riemen eromheen blijven passen. Van ver weg (zonder detail) is het gewoon een blok.
 */
export function roundBx(
  g: T3.Object3D,
  w: number,
  h: number,
  d: number,
  c: Paint,
  x = 0,
  y = 0,
  z = 0,
  lying = false,
) {
  const shape = detail ? (lying ? ROUNDED_LYING : ROUNDED_UP) : GB;
  return mk(shape, M_(c), g, x, y, z, w, h, d);
}
// Muurkleuren: alleen deze blokken zijn muren (en geen tonnen, kisten of schoorstenen)
const WALLS = new Set<string>([
  PAINT.plaster,
  PAINT.brick,
  PAINT.stone,
  PAINT.stoned,
  PAINT.ashlar,
  PAINT.concrete,
  PAINT.clay,
  PAINT.white,
  PAINT.wood,
]);
const STONEY = new Set<string>([
  PAINT.plaster,
  PAINT.brick,
  PAINT.stone,
  PAINT.stoned,
  PAINT.clay,
  PAINT.white,
]);
// Plint (donker, iets breder) onderaan, en op steen en pleister lichte hoekstenen op de vier hoeken
function wallTrim(
  g: T3.Object3D,
  w: number,
  h: number,
  d: number,
  c: string,
  x: number,
  y: number,
  z: number,
  ry: number,
) {
  mk(GB, mat(darker(c)), g, x, y, z, w + 0.03, 0.05, d + 0.03, ry);
  if (!STONEY.has(c)) return;
  const light = mat(lighter(c)),
    cs = Math.cos(ry),
    sn = Math.sin(ry);
  for (const [ox, oz] of [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ])
    mk(GB, light, g, x + ox * cs + oz * sn, y + 0.05, z - ox * sn + oz * cs, 0.045, h - 0.05, 0.045, ry);
}
/**
 * Wat spullen op de vrije hoeken van het erf: bij huizen een struik of een bankje, bij werkplaatsen kisten en
 * tonnen, bij het leger een wapenrek of een kist. Alleen waar nog niets staat, hoogstens twee.
 */
export function props(g: T3.Object3D, size: number, cat: string, seed: number) {
  if (!detail || size < 2) return;
  const taken = g.children.filter(isMesh).map(o => new T3.Box3().setFromObject(o));
  const half = size * 0.5 - 0.24;
  const corners: [number, number][] = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ];
  let placed = 0;
  for (let i = 0; i < 4 && placed < 2; i++) {
    const [x, z] = corners[(i + seed) % 4];
    tmpBox.min.set(x - 0.16, 0.05, z - 0.16);
    tmpBox.max.set(x + 0.16, 0.6, z + 0.16);
    if (taken.some(b => b.intersectsBox(tmpBox))) continue;
    const pick = hash01(seed, 10 + i);
    if (cat === 'home') {
      if (pick < 0.5) {
        bush(g, 0.15, x, 0.13, z);
      } else {
        bench(g, x, 0, z, 0.4);
      }
    } else if (cat === 'eco') {
      if (pick < 0.5) {
        crate(g, x, 0.03, z, 0.2, 0.3);
      } else {
        barrel(g, x, 0.03, z, 0.26);
      }
    } else if (pick < 0.5) {
      crate(g, x, 0.03, z, 0.18, 0.3);
    } else weaponRack(g, x, z, 0.2);
    placed++;
  }
}
export const cy = (
  g: T3.Object3D,
  r: number,
  h: number,
  c: Paint,
  x = 0,
  y = 0,
  z = 0,
  seg = 10,
  rt?: number,
) => mk(gCyl(rt ?? r, r, seg), M_(c), g, x, y, z, 1, h, 1);
/**
 * Een bol. Fijnheid 0 blijft hoekig: dat zijn keien, kruinen en klonten. Een bol die rond bedoeld is (1 of
 * meer) maken we van dichtbij een stap fijner, zodat je aan de rand geen hoeken meer ziet; heel kleine
 * bolletjes niet: daar zie je het verschil niet.
 */
export const sp = (g: T3.Object3D, r: number, c: Paint, x = 0, y = 0, z = 0, d = 0, sy = 1) =>
  mk(gIco(detail && d === 1 && r >= 0.06 ? 2 : d), M_(c), g, x, y, z, r, r * sy, r);
const DARKER: Record<string, string> = {};
// (een donkere plint of lichte hoeksteen is van hetzelfde materiaal als de muur: zie sameSurfaceAs)
function tintOf(cache: Record<string, string>, c: string, make: (colour: T3.Color) => T3.Color): string {
  if (cache[c]) return cache[c];
  const tint = '#' + make(new T3.Color(c)).getHexString();
  if (/^#[0-9a-f]{6}$/i.test(c)) sameSurfaceAs(tint, c);
  return (cache[c] = tint);
}
const WHITE = new T3.Color('#ffffff');
/** Een eigen kleur met het oppervlak van een bekende kleur, zoals groen geverfde golfplaat. */
export function painted(colour: string, like: string): string {
  sameSurfaceAs(colour, like);
  return colour;
}
/** Dezelfde kleur (en hetzelfde materiaal), wat donkerder of lichter: voor een plint, een nok of een hoeksteen. */
export const darker = (c: string) => tintOf(DARKER, c, colour => colour.multiplyScalar(0.8));
const LIGHTER: Record<string, string> = {};
export const lighter = (c: string) => tintOf(LIGHTER, c, colour => colour.lerp(WHITE, 0.22));
export function crenel(g: T3.Object3D, w: number, d: number, y: number, c: Paint, n = 4) {
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + (w * (i + 0.5)) / n;
    bx(g, (w / n) * 0.5, 0.12, 0.08, c, u, y, d / 2 - 0.04);
    bx(g, (w / n) * 0.5, 0.12, 0.08, c, u, y, -d / 2 + 0.04);
    bx(g, 0.08, 0.12, (w / n) * 0.5, c, w / 2 - 0.04, y, u);
    bx(g, 0.08, 0.12, (w / n) * 0.5, c, -w / 2 + 0.04, y, u);
  }
}
export function chim(g: T3.Object3D, x: number, y: number, z: number, h = 0.3, c: Paint = '#7b6a5a') {
  bx(g, 0.11, h, 0.11, c, x, y, z);
  bx(g, 0.14, 0.04, 0.14, '#4a403a', x, y + h, z);
  // Een rand net onder de kap en een pijpje erbovenop
  if (detail) {
    bx(g, 0.125, 0.03, 0.125, typeof c === 'string' ? darker(c) : c, x, y + h - 0.08, z);
    cy(g, 0.035, 0.05, '#3a332e', x, y + h + 0.04, z, 6);
  }
  // Onzichtbaar puntje bovenop: hier komt de rook uit (zie sync.ts)
  const top = new T3.Object3D();
  top.position.set(x, y + h + 0.06, z);
  top.userData.chim = 1;
  g.add(top);
}
/** Soort fabrieksrook: dikke donkere kolenrook, snelle witte stoom of laag beige stof. */
export type StackStyle = 'coal' | 'steam' | 'dust';
// Onzichtbaar puntje bovenop een fabrieksschoorsteen: hier komt rook uit, maar alleen zolang de fabriek
// werkt (zie chimneySmoke in sync.ts)
export function stack(g: T3.Object3D, x: number, y: number, z: number, style: StackStyle) {
  const top = new T3.Object3D();
  top.position.set(x, y, z);
  top.userData.chim = style;
  g.add(top);
}
/** De vaste kleuren van de bouwdoos. */
export const C: Record<keyof typeof PAINT, string> = PAINT;
// Daken, ramen en deuren staan in hun eigen bestand, maar horen bij de bouwdoos
export { cn, gr, pr } from './roofs';
export { door, windowAt, wins } from './openings';
export { awning, banner, flagpole, teamBanner } from './cloth';
export { flame } from './flame';
export const GLASS = new T3.MeshStandardMaterial({
  color: '#7ab3cf',
  roughness: 0.15,
  metalness: 0.4,
  emissive: new T3.Color('#ffd79a'),
  emissiveIntensity: 0,
});
// Gedeelde waarden voor de raam-shader (zie setCityNight): welk deel van de ramen aan is, en koel licht
const LIT_SHARE = { value: new T3.Vector2(0, 1) },
  COOL_WINDOWS = { value: 0 };
/**
 * Ramen en glas gaan 's avonds niet allemaal tegelijk aan, maar huis voor huis. Elk raam krijgt een vast
 * toevalsgetal uit de plek van zijn gebouw (de oorsprong van de vorm) en zijn eigen nummer in die vorm. Een
 * huis heeft licht als dat getal onder het deel ligt dat nu aan is; zes op de tien ramen zijn dan verlicht (in de
 * andere kamers is niemand). In een donker huis brandt soms nog één lampje. Na middernacht gaan ze per raam uit.
 */
function windowShader(shader: T3.Shader): void {
  shader.uniforms.uLitShare = LIT_SHARE;
  shader.uniforms.uCool = COOL_WINDOWS;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float winPane;\nvarying vec3 vWinId;')
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
    // Het nummer van de ruit komt uit de vorm zelf (zie mergeSameMaterial) en niet uit de plek op het scherm,
    // anders kan de grens van een vakje dwars door een ruit lopen. Een losse ruit zonder nummer heeft
    // overal dezelfde waarde, dus ook die gaat in zijn geheel aan of uit.
    // (+0.5: het afronden in de pixel-shader blijft zo veilig, ook met kleine rekenfoutjes)
    vWinId = vec3(modelMatrix[3].x * 2.0, modelMatrix[3].z * 2.0, winPane) + 0.5;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vWinId;
      uniform vec2 uLitShare;
      uniform float uCool;
      // Een vast toevalsgetal (0..1) uit drie hele getallen
      float winHash(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec3 id = floor(vWinId);
        float house = winHash(vec3(id.xy, 0.0)), pane = winHash(id + vec3(0.0, 0.0, 7.0));
        float room = fract(pane * 7.13);
        float lit = float(room < (house < uLitShare.x ? 0.6 : uLitShare.x * 0.08)) * float(fract(pane * 31.7) < uLitShare.y);
        // Het ene huis heeft fellere lampen dan het andere, en kaarslicht is oranjer dan een olielamp
        totalEmissiveRadiance *= lit * (0.6 + 0.5 * fract(house * 13.0)) * (0.75 + 0.4 * fract(pane * 5.3));
        totalEmissiveRadiance *= mix(vec3(1.0), vec3(1.0, 0.8, 0.56), fract(house * 29.0));
        // Vanaf de moderne tijd brandt in ongeveer een op de tien ramen koeler licht (tl-buis, televisie)
        float coolLight = float(fract(pane * 3.71) < 0.1) * uCool;
        float grey = dot(totalEmissiveRadiance, vec3(0.2126, 0.7152, 0.0722));
        totalEmissiveRadiance = mix(totalEmissiveRadiance, grey * vec3(0.8, 1.0, 1.3), coolLight * 0.8);
      }`,
    );
}
for (const m of [WIN, GLASS]) {
  reflectSky(m, 1.3);
  m.onBeforeCompile = windowShader;
  // (ramen en glas hebben dezelfde shader-opbouw: ze mogen hetzelfde programma delen)
  m.customProgramCacheKey = () => 'tp-window';
}
// De lampkop van de straatlantaarn en de rode bakens (kamptoren, Eiffeltoren, ogen van vijanden). mat() geeft
// voor dezelfde kleur en opties hetzelfde materiaal terug, dus dit zijn precies die uit models.ts: zo kan
// setCityNight ze 's nachts feller zetten zonder elk model langs te gaan.
export const LAMPM = mat('#fff2c4', { e: '#fff2c4', ei: 0.2 }) as T3.MeshStandardMaterial;
export const BEACONM = mat('#ff4a3a', { e: '#ff4a3a' }) as T3.MeshStandardMaterial;
// Gedeelde waarden voor de lampkoppen: hoe donker het is, hoe fel een brandende kop dan is, en welke
// lampen echt branden (hun vakjes; zie setLitLamps)
// (evenveel als de lichtvlekken in lighting.ts, MAX_GLOWS: elke lamp met een vlek krijgt ook een felle kop;
// twee vakjes per vec4, zodat het maar 48 plekken voor shaderwaarden kost)
const MAX_LIT_LAMPS = 96;
const LAMP_DARK = { value: 0 },
  LAMP_BRIGHT = { value: 0 },
  LIT_LAMP_CELLS = {
    value: Array.from({ length: MAX_LIT_LAMPS / 2 }, () => new T3.Vector4(-1e4, -1e4, -1e4, -1e4)),
  },
  LIT_LAMP_COUNT = { value: 0 };
LAMPM.emissiveIntensity = 1; // (de shader rekent de felheid zelf uit: 0.2 uit, feller als hij brandt)
LAMPM.onBeforeCompile = shader => {
  shader.uniforms.uDark = LAMP_DARK;
  shader.uniforms.uLampBright = LAMP_BRIGHT;
  shader.uniforms.uLitCells = LIT_LAMP_CELLS;
  shader.uniforms.uLitCount = LIT_LAMP_COUNT;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform float uDark;
      uniform vec4 uLitCells[${MAX_LIT_LAMPS / 2}];
      uniform int uLitCount;
      varying float vLampOn;
      float lampHash(vec2 q) {
        vec3 p = fract(q.xyx * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }`,
    )
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      // Het vakje waar de lamp staat (de kop zit midden in zijn vakje), en daarmee zijn eigen moment
      vec2 lampCell = floor((modelMatrix * vec4(transformed, 1.0)).xz);
      vLampOn = clamp((uDark - 0.05 - 0.4 * lampHash(lampCell)) / 0.03, 0.0, 1.0);
      // Alleen een lamp die echt licht geeft (stroom, af, in de lijst van lighting.ts) krijgt een felle kop:
      // anders lijkt een lamp zonder lichtvlek eronder toch te werken
      float lampListed = 0.0;
      for (int i = 0; i < ${MAX_LIT_LAMPS / 2}; i++) {
        if (2 * i >= uLitCount) break;
        vec4 cells = floor(uLitCells[i]);
        if (all(equal(cells.xy, lampCell)) || all(equal(cells.zw, lampCell))) lampListed = 1.0;
      }
      vLampOn *= lampListed;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uLampBright;\nvarying float vLampOn;')
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      // Een brandende kop warm geel-oranje, net als de ramen en de lichtvlek (anders wordt hij spierwit)
      totalEmissiveRadiance *= (0.2 + vLampOn * uLampBright) * mix(vec3(1.0), vec3(1.0, 0.68, 0.32), vLampOn);`,
    );
};
LAMPM.customProgramCacheKey = () => 'tp-lamp';
/** De lampen die nu echt licht geven (de dichtstbijzijnde eerst): alleen hun koppen gloeien. */
export function setLitLamps(lamps: readonly { x: number; y: number }[]): void {
  const count = Math.min(MAX_LIT_LAMPS, lamps.length);
  for (let i = 0; i < count; i++) {
    const cells = LIT_LAMP_CELLS.value[i >> 1],
      x = Math.floor(lamps[i].x),
      y = Math.floor(lamps[i].y);
    if (i % 2 === 0) cells.setX(x).setY(y);
    else cells.setZ(x).setW(y);
  }
  LIT_LAMP_COUNT.value = count;
}
/**
 * Een onzichtbaar groepje met de ramen, het glas en de lampkop op één platte driehoek. In de scène gezet
 * maakt three.js bij het vooraf klaarmaken (compile) ook hun eigen shaders klaar, ook als er nog geen huis of
 * lantaarn staat. Onzichtbaar wordt het nooit getekend, dus het kost verder niets.
 */
export function nightWarmup(): T3.Group {
  const group = new T3.Group();
  group.name = 'nightWarmup';
  group.visible = false;
  const flat = new T3.BufferGeometry();
  flat.setAttribute('position', new T3.Float32BufferAttribute(new Float32Array(9), 3));
  flat.computeVertexNormals();
  for (const m of [WIN, GLASS, LAMPM]) {
    const mesh = new T3.Mesh(flat, m);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}
/**
 * Licht in de stad bij donker (dk: 0 = dag, 0.78 = nacht; clock: uur van de dag; age: tijdperk). Alleen
 * getallen erin, zodat de bouwdoos los blijft van de spelstand.
 */
export function setCityNight(dk: number, clock: number, age: number): void {
  const [evening, night] = litShares(clock);
  LIT_SHARE.value.set(evening, night);
  COOL_WINDOWS.value = age >= 6 ? 1 : 0;
  WIN.emissiveIntensity = GLASS.emissiveIntensity = dk > 0.02 ? 1.3 : 0;
  // Een brandende lampkop: van 0.2 (overdag) tot 1.7 midden in de nacht, elke lamp op zijn eigen moment
  LAMP_DARK.value = dk;
  LAMP_BRIGHT.value = (dk / 0.78) * 1.5;
  BEACONM.emissiveIntensity = 1 + (dk / 0.78) * 0.8;
}
// Gloeiende materialen voor het Sterrentijdperk: paars sterrenmetaal en roze fusie
export const VIOLETM = new T3.MeshStandardMaterial({
  color: '#2a1f4a',
  emissive: new T3.Color('#8a5cff'),
  emissiveIntensity: 0.9,
  flatShading: true,
});
export const PINKM = new T3.MeshStandardMaterial({
  color: '#4a1238',
  emissive: new T3.Color('#ff4fc0'),
  emissiveIntensity: 1.0,
  flatShading: true,
});
// Torus (ring) met cache, voor poorten, reactoren en koepels
export function gTorus(r: number, t: number, rs = 8, ts = 24) {
  const k = 't' + r + '_' + t + '_' + rs + '_' + ts;
  return GC[k] || (GC[k] = new T3.TorusGeometry(r, t, rs, ts));
}
