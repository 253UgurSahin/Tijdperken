// Bomen, rotsen en ertsen tekenen (veel tegelijk, dus "instanced").
import * as T3 from 'three';
import { H, TAU, W } from '../config';
import { NODES } from '../data/nodes';
import { RES } from '../data/resources';
import { G } from '../game/state';
import { C, GB, M_, gCyl, gDod, gIco, gOct, mat, type Paint } from './kit';
import { S3, VH, VW } from './scene';
import { hash2, vnoise } from '../util/random';
import { BIOME, TER, biome, bmap, ground, node, ter } from '../world/world';
import { settled } from '../game/rivals';
import { groundHeight } from './terrain';
import { camDist, isFar, s2t } from './camera';
import { WIND_GUST, addSnow } from './weather';
import { mergeByMaterial, type NodePart } from './nodemerge';
import { loadTreeAtlas, treesReady } from './treeatlas';
import { BLOSSOM, TREE_MATERIALS, treeShadow } from './treelook';
import { WIND } from './wind';
import { REAL_ROCKS, cragShapes, rockMaterial, rockShapes } from './rocks';
import { REAL_TREES, treeShapes, type TreeDetail } from './treeshapes';

export { BLOSSOM };

function bakePart(
  geo: T3.BufferGeometry,
  m: Paint,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  rot?: [number, number, number],
): NodePart {
  const g = geo.clone();
  const q = new T3.Quaternion();
  if (rot) q.setFromEuler(new T3.Euler(rot[0], rot[1], rot[2]));
  g.applyMatrix4(new T3.Matrix4().compose(new T3.Vector3(x, y, z), q, new T3.Vector3(sx, sy, sz)));
  return { geo: g, mat: M_(m) };
}
// Een vorm met kleine willekeurige deuken, zodat niet elke boomkruin of steen een perfecte bol is.
// Punten op dezelfde plek schuiven precies even ver, dus er ontstaan geen gaten.
function lumpy(geo: T3.BufferGeometry, seed: number, amount = 0.3) {
  const g = geo.clone(),
    p = g.attributes.position as T3.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + (hash2(Math.round(x * 97), Math.round(y * 89) + Math.round(z * 83) * 7, seed) - 0.5) * amount;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}
/**
 * Maak een hoekige vorm zachter: elk hoekpunt krijgt een richting tussen "plat vlakje" (0) en "ronde bol" (1) in.
 * Halverwege zie je nog wel vlakjes, maar zonder harde knikken: zo oogt een kruin als een klomp blad en niet als
 * een geslepen steen. Hoekpunten op dezelfde plek tellen samen.
 */
const softA = new T3.Vector3(),
  softB = new T3.Vector3();
function softened(geo: T3.BufferGeometry, round: number): T3.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.computeVertexNormals();
  const p = g.attributes.position as T3.BufferAttribute,
    n = g.attributes.normal as T3.BufferAttribute;
  const keyAt = (i: number) =>
    Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
  const sums = new Map<string, T3.Vector3>();
  for (let i = 0; i < p.count; i++) {
    const key = keyAt(i),
      sum = sums.get(key) || new T3.Vector3();
    sums.set(key, sum.add(softA.fromBufferAttribute(n, i)));
  }
  for (let i = 0; i < p.count; i++) {
    const smooth = sums.get(keyAt(i))!; // (hierboven voor elk hoekpunt gezet)
    softA.fromBufferAttribute(n, i).lerp(softB.copy(smooth).normalize(), round).normalize();
    n.setXYZ(i, softA.x, softA.y, softA.z);
  }
  return g;
}
/**
 * Eén laag takken van een spar, van dichtbij: een kegel met een rand als een ster. De punten zijn de uiteinden
 * van de takken, die een beetje omlaag hangen. De top zit op hoogte 1, de rand op straal 1.
 */
function spruceTier(points: number, seed: number): T3.BufferGeometry {
  const rim: [number, number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU,
      tip = i % 2 === 0,
      r = (tip ? 1 : 0.66) * (0.88 + hash2(i, seed, 71) * 0.24);
    rim.push([Math.cos(a) * r, tip ? -0.06 : 0.1, Math.sin(a) * r]);
  }
  const v: number[] = [];
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i],
      b = rim[(i + 1) % rim.length];
    v.push(0, 1, 0, ...b, ...a); // de bovenkant, naar de top
    v.push(0, 0.16, 0, ...a, ...b); // de onderkant, naar de stam
  }
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(v, 3));
  return softened(g, 0.45);
}
// Bladeren wiegen zacht in de wind, met af en toe een vlaag die over het land trekt. Elke boom krijgt een eigen
// ritme (op basis van zijn plek), en hoe hoger een stukje blad, hoe meer het beweegt. Onderin is het bladerdek
// donkerder (daar komt minder licht), bovenin lichter: dat geeft de kruinen diepte. In de winter ligt er sneeuw
// op de bovenkant (minder dan op daken, zodat de zijkanten donker blijven en je de boom blijft zien), en in de
// lente bloeit een deel van de eiken en berken.
/** Eén soort blad: van onder (low) naar boven (high) lichter, bloesem of niet, en vanaf hoe vlak er sneeuw ligt. */
interface LeafLook {
  low?: number;
  high?: number;
  blossom?: { value: number };
  /** Sneeuw vanaf hoe vlak (0 = rechtop, 1 = vlak) tot helemaal; naaldbomen hebben steile kegels, dus lager. */
  snow?: [number, number];
  /** Loofboom: in de winter kaal, met donkere takjes door de kruin (naaldbomen niet). */
  twigs?: boolean;
  /**
   * Het patroon van losse blaadjes: hoeveel vlekjes per tegel, en hoe ver ze omhoog zijn uitgerekt (1 = rond
   * zoals blad, kleiner = lange strepen omlaag zoals naalden aan een tak).
   */
  leaf?: [number, number];
}
// GLSL: een laag ronde vlekjes in een rooster van vakjes, elk vlekje toevallig lichter of donkerder (-0,5..0,5)
const LEAF_SPOTS = `float leafSpots(vec3 p) {
  vec3 cell = floor(p);
  float rnd = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float dist = length(fract(p) - 0.5);
  return (rnd - 0.5) * (1.0 - smoothstep(0.22, 0.5, dist));
}
`;
function foliage(color: string, look: LeafLook = {}): T3.MeshStandardMaterial {
  const { low = 0.25, high = 1.1, blossom = { value: 0 }, snow = [0.6, 0.85], twigs = false } = look;
  const leaf = look.leaf || [15, 1];
  // (geen flatShading: de vormen zelf zijn hoekig of zacht, zie leafClump en gCyl in kit.ts)
  const m = new T3.MeshStandardMaterial({ color, roughness: 0.88 });
  m.onBeforeCompile = shader => {
    shader.uniforms.uWind = WIND;
    shader.uniforms.uShadeRange = { value: new T3.Vector2(low, high) };
    shader.uniforms.uBlossom = blossom;
    shader.uniforms.uSnowMask = { value: new T3.Vector2(snow[0], snow[1]) };
    shader.uniforms.uTwigs = { value: twigs ? 1 : 0 };
    shader.uniforms.uLeaf = { value: new T3.Vector2(leaf[0], leaf[1]) };
    shader.vertexShader =
      'uniform float uWind;\nvarying float vLeafY;\nvarying float vPick;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLeafY = position.y;
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        // Een vast toevalsgetal per boom, uit zijn plek (welke bomen bloeien)
        vPick = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float sway = (sin(uWind * 1.7 + ip.x * 0.7 + ip.z * 0.9) * 0.035 + sin(uWind * 3.3 + ip.x * 1.3) * 0.01) * ${WIND_GUST};
        transformed.x += sway * position.y * 1.4;
        transformed.z += sway * position.y * 0.6;`,
      );
    shader.fragmentShader =
      'uniform vec2 uShadeRange;\nuniform vec2 uSnowMask;\nuniform float uBlossom;\nuniform float uTwigs;\n' +
      'uniform vec2 uLeaf;\n' +
      LEAF_SPOTS +
      'varying float vLeafY;\nvarying float vPick;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        diffuseColor.rgb *= mix(0.66, 1.08, smoothstep(uShadeRange.x, uShadeRange.y, vLeafY));
        // Losse blaadjes: lichte en donkere vlekjes over de kruin, vast op hun plek in de wereld. Twee lagen van
        // verschillende grootte door elkaar, zodat je geen raster ziet. Van ver vervagen ze.
        {
          vec3 leafAt = (vec4(-vViewPosition - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz;
          leafAt *= vec3(uLeaf.x, uLeaf.x * uLeaf.y, uLeaf.x);
          float leafSeen = clamp(1.0 - length(fwidth(leafAt)) * 0.9, 0.0, 1.0);
          float leaves = leafSpots(leafAt) + 0.6 * leafSpots(leafAt * 0.47 + 7.3);
          diffuseColor.rgb *= 1.0 + leaves * 0.34 * leafSeen;
        }
        // Winter: een kale kruin is geen dicht blok maar een wirwar van takken. Donkere streepjes door de kruin
        // (een golfpatroon over de plek in de wereld) laten hem open ogen, en niet als een steen met sneeuw erop.
        // (uSnowCover komt van addSnow hieronder: zo groeit het mee met de sneeuw, zonder eigen seizoenswaarde.)
        #ifdef USE_FOG
          if (uTwigs * uSnowCover > 0.001) {
            vec3 twigPos = (vec4(-vViewPosition - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz;
            float twigA = dot(twigPos, vec3(1.0, 0.7, 0.3)) * 9.0 + sin(twigPos.y * 7.0 + twigPos.z * 5.0) * 1.4;
            float twigB = dot(twigPos, vec3(-0.4, 0.8, 0.9)) * 8.0 + sin(twigPos.x * 6.0 - twigPos.y * 4.0) * 1.4;
            float twigGap = min(abs(fract(twigA) - 0.5), abs(fract(twigB) - 0.5));
            // Niet overal even dicht: hier en daar breekt een takje af
            float twig = (1.0 - smoothstep(0.04, 0.1, twigGap)) * smoothstep(-0.7, 0.1, sin(twigPos.x * 13.0 + twigPos.z * 11.0 + twigPos.y * 7.0));
            diffuseColor.rgb *= 1.0 - uTwigs * uSnowCover * 0.45 * twig;
          }
        #endif`,
        )
        // Bloesem: bij ongeveer een op de acht bomen krijgt de bovenkant een roze waas met losse toefjes erin
        // (stippen in een raster over de plek in de wereld; de lichtste toefjes wit). Van ver zie je zo een roze
        // kruin, van dichtbij losse bloesems. In de wildernis (donkerder getekend) wat donkerder.
        // (Na normal_fragment_maps: daar is bekend welke kant een vlakje op kijkt.)
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
        if (uBlossom > 0.001) {
          float bloomUp = inverseTransformDirection(normal, viewMatrix).y;
          vec3 bloomPos = (vec4(-vViewPosition - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz;
          vec3 bloomCell = floor(bloomPos * 11.0);
          float bloomRnd = fract(sin(dot(bloomCell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          // Elk vakje een toefje van een eigen grootte (of geen), op een roze waas
          float bloomSize = 0.14 + 0.26 * fract(bloomRnd * 7.31);
          float bloomDist = length(fract(bloomPos * 11.0) - 0.5);
          float bloomDot = step(0.3, bloomRnd) * (1.0 - smoothstep(bloomSize - 0.08, bloomSize, bloomDist));
          float bloom = uBlossom * step(vPick, 0.12) * smoothstep(0.3, 0.65, bloomUp) * (0.75 + 0.25 * bloomDot);
          vec3 bloomCol = mix(vec3(0.9, 0.5, 0.68), vec3(0.99, 0.76, 0.87), bloomDot);
          bloomCol = mix(bloomCol, vec3(1.0, 0.94, 0.96), bloomDot * smoothstep(0.85, 0.95, bloomRnd));
          #if defined( USE_COLOR )
            bloomCol *= clamp(dot(vColor.rgb, vec3(0.3, 0.59, 0.11)) * 1.08, 0.6, 1.0);
          #endif
          diffuseColor.rgb = mix(diffuseColor.rgb, bloomCol, bloom * 0.9);
        }`,
        );
    // Sneeuw alleen op de bovenkant; in de wildernis (donkerder getekend) wat grijzer. Waar hij begint is een
    // uniform per soort (uSnowMask): zo delen alle bladsoorten één shader.
    addSnow(shader, { lo: 'uSnowMask.x', hi: 'uSnowMask.y', max: 0.75, tint: 1.08 });
  };
  m.customProgramCacheKey = () => 'wind-leaf';
  return m;
}
export const FOL: Record<string, T3.MeshStandardMaterial> = {
  pine: foliage('#3f6b3f', { snow: [0.32, 0.62], leaf: [22, 0.35] }),
  pine2: foliage('#4a7a45', { snow: [0.32, 0.62], leaf: [22, 0.35] }),
  birch: foliage('#8fbf5a', { low: 0.5, high: 1.3, blossom: BLOSSOM, snow: [0.6, 0.85], twigs: true }),
  oak: foliage('#4f8a3c', { low: 0.35, high: 1.15, blossom: BLOSSOM, snow: [0.6, 0.85], twigs: true }),
  bush: foliage('#4d7d38', { low: 0.0, high: 0.32, snow: [0.55, 0.85], twigs: true }),
};
// Stenen (rotsen, steenkool, de voet van ertsen en de losse rotsen op de bergen) krijgen in de winter sneeuw op de
// bovenkant. Elk een eigen kopie van het materiaal: het gedeelde materiaal uit mat() gebruiken ook gebouwen en
// figuren, en die moeten schoon blijven. (De kristallen van ertsen en de bessen houden wel het gewone materiaal.)
const SNOWY: Record<string, T3.Material> = {};
function snowyStone(c: string, crag = false): T3.Material {
  const key = c + (crag ? '|crag' : '');
  if (SNOWY[key]) return SNOWY[key];
  const m = mat(c).clone();
  // Losse bergrotsen hebben de kleur van de berg zelf (grijs) als kleur per rots: daar telt die kleur sterker mee
  m.onBeforeCompile = shader => addSnow(shader, { lo: 0.45, hi: 0.75, max: 0.85, tint: crag ? 2.2 : 1.08 });
  m.customProgramCacheKey = () => (crag ? 'tp-crag-snow' : 'tp-stone-snow');
  return (SNOWY[key] = m);
}
const STARGLOW = mat('#b49cff', { e: '#8a5cff', ei: 0.9 });
// Kruinen en stenen met deuken (een paar varianten, steeds hergebruikt)
const BLOB = [lumpy(gIco(0), 1, 0.28), lumpy(gIco(0), 2, 0.28), lumpy(gIco(0), 3, 0.32)];
const STONE = [lumpy(gDod(), 4, 0.35), lumpy(gDod(), 5, 0.4), lumpy(gIco(0), 6, 0.35)];
const NVAR: Record<string, NodePart[]> = {
  pine: [
    bakePart(gCyl(0.06, 0.07, 6), C.woodd, 0, 0, 0, 1, 0.4, 1),
    bakePart(gCyl(0, 0.42, 7), FOL.pine, 0, 0.28, 0, 1, 0.62, 1),
    bakePart(gCyl(0, 0.32, 7), FOL.pine2, 0, 0.62, 0, 1, 0.55, 1),
  ],
  // Hoge spar met drie lagen takken
  pineTall: [
    bakePart(gCyl(0.05, 0.07, 6), C.woodd, 0, 0, 0, 1, 0.45, 1),
    bakePart(gCyl(0, 0.44, 8), FOL.pine, 0, 0.2, 0, 1, 0.5, 1),
    bakePart(gCyl(0, 0.35, 8), FOL.pine2, 0, 0.48, 0, 1, 0.46, 1),
    bakePart(gCyl(0, 0.25, 7), FOL.pine, 0, 0.76, 0, 1, 0.44, 1),
  ],
  birch: [
    bakePart(gCyl(0.045, 0.055, 6), '#e8e4d8', 0, 0, 0, 1, 0.7, 1),
    bakePart(BLOB[0], FOL.birch, 0, 0.9, 0, 0.3, 0.42, 0.3),
  ],
  // Berk met twee kruinen boven elkaar en een donkere vlek op de stam
  birchPair: [
    bakePart(gCyl(0.04, 0.055, 6), '#e8e4d8', 0, 0, 0, 1, 0.82, 1),
    bakePart(GB, '#3a3630', 0, 0.3, 0, 0.085, 0.05, 0.085),
    bakePart(BLOB[1], FOL.birch, 0.03, 0.78, 0, 0.27, 0.3, 0.27),
    bakePart(BLOB[2], FOL.birch, -0.02, 1.08, 0.02, 0.2, 0.26, 0.2),
  ],
  oak: [
    bakePart(gCyl(0.06, 0.08, 6), '#6e5537', 0, 0, 0, 1, 0.45, 1),
    bakePart(BLOB[0], FOL.oak, 0, 0.78, 0, 0.44, 0.38, 0.44),
    bakePart(BLOB[1], FOL.oak, 0.18, 0.62, 0.1, 0.26, 0.24, 0.26),
  ],
  // Brede eik: een ronde kruin uit vier klompen blad
  oakWide: [
    bakePart(gCyl(0.07, 0.1, 6), '#6e5537', 0, 0, 0, 1, 0.5, 1),
    bakePart(BLOB[2], FOL.oak, 0, 0.82, 0, 0.42, 0.34, 0.42),
    bakePart(BLOB[0], FOL.oak, 0.24, 0.66, 0.06, 0.26, 0.24, 0.26),
    bakePart(BLOB[1], FOL.oak, -0.2, 0.68, 0.14, 0.24, 0.22, 0.24),
    bakePart(BLOB[0], FOL.oak, 0.02, 0.64, -0.24, 0.24, 0.22, 0.24),
  ],
  bush: [
    bakePart(BLOB[0], FOL.bush, 0, 0.14, 0, 0.24, 0.18, 0.24),
    bakePart(BLOB[2], FOL.bush, 0.14, 0.1, 0.08, 0.15, 0.12, 0.15),
    bakePart(gIco(0), '#c43c3c', 0.08, 0.28, 0.06, 0.05, 0.05, 0.05),
    bakePart(gIco(0), '#c43c3c', -0.1, 0.24, 0.02, 0.05, 0.05, 0.05),
    bakePart(gIco(0), '#d4483e', 0.2, 0.2, 0.12, 0.04, 0.04, 0.04),
  ],
  // Rotsblok: een grote steen met twee kleinere ernaast
  rock: [
    bakePart(STONE[0], snowyStone('#9a9c92'), 0, 0.1, 0, 0.3, 0.22, 0.28),
    bakePart(STONE[1], snowyStone('#8c8e85'), 0.24, 0.04, 0.12, 0.13, 0.1, 0.12),
    bakePart(STONE[2], snowyStone('#a5a69c'), -0.18, 0.03, 0.2, 0.09, 0.07, 0.09),
  ],
  coal: [
    bakePart(STONE[0], snowyStone('#3e4146'), 0, 0.1, 0, 0.32, 0.24, 0.3),
    bakePart(STONE[1], snowyStone('#2a2c30'), 0.18, 0.06, 0.12, 0.14, 0.12, 0.14),
    bakePart(STONE[2], snowyStone('#33363b'), -0.2, 0.04, 0.1, 0.1, 0.08, 0.1),
  ],
  oil: [
    bakePart(gCyl(0.4, 0.4, 10), '#1c1820', 0, 0, 0, 1, 0.025, 1),
    bakePart(gCyl(0.12, 0.12, 8), '#4d3d5c', 0.1, 0.02, 0.05, 1, 0.01, 1),
  ],
  sand: [bakePart(gIco(0), '#c9b07c', 0, -0.02, 0, 0.42, 0.1, 0.38)],
  // Meteorietbrok: zwartgeblakerde steen in een kuiltje, met paars gloeiende kristallen
  starmetal: [
    bakePart(gCyl(0.42, 0.42, 10), '#3a3430', 0, 0, 0, 1, 0.02, 1),
    bakePart(gDod(), '#2b2830', 0, 0.12, 0, 0.3, 0.24, 0.27),
    bakePart(gOct(), STARGLOW, 0.06, 0.32, 0.02, 0.08, 0.17, 0.08),
    bakePart(gOct(), STARGLOW, -0.13, 0.24, 0.1, 0.06, 0.12, 0.06),
    bakePart(gOct(), STARGLOW, 0.14, 0.18, -0.12, 0.05, 0.1, 0.05),
  ],
};
for (const k of ['copper', 'tin', 'iron', 'gold', 'lithium'])
  NVAR[k] = [
    bakePart(STONE[0], snowyStone(k === 'lithium' ? '#d9dcd6' : '#7b7d78'), 0, 0.1, 0, 0.3, 0.22, 0.28),
    bakePart(
      STONE[1],
      snowyStone(k === 'lithium' ? '#c9ccc6' : '#6c6e69'),
      0.22,
      0.04,
      0.14,
      0.12,
      0.1,
      0.12,
    ),
    bakePart(gOct(), RES[k].c, 0.05, 0.3, 0, 0.1, 0.18, 0.1),
    bakePart(gOct(), RES[k].c, -0.12, 0.22, 0.08, 0.07, 0.12, 0.07),
    bakePart(gOct(), RES[k].c, 0.16, 0.14, -0.1, 0.05, 0.09, 0.05),
  ];
const NGROUP = new T3.Group();
S3.add(NGROUP);
// Onderdelen die je ver uitgezoomd niet ziet, en die we dan niet tekenen (nummers in NVAR): kleine dingen (bessen,
// steentjes, kleine kristallen) en de stammen van bomen (die vallen weg onder de kruin). Dat scheelt veel driehoekjes.
const HIDDEN_FAR: Record<string, number[]> = {
  bush: [2, 3, 4],
  rock: [1, 2],
  coal: [1, 2],
  pine: [0],
  pineTall: [0],
  birch: [0],
  birchPair: [0, 1],
  oak: [0],
  oakWide: [0],
};
for (const k of ['copper', 'tin', 'iron', 'gold', 'lithium']) HIDDEN_FAR[k] = [1, 3, 4];

// Extra onderdelen die je alleen van dichtbij ziet: wortelvoeten, takken, nog een klomp blad, bessen en
// steentjes. Ze komen achter de gewone onderdelen en gaan meteen in HIDDEN_FAR: van ver tekenen we ze niet.
const ROOT = (r: number, c: string) => bakePart(gCyl(r * 0.8, r * 1.5, 6), c, 0, 0, 0, 1, 0.07, 1);
const BRANCH = (c: string, x: number, y: number, z: number, ry: number, rz: number, len = 0.3) =>
  bakePart(gCyl(0.012, 0.022, 4), c, x, y, z, 1, len, 1, [0, ry, rz]);
const NEAR_DETAIL: Record<string, NodePart[]> = {
  pine: [ROOT(0.07, C.woodd), bakePart(gCyl(0, 0.2, 7), FOL.pine, 0, 0.94, 0, 1, 0.36, 1)],
  pineTall: [ROOT(0.07, C.woodd), bakePart(gCyl(0, 0.15, 7), FOL.pine2, 0, 1.06, 0, 1, 0.34, 1)],
  birch: [
    ROOT(0.055, '#e8e4d8'),
    bakePart(GB, '#3a3630', 0.02, 0.22, 0, 0.07, 0.04, 0.07),
    bakePart(GB, '#3a3630', -0.02, 0.48, 0.01, 0.07, 0.035, 0.07),
    bakePart(BLOB[2], FOL.birch, 0.14, 0.76, 0.06, 0.16, 0.2, 0.16),
    BRANCH('#d9d4c6', 0.06, 0.6, 0.02, 0.4, -1.1, 0.22),
  ],
  birchPair: [
    ROOT(0.055, '#e8e4d8'),
    bakePart(GB, '#3a3630', -0.02, 0.56, 0.01, 0.07, 0.035, 0.07),
    bakePart(BLOB[0], FOL.birch, -0.14, 0.9, -0.08, 0.15, 0.17, 0.15),
  ],
  oak: [
    ROOT(0.08, '#6e5537'),
    BRANCH('#6e5537', 0.08, 0.38, 0.04, 0.3, -0.9),
    BRANCH('#6e5537', -0.06, 0.4, -0.05, 2.6, -1.0, 0.26),
    bakePart(BLOB[2], FOL.oak, -0.2, 0.6, -0.14, 0.24, 0.22, 0.24),
    bakePart(BLOB[1], FOL.oak, 0.04, 1.02, 0.02, 0.26, 0.2, 0.26),
  ],
  oakWide: [
    ROOT(0.1, '#6e5537'),
    BRANCH('#6e5537', 0.1, 0.42, 0.02, 0.2, -1.0, 0.32),
    BRANCH('#6e5537', -0.08, 0.44, 0.08, 2.0, -1.0, 0.3),
    bakePart(BLOB[1], FOL.oak, -0.06, 1.04, -0.04, 0.3, 0.22, 0.3),
    bakePart(BLOB[2], FOL.oak, -0.22, 0.6, -0.2, 0.2, 0.18, 0.2),
  ],
  bush: [
    bakePart(gIco(0), '#c43c3c', -0.02, 0.3, -0.1, 0.04, 0.04, 0.04),
    bakePart(gIco(0), '#d4483e', 0.16, 0.26, -0.04, 0.035, 0.035, 0.035),
  ],
  rock: [
    bakePart(STONE[1], snowyStone('#a0a298'), 0.12, 0.02, -0.22, 0.07, 0.05, 0.07),
    bakePart(STONE[2], snowyStone('#8c8e85'), -0.26, 0.02, -0.08, 0.08, 0.06, 0.08),
  ],
};
for (const k in NEAR_DETAIL) {
  const from = NVAR[k].length;
  NVAR[k].push(...NEAR_DETAIL[k]);
  HIDDEN_FAR[k] = [...(HIDDEN_FAR[k] || []), ...NEAR_DETAIL[k].map((_, i) => from + i)];
}
// Per soort de onderdelen met hetzelfde materiaal samengevoegd: één tekenopdracht per materiaal in plaats van
// per onderdeel. Twee sets: dichtbij (alles) en ver weg (zonder de kleine onderdelen uit HIDDEN_FAR).
const NEAR_SET: Record<string, NodePart[]> = {},
  FAR_SET: Record<string, NodePart[]> = {};
for (const k in NVAR) {
  NEAR_SET[k] = mergeByMaterial(NVAR[k]);
  // (zonder kleine onderdelen is ver weg precies hetzelfde: dan dezelfde vormen, niet nog een kopie)
  FAR_SET[k] = HIDDEN_FAR[k]?.length ? mergeByMaterial(NVAR[k], HIDDEN_FAR[k]) : NEAR_SET[k];
}

/*
 * Van dichtbij (zie nodeTier) krijgen bomen en struiken een rijkere vorm: een ronde stam met een voet, een kruin
 * uit veel zachte klompen blad, en sparren met takkige lagen. Van iets verder zie je dat verschil niet meer en
 * tekenen we de eenvoudige vorm van hierboven: een bos van duizend bomen blijft zo licht.
 */
// Klompen blad met deuken, half zacht belicht. Grote klompen zijn fijner dan BLOB (80 vlakjes in plaats van 20),
// kleine klompen iets grover (32 vlakjes): daar zie je het verschil niet, en een bos telt duizenden klompen.
const LEAF = [1, 2, 3, 4].map(seed => softened(lumpy(gIco(1), 10 + seed, 0.34), 0.6));
const LEAF_SMALL = [1, 2, 3].map(seed =>
  softened(lumpy(new T3.OctahedronGeometry(1, 1), 20 + seed, 0.3), 0.6),
);
/** Vanaf deze breedte krijgt een klomp blad de fijne vorm. */
const BIG_CLUMP = 0.25;
const TIER = [1, 2, 3].map(seed => spruceTier(7, seed));
/** Een ronde, gladde koker van 1 hoog zonder deksels (de onderkant zit in de grond, de bovenkant in de kruin). */
function stem(top: number, bottom: number): T3.BufferGeometry {
  const g = new T3.CylinderGeometry(top, bottom, 1, 8, 1, true);
  g.translate(0, 0.5, 0);
  return g;
}
/** Een ronde stam die naar boven dunner wordt, met een brede voet. */
const trunk = (c: string, r: number, h: number): NodePart[] => [
  bakePart(stem(r * 0.72, r), c, 0, 0, 0, 1, h, 1),
  bakePart(stem(r * 1.05, r * 1.7), c, 0, 0, 0, 1, 0.09, 1),
];
/** Klompen blad rond een middelpunt: [x, y, z, breedte, hoogte]. Elke klomp een andere vorm en draaiing. */
const crown = (m: T3.Material, clumps: [number, number, number, number, number][]): NodePart[] =>
  clumps.map(([x, y, z, w, h], i) => {
    const shape = w >= BIG_CLUMP ? LEAF[i % LEAF.length] : LEAF_SMALL[i % LEAF_SMALL.length];
    return bakePart(shape, m, x, y, z, w, h, w, [0, i * 1.9, 0]);
  });
/** Lagen takken van een spar, van breed onderaan naar smal bovenaan: [hoogte, straal, lengte]. */
const tiers = (layers: [number, number, number][]): NodePart[] =>
  layers.map(([y, r, h], i) =>
    bakePart(TIER[i % TIER.length], i % 2 ? FOL.pine2 : FOL.pine, 0, y, 0, r, h, r, [0, i * 0.7, 0]),
  );
const CLOSE_PARTS: Record<string, NodePart[]> = {
  pine: [
    ...trunk(C.woodd, 0.07, 0.5),
    ...tiers([
      [0.24, 0.46, 0.4],
      [0.46, 0.38, 0.38],
      [0.68, 0.3, 0.36],
      [0.9, 0.21, 0.32],
      [1.08, 0.12, 0.26],
    ]),
  ],
  pineTall: [
    ...trunk(C.woodd, 0.07, 0.55),
    ...tiers([
      [0.2, 0.47, 0.36],
      [0.4, 0.41, 0.36],
      [0.6, 0.34, 0.34],
      [0.8, 0.27, 0.32],
      [1.0, 0.19, 0.3],
      [1.18, 0.11, 0.26],
    ]),
  ],
  birch: [
    ...trunk('#e8e4d8', 0.05, 0.78),
    bakePart(GB, '#3a3630', 0.02, 0.22, 0, 0.075, 0.04, 0.075),
    bakePart(GB, '#3a3630', -0.02, 0.48, 0.01, 0.07, 0.035, 0.07),
    BRANCH('#d9d4c6', 0.05, 0.56, 0.02, 0.4, -1.0, 0.24),
    BRANCH('#d9d4c6', -0.05, 0.62, -0.03, 2.8, -1.0, 0.2),
    ...crown(FOL.birch, [
      [0, 0.92, 0, 0.26, 0.3],
      [0.15, 0.8, 0.07, 0.17, 0.2],
      [-0.14, 0.84, -0.06, 0.16, 0.19],
      [0.03, 1.14, 0.02, 0.17, 0.2],
      [-0.03, 0.76, 0.15, 0.14, 0.16],
    ]),
  ],
  birchPair: [
    ...trunk('#e8e4d8', 0.05, 0.9),
    bakePart(GB, '#3a3630', 0, 0.3, 0, 0.085, 0.05, 0.085),
    bakePart(GB, '#3a3630', -0.02, 0.56, 0.01, 0.07, 0.035, 0.07),
    BRANCH('#d9d4c6', 0.05, 0.6, 0.02, 0.6, -1.0, 0.22),
    ...crown(FOL.birch, [
      [0.03, 0.8, 0, 0.25, 0.25],
      [-0.14, 0.9, -0.08, 0.16, 0.18],
      [0.16, 0.72, 0.08, 0.15, 0.16],
      [-0.02, 1.1, 0.02, 0.2, 0.24],
      [0.08, 1.28, -0.02, 0.12, 0.15],
    ]),
  ],
  oak: [
    ...trunk('#6e5537', 0.085, 0.5),
    BRANCH('#6e5537', 0.08, 0.38, 0.04, 0.3, -0.9),
    BRANCH('#6e5537', -0.06, 0.4, -0.05, 2.6, -1.0, 0.26),
    ...crown(FOL.oak, [
      [0, 0.8, 0, 0.42, 0.34],
      [0.22, 0.64, 0.1, 0.25, 0.22],
      [-0.2, 0.62, -0.14, 0.24, 0.21],
      [0.04, 1.03, 0.02, 0.26, 0.2],
      [-0.12, 0.66, 0.22, 0.2, 0.18],
      [0.14, 0.7, -0.22, 0.2, 0.18],
      [-0.26, 0.82, 0.06, 0.18, 0.17],
    ]),
  ],
  oakWide: [
    ...trunk('#6e5537', 0.1, 0.54),
    BRANCH('#6e5537', 0.1, 0.42, 0.02, 0.2, -1.0, 0.32),
    BRANCH('#6e5537', -0.08, 0.44, 0.08, 2.0, -1.0, 0.3),
    ...crown(FOL.oak, [
      [0, 0.84, 0, 0.4, 0.32],
      [0.26, 0.68, 0.06, 0.26, 0.23],
      [-0.22, 0.7, 0.14, 0.24, 0.22],
      [0.02, 0.66, -0.26, 0.24, 0.21],
      [-0.06, 1.05, -0.04, 0.28, 0.21],
      [-0.24, 0.62, -0.2, 0.2, 0.18],
      [0.2, 0.9, -0.14, 0.2, 0.18],
      [0.1, 0.64, 0.26, 0.2, 0.17],
    ]),
  ],
  bush: [
    ...crown(FOL.bush, [
      [0, 0.14, 0, 0.23, 0.18],
      [0.15, 0.1, 0.08, 0.15, 0.12],
      [-0.13, 0.09, -0.06, 0.13, 0.11],
      [0.03, 0.11, -0.16, 0.12, 0.1],
    ]),
    bakePart(gIco(0), '#c43c3c', 0.08, 0.28, 0.06, 0.045, 0.045, 0.045),
    bakePart(gIco(0), '#c43c3c', -0.1, 0.24, 0.02, 0.045, 0.045, 0.045),
    bakePart(gIco(0), '#d4483e', 0.2, 0.2, 0.12, 0.038, 0.038, 0.038),
    bakePart(gIco(0), '#c43c3c', -0.02, 0.3, -0.1, 0.038, 0.038, 0.038),
    bakePart(gIco(0), '#d4483e', 0.16, 0.26, -0.04, 0.034, 0.034, 0.034),
  ],
};
// (wat geen rijke vorm heeft, zoals rotsen en ertsen, houdt van dichtbij de gewone vorm: dezelfde, geen kopie)
const CLOSE_SET: Record<string, NodePart[]> = {};
for (const k in NVAR) CLOSE_SET[k] = CLOSE_PARTS[k] ? mergeByMaterial(CLOSE_PARTS[k]) : NEAR_SET[k];
// Sommige soorten bestaan alleen als echte boom (zie hieronder). Tot die er zijn, staan ze er als een soort die erop lijkt.
const LOOKS_LIKE: Record<string, string> = { scots: 'pineTall', poplar: 'birchPair', apple: 'oak' };
for (const k in LOOKS_LIKE) for (const set of [NEAR_SET, FAR_SET, CLOSE_SET]) set[k] = set[LOOKS_LIKE[k]];

/*
 * De echte bomen (zie treeshapes.ts en treelook.ts): met blad van foto's. Die komen in beeld zodra hun plaatje geladen
 * is, op Middel en Hoog. Op Laag, en als het laden niet lukt, blijven de eenvoudige bomen van hierboven staan.
 */
let realTrees = false;
const REAL_SET: Record<string, Record<TreeDetail, NodePart[]>> = {};
function makeRealSet(): void {
  for (const kind of REAL_TREES) {
    if (REAL_SET[kind]) return; // (al gemaakt)
    const { close, near, far } = treeShapes(kind),
      part = (geo: T3.BufferGeometry): NodePart[] => [{ geo, mat: TREE_MATERIALS[kind] }];
    REAL_SET[kind] = { close: part(close), near: part(near), far: part(far) };
  }
  for (const kind of REAL_ROCKS) {
    const { shapes, look } = rockShapes(kind),
      part = (geo: T3.BufferGeometry): NodePart[] => [{ geo, mat: look }];
    REAL_SET[kind] = { close: part(shapes.close), near: part(shapes.near), far: part(shapes.far) };
  }
}
/** Vanaf deze afstand van de camera (in tegels) krijgen echte bomen hun lichte vorm, met een handvol kaartjes. */
const FEW_CARDS_DIST = 44;

// Losse rotsblokken op de bergen: zo zijn de bergen niet glad maar ruw en rotsig.
// Ze staan half in de grond en krijgen bovenop de berg een laagje sneeuw (lichtere kleur).
// (Eenvoudige vormen en geen eigen schaduw: het zijn er veel, en ze moeten licht blijven)
const CRAG_MAX = 4000;
const CRAG_SHAPES = [lumpy(gIco(0), 7, 0.4), lumpy(gIco(0), 8, 0.45), lumpy(gIco(0), 9, 0.35)];
const CRAGS = CRAG_SHAPES.map(geo => {
  const m = new T3.InstancedMesh(geo, snowyStone('#ffffff', true), CRAG_MAX);
  m.count = 0;
  m.receiveShadow = true;
  m.castShadow = false;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T3.DynamicDrawUsage);
  NGROUP.add(m);
  return m;
});
/** De losse bergrotsen: echte brokken steen, of de eenvoudige vormen. */
let realCrags: { shapes: T3.BufferGeometry[]; look: T3.Material } | null = null;
function switchCrags(real: boolean): void {
  if (real) realCrags ??= { shapes: cragShapes(), look: rockMaterial({ stone: '#ffffff' }, true) };
  CRAGS.forEach((m, k) => {
    m.geometry = real ? realCrags!.shapes[k] : CRAG_SHAPES[k]; // (hierboven gemaakt)
    m.material = real ? realCrags!.look : snowyStone('#ffffff', true);
    m.castShadow = real;
  });
}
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
 * De getekende vormen van één soort: van heel dichtbij (close, de rijke vorm), gewoon (near) en ver weg (far).
 * Ze delen dezelfde plekken en kleuren; er is er steeds maar één zichtbaar.
 */
interface NodeMeshes {
  close: T3.InstancedMesh[];
  near: T3.InstancedMesh[];
  far: T3.InstancedMesh[];
}
let NI3: Record<string, NodeMeshes> = {};
/** Alle meshes van één soort, elk één keer (close kan dezelfde lijst zijn als near). */
const allMeshes = (set: NodeMeshes): T3.InstancedMesh[] =>
  set.close === set.near ? [...set.near, ...set.far] : [...set.close, ...set.near, ...set.far];
// Op "laag" alleen de eenvoudige boomvormen en minder rotsblokken: dat scheelt veel driehoekjes
let richTrees = true;
// Of echte bomen mogen (Middel en Hoog); ze komen pas in beeld als hun plaatje er is (zie realTrees)
let realAllowed = false;
/**
 * Tot welke afstand van de camera (in tegels) bomen hun rijke vorm van dichtbij krijgen. Op Hoog is dat ook
 * het gewone beeld; op Middel pas als je inzoomt (0 = nooit, op Laag).
 */
let lushDist = 0;
/**
 * Rijke bomen en bergen aan (middel/hoog) of uit (laag), tot welke afstand de bomen hun rijke vorm krijgen, en of er
 * echte bomen (met foto's van blad) mogen staan; bouwt de bronnen opnieuw op.
 */
export function setNodeDetail(rich: boolean, lush = 0, real = false) {
  realAllowed = real;
  if (real) loadTreeAtlas(switchTrees);
  switchTrees();
  if (lush !== lushDist) {
    lushDist = lush;
    applyNodeLook();
  }
  if (rich === richTrees) return;
  richTrees = rich;
  drawnArea = null; // bij de volgende controle alles opnieuw neerzetten
}
/** Wissel tussen eenvoudige en echte bomen, als dat nodig is. */
function switchTrees(): void {
  const want = realAllowed && treesReady();
  if (want === realTrees) return;
  realTrees = want;
  if (want) makeRealSet();
  switchCrags(want);
  if (Object.keys(NI3).length) rebuildNodes(true); // (er staat al een wereld)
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
// Dichtbij genoeg voor de rijke bomen (zie lushDist), en zo ver dat echte bomen hun lichte vorm krijgen
let closeLook = false,
  fewCards = false;
/** Is de camera dichtbij genoeg voor de rijke bomen? Met wat speling, anders flikkert het bij het zoomen. */
function wantClose(): boolean {
  if (!richTrees || lushDist <= 0) return false;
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
  // (op "laag" ook dichtbij de set zonder de kleine onderdelen)
  const farShapes = farLook || !richTrees;
  closeLook = !farShapes && wantClose();
  fewCards = wantFewCards();
  for (const v in NI3) {
    const useFar = farShapes || (fewCards && realTrees && v in REAL_SET);
    const shadow = !farLook && v !== 'oil' && v !== 'sand';
    const show = (meshes: T3.InstancedMesh[], on: boolean) => {
      // Lege vormen onzichtbaar: dan slaat three.js ze helemaal over (geen shader en geen buffers klaarzetten)
      for (const m of meshes) {
        m.castShadow = shadow;
        m.visible = on && m.count > 0;
      }
    };
    const set = NI3[v];
    // (een soort zonder rijke vorm heeft bij close dezelfde lijst als bij near: dan telt de laatste regel)
    show(set.far, useFar);
    show(set.near, !useFar && !closeLook);
    if (set.close !== set.near) show(set.close, closeLook);
    else if (closeLook) show(set.near, true);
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
  const first = NI3[at[0]]?.near[0];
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
    const white = new T3.Color(1, 1, 1);
    for (const v in NEAR_SET) {
      const cap = (cnt[v] || 0) + 200; // ruimte voor nieuwe bronnen (teruggroei, meteorieten)
      const instanced = (p: NodePart) => {
        const m = new T3.InstancedMesh(p.geo, p.mat, cap);
        m.receiveShadow = true;
        m.count = 0;
        m.instanceMatrix.setUsage(T3.DynamicDrawUsage);
        m.frustumCulled = false;
        if (real && REAL_TREES.includes(v)) m.customDepthMaterial = treeShadow(v);
        NGROUP.add(m);
        return m;
      };
      const real = realTrees ? REAL_SET[v] : undefined,
        parts = real ?? { near: NEAR_SET[v], far: FAR_SET[v], close: CLOSE_SET[v] };
      const near = parts.near.map(instanced),
        far = parts.far.map(instanced),
        // (zonder rijke vorm: gewoon dezelfde meshes als near)
        close = parts.close === parts.near ? near : parts.close.map(instanced);
      // Ver weg gebruikt dezelfde buffers met plekken en kleuren als dichtbij: die schrijven we maar één keer.
      // (Eerst één kleur zetten, zodat de kleurbuffer bestaat voor we hem delen.)
      for (const m of near) {
        m.setColorAt(0, white);
        if (m !== near[0]) {
          m.instanceMatrix = near[0].instanceMatrix;
          m.instanceColor = near[0].instanceColor;
        }
      }
      for (const m of close === near ? far : [...far, ...close]) {
        m.instanceMatrix = near[0].instanceMatrix;
        m.instanceColor = near[0].instanceColor;
      }
      NI3[v] = { close, near, far };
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
        first = set.near[0];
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
    const first = NI3[v].near[0];
    first.instanceMatrix.needsUpdate = true;
    if (first.instanceColor) first.instanceColor.needsUpdate = true;
  }
  farLook = isFar();
  applyNodeLook();
  placeCrags(x0, x1, y0, y1, area);
}
