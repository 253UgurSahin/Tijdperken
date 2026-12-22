// Alles wat plat op de grond onder een figuur ligt: zachte schaduwvlek, teamring, selectiering en stippen van ver.
import * as T3 from 'three';
import { LIGHT_GLSL } from '../truelight';

/** Soort merkteken: schaduwvlek, ring in de teamkleur, volle stip (ver uitgezoomd) of selectiering. */
export const MARK = { shade: 0, ring: 1, dot: 2, select: 3 } as const;
/** Zoveel getallen per merkteken: plek (x, z), grootte, soort, kleur, dekking, hoogte en een vrije plek. */
const STRIDE = 8;

const material = new T3.ShaderMaterial({
  uniforms: { uDim: { value: 1 } },
  transparent: true,
  depthWrite: false,
  fog: false,
  vertexShader: `
    attribute vec4 iSpot;
    attribute vec4 iInk;
    varying vec2 vAt;
    varying vec3 vInk;
    varying float vCover, vKind;
    void main() {
      vAt = position.xz * 2.0;
      vKind = iSpot.w;
      vCover = iInk.y;
      float r = floor(iInk.x / 65536.0), g = floor((iInk.x - r * 65536.0) / 256.0);
      vInk = vec3(r, g, iInk.x - r * 65536.0 - g * 256.0) / 255.0;
      vec4 at = viewMatrix * vec4(iSpot.x + vAt.x * iSpot.z, iInk.z, iSpot.y + vAt.y * iSpot.z, 1.0);
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `
    uniform float uDim;
    varying vec2 vAt;
    varying vec3 vInk;
    varying float vCover, vKind;
    ${LIGHT_GLSL}
    void main() {
      float d = length(vAt), soft = max(fwidth(d), 0.001) * 1.2, cover;
      if (vKind < 0.5) cover = smoothstep(1.0, 0.0, d);
      else if (vKind < 1.5) {
        // Een zachte ring met een lichte waas erbinnen: het figuur en de grond blijven te zien
        float rim = exp(-pow((d - 0.8) / 0.1, 2.0));
        cover = max(rim, d < 0.8 ? 0.22 * (1.0 - rim) : 0.0) * (1.0 - smoothstep(0.92, 1.0, d));
      } else if (vKind < 2.5) cover = 1.0 - smoothstep(1.0 - soft, 1.0, d);
      else cover = smoothstep(0.78 - soft, 0.78, d) * (1.0 - smoothstep(1.0 - soft, 1.0, d));
      if (cover < 0.004) discard;
      vec3 ink = vKind < 0.5 ? vec3(0.0) : tpLight(vInk) * uDim;
      gl_FragColor = vec4(ink, cover * vCover);
      #include <tonemapping_fragment>
    }`,
});

const plane = new T3.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let data = new Float32Array(STRIDE * 256),
  count = 0,
  buffer = new T3.InstancedInterleavedBuffer(data, STRIDE),
  mesh: T3.Mesh | null = null;

function makeGeometry(): T3.InstancedBufferGeometry {
  const g = new T3.InstancedBufferGeometry();
  g.setIndex(plane.index);
  g.setAttribute('position', plane.attributes.position);
  buffer.setUsage(T3.DynamicDrawUsage);
  g.setAttribute('iSpot', new T3.InterleavedBufferAttribute(buffer, 4, 0));
  g.setAttribute('iInk', new T3.InterleavedBufferAttribute(buffer, 4, 4));
  return g;
}

/** Eén keer: het vlak met alle merktekens in de wereld zetten. */
export function startMarks(parent: T3.Object3D): void {
  mesh = new T3.Mesh(makeGeometry(), material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 2; // (na de grond, zodat ze er altijd bovenop liggen)
  parent.add(mesh);
}
export function beginMarks(): void {
  count = 0;
}
/** Leg een merkteken neer. `colour` is een getal (0xrrggbb), `cover` de dekking (0..1). */
export function mark(
  kind: number,
  x: number,
  z: number,
  r: number,
  colour: number,
  cover: number,
  y = 0.025,
): void {
  const at = count++ * STRIDE;
  if (at + STRIDE > data.length) {
    const bigger = new Float32Array(data.length * 2);
    bigger.set(data);
    data = bigger;
  }
  data[at] = x;
  data[at + 1] = z;
  data[at + 2] = r;
  data[at + 3] = kind;
  data[at + 4] = colour;
  data[at + 5] = cover;
  data[at + 6] = y;
}
/** Klaar: naar de videokaart. `dim` = hoe fel de gekleurde merktekens zijn ('s nachts minder). */
export function endMarks(dim: number): void {
  if (!mesh) return;
  material.uniforms.uDim.value = dim;
  mesh.visible = count > 0;
  if (!count) return;
  if (buffer.array !== data) {
    buffer = new T3.InstancedInterleavedBuffer(data, STRIDE);
    mesh.geometry = makeGeometry();
  }
  (mesh.geometry as T3.InstancedBufferGeometry).instanceCount = count;
  buffer.updateRange.count = count * STRIDE;
  buffer.needsUpdate = true;
}
