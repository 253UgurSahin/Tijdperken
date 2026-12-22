// De 3D-scène (three.js): renderer, licht en camera-instellingen.
import * as T3 from 'three';
import { store } from '../core/store';
import { screenRight } from '../core/view';
import { $ } from '../util/dom';
import { SUN_NOON } from '../util/sunpath';
import { CX, CY } from '../config';
import { placeLamps } from './lamps';
import { resizePost } from './post';

export const cv = $<HTMLCanvasElement>('#cv'),
  ov = $<HTMLCanvasElement>('#ov'),
  octx = ov.getContext('2d')!,
  worldEl = $('#world');
export let DPR: number = 1,
  VW: number = 1,
  VH: number = 1;
/** De camera: waar hij naar kijkt (x, y), hoe ver ingezoomd (z) en waar hij naartoe schuift (tx, ty). */
export interface CamState {
  x: number;
  y: number;
  z: number;
  tx: number | null;
  ty: number | null;
  /** Gewenste zoom bij vloeiend zoomen, en het schermpunt dat daarbij op zijn plek blijft (zie input.ts). */
  tz?: number | null;
  anchor?: [number, number] | null;
}
export const cam: CamState = { x: CX, y: CY, z: 1, tx: null, ty: null };
/** Hoe ver een punt naar rechts ligt op het scherm (voor vergelijken), bij de draaiing van nu. */
export const scrX = (x: number, y: number): number => screenRight(x, y);
const LOWQ = matchMedia('(pointer:coarse)').matches;
const HAS_WEBGL2 = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    // Meteen weer opruimen: anders houdt dit proefcanvas videogeheugen en een van de weinige WebGL-plekken vast
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
})();
/**
 * Gladde randen op het canvas zelf: alleen nog op computers zonder WebGL2. Met WebGL2 tekenen we de wereld in het
 * eigen gladgestreken render-doel van de nabewerking (post.ts); het canvas krijgt dan alleen het eindbeeld, en een
 * gladgestreken canvas zou alleen videogeheugen kosten (zo'n 4,5 keer zoveel per pixel). Telefoons blijven zoals ze waren.
 */
export const CANVAS_AA = !LOWQ && !HAS_WEBGL2;
// Geen stencil: niets in het spel gebruikt hem (de omlijning werkt met opgeblazen achterkanten, zie outline.ts).
// De diepte blijft: zonder nabewerking (telefoons op Laag, WebGL1) tekenen we direct op het canvas.
export const R3 = new T3.WebGLRenderer({
  canvas: cv,
  antialias: CANVAS_AA,
  depth: true,
  // (telefoons houden hun stencil: daar verandert bewust niets, tot het op een echte telefoon gemeten is)
  stencil: LOWQ,
  powerPreference: 'high-performance',
});
// Elke shader nakijken op fouten kost bij het laden veel tijd: alleen bij het ontwikkelen
R3.debug.checkShaderErrors = import.meta.env.DEV;
R3.shadowMap.enabled = true;
R3.shadowMap.type = T3.PCFSoftShadowMap;
export const S3 = new T3.Scene();
export const CAM3 = new T3.PerspectiveCamera(30, 1, 0.5, 900);
const FOGC = new T3.Color('#22302c');
S3.background = FOGC.clone();
S3.fog = new T3.Fog(FOGC.clone(), 60, 160);
export const hemi = new T3.HemisphereLight(0xdfe8f5, 0x3a4628, 0.55);
S3.add(hemi);
export const sun = new T3.DirectionalLight(0xfff0d8, 0.95);
/**
 * Richting naar de zon (overdag) of de maan ('s nachts). lighting.ts zet hem elk beeldje naar de klok,
 * camera.ts zet er het schaduwlicht mee neer.
 */
export const SUN_DIR = new T3.Vector3(...SUN_NOON);
sun.castShadow = true;
sun.shadow.mapSize.set(LOWQ ? 1024 : 2048, LOWQ ? 1024 : 2048);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
S3.add(sun);
S3.add(sun.target);
// De lampen van de stad: dan weet de camera precies waar hij staat (zie lamps.ts)
S3.onBeforeRender = (_renderer, _scene, camera) => placeLamps(camera);
export function resize() {
  const r = worldEl.getBoundingClientRect();
  DPR = Math.min(LOWQ ? 1.5 : 2, window.devicePixelRatio || 1);
  VW = Math.max(1, r.width);
  VH = Math.max(1, r.height);
  // De 3D-wereld mag op een lagere resolutie draaien (store.resScale, zie quality.ts); de HUD blijft scherp
  // Plus een maximum aantal pixels per kwaliteitsstand: op een 5K2K- of 4K-scherm wordt de wereld
  // zo nooit zwaarder dan de videokaart aankan (de HUD blijft altijd scherp)
  const budget = store.pixelBudget || 12e6,
    gl = Math.min(DPR * (store.resScale || 1), Math.sqrt(budget / (VW * VH)));
  R3.setPixelRatio(gl);
  R3.setSize(VW, VH, false);
  resizePost(VW, VH, gl);
  ov.width = Math.round(VW * DPR);
  ov.height = Math.round(VH * DPR);
  CAM3.aspect = VW / VH;
  CAM3.updateProjectionMatrix();
}
// Bij een nieuwe venstergrootte pas vlak vóór het volgende beeldje (zie requestResize): zo gebeurt het ook met de
// ResizeObserver hieronder maar één keer, en nooit midden in een beeldje
addEventListener('resize', () => requestResize());
// Ook als het venster naar een scherm met een andere pixeldichtheid gaat
try {
  const watchDpr = () => {
    requestResize();
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', watchDpr, {
      once: true,
    });
  };
  matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', watchDpr, {
    once: true,
  });
} catch (e) {
  // (oude browser zonder matchMedia-events: dan alleen bij een gewone resize)
}
// Vraag om een nieuwe grootte die pas vlak vóór het volgende beeldje ingaat (zie quality.ts)
let resizeWanted = false;
export const requestResize = () => (resizeWanted = true);
// Ook als de wereld van grootte verandert zonder dat het venster dat doet (bijv. bij het opstarten, nog voor
// de opmaak klaar is): anders klopt de maat van de wereld niet en wordt er te groot of te klein getekend
try {
  new ResizeObserver(requestResize).observe(worldEl);
} catch (e) {
  // (oude browser: dan alleen bij het draaien of groter maken van het venster, zie hierboven)
}
export function applyPendingResize() {
  if (!resizeWanted) return;
  resizeWanted = false;
  resize();
}
