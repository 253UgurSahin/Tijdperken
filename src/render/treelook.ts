// Hoe de videokaart echte bomen tekent: blad met gaatjes, wind, seizoenen, bloesem en sneeuw.
import * as T3 from 'three';
import { STYLE } from './style';
import { ATLAS_SIZE, CELL, CELLS_WIDE, TREE_ATLAS } from './treeatlas';
import { REAL_TREES } from './treeshapes';
import { WIND_GUST, addSnow } from './weather';
import { WIND } from './wind';

/** Hoeveel lentebloesem er op de bomen staat, en hoeveel blad er al gevallen is (0..1); gezet door seasons.ts. */
export const BLOSSOM = { value: 0 };
export const BARE = { value: 0 };

/** Eigenschappen van één soort boom: elke soort heeft een eigen kopie van het materiaal. */
interface Species {
  /** Kleur van de schors. (Berkenschors heeft zijn eigen kleuren.) */
  bark: string;
  blooms?: boolean;
  /** Vanaf hoe vlak er sneeuw blijft liggen (0 = rechtop, 1 = vlak), tot helemaal wit. */
  snow: readonly [number, number];
}
const LEAFY = [0.35, 0.8] as const,
  NEEDLES = [0.62, 1.05] as const;
const SPECIES: Record<string, Species> = {
  pine: { bark: '#54473b', snow: NEEDLES },
  pineTall: { bark: '#54473b', snow: NEEDLES },
  scots: { bark: '#6f5b4b', snow: NEEDLES },
  birch: { bark: '#ffffff', snow: LEAFY },
  birchPair: { bark: '#ffffff', snow: LEAFY },
  poplar: { bark: '#6a6252', snow: LEAFY },
  oak: { bark: '#5f5142', snow: LEAFY },
  oakWide: { bark: '#5a4d3e', snow: LEAFY },
  apple: { bark: '#5c4c40', blooms: true, snow: LEAFY },
  bush: { bark: '#5c4c40', snow: LEAFY },
};

/** De twee bladkleuren van een soort: elke boom krijgt een mengsel daarvan. seasons.ts laat ze meelopen. */
export interface LeafColours {
  one: T3.Color;
  two: T3.Color;
}
export const LEAF_COLOURS: Record<string, LeafColours> = Object.fromEntries(
  REAL_TREES.map(kind => [kind, { one: new T3.Color('#55682f'), two: new T3.Color('#55682f') }]),
);

const n = (v: number) => v.toFixed(1);
/** Hoe licht een blaadje is: van diep in de boom tot buiten in de zon. */
const LIGHTEST = 1.1,
  DARKEST = LIGHTEST - 0.76 * STYLE.leafShadow;
/**
 * De vertex-shader, voor de boom zelf en voor zijn schaduw: kiest het plaatje bij elk kaartje en laat de boom wiegen.
 * leaf = het vak van het plaatje, wat het is (zie PART in treeshapes.ts), een eigen toevalsgetal en hoe licht het is.
 */
const VERTEX_PARS = `
attribute vec4 leaf;
uniform float uWind;
uniform float uBare;
uniform float uBlossom;
uniform float uBlooms;
varying vec2 vLeafUv;
varying vec4 vLeafLook; // soort, licht, eigen kleur (1) of bladkleur (0), en het toevalsgetal van de boom
`;
const VERTEX = `
#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 ip = instanceMatrix[3].xyz;
#else
  vec3 ip = vec3(0.0);
#endif
float treePick = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
float cell = leaf.x;
if (abs(leaf.y - 1.0) < 0.5) {
  if (leaf.z < uBare) {
    // Dit plukje blad is gevallen: kale takjes. De donkere kern van de kruin verdwijnt dan helemaal, en ook een deel
    // van de plukjes: door een kale boom kijk je heen.
    if (abs(cell - ${n(CELL.dense)}) < 0.5 || fract(leaf.z * 13.7) < 0.38) transformed = vec3(0.0);
    cell = ${n(CELL.bareA)} + step(0.5, fract(leaf.z * 7.3));
  } else if (uBlooms > 0.5 && fract(leaf.z * 5.7) < uBlossom * 0.8) cell = ${n(CELL.blossom)};
}
// (een klein randje van elk vak blijft weg: anders schemert het vak ernaast erdoor)
vec2 inCell = uv * 0.98 + 0.01;
vLeafUv = (vec2(mod(cell, ${n(CELLS_WIDE)}), floor(cell / ${n(CELLS_WIDE)})) + vec2(inCell.x, 1.0 - inCell.y)) / ${n(CELLS_WIDE)};
float ownColour = step(${n(CELL.bareA)} - 0.5, cell) * step(cell, ${n(CELL.blossom)} + 0.5)
  + step(abs(cell - ${n(CELL.barkBirch)}), 0.5);
vLeafLook = vec4(leaf.y, leaf.w, ownColour, treePick);
// Wiegen in de wind: hoe hoger, hoe meer; en elk plukje blad trilt zelf ook een beetje
float sway = (sin(uWind * 1.7 + ip.x * 0.7 + ip.z * 0.9) * 0.022 + sin(uWind * 3.3 + ip.x * 1.3) * 0.007) * ${WIND_GUST};
float flutter = step(0.5, leaf.y) * sin(uWind * 4.1 + leaf.z * 40.0 + ip.z) * 0.008;
transformed.x += sway * position.y + flutter;
transformed.z += sway * position.y * 0.5 - flutter;
`;
const PIXEL_PARS = `
uniform sampler2D uLeafMap;
varying vec2 vLeafUv;
varying vec4 vLeafLook;
/** Het plaatje op deze plek. Van ver worden de verkleinde versies ijler: dat maken we goed, anders lijkt elke boom kaal. */
vec4 leafTexel() {
  vec4 t = texture2D(uLeafMap, vLeafUv);
  #if __VERSION__ >= 300
    vec2 texels = fwidth(vLeafUv) * ${n(ATLAS_SIZE)};
    t.a *= 1.0 + 0.2 * max(0.0, log2(max(max(texels.x, texels.y), 0.001)));
  #endif
  return t;
}
/** Een kaartje dat je bijna van opzij ziet wordt een lange veeg: dat laten we verdwijnen. */
float cardFacing(vec3 fromEye) {
  #if __VERSION__ >= 300
    vec3 side = normalize(cross(dFdx(fromEye), dFdy(fromEye)));
    return smoothstep(0.1, 0.34, abs(dot(side, normalize(fromEye))));
  #else
    return 1.0;
  #endif
}
/** Hoe breed de zachte rand van een blad is: ongeveer één pixel. (Oude videokaarten weten dat niet: een vaste maat.) */
float leafRim(float a) {
  #if __VERSION__ >= 300
    return max(fwidth(a), 0.001);
  #else
    return 0.1;
  #endif
}
`;

type Uniforms = Record<string, { value: unknown }>;
function withTree(shader: T3.Shader, own: Uniforms): void {
  Object.assign(shader.uniforms, { uWind: WIND, uBare: BARE, uBlossom: BLOSSOM, uLeafMap: TREE_ATLAS }, own);
  shader.vertexShader = VERTEX_PARS + shader.vertexShader.replace('#include <begin_vertex>', VERTEX);
}

/** Het materiaal van één soort boom. Alle soorten delen één shader; alleen de waarden verschillen. */
function treeMaterial(kind: string): T3.Material {
  const { bark, blooms, snow } = SPECIES[kind],
    colours = LEAF_COLOURS[kind];
  // (alphaToCoverage: de rand van een blad wordt zacht, met dezelfde gladde randen als de rest van het beeld)
  const m = new T3.MeshLambertMaterial({ side: T3.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = shader => {
    withTree(shader, {
      uBlooms: { value: blooms ? 1 : 0 },
      uBark: { value: new T3.Color(bark) },
      uLeafOne: { value: colours.one },
      uLeafTwo: { value: colours.two },
      uSnowMask: { value: new T3.Vector2(...snow) },
    });
    shader.fragmentShader =
      PIXEL_PARS +
      'uniform vec3 uBark;\nuniform vec3 uLeafOne;\nuniform vec3 uLeafTwo;\nuniform vec2 uSnowMask;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec4 leafTex = leafTexel();
          if (vLeafLook.x > 0.5) leafTex.a *= cardFacing(vViewPosition);
          float leafEdge = (leafTex.a - 0.42) / leafRim(leafTex.a) + 0.5;
          if (leafEdge <= 0.0) discard;
          // Hout, blad en bessen elk hun eigen kleur; blad van boom tot boom net iets anders
          vec3 leafCol = mix(uLeafOne, uLeafTwo, vLeafLook.w) * (0.9 + 0.2 * fract(vLeafLook.w * 9.7));
          if (vLeafLook.x < 0.5) leafCol = uBark;
          else if (vLeafLook.x > 2.5) leafCol = vec3(0.62, 0.07, 0.06);
          diffuseColor.rgb = leafTex.rgb * mix(2.0 * leafCol, vec3(1.0), vLeafLook.z) * mix(${DARKEST.toFixed(3)}, ${n(LIGHTEST)}, vLeafLook.y);`,
        )
        // Beide kanten van een kaartje krijgen het licht van de ronde kruin (dus niet omkeren aan de achterkant)
        .replace(
          '#include <normal_fragment_begin>',
          T3.ShaderChunk.normal_fragment_begin.replace('normal = normal * faceDirection;', ''),
        )
        .replace(
          '#include <output_fragment>',
          'gl_FragColor = vec4(outgoingLight, clamp(leafEdge, 0.0, 1.0));',
        );
    // Sneeuw op de bovenkant, het eerst op de lichtste blaadjes. Kale takjes en stammen houden er weinig vast.
    addSnow(shader, {
      lo: 'uSnowMask.x',
      hi: 'uSnowMask.y',
      max: 0.9,
      blotch: '(leafTex.g - 0.55) * 0.9 - vLeafLook.z * 0.5 - (vLeafLook.x < 0.5 ? 1.0 : 0.0)',
      tint: 1.08,
    });
  };
  m.customProgramCacheKey = () => 'real-tree';
  return m;
}
export const TREE_MATERIALS: Record<string, T3.Material> = Object.fromEntries(
  REAL_TREES.map(kind => [kind, treeMaterial(kind)]),
);

/** De schaduw van een boom: dezelfde gaatjes in het blad. */
function shadowMaterial(blooms: boolean): T3.Material {
  const m = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking });
  m.onBeforeCompile = shader => {
    withTree(shader, { uBlooms: { value: blooms ? 1 : 0 } });
    shader.fragmentShader =
      PIXEL_PARS +
      shader.fragmentShader.replace('#include <map_fragment>', 'if (leafTexel().a < 0.4) discard;');
  };
  m.customProgramCacheKey = () => 'real-tree-shadow';
  return m;
}
const SHADOW = shadowMaterial(false),
  SHADOW_BLOOM = shadowMaterial(true);
export const treeShadow = (kind: string): T3.Material => (SPECIES[kind].blooms ? SHADOW_BLOOM : SHADOW);
