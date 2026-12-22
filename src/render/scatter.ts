// Kleine dingen op de grond rond de camera: grasplukjes, bloemetjes, steentjes en riet langs het water.
// Alleen dichtbij (verder weg zie je ze toch niet) en alleen op middel/hoog.
import * as T3 from 'three';
import { H, TAU, W } from '../config';
import { G } from '../game/state';
import { hash2, vnoise } from '../util/random';
import { camDist, s2t } from './camera';
import { boulder } from './rocks';
import { WIND } from './wind';
import { S3, VH, VW, cam } from './scene';
import { groundVersion } from './terrainlook';
import { BIOME, TER, biome, bmap, ground, node, road, ter } from '../world/world';
import { settled } from '../game/rivals';
import { SNOW_COVER, WIND_GUST } from './weather';
import { isPaved } from './paving';
import { wearAt, wearVersion } from './wear';

// Ligt er water direct naast deze tegel (boven, onder, links of rechts)?
function nextToWater(x: number, y: number): boolean {
  return (
    (x > 0 && ter[y * W + x - 1] === TER.WATER) ||
    (x < W - 1 && ter[y * W + x + 1] === TER.WATER) ||
    (y > 0 && ter[(y - 1) * W + x] === TER.WATER) ||
    (y < H - 1 && ter[(y + 1) * W + x] === TER.WATER)
  );
}

/** Van hoekpunten en hun kleuren naar een vorm. De normalen wijzen omhoog: zo is het even licht als de grond eronder. */
function flatShape(pos: number[], col: number[]): T3.BufferGeometry {
  const g = new T3.BufferGeometry(),
    up = pos.map((_v, i) => (i % 3 === 1 ? 1 : 0));
  g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new T3.Float32BufferAttribute(up, 3));
  return g;
}
// Een plukje gras: losse, smalle sprieten door elkaar. Onderaan hebben ze de kleur van de grond en bovenaan zijn ze
// lichter, zodat het plukje uit het gras op de grond lijkt te groeien.
function tuftGeometry() {
  const pos: number[] = [],
    col: number[] = [];
  for (let b = 0; b < 10; b++) {
    const a = (b / 10) * TAU + hash2(b, 3, 1) * 1.6,
      far = Math.sqrt(hash2(b, 6, 1)) * 0.075,
      lean = 0.25 + hash2(b, 4, 1) * 0.75,
      h = 0.06 + hash2(b, 5, 1) * 0.1,
      [c, s] = [Math.cos(a), Math.sin(a)],
      [x, z] = [c * far, s * far],
      w = 0.011;
    // Twee hoekpunten onderaan (dwars op de richting) en één punt bovenaan, naar buiten gebogen
    pos.push(x + s * w, 0, z - c * w, x - s * w, 0, z + c * w, x + c * h * lean, h, z + s * h * lean);
    col.push(0.82, 0.84, 0.76, 0.82, 0.84, 0.76, 1.22, 1.2, 1.02);
  }
  return flatShape(pos, col);
}
// Riet: hoge smalle bladeren die bovenaan ombuigen, met een paar bruine sigaren ertussen
function reedGeometry() {
  const pos: number[] = [],
    col: number[] = [],
    corner = (x: number, y: number, z: number, c: readonly number[]) => {
      pos.push(x, y, z);
      col.push(...c);
    };
  const LOW = [0.5, 0.52, 0.42],
    HIGH = [1.05, 1.05, 0.9],
    CIGAR = [0.62, 0.36, 0.26];
  for (let b = 0; b < 8; b++) {
    const a = (b / 8) * TAU + hash2(b, 3, 5) * 0.9,
      far = 0.03 + hash2(b, 4, 5) * 0.09,
      h = 0.3 + hash2(b, 5, 5) * 0.2,
      x = Math.cos(a) * far,
      z = Math.sin(a) * far,
      sx = -Math.sin(a) * 0.011,
      sz = Math.cos(a) * 0.011,
      // De knik zit op tweederde: daarboven hangt het blad naar buiten
      kx = x + Math.cos(a) * 0.03,
      kz = z + Math.sin(a) * 0.03;
    corner(x - sx, 0, z - sz, LOW);
    corner(x + sx, 0, z + sz, LOW);
    corner(kx + sx, h * 0.66, kz + sz, HIGH);
    corner(x - sx, 0, z - sz, LOW);
    corner(kx + sx, h * 0.66, kz + sz, HIGH);
    corner(kx - sx, h * 0.66, kz - sz, HIGH);
    corner(kx - sx, h * 0.66, kz - sz, HIGH);
    corner(kx + sx, h * 0.66, kz + sz, HIGH);
    corner(kx + Math.cos(a) * 0.1, h * 0.92, kz + Math.sin(a) * 0.1, HIGH);
  }
  for (let k = 0; k < 3; k++) {
    const x = (hash2(k, 6, 5) - 0.5) * 0.12,
      z = (hash2(k, 7, 5) - 0.5) * 0.12,
      h = 0.4 + hash2(k, 8, 5) * 0.12,
      cigar = new T3.OctahedronGeometry(1, 0).scale(0.013, 0.05, 0.013).translate(x, h, z),
      at = cigar.attributes.position as T3.BufferAttribute;
    corner(x - 0.004, 0, z, LOW);
    corner(x + 0.004, 0, z, LOW);
    corner(x, h, z, HIGH);
    for (let i = 0; i < at.count; i++) corner(at.getX(i), at.getY(i), at.getZ(i), CIGAR);
  }
  return flatShape(pos, col);
}
// Twee bloemetjes bij elkaar: een ster van zes blaadjes met een geel hartje, een beetje schuin
function flowerGeometry() {
  const pos: number[] = [],
    col: number[] = [];
  for (const [x, y, z, r, tilt] of [
    [0, 0.105, 0, 0.026, 0.25],
    [0.07, 0.08, 0.045, 0.021, -0.3],
  ]) {
    const at = (a: number, far: number, up = 0) => [
      x + Math.cos(a) * far,
      y + up + Math.cos(a) * far * tilt,
      z + Math.sin(a) * far,
    ];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      pos.push(...at(a, 0), ...at(a + 0.42, r), ...at(a - 0.42, r));
      col.push(0.8, 0.8, 0.75, 1, 1, 1, 1, 1, 1);
    }
    pos.push(
      ...at(0, r * 0.36, 0.004),
      ...at(TAU / 3, r * 0.36, 0.004),
      ...at((TAU / 3) * 2, r * 0.36, 0.004),
    );
    for (let k = 0; k < 3; k++) col.push(0.95, 0.66, 0.12);
  }
  return flatShape(pos, col);
}
/** Een steentje: een klein, plat keitje dat half in de grond zit. */
function pebbleGeometry() {
  return boulder(4, 0).scale(0.055, 0.032, 0.042).translate(0, 0.006, 0);
}

// Gras wiegt mee met de wind (met vlagen), net als de bomen (zie nodes.ts). In de winter zakt het weg in de
// sneeuw: hoe meer sneeuw, hoe korter de sprieten (dan steken alleen de stroachtige puntjes er nog uit).
// `most`: tot welk deel van hun lengte ze wegzakken. (Riet blijft ook in de winter boven de sneeuw staan.)
function swaying(m: T3.MeshLambertMaterial, most = 0.8): T3.MeshLambertMaterial {
  m.onBeforeCompile = shader => {
    shader.uniforms.uWind = WIND;
    shader.uniforms.uSnow = SNOW_COVER;
    // Achterkant van een spriet niet donker maken: beide kanten krijgen licht van boven
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      T3.ShaderChunk.normal_fragment_begin.replace('normal = normal * faceDirection;', ''),
    );
    shader.vertexShader =
      'uniform float uWind;\nuniform float uSnow;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        float sink = 1.0 - uSnow * ${most.toFixed(2)};
        transformed.y *= sink;
        float sway = (sin(uWind * 2.1 + ip.x * 0.9 + ip.z * 1.1) * 0.25 + sin(uWind * 4.3 + ip.x * 2.3) * 0.08) * ${WIND_GUST};
        transformed.x += sway * position.y * sink;
        transformed.z += sway * position.y * 0.5 * sink;`,
      );
  };
  m.customProgramCacheKey = () => 'grass-wind-' + most;
  return m;
}
const TUFT_MAT = swaying(new T3.MeshLambertMaterial({ vertexColors: true, side: T3.DoubleSide }));
const REED_MAT = swaying(new T3.MeshLambertMaterial({ vertexColors: true, side: T3.DoubleSide }), 0.35);
const FLOWER_MAT = swaying(new T3.MeshLambertMaterial({ vertexColors: true, side: T3.DoubleSide }));
const PEBBLE_MAT = new T3.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 0.9 });

// Hoeveel van elk per tegel, per landschap
const PER_TILE: Record<number, Record<string, number>> = {
  [BIOME.GRASS]: { tuft: 6, flower: 0.9, pebble: 0.25 },
  [BIOME.FOREST]: { tuft: 3.5, flower: 0.25, pebble: 0.3 },
  [BIOME.HILLS]: { tuft: 4, flower: 0.4, pebble: 1.1 },
  [BIOME.BEACH]: { tuft: 0.3, flower: 0, pebble: 0.6 },
  [BIOME.DESERT]: { tuft: 0.25, flower: 0, pebble: 0.7 },
  [BIOME.SALT]: { tuft: 0, flower: 0, pebble: 0.3 },
  [BIOME.MOUNTAIN]: { tuft: 1, flower: 0.1, pebble: 1.5 },
};
// (madeliefjes en boterbloemen het meest, met hier en daar een klaproos of een klokje)
const FLOWER_COLORS = ['#e4e0d2', '#dcd8c8', '#d8b944', '#e4e0d2', '#c9ac3e', '#8f7cb4', '#b8453f'].map(
  c => new T3.Color(c),
);
// (bloemen: ruim genoeg voor de lente, met bijna twee keer zoveel; anders blijft er onderaan een strook leeg,
// want het strooisel wordt rij voor rij neergezet)
const MAX: Record<string, number> = { tuft: 14000, flower: 5000, pebble: 3500, reed: 1200 };
const KINDS: Record<string, T3.InstancedMesh> = {
  tuft: new T3.InstancedMesh(tuftGeometry(), TUFT_MAT, MAX.tuft),
  flower: new T3.InstancedMesh(flowerGeometry(), FLOWER_MAT, MAX.flower),
  pebble: new T3.InstancedMesh(pebbleGeometry(), PEBBLE_MAT, MAX.pebble),
  reed: new T3.InstancedMesh(reedGeometry(), REED_MAT, MAX.reed),
};
for (const m of Object.values(KINDS)) {
  m.count = 0;
  m.castShadow = false;
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T3.DynamicDrawUsage);
  // (alvast één kleur zetten: anders rekent de videokaart later niet met een eigen kleur per plukje)
  m.setColorAt(0, new T3.Color());
  m.visible = false;
  S3.add(m);
}

const REED = new T3.Color('#7f8a4a');
/** Riet op een tegel aan het water: alleen waar gras of bos aan het water grenst, en niet overal. */
function reedsAt(x: number, y: number): Record<string, number> | null {
  const land = biome[y * W + x];
  if (land !== BIOME.GRASS && land !== BIOME.FOREST && land !== BIOME.HILLS) return null;
  const amount = vnoise(x / 3.5, y / 3.5, 131);
  return amount > 0.46 ? { reed: 2 + amount * 6 } : null;
}

let density = 0;
/** Hoeveel strooisel er mag zijn: 0 = niets (laag), 0.5 = half (middel), 1 = alles (hoog). */
export function setScatterDensity(d: number) {
  density = d || 0;
  placed.r = -1; // opnieuw neerzetten
  for (const m of Object.values(KINDS)) m.visible = density > 0;
}

// Het seizoen (zie seasons.ts): een kleurfilter over het gras, hoe strogeel de plukjes zijn (winter) en hoeveel
// bloemetjes er staan (lente meer, winter geen).
let flowersOn = true,
  flowerAmount = 1,
  straw = 0;
const STRAW = new T3.Color(0.55, 0.5, 0.38);
/**
 * Zet het seizoen van het strooisel. `tint` kleurt het gras (gratis, elk beeldje), `strawAmount` (0..1) maakt de
 * plukjes strogeel en `flowers` is hoeveel bloemetjes er staan (1 = gewoon, 0 = geen). Die twee zitten in de kleur
 * en het aantal per plukje: als ze veranderen, wordt het strooisel opnieuw neergezet. Daarom in stapjes.
 */
export function setScatterLook(tint: T3.Color, strawAmount: number, flowers: number): void {
  TUFT_MAT.color.copy(tint);
  REED_MAT.color.copy(tint);
  const s = Math.round(strawAmount * 12) / 12;
  if (s === straw && flowers === flowerAmount) return;
  straw = s;
  flowerAmount = flowers;
  flowersOn = flowers > 0;
  placed.r = -1; // opnieuw neerzetten, met de nieuwe kleuren en het nieuwe aantal bloemen
}
const placed = { x: 0, y: 0, r: -1, version: -1, wear: -1, age: -1 };
const _m = new T3.Matrix4(),
  _q = new T3.Quaternion(),
  _p = new T3.Vector3(),
  _s = new T3.Vector3(),
  _up = new T3.Vector3(0, 1, 0),
  _c = new T3.Color(),
  _straw = new T3.Color();

// De vier hoeken van het beeld, als deel van de breedte en de hoogte
const CORNERS: [number, number][] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
/** Elk beeldje: als de camera een eind verschoven of gezoomd is, het strooisel opnieuw neerzetten. */
export function updateScatter() {
  if (!density) return;
  // Tot de verste hoek van het beeld op de grond: een gekantelde camera kijkt ver vooruit, ook op een breed
  // scherm. Ver uitgezoomd: minder dicht (zie thin); nog verder: helemaal niets.
  let R = 0;
  for (const [sx, sy] of CORNERS) {
    const [x, y] = s2t(sx * VW, sy * VH);
    R = Math.max(R, Math.hypot(x - cam.x, y - cam.y));
  }
  R = Math.min(28, R);
  const d = camDist(),
    visible = d < 40;
  for (const m of Object.values(KINDS)) m.visible = visible && (m !== KINDS.flower || flowersOn);
  if (!visible) return;
  const moved = Math.hypot(cam.x - placed.x, cam.y - placed.y);
  if (
    moved < R * 0.2 &&
    Math.abs(R - placed.r) < R * 0.15 &&
    placed.version === groundVersion &&
    placed.wear === wearVersion &&
    placed.age === G.age
  )
    return;
  placed.x = cam.x;
  placed.y = cam.y;
  placed.r = R;
  placed.version = groundVersion;
  placed.wear = wearVersion;
  placed.age = G.age;
  const thin = density * Math.min(1, 30 / d),
    n: Record<string, number> = { tuft: 0, flower: 0, pebble: 0, reed: 0 },
    x0 = Math.max(0, Math.floor(cam.x - R)),
    x1 = Math.min(W - 1, Math.ceil(cam.x + R)),
    y0 = Math.max(0, Math.floor(cam.y - R)),
    y1 = Math.min(H - 1, Math.ceil(cam.y + R));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const dist = Math.hypot(x + 0.5 - cam.x, y + 0.5 - cam.y);
      if (dist > R) continue;
      const i = y * W + x,
        t = ter[i];
      if (t === TER.WATER || bmap[i] || road[i]) continue;
      // Naast water ligt het wateroppervlak deels over de tegel: daar geen gras, anders steekt het uit het water.
      // Riet hoort daar juist wel: in groepjes langs meren en rivieren.
      const shore = nextToWater(x, y),
        per = shore ? reedsAt(x, y) : PER_TILE[biome[i]];
      if (!per) continue;
      // Rand van het gebied: kleiner, zodat er geen harde grens te zien is
      const edge = Math.min(1, (R - dist) / (R * 0.25)),
        locked = !settled(x, y),
        busy = node[i] ? 0.5 : 1, // rond een boom of rots wat minder
        // Platgelopen (erf of paadje, zie wear.ts): daar groeit geen gras en bloeit niets, steentjes blijven
        trodden = wearAt(x, y) > 0.45;
      for (const kind in per) {
        if (trodden && kind !== 'pebble') continue;
        let want = per[kind] * thin * busy;
        if (kind === 'tuft' && t === TER.ROCK) want *= 0.3;
        // Bloemen staan bij elkaar in veldjes, met ertussen hier en daar een losse
        if (kind === 'flower') want *= vnoise(x / 4, y / 4, 132) > 0.56 ? 2.6 : 0.3;
        // In de winter ligt de helft onder de sneeuw: dan steken er maar een paar sprieten uit
        if (kind === 'tuft') want *= 1 - 0.5 * straw;
        if (kind === 'flower') want *= flowerAmount;
        let k = 0;
        for (; want > 0; want--, k++) {
          if (want < 1 && hash2(x, y, 101 + k) > want) break;
          if (n[kind] >= MAX[kind]) break;
          const h1 = hash2(x * 7 + k, y, 111),
            h2 = hash2(x, y * 7 + k, 112),
            h3 = hash2(x + k, y + k * 3, 113);
          if (isPaved(x + h1, y + h2)) continue;
          _p.set(x + h1, 0, y + h2);
          _q.setFromAxisAngle(_up, h3 * TAU);
          // Hoog gras staat in plukken bij elkaar; daartussen is het kort
          const lush = kind === 'tuft' ? 0.5 + 1.1 * vnoise((x + h1) / 1.7, (y + h2) / 1.7, 133) ** 2 : 0.9,
            sc = (0.7 + h3 * 0.6) * lush * edge;
          _s.set(sc, sc * (0.8 + h1 * 0.5), sc);
          _m.compose(_p, _q, _s);
          const m = KINDS[kind];
          m.setMatrixAt(n[kind], _m);
          // Kleur: gras en steentjes nemen de kleur van de grond eronder over, bloemen hebben eigen kleuren
          const g = i * 3;
          if (kind === 'flower') _c.copy(FLOWER_COLORS[(h1 * FLOWER_COLORS.length) | 0]);
          else if (kind === 'reed') {
            _c.copy(REED).multiplyScalar(0.85 + h2 * 0.3);
            if (straw) _c.lerp(STRAW, straw * 0.8);
          } else if (kind === 'tuft') {
            // (gras op de foto is doffer dan de kleur van het landschap; de plukjes horen daarbij te passen)
            _c.setRGB((ground[g] / 255) * 0.98, ground[g + 1] / 255, (ground[g + 2] / 255) * 0.84);
            // Winter: dof strogele plukjes (elk net iets anders), die hier en daar uit de sneeuw steken
            if (straw) _c.lerp(_straw.copy(STRAW).multiplyScalar(0.9 + h2 * 0.2), straw);
          } else {
            const grey = 0.36 + h2 * 0.24;
            _c.setRGB(grey * 1.02, grey * 0.98, grey * 0.92);
          }
          if (locked) _c.multiplyScalar(0.72);
          m.setColorAt(n[kind], _c);
          n[kind]++;
        }
      }
    }
  for (const kind in KINDS) {
    const m = KINDS[kind];
    m.count = n[kind];
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}
