// Maakt alle shaders klaar voordat het spel in beeld komt, zodat er tijdens het spelen niets hapert.
import * as T3 from 'three';

/*
 * Een shader is een klein programma waarmee de videokaart iets tekent. Het spel heeft er tientallen. De videokaart kan
 * er veel tegelijk maken, maar three.js wacht na elke shader tot hij af is: dan duurt het laden veel langer dan nodig.
 * Daarom vragen we ze eerst allemaal aan, zonder te wachten. Daarna kijken we elk beeldje hoeveel er al klaar zijn.
 */

/** Een ding met een materiaal: samen bepalen ze welke shader er nodig is. */
export type Drawn = T3.Object3D & {
  material: T3.Material | T3.Material[];
  customDepthMaterial?: T3.Material;
};
const isDrawn = (o: T3.Object3D): o is Drawn => !!(o as Partial<Drawn>).material;
/** Alles in deze scène wat getekend kan worden, ook als het nu verborgen is. */
export function drawnIn(scene: T3.Object3D): Drawn[] {
  const found: Drawn[] = [];
  scene.traverse(o => isDrawn(o) && found.push(o));
  return found;
}

const FLAT = new T3.PlaneGeometry(1, 1);
/** Hoe iets getekend wordt: los, met veel tegelijk ('many') of met veel tegelijk in eigen kleuren ('coloured'). */
type Way = 'one' | 'many' | 'coloured';
/** Een voorbeeld van iets dat pas later in beeld komt, om de shader van zijn materiaal nu al te kunnen maken. */
export function example(material: T3.Material, way: Way = 'one', shadow?: 'plain' | T3.Material): Drawn {
  let thing: Drawn = new T3.Mesh(FLAT, material);
  if (way !== 'one') {
    const many = new T3.InstancedMesh(FLAT, material, 1);
    if (way === 'coloured') many.setColorAt(0, new T3.Color());
    thing = many;
  }
  thing.castShadow = !!shadow;
  if (shadow && shadow !== 'plain') thing.customDepthMaterial = shadow;
  return thing;
}

// ---- Aanvragen zonder te wachten ----

/** Hiermee breken we three.js af op het punt waar het op de videokaart zou gaan wachten. */
const NOT_YET = new Error('deze shader is nog niet klaar');

/** Vraag alle shaders van deze dingen aan. Three.js denkt dat dit de hele scène is. */
function ask(renderer: T3.WebGLRenderer, scene: T3.Object3D, camera: T3.Camera, things: Drawn[]): void {
  scene.traverse = visit => {
    for (const thing of things) {
      const list = Array.isArray(thing.material) ? thing.material : [thing.material];
      for (const material of list) {
        // Doorzichtig en van twee kanten te zien: dat tekent three.js in twee keer, met twee shaders
        const own = material.side,
          twice = material.transparent && own === T3.DoubleSide && !material.forceSinglePass;
        for (const side of twice ? [T3.BackSide, T3.FrontSide] : [own]) {
          material.side = side;
          try {
            visit(Object.create(thing, { material: { value: material } }) as Drawn);
          } catch (e) {
            if (e !== NOT_YET) throw e;
            // Three.js denkt nu dat dit materiaal helemaal klaar is, maar tekent nog met de shader van hiervoor (van
            // een andere beeldkwaliteit: dan kloppen de kleuren niet). Zo zoekt het bij het tekenen opnieuw de goede.
            renderer.properties.get(material).__version = -1;
          }
        }
        material.side = own;
      }
    }
  };
  try {
    renderer.compile(scene, camera);
  } finally {
    Reflect.deleteProperty(scene, 'traverse'); // (weer gewoon de hele scène doorlopen)
  }
}

/** Het materiaal waarmee three.js de schaduw van iets tekent (dezelfde keuze als in WebGLShadowMap). */
const shadowSide = (side: T3.Side): T3.Side =>
  side === T3.FrontSide ? T3.BackSide : side === T3.BackSide ? T3.FrontSide : T3.DoubleSide;
const plainShadows = new Map<T3.Side, T3.Material>();
function shadowMaterial(thing: Drawn): T3.Material {
  if (thing.customDepthMaterial) return thing.customDepthMaterial;
  const material = Array.isArray(thing.material) ? thing.material[0] : thing.material,
    side = material.shadowSide ?? shadowSide(material.side);
  let shadow = plainShadows.get(side);
  if (!shadow) {
    shadow = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking, side });
    plainShadows.set(side, shadow);
  }
  return shadow;
}

/**
 * Vraag de shaders aan van deze dingen, van hun schaduwen en van de nabewerking (wholeScreen). Dit duurt maar even:
 * de videokaart maakt ze daarna op de achtergrond. Zie shadersReady.
 */
export function askShaders(
  renderer: T3.WebGLRenderer,
  scene: T3.Scene,
  camera: T3.Camera,
  things: Drawn[],
  wholeScreen: T3.Material[] = [],
): void {
  const casters = things
    .filter(thing => thing.castShadow)
    .map(thing => Object.create(thing, { material: { value: shadowMaterial(thing) } }) as Drawn);

  // Three.js vraagt na elke nieuwe shader wat erin zit. Dan moet hij af zijn, en dat is precies het wachten.
  // (Soms tekent three.js tussendoor zelf iets, zoals de spiegeling van de lucht: dan moet hij wel echt wachten.)
  const gl = renderer.getContext(),
    askNormally = gl.getProgramParameter,
    drawNormally = renderer.render;
  let drawing = false;
  renderer.render = (what, from) => {
    drawing = true;
    drawNormally.call(renderer, what, from);
    drawing = false;
  };
  gl.getProgramParameter = (program: WebGLProgram, what: number) => {
    if (what === gl.ACTIVE_UNIFORMS && !drawing) throw NOT_YET;
    return askNormally.call(gl, program, what);
  };
  const fog = scene.fog;
  try {
    ask(renderer, scene, camera, things);
    scene.fog = null; // (schaduwen tekent three.js zonder nevel)
    ask(renderer, scene, camera, casters);
    for (const material of wholeScreen) {
      const screen = new T3.Mesh(FLAT, material);
      ask(renderer, screen, camera, [screen]);
    }
  } finally {
    scene.fog = fog;
    gl.getProgramParameter = askNormally;
    renderer.render = drawNormally;
  }
}

/** Welk deel van de shaders is klaar (0..1)? Kan de browser dat niet zeggen, dan wachten we er niet op. */
export function shadersReady(renderer: T3.WebGLRenderer): number {
  const gl = renderer.getContext(),
    can = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null,
    all = renderer.info.programs ?? [];
  if (!can || !all.length) return 1;
  const ready = all.filter(p => gl.getProgramParameter(p.program, can.COMPLETION_STATUS_KHR));
  return ready.length / all.length;
}
