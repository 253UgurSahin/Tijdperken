// Proefpagina: zet figuren in een rij op een kale vlakte, met hetzelfde licht en dezelfde camera als het spel.
import * as T3 from 'three';
import '../src/render/truelight';
import { setSkyShine } from '../src/render/surface';
import { clip, clipNames, poseRows, rowAt } from '../src/render/figures/bake';
import {
  beginFigures,
  drawActor,
  endFigures,
  figureNames,
  figureShape,
  newActor,
  startFigures,
  type Actor,
  type Outline,
} from '../src/render/figures/draw';
import '../src/render/figures/people';
import '../src/render/figures/gear';
import '../src/render/figures/soldiers';
import '../src/render/figures/foes';
import '../src/render/figures/beasts';
import '../src/render/figures/riders';
import '../src/render/figures/machines';
import '../src/render/figures/mech';
import '../src/render/figures/cartshapes';
import '../src/render/figures/dragon';
import '../src/render/figures/ghostship';
import '../src/render/figures/worldtree';
import type { Lod } from '../src/render/figures/shape';
import { sunDirAt } from '../src/util/sunpath';

/** Eén figuur op de proefpagina: welke beweging, op welk moment, en eventueel eigen getallen. */
interface Shown extends Partial<Actor> {
  kind: string;
  clip?: string;
  t?: number;
  lod?: Lod;
  outline?: Outline;
}
/** Wat er te zien is, en vanaf waar. */
interface View {
  list: Shown[];
  /** Midden van het beeld, zoom zoals in het spel (1 = gewoon, 4 = heel dichtbij) en draaiing (graden). */
  x?: number;
  z?: number;
  y?: number;
  zoom?: number;
  yaw?: number;
  pitch?: number;
  clock?: number;
  shadows?: boolean;
  /** Beeldhoek van de camera (graden): klein = zonder perspectief, handig voor een vel met veel figuren. */
  fov?: number;
}

const R = new T3.WebGLRenderer({ antialias: true });
R.setPixelRatio(devicePixelRatio);
R.setSize(innerWidth, innerHeight);
R.shadowMap.enabled = true;
R.shadowMap.type = T3.PCFSoftShadowMap;
R.toneMapping = T3.CustomToneMapping;
document.body.appendChild(R.domElement);
const S = new T3.Scene();
S.background = new T3.Color('#8fa06a');
const camera = new T3.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 300);
const hemi = new T3.HemisphereLight(0xffffff, 0xffffff, 0.5);
hemi.color.setRGB(0.68, 0.84, 1.12);
hemi.groundColor.setRGB(0.36, 0.33, 0.22);
const sun = new T3.DirectionalLight(0xffffff, 1.75);
sun.color.setRGB(1, 0.93, 0.82);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
S.add(hemi, sun, sun.target);
setSkyShine(1);
const ground = new T3.Mesh(
  new T3.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
  new T3.MeshStandardMaterial({ color: '#7d8f55', roughness: 1 }),
);
ground.receiveShadow = true;
S.add(ground);
startFigures(S);

function show(view: View): { triangles: number; calls: number } {
  const x = view.x ?? 0,
    z = view.z ?? 0,
    y = view.y ?? 0.25,
    fov = view.fov ?? 30,
    d = (27 / (view.zoom ?? 4)) * (Math.tan(Math.PI / 12) / Math.tan((fov * Math.PI) / 360)),
    yaw = ((view.yaw ?? 45) * Math.PI) / 180,
    pitch = ((view.pitch ?? 50) * Math.PI) / 180;
  camera.position.set(
    x + Math.cos(pitch) * Math.sin(yaw) * d,
    y + Math.sin(pitch) * d,
    z + Math.cos(pitch) * Math.cos(yaw) * d,
  );
  camera.lookAt(x, y, z);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const dir = new T3.Vector3(...sunDirAt(view.clock ?? 12)),
    half = Math.max(2, (27 / (view.zoom ?? 4)) * 0.7);
  sun.position.set(x, 0, z).addScaledVector(dir, 40);
  sun.target.position.set(x, 0, z);
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 90 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.updateMatrixWorld();
  beginFigures();
  for (const s of view.list) {
    const a = Object.assign(newActor(s.kind), s);
    if (s.clip) a.row = rowAt(clip(s.clip), s.t ?? 0);
    drawActor(a, s.lod ?? 0, view.shadows ?? true, s.outline ?? 0);
  }
  endFigures(0.0014 * (27 / (view.zoom ?? 4)));
  R.info.reset();
  R.render(S, camera);
  return { triangles: R.info.render.triangles, calls: R.info.render.calls };
}

/** Voor de controle in de browser (zie de scripts die deze pagina openen). */
declare global {
  interface Window {
    figuren: {
      show: typeof show;
      names: () => string[];
      clips: () => string[];
      triangles: (name: string) => number[];
      rows: () => number;
    };
  }
}
window.figuren = {
  show,
  names: figureNames,
  clips: clipNames,
  triangles: name => ([0, 1, 2] as Lod[]).map(lod => figureShape(name, lod).index.length / 3),
  rows: () => poseRows().count,
};
