// Pictogrammen en portretten: kleine foto's van de 3D-modellen.
// Een foto maken kost de computer even tijd, en een menu heeft er soms twintig tegelijk nodig. Daarom staat er eerst
// een leeg plaatje, en maken we per beeldje een paar foto's. Zo hapert het spel niet als er een menu opengaat.
import * as T3 from 'three';
import { TAU } from '../config';
import { B } from '../data/buildings';
import { G } from '../game/state';
import { roadTier } from '../game/upgrades';
import { bx, paint } from './kit';
import { withoutMaterials } from './matload';
import { makeBuilding } from './models';
import { portraitModel } from './figures/photo';
import { RC } from './terrain';

let IR: T3.WebGLRenderer | null = null,
  IS: T3.Scene | null = null,
  ICAM: T3.OrthographicCamera | null = null;
function snap(obj: T3.Object3D, size = 128, zoom = 1): string {
  // De drie worden altijd samen gemaakt (bij het eerste pictogram)
  if (!IR || !IS || !ICAM) {
    IR = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    IR.setPixelRatio(1);
    IR.toneMapping = T3.CustomToneMapping; // dezelfde "film" als het spel, zie truelight.ts
    IS = new T3.Scene();
    IS.add(new T3.HemisphereLight(0xffffff, 0x6a7a58, 0.75));
    const dl = new T3.DirectionalLight(0xfff2dd, 1.7);
    dl.position.set(-3, 6, 4);
    IS.add(dl);
    ICAM = new T3.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  }
  IR.setSize(size, size, false);
  IS.add(obj);
  const bb = new T3.Box3().setFromObject(obj),
    sp2 = bb.getBoundingSphere(new T3.Sphere()),
    r = (sp2.radius * 1.02) / zoom;
  ICAM.left = -r;
  ICAM.right = r;
  ICAM.top = r;
  ICAM.bottom = -r;
  ICAM.updateProjectionMatrix();
  const c = sp2.center;
  ICAM.position.set(c.x + r * 3, c.y + r * 2.6, c.z + r * 3);
  ICAM.lookAt(c);
  IR.setClearColor(0x000000, 0);
  withoutMaterials(() => IR!.render(IS!, ICAM!));
  const url = IR.domElement.toDataURL();
  IS.remove(obj);
  return url;
}

// ---- De foto's die er al zijn, en de rij van wat nog moet ----

/** Een doorzichtig plaatje van dezelfde maat. Achter het hekje komt te staan welke foto er straks moet komen. */
const EMPTY =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='128' height='128'/%3E#foto-";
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
/** Elk beeldje: maak de volgende foto's uit de rij, en zet ze meteen op de lege plekken in de menu's. */
export function takePhotos(): void {
  if (!waiting.size) return;
  const start = performance.now();
  for (const [key, model] of waiting) {
    waiting.delete(key);
    const url = snap(model());
    photos.set(key, url);
    for (const img of document.querySelectorAll<HTMLImageElement>(`img[src$="#foto-${key}"]`)) img.src = url;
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
