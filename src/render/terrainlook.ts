// Rondom de grond: zachte schaduw bij gebouwen en bomen, platgelopen erven, en het koppelen van de kaarten en
// materialen aan de shader van de grond (die staat in groundshader.ts).
import type { Building } from '../types';
import * as T3 from 'three';
import { H, W, onMapSize } from '../config';
import { NODES } from '../data/nodes';
import { B } from '../data/buildings';
import { allBuildings } from '../game/players';
import { G } from '../game/state';
import { GROUND_COLOUR, GROUND_NORMAL, GROUND_PARS, GROUND_ROUGHNESS } from './groundshader';
import { LAND_MAPS } from './landmap';
import { MATERIAL_UNIFORMS, useMaterials } from './matload';
import { PAVED, rebuildPaving } from './paving';
import { DETAIL } from './textures';
import { R3 } from './scene';
import { WMAT } from './water';
import { LEAF_LITTER, RAIN_WET, SNOW_COVER } from './weather';
import { WEAR, rebuildYards, stepWear } from './wear';
import { bmap, node } from '../world/world';

// (staat nu in weather.ts; hier nog doorgegeven voor wie hem uit dit bestand haalt)
export { SNOW_COVER };

// Schaduwkaart rond gebouwen en bomen: 2 vakjes per tegel, zodat de rand zacht maar smal blijft.
// Eén byte per vakje (grijswaarde): klein om naar de videokaart te sturen.
const SH = 2;
let SW = W * SH,
  SHH = H * SH,
  shadeData = new Uint8Array(SW * SHH);
function makeShade(): T3.DataTexture {
  const t = new T3.DataTexture(
    shadeData,
    SW,
    SHH,
    R3.capabilities.isWebGL2 ? T3.RedFormat : T3.LuminanceFormat, // (oudere browsers kennen geen 'rood')
  );
  t.magFilter = T3.LinearFilter;
  t.minFilter = T3.LinearFilter;
  t.needsUpdate = true;
  return t;
}
// De schaduwkaart voor de shader. Eén gedeeld object: bij een andere kaartgrootte krijgt de shader zo meteen de nieuwe.
const SHADE = { value: makeShade() };

// Hoe donker het rond een bron wordt (bomen het meest, olie en zand niet)
const NODE_SHADE: Record<string, number> = {
  tree: 0.42,
  bush: 0.25,
  rock: 0.3,
  starmetal: 0.3,
  oil: 0,
  sand: 0,
};
// Werkgeheugen met een rand van één vakje rondom: dan hoeven we bij de buren niet te controleren
// of we buiten de kaart vallen (dat maakt het een stuk sneller). Het blijft bewaard: na een gekapte boom
// hoeft zo alleen dat stukje opnieuw (zie shadeChanged).
let RW = SW + 2,
  raw = new Float32Array(RW * (SHH + 2));
let shadeTime = -9;
// Welk stuk van de schaduwkaart opnieuw moet, in tegels: van (x0, y0) tot en met (x1, y1). Leeg als x1 < x0.
const todo = { x0: 0, y0: 0, x1: -1, y1: -1 };
// Een andere kaartgrootte: schaduwkaart en werkgeheugen opnieuw op maat
onMapSize(() => {
  SW = W * SH;
  SHH = H * SH;
  shadeData = new Uint8Array(SW * SHH);
  SHADE.value.dispose();
  SHADE.value = makeShade();
  RW = SW + 2;
  raw = new Float32Array(RW * (SHH + 2));
  shadeTime = -9;
  shadeAll(); // bij het volgende beeldje alles opnieuw uitrekenen
});
// Telt op als er gebouwd, gekapt, een weg gelegd of gebied gekocht is (zie sync.ts).
// Dan moet het strooisel (scatter.ts) opnieuw; bij alleen de camera verschuiven niet.
// (De schaduwkaart houdt zelf bij welk stuk opnieuw moet: zie shadeChanged.)
export let groundVersion = 0;
export function groundChanged() {
  groundVersion++;
}
/** Reken de schaduw van de tegels (x0, y0) tot en met (x1, y1) opnieuw uit: daar is gebouwd, gekapt of gesloopt. */
export function shadeChanged(x0: number, y0: number, x1 = x0, y1 = y0): void {
  const empty = todo.x1 < todo.x0;
  todo.x0 = empty ? x0 : Math.min(todo.x0, x0);
  todo.y0 = empty ? y0 : Math.min(todo.y0, y0);
  todo.x1 = empty ? x1 : Math.max(todo.x1, x1);
  todo.y1 = empty ? y1 : Math.max(todo.y1, y1);
}
/** De hele schaduwkaart opnieuw: een nieuwe wereld of een nieuw tijdperk. */
export const shadeAll = (): void => shadeChanged(0, 0, W - 1, H - 1);

// Zet een tegel (x, y) in de schaduwkaart op minstens v
function putTile(x: number, y: number, v: number) {
  for (let sy = 0; sy < SH; sy++)
    for (let sx = 0; sx < SH; sx++) {
      const k = (y * SH + sy + 1) * RW + x * SH + sx + 1;
      if (v > raw[k]) raw[k] = v;
    }
}

/**
 * Werk de schaduwkaart bij waar iets gebouwd, gekapt of gesloopt is (hooguit ~3× per seconde).
 * Alleen dat stuk (zie shadeChanged): de hele kaart nalopen zou op een grote kaart haperen.
 * heightOf(b) geeft de hoogte van het 3D-model van gebouw b (lage velden geven weinig schaduw).
 */
export function updateGroundShade(now: number, heightOf: (b: Building) => number | undefined) {
  stepWear(now); // platgelopen grond (elk beeldje, los van de schaduw)
  if (todo.x1 < todo.x0 || now - shadeTime < 0.3) return;
  shadeTime = now;
  const x0 = Math.max(0, todo.x0),
    y0 = Math.max(0, todo.y0),
    x1 = Math.min(W - 1, todo.x1),
    y1 = Math.min(H - 1, todo.y1);
  todo.x1 = -1; // weer leeg
  if (x1 < x0 || y1 < y0) return;
  // De erven ook: die reiken tot 2 tegels buiten een gebouw, dus een wat groter stuk
  rebuildYards(x0 - 2, y0 - 2, x1 + 2, y1 + 2);
  rebuildPaving(x0 - 1, y0 - 1, x1 + 1, y1 + 1);
  // 1. De schaduw op die tegels zelf: eerst leeg, dan bomen, rotsen en gebouwen erin
  for (let sy = y0 * SH; sy < (y1 + 1) * SH; sy++)
    raw.fill(0, (sy + 1) * RW + x0 * SH + 1, (sy + 1) * RW + (x1 + 1) * SH + 1);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = y * W + x,
        t = node[i];
      if (!t || bmap[i] || NODES[t].age > G.age) continue;
      const v = NODE_SHADE[NODES[t].k] ?? 0.3;
      if (v) putTile(x, y, v);
    }
  for (const b of allBuildings()) {
    const d = B[b.type],
      bx1 = b.x + d.size - 1,
      by1 = b.y + d.size - 1;
    if (d.wall && b.type !== 'stonewall' && b.type !== 'concrete') continue;
    if (b.x > x1 || b.y > y1 || bx1 < x0 || by1 < y0) continue; // staat er niet in
    const v = Math.min(1, Math.max(0.15, (heightOf(b) || 0.3) * 0.85));
    for (let y = Math.max(b.y, y0); y <= Math.min(by1, y1); y++)
      for (let x = Math.max(b.x, x0); x <= Math.min(bx1, x1); x++) putTile(x, y, v);
  }
  // 2. Uitvloeien naar de buren: recht ernaast iets meer dan schuin. Dat reikt één vakje buiten het stuk.
  const sx0 = Math.max(0, x0 * SH - 1),
    sx1 = Math.min(SW - 1, (x1 + 1) * SH),
    sy0 = Math.max(0, y0 * SH - 1),
    sy1 = Math.min(SHH - 1, (y1 + 1) * SH);
  for (let y = sy0; y <= sy1; y++) {
    let k = (y + 1) * RW + sx0 + 1,
      o = y * SW + sx0;
    for (let x = sx0; x <= sx1; x++, k++, o++) {
      const side = Math.max(raw[k - 1], raw[k + 1], raw[k - RW], raw[k + RW]),
        corner = Math.max(raw[k - RW - 1], raw[k - RW + 1], raw[k + RW - 1], raw[k + RW + 1]);
      shadeData[o] = Math.max(raw[k], side * 0.5, corner * 0.32) * 255;
    }
  }
  SHADE.value.needsUpdate = true;
}

// Materialen met een eenvoudige en een fijne versie: het water, en de grond (via dressTerrain)
const FINE: T3.MeshStandardMaterial[] = [WMAT];
// De grond zelf: die heeft daarbovenop nog een rijke versie voor een goede videokaart
const GROUNDS: T3.MeshStandardMaterial[] = [];
/** Zet een schakelaar (een 'define') in de shader van een materiaal aan of uit. */
function setSwitch(m: T3.MeshStandardMaterial, name: string, on: boolean): void {
  // Let op: de define is een lege tekst (''), dus kijken óf hij er is, niet naar zijn waarde
  if (name in m.defines === on) return;
  if (on) m.defines[name] = '';
  else delete m.defines[name];
  m.needsUpdate = true;
}
/** Fijne details aan (middel/hoog) of uit (laag), en de rijkste grond (alleen hoog). */
export function setFineDetail(on: boolean, rich: boolean): void {
  for (const m of FINE) setSwitch(m, 'FINE_DETAIL', on);
  for (const m of GROUNDS) setSwitch(m, 'TP_RICH', rich);
}

/** Laat de grond tekenen door groundshader.ts (op een MeshStandardMaterial). */
export function dressTerrain(mat: T3.MeshStandardMaterial) {
  mat.defines = mat.defines || {};
  FINE.push(mat);
  GROUNDS.push(mat);
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, LAND_MAPS, MATERIAL_UNIFORMS, {
      uDetail: { value: DETAIL },
      uShade: SHADE,
      uSnowCover: SNOW_COVER,
      uAutumn: LEAF_LITTER,
      uWear: WEAR,
      uPaved: PAVED,
      uRainWet: RAIN_WET,
    });
    shader.vertexShader =
      'varying vec3 vWPos;\nvarying vec3 vWNrm;\n' +
      shader.vertexShader.replace(
        '#include <fog_vertex>',
        `#include <fog_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNrm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    const after = (chunk: string, extra: string) =>
      (shader.fragmentShader = shader.fragmentShader.replace(
        `#include <${chunk}>`,
        `#include <${chunk}>\n${extra}`,
      ));
    shader.fragmentShader = GROUND_PARS + '\n' + shader.fragmentShader;
    after('map_fragment', GROUND_COLOUR);
    after('roughnessmap_fragment', GROUND_ROUGHNESS);
    after('normal_fragment_begin', GROUND_NORMAL);
  };
  mat.customProgramCacheKey = () => 'terrain-detail';
  useMaterials(mat);
}
