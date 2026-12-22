// Echt licht: de videokaart rekent met lichtsterktes, en pas op het laatst maken we daar schermkleuren van.
import * as T3 from 'three';
import { STYLE } from './style';

/*
 * Een kleur als '#8a6a44' is gemaakt voor een scherm: half zo grijs is daar niet half zoveel licht. Tel je zon,
 * schaduw en lucht bij zulke schermkleuren op, dan worden schaduwen te zwart en kleuren te fel (het speelgoed-uiterlijk).
 * Daarom rekenen we elke kleur vlak voor het belichten om naar echte lichtsterkte. Aan het eind maakt een "film"
 * er weer schermkleuren van: felle delen lopen zacht naar wit, zoals op een foto.
 *
 * Alles in de code (kleuren van modellen, tinten, hoekpunten) blijft dus gewoon in schermkleuren staan. Twee tinten
 * over elkaar heen geeft precies hetzelfde als vroeger: het omrekenen gebeurt daarna.
 */

/** GLSL: schermkleur → lichtsterkte. */
const TO_LIGHT = `vec3 tpLight(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }`;

// De film: eerst de kleuren iets naar elkaar toe (dan verkleurt fel licht niet), dan een zachte S-kromme over de
// lichtstops, en weer uit elkaar. (Dit is "AgX", een bekende formule uit de film- en 3D-wereld.)
const FILM_IN = [
    0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772,
    0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104,
  ],
  FILM_OUT = [
    1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417,
    -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116,
  ];
/** De donkerste en lichtste lichtstop die de film nog kan zien, en de vaste waarden van de S-kromme. */
const FILM_LOW = -12.47393,
  FILM_HIGH = 4.026069,
  CURVE = [15.5, -40.14, 31.96, -6.868, 0.4298, 0.1191, -0.00232];
/** Hoe licht het beeld is, hoeveel contrast het krijgt en hoe kleurig het is. */
const FILM = { exposure: STYLE.brightness, contrast: STYLE.contrast, colour: STYLE.colour };

const glsl = (v: number) => v.toFixed(8);
/** GLSL: lichtsterkte → schermkleur (0..1). Dezelfde rekensom als filmColour hieronder. */
const TO_SCREEN = `vec3 tpFilm(vec3 c) {
  const mat3 filmIn = mat3(${FILM_IN.map(glsl).join(', ')});
  const mat3 filmOut = mat3(${FILM_OUT.map(glsl).join(', ')});
  c = filmIn * (max(c, 0.0) * ${glsl(FILM.exposure)});
  c = clamp((log2(max(c, 1e-6)) - ${glsl(FILM_LOW)}) / ${glsl(FILM_HIGH - FILM_LOW)}, 0.0, 1.0);
  vec3 c2 = c * c, c4 = c2 * c2;
  c = ${glsl(CURVE[0])} * c4 * c2 + ${glsl(CURVE[1])} * c4 * c + ${glsl(CURVE[2])} * c4 + ${glsl(CURVE[3])} * c2 * c
    + ${glsl(CURVE[4])} * c2 + ${glsl(CURVE[5])} * c + ${glsl(CURVE[6])};
  c = pow(max(c, 0.0), vec3(${glsl(FILM.contrast)}));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return clamp(filmOut * mix(vec3(l), c, ${glsl(FILM.colour)}), 0.0, 1.0);
}`;
/**
 * Beide rekensommen, ook voor eigen shaders die niet van een three.js-materiaal komen (zoals de nabewerking).
 * Met een slotje eromheen: komt het stuk twee keer in één shader terecht, dan telt alleen de eerste.
 */
export const LIGHT_GLSL = `#ifndef TP_LIGHT
#define TP_LIGHT
${TO_LIGHT}
${TO_SCREEN}
#endif`;

const lightOf = (c: number) => c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
/** Schermkleur → lichtsterkte (verandert de kleur zelf). */
export function toLight(c: T3.Color): T3.Color {
  return c.setRGB(lightOf(c.r), lightOf(c.g), lightOf(c.b));
}
const curveAt = (light: number) => {
  const x = Math.min(1, Math.max(0, (Math.log2(Math.max(light, 1e-6)) - FILM_LOW) / (FILM_HIGH - FILM_LOW)));
  let v = 0;
  for (const k of CURVE) v = v * x + k; // (de kromme is een veelterm van graad 6)
  return Math.pow(Math.max(v, 0), FILM.contrast);
};
const mul = (m: number[], row: number, r: number, g: number, b: number) =>
  m[row] * r + m[row + 3] * g + m[row + 6] * b;
/** Lichtsterkte → schermkleur (verandert de kleur zelf): dezelfde film als in de shader. */
export function toScreen(c: T3.Color): T3.Color {
  const e = FILM.exposure,
    r = curveAt(mul(FILM_IN, 0, c.r, c.g, c.b) * e),
    g = curveAt(mul(FILM_IN, 1, c.r, c.g, c.b) * e),
    b = curveAt(mul(FILM_IN, 2, c.r, c.g, c.b) * e),
    l = 0.2126 * r + 0.7152 * g + 0.0722 * b,
    mix = (v: number) => l + (v - l) * FILM.colour,
    clamp = (v: number) => Math.min(1, Math.max(0, v));
  return c.setRGB(
    clamp(mul(FILM_OUT, 0, mix(r), mix(g), mix(b))),
    clamp(mul(FILM_OUT, 1, mix(r), mix(g), mix(b))),
    clamp(mul(FILM_OUT, 2, mix(r), mix(g), mix(b))),
  );
}

// ---- De bouwstenen van three.js aanpassen (één keer, voor alle materialen) ----

const chunk = T3.ShaderChunk as Record<string, string>;
/** Vervang een stukje tekst in een bouwsteen; staat het er niet (andere versie van three.js), dan meteen een fout. */
function patch(source: string, find: string, put: string): string {
  if (!source.includes(find)) throw new Error('truelight: bouwsteen van three.js is veranderd: ' + find);
  return source.replace(find, put);
}
chunk.common += '\n' + LIGHT_GLSL;
// De schaduwkaart is een plaatje met dieptes. Die moet elke videokaart nauwkeurig lezen ('highp'), anders krijgen vlakken
// strepen: sommige kaarten, zoals die in een Mac, ronden plaatjes grof af als je dat er niet bij zegt.
chunk.shadowmap_pars_fragment = chunk.shadowmap_pars_fragment.replaceAll('sampler2D', 'highp sampler2D');
// Belichte materialen: de eigen kleur en het eigen licht omrekenen, vlak voor de lampen worden opgeteld
const LIT =
  'diffuseColor.rgb = tpLight(diffuseColor.rgb);\ntotalEmissiveRadiance = tpLight(totalEmissiveRadiance);\n';
for (const name of ['lights_physical_fragment', 'lights_lambert_fragment', 'lights_phong_fragment'])
  chunk[name] = LIT + chunk[name];
// Materialen zonder belichting (vuur, ringen, rook, regen): hun kleur meteen omrekenen
T3.ShaderLib.basic.fragmentShader = patch(
  T3.ShaderLib.basic.fragmentShader,
  'reflectedLight.indirectDiffuse *= diffuseColor.rgb;',
  'reflectedLight.indirectDiffuse *= tpLight(diffuseColor.rgb);',
);
for (const name of ['points', 'sprite', 'dashed'] as const)
  T3.ShaderLib[name].fragmentShader = patch(
    T3.ShaderLib[name].fragmentShader,
    'outgoingLight = diffuseColor.rgb;',
    'outgoingLight = tpLight(diffuseColor.rgb);',
  );
// De nevel hoort bij het licht en komt er dus bij vóór de film (three.js doet het erna)
chunk.tonemapping_fragment =
  `#ifdef USE_FOG
    gl_FragColor.rgb = mix(gl_FragColor.rgb, tpLight(fogColor), smoothstep(fogNear, fogFar, vFogDepth));
  #endif
  ` + chunk.tonemapping_fragment;
chunk.fog_fragment = '';
// De film zelf, voor beeld dat zonder nabewerking (of met gewone kleuren) getekend wordt: zie post.ts
chunk.tonemapping_pars_fragment =
  LIGHT_GLSL +
  '\n' +
  patch(
    chunk.tonemapping_pars_fragment,
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    'vec3 CustomToneMapping( vec3 color ) { return tpFilm( color * toneMappingExposure ); }',
  );
