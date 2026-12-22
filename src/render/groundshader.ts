// Hoe de videokaart de grond tekent: gras, bosgrond, zand, rots en wegen, met grillige overgangen en het weer eroverheen.
import { CS } from '../config';
import { LAYER, MATERIALS, type MaterialName } from '../data/materials';
import { ROAD_REACH } from './landmap';
import { MATERIAL_PARS } from './matload';

/*
 * In grote stappen (elk stukje heeft hieronder zijn eigen naam):
 *  1. Wat ligt hier? Uit de kaarten van landmap.ts, een beetje verschoven met ruis: zo wordt een grens tussen gras en
 *     zand grillig in plaats van een rij rechte tegels.
 *  2. De kleur. Eerst de eenvoudige versie (kleur van de tegel met korrels). Zijn de echte materialen geladen, dan komen
 *     de twee soorten die hier het meest liggen daaroverheen, met een weg of platgelopen aarde erbovenop.
 *  3. Seizoen en weer: blad, sneeuw, natte grond en plassen.
 *  4. De randen van ieders gebied.
 * Getallen met een punt (1.0) moeten zo: deze taal (GLSL) kent verschil tussen 1 en 1.0.
 */

/** Een getal zoals GLSL het wil: altijd met een punt. */
const num = (v: number) => v.toFixed(4);
const layer = (name: MaterialName) => num(LAYER[name]);

/**
 * De eigen kleur van een grondsoort (rood, groen, blauw), en hoeveel die telt (0: helemaal de kleur van de tegel, 1:
 * helemaal deze kleur).
 */
const OWN_COLOUR: Partial<Record<MaterialName, readonly [number, number, number, number]>> = {
  gras: [0.4, 0.5, 0.2, 0.35],
  wei: [0.52, 0.54, 0.27, 0.5],
  bos: [0.34, 0.36, 0.19, 0.6],
  aarde: [0.58, 0.47, 0.33, 1],
  grind: [0.52, 0.49, 0.44, 0.9],
  kei: [0.57, 0.545, 0.5, 1],
  tegel: [0.62, 0.605, 0.57, 1],
  asfalt: [0.3, 0.3, 0.31, 1],
  rots: [0.45, 0.43, 0.4, 0.7],
  puin: [0.46, 0.43, 0.38, 0.7],
};
const NO_COLOUR = [0, 0, 0, 0] as const;

/** Bovenaan de pixel-shader. */
export const GROUND_PARS = `
varying vec3 vWPos;
varying vec3 vWNrm;
uniform sampler2D uDetail;   // korrels: r gras, g aarde, b steen, a zachte vlekken
uniform sampler2D uLand;     // kleur van de grond, en hoe wild het er is
uniform sampler2D uSoil;     // zand, bosgrond, steen en zout
uniform sampler2D uRoads;    // hoe dicht bij een weg
uniform sampler2D uOwner;    // van wie het gebied is
uniform sampler2D uShade;    // schaduw rond gebouwen en onder bomen
uniform sampler2D uWear;     // platgelopen plekken
uniform sampler2D uPaved;    // bestrating rond gebouwen: kinderkopjes en stoeptegels
uniform vec2 uMapSize;
uniform float uChunks;
uniform float uSnowCover;
uniform float uAutumn;
uniform float uRainWet;
${MATERIAL_PARS}
#ifdef TP_TEX
  // Per materiaal: hoe vaak het plaatje in een tegel past, en zijn eigen kleur
  const float TP_SIZE[${MATERIALS.length}] = float[${MATERIALS.length}](${MATERIALS.map(m => num(1 / m.tiles)).join(', ')});
  const vec4 TP_OWN[${MATERIALS.length}] = vec4[${MATERIALS.length}](${MATERIALS.map(
    m => `vec4(${(OWN_COLOUR[m.name as MaterialName] ?? NO_COLOUR).map(num).join(', ')})`,
  ).join(', ')});
  // Losse grond ligt een kwartslag of wat gedraaid: anders zie je de herhaling als rijen langs de tegels
  const mat2 TP_TURN = mat2(0.8572, -0.5150, 0.5150, 0.8572);
  // (textureGrad: we geven zelf mee hoe groot een pixel is, want het materiaal verspringt van pixel tot pixel)
  vec4 tpPhoto(float layer, vec2 at, vec2 stepX, vec2 stepY) {
    float k = TP_SIZE[int(layer + 0.5)];
    return textureGrad(uMatA, vec3(at * k, layer), stepX * k, stepY * k);
  }
  vec4 tpBumps(float layer, vec2 at, vec2 stepX, vec2 stepY) {
    float k = TP_SIZE[int(layer + 0.5)];
    return textureGrad(uMatN, vec3(at * k, layer), stepX * k, stepY * k);
  }
  /** De kleur van een materiaal op een tegel met kleur base. */
  vec3 tpTint(float layer, vec3 base) {
    vec4 own = TP_OWN[int(layer + 0.5)];
    return mix(base, own.rgb, own.a);
  }
#endif`;

/** 1. Wat ligt hier? */
const WHAT_IS_HERE = `
  vec2 wp = vWPos.xz;
  vec4 dA = texture2D(uDetail, wp * 0.25);
  float macro = texture2D(uDetail, wp * 0.029).a; // grote vlekken, van een tegel of tien
  #ifdef FINE_DETAIL
    vec4 dB = texture2D(uDetail, wp * 0.71 + vec2(0.37, 0.61));
    float patchy = texture2D(uDetail, wp * 0.083 + 0.31).a; // vlekken van een paar tegels
    vec2 wobble = vec2(patchy, texture2D(uDetail, wp.yx * 0.083 + 0.71).a) - 0.5;
  #else
    vec4 dB = dA;
    float patchy = dA.a;
    vec2 wobble = dA.ga - 0.5;
  #endif
  // Drie maten ruis over elkaar: grote bochten, kleine bochten en rafels
  vec2 bend = vec2(macro, texture2D(uDetail, wp.yx * 0.037 + 0.17).a) - 0.5;
  vec2 near = wp + bend * 5.5 + wobble * 2.6 + (dA.ag - 0.5) * 0.4;
  vec4 land = texture2D(uLand, near / uMapSize);
  vec4 soil = texture2D(uSoil, near / uMapSize);
  float sandW = soil.r, leafW = soil.g, stoneW = soil.b, saltW = soil.a;
  // Tussen de bomen groeit ook gras: de bosgrond ligt er in plekken. Er blijft altijd wat blad tussen liggen, anders
  // zie je een groene vlek met een harde rand.
  leafW *= mix(0.44, 1.0, smoothstep(0.3, 0.52, patchy * 0.6 + macro * 0.4 + leafW * 0.06));
  float grassW = max(0.0, 1.0 - sandW - leafW - stoneW - saltW);
  // Steil en boven het maaiveld: een kale rotswand
  float steep = (1.0 - smoothstep(0.55, 0.82, vWNrm.y)) * smoothstep(0.12, 0.5, vWPos.y);
  float flatness = smoothstep(0.55, 0.8, vWNrm.y);
  // Zo dicht bij het water dat het er nat is
  float bank = smoothstep(-0.005, -0.1, vWPos.y);

  // Wegen: de afstand tot het midden van een zandpad (x), klinkerweg (y) en asfaltweg (z), in tegels
  vec4 roadHere = texture2D(uRoads, (wp + (dA.rg - 0.5) * 0.05) / uMapSize);
  vec3 roadGap = (1.0 - roadHere.rgb) * ${num(ROAD_REACH)};
  float ragged = (dB.g - 0.5) * 0.22 + (patchy - 0.5) * 0.3;
  float pathW = 1.0 - smoothstep(0.24, 0.44, roadGap.x + ragged);
  float cobbleW = 1.0 - smoothstep(0.42, 0.455, roadGap.y + (dB.g - 0.5) * 0.05);
  float streetW = 1.0 - smoothstep(0.455, 0.475, roadGap.z);
  // Bestrating rond gebouwen, met een gebroken rand waar het gras tussen de stenen groeit
  vec2 paved = texture2D(uPaved, (wp + wobble * 0.35) / uMapSize).rg + (patchy - 0.5) * 0.45 + (dA.g - 0.5) * 0.3;
  cobbleW = max(cobbleW, smoothstep(0.42, 0.52, paved.x));
  float tilesW = smoothstep(0.42, 0.52, paved.y);
  float hardW = max(max(cobbleW, tilesW), streetW);
  // Naast een harde weg is het gras stukgereden
  float verge = 1.0 - smoothstep(0.42, 0.62, min(roadGap.y, roadGap.z) + ragged);
  // Platgelopen aarde rond gebouwen en op paadjes waar vaak gelopen wordt (zie wear.ts), met een rafelrand
  float trod = smoothstep(0.3, 0.65, texture2D(uWear, wp / uMapSize).r + (dA.g - 0.5) * 0.4 + (patchy - 0.5) * 0.25)
    * (1.0 - steep) * (1.0 - sandW * 0.7) * (1.0 - stoneW * 0.6);
  float dirtW = max(max(pathW, verge * 0.85), trod);
`;

/** 2a. De eenvoudige kleur: die van de tegel, met korrels eroverheen. Dit is alles op beeldkwaliteit Laag. */
const SIMPLE_COLOUR = `
  float grain = ((dA.r * 0.65 + dB.r * 0.35) - 0.5) * grassW * 0.8
    + ((dA.g * 0.6 + dB.g * 0.4) - 0.5) * ((sandW + leafW) * 0.55 + saltW * 0.12)
    + (dA.b * 0.6 + dB.b * 0.4 - 0.5) * stoneW * 0.55;
  // Onder water geen korrels: daar kijk je door het water heen
  grain *= smoothstep(-0.3, -0.08, vWPos.y);
  vec3 col = land.rgb * (1.0 + grain) * (0.93 + macro * 0.14);
  col.r += (macro - 0.5) * 0.06 * grassW;
  // Een rotswand met lagen. Het plaatje komt daar van opzij, anders wordt het uitgerekt tot strepen
  bool wallX = abs(vWNrm.x) > abs(vWNrm.z);
  vec2 sideOn = vec2(wallX ? vWPos.z : vWPos.x, -vWPos.y);
  #ifdef FINE_DETAIL
    float rockGrain = texture2D(uDetail, sideOn * 0.45).b * 0.7 + dB.b * 0.3;
  #else
    float rockGrain = 0.4 + macro * 0.3;
  #endif
  float strata = 0.9 + 0.1 * sin(vWPos.y * 8.0 + rockGrain * 4.0);
  col = mix(col, mix(vec3(0.44, 0.42, 0.39), vec3(0.66, 0.63, 0.58), rockGrain) * strata, steep);
  // Aarde, klinkers en asfalt
  float speckle = 0.84 + dA.g * 0.32;
  col = mix(col, vec3(0.5, 0.42, 0.31) * speckle, dirtW * 0.85);
  col = mix(col, vec3(0.56, 0.54, 0.5) * speckle, cobbleW);
  col = mix(col, vec3(0.58, 0.565, 0.53) * speckle, tilesW);
  col = mix(col, (roadGap.z < 0.32 ? vec3(0.31, 0.31, 0.32) : vec3(0.58, 0.565, 0.53)) * speckle, streetW);
`;

/** 2b. De echte materialen, als die er zijn. */
const REAL_COLOUR = `
  vec2 tpLean = vec2(0.0);    // hoe de bobbels de grond laten hellen, naar x en z
  float tpRough = 0.95;
  float tpHeight = 0.5;       // hoe hoog het oppervlak hier ligt (voor sneeuw en plassen in de kuiltjes)
  float tpReal = 0.0;
  #ifdef TP_TEX
  if (uTexMix > 0.0) {
    tpReal = uTexMix;
    vec2 at = TP_TURN * (wp + wobble * 0.5);
    vec2 stepX = TP_TURN * dFdx(wp), stepY = TP_TURN * dFdy(wp);
    // Hoeveel van elke soort: gras is hier fris en daar droog, heuvels hebben kale plekken met steentjes. Een plukje
    // gras in het bos is altijd droog: fris groen springt daar te veel uit het dorre blad.
    float dry = smoothstep(0.47, 0.66, macro * 0.65 + patchy * 0.35 + stoneW * 0.25 + soil.g * 0.3);
    float mixed = (dB.a - 0.5) * 0.9 + (dA.a - 0.5) * 0.5;
    float share[7];
    share[0] = grassW * (1.0 - dry);
    share[1] = grassW * dry;
    share[2] = leafW;
    share[3] = sandW;
    share[4] = saltW;
    share[5] = stoneW + mixed * stoneW * (1.0 - stoneW) * 5.0;
    share[6] = bank * (1.0 - sandW) * 1.6;
    float layers[7] = float[7](${(['gras', 'wei', 'bos', 'zand', 'zout', 'puin', 'grind'] as const).map(layer).join(', ')});
    // De twee soorten die hier het meest liggen
    float most = -1.0, second = -1.0, layerA = 0.0, layerB = 0.0;
    for (int i = 0; i < 7; i++) {
      if (share[i] > most) { second = most; layerB = layerA; most = share[i]; layerA = layers[i]; }
      else if (share[i] > second) { second = share[i]; layerB = layers[i]; }
    }
    vec4 photo = tpPhoto(layerA, at, stepX, stepY);
    vec3 bumps = tpBumps(layerA, at, stepX, stepY).rgb;
    vec3 real = photo.rgb * 2.0 * tpTint(layerA, land.rgb);
    if (second > 0.02) {
      // Waar twee soorten elkaar raken, wint de hoogste: zand ligt eerst tussen de grassprieten
      vec4 photoB = tpPhoto(layerB, at, stepX, stepY);
      float share2 = smoothstep(-0.16, 0.16, (second + photoB.a * 0.5) - (most + photo.a * 0.5));
      real = mix(real, photoB.rgb * 2.0 * tpTint(layerB, land.rgb), share2);
      bumps = mix(bumps, tpBumps(layerB, at, stepX, stepY).rgb, share2);
      photo.a = mix(photo.a, photoB.a, share2);
    }
    #ifdef TP_RICH
      // Hetzelfde materiaal nog eens, veel groter: zo valt de herhaling niet op
      real *= mix(vec3(1.0), tpPhoto(layerA, at.yx * 0.31, stepX.yx * 0.31, stepY.yx * 0.31).rgb * 2.0, 0.45);
    #endif
    real *= 0.86 + macro * 0.28;
    // (de plaatjes liggen gedraaid, dus de helling draait hier terug)
    vec2 lean = (bumps.xy * 2.0 - 1.0) * vec2(1.0, -1.0) * TP_TURN;
    float rough = bumps.z, high = photo.a;

    // Rotswanden: van opzij erop geplakt
    if (steep > 0.01) {
      vec3 placeX = dFdx(vWPos), placeY = dFdy(vWPos);
      vec2 sideX = vec2(wallX ? placeX.z : placeX.x, -placeX.y), sideY = vec2(wallX ? placeY.z : placeY.x, -placeY.y);
      vec4 rock = tpPhoto(${layer('rots')}, sideOn, sideX, sideY);
      vec3 rockBumps = tpBumps(${layer('rots')}, sideOn, sideX, sideY).rgb;
      vec3 rockCol = rock.rgb * 2.0 * tpTint(${layer('rots')}, land.rgb) * (0.9 + 0.1 * strata) * (0.86 + macro * 0.28);
      real = mix(real, rockCol, steep);
      vec2 side = rockBumps.xy * 2.0 - 1.0;
      lean = mix(lean, wallX ? vec2(0.0, side.x) : vec2(side.x, 0.0), steep);
      rough = mix(rough, rockBumps.z, steep);
      high = mix(high, rock.a, steep);
    }

    // Een weg of platgelopen aarde erbovenop
    float topK = max(hardW, dirtW);
    if (topK > 0.01) {
      bool hard = hardW > 0.01;
      bool pavement = streetW > 0.5 && roadGap.z > 0.315;
      float layerR = !hard ? ${layer('aarde')}
        : streetW > 0.5 ? (pavement ? ${layer('tegel')} : ${layer('asfalt')})
        : tilesW > 0.5 ? ${layer('tegel')} : ${layer('kei')};
      vec2 roadAt = hard ? wp : at, roadX = hard ? dFdx(wp) : stepX, roadY = hard ? dFdy(wp) : stepY;
      vec4 road = tpPhoto(layerR, roadAt, roadX, roadY);
      vec3 roadBumps = tpBumps(layerR, roadAt, roadX, roadY).rgb;
      vec3 roadCol = road.rgb * 2.0 * tpTint(layerR, land.rgb) * (0.88 + macro * 0.24);
      if (!hard) {
        // Zandpad: twee karrensporen, en in het midden blijft wat meer staan
        float rut = smoothstep(0.1, 0.02, abs(roadGap.x - 0.19)) * pathW;
        roadCol *= 1.0 - rut * 0.16;
        road.a -= rut * 0.2;
      } else if (streetW > 0.5) {
        // Een donkere naad langs de stoeprand
        roadCol *= 1.0 - 0.45 * smoothstep(0.02, 0.006, abs(roadGap.z - 0.315));
      }
      // Aarde begint tussen de sprieten; een harde weg heeft een strakkere rand
      float cover = hard ? hardW : smoothstep(0.3, 0.7, dirtW + (road.a - photo.a) * 0.45);
      real = mix(real, roadCol, cover);
      vec2 roadLean = (roadBumps.xy * 2.0 - 1.0) * vec2(1.0, -1.0);
      lean = mix(lean, hard ? roadLean : roadLean * TP_TURN, cover);
      rough = mix(rough, roadBumps.z, cover);
      high = mix(high, road.a, cover);
    }
    // Onder water zie je alleen nog een vage bodem
    real = mix(land.rgb, real, smoothstep(-0.45, -0.1, vWPos.y));
    col = mix(col, real, tpReal);
    tpLean = lean * tpReal;
    tpRough = mix(tpRough, clamp(rough, 0.55, 1.0), tpReal);
    tpHeight = mix(tpHeight, high, tpReal);
  }
  #endif
  // De middenstreep op een recht stuk asfalt
  float across = roadHere.a < 0.3 ? wp.y : wp.x, along = roadHere.a < 0.3 ? wp.x : wp.y;
  float streak = (1.0 - smoothstep(0.016, 0.03, abs(fract(across) - 0.5))) * step(fract(along), 0.42)
    * step(0.2, abs(roadHere.a - 0.5)) * step(0.5, streetW);
  col = mix(col, vec3(0.78, 0.77, 0.72) * (0.8 + dA.g * 0.3), streak * 0.8);
`;

/** 3. Seizoen en weer. */
const WEATHER_COLOUR = `
  col *= diffuse; // het kleurfilter van het seizoen
  // Sneeuw op de vlakke stukken van hoge bergen
  float peak = smoothstep(3.0, 4.2, vWPos.y + dA.b * 0.9) * smoothstep(0.55, 0.75, vWNrm.y);
  col = mix(col, vec3(0.88, 0.91, 0.95) * (0.95 + dA.g * 0.08), peak);
  // Zachte schaduw rond gebouwen en onder bomen (hieronder ook gebruikt om te weten waar bomen staan)
  float shade = texture2D(uShade, wp / uMapSize).r;
  // Herfst: gevallen blad rond de bomen, in vlekjes. Rond een boom is de schaduwkaart ongeveer 0,1 tot 0,45 (een boom
  // zelf geeft 0,42); onder hoge gebouwen is hij donkerder, daar komt geen blad.
  if (uAutumn > 0.001) {
    float litter = (1.0 - max(hardW, dirtW)) * uAutumn * max(grassW, leafW)
      * smoothstep(0.08, 0.2, shade) * (1.0 - smoothstep(0.46, 0.58, shade))
      * smoothstep(0.5, 0.64, dA.r * 0.7 + macro * 0.3);
    vec3 leafCol = mix(vec3(0.45, 0.24, 0.1), vec3(0.68, 0.47, 0.18), dA.g);
    col = mix(col, leafCol * (0.85 + macro * 0.3), litter * 0.8);
  }
  // Winter: sneeuw over het hele land. Hoe meer sneeuw, hoe lager de drempel: eerst plekken, dan bijna alles (tot 90%
  // wit, zodat de grond er nog net doorheen schemert).
  if (uSnowCover > 0.001) {
    float fallen = smoothstep(0.5 - uSnowCover * 0.3, 0.56 - uSnowCover * 0.3, macro * 0.5 + dA.g * 0.3 + (1.0 - tpHeight) * 0.2)
      * uSnowCover * flatness
      // Tot aan het ijs: anders blijft de oever kaal en donker als een rand om een bevroren meer
      * mix(smoothstep(-0.12, -0.03, vWPos.y), smoothstep(-0.2, -0.17, vWPos.y), uSnowCover);
    // Op wegen en paadjes wordt gelopen: daar ligt minder, en het is grijs en vertrapt
    float used = max(hardW * 0.85, dirtW * 0.6);
    col *= 1.0 - 0.2 * used * uSnowCover;
    fallen *= 1.0 - used * 0.85;
    vec3 snowCol = vec3(0.86, 0.9, 0.97) * (0.9 + (dA.g * 0.6 + dB.g * 0.4) * 0.08 + macro * 0.08);
    // Vlak boven het ijs een tikje blauwgrijs, zodat de rand van het ijs als oever leest
    snowCol = mix(snowCol, vec3(0.7, 0.77, 0.86) * snowCol.b, (1.0 - smoothstep(-0.13, -0.04, vWPos.y)) * 0.45);
    col = mix(col, snowCol, fallen * 0.9);
    tpLean *= 1.0 - fallen * 0.7;
    tpRough = mix(tpRough, 0.8, fallen);
  }
  // Regen: de grond wordt donker en nat (aarde en steen meer dan gras), alleen bovenop
  float rainWet = uRainWet * flatness;
  float bare = max(max(hardW, dirtW), 1.0 - max(grassW, leafW));
  col *= 1.0 - rainWet * mix(0.06, 0.18, bare);
  float puddle = 0.0;
  #ifdef FINE_DETAIL
    if (rainWet > 0.001) {
      // Kleine plassen, alleen in de diepste kuiltjes van kale grond, wegen en paadjes
      float hollow = texture2D(uDetail, wp * 0.23 + vec2(0.13, 0.71)).a * 0.7 + macro * 0.2 + tpHeight * 0.1;
      puddle = rainWet * bare * (1.0 - smoothstep(0.37, 0.4, hollow));
      float rim = rainWet * bare * (1.0 - smoothstep(0.4, 0.47, hollow)) - puddle;
      // Hoe schuiner je kijkt, hoe meer lucht een plas spiegelt: daarom lichter naar de horizon toe
      float skyward = 1.0 - normalize(cameraPosition - vWPos).y;
      col *= 1.0 - rim * 0.18;
      col = mix(col, vec3(0.45, 0.48, 0.5) * (0.9 + skyward * skyward * 0.6), puddle * 0.6);
      tpLean *= 1.0 - puddle;
    }
  #endif
  // Natte oever: vlak bij het water is de grond donkerder en glanst hij. In de winter ligt daar sneeuw.
  float wet = smoothstep(0.0, -0.14, vWPos.y) * (1.0 - uSnowCover);
  col *= 1.0 - wet * 0.35;
  col *= 1.0 - shade * 0.5;
  // Wildernis: stiller getekend, met minder kleur en wat donkerder
  float wild = land.a;
  col = mix(col, mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, 0.62) * 0.78 + vec3(0.0, 0.0, 0.012), wild);
`;

/** 4. De randen van ieders gebied: een dunne lijn in zijn kleur, met een zachte gloed naar binnen. */
const BORDERS = `
  vec2 chunkAt = wp / ${num(CS)}, inChunk = fract(chunkAt);
  vec2 sideGap = (0.5 - abs(inChunk - 0.5)) * ${num(CS)}; // afstand tot de dichtstbijzijnde randen, in tegels
  if (min(sideGap.x, sideGap.y) < 1.0) {
    vec2 middle = floor(chunkAt) + 0.5, toSide = step(0.5, inChunk) * 2.0 - 1.0;
    vec4 owner = texture2D(uOwner, middle / uChunks);
    if (owner.a > 0.5) {
      // Is het land aan de overkant van iemand anders (of van niemand)?
      vec4 overX = texture2D(uOwner, (middle + vec2(toSide.x, 0.0)) / uChunks);
      vec4 overY = texture2D(uOwner, (middle + vec2(0.0, toSide.y)) / uChunks);
      vec4 corner = texture2D(uOwner, (middle + toSide) / uChunks);
      float gap = 9.0;
      if (distance(overX, owner) > 0.02) gap = sideGap.x;
      if (distance(overY, owner) > 0.02) gap = min(gap, sideGap.y);
      if (distance(corner, owner) > 0.02) gap = min(gap, length(sideGap));
      float line = 1.0 - smoothstep(0.07, 0.1, gap), glow = max(0.0, 1.0 - gap);
      col = mix(col, owner.rgb * (0.92 + dA.g * 0.16), max(line * 0.8, glow * glow * 0.22) * smoothstep(-0.2, -0.1, vWPos.y));
    }
  }
`;

/** De kleur van de grond (na map_fragment). */
export const GROUND_COLOUR = `${WHAT_IS_HERE}${SIMPLE_COLOUR}${REAL_COLOUR}${WEATHER_COLOUR}${BORDERS}
  diffuseColor.rgb = col;
`;

/** Hoe ruw de grond is (na roughnessmap_fragment). */
export const GROUND_ROUGHNESS = `
  roughnessFactor = mix(tpRough, 0.4, wet);
  // Nat van de regen wat glanzender, en plassen spiegelen
  roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.55), rainWet * 0.6);
  roughnessFactor = mix(roughnessFactor, 0.12, puddle);
`;

/** De bobbels (na normal_fragment_begin). */
export const GROUND_NORMAL = `
  // Rotswanden met hoekige vlakken, de rest van de grond is glad
  vec3 facetN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  normal = normalize(mix(normal, facetN, max(steep * 0.5, smoothstep(0.6, 1.4, vWPos.y) * 0.4) * (1.0 - tpReal * 0.5)));
  normal = normalize(normal + (viewMatrix * vec4(tpLean.x, 0.0, tpLean.y, 0.0)).xyz);
`;
