// Het uiterlijk van figuren op de videokaart: botten bewegen, kleuren per persoon, en stof, huid, haar en metaal.
import * as T3 from 'three';
import { reflectSky } from '../surface';
import { LIGHT_GLSL } from '../truelight';
import { BONE_SLOTS } from './rig';
import { KIND } from './shape';

/** De animatietabel is opgevouwen: zoveel houdingen onder elkaar, daarna verder in de kolommen ernaast. */
export const POSES_PER_COLUMN = 512;
const TEXELS = BONE_SLOTS * 3;

/** Dingen die voor alle figuren gelijk zijn (de shader leest ze elk beeldje). */
export const FIGURE_UNIFORMS = {
  /** Alle houdingen van alle bewegingen (zie bake.ts). */
  uPoses: { value: null as T3.DataTexture | null },
  /** Fijne patronen (plooien, haren) aan of uit: uit op lage kwaliteit. */
  uFine: { value: 1 },
  /** Hoeveel licht een figuur zelf geeft: zo blijven ze ook in de schaduw van bomen goed te volgen. */
  uOwnLight: { value: 0.3 },
};

/*
 * Bovenaan de vertex-shader. Per hoekpunt: fBones (bot 1, bot 2, aandeel van bot 1, los deel) en fLook (materiaal,
 * eigen kleur, draait mee met de koepel). Per figuur: iPlace (x, hoogte, z, draaiing), iMove (houding nu, vorige
 * houding, hoeveel die nog meetelt, grootte), iTint (vier kleuren) en iMore (teamkleur, losse delen, flits en
 * zichtbaarheid, draaiing van de koepel).
 */
const VERTEX_PARS = `
attribute vec4 fBones;
attribute vec4 fLook;
attribute vec4 iPlace;
attribute vec4 iMove;
attribute vec4 iTint;
attribute vec4 iMore;
uniform highp sampler2D uPoses;

vec4 poseTexel(int column, int row) {
  return texelFetch(uPoses, ivec2((row / ${POSES_PER_COLUMN}) * ${TEXELS} + column, row % ${POSES_PER_COLUMN}), 0);
}
// Tel de stand van een bot in deze houding op, voor een deel (share)
void addBone(int bone, int row, float share, inout vec4 rx, inout vec4 ry, inout vec4 rz) {
  int c = bone * 3;
  rx += poseTexel(c, row) * share;
  ry += poseTexel(c + 1, row) * share;
  rz += poseTexel(c + 2, row) * share;
}
void addPose(int row, float share, inout vec4 rx, inout vec4 ry, inout vec4 rz) {
  float first = fBones.z / 255.0;
  if (first > 0.0) addBone(int(fBones.x), row, share * first, rx, ry, rz);
  if (first < 1.0) addBone(int(fBones.y), row, share * (1.0 - first), rx, ry, rz);
}
// Hoort dit deel (hoed, gereedschap, vracht) bij dit figuur?
bool partShown() {
  int part = int(fBones.w + 0.5);
  return part == 0 || ((int(iMore.y + 0.5) >> (part - 1)) & 1) == 1;
}
// De plek en richting van dit hoekpunt in de wereld
void figureVertex(out vec3 at, out vec3 facing) {
  if (!partShown()) {
    at = vec3(iPlace.x, -50.0, iPlace.z); // alle punten van een verborgen deel vallen samen: niets te zien
    facing = vec3(0.0, 1.0, 0.0);
    return;
  }
  vec4 rx = vec4(0.0), ry = vec4(0.0), rz = vec4(0.0);
  int row = int(iMove.x);
  float next = iMove.x - float(row), now = 1.0 - iMove.z;
  addPose(row, now * (1.0 - next), rx, ry, rz);
  if (next > 0.0) addPose(row + 1, now * next, rx, ry, rz);
  if (iMove.z > 0.0) addPose(int(iMove.y), iMove.z, rx, ry, rz);
  vec4 rest = vec4(position, 1.0);
  vec3 p = vec3(dot(rx, rest), dot(ry, rest), dot(rz, rest));
  vec3 n = vec3(dot(rx.xyz, normal), dot(ry.xyz, normal), dot(rz.xyz, normal));
  // De koepel van een voertuig draait om het midden naar zijn doel
  if (fLook.z > 0.5) {
    float ca = cos(iMore.w), sa = sin(iMore.w), pivot = (fLook.w - 128.0) * 0.05, pz = p.z - pivot;
    p = vec3(p.x * ca + pz * sa, p.y, pz * ca - p.x * sa + pivot);
    n = vec3(n.x * ca + n.z * sa, n.y, n.z * ca - n.x * sa);
  }
  // Een treffer: het bovenlijf schokt even naar achteren
  p.z -= floor(iMore.z) / 255.0 * 0.09 * p.y;
  float c = cos(iPlace.w), s = sin(iPlace.w);
  p *= iMove.w;
  at = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s) + iPlace.xyz;
  facing = normalize(vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s));
}
`;

/** Een kleur als één getal ('#8a6a44' wordt 0x8a6a44): zo past een kleur in één getal per figuur. */
export const packColour = (hex: string): number => parseInt(hex.slice(1), 16);
const UNPACK = `
vec3 unpackColour(float v) {
  float r = floor(v / 65536.0), g = floor((v - r * 65536.0) / 256.0), b = v - r * 65536.0 - g * 256.0;
  return vec3(r, g, b) / 255.0;
}
`;
/** Flits (0..1) en zichtbaarheid (0..1) samen in één getal: het hele deel is de flits, de rest hoe zichtbaar. */
export const packGlow = (flash: number, shown: number): number =>
  Math.round(Math.min(1, flash) * 255) + Math.min(0.999, Math.max(0, shown));

const VARYINGS = `
varying vec3 vRest;
varying vec3 vTone;
varying vec3 vHairTone;
varying float vKind;
varying float vFlash;
varying float vShown;
varying float vScroll;
varying float vWorn;
`;

const MAIN_VERTEX = `
  vec3 figureAt, figureFacing;
  figureVertex(figureAt, figureFacing);
  vRest = position;
  vKind = fLook.x;
  vWorn = fLook.z > 0.5 ? 0.0 : fLook.w / 255.0;
  vec3 tint = vec3(1.0);
  int slot = int(fLook.y + 0.5);
  if (slot == 1) tint = unpackColour(iTint.x);
  else if (slot == 2) tint = unpackColour(iTint.y);
  else if (slot == 3) tint = unpackColour(iTint.z);
  else if (slot == 4) tint = unpackColour(iTint.w);
  else if (slot == 5) tint = unpackColour(iMore.x);
  vTone = color * tint;
  vHairTone = unpackColour(iTint.z);
  vFlash = floor(iMore.z) / 255.0;
  vShown = fract(iMore.z);
  vScroll = iMove.y;
  vec3 objectNormal = figureFacing;
`;

const FRAGMENT_PARS = `
uniform float uFine;
uniform float uOwnLight;
// Zachte ruis: een vast toevalsgetal per hokje, vloeiend ertussen
float figHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float figNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float near = mix(mix(figHash(i), figHash(i + vec3(1.0, 0.0, 0.0)), f.x),
    mix(figHash(i + vec3(0.0, 1.0, 0.0)), figHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
  float far = mix(mix(figHash(i + vec3(0.0, 0.0, 1.0)), figHash(i + vec3(1.0, 0.0, 1.0)), f.x),
    mix(figHash(i + vec3(0.0, 1.0, 1.0)), figHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
  return mix(near, far, f.z);
}
`;

const K = KIND;
/** De kleur (na color_fragment), en klaarzetten: figRough (ruwheid), figMetal en figBump (reliëf in meters). */
const COLOUR = `
  if (vShown < 0.99) {
    // Verdwijnen: steeds meer pixels weglaten, in een vast fijn patroon
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (grain > vShown) discard;
  }
  float figKind = floor(vKind + 0.5);
  float figRough = 0.9, figMetal = 0.0, figBump = 0.0;
  // (figLean duwt de lichtrichting opzij: zo ligt elke munt een beetje anders)
  vec3 figGlow = vec3(0.0), figLean = vec3(0.0);
  diffuseColor.rgb *= vTone;
  // Hoe groot een pixel is op het figuur (in meters). Een patroon doet pas mee als het een paar pixels groot is,
  // anders flikkert het: figSee(maat) geeft 0 (te klein) tot 1.
  float figPixel = max(length(dFdx(vRest)), length(dFdy(vRest)));
  #define figSee(size) (uFine * clamp((size) / (figPixel * 2.2) - 0.7, 0.0, 1.0))
  if (figKind == ${K.face}.0 && uFine > 0.0) {
    // Een gezicht: oogkassen, ogen, wenkbrauwen, mond en blos
    float side = abs(vRest.x), front = smoothstep(0.035, 0.065, vRest.z);
    float soft = figPixel * 0.9, clear = figSee(0.02);
    vec3 skin = diffuseColor.rgb;
    float socket = 1.0 - smoothstep(0.6, 2.4, length(vec2((side - 0.031) / 0.017, (vRest.y - 1.640) / 0.013)));
    skin *= 1.0 - (0.34 - 0.08 * clear) * socket * front;
    vec2 eye = vec2((side - 0.0315) / 0.0135, (vRest.y - 1.6365) / 0.0068);
    float white = (1.0 - smoothstep(1.0 - soft * 60.0, 1.0 + soft * 60.0, length(eye))) * front * clear;
    float iris = 1.0 - smoothstep(0.0045, 0.0045 + soft, length(vec2(side - 0.0312, vRest.y - 1.637)));
    skin = mix(skin, mix(vec3(0.78, 0.76, 0.72), vec3(0.09, 0.06, 0.045), iris), white * 0.9);
    float browLine = abs(vRest.y - 1.6575 - (side - 0.03) * 0.1 + max(0.0, side - 0.04) * 0.45);
    float brow = (1.0 - smoothstep(0.0035, 0.0055 + soft, browLine))
      * smoothstep(0.012, 0.018, side) * (1.0 - smoothstep(0.046, 0.053, side)) * front;
    skin = mix(skin, mix(skin * 0.45, vHairTone, 0.5), brow * 0.7);
    float lips = (1.0 - smoothstep(0.0035, 0.0045 + soft, abs(vRest.y - 1.5775)))
      * (1.0 - smoothstep(0.018, 0.026, side)) * front;
    skin = mix(skin, skin * vec3(0.82, 0.62, 0.6), lips * 0.8);
    float blush = 1.0 - smoothstep(0.2, 1.0, length(vec2((side - 0.043) / 0.026, (vRest.y - 1.607) / 0.022)));
    skin *= mix(vec3(1.0), vec3(1.03, 0.955, 0.94), blush * front);
    diffuseColor.rgb = skin;
  }
  if (figKind <= ${K.face}.0) {
    figRough = 0.62;
  } else if (figKind == ${K.hair}.0) {
    // Haar: lokken, plukken en losse haren van boven naar beneden
    float curl = figNoise(vec3(vRest.x * 27.0, vRest.y * 5.0, vRest.z * 27.0)), seeCurl = figSee(0.04);
    diffuseColor.rgb *= mix(1.0, 0.72 + 0.56 * curl, seeCurl);
    float lock = figNoise(vec3(vRest.x * 48.0, vRest.y * 7.0, vRest.z * 48.0)),
      strand = figNoise(vec3(vRest.x * 150.0, vRest.y * 16.0, vRest.z * 150.0));
    float seeLock = figSee(0.02), seeStrand = figSee(0.007);
    diffuseColor.rgb *= mix(1.0, 0.76 + 0.48 * lock, seeLock) * mix(1.0, 0.8 + 0.4 * strand, seeStrand);
    figBump = curl * 0.012 * seeCurl + lock * 0.008 * seeLock + strand * 0.003 * seeStrand;
    figRough = 0.84;
  } else if (figKind == ${K.cloth}.0) {
    // Stof: brede plooien die naar beneden lopen, en vlekjes in de wol
    float folds = figNoise(vec3(vRest.x * 15.0, vRest.y * 4.5, vRest.z * 15.0 + 7.0)),
      small = figNoise(vRest * vec3(48.0, 26.0, 48.0));
    float seeFolds = figSee(0.06), seeSmall = figSee(0.02);
    diffuseColor.rgb *= mix(1.0, 0.9 + 0.2 * folds, seeFolds) * mix(1.0, 0.95 + 0.1 * small, seeSmall);
    figBump = folds * 0.022 * seeFolds + small * 0.003 * seeSmall;
    figRough = 0.94;
  } else if (figKind == ${K.leather}.0) {
    float worn = figNoise(vRest * 34.0), see = figSee(0.03);
    diffuseColor.rgb *= mix(1.0, 0.86 + 0.3 * worn * worn, see);
    figBump = worn * 0.005 * see;
    figRough = 0.62;
  } else if (figKind == ${K.fur}.0) {
    // Bont: vlekken, plukken en losse haren
    float blotch = figNoise(vRest * 13.0),
      tuft = figNoise(vec3(vRest.x * 32.0, vRest.y * 14.0, vRest.z * 32.0)),
      wisp = figNoise(vec3(vRest.x * 80.0, vRest.y * 30.0, vRest.z * 80.0));
    float seeTuft = figSee(0.03), seeWisp = figSee(0.013);
    diffuseColor.rgb *= mix(1.0, 0.8 + 0.4 * blotch, figSee(0.07));
    diffuseColor.rgb *= mix(1.0, 0.76 + 0.48 * tuft, seeTuft) * mix(1.0, 0.8 + 0.4 * wisp, seeWisp);
    figBump = tuft * 0.022 * seeTuft + wisp * 0.007 * seeWisp;
    figRough = 1.0;
  } else if (figKind == ${K.metal}.0) {
    float dent = figNoise(vRest * 30.0), see = figSee(0.033);
    diffuseColor.rgb *= mix(1.0, 0.88 + 0.2 * dent, see);
    figBump = dent * 0.0025 * see;
    figRough = 0.36 + 0.16 * dent * see;
    figMetal = 0.72;
  } else if (figKind == ${K.mail}.0) {
    // Maliën: een fijn, glinsterend korreltje over een zwaar hangend hemd
    float hang = figNoise(vec3(vRest.x * 15.0, vRest.y * 6.0, vRest.z * 15.0)),
      ring = figNoise(vRest * vec3(70.0, 90.0, 70.0));
    float seeHang = figSee(0.06), seeRing = figSee(0.013);
    diffuseColor.rgb *= mix(1.0, 0.86 + 0.28 * hang, seeHang) * mix(0.86, 0.55 + 0.7 * ring, seeRing);
    figBump = ring * 0.006 * seeRing + hang * 0.014 * seeHang;
    figRough = 0.5;
    figMetal = 0.6;
  } else if (figKind == ${K.wood}.0) {
    float grain = figNoise(vec3(vRest.x * 90.0, vRest.y * 8.0, vRest.z * 90.0)), see = figSee(0.012);
    diffuseColor.rgb *= mix(1.0, 0.82 + 0.32 * grain, see);
    figBump = grain * 0.004 * see;
    figRough = 0.82;
  } else if (figKind == ${K.stone}.0) {
    float chip = figNoise(vRest * 40.0), see = figSee(0.025);
    diffuseColor.rgb *= mix(1.0, 0.8 + 0.4 * chip, see);
    figBump = chip * 0.014 * see;
    figRough = 0.75;
  } else if (figKind == ${K.paint}.0) {
    // Geverfd staal: wat vuil in de hoeken en onderaan
    float dirt = figNoise(vRest * 9.0) * (0.6 + 0.4 * figNoise(vRest * 40.0));
    diffuseColor.rgb *= 0.88 + 0.2 * dirt;
    figRough = 0.55;
    figMetal = 0.18;
  } else if (figKind == ${K.glow}.0) {
    figGlow = diffuseColor.rgb * 1.25;
    diffuseColor.rgb *= 0.4;
    figRough = 0.4;
  } else if (figKind == ${K.rubber}.0) {
    figRough = 0.88;
  } else if (figKind == ${K.track}.0) {
    // Rupsband: schakels die meelopen met de afgelegde weg
    // (onderaan liggen ze stil op de grond, dus bovenaan gaan ze juist naar voren)
    float link = abs(fract(vRest.z * 7.0 + (vRest.y > 0.42 ? -vScroll : vScroll)) - 0.5) * 2.0;
    diffuseColor.rgb *= mix(0.85, 0.6 + 0.55 * smoothstep(0.25, 0.45, link), figSee(0.07));
    figRough = 0.7;
    figMetal = 0.35;
  } else if (figKind == ${K.glass}.0) {
    figRough = 0.1;
    figMetal = 0.4;
  } else if (figKind == ${K.stripes}.0) {
    // Strepen rond het lijf, en op de mouwen rond de arm
    float along = abs(vRest.x) > 0.2 ? (abs(vRest.x) - 0.17) * 0.616 + (1.397 - vRest.y) * 0.788 : vRest.y;
    float line = smoothstep(0.2, 0.3, abs(fract(along * 15.0) - 0.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.68, 0.58), mix(0.5, line, figSee(0.03)));
    figRough = 0.94;
  } else if (figKind == ${K.camo}.0) {
    // Camouflage: donkere en lichte vlekken door elkaar
    float dark = figNoise(vRest * 12.0), pale = figNoise(vRest * 17.0 + 5.0), see = figSee(0.05);
    vec3 cloth = diffuseColor.rgb;
    cloth = mix(cloth, cloth * vec3(0.5, 0.56, 0.48), smoothstep(0.5, 0.56, dark) * see);
    cloth = mix(cloth, diffuseColor.rgb * vec3(1.45, 1.3, 1.02), smoothstep(0.6, 0.66, pale) * see);
    diffuseColor.rgb = cloth;
    figRough = 0.95;
  } else if (figKind == ${K.coat}.0 || figKind == ${K.pied}.0) {
    // Korte vacht: glanzend, met flauwe vlekken waar de spieren zitten
    float muscle = figNoise(vRest * 7.0), hairs = figNoise(vec3(vRest.x * 60.0, vRest.y * 60.0, vRest.z * 18.0));
    diffuseColor.rgb *= mix(1.0, 0.86 + 0.26 * muscle, figSee(0.12)) * mix(1.0, 0.92 + 0.16 * hairs, figSee(0.02));
    if (figKind == ${K.pied}.0) {
      float patch_ = figNoise(vRest * 3.1 + 11.0) * 0.7 + figNoise(vRest * 7.0) * 0.3;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.77, 0.7), smoothstep(0.5, 0.54, patch_));
    }
    figBump = muscle * 0.02 * figSee(0.12);
    figRough = 0.6;
  } else if (figKind == ${K.scales}.0) {
    // Schubben: elk zijn eigen tint en een bolle bovenkant. De afstand tot de twee dichtstbijzijnde middens zegt waar
    // de naad ertussen loopt.
    vec3 at = vRest * 9.0, cell = floor(at);
    float first = 9.0, second = 9.0, own = 0.0;
    for (int i = 0; i < 27; i++) {
      vec3 c = cell + vec3(float(i % 3), float((i / 3) % 3), float(i / 9)) - 1.0;
      vec3 away = c + 0.5 + 0.38 * (vec3(figHash(c), figHash(c + 17.0), figHash(c + 41.0)) * 2.0 - 1.0) - at;
      float d = dot(away, away);
      if (d < first) {
        second = first;
        first = d;
        own = figHash(c + 5.0);
      } else if (d < second) second = d;
    }
    // (van verder weg wordt de naad zachter, anders gaat hij flikkeren)
    float dome = smoothstep(0.0, 0.32 + figPixel * 14.0, sqrt(second) - sqrt(first)), see = figSee(0.09);
    diffuseColor.rgb *= mix(1.0, (0.55 + 0.52 * dome) * (0.82 + 0.36 * own), see);
    figBump = dome * 0.02 * figSee(0.2);
    figRough = 0.5;
  } else if (figKind == ${K.wing}.0) {
    // Een dun vlies: adertjes en plooien, en het licht schijnt er een beetje doorheen
    float crease = figNoise(vRest * vec3(4.0, 1.4, 4.0)), veins = abs(figNoise(vRest * 6.0 + crease * 2.0) - 0.5) * 2.0;
    diffuseColor.rgb *= mix(1.0, 0.74 + 0.52 * crease, figSee(0.2)) * mix(1.0, 0.86 + 0.16 * smoothstep(0.0, 0.2, veins), figSee(0.06));
    figBump = crease * 0.06 * figSee(0.25);
    figGlow = diffuseColor.rgb * uOwnLight * 0.7;
    figRough = 0.6;
  } else if (figKind == ${K.coins}.0) {
    // Een hoop munten: elk een schijfje dat zijn eigen kant op ligt. De bovenste (het hoogste lot) bepaalt wat je ziet
    vec3 at = vRest * 7.5, cell = floor(at), up = normalize(cross(dFdx(vRest), dFdy(vRest)) + 1e-9), toss = vec3(0.5);
    float best = -1.0, rim = 0.0;
    for (int i = 0; i < 27; i++) {
      vec3 c = cell + vec3(float(i % 3), float((i / 3) % 3), float(i / 9)) - 1.0;
      vec3 r = vec3(figHash(c), figHash(c + 17.0), figHash(c + 41.0));
      if (r.x < best) continue;
      vec3 away = at - (c + 0.5 + 0.8 * (r - 0.5)), axis = normalize(up + 0.8 * (r - 0.5));
      float over = dot(away, axis), far = length(away - axis * over);
      if (far > 0.72 || abs(over) > 0.75) continue;
      best = r.x;
      rim = far / 0.72;
      toss = r;
    }
    float see = figSee(0.15), own = fract(toss.y * 7.31);
    vec3 metal = mix(diffuseColor.rgb, vec3(0.62, 0.62, 0.6), step(0.94, own));
    float shade = best < 0.0 ? 0.22 : (0.72 + 0.55 * own) * (1.0 - 0.45 * smoothstep(0.78, 0.98, rim));
    diffuseColor.rgb = mix(diffuseColor.rgb * 0.8, metal * shade, see);
    figLean = (toss - 0.5) * 1.1 * see;
    figRough = mix(0.5, 0.3, see);
    figMetal = 0.72;
  } else if (figKind == ${K.spook}.0) {
    // Oude scheepsplanken: rijen met naden, een nerf in de lengte en alg onderaan. Langs de rand licht het spook op
    float row = vRest.y * 5.2 + abs(vRest.x) * 0.6, seam = abs(fract(row) - 0.5) * 2.0, plank = figHash(vec3(floor(row), floor(vRest.z * 0.55 + floor(row) * 0.37), 3.0));
    float grain = figNoise(vec3(vRest.x * 22.0, vRest.y * 26.0, vRest.z * 2.2)), slime = figNoise(vRest * vec3(2.0, 1.1, 2.0));
    diffuseColor.rgb *= mix(1.0, (0.76 + 0.42 * plank) * (0.72 + 0.5 * grain) * (1.0 - 0.55 * smoothstep(0.82, 0.97, seam)), figSee(0.1));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.2, 0.15), 0.55 * smoothstep(0.45, 0.75, slime));
    float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
    figGlow = vec3(0.015, 0.16, 0.135) * (0.25 + 1.5 * edge);
    figBump = (grain * 0.008 + 0.012 * smoothstep(0.7, 0.95, 1.0 - seam)) * figSee(0.12);
    figRough = 0.8;
  } else if (figKind == ${K.shroud}.0) {
    // Zeil aan flarden: hoe versleten het doek is (vWorn), hoe meer gaten en rafels
    float rag = figNoise(vRest * vec3(2.3, 1.5, 2.3)) * 0.62 + figNoise(vRest * vec3(9.0, 5.0, 9.0)) * 0.38;
    if (rag < vWorn * 0.62 - 0.03) discard;
    float fold = figNoise(vRest * vec3(4.0, 0.7, 4.0)), stain = figNoise(vRest * 1.3 + 7.0);
    diffuseColor.rgb *= (0.66 + 0.5 * fold) * (0.8 + 0.3 * stain) * (1.0 - 0.45 * smoothstep(0.1, 0.0, rag - vWorn * 0.62 + 0.03));
    figGlow = diffuseColor.rgb * vec3(0.1, 0.34, 0.3);
    figRough = 0.92;
  } else if (figKind == ${K.bark}.0 || figKind == ${K.root}.0) {
    // Schors: diepe groeven in de lengte van de stam, of in de lengte van een wortel (die van het midden af loopt)
    float away = length(vRest.xz), round = atan(vRest.z, vRest.x);
    vec3 run = figKind == ${K.bark}.0 ? vec3(vRest.x * 5.5, vRest.y * 1.1, vRest.z * 5.5) : vec3(round * 9.0, vRest.y * 6.0, away * 1.2);
    float wide = 1.0 - abs(figNoise(run) * 2.0 - 1.0), fine = 1.0 - abs(figNoise(run * 2.7 + 5.0) * 2.0 - 1.0);
    float groove = wide * 0.62 + fine * 0.38, lump = figNoise(vRest * 1.7);
    diffuseColor.rgb *= mix(1.0, 0.42 + 0.95 * smoothstep(0.1, 0.85, groove), figSee(0.12)) * (0.8 + 0.4 * lump);
    figBump = groove * 0.05 * figSee(0.25);
    figRough = 0.95;
  } else if (figKind == ${K.leaves}.0) {
    float tuft = figNoise(vRest * 3.2), leaf = figNoise(vRest * 9.0);
    diffuseColor.rgb *= mix(1.0, (0.6 + 0.6 * tuft) * (0.7 + 0.6 * leaf), figSee(0.12));
    figRough = 0.9;
  } else if (figKind == ${K.gem}.0) {
    figRough = 0.12;
    figGlow = diffuseColor.rgb * 0.35;
  } else if (figKind == ${K.straw}.0) {
    float straw = figNoise(vec3(vRest.x * 40.0, vRest.y * 120.0, vRest.z * 40.0)), see = figSee(0.016);
    diffuseColor.rgb *= mix(1.0, 0.78 + 0.4 * straw, see);
    figBump = straw * 0.005 * see;
    figRough = 0.9;
  }
`;

/** Het reliëf (figBump) buigt het licht: zo krijgt stof plooien en bont plukken zonder extra vormen. */
const NORMALS = `
  #include <normal_fragment_maps>
  if (uFine > 0.0) {
    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
    float bx = dFdx(figBump), by = dFdy(figBump);
    vec3 r1 = cross(py, normal), r2 = cross(normal, px);
    float det = dot(px, r1);
    // (figBump is in meters, de wereld in tegels van 3,2 meter)
    vec3 slope = sign(det) * (bx * r1 + by * r2) * 0.3125 * uFine;
    normal = normalize(normalize(abs(det) * normal - slope) + figLean);
  }
`;

const EMISSIVE = `
  #include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * uOwnLight + figGlow + (diffuseColor.rgb * 0.7 + vec3(0.05, 0.04, 0.02)) * vFlash;
`;

/**
 * Het materiaal van alle figuren (één voor allemaal: soort stof en kleur zitten in de hoekpunten). Portretten
 * hebben hun eigen `uniforms`: daar staan de fijne patronen altijd aan.
 */
export function makeFigureMaterial(uniforms = FIGURE_UNIFORMS): T3.MeshStandardMaterial {
  const m = reflectSky(new T3.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), 1);
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + VERTEX_PARS + UNPACK + VARYINGS)
      .replace('#include <beginnormal_vertex>', MAIN_VERTEX)
      .replace('#include <begin_vertex>', 'vec3 transformed = figureAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + VARYINGS + FRAGMENT_PARS)
      .replace('#include <color_fragment>', COLOUR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = figRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = figMetal;')
      .replace('#include <normal_fragment_maps>', NORMALS)
      .replace('#include <emissivemap_fragment>', EMISSIVE);
  };
  m.customProgramCacheKey = () => 'figuur';
  return m;
}

/** Hetzelfde figuur, maar dan voor de schaduwkaart: alleen de vorm telt. */
export function makeFigureShadow(): T3.MeshDepthMaterial {
  const m = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, FIGURE_UNIFORMS);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + VERTEX_PARS)
      .replace(
        '#include <begin_vertex>',
        `vec3 figureAt, figureFacing;
        figureVertex(figureAt, figureFacing);
        vec3 transformed = figureAt;`,
      );
  };
  m.customProgramCacheKey = () => 'figuur-schaduw';
  return m;
}

/** De omlijning: een iets opgeblazen kopie waarvan je alleen de achterkant ziet (zie ook outline.ts). */
export function makeFigureHull(colour: string): T3.ShaderMaterial {
  return new T3.ShaderMaterial({
    uniforms: {
      uPoses: FIGURE_UNIFORMS.uPoses,
      uColor: { value: new T3.Color(colour) },
      uWidth: { value: 0.01 },
    },
    vertexShader: `${VERTEX_PARS}
      uniform float uWidth;
      void main() {
        vec3 at, facing;
        figureVertex(at, facing);
        vec4 mv = viewMatrix * vec4(at, 1.0);
        mv.xyz += normalize(mat3(viewMatrix) * facing) * uWidth;
        gl_Position = projectionMatrix * mv;
      }`,
    // (dezelfde kleur als de omlijning van gebouwen: zie hullMaterial in outline.ts)
    fragmentShader: `uniform vec3 uColor;
      ${LIGHT_GLSL}
      void main() {
        gl_FragColor = vec4(tpLight(uColor) * 2.0, 1.0);
        #include <tonemapping_fragment>
      }`,
    side: T3.BackSide,
    fog: false,
  });
}
