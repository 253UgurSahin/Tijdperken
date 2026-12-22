// Het water: je kijkt er bij de oever doorheen, verderop wordt het diep en donker. Golfjes die de lucht spiegelen,
// schuim langs de kust, branding op zee, lichtspel op de bodem, kringen als het regent en ijs in de winter.
import * as T3 from 'three';
import { H, W, onMapSize } from '../config';
import { FAR_DIST, camDist } from './camera';
import { S3 } from './scene';
import { G } from '../game/state';
import { darkness, season } from '../game/time';
import { reflectSky } from './surface';
import { DETAIL } from './textures';
import { SNOW_COVER } from './weather';
import { hash2 } from '../util/random';
import { TER, ter } from '../world/world';

/**
 * Een plaatje met de helling van golfjes (rood: naar opzij, groen: naar voren). Het zijn tientallen golven van
 * allerlei lengtes en richtingen door elkaar, zoals op echt water. Elke golf past een heel aantal keer in het plaatje,
 * dus het herhaalt zonder naad.
 */
function makeWaves(size = 128): T3.DataTexture {
  const height = new Float32Array(size * size),
    turn = (Math.PI * 2) / size;
  for (let n = 0; n < 44; n++) {
    const angle = hash2(n, 1, 7) * Math.PI * 2,
      length = 3 + Math.pow(hash2(n, 2, 7), 1.6) * 19,
      kx = Math.round(Math.cos(angle) * length),
      ky = Math.round(Math.sin(angle) * length),
      start = hash2(n, 3, 7) * Math.PI * 2,
      tall = Math.pow(Math.max(1, Math.hypot(kx, ky)), -1.25);
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        // Een golf heeft een spitse top en een breed dal
        const wave = 0.5 + 0.5 * Math.sin((i * kx + j * ky) * turn + start);
        height[j * size + i] += Math.pow(wave, 1.8) * tall;
      }
  }
  const data = new Uint8Array(size * size * 4),
    at = (i: number, j: number) => height[((j + size) % size) * size + ((i + size) % size)];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const o = (j * size + i) * 4;
      data[o] = Math.max(0, Math.min(255, 127.5 + (at(i + 1, j) - at(i - 1, j)) * 330));
      data[o + 1] = Math.max(0, Math.min(255, 127.5 + (at(i, j + 1) - at(i, j - 1)) * 330));
      data[o + 3] = 255;
    }
  const t = new T3.DataTexture(data, size, size, T3.RGBAFormat);
  t.wrapS = t.wrapT = T3.RepeatWrapping;
  t.magFilter = T3.LinearFilter;
  t.minFilter = T3.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// Hoe ver de zee rondom de kaart doorloopt (in tegels). Ver genoeg dat je ook helemaal uitgezoomd geen rand ziet.
const MARGIN = 600;

/** Zo diep (onder het maaiveld) reikt de bodemkaart; dieper dan dit is de grond nergens. */
const BED_RANGE = 0.6;
/** Hoogte van het wateroppervlak. */
const LEVEL = -0.16;
// Per tegel: rood = afstand tot het land (0 = aan de kant, 1 = minstens 7 tegels ver), groen = hoe open het water
// is (een sloot 0, de zee 1). En per hoekpunt van de grond: hoe diep de bodem ligt.
let depthData = new Uint8Array(W * H * 4),
  bedData = new Uint8Array((W + 1) * (H + 1) * 4);
function makeMap(data: Uint8Array<ArrayBuffer>, w: number, h: number): T3.DataTexture {
  const t = new T3.DataTexture(data, w, h, T3.RGBAFormat);
  t.magFilter = t.minFilter = T3.LinearFilter;
  return t;
}
// De kaarten en de kaartmaat voor de shader: gedeeld, zodat een andere kaartgrootte meteen doorwerkt
const DEPTH = { value: makeMap(depthData, W, H) },
  BED = { value: makeMap(bedData, W + 1, H + 1) },
  MAP_SIZE = { value: new T3.Vector2(W, H) };
onMapSize(() => {
  depthData = new Uint8Array(W * H * 4);
  bedData = new Uint8Array((W + 1) * (H + 1) * 4);
  DEPTH.value.dispose();
  BED.value.dispose();
  DEPTH.value = makeMap(depthData, W, H);
  BED.value = makeMap(bedData, W + 1, H + 1);
  MAP_SIZE.value.set(W, H);
});

/** De hoogste waarde in de buurt (hooguit `reach` vakjes opzij of omhoog), voor elk vakje van de kaart. */
function highestNearby(from: Float32Array, reach: number): Float32Array {
  const rows = new Float32Array(W * H),
    out = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (let k = Math.max(0, x - reach); k <= Math.min(W - 1, x + reach); k++)
        rows[y * W + x] = Math.max(rows[y * W + x], from[y * W + k]);
  for (let y = 0; y < H; y++)
    for (let k = Math.max(0, y - reach); k <= Math.min(H - 1, y + reach); k++)
      for (let x = 0; x < W; x++) out[y * W + x] = Math.max(out[y * W + x], rows[k * W + x]);
  return out;
}

/**
 * Reken uit hoe ver elk stukje water van het land ligt en hoe diep het is, en leg het water neer (bij elke nieuwe
 * wereld). `heights`: de hoogte van elk hoekpunt van de grond (zie terrain.ts).
 */
export function updateWaterDepth(heights: Float32Array) {
  for (let i = 0; i < heights.length; i++)
    bedData[i * 4] = Math.max(0, Math.min(255, (-heights[i] / BED_RANGE) * 255));
  BED.value.needsUpdate = true;
  const far = 7,
    dist = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) dist[i] = ter[i] === TER.WATER ? far : 0;
  // Afstand tot het land in twee vegen (heen en terug), schuin telt als 1,4:
  // zo worden de dieptelijnen rond in plaats van ruitvormig
  const step = (x: number, y: number, dx: number, dy: number, cost: number) => {
    const xx = x + dx,
      yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= W || yy >= H) return;
    const i = y * W + x,
      d = dist[yy * W + xx] + cost;
    if (d < dist[i]) dist[i] = d;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      step(x, y, -1, 0, 1);
      step(x, y, 0, -1, 1);
      step(x, y, -1, -1, 1.41);
      step(x, y, 1, -1, 1.41);
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      step(x, y, 1, 0, 1);
      step(x, y, 0, 1, 1);
      step(x, y, 1, 1, 1.41);
      step(x, y, -1, 1, 1.41);
    }
  // Daarna twee keer zacht uitvlakken, voor vloeiende overgangen
  const tmp = new Float32Array(W * H);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let sum = 0,
          n = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx,
              yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
            sum += dist[yy * W + xx];
            n++;
          }
        // Land blijft 0, zodat de oever op dezelfde plek blijft
        tmp[y * W + x] = ter[y * W + x] === TER.WATER ? sum / n : 0;
      }
    dist.set(tmp);
  }
  const open = highestNearby(dist, 5);
  for (let i = 0; i < W * H; i++) {
    depthData[i * 4] = Math.min(1, dist[i] / far) * 255;
    depthData[i * 4 + 1] = Math.min(1, open[i] / far) * 255;
    depthData[i * 4 + 3] = 255;
  }
  DEPTH.value.needsUpdate = true;
  buildWaterSurface();
}

const TIME = { value: 0 },
  // Hoe hoog de golfjes zijn: verder weg vlakker (zie animateWater)
  WAVE_HEIGHT = { value: 1 },
  // Zon op het water (0 = nacht, 1 = volle zon) en hoe hard het regent op het water (0..1)
  SUN_LIT = { value: 1 },
  RAIN = { value: 0 };
export const WMAT = reflectSky(
  new T3.MeshStandardMaterial({ color: '#ffffff', roughness: 0.16, metalness: 0, transparent: true }),
  1.15,
);
WMAT.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, {
    uDepth: DEPTH,
    uBed: BED,
    uDetail: { value: DETAIL },
    uWaves: WAVES,
    uTime: TIME,
    uWaveHeight: WAVE_HEIGHT,
    uMapSize: MAP_SIZE,
    uSunLit: SUN_LIT,
    uRain: RAIN,
    uSnowCover: SNOW_COVER,
  });
  shader.vertexShader =
    'varying vec3 vWPos;\n' +
    shader.vertexShader.replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
      vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
  shader.fragmentShader =
    WATER_PARS +
    shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + WATER_COLOUR)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.7, max(foam, ice));',
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + WATER_NORMAL);
};
WMAT.customProgramCacheKey = () => 'water-shore';
const WAVES = { value: makeWaves() };

const WATER_PARS = `
uniform sampler2D uDepth;   // r: afstand tot het land, g: hoe open het water is
uniform sampler2D uBed;     // hoe diep de bodem ligt
uniform sampler2D uDetail;  // korrels en vlekken
uniform sampler2D uWaves;   // de helling van golfjes
uniform float uTime;
uniform float uWaveHeight;
uniform vec2 uMapSize;
uniform float uSunLit;
uniform float uRain;
uniform float uSnowCover;
varying vec3 vWPos;
`;
// Kleur en doorzichtigheid van het water (GLSL)
const WATER_COLOUR = `
  vec2 wp = vWPos.xz;
  vec2 onMap = wp / uMapSize;
  float depth = texture2D(uDepth, onMap).r, open = texture2D(uDepth, onMap).g;
  float offshore = depth * 7.0; // tegels uit de kant
  // Zoveel water staat er boven de bodem: 0 op de waterlijn
  float under = texture2D(uBed, (wp + 0.5) / (uMapSize + 1.0)).r * ${BED_RANGE.toFixed(2)} + ${LEVEL.toFixed(2)};
  float drift = texture2D(uDetail, wp * 0.31 + vec2(uTime * 0.013, uTime * 0.009)).a - 0.5;
  // Buiten de kaart herhaalt de dieptekaart zijn rand: daar is het gewoon open zee
  vec2 rim = min(onMap, 1.0 - onMap) * uMapSize;
  float inMap = clamp(min(rim.x, rim.y) + 1.0, 0.0, 1.0);

  // Helder aan de kant, en hoe dieper hoe blauwer en donkerder. Een zee is dieper blauw dan een sloot.
  float clear = exp(-(max(0.0, under) * 3.4 + offshore * 0.62));
  vec3 waterCol = mix(vec3(0.07, 0.23, 0.31), vec3(0.24, 0.42, 0.4), clear);
  waterCol = mix(waterCol, vec3(0.045, 0.16, 0.25), smoothstep(0.35, 1.0, depth));
  waterCol *= 1.0 + drift * 0.16;
  // Op de waterlijn loopt het water dun uit in plaats van met een rand
  float shoreline = smoothstep(0.0, 0.07, under + drift * 0.05);
  float solid = mix(0.94, 0.42, clear) * shoreline;

  // Schuim: een gebroken lijntje waar het water de kant raakt
  float bubbles = texture2D(uDetail, wp * 0.83 + vec2(uTime * 0.021, uTime * -0.013)).b;
  float lap = 0.045 + 0.02 * sin(uTime * 0.9 + (wp.x + wp.y) * 0.8 + drift * 6.0);
  float foam = (1.0 - smoothstep(lap * 0.4, lap, under + (bubbles - 0.5) * 0.05)) * smoothstep(0.0, 0.012, under)
    * smoothstep(0.42, 0.56, bubbles) * mix(0.3, 0.85, open);
  #ifdef FINE_DETAIL
    // Branding: op open water rollen er strepen schuim naar het strand, die onderweg breken
    float swell = fract(offshore * 0.42 + uTime * 0.07 + drift * 0.7);
    float crest = smoothstep(0.8, 0.97, swell) * smoothstep(1.0, 0.985, swell);
    foam = max(foam, crest * smoothstep(2.7, 0.9, offshore) * smoothstep(0.35, 0.75, open)
      * smoothstep(0.4, 0.62, texture2D(uDetail, wp * 0.17 + uTime * 0.006).a + (bubbles - 0.5) * 0.6) * 0.75);
    // Lichtspel op de bodem van ondiep water: waar twee drijvende aderpatronen elkaar kruisen, een lichte lijn
    float ca = texture2D(uDetail, wp * 0.55 + vec2(uTime * 0.012, uTime * 0.007)).b;
    float cb = texture2D(uDetail, wp * 0.47 + vec2(uTime * -0.008, uTime * 0.011)).b;
    float caust = pow(clamp(1.0 - abs(ca - cb) * 7.0, 0.0, 1.0), 6.0);
    // Van ver weg (lijntjes kleiner dan een pixel) zou het flikkeren: dan zachtjes weg
    caust *= clamp(1.5 - fwidth(wp.x) * 25.0, 0.0, 1.0);
    waterCol += vec3(0.1, 0.13, 0.11) * caust * clear * (1.0 - foam) * uSunLit;
  #endif
  // Regen: kringen die op het water uitdijen (per vakje één druppel op een eigen moment)
  if (uRain > 0.01) {
    vec2 rp = wp * 1.6, cell = floor(rp);
    // Toeval per vakje zonder sin van grote getallen: dat rekenen sommige telefoons slordig uit
    vec3 hp = fract(vec3(cell.xyx) * 0.1031);
    hp += dot(hp, hp.yzx + 33.33);
    float h = fract((hp.x + hp.y) * hp.z);
    float t = fract(uTime * 0.8 + h);
    vec2 drop = cell + 0.3 + 0.4 * fract(vec2(h * 13.7, h * 71.3));
    float ring = (1.0 - smoothstep(0.0, 0.06, abs(length(rp - drop) - t * 0.42))) * (1.0 - t);
    // Ver weg (een vakje kleiner dan een paar pixels) worden de kringen een waas: dan weglaten
    ring *= clamp(1.4 - fwidth(rp.x) * 4.0, 0.0, 1.0);
    foam = max(foam, ring * uRain * 0.45);
  }
  foam *= inMap;
  diffuseColor.rgb = mix(waterCol, vec3(0.86, 0.9, 0.9), foam);
  diffuseColor.a = max(solid, foam * 0.9);
  // Winter: ondiep water (meren, kusten) vriest dicht vanaf de oever; diepe zee blijft open.
  // Hoe verder de sneeuw is, hoe verder het ijs reikt; de rand is grillig door de gladde ruis (a).
  float ice = 0.0;
  if (uSnowCover > 0.01) {
    float iceNoise = texture2D(uDetail, wp * 0.21).a;
    float reach = uSnowCover * 0.32 + (iceNoise - 0.5) * 0.08;
    ice = (1.0 - smoothstep(reach - 0.02, reach + 0.02, depth)) * inMap;
    // Witte, besneeuwde plekken en donkere barsten (waar twee aderpatronen kruisen) op blauwig ijs
    float crack = texture2D(uDetail, wp * 0.9).b;
    vec3 iceCol = mix(vec3(0.6, 0.71, 0.77), vec3(0.88, 0.91, 0.94), smoothstep(0.4, 0.7, iceNoise));
    iceCol *= 1.0 - 0.1 * smoothstep(0.47, 0.5, crack) * (1.0 - smoothstep(0.5, 0.53, crack));
    diffuseColor.rgb = mix(diffuseColor.rgb, iceCol, ice);
    diffuseColor.a = mix(diffuseColor.a, shoreline, ice);
  }
`;
// De golfjes: lagen die elk een andere kant op drijven, zodat je geen herhaling ziet (GLSL)
const WATER_NORMAL = `
  vec2 tilt = (texture2D(uWaves, wp * 0.19 + uTime * vec2(0.013, 0.008)).rg - 0.5)
    + (texture2D(uWaves, wp.yx * 0.43 + uTime * vec2(-0.017, 0.012)).rg - 0.5).yx * 0.7;
  #ifdef FINE_DETAIL
    tilt += (texture2D(uWaves, wp * 0.071 + uTime * vec2(-0.004, 0.006)).rg - 0.5) * 0.9;
  #endif
  // Op open water zijn de golven hoger dan in een beek
  tilt *= uWaveHeight * mix(0.35, 0.75, open) * (1.0 - ice * 0.9);
  normal = normalize((viewMatrix * vec4(-tilt.x, 1.0, -tilt.y, 0.0)).xyz);
`;

// Zachte overgang van 0 naar 1 tussen a en b (zoals smoothstep in een shader)
function smoothstep01(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

let lastWaterT = 0;
/** Laat de golfjes langzaam drijven (aangeroepen bij elk beeldje). */
export function animateWater(t: number) {
  TIME.value = t;
  // Verder uitgezoomd vlakkere golfjes: losse golfjes zie je dan niet meer, en op volle sterkte werden het strepen in
  // het zonlicht
  WAVE_HEIGHT.value = Math.min(1, FAR_DIST / camDist());
  // Lichtspel en regenkringen komen en gaan zacht, in een paar seconden (niet knipperen bij bliksem)
  const dt = Math.max(0, Math.min(0.2, t - lastWaterT)),
    ease = 1 - Math.exp(-dt * 0.8);
  lastWaterT = t;
  // Dag of nacht uit de speltijd, niet uit de zonnesterkte: die verandert met maanlicht en bliksem
  const sunTarget = (1 - smoothstep01(0.15, 0.45, darkness())) * (G.rain ? 0.5 : 1),
    rainTarget = G.rain && season().n !== 'Winter' ? 1 : 0;
  SUN_LIT.value += (sunTarget - SUN_LIT.value) * ease;
  RAIN.value += (rainTarget - RAIN.value) * ease;
}

// Het wateroppervlak ligt alleen waar water is (plus een rand eromheen, en de zee buiten de kaart).
// Eén groot vlak onder het hele land zou de videokaart overal voor niets laten rekenen.
export const WATER = new T3.Mesh(new T3.BufferGeometry(), WMAT);
WATER.position.y = LEVEL;
WATER.receiveShadow = true;
S3.add(WATER);
function buildWaterSurface() {
  const pos: number[] = [],
    quad = (x0: number, z0: number, x1: number, z1: number) => {
      for (const [x, z] of [
        [x0, z0],
        [x0, z1],
        [x1, z0],
        [x1, z0],
        [x0, z1],
        [x1, z1],
      ]) {
        pos.push(x, 0, z);
      }
    };
  // Is er water op of naast deze tegel? (De oever loopt een stukje schuin het water in.)
  const wet = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx,
          yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H || ter[yy * W + xx] === TER.WATER) return true;
      }
    return false;
  };
  // Per rij: aaneengesloten stukken water worden één lange strook
  for (let y = 0; y < H; y++) {
    let start = -1;
    for (let x = 0; x <= W; x++) {
      const w = x < W && wet(x, y);
      if (w && start < 0) start = x;
      if (!w && start >= 0) {
        quad(start, y, x, y + 1);
        start = -1;
      }
    }
  }
  // De zee rondom de kaart
  quad(-MARGIN, -MARGIN, W + MARGIN, 0);
  quad(-MARGIN, H, W + MARGIN, H + MARGIN);
  quad(-MARGIN, 0, 0, H);
  quad(W, 0, W + MARGIN, H);
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new T3.Float32BufferAttribute(
      pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.computeBoundingSphere();
  WATER.geometry.dispose();
  WATER.geometry = g;
}
