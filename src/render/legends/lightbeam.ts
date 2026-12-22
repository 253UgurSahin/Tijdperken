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
// Licht telt niet mee voor hoe hoog een gebouw is: anders worden de steigers en het naambordje net zo hoog als de bundel
SHEET.computeBoundingSphere();
SHEET.boundingBox = new T3.Box3(new T3.Vector3(), new T3.Vector3());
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
        float heart = exp(-side * 8.0),
          haze = max(0.0, 1.0 - side) * (0.45 * exp(-side * 2.0) + 0.55 * heart),
          fade = smoothstep(0.0, 0.22, high) * pow(1.0 - high, 1.4),
          // Dunne stralen die langzaam langs elkaar schuiven, en stof dat erin danst
          rays = 0.8 + 0.2 * sin(across * 17.0 + uWind * 0.23) * sin(across * 29.0 - uWind * 0.17 + 1.0),
          dust = texture2D(uGrain, vec2(vBeam.x * 0.035, high * 0.006 - uWind * 0.0011)).r;
        // (de waas in het kwadraat: in het donker valt ook een klein beetje licht op, en dan zag je toch een rand)
        float seen = haze * haze * rays * fade * (0.6 + 0.8 * dust);
        // Licht dat je bij de wereld optelt wordt snel bleek: daarom een vollere kleur, met alleen in het hart bijna wit
        vec3 full = pow(diffuse, vec3(1.7)), glow = mix(full, vec3(1.0, 0.97, 0.88), 0.55 * heart);
        #ifdef TONE_MAPPING
          // Op Laag en Midden tekent het spel meteen op het scherm: daar telt licht anders op, en wordt wit al gauw grijs
          seen *= 0.85;
          glow = full;
        #endif
        vec4 diffuseColor = vec4(glow, opacity * seen);`,
      );
  };
  m.customProgramCacheKey = () => 'tp-beam';
  return m;
}
/** Goud licht uit de hemel, en sterrenlicht dat uit een kristal schijnt. */
export const SUNBEAM = beamMaterial('#ffe8a3', 0.9),
  STARBEAM = beamMaterial('#a98bff', 0.95);

/**
 * Zet een bundel neer met de voet op (x, y, z): `wide` breed aan elke kant en `high` hoog. Alleen bij een monument dat
 * af is: een voorbeeld bij het plaatsen krijgt één kleur, en dan zou je het platte vlak zien.
 */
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
  o.userData.hull = 1; // (geen lijntje eromheen als je het monument aanwijst, zie outline.ts)
  o.raycast = () => {}; // en je klikt er gewoon doorheen
}
