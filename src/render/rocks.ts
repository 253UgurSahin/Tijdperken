// Echte rotsblokken en ertsaders: keien met scherpe breukvlakken en een foto van steen, met aders en klompjes erts erin.
import * as T3 from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '../config';
import { LAYER } from '../data/materials';
import { hash2 } from '../util/random';
import { MATERIAL_PARS, MATERIAL_UNIFORMS, useMaterials } from './matload';
import { reflectSky } from './surface';
import type { TreeDetail } from './treeshapes';
import { addSnow } from './weather';

/**
 * Een kei: een bol waar vlakken vanaf geslagen zijn. Punten die buiten zo'n vlak steken, schuiven erop terug: zo krijg je
 * platte breukvlakken met ronde hoeken ertussen, zoals bij echt gesteente. `fine` is hoe fijn de bol is (0 tot 2).
 */
export function boulder(seed: number, fine: number): T3.BufferGeometry {
  const g = new T3.IcosahedronGeometry(1, fine),
    p = g.attributes.position as T3.BufferAttribute,
    spot = new T3.Vector3(),
    cuts: { way: T3.Vector3; at: number }[] = [];
  for (let k = 0; k < 11; k++) {
    const up = hash2(k, seed, 1) * 2 - 1,
      turn = hash2(k, seed, 2) * TAU,
      flat = Math.sqrt(1 - up * up);
    cuts.push({
      way: new T3.Vector3(Math.cos(turn) * flat, up, Math.sin(turn) * flat),
      at: 0.56 + hash2(k, seed, 3) * 0.3,
    });
  }
  for (let i = 0; i < p.count; i++) {
    spot.fromBufferAttribute(p, i);
    for (const c of cuts) {
      const over = spot.dot(c.way) - c.at;
      if (over > 0) spot.addScaledVector(c.way, -over);
    }
    p.setXYZ(i, spot.x, spot.y, spot.z);
  }
  g.computeVertexNormals(); // (elk vlakje zijn eigen richting: de bol heeft losse driehoeken)
  return g;
}

/** Een plas met een grillige rand, plat op de grond. */
function puddle(seed: number): T3.BufferGeometry {
  const g = new T3.CircleGeometry(1, 18).toNonIndexed().rotateX(-Math.PI / 2),
    p = g.attributes.position as T3.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      a = Math.atan2(z, x),
      // (twee golven om de rand heen: die sluiten vanzelf weer aan)
      wide = 1 + 0.16 * Math.sin(a * 2 + seed) + 0.1 * Math.sin(a * 5 + seed * 2);
    p.setXYZ(i, x * wide, 0, z * wide);
  }
  return g;
}

/** Eén steen of klompje: welke vorm, waar, hoe groot, en of het erts is. */
interface Piece {
  seed: number;
  at: readonly [number, number, number];
  size: readonly [number, number, number];
  ore?: boolean;
  /** Een plas in plaats van een steen. */
  flat?: boolean;
  /** Hoe belangrijk: 0 zie je altijd, 1 alleen gewoon en van dichtbij, 2 alleen van dichtbij. */
  rank: 0 | 1 | 2;
}
/** Hoe fijn de keien zijn per versie; ook tot welke `rank` we de stukken laten zien. */
const FINENESS: Record<TreeDetail, number> = { close: 2, near: 1, far: 0 };

/** Voeg een hoop stenen samen tot één vorm, met per hoekpunt een plek op de steenfoto en of het erts is. */
function pile(pieces: Piece[], detail: TreeDetail): T3.BufferGeometry {
  const parts = pieces
    .filter(p => p.rank <= FINENESS[detail])
    .map(piece => {
      // Kleine stukken hoeven niet fijn te zijn
      const fine = Math.max(
        0,
        FINENESS[detail] - (Math.max(...piece.size) < 0.16 ? 1 : 0) - (piece.ore ? 1 : 0),
      );
      const g = piece.flat ? puddle(piece.seed) : boulder(piece.seed, fine);
      g.applyMatrix4(
        new T3.Matrix4().compose(
          new T3.Vector3(...piece.at),
          new T3.Quaternion().setFromEuler(new T3.Euler(0, hash2(piece.seed, 5, 5) * TAU, 0)),
          new T3.Vector3(...piece.size),
        ),
      );
      const spots = g.attributes.position as T3.BufferAttribute,
        faces = g.attributes.normal as T3.BufferAttribute,
        uv = new Float32Array(spots.count * 2);
      for (let i = 0; i < spots.count; i++) {
        // De foto komt van boven, van voren of van opzij: wat het best bij dit vlakje past
        const f = i - (i % 3),
          ax = Math.abs(faces.getX(f)),
          ay = Math.abs(faces.getY(f)),
          az = Math.abs(faces.getZ(f)),
          x = spots.getX(i),
          y = spots.getY(i),
          z = spots.getZ(i);
        const [u, w] = ay >= ax && ay >= az ? [x, z] : ax > az ? [z, y] : [x, y];
        uv[i * 2] = u + piece.seed * 0.37;
        uv[i * 2 + 1] = w + piece.seed * 0.61;
      }
      g.setAttribute('uv', new T3.BufferAttribute(uv, 2));
      g.setAttribute('ore', new T3.BufferAttribute(new Float32Array(spots.count).fill(piece.ore ? 1 : 0), 1));
      return g;
    });
  const all = mergeBufferGeometries(parts)!; // (alle stukken hebben dezelfde kenmerken, dus dit lukt altijd)
  all.computeBoundingSphere();
  return all;
}

const STONES: Piece[] = [
  { seed: 1, at: [0, 0.12, 0], size: [0.36, 0.3, 0.32], rank: 0 },
  { seed: 2, at: [0.3, 0.05, 0.14], size: [0.17, 0.14, 0.15], rank: 1 },
  { seed: 3, at: [-0.24, 0.04, 0.24], size: [0.13, 0.1, 0.12], rank: 1 },
  { seed: 4, at: [0.16, 0.02, -0.29], size: [0.09, 0.07, 0.1], rank: 2 },
  { seed: 5, at: [-0.33, 0.01, -0.1], size: [0.08, 0.06, 0.07], rank: 2 },
];
/** Klompjes erts die uit de steen steken. */
const NUGGETS: Piece[] = [
  { seed: 6, at: [0.12, 0.33, 0.1], size: [0.1, 0.09, 0.09], ore: true, rank: 0 },
  { seed: 7, at: [-0.16, 0.27, 0.13], size: [0.09, 0.08, 0.08], ore: true, rank: 0 },
  { seed: 8, at: [0.05, 0.22, 0.26], size: [0.08, 0.07, 0.07], ore: true, rank: 1 },
  { seed: 9, at: [0.3, 0.16, 0.1], size: [0.07, 0.06, 0.07], ore: true, rank: 1 },
  { seed: 10, at: [-0.05, 0.36, -0.1], size: [0.06, 0.06, 0.06], ore: true, rank: 2 },
  { seed: 11, at: [0.2, 0.02, 0.33], size: [0.05, 0.04, 0.05], ore: true, rank: 2 },
];
const DUNE: Piece[] = [
  { seed: 12, at: [0, -0.03, 0], size: [0.52, 0.2, 0.46], rank: 0 },
  { seed: 13, at: [0.28, -0.03, 0.2], size: [0.26, 0.12, 0.24], rank: 1 },
];

/** Een oliebron: een zwarte plas met wat stenen eromheen. */
const OIL: Piece[] = [
  { seed: 14, at: [0, 0.03, 0], size: [0.4, 1, 0.36], ore: true, flat: true, rank: 0 },
  { seed: 15, at: [0.34, 0.03, 0.18], size: [0.13, 0.11, 0.12], rank: 0 },
  { seed: 16, at: [-0.36, 0.02, 0.1], size: [0.11, 0.08, 0.1], rank: 0 },
  { seed: 17, at: [0.08, 0.02, -0.38], size: [0.12, 0.09, 0.11], rank: 1 },
  { seed: 18, at: [0.02, 0.01, 0.4], size: [0.08, 0.05, 0.07], rank: 2 },
];

/** Hoe een soort eruitziet. */
interface RockLook {
  /** De kleur van de steen, en van het erts dat erin zit. */
  stone: string;
  ore?: string;
  /** Hoe dof het erts is (0 = spiegel, 1 = dof) en hoeveel het op metaal lijkt (0..1). */
  dull?: number;
  metal?: number;
  /** Kleur waarmee het erts zelf licht geeft. */
  glow?: string;
  /** Geen aders in de steen, alleen losse klompjes. */
  plain?: boolean;
  sand?: boolean;
}
const LOOKS: Record<string, RockLook> = {
  rock: { stone: '#8f8a7e' },
  coal: { stone: '#4a4845', ore: '#1b1b1d', dull: 0.5 },
  copper: { stone: '#857c6e', ore: '#a5663f', dull: 0.45, metal: 0.4 },
  tin: { stone: '#7c7a74', ore: '#c3c9cd', dull: 0.4, metal: 0.45 },
  iron: { stone: '#7a6a5e', ore: '#80482f', dull: 0.7, metal: 0.2 },
  gold: { stone: '#8a8376', ore: '#d8a838', dull: 0.35, metal: 0.5 },
  lithium: { stone: '#b9b4aa', ore: '#eae4ee', dull: 0.5 },
  sand: { stone: '#cbb285', sand: true },
  oil: { stone: '#6f6a60', ore: '#0c0a0b', dull: 0.1, plain: true },
  starmetal: { stone: '#37333b', ore: '#8d7ad6', dull: 0.25, metal: 0.3, glow: '#4a2fa8' },
};
export const REAL_ROCKS = Object.keys(LOOKS);

// GLSL: zachte vlekken van een toevallige lichtheid (0..1)
const ROCK_NOISE = `float rockDot(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float rockNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rockDot(i), rockDot(i + vec2(1.0, 0.0)), f.x),
    mix(rockDot(i + vec2(0.0, 1.0)), rockDot(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;
const layer = (v: number) => v.toFixed(1);
/** Een steen met een foto erop; aders en klompjes erts in de kleur `ore`. `perRock`: de kleur komt van elke steen zelf. */
export function rockMaterial(look: RockLook, perRock = false): T3.Material {
  const m = reflectSky(new T3.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0 }), 0.9);
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, MATERIAL_UNIFORMS, {
      uStone: { value: new T3.Color(perRock ? '#ffffff' : look.stone) },
      uOre: { value: new T3.Color(look.ore ?? look.stone) },
      uGlow: { value: new T3.Color(look.glow ?? '#000000') },
      // x: aders (0 of 1), y: hoe dof het erts is, z: de laag van de foto, w: hoeveel het erts op metaal lijkt
      uRock: {
        value: new T3.Vector4(
          look.ore && !look.plain ? 1 : 0,
          look.dull ?? 1,
          look.sand ? LAYER.zand : LAYER.rots,
          look.metal ?? 0,
        ),
      },
    });
    shader.vertexShader =
      'attribute float ore;\nvarying vec3 vRock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float rockSize = 1.0;
        #ifdef USE_INSTANCING
          rockSize = length(instanceMatrix[0].xyz);
          // Elke steen een ander stuk van de foto
          vec2 rockShift = fract(instanceMatrix[3].xz * 0.37);
        #else
          vec2 rockShift = vec2(0.0);
        #endif
        vRock = vec3(uv * rockSize + rockShift, ore);`,
      );
    shader.fragmentShader =
      `varying vec3 vRock;\nuniform vec3 uStone;\nuniform vec3 uOre;\nuniform vec3 uGlow;\nuniform vec4 uRock;\n${MATERIAL_PARS}\n${ROCK_NOISE}` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec3 rockCol = uStone;
          vec2 rockLean = vec2(0.0);
          float rockRough = 0.92, oreHere = vRock.z;
          #ifdef TP_TEX
          if (uTexMix > 0.0) {
            vec4 rockTex = texture(uMatA, vec3(vRock.xy * 0.9, uRock.z));
            vec3 rockBump = texture(uMatN, vec3(vRock.xy * 0.9, uRock.z)).rgb;
            rockCol *= mix(vec3(1.0), rockTex.rgb * 2.0, uTexMix);
            rockLean = (rockBump.xy * 2.0 - 1.0) * uTexMix;
            rockRough = mix(rockRough, rockBump.z, uTexMix);
            // Aders: smalle kronkelende lijnen (hoogtelijnen van dezelfde foto, veel groter)
            float seam = texture(uMatA, vec3(vRock.yx * 0.31 + 0.4, ${layer(LAYER.rots)})).a;
            oreHere = max(oreHere, uRock.x * (1.0 - smoothstep(0.02, 0.07, abs(seam - 0.52))) * uTexMix * 0.85);
            rockCol = mix(rockCol, uOre * (0.55 + rockTex.a * 0.9), oreHere);
          } else
          #endif
          {
            // Zonder foto (op Laag): vlekken en korrels die de videokaart zelf uitrekent
            vec2 at = vRock.xy;
            float grain = rockNoise(at * 5.0) * 0.5 + rockNoise(at * 14.0 + 3.7) * 0.3 + rockNoise(at * 37.0) * 0.2;
            float crack = min(abs(rockNoise(at * 3.7 + 5.1) - 0.5), abs(rockNoise(at * 7.3 + 1.9) - 0.5) * 1.6);
            rockCol *= (0.3 + 1.35 * grain) * (0.62 + 0.38 * smoothstep(0.0, 0.09, crack));
            float seam = abs(rockNoise(at.yx * 3.0 + 8.0) - 0.5);
            oreHere = max(oreHere, uRock.x * (1.0 - smoothstep(0.03, 0.08, seam)) * 0.85);
            rockCol = mix(rockCol, uOre * (0.75 + 0.5 * grain), oreHere);
          }
          diffuseColor.rgb *= rockCol;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor = mix(rockRough, uRock.y, oreHere);',
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = oreHere * uRock.w;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uGlow * oreHere;')
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          // De bobbels van de foto: opzij en omhoog, gezien vanaf het vlakje
          vec3 rockSide = normalize(cross(vec3(0.0, 1.0, 0.0), normal) + vec3(1e-4, 0.0, 0.0));
          normal = normalize(normal + rockSide * rockLean.x * 0.7 + cross(normal, rockSide) * rockLean.y * 0.7);`,
        );
    addSnow(shader, {
      lo: 0.45,
      hi: 0.75,
      max: 0.88,
      tint: perRock ? 2.2 : 1.08,
      blotch: 'rockLean.x * 0.25',
    });
  };
  // (addSnow bakt `tint` in de shader, dus de losse bergrotsen hebben een eigen versie)
  m.customProgramCacheKey = () => (perRock ? 'real-crag' : 'real-rock');
  return useMaterials(m);
}
const MATERIALS: Record<string, T3.Material> = {};
/** Soorten die niet uit gewone keien bestaan. */
const PIECES: Record<string, Piece[]> = { sand: DUNE, oil: OIL };

/** De vorm van een soort: van dichtbij (close), gewoon (near) of ver weg (far). */
export function rockShape(kind: string, detail: TreeDetail): T3.BufferGeometry {
  return pile(PIECES[kind] ?? (LOOKS[kind].ore ? [...STONES, ...NUGGETS] : STONES), detail);
}
/** Het materiaal van een soort. */
export const rockLook = (kind: string): T3.Material => (MATERIALS[kind] ??= rockMaterial(LOOKS[kind]));
/** Drie vormen voor de losse rotsen op de bergen, half in de grond. */
export const cragShapes = (): T3.BufferGeometry[] =>
  [21, 22, 23].map(seed => pile([{ seed, at: [0, 0, 0], size: [1, 1, 1], rank: 0 }], 'near'));
