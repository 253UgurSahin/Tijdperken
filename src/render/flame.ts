// Vuur voor de bouwdoos: een likkende vlam die de videokaart zelf laat bewegen.
import * as T3 from 'three';
import { GRAIN } from './surface';
import { WIND } from './wind';

/*
 * Een vlam is één plat vlakje dat altijd naar de camera draait. De vorm komt uit het korrelplaatje dat omhoog schuift:
 * waar de korrel licht is likt het vuur verder omhoog. Geel en heet in de kern, oranje en rood aan de randen.
 */
const SHEET = new T3.PlaneGeometry(1, 1).translate(0, 0.5, 0);
export const FIRE = new T3.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false });
FIRE.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, { uWind: WIND, uGrain: { value: GRAIN } });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vFlame;')
    .replace(
      '#include <project_vertex>',
      `// Alleen de plek en de grootte van het model tellen; het vlak zelf kijkt naar de camera en staat bijna rechtop
      vec3 foot = modelMatrix[3].xyz;
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 up = normalize(vec3(0.0, 1.0, 0.0) + 0.7 * vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
      vec3 at = foot + right * position.x * length(modelMatrix[0].xyz) + up * position.y * length(modelMatrix[1].xyz);
      vFlame = vec3(position.x * 2.0, position.y, fract(foot.x * 0.37 + foot.z * 0.73 + foot.y * 0.51));
      vec4 mvPosition = viewMatrix * vec4(at, 1.0);
      gl_Position = projectionMatrix * mvPosition;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vFlame;\nuniform float uWind;\nuniform sampler2D uGrain;',
    )
    .replace(
      'vec4 diffuseColor = vec4( diffuse, opacity );',
      `float seed = vFlame.z * 7.0, high = vFlame.y;
      // Twee lagen korrel die omhoog schuiven: grote tongen en kleine rafels
      float big = texture2D(uGrain, vec2(vFlame.x * 0.012 + seed, high * 0.016 - uWind * 0.021)).r;
      float small = texture2D(uGrain, vec2(vFlame.x * 0.03 - seed, high * 0.034 - uWind * 0.05)).r;
      float lick = (big * 0.62 + small * 0.38 - 0.6) * 4.2;
      // Onder breed, boven smal; de tongen slingeren bovenin het meest
      float wide = mix(0.78, 0.1, pow(high, 0.8)) * smoothstep(-0.12, 0.16, high);
      float middle = abs(vFlame.x + lick * 0.32 * high) / max(wide, 0.02);
      float heat = (1.0 - middle) * 1.5 - high * 0.9 + lick * 0.55 * (0.25 + high) + 0.25;
      heat *= 1.0 - smoothstep(0.72, 1.0, high);
      float seen = smoothstep(0.02, 0.4, heat);
      if (seen < 0.01) discard;
      vec3 fire = mix(vec3(0.95, 0.2, 0.03), vec3(1.25, 0.62, 0.12), smoothstep(0.1, 0.55, heat));
      fire = mix(fire, vec3(1.5, 1.2, 0.55), smoothstep(0.55, 1.15, heat));
      vec4 diffuseColor = vec4(fire, seen * 0.95);`,
    );
};
FIRE.customProgramCacheKey = () => 'tp-flame';

/**
 * Een vlammetje. `open` = een open vuur (kampvuur, fakkel) dat vonken en rook geeft; anders zit het in een
 * dicht lantaarnhuisje en flakkert het alleen (zie fireFx in sync.ts).
 */
export function flame(g: T3.Object3D, x: number, y: number, z: number, s = 1, open = true): T3.Group {
  const f = new T3.Group();
  f.position.set(x, y, z);
  const sheet = new T3.Mesh(SHEET, FIRE);
  sheet.scale.set(0.3 * s, 0.42 * s, 0.3 * s);
  sheet.renderOrder = 3;
  f.add(sheet);
  f.userData.fire = open ? 'open' : 'lamp';
  f.userData.size = s;
  g.add(f);
  return f;
}
