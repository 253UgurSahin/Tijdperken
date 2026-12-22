// De lampen die 's nachts echt licht geven: hooguit zes tegelijk, die het dichtst bij het midden van het beeld staan.
import * as T3 from 'three';

/*
 * Met de gewone lampen van three.js heeft elk materiaal een aparte shader nodig per aantal lampen. Die moesten dan
 * bij de eerste schemering nog gemaakt worden, en dat haperde. Hier zitten de lampen in elke shader, in een lijstje dat
 * stopt bij de eerste lamp die uit is. Overdag is dat meteen de eerste: dan kosten ze niets.
 */

/** Zoveel lampen passen er in het lijstje. */
export const MAX_LAMPS = 6;

/** Voor de shaders, per lamp: plek (gezien vanuit de camera) en hoe ver hij schijnt (0 = uit), en zijn licht. */
const placeAndReach = new Float32Array(MAX_LAMPS * 4),
  light = new Float32Array(MAX_LAMPS * 3);

const chunk = T3.ShaderChunk as Record<string, string>;
chunk.lights_pars_begin += `
uniform vec4 tpLampAt[${MAX_LAMPS}];
uniform vec3 tpLampLight[${MAX_LAMPS}];
`;
const FIRST_LIGHT = 'IncidentLight directLight;';
if (!chunk.lights_fragment_begin.includes(FIRST_LIGHT)) throw new Error('lamps: three.js is veranderd');
chunk.lights_fragment_begin = chunk.lights_fragment_begin.replace(
  FIRST_LIGHT,
  `${FIRST_LIGHT}
#if defined( RE_Direct )
  for ( int i = 0; i < ${MAX_LAMPS}; i ++ ) {
    float reach = tpLampAt[ i ].w;
    if ( reach <= 0.0 ) break;
    vec3 toLamp = tpLampAt[ i ].xyz - geometry.position;
    float far = length( toLamp );
    directLight.direction = toLamp / far;
    directLight.color = tpLampLight[ i ] * pow2( saturate( 1.0 - far / reach ) );
    directLight.visible = true;
    RE_Direct( directLight, geometry, material, reflectedLight );
  }
#endif`,
);
// (three.js deelt een lijst met getallen tussen alle materialen: zo hoeven we hem maar op één plek bij te werken)
for (const name of ['standard', 'physical', 'lambert', 'phong'] as const)
  Object.assign(T3.ShaderLib[name].uniforms, {
    tpLampAt: { value: placeAndReach },
    tpLampLight: { value: light },
  });

/** Een lamp in de wereld. */
export interface Lamp {
  at: T3.Vector3;
  reach: number;
  colour: T3.Color;
  strength: number;
}
const lamps: Lamp[] = Array.from({ length: MAX_LAMPS }, () => ({
  at: new T3.Vector3(),
  reach: 0,
  colour: new T3.Color(),
  strength: 0,
}));
let count = 0,
  allowed = MAX_LAMPS;

/** Hoeveel lampen mogen er op deze beeldkwaliteit echt licht geven? */
export const setLampLimit = (n: number) => (allowed = Math.min(n, MAX_LAMPS));
/** Begin van een beeldje: alle lampen uit. */
export const lampsOff = () => (count = 0);
/** Zet een lamp aan. Zijn ze op, dan gebeurt er niets. */
export function lampOn(x: number, y: number, z: number, reach: number, colour: T3.Color, strength: number) {
  if (count >= allowed) return;
  const lamp = lamps[count++];
  lamp.at.set(x, y, z);
  lamp.reach = reach;
  lamp.colour.copy(colour);
  lamp.strength = strength;
}

const seen = new T3.Vector3();
/** Vlak voor het tekenen: de lampen klaarzetten voor de shaders, gezien vanuit deze camera. */
export function placeLamps(camera: T3.Camera): void {
  for (let i = 0; i < MAX_LAMPS; i++) {
    const { at, reach, colour, strength } = lamps[i];
    placeAndReach[i * 4 + 3] = i < count ? reach : 0;
    if (i >= count) continue;
    seen
      .copy(at)
      .applyMatrix4(camera.matrixWorldInverse)
      .toArray(placeAndReach, i * 4);
    // (three.js rekent bij gewone lampen met een extra π; dat doen we hier net zo)
    light[i * 3] = colour.r * strength * Math.PI;
    light[i * 3 + 1] = colour.g * strength * Math.PI;
    light[i * 3 + 2] = colour.b * strength * Math.PI;
  }
}
/** Teken iets zonder de lampen van de wereld (voor de plaatjes in de menu's). */
export function withoutLamps(draw: () => void): void {
  const first = placeAndReach[3];
  placeAndReach[3] = 0;
  draw();
  placeAndReach[3] = first;
}
