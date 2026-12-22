// Laadt de echte materialen (steen, hout, gras, ...) en zet ze op de videokaart.
import * as T3 from 'three';
import { MATERIALS } from '../data/materials';
import { packLayer, type PackedMaterial, type Pixels } from './matpack';
import PackWorker from './matpack.worker?worker&inline';

/*
 * Het laadscherm wacht er een paar tellen op (zie waitForWorld in main.ts). Duurt het langer, dan begint het spel vast,
 * met patronen die de videokaart zelf uitrekent (zie surface.ts). Een achtergrondtaak pakt de foto's uit en elk beeldje
 * gaat er hooguit één materiaal naar de videokaart, zodat er niets hapert. Zijn ze er allemaal, dan lopen de echte
 * materialen in een tel of wat over de patronen heen.
 * Lukt het laden niet (geen internet, een los bestand zonder de map textures), dan blijven de patronen gewoon staan.
 */

/** De tekenaar van het spel. Die krijgen we van quality.ts: zo hoeft dit bestand de scène niet te kennen. */
let R3!: T3.WebGLRenderer;

/** De map met plaatjes staat naast de pagina: zo werkt het op elk adres en in elke submap. */
const folder = () => new URL('textures/', document.baseURI).href;
/** Zoveel materialen tegelijk ophalen. */
const AT_ONCE = 4;
/** In zoveel seconden lopen de echte materialen over de patronen heen. */
const BLEND_TIME = 1.6;

/** Een stapel van één grijs puntje: die gebruikt de videokaart tot de echte materialen er zijn. */
const BLANK = (() => {
  const t = new T3.DataArrayTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1);
  t.needsUpdate = true;
  return t;
})();
/** Voor in de shaders: de twee stapels plaatjes en hoe ver de echte materialen al in beeld zijn (0..1). */
export const MATERIAL_UNIFORMS = {
  uMatA: { value: BLANK },
  uMatN: { value: BLANK },
  uTexMix: { value: 0 },
};
/** Bovenaan elke pixel-shader die de materialen gebruikt (binnen #ifdef TP_TEX). */
export const MATERIAL_PARS = `
#ifdef TP_TEX
  uniform highp sampler2DArray uMatA; // kleur (gemiddeld 0,5) en hoogte
  uniform highp sampler2DArray uMatN; // helling opzij, helling omhoog, ruwheid
  uniform float uTexMix;
#endif`;

// De materialen van three.js die de echte plaatjes gebruiken, en of dat nu aan staat (uit op beeldkwaliteit Laag)
const USERS: T3.Material[] = [];
let inUse = false;
/** Dit three.js-materiaal kan de echte plaatjes tekenen: zijn shader heeft een stuk tussen #ifdef TP_TEX. */
export function useMaterials<M extends T3.Material>(m: M): M {
  USERS.push(m);
  switchOn(m, inUse);
  return m;
}
function switchOn(m: T3.Material, on: boolean): void {
  m.defines ??= {};
  if ('TP_TEX' in m.defines === on) return;
  if (on) m.defines.TP_TEX = '';
  else delete m.defines.TP_TEX;
  m.needsUpdate = true; // (een andere shader)
}
/** Echte materialen aan of uit. Aan: ze worden geladen als dat nog niet gebeurd was. */
export function setMaterialsOn(on: boolean, renderer: T3.WebGLRenderer): void {
  R3 = renderer;
  inUse = on && canUseMaterials();
  for (const m of USERS) switchOn(m, inUse);
  if (inUse) loadMaterials();
}

/** Zo ver zijn we met laden (voor controles in de browser). */
export const materialProgress = { asked: 0, ready: 0, failed: false, trouble: false };

let started = false,
  allLayers = false;
let stacks: { colour: T3.DataArrayTexture; detail: T3.DataArrayTexture } | null = null;
// Uitgepakt en wachtend op een plekje in een volgend beeldje
const waiting: { layer: number; packed: PackedMaterial }[] = [];

/** Kan deze browser de echte materialen tekenen? (Alleen WebGL2 kent stapels plaatjes.) */
export const canUseMaterials = (): boolean => R3.capabilities.isWebGL2;

/** Begin met laden, als dat nog niet gebeurd is. */
function loadMaterials(): void {
  if (started || !canUseMaterials()) return;
  started = true;
  R3.domElement.addEventListener('webglcontextrestored', startOver, { once: true });
  void loadAll();
}

async function loadAll(): Promise<void> {
  const unpack = startUnpacker();
  let next = 0;
  const helper = async () => {
    while (next < MATERIALS.length && !materialProgress.failed) {
      const layer = next++;
      materialProgress.asked++;
      waiting.push({ layer, packed: await loadOne(layer, unpack.run) });
    }
  };
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, helper));
  } catch {
    materialProgress.failed = true; // de patronen blijven staan
  }
  unpack.stop();
}

async function loadOne(layer: number, unpack: Unpack): Promise<PackedMaterial> {
  const url = folder() + MATERIALS[layer].name;
  const [colour, quads] = await Promise.all([fetchFile(url + '.webp'), fetchFile(url + '-d.webp')]);
  return unpack(layer, colour, quads);
}
/** Haalt één bestand op. Hapert het netwerk, dan proberen we het na een paar tellen nog eens. */
async function fetchFile(url: string, triesLeft = 3): Promise<Blob> {
  try {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(url + ': ' + answer.status);
    return await answer.blob();
  } catch (err) {
    materialProgress.trouble = true; // (het laadscherm wacht dan niet langer op de foto's)
    if (triesLeft <= 1) throw err;
    await new Promise(wake => setTimeout(wake, 2500));
    return fetchFile(url, triesLeft - 1);
  }
}

type Unpack = (layer: number, colour: Blob, quads: Blob) => Promise<PackedMaterial>;
/**
 * Uitpakken gebeurt in een achtergrondtaak. Kan de browser dat niet (een oude Safari, of een pagina die zulke taken
 * verbiedt), dan doen we het hier: dat geeft hooguit een paar kleine haperingen tijdens het laden.
 */
function startUnpacker(): { run: Unpack; stop: () => void } {
  const here: Unpack = async (layer, colour, quads) =>
    packLayer(layer, await pixelsOf(colour), await pixelsOf(quads));
  let worker: Worker | null = null;
  const jobs = new Map<
    number,
    { colour: Blob; quads: Blob; done: (p: PackedMaterial | Promise<PackedMaterial>) => void }
  >();
  // De achtergrondtaak doet het niet: alles wat nog openstaat (en nog komt) hier uitpakken
  const giveUp = () => {
    worker?.terminate();
    worker = null;
    for (const [layer, job] of jobs) job.done(here(layer, job.colour, job.quads));
    jobs.clear();
  };
  if (typeof OffscreenCanvas !== 'undefined')
    try {
      worker = new PackWorker();
      worker.onerror = giveUp;
      worker.onmessage = (e: MessageEvent<{ layer: number; packed?: PackedMaterial }>) => {
        const { layer, packed } = e.data;
        if (!packed) return giveUp();
        jobs.get(layer)?.done(packed);
        jobs.delete(layer);
      };
    } catch {
      worker = null;
    }
  return {
    run: (layer, colour, quads) => {
      if (!worker) return here(layer, colour, quads);
      const answer = new Promise<PackedMaterial>(done => jobs.set(layer, { colour, quads, done }));
      worker.postMessage({ layer, colour, quads });
      return answer;
    },
    stop: () => worker?.terminate(),
  };
}
async function pixelsOf(file: Blob): Promise<Pixels> {
  const image = await createImageBitmap(file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!; // (een 2d-canvas is er altijd)
  pen.drawImage(image, 0, 0);
  image.close();
  return pen.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Een lege stapel plaatjes op de videokaart. three.js kan een stapel alleen in één keer vullen (dat hapert), daarom
 * maken we hem hier zelf en geven we hem daarna aan three.js: `version` blijft 0, dus die vult hem nooit opnieuw.
 */
function makeStack(gl: WebGL2RenderingContext, size: number): T3.DataArrayTexture {
  const handle = gl.createTexture()!; // (alleen leeg als de videokaart ermee ophield; dan tekent er toch niets meer)
  R3.state.bindTexture(gl.TEXTURE_2D_ARRAY, handle);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(size) + 1, gl.RGBA8, size, size, MATERIALS.length);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  // Scherp blijven als je er schuin op kijkt (een straat, een dak)
  const slanted = gl.getExtension('EXT_texture_filter_anisotropic');
  if (slanted)
    gl.texParameterf(
      gl.TEXTURE_2D_ARRAY,
      slanted.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(6, R3.capabilities.getMaxAnisotropy()),
    );
  const texture = new T3.DataArrayTexture();
  (R3.properties.get(texture) as { __webglTexture?: WebGLTexture }).__webglTexture = handle;
  return texture;
}

/** Zet één materiaal op zijn plek in een stapel, met alle verkleinde versies. */
function fillLayer(
  gl: WebGL2RenderingContext,
  stack: T3.DataArrayTexture,
  layer: number,
  sizes: Uint8Array[],
): void {
  R3.state.bindTexture(gl.TEXTURE_2D_ARRAY, R3.properties.get(stack).__webglTexture);
  // (three.js zet deze standen bij elk eigen plaatje opnieuw, dus we hoeven ze niet terug te zetten)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  sizes.forEach((bytes, level) => {
    const size = Math.sqrt(bytes.length / 4);
    gl.texSubImage3D(
      gl.TEXTURE_2D_ARRAY,
      level,
      0,
      0,
      layer,
      size,
      size,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      bytes,
    );
  });
}

/** Hoeveel van de echte materialen er al zijn (0..1). Doen ze niet mee of lukt het laden niet, dan is dat 1. */
export const materialsLoaded = (): number =>
  !inUse || materialProgress.trouble ? 1 : materialProgress.ready / MATERIALS.length;
/** Tekent het spel nu met de echte materialen (op Middel en Hoog)? */
export const usingMaterials = (): boolean => inUse;
/** Zijn ze er allemaal voordat het spel begint, dan staan ze er meteen (en lopen ze niet eerst zacht in beeld). */
export function showMaterialsNow(): void {
  if (allLayers) MATERIAL_UNIFORMS.uTexMix.value = 1;
}

/** Elk beeldje: hooguit één materiaal naar de videokaart, en daarna zacht in beeld laten komen. dt in echte seconden. */
export function stepMaterials(dt: number): void {
  if (allLayers) {
    const mix = MATERIAL_UNIFORMS.uTexMix;
    if (mix.value < 1) mix.value = Math.min(1, mix.value + dt / BLEND_TIME);
    return;
  }
  const next = waiting.shift();
  if (!next) return;
  const gl = R3.getContext() as WebGL2RenderingContext;
  stacks ??= { colour: makeStack(gl, next.packed.size), detail: makeStack(gl, next.packed.size) };
  fillLayer(gl, stacks.colour, next.layer, next.packed.colour);
  fillLayer(gl, stacks.detail, next.layer, next.packed.detail);
  materialProgress.ready++;
  if (materialProgress.ready < MATERIALS.length) return;
  allLayers = true;
  MATERIAL_UNIFORMS.uMatA.value = stacks.colour;
  MATERIAL_UNIFORMS.uMatN.value = stacks.detail;
}

/**
 * Teken iets met alleen de berekende patronen. Nodig voor de pictogrammen: die hebben hun eigen tekenaar, en die kan niet
 * bij de plaatjes van de wereld.
 */
export function withoutMaterials(draw: () => void): void {
  const { uMatA, uMatN, uTexMix } = MATERIAL_UNIFORMS,
    was = [uMatA.value, uMatN.value, uTexMix.value] as const;
  uMatA.value = uMatN.value = BLANK;
  uTexMix.value = 0;
  draw();
  [uMatA.value, uMatN.value, uTexMix.value] = was;
}

// Is de videokaart even weggeweest (slaapstand, een ander programma), dan is alles van de kaart verdwenen: opnieuw laden
function startOver(): void {
  MATERIAL_UNIFORMS.uMatA.value = MATERIAL_UNIFORMS.uMatN.value = BLANK;
  MATERIAL_UNIFORMS.uTexMix.value = 0;
  stacks = null;
  allLayers = started = false;
  waiting.length = 0;
  Object.assign(materialProgress, { asked: 0, ready: 0, failed: false, trouble: false });
  loadMaterials();
}
