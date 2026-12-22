// Pictogrammen en portretten: kleine foto's van de 3D-modellen.
// Een foto maken kost de computer even tijd, en een menu heeft er soms twintig tegelijk nodig. Daarom staat er eerst
// een leeg plaatje, en maken we per beeldje een paar foto's. Zo hapert het spel niet als er een menu opengaat.
import * as T3 from 'three';
import { TAU } from '../config';
import { B } from '../data/buildings';
import { G } from '../game/state';
import { roadTier } from '../game/upgrades';
import { bx, paint } from './kit';
import { withoutLamps } from './lamps';
import { buildingExamples } from './later';
import { withoutMaterials } from './matload';
import { makeBuilding } from './models';
import { photoMaterial, portraitModel } from './figures/photo';
import { RC } from './terrain';
import { askShaders, example, shadersReady } from './warmup';

/** De fotostudio: een eigen tekenaar met een eigen lamp, los van de wereld. */
interface Studio {
  renderer: T3.WebGLRenderer;
  scene: T3.Scene;
  camera: T3.OrthographicCamera;
}
let studio: Studio | null = null;
function openStudio(): Studio {
  if (studio) return studio;
  const renderer = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.setPixelRatio(1);
  renderer.toneMapping = T3.CustomToneMapping; // dezelfde "film" als het spel, zie truelight.ts
  const scene = new T3.Scene();
  scene.add(new T3.HemisphereLight(0xffffff, 0x6a7a58, 0.75));
  const lamp = new T3.DirectionalLight(0xfff2dd, 1.7);
  lamp.position.set(-3, 6, 4);
  scene.add(lamp);
  return (studio = { renderer, scene, camera: new T3.OrthographicCamera(-1, 1, 1, -1, 0.1, 100) });
}
/** Tijdens het laden: vraag de shaders voor de foto's alvast aan (zie warmup.ts). */
export function preparePhotos(): void {
  const { renderer, scene, camera } = openStudio();
  askShaders(renderer, scene, camera, [...buildingExamples(), example(photoMaterial())]);
}
/** Welk deel van die shaders is klaar (0..1)? */
export const photosReady = (): number => (studio ? shadersReady(studio.renderer) : 1);

/** Zo groot is een foto, in pixels. */
const SIZE = 128;
/** Zet het model midden in beeld, schuin van boven gezien, en druk af. De foto staat dan nog op de videokaart. */
function shoot(model: T3.Object3D): void {
  const { renderer, scene, camera } = openStudio();
  renderer.setSize(SIZE, SIZE, false);
  scene.add(model);
  const { center, radius } = new T3.Box3().setFromObject(model).getBoundingSphere(new T3.Sphere()),
    r = radius * 1.02;
  camera.left = camera.bottom = -r;
  camera.right = camera.top = r;
  camera.updateProjectionMatrix();
  camera.position.set(center.x + r * 3, center.y + r * 2.6, center.z + r * 3);
  camera.lookAt(center);
  renderer.setClearColor(0x000000, 0);
  withoutLamps(() => withoutMaterials(() => renderer.render(scene, camera)));
  scene.remove(model);
}

/*
 * Een foto van de videokaart terughalen kan niet meteen: die moet eerst al zijn andere tekenwerk afmaken, en daar zou
 * het hele spel op wachten. Daarom vragen we de foto aan, en halen we hem een paar beeldjes later op.
 */
interface Roll {
  key: string;
  store: WebGLBuffer;
  signal: WebGLSync;
}
const underway: Roll[] = [];
/** Zoveel foto's tegelijk onderweg. */
const MOST_UNDERWAY = 6;

function askPhoto(gl: WebGL2RenderingContext, key: string): void {
  const store = gl.createBuffer()!; // (alleen leeg als de videokaart ermee ophield)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, SIZE * SIZE * 4, gl.STREAM_READ);
  gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  underway.push({ key, store, signal: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)! });
  gl.flush();
}
/** De foto's die klaar zijn, op volgorde. */
function collectPhotos(gl: WebGL2RenderingContext): void {
  while (underway.length) {
    const { key, store, signal } = underway[0],
      state = gl.clientWaitSync(signal, 0, 0);
    if (state === gl.TIMEOUT_EXPIRED) return; // (nog niet klaar: volgend beeldje weer kijken)
    const pixels = new Uint8Array(SIZE * SIZE * 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.deleteBuffer(store);
    gl.deleteSync(signal);
    underway.shift();
    hangUp(key, develop(pixels));
  }
}

const darkroom = document.createElement('canvas');
darkroom.width = darkroom.height = SIZE;
/** Van losse pixels naar een plaatje. De videokaart geeft de onderste rij eerst, en kleuren al vermengd met de rand. */
function develop(pixels: Uint8Array): string {
  const pen = darkroom.getContext('2d', { willReadFrequently: true })!, // (een 2d-canvas is er altijd)
    picture = pen.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const from = ((SIZE - 1 - y) * SIZE + x) * 4,
        to = (y * SIZE + x) * 4,
        cover = pixels[from + 3];
      if (!cover) continue;
      for (let c = 0; c < 3; c++) picture.data[to + c] = (pixels[from + c] * 255) / cover;
      picture.data[to + 3] = cover;
    }
  pen.putImageData(picture, 0, 0);
  return darkroom.toDataURL();
}

// ---- De foto's die er al zijn, en de rij van wat nog moet ----

/** Een doorzichtig plaatje van dezelfde maat. Achter het hekje komt te staan welke foto er straks moet komen. */
const EMPTY = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${SIZE}' height='${SIZE}'/%3E#foto-`;
/** Hooguit zo lang per beeldje bezig met foto's (milliseconden); er komt er altijd minstens één af. */
const PHOTO_TIME = 4;
const photos = new Map<string, string>();
const waiting = new Map<string, () => T3.Object3D>();

/** De foto als hij er is, en anders voorlopig een leeg plaatje (de foto komt dan in de rij). */
function photo(key: string, model: () => T3.Object3D): string {
  const ready = photos.get(key);
  if (ready) return ready;
  waiting.set(key, model);
  return EMPTY + key;
}
/** De foto is er: zet hem op alle lege plekken in de menu's. */
function hangUp(key: string, url: string): void {
  photos.set(key, url);
  for (const img of document.querySelectorAll<HTMLImageElement>(`img[src$="#foto-${key}"]`)) img.src = url;
}
/** Elk beeldje: haal op wat klaar is, en maak de volgende foto's uit de rij. */
export function takePhotos(): void {
  if (!waiting.size && !underway.length) return;
  const { renderer } = openStudio(),
    gl = renderer.getContext(),
    modern = renderer.capabilities.isWebGL2 ? (gl as WebGL2RenderingContext) : null;
  if (modern) collectPhotos(modern);
  const start = performance.now();
  for (const [key, model] of waiting) {
    if (underway.length >= MOST_UNDERWAY) return;
    waiting.delete(key);
    shoot(model());
    if (modern) askPhoto(modern, key);
    else hangUp(key, renderer.domElement.toDataURL()); // (oude browsers: gewoon even wachten)
    if (performance.now() - start > PHOTO_TIME) return;
  }
}

function roadModel(tier: number): T3.Group {
  const g = new T3.Group();
  bx(g, 1, 0.04, 1, `rgb(${RC[tier]!.join(',')})`);
  bx(g, 1, 0.03, 0.08, '#5a7a3a', 0, 0, 0.55);
  bx(g, 1, 0.03, 0.08, '#5a7a3a', 0, 0, -0.55);
  return g;
}
export function iconFor(type: string): string {
  const age = G.age;
  if (B[type].road) {
    const tier = roadTier();
    return photo(`weg${tier}`, () => roadModel(tier));
  }
  return photo(type + (type === 'townhall' ? age : ''), () => makeBuilding(type, age, null));
}
/** Portret van een dorpeling (taak), soldaat (soort), vijand (nummer) of kampioen: zie portraitModel in photo.ts. */
export function portrait(kind: string, key: string | number): string {
  // (dorpelingen dragen in elk tijdperk andere kleren, en het leger draagt de kleur van zijn speler)
  const look = `p${kind}${key}-${kind === 'v' ? G.age : 0}-${G.nr}-${paint.version}`;
  return photo(look, () => portraitModel(kind, key));
}
export function circ(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, Math.max(0.1, r), 0, TAU);
  c.fill();
}
