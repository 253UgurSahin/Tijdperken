// Het oppervlak van gebouwen in de 3D-wereld: per soort materiaal een eigen patroon met reliëf, en de lucht als spiegelbeeld.
import * as T3 from 'three';
import { hash2 } from '../util/random';
import { SURFACE } from '../util/surfacekind';
import { MATERIAL_PARS, MATERIAL_UNIFORMS } from './matload';

/*
 * De modellen bestaan uit effen gekleurde vormen. Hier krijgen ze een echt oppervlak, op twee manieren:
 *  1. Meteen bij het starten, en altijd op beeldkwaliteit Laag: de videokaart rekent per pixel uit waar een voeg, een
 *     naad of een dakpan zit, op basis van de plek in de wereld. Van ver vervagen die patronen, anders flikkeren ze.
 *  2. Zodra de foto's van echte materialen geladen zijn (zie matload.ts), lopen die eroverheen. Elk hoekpunt weet welk
 *     materiaal het is en welk plekje van het plaatje erbij hoort (zie bakeSurface in kit.ts en unfold.ts).
 */

/** Een klein plaatje met korrel (toevallig grijs, gemiddeld 0,6): de basis voor steenkorrel, houtnerf en vlekken. */
export const GRAIN = (() => {
  const n = 128,
    data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const v = 110 + Math.floor(hash2(i % n, (i / n) | 0, 3) * 90);
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const t = new T3.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T3.RepeatWrapping;
  // Met verkleinde versies (mipmaps): van ver wordt de korrel vanzelf egaal grijs in plaats van te gaan flikkeren
  t.magFilter = T3.LinearFilter;
  t.minFilter = T3.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
})();

/**
 * De lucht als plaatje rondom (blauw boven, licht bij de horizon, donker gras onder): glimmende dingen zoals
 * metaal en glas spiegelen dit. Zonder dit plaatje spiegelt metaal niets en ziet het er dof en donker uit.
 * De zon zit er niet in: die geeft zelf al een glimplek, en hij beweegt over de dag.
 */
export const SKY_ENV = (() => {
  const w = 64,
    h = 32,
    data = new Uint16Array(w * h * 4);
  const half = T3.DataUtils.toHalfFloat;
  const ZENITH = [0.34, 0.52, 0.92],
    HORIZON = [1.05, 1.08, 1.12],
    GROUND = [0.3, 0.34, 0.22];
  for (let y = 0; y < h; y++) {
    // up: -1 = recht omlaag, 0 = de horizon, 1 = recht omhoog
    const up = Math.sin(((y + 0.5) / h - 0.5) * Math.PI);
    // Boven de horizon van licht naar blauw; eronder snel naar de kleur van de grond
    const mixTo = up >= 0 ? ZENITH : GROUND,
      k = up >= 0 ? Math.pow(up, 0.55) : Math.min(1, -up * 6);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) data[i + c] = half(HORIZON[c] + (mixTo[c] - HORIZON[c]) * k);
      data[i + 3] = half(1);
    }
  }
  const t = new T3.DataTexture(data, w, h, T3.RGBAFormat, T3.HalfFloatType);
  t.mapping = T3.EquirectangularReflectionMapping;
  t.magFilter = t.minFilter = T3.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

// Alle glimmende materialen: zij spiegelen de lucht, en 's nachts minder (zie setSkyShine)
const SHINY: T3.MeshStandardMaterial[] = [];
let skyShine = 1;
/** Laat dit materiaal de lucht spiegelen. `strength`: hoe sterk (1 = gewoon). */
export function reflectSky<M extends T3.MeshStandardMaterial>(m: M, strength = 1): M {
  m.envMap = SKY_ENV;
  m.userData.sky = strength;
  m.envMapIntensity = strength * skyShine;
  SHINY.push(m);
  return m;
}
/** Hoe licht de lucht is (1 = overdag, bijna 0 = nacht): zo sterk spiegelen de glimmende materialen. */
export function setSkyShine(k: number): void {
  if (Math.abs(k - skyShine) < 0.01) return;
  skyShine = k;
  for (const m of SHINY) m.envMapIntensity = (m.userData.sky as number) * k;
}

// Het plaatje van de lucht geeft alleen spiegeling, geen extra strooilicht: dat doet het hemellicht al
// (zie lighting.ts), en dat kleurt mee met dag, nacht en weer.
T3.ShaderChunk.lights_fragment_maps = T3.ShaderChunk.lights_fragment_maps.replace(
  'iblIrradiance += getIBLIrradiance( geometry.normal );',
  '',
);

const S = SURFACE;
/** Waarden die de shader nodig heeft (uniforms): het korrelplaatje en de echte materialen. */
export const surfaceUniforms = () => ({ uGrain: { value: GRAIN }, ...MATERIAL_UNIFORMS });

/**
 * Bovenaan de vertex-shader: wat het oppervlak is en de plek in de wereld gaan mee naar elke pixel. surf = de plek op
 * het plaatje (opzij, omhoog), de laag van het materiaal (-1: geen) en het soort patroon.
 */
export const SURFACE_VERTEX_PARS = 'attribute vec4 surf;\nvarying vec4 vSurf;\nvarying vec3 vWp;';
/** In de vertex-shader, na worldpos_vertex. */
export const SURFACE_VERTEX = `vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vSurf = surf;`;
/** Bovenaan de pixel-shader. */
export const SURFACE_FRAGMENT_PARS = `varying vec3 vWp;
varying vec4 vSurf;
uniform sampler2D uGrain;
uniform float uWind;
${MATERIAL_PARS}
// Een vast toevalsgetal (0..1) bij een vakje: elke steen, plank of dakpan zijn eigen tint
float tpHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// Hoeveel diepte een voeg of naad nog krijgt. \`perPixel\`: hoeveel van een steen of plank er in één pixel past. De diepte
// verdwijnt van ver veel eerder dan de kleur: een voeg van één pixel breed geeft anders losse zwarte en witte puntjes.
float tpDeep(float perPixel) { return clamp(1.3 - perPixel * 16.0, 0.0, 1.0); }`;

/**
 * De kleur van het oppervlak (na color_fragment). Zet ook klaar voor verderop: snowGrain (de grillige rand van
 * de sneeuw), tpRelief (hoe hoog het oppervlak hier ligt, in tegels: voegen en naden liggen dieper), tpMetal, tpWater,
 * en tpReal (hoe ver het echte materiaal al in beeld is) met zijn helling en ruwheid in tpBump.
 */
export const SURFACE_COLOUR = `
  float snowGrain = 0.0;
  float tpRelief = 0.0;
  float tpMetal = 0.0;
  float tpWater = 0.0;
  float tpReal = 0.0;
  vec3 tpBump = vec3(0.5, 0.5, 1.0);
  {
    // De richting van dit vlak in de wereld. (Uit de vorm zelf, en niet uitgerekend uit buurpixels: dat is
    // net niet precies genoeg, en dan verspringen de dakpannen per pixel en wordt het dak één en al ruis.)
    vec3 fn = inverseTransformDirection(normalize(vNormal), viewMatrix);
    float standing = 1.0 - smoothstep(0.35, 0.65, abs(fn.y));
    // Het plaatje over het vlak heen, langs de as waar het vlak naar kijkt: uv.x loopt opzij, uv.y omhoog
    vec2 uv = abs(fn.y) > 0.5 ? vWp.xz : (abs(fn.x) > abs(fn.z) ? vWp.zy : vWp.xy);
    float grain = texture2D(uGrain, uv * 0.5).r;
    float fade = clamp(1.0 - fwidth(uv.x * 0.5) * 12.0, 0.0, 1.0);
    snowGrain = (grain - 0.6) * fade;
    float kind = floor(vSurf.w + 0.5);
    float tone = 1.0 + (grain - 0.6) * 0.4 * fade;
    // (de korrel zelf geeft geen reliëf: dat wordt ruis; alleen voegen, naden, nerven en pannen)
    // Langs een schuin dak: 'along' loopt evenwijdig aan de dakrand, 'down' meet de afstand langs het dak omlaag
    vec3 along = normalize(cross(vec3(0.0, 1.0, 0.0), fn) + vec3(1e-4, 0.0, 0.0));
    float down = vWp.y / max(0.25, sqrt(1.0 - fn.y * fn.y));

    if (kind == ${S.masonry}.0) {
      // Metselwerk: liggende voegen om de 9 cm en staande om de 18 cm, elke rij een halve steen verschoven.
      // Zacht van rand, en weg zodra ze kleiner dan een pixel worden. Elke steen een eigen tint.
      // De voeg ligt op elk heel getal: precies daar springt de volgende rij een halve steen op.
      float row = vWp.y * 11.1;
      float column = uv.x * 5.55;
      float wideY = fwidth(row), wideX = fwidth(column);
      float seen = clamp(1.0 - max(wideX, wideY) * 5.0, 0.0, 1.0) * standing;
      float across = column + 0.5 * mod(floor(row), 2.0);
      float seamY = 1.0 - smoothstep(0.06, 0.06 + wideY, 0.5 - abs(fract(row) - 0.5));
      float seamX = 1.0 - smoothstep(0.04, 0.04 + wideX, 0.5 - abs(fract(across) - 0.5));
      float seam = max(seamY, seamX * 0.8) * seen;
      float brick = tpHash(vec2(floor(row), floor(across)));
      tone *= (1.0 - 0.22 * seam) * (1.0 + (brick - 0.5) * 0.11 * seen);
      tpRelief -= seam * 0.006 * tpDeep(wideY);
    } else if (kind == ${S.wood}.0) {
      // Planken naast elkaar, met een donkere naad ertussen; elke plank een eigen tint en een nerf in de lengte
      float board = uv.x * 7.0;
      float bw = fwidth(board);
      float seen = clamp(1.0 - bw * 4.0, 0.0, 1.0);
      float gap = (1.0 - smoothstep(0.05, 0.05 + bw, abs(fract(board) - 0.5))) * seen;
      float plank = tpHash(vec2(floor(board + 0.5), 3.0));
      float nerf = texture2D(uGrain, vec2(uv.x * 0.7, uv.y * 0.045) + plank).r;
      tone *= (1.0 - 0.3 * gap) * (1.0 + (plank - 0.5) * 0.2 * seen) * (1.0 + (nerf - 0.6) * 0.45);
      tpRelief += (nerf - 0.6) * 0.002 - gap * 0.01 * tpDeep(bw);
    } else if (kind == ${S.beamFlat}.0 || kind == ${S.beamUp}.0) {
      // Een balk of paal: geen naden, alleen de houtnerf in de lengterichting
      vec2 guv = kind == ${S.beamUp}.0 ? vec2(uv.x * 0.7, uv.y * 0.045) : vec2(uv.x * 0.045, uv.y * 0.7);
      float nerf = texture2D(uGrain, guv).r;
      tone *= 1.0 + (nerf - 0.6) * 0.45;
      tpRelief += (nerf - 0.6) * 0.002;
    } else if (kind == ${S.tiles}.0) {
      // Dakpannen: bolle banen langs het dak omlaag, donker in de naad ertussen; elke pan een eigen tint
      float sloped = smoothstep(0.12, 0.3, abs(fn.y)) * (1.0 - smoothstep(0.96, 0.995, abs(fn.y)));
      float column = dot(vWp, along) * 10.0;
      float seen = clamp(1.0 - fwidth(column) * 3.0, 0.0, 1.0) * sloped;
      float rib = abs(fract(column) - 0.5) * 2.0;
      float pan = tpHash(vec2(floor(column), floor(down * 9.0)));
      tone *= (1.0 - 0.26 * smoothstep(0.55, 1.0, rib) * seen) * (1.0 + (pan - 0.5) * 0.16 * seen);
      tpRelief -= rib * rib * 0.014 * seen;
    } else if (kind == ${S.thatch}.0) {
      // Riet: lange lichte en donkere strepen langs het dak omlaag
      float straw = texture2D(uGrain, vec2(dot(vWp, along) * 0.9, down * 0.05)).r;
      tone *= 1.0 + (straw - 0.6) * 0.6;
      tpRelief += (straw - 0.6) * 0.004;
    } else if (kind == ${S.plaster}.0) {
      // Pleister en beton: geen voegen, wel grote zachte vlekken (weer en vocht)
      float blot = texture2D(uGrain, uv * 0.045 + 0.3).r;
      tone *= 1.0 + (blot - 0.6) * 0.2;
    } else if (kind == ${S.metal}.0) {
      // Metaal: glad (bijna geen korrel) en spiegelend; dat laatste regelen we verderop
      tone = 1.0 + (grain - 0.6) * 0.1 * fade;
      tpMetal = 1.0;
    } else if (kind == ${S.water}.0) {
      // Water: geen korrel, en geen sneeuw die blijft liggen; het glimmen en rimpelen regelen we verderop
      tone = 1.0;
      snowGrain = -2.0;
      tpWater = 1.0;
    }
    vec3 skin = vec3(tone);
    #ifdef TP_TEX
      // Het echte materiaal: gemiddeld 0,5, dus maal twee, en zo krijgt een muur de kleur van zijn model
      vec3 at = vec3(vSurf.x, -vSurf.y, max(0.0, floor(vSurf.z + 0.5)));
      vec4 photo = texture(uMatA, at);
      tpBump = texture(uMatN, at).rgb;
      tpReal = vSurf.z > -0.5 ? uTexMix : 0.0;
      // Weer en tijd: grote zachte vlekken, en onderaan een muur opgespat vuil
      float blot = texture2D(uGrain, uv * 0.045 + 0.3).r - 0.6;
      float splash = (1.0 - smoothstep(0.02, 0.3 + blot, vWp.y)) * standing;
      vec3 worn = photo.rgb * 2.0 * (1.0 + blot * 0.5) * mix(vec3(1.0), vec3(0.72, 0.66, 0.58), splash);
      skin = mix(skin, worn, tpReal);
      snowGrain = mix(snowGrain, blot * 0.6 + (photo.a - 0.5) * 0.25, tpReal);
      tpRelief *= 1.0 - tpReal;
    #endif
    diffuseColor.rgb *= skin;
  }`;

/**
 * Het reliëf (na normal_fragment_maps, daar is de richting van het vlak bekend): waar het oppervlak dieper ligt
 * (een voeg, een naad) kantelt het vlak een beetje, zodat het licht erin valt zoals bij echte stenen en planken.
 * Metaal wordt hier ook glad en spiegelend gemaakt. Beeldkwaliteit Laag (zonder TP_TEX) slaat de diepte over.
 */
export const SURFACE_RELIEF = `
  {
    roughnessFactor = mix(roughnessFactor, 0.42, tpMetal);
    metalnessFactor = mix(metalnessFactor, 0.7, tpMetal);
    #ifdef TP_TEX
      vec3 tpPx = dFdx(-vViewPosition), tpPy = dFdy(-vViewPosition);
      vec3 tpR1 = cross(tpPy, normal), tpR2 = cross(normal, tpPx);
      float tpDet = dot(tpPx, tpR1);
      vec3 tpGrad = sign(tpDet) * (dFdx(tpRelief) * tpR1 + dFdy(tpRelief) * tpR2);
      // (2.5: iets overdreven, anders zie je het op deze kleine schaal niet)
      normal = normalize(abs(tpDet) * normal - tpGrad * 2.5);
      if (tpReal > 0.0) {
        // De helling uit de foto. Welke kant "opzij" en "omhoog" van het plaatje op wijzen, volgt uit hoe de plek op
        // het plaatje van pixel tot pixel verandert.
        vec2 tpU = dFdx(vSurf.xy), tpV = dFdy(vSurf.xy);
        vec3 tpAcross = cross(tpPy, normal), tpDown = cross(normal, tpPx);
        vec3 tpSide = tpAcross * tpU.x + tpDown * tpV.x, tpUp = tpAcross * tpU.y + tpDown * tpV.y;
        float tpScale = inversesqrt(max(1e-20, max(dot(tpSide, tpSide), dot(tpUp, tpUp)))) * sign(tpDet);
        vec2 tpTilt = (tpBump.xy * 2.0 - 1.0) * tpReal;
        normal = normalize(normal * sqrt(max(0.05, 1.0 - dot(tpTilt, tpTilt))) +
          (tpSide * tpTilt.x + tpUp * tpTilt.y) * tpScale);
        roughnessFactor = mix(roughnessFactor, clamp(tpBump.z, 0.25, 1.0), tpReal);
        metalnessFactor = mix(metalnessFactor, 0.55 * tpMetal, tpReal);
      }
    #endif
    if (tpWater > 0.5) {
      // Kleine rimpels die langzaam door elkaar lopen: daarin breekt het beeld van de lucht en de zon
      vec2 at = vWp.xz * 9.0;
      vec2 ripple = vec2(cos(at.x * 1.3 + at.y * 0.7 + uWind * 1.9) + cos(at.y * 2.3 - at.x * 0.4 - uWind * 1.3),
        sin(at.y * 1.1 - at.x * 0.6 + uWind * 1.6) + cos(at.x * 2.1 + uWind * 1.1)) * 0.045;
      normal = normalize((viewMatrix * vec4(ripple.x, 1.0, ripple.y, 0.0)).xyz);
      roughnessFactor = 0.1;
      metalnessFactor = 0.12;
    }
  }`;
