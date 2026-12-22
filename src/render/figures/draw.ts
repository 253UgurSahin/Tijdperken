// Tekent alle figuren van één soort in één keer, hoeveel er ook rondlopen, in drie maten van detail.
import * as T3 from 'three';
import { bakeAllClips } from './clips';
import { ROW_SIZE, poseRows } from './bake';
import {
  FIGURE_UNIFORMS,
  POSES_PER_COLUMN,
  makeFigureHull,
  makeFigureMaterial,
  makeFigureShadow,
  packGlow,
} from './look';
import { BONE_SLOTS } from './rig';
import { shadeHuman } from './shade';
import { ShapeBuilder, type FigureShape, type Lod } from './shape';

/** Eén getekend mens, dier, wapen of voertuig. De rest van het spel past alleen deze getallen aan. */
export interface Actor {
  /** Welke vorm (zie defineFigure). */
  kind: string;
  x: number;
  /** Hoogte boven de grond (tegels). */
  y: number;
  z: number;
  angle: number;
  /** De houding nu, de vorige houding en hoeveel die nog meetelt (0 = niet meer). Zie rowAt in bake.ts. */
  row: number;
  oldRow: number;
  blend: number;
  size: number;
  /** Kleuren als getal (0xrrggbb): twee voor de kleren, haar, huid en het team. */
  clothA: number;
  clothB: number;
  hair: number;
  skin: number;
  team: number;
  /** Welke losse delen te zien zijn (één bit per deel: hoed, gereedschap, vracht, ...). */
  parts: number;
  /** Oplichten bij een treffer (0..1) en hoe zichtbaar hij is (0..1, om te laten verdwijnen). */
  flash: number;
  shown: number;
  /** Draaiing van de koepel van een voertuig, ten opzichte van het voertuig zelf. */
  aim: number;
  /** Bestaat alleen uit losse delen (gereedschap): zonder delen valt er niets te tekenen. */
  optional: boolean;
}

/** Een nieuw figuur in ruststand. */
export const newActor = (kind: string): Actor => ({
  kind,
  x: 0,
  y: 0,
  z: 0,
  angle: 0,
  row: 0,
  oldRow: 0,
  blend: 0,
  size: 0.3125,
  clothA: 0xb8a888,
  clothB: 0x6b5a44,
  hair: 0x3b2a1a,
  skin: 0xd9a981,
  team: 0x2f6fd6,
  parts: 0,
  flash: 0,
  shown: 1,
  aim: 0,
  optional: false,
});

/** Zoveel getallen per figuur gaan naar de videokaart: vier keer vier (zie iPlace, iMove, iTint en iMore). */
const STRIDE = 16;

interface FigureKind {
  build: (b: ShapeBuilder) => void;
  human: boolean;
  shapes: (FigureShape | null)[];
  bases: (T3.BufferGeometry | null)[];
  layers: (Layer | null)[];
  /** De omlijningen (geselecteerd en aangewezen), per detail. */
  hulls: (Layer | null)[][];
}
const kinds = new Map<string, FigureKind>();

/** Meld een soort figuur aan. De vorm wordt pas gemaakt als hij voor het eerst nodig is. */
export function defineFigure(name: string, build: (b: ShapeBuilder) => void, human = true): void {
  kinds.set(name, {
    build,
    human,
    shapes: [null, null, null],
    bases: [null, null, null],
    layers: [null, null, null],
    hulls: [
      [null, null, null],
      [null, null, null],
    ],
  });
}
export const figureNames = (): string[] => [...kinds.keys()];

function kindOf(name: string): FigureKind {
  const kind = kinds.get(name);
  if (!kind) throw new Error('Onbekend figuur: ' + name);
  return kind;
}

/** De vorm van een soort figuur bij een maat van detail (één keer gemaakt). */
export function figureShape(name: string, lod: Lod): FigureShape {
  const kind = kindOf(name);
  let shape = kind.shapes[lod];
  if (!shape) {
    const b = new ShapeBuilder(lod);
    kind.build(b);
    shape = b.finish();
    if (kind.human) shadeHuman(shape);
    kind.shapes[lod] = shape;
  }
  return shape;
}

/** De vorm als three.js-geometrie. */
function baseGeometry(name: string, lod: Lod): T3.BufferGeometry {
  const kind = kindOf(name);
  let g = kind.bases[lod];
  if (!g) {
    const s = figureShape(name, lod),
      count = s.positions.length / 3;
    g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.BufferAttribute(s.positions, 3));
    g.setAttribute('normal', new T3.BufferAttribute(s.normals, 3));
    g.setAttribute('color', new T3.BufferAttribute(s.colours, 3));
    g.setAttribute('fBones', new T3.BufferAttribute(s.bones, 4));
    g.setAttribute('fLook', new T3.BufferAttribute(s.looks, 4));
    g.setIndex(new T3.BufferAttribute(count < 65536 ? new Uint16Array(s.index) : s.index, 1));
    kind.bases[lod] = g;
  }
  return g;
}

/** Eén tekenopdracht: een vorm met een lijst figuren. */
class Layer {
  mesh: T3.Mesh;
  /** Gewone figuren, en figuren die alleen een schaduw geven (die staan achteraan in de lijst). */
  count = 0;
  private shadows = 0;
  private data: Float32Array;
  private extra = new Float32Array(STRIDE * 16);
  private buffer: T3.InstancedInterleavedBuffer;
  private geometry: T3.InstancedBufferGeometry;

  constructor(
    private base: T3.BufferGeometry,
    material: T3.Material,
    private parent: T3.Object3D,
  ) {
    this.data = new Float32Array(STRIDE * 32);
    this.buffer = new T3.InstancedInterleavedBuffer(this.data, STRIDE);
    this.geometry = this.makeGeometry();
    this.mesh = new T3.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false; // (wat buiten beeld is, komt niet eens in de lijst)
    this.mesh.matrixAutoUpdate = false;
    // De schaduwkaart wordt eerst getekend en krijgt alle figuren; daarna het beeld, zonder de schaduwfiguren
    this.mesh.onBeforeRender = () => {
      this.geometry.instanceCount = this.count;
    };
    this.mesh.onAfterRender = () => {
      this.geometry.instanceCount = this.count + this.shadows;
    };
    parent.add(this.mesh);
  }

  private makeGeometry(): T3.InstancedBufferGeometry {
    const g = new T3.InstancedBufferGeometry();
    g.setIndex(this.base.index);
    for (const [name, a] of Object.entries(this.base.attributes)) g.setAttribute(name, a);
    this.buffer.setUsage(T3.DynamicDrawUsage);
    ['iPlace', 'iMove', 'iTint', 'iMore'].forEach((name, k) =>
      g.setAttribute(name, new T3.InterleavedBufferAttribute(this.buffer, 4, k * 4)),
    );
    return g;
  }

  begin(): void {
    this.count = this.shadows = 0;
  }

  add(a: Actor, shadowOnly: boolean): void {
    let list = shadowOnly ? this.extra : this.data;
    const at = (shadowOnly ? this.shadows++ : this.count++) * STRIDE;
    if (at + STRIDE > list.length) {
      const bigger = new Float32Array(list.length * 2);
      bigger.set(list);
      list = bigger;
      if (shadowOnly) this.extra = bigger;
      else this.data = bigger;
    }
    list[at] = a.x;
    list[at + 1] = a.y;
    list[at + 2] = a.z;
    list[at + 3] = a.angle;
    list[at + 4] = a.row;
    list[at + 5] = a.oldRow;
    list[at + 6] = a.blend;
    list[at + 7] = a.size;
    list[at + 8] = a.clothA;
    list[at + 9] = a.clothB;
    list[at + 10] = a.hair;
    list[at + 11] = a.skin;
    list[at + 12] = a.team;
    list[at + 13] = a.parts;
    list[at + 14] = packGlow(a.flash, a.shown);
    list[at + 15] = a.aim;
  }

  /** Klaar met vullen: de lijst naar de videokaart. */
  end(): void {
    const total = this.count + this.shadows;
    this.mesh.visible = total > 0;
    if (!total) return;
    if (total * STRIDE > this.data.length) {
      const bigger = new Float32Array(Math.max(this.data.length * 2, total * STRIDE));
      bigger.set(this.data);
      this.data = bigger;
    }
    if (this.shadows) this.data.set(this.extra.subarray(0, this.shadows * STRIDE), this.count * STRIDE);
    if (this.buffer.array !== this.data) {
      // De lijst is gegroeid: een nieuwe buffer, en dus ook een nieuwe geometrie met dezelfde vorm
      this.buffer = new T3.InstancedInterleavedBuffer(this.data, STRIDE);
      this.geometry = this.makeGeometry();
      this.mesh.geometry = this.geometry;
    }
    this.geometry.instanceCount = total;
    this.buffer.updateRange.count = total * STRIDE;
    this.buffer.needsUpdate = true;
  }

  remove(): void {
    this.parent.remove(this.mesh);
  }
}

let material: T3.MeshStandardMaterial | null = null,
  shadowMaterial: T3.MeshDepthMaterial | null = null,
  hullMaterials: T3.ShaderMaterial[] = [],
  parent: T3.Object3D | null = null;

/** Welke omlijning een figuur krijgt: geen, geselecteerd of aangewezen. */
export type Outline = 0 | 1 | 2;

/** Zet de animatietabel in een plaatje voor de videokaart. */
function poseTexture(): T3.DataTexture {
  const { rows, count } = poseRows(),
    columns = Math.ceil(count / POSES_PER_COLUMN),
    width = columns * BONE_SLOTS * 3,
    height = Math.min(count, POSES_PER_COLUMN),
    data = new Float32Array(width * height * 4);
  for (let row = 0; row < count; row++) {
    const column = Math.floor(row / POSES_PER_COLUMN),
      at = ((row % POSES_PER_COLUMN) * width + column * BONE_SLOTS * 3) * 4;
    data.set(rows.subarray(row * ROW_SIZE, (row + 1) * ROW_SIZE), at);
  }
  const t = new T3.DataTexture(data, width, height, T3.RGBAFormat, T3.FloatType);
  t.needsUpdate = true;
  return t;
}

/** Eén keer: alle bewegingen uitrekenen. Portretten kunnen dit al nodig hebben voordat het spel iets tekent. */
export function prepareFigures(): void {
  if (FIGURE_UNIFORMS.uPoses.value) return;
  bakeAllClips();
  FIGURE_UNIFORMS.uPoses.value = poseTexture();
}
/** Eén keer: de materialen klaarzetten. `scene` is waar de figuren in komen. */
export function startFigures(scene: T3.Object3D): void {
  if (parent) return;
  parent = scene;
  prepareFigures();
  material = makeFigureMaterial();
  shadowMaterial = makeFigureShadow();
  hullMaterials = [makeFigureHull('#b8ff9a'), makeFigureHull('#fff4d6')];
}

function layerOf(name: string, lod: Lod): Layer {
  const kind = kindOf(name);
  let layer = kind.layers[lod];
  if (!layer) {
    // (startFigures is dan al geweest: die zet materiaal en scène klaar)
    layer = new Layer(baseGeometry(name, lod), material!, parent!);
    // (van dichtbij geeft een grovere vorm de schaduw, zie drawActor)
    layer.mesh.castShadow = lod > 0;
    layer.mesh.receiveShadow = true;
    layer.mesh.customDepthMaterial = shadowMaterial!;
    kind.layers[lod] = layer;
    active.push(layer);
  }
  return layer;
}
function hullOf(name: string, lod: Lod, which: 0 | 1): Layer {
  const kind = kindOf(name);
  let layer = kind.hulls[which][lod];
  if (!layer) {
    layer = new Layer(baseGeometry(name, lod), hullMaterials[which], parent!);
    kind.hulls[which][lod] = layer;
    active.push(layer);
  }
  return layer;
}
const active: Layer[] = [];

/** Eén figuur als los model, buiten de lijsten van het spel om (voor een portret). */
export function standAlone(a: Actor, look: T3.Material, into: T3.Object3D): T3.Mesh {
  const layer = new Layer(baseGeometry(a.kind, 0), look, into);
  layer.add(a, false);
  layer.end();
  return layer.mesh;
}

/** Begin van een beeldje: alle lijsten leeg. */
export function beginFigures(): void {
  for (const layer of active) layer.begin();
}
/** Zet een figuur in de lijst van zijn soort. */
export function drawActor(a: Actor, lod: Lod, shadow: boolean, outline: Outline = 0): void {
  layerOf(a.kind, lod).add(a, false);
  // Van dichtbij komt de schaduw van de grovere vorm: die is veel sneller en het verschil zie je niet
  if (shadow && lod === 0) layerOf(a.kind, 1).add(a, true);
  if (outline) hullOf(a.kind, lod, outline === 1 ? 0 : 1).add(a, false);
}
/** Eind van een beeldje: alles naar de videokaart. `width` = dikte van de omlijning (tegels). */
export function endFigures(width = 0.01): void {
  for (const m of hullMaterials) m.uniforms.uWidth.value = width;
  for (const layer of active) layer.end();
}
