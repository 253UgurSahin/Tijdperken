// Bouwstenen voor de legendarische monumenten: gloeiende materialen, ruwe rotsen, hopen goud en lichtbundels.
import * as T3 from 'three';
import { TAU } from '../../config';
import { VCMAT, detail, gCyl, mat, mk } from '../kit';
import { legendStatue } from '../figures/statue';
import { METRE } from '../figures/rig';
import type { Building, RivalBuilding } from '../../types';
import { boulder } from '../rocks';
import { wobble } from '../wondermodels';

// ---- Materialen ----

// Goud en staal die glimmen
export const GOLD = mat('#e2b13c', { m: 0.6, r: 0.35 }),
  STEEL = mat('#e3e9f0', { m: 0.8, r: 0.22 });
// Licht dat zelf gloeit (ook 's nachts): warm goud, groen geestenlicht, spookachtig zeegroen en sterrenpaars
export const SUNGLOW = mat('#fff0b8', { e: '#ffc94d', ei: 1.5 }),
  SPIRIT = mat('#d9ffe0', { e: '#6dffa6', ei: 1.5 }),
  STAR = mat('#e6dcff', { e: '#8a6bff', ei: 1.7 }),
  STARCORE = mat('#ffffff', { e: '#d7ccff', ei: 2.2 }),
  RUBY = mat('#ff5a4a', { e: '#ff2a1a', ei: 1.2 }),
  EMERALD = mat('#5aff8a', { e: '#1ad05a', ei: 1.1 });
/** Een doorschijnende lichtbundel: je kijkt erdoorheen, en hij verbergt niets wat erachter staat. */
export function lightMaterial(colour: string, glow: string, opacity: number): T3.Material {
  const m = mat(colour, { e: glow, ei: 1.1, t: 1, o: opacity });
  m.depthWrite = false;
  return m;
}

// ---- Hulpjes ----

/** Een lichtbundel die recht omhoog staat: onderaan r0 breed, bovenaan r1, en h hoog. Geeft geen schaduw. */
export function lightShaft(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  r0: number,
  r1: number,
  h: number,
  material: T3.Material,
) {
  const o = mk(gCyl(r1, r0, 10), material, g, x, y, z, 1, h, 1);
  o.castShadow = o.receiveShadow = false;
  return o;
}

/**
 * Los een hulpgroepje op in zijn ouder. Zo kun je een onderdeel (een zwaard, een kop) eerst recht bouwen en
 * dan als geheel schuin zetten: de stukken houden hun plek, maar tellen daarna gewoon mee bij het samenvoegen.
 */
export function dissolve(parent: T3.Object3D, group: T3.Group): void {
  group.updateMatrix();
  for (const part of [...group.children]) {
    part.updateMatrix();
    part.matrix.premultiply(group.matrix);
    part.matrix.decompose(part.position, part.quaternion, part.scale);
    parent.add(part);
  }
}

/**
 * Bouw een stuk in meters, met +z naar de camera toe en +x naar rechts in beeld (net als de figuren). Daarna gaat het
 * op ware grootte en schuin in het model: de camera kijkt vanaf de hoek van een tegel.
 */
export function inMetres(g: T3.Object3D, build: (part: T3.Group) => void): void {
  const part = new T3.Group();
  build(part);
  part.rotation.y = Math.PI / 4;
  part.scale.setScalar(METRE);
  dissolve(g, part);
}

/** Zegt tegen kit.ts dat dit ruwe steen is: dan komt er een foto van rots op, en geen metselwerk. */
function asRock(g: T3.BufferGeometry): T3.BufferGeometry {
  g.type = 'DodecahedronGeometry';
  Object.assign(g, { parameters: { radius: 1, detail: 0 } });
  return g;
}
const shapes = new Map<string, T3.BufferGeometry>();
/** Een vorm die we maar één keer maken, per versie (fijn of grof). */
function once(key: string, make: () => T3.BufferGeometry): T3.BufferGeometry {
  const name = key + (detail ? '' : '|ver');
  let g = shapes.get(name);
  if (!g) shapes.set(name, (g = make()));
  return g;
}

/** Een kei met scherpe breukvlakken. */
export function rock(
  g: T3.Object3D,
  seed: number,
  at: [number, number, number],
  size: [number, number, number],
  colour: string,
): T3.Mesh {
  const small = Math.max(...size) < 0.5,
    shape = once('kei' + seed + small, () => asRock(boulder(seed, detail && !small ? 2 : detail ? 1 : 0)));
  return mk(shape, mat(colour), g, ...at, ...size, wobble(seed) * TAU);
}

/** Een vlak van losse driehoeken: elk vlakje krijgt zijn eigen richting, zodat het hoekig oogt. */
export function faceted(points: number[]): T3.BufferGeometry {
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}
type Spot = [number, number, number];
/** Verbindt ringen van punten (van onder naar boven, elk linksom) met driehoeken, en sluit de laatste ring met een punt. */
export function skinOf(rings: Spot[][], top?: Spot): number[] {
  const out: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++)
    for (let k = 0; k < rings[r].length; k++) {
      const next = (k + 1) % rings[r].length,
        [a, b, c, d] = [rings[r][k], rings[r][next], rings[r + 1][k], rings[r + 1][next]];
      out.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  const last = rings[rings.length - 1];
  if (top) for (let k = 0; k < last.length; k++) out.push(...last[k], ...last[(k + 1) % last.length], ...top);
  return out;
}

/**
 * Een rotsblok met steile wanden, richels en een bijna platte top, 1 breed en 1 hoog. `steep` = hoeveel smaller de top
 * is dan de voet (0 = kaarsrecht).
 */
export function crag(
  g: T3.Object3D,
  seed: number,
  at: Spot,
  size: Spot,
  colour: string,
  steep = 0.16,
): T3.Mesh {
  const shape = once('rots' + seed + steep, () => {
    const around = detail ? 19 : 9,
      // Hoe hoog elke ring ligt, en hoe breed: op één hoogte springt de wand terug, dat geeft een richel
      profile: [number, number][] = detail
        ? [
            [-0.03, 1.06],
            [0.3, 1],
            [0.42, 0.96],
            [0.47, 0.84],
            [0.86, 0.78],
            [0.97, 0.66],
            [1.05, 0.34],
          ]
        : [
            [-0.03, 1.06],
            [0.43, 0.94],
            [0.92, 0.78],
            [1.02, 0.5],
          ];
    // De omtrek: een veelhoek van een paar grote breukvlakken
    const faces = [0, 1, 2, 3, 4, 5, 6].map(k => ({
      turn: ((k + 0.7 * wobble(seed + k)) / 7) * TAU,
      far: 0.86 + 0.14 * wobble(seed + k + 20),
    }));
    const rings = profile.map(([high, wide], r) =>
      Array.from({ length: around }, (_, k): Spot => {
        const jag = (n: number) => wobble(seed * 3.1 + r * 37.7 + k * 5.3 + n) - 0.5,
          a = ((k + 0.7 * jag(0)) / around) * TAU,
          edge = Math.min(...faces.map(f => f.far / Math.max(0.35, Math.cos(a - f.turn)))),
          // (diepe kloven van boven naar beneden, en per punt nog wat extra)
          cleft = 1 - 0.2 * Math.pow(wobble(seed * 5.7 + k), 3),
          far = edge * (1 - (1 - wide) * (steep / 0.16)) * cleft * (1 + 0.12 * jag(1));
        return [
          Math.cos(a) * far,
          high + (r ? 0.13 * jag(2) * (high < 0.95 ? 1 : 0.4) : 0),
          -Math.sin(a) * far,
        ];
      }),
    );
    const g = asRock(faceted(skinOf(rings, [0, 1.07, 0]))),
      spots = g.attributes.position as T3.BufferAttribute,
      shade = new Float32Array(spots.count);
    // Elk breukvlak zijn eigen tint: onderaan donker, bovenop verweerd en licht
    for (let i = 0; i < spots.count; i++) {
      const face = Math.floor(i / 6);
      shade[i] =
        0.72 + 0.4 * Math.min(1, Math.max(0, spots.getY(i))) + 0.22 * (wobble(seed + face * 1.3) - 0.5);
    }
    g.setAttribute('shade', new T3.BufferAttribute(shade, 1));
    return g;
  });
  return mk(shape, mat(colour), g, ...at, ...size);
}

// ---- Levende bewoners (zie figures/legends.ts) ----

/**
 * Wat er leeft op dit bouwwerk, als stilstaand beeld: voor het pictogram, het voorbeeld, tijdens het bouwen en in het
 * dorp van een rivaal. Is het af, dan beweegt het en tekent figures/legends.ts het. Hier komt dan alleen een onzichtbaar
 * blok, zodat het spel weet hoe hoog het is en je het kunt aanklikken.
 */
export function dweller(g: T3.Group, type: string, alive: boolean, tall: number, wide: number): void {
  if (!alive) {
    mk(legendStatue(type, detail ? 1 : 2), VCMAT, g, 0, 0, 0, 1, 1, 1);
    return;
  }
  const block = once('blok', () => new T3.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)),
    o = mk(block, VCMAT, g, 0, 0, 0, wide, tall, wide);
  o.name = 'bewoner';
  o.visible = false;
  o.userData.touch = 1;
}
/** Staat dit gebouw er echt, en is het af? Dan leeft het. */
export const isAlive = (b?: Building | RivalBuilding | null): boolean => !!b && b.kind === 'b' && b.done;
