// Kristal: vormen met scherpe vlakken, en het materiaal waarin je breukvlakken en licht van binnen ziet.
import * as T3 from 'three';
import { TAU } from '../../config';
import type { Joined } from '../joined';
import { glowsAtNight } from '../kit';
import { reflectSky } from '../surface';
import { wobble } from '../wondermodels';

/*
 * Een echt kristal is doorzichtig: je ziet er de achterkanten en barstjes in, gebroken door de voorkant. Dat precies
 * uitrekenen is te zwaar. Daarom doet de videokaart alsof: hij buigt je blik af op het vlak waar je tegenaan kijkt, en
 * zoekt een stukje verder naar binnen welk "vakje" daar zit. Elk vakje heeft zijn eigen licht. Draait het kristal, dan
 * verschuiven de vakjes, en dat geeft de schittering.
 */
export const CRYSTAL = glowsAtNight(
  reflectSky(new T3.MeshStandardMaterial({ color: '#3c2f78', roughness: 0.16, emissive: '#ffffff' }), 1.2),
  1.12,
  1.2,
);
CRYSTAL.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute float shade;   // 1 op de rand van een vlak, 0 in het midden
      varying vec4 vGem;
      varying vec3 vGemLook, vGemFace;`,
    )
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vGem = vec4(position, shade);
      vGemFace = normal;
      // De kijkrichting, meegedraaid met het kristal
      vGemLook = ((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition) * mat3(modelMatrix);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec4 vGem;
      varying vec3 vGemLook, vGemFace;
      float gemHash(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec3 look = normalize(vGemLook), face = normalize(vGemFace);
        vec3 bent = refract(look, face, 0.62);
        float light = 0.0, spark = 0.0;
        for (int k = 0; k < 3; k++) {
          vec3 p = (vGem.xyz + bent * (0.05 + 0.1 * float(k))) * (6.0 + 2.0 * float(k));
          float cell = gemHash(floor(vec3(
            dot(p, vec3(0.9, 0.3, 0.32)),
            dot(p, vec3(-0.55, 0.26, 0.8)) + 0.4,
            dot(p, vec3(0.24, 0.22, -0.94)) + 0.37 * float(k))));
          light += cell * (0.5 - 0.1 * float(k));
          spark = max(spark, cell);
        }
        // Langs de rand van het kristal kijk je door minder steen: daar is het lichter
        float along = pow(1.0 - abs(dot(look, face)), 3.0);
        light = light / 1.2 + 0.35 * along;
        vec3 gem = mix(vec3(0.22, 0.1, 0.6), vec3(0.62, 0.42, 1.0), smoothstep(0.26, 0.68, light));
        gem = mix(gem, vec3(0.5, 0.95, 1.0), 0.45 * step(0.86, spark));
        gem = mix(gem, vec3(1.08, 1.02, 1.12), smoothstep(0.62, 0.96, light));
        // De scherpe randen tussen de vlakken vangen het licht
        gem = mix(gem, vec3(1.12), 0.6 * smoothstep(0.9, 0.99, vGem.w));
        totalEmissiveRadiance *= gem;
      }`,
    );
};
CRYSTAL.customProgramCacheKey = () => 'tp-crystal';

type Spot = readonly [number, number, number];
const a = new T3.Vector3(),
  b = new T3.Vector3();
/** Eén vlak van een kristal: driehoekjes vanuit het midden, zodat de videokaart weet waar de rand is. */
function facet(j: Joined, corners: readonly Spot[]): void {
  const middle = [0, 1, 2].map(i => corners.reduce((sum, c) => sum + c[i], 0) / corners.length),
    last = corners[corners.length - 1];
  a.set(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1], corners[1][2] - corners[0][2]);
  b.set(last[0] - corners[0][0], last[1] - corners[0][1], last[2] - corners[0][2]);
  const way = a.cross(b).normalize().toArray();
  corners.forEach((c, k) => {
    const next = corners[(k + 1) % corners.length];
    j.triangle([...middle, ...c, ...next], way, [0, 1, 1]);
  });
}

const UP = new T3.Vector3(0, 1, 0),
  turn = new T3.Quaternion(),
  spot = new T3.Vector3();
/**
 * Een kristal van `long` lang en `wide` dik, vanaf `foot` in de richting `way`: een zeskantige staaf met een punt aan
 * beide kanten. Elke `seed` geeft een andere, net niet regelmatige vorm; `sharp` is hoe lang de onderste punt is.
 */
export function addCrystal(
  j: Joined,
  foot: Spot,
  way: Spot,
  long: number,
  wide: number,
  seed: number,
  sides = 6,
  sharp = 0.2,
): void {
  turn.setFromUnitVectors(UP, spot.set(...way).normalize());
  // Een punt op de staaf: hoe ver langs de lengte, en in welke richting en hoe ver opzij
  const at = (along: number, angle: number, out: number): Spot => {
    spot.set(Math.cos(angle) * out, along * long, -Math.sin(angle) * out).applyQuaternion(turn);
    return [foot[0] + spot.x, foot[1] + spot.y, foot[2] + spot.z];
  };
  const odd = (k: number, n: number) => wobble(seed * 13.7 + (k % sides) * 3.1 + n);
  const ring = (along: number, slack: number, thick: number, n: number) =>
    Array.from({ length: sides }, (_, k) =>
      at(
        along + (odd(k, n) - 0.5) * slack,
        ((k + 0.35 * (odd(k, 5) - 0.5)) / sides) * TAU,
        wide * thick * (0.84 + 0.3 * odd(k, 9)),
      ),
    );
  const low = ring(sharp, 0.1, 0.92, 1),
    high = ring(0.72, 0.16, 1, 2),
    foottip = at(0, 0, 0),
    top = at(1, odd(1, 3) * TAU, wide * 0.12);
  for (let k = 0; k < sides; k++) {
    const n = (k + 1) % sides;
    facet(j, [foottip, low[n], low[k]]);
    facet(j, [low[k], low[n], high[n], high[k]]);
    facet(j, [high[k], high[n], top]);
  }
}
