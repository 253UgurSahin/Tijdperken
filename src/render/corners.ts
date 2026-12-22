// Zachte schaduw in hoeken en onder randen: waar weinig licht van de lucht bij kan, wordt het beeld donkerder.
import * as T3 from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { CAM3 } from './scene';

/*
 * Kijk naar de voet van een muur, onder een dakrand of tussen twee huizen: daar is het buiten altijd iets donkerder. De
 * zon en de lucht in het spel weten daar niets van. Deze stap kijkt per pixel naar de diepte van het beeld eromheen:
 * steekt daar van alles bovenuit, dan zitten we in een hoek. (De bekende naam hiervoor is SSAO.)
 * Alleen op Hoog, en op een kwart van de pixels: het is toch een vage schaduw.
 */

/** Tot hoe ver (in tegels) iets nog een hoek donkerder maakt; een tegel is ongeveer 3,2 meter. */
const REACH = 0.55;
/** Zoveel plekken bekijken we rond elke pixel, in een spiraal van een paar rondjes. */
const LOOKS = 11,
  TURNS = 4;
/** De verste afstand die we in het tussenplaatje kunnen bewaren (in tegels). */
const FAR = 160;

const VERTEX = `varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Het tussenplaatje: rood = hoeveel licht er bij kan, groen en blauw = de afstand tot de camera
// ('highp' is hier nodig: zonder dat rondt een aantal videokaarten, zoals die in een Mac, de diepte grof af. Dan denkt
// deze stap overal hoeken te zien: de grond werd donker en kreeg streepjes zodra je inzoomde.)
const FIND_CORNERS = `
  uniform highp sampler2D tDepth;
  uniform vec2 uTexel;  // maat van één pixel van het volle beeld
  uniform vec2 uView;   // hoe breed en hoog het beeld is op één tegel afstand
  uniform vec2 uRange;  // de dichtste en verste afstand die de camera ziet
  varying vec2 vUv;
  float distanceAt(vec2 uv) {
    float d = texture2D(tDepth, uv).x;
    return uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x));
  }
  vec3 spotAt(vec2 uv) {
    float z = distanceAt(uv);
    return vec3((uv - 0.5) * uView * z, -z);
  }
  void main() {
    vec2 uv = (floor(vUv / uTexel) + 0.5) * uTexel;
    vec3 here = spotAt(uv);
    // Welke kant het vlak op kijkt: uit het verschil met de buren (de kant zonder sprong in de diepte)
    vec3 l = here - spotAt(uv - vec2(uTexel.x, 0.0)), r = spotAt(uv + vec2(uTexel.x, 0.0)) - here;
    vec3 b = here - spotAt(uv - vec2(0.0, uTexel.y)), t = spotAt(uv + vec2(0.0, uTexel.y)) - here;
    vec3 face = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
    // Elke pixel begint de spiraal op een andere plek: samen met het vervagen zie je dan geen patroon
    float turn = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    vec2 reach = ${REACH.toFixed(2)} / (uView * -here.z);
    float blocked = 0.0;
    for (int i = 0; i < ${LOOKS}; i++) {
      float far = (float(i) + 0.5) / ${LOOKS.toFixed(1)}, a = (far * ${TURNS.toFixed(1)} + turn) * 6.2831853;
      vec3 to = spotAt(uv + vec2(cos(a), sin(a)) * reach * far) - here;
      float away = dot(to, to), near = max(${(REACH * REACH).toFixed(4)} - away, 0.0);
      blocked += near * near * near * max((dot(to, face) - 0.012 - 0.0006 * -here.z) / (away + 0.01), 0.0);
    }
    float open = max(0.0, 1.0 - blocked * ${(5 / (Math.pow(REACH, 6) * LOOKS)).toFixed(4)});
    float z = clamp(-here.z / ${FAR.toFixed(1)}, 0.0, 1.0) * 255.0;
    gl_FragColor = vec4(open, floor(z) / 255.0, fract(z), 1.0);
  }`;

// Vervagen, maar niet over randen heen: alleen pixels die ongeveer even ver weg zijn tellen mee
const BLUR = `
  uniform highp sampler2D tCorners;
  uniform vec2 uStep;
  varying vec2 vUv;
  float farOf(vec4 c) { return (c.g * 255.0 + c.b) / 255.0 * ${FAR.toFixed(1)}; }
  void main() {
    vec4 own = texture2D(tCorners, vUv);
    float z = farOf(own), sum = own.r, weight = 1.0;
    for (int i = -3; i <= 3; i++) {
      if (i == 0) continue;
      vec4 c = texture2D(tCorners, vUv + uStep * float(i));
      float w = (1.0 - abs(float(i)) * 0.2) * max(0.0, 1.0 - abs(farOf(c) - z) * 2.5);
      sum += c.r * w;
      weight += w;
    }
    gl_FragColor = vec4(sum / weight, own.gba);
  }`;

const quadMaterial = (fragmentShader: string, uniforms: Record<string, T3.IUniform>) =>
  new T3.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });

export class CornerPass extends Pass {
  private readonly find = quadMaterial(FIND_CORNERS, {
    tDepth: { value: null },
    uTexel: { value: new T3.Vector2(1, 1) },
    uView: { value: new T3.Vector2(1, 1) },
    uRange: { value: new T3.Vector2(1, 100) },
  });
  private readonly blur = quadMaterial(BLUR, {
    tCorners: { value: null },
    uStep: { value: new T3.Vector2() },
  });
  private readonly quad = new FullScreenQuad(this.find);
  private readonly targets = [0, 1].map(() => {
    const t = new T3.WebGLRenderTarget(4, 4, { depthBuffer: false });
    t.texture.generateMipmaps = false;
    return t;
  });
  constructor() {
    super();
    this.needsSwap = false;
  }
  get materials(): T3.Material[] {
    return [this.find, this.blur];
  }
  /** Het resultaat, voor de kleurcorrectie: rood = hoeveel licht er bij kan (1 = alles). */
  get texture(): T3.Texture {
    return this.targets[0].texture;
  }
  /** Maat van het volle beeld in pixels. */
  override setSize(w: number, h: number): void {
    (this.find.uniforms.uTexel.value as T3.Vector2).set(1 / w, 1 / h);
    for (const t of this.targets) t.setSize(Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2)));
  }
  override render(
    renderer: T3.WebGLRenderer,
    _writeBuffer: T3.WebGLRenderTarget,
    readBuffer: T3.WebGLRenderTarget,
  ): void {
    const u = this.find.uniforms,
      high = 2 * Math.tan((CAM3.fov * Math.PI) / 360);
    u.tDepth.value = readBuffer.depthTexture;
    (u.uView.value as T3.Vector2).set(high * CAM3.aspect, high);
    (u.uRange.value as T3.Vector2).set(CAM3.near, CAM3.far);
    this.draw(renderer, this.find, this.targets[0]);
    // Eerst opzij vervagen, dan omhoog
    const step = this.blur.uniforms.uStep.value as T3.Vector2;
    for (const [from, to] of [
      [0, 1],
      [1, 0],
    ]) {
      const { width, height, texture } = this.targets[from];
      this.blur.uniforms.tCorners.value = texture;
      if (from === 0) step.set(1 / width, 0);
      else step.set(0, 1 / height);
      this.draw(renderer, this.blur, this.targets[to]);
    }
  }
  private draw(renderer: T3.WebGLRenderer, material: T3.ShaderMaterial, to: T3.WebGLRenderTarget): void {
    this.quad.material = material;
    renderer.setRenderTarget(to);
    this.quad.render(renderer);
  }
  override dispose(): void {
    this.find.dispose();
    this.blur.dispose();
    this.quad.dispose();
    for (const t of this.targets) t.dispose();
  }
}
