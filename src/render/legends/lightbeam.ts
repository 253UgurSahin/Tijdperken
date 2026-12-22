// Een zachte lichtbundel: in het midden helder, naar de randen en naar boven toe langzaam onzichtbaar.
import * as T3 from 'three';
import { mk } from '../kit';
import { GRAIN } from '../surface';
import { WIND } from '../wind';

/*
 * De bundel is één plat vlak dat rechtop staat en altijd naar de camera draait. Hoe doorzichtig elk puntje is, rekent de
 * videokaart uit. Een kegel zou een harde rand hebben: dan zie je een ding in plaats van licht.
 */
const SHEET = new T3.PlaneGeometry(2, 1).translate(0, 0.5, 0);
/** Een bundel in deze kleur. Alle bundels delen dezelfde shader. */
export function beamMaterial(colour: string, strength: number): T3.MeshBasicMaterial {
  const m = new T3.MeshBasicMaterial({
    color: colour,
    transparent: true,
    opacity: strength,
    depthWrite: false,
    blending: T3.AdditiveBlending,
  });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uWind: WIND, uGrain: { value: GRAIN } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vBeam;')
      .replace(
        '#include <project_vertex>',
        `// Het vlak draait om zijn staande as naar de camera toe
        vec3 foot = modelMatrix[3].xyz;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 at = foot + right * position.x * length(modelMatrix[0].xyz);
        at.y += position.y * length(modelMatrix[1].xyz);
        vBeam = vec2(position.x, position.y);
        vec4 mvPosition = viewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vBeam;\nuniform float uWind;\nuniform sampler2D uGrain;',
      )
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        `// (naar boven toe loopt de bundel iets smaller)
        float high = vBeam.y, across = vBeam.x / mix(1.0, 0.66, high), side = across * across;
        // Een brede waas met een helderder hart, die naar boven oplost (en zacht begint: anders zie je een snijlijn)
        float haze = pow(max(0.0, 1.0 - side), 3.0) * 0.45 + exp(-side * 22.0) * 0.55;
        float fade = smoothstep(0.0, 0.22, high) * pow(1.0 - high, 1.4);
        // Trage strepen, zoals stof dat in het licht danst
        float dust = texture2D(uGrain, vec2(vBeam.x * 0.035, high * 0.006 - uWind * 0.0011)).r;
        float seen = haze * fade * (0.55 + 0.75 * dust);
        vec4 diffuseColor = vec4(diffuse, opacity * seen);`,
      );
  };
  m.customProgramCacheKey = () => 'tp-beam';
  return m;
}
/** Goud licht uit de hemel, en sterrenlicht dat uit een kristal schijnt. */
export const SUNBEAM = beamMaterial('#ffd98a', 0.8),
  STARBEAM = beamMaterial('#a98bff', 0.95);

/** Zet een bundel neer met de voet op (x, y, z): `wide` breed aan elke kant en `high` hoog. */
export function softBeam(
  g: T3.Object3D,
  material: T3.Material,
  x: number,
  y: number,
  z: number,
  wide: number,
  high: number,
): void {
  const o = mk(SHEET, material, g, x, y, z, wide, high, 1);
  o.castShadow = o.receiveShadow = false;
  o.renderOrder = 3;
}
