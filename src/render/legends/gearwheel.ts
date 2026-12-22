// Tandwielen met echte tanden en spaken, en de rekensom waardoor ze netjes in elkaar grijpen (voor het Groot Uurwerk).
import * as T3 from 'three';
import { TAU } from '../../config';
import { joined, type Joined } from '../joined';
import { detail, mk } from '../kit';
import { quad, type OnWall } from '../wonders/walls';

/** Een tandwiel op zijn plek: het midden, hoeveel tanden het heeft en hoe het draait. */
export interface Cog {
  x: number;
  y: number;
  teeth: number;
  /** Hoe snel het draait, in radialen per seconde (min = met de klok mee). */
  speed: number;
  /** Hoe het staat op tijdstip nul, in radialen. */
  from: number;
}

/** De maat van een tand. Alle wielen gebruiken dezelfde: anders passen de tanden niet in elkaar. */
const TOOTH = 0.021;
/** De straal tot halverwege de tanden: daar raken twee wielen elkaar. */
export const cogRadius = (teeth: number): number => (teeth * TOOTH) / 2;

/**
 * Het wiel dat door `cog` wordt aangedreven en in de richting `way` ligt (radialen, 0 = rechts, met de klok mee is min).
 * Het draait de andere kant op, en zoveel sneller als het minder tanden heeft. Het begint zo dat er tegenover elke tand
 * een gat zit.
 */
export function drivenBy(cog: Cog, teeth: number, way: number): Cog {
  const faster = cog.teeth / teeth,
    apart = cogRadius(cog.teeth) + cogRadius(teeth);
  return {
    x: cog.x + Math.cos(way) * apart,
    y: cog.y + Math.sin(way) * apart,
    teeth,
    speed: -cog.speed * faster,
    from: way + Math.PI + Math.PI / teeth - (cog.from - way) * faster,
  };
}

/** Een punt op afstand r van het midden, in de richting a, op diepte z. */
const spot = (r: number, a: number, z: number): OnWall => [Math.cos(a) * r, Math.sin(a) * r, z];

/** Een ring van r0 tot r1, met een dikte: de voorkant en de wanden aan de binnen- en buitenkant. */
function hoop(j: Joined, r0: number, r1: number, thick: number, steps: number): void {
  const z = thick / 2;
  for (let k = 0; k < steps; k++) {
    const [a, b] = [(k / steps) * TAU, ((k + 1) / steps) * TAU];
    quad(j, spot(r0, a, z), spot(r1, a, z), spot(r1, b, z), spot(r0, b, z));
    if (!detail) continue;
    quad(j, spot(r1, a, z), spot(r1, a, -z), spot(r1, b, -z), spot(r1, b, z));
    if (r0 > 0) quad(j, spot(r0, b, z), spot(r0, b, -z), spot(r0, a, -z), spot(r0, a, z));
  }
}

/** Een tand of spaak: een blokje van r0 naar r1 dat onderaan w0 en bovenaan w1 breed is (`lean`: hoe scheef). */
function spike(
  j: Joined,
  a: number,
  r0: number,
  r1: number,
  w0: number,
  w1: number,
  thick: number,
  lean = 0,
): void {
  const z = thick / 2,
    cs = Math.cos(a),
    sn = Math.sin(a),
    at = (r: number, across: number, deep: number): OnWall => [
      cs * r - sn * across,
      sn * r + cs * across,
      deep,
    ];
  const [a0, b0, a1, b1] = [-w0 / 2, w0 / 2, lean - w1 / 2, lean + w1 / 2];
  quad(j, at(r0, a0, z), at(r1, a1, z), at(r1, b1, z), at(r0, b0, z));
  if (!detail) return;
  quad(j, at(r0, a0, -z), at(r1, a1, -z), at(r1, a1, z), at(r0, a0, z));
  quad(j, at(r0, b0, z), at(r1, b1, z), at(r1, b1, -z), at(r0, b0, -z));
  quad(j, at(r1, a1, z), at(r1, a1, -z), at(r1, b1, -z), at(r1, b1, z));
}

/** Een ronde plak: het uiteinde van een naaf of as. */
const disc = (r: number, steps: number) =>
  joined(`plak${r.toFixed(3)}-${steps}-${detail ? 1 : 0}`, j => hoop(j, 0, r, 0.03, steps));

/** Een tandwiel in het platte vlak (de as wijst naar voren), op diepte z van de as. */
export function addCog(j: Joined, teeth: number, spokes: number, thick: number, z = 0): void {
  const r = cogRadius(teeth),
    foot = r - TOOTH * 1.15,
    rim = foot - 0.018 - r * 0.09,
    pitch = Math.PI * TOOTH,
    hub = Math.min(rim, 0.026 + r * 0.1);
  const wheel = joined(`tandwiel${teeth}-${spokes}-${thick}-${detail ? 1 : 0}`, w => {
    hoop(w, spokes ? rim : 0, foot, thick, detail ? Math.max(20, teeth) : teeth);
    for (let k = 0; k < teeth; k++)
      spike(w, (k / teeth) * TAU, foot - 0.002, r + TOOTH, pitch * 0.62, pitch * 0.3, thick);
    for (let k = 0; k < spokes; k++)
      spike(
        w,
        ((k + 0.5) / spokes) * TAU,
        hub * 0.8,
        rim + 0.004,
        0.03 + r * 0.05,
        0.018 + r * 0.03,
        thick * 0.6,
      );
    // De naaf steekt iets naar voren, met het uiteinde van de as erin
    w.add(disc(hub, detail ? 12 : 6), 0, 0, thick * 0.35);
    if (detail) w.add(disc(hub * 0.42, 6), 0, 0, thick * 0.6);
  });
  j.add(wheel, 0, 0, z);
}

/** Het schakelrad van de ankergang: een dun wiel met scheve, spitse tanden waar het anker steeds in tikt. */
export function addEscapeWheel(j: Joined, teeth: number, r: number, z: number): void {
  hoopAt(j, r * 0.62, r * 0.76, 0.02, z);
  const wheel = joined(`schakelrad${teeth}-${r}-${detail ? 1 : 0}`, w => {
    for (let k = 0; k < teeth; k++) spike(w, (k / teeth) * TAU, r * 0.74, r, 0.026, 0.004, 0.02, 0.018);
    for (let k = 0; k < 4; k++) spike(w, (k / 4) * TAU, 0.01, r * 0.64, 0.02, 0.012, 0.014);
  });
  j.add(wheel, 0, 0, z);
}
function hoopAt(j: Joined, r0: number, r1: number, thick: number, z: number): void {
  const ring = joined(`hoepel${r0.toFixed(3)}-${r1.toFixed(3)}-${detail ? 1 : 0}`, w =>
    hoop(w, r0, r1, thick, detail ? 20 : 10),
  );
  j.add(ring, 0, 0, z);
}

/** Zet een wiel op zijn plek en laat het draaien (zie sync.ts: spin en from). */
export function turningCog(
  g: T3.Object3D,
  cog: Cog,
  z: number,
  shape: T3.BufferGeometry,
  material: T3.Material,
): void {
  const wheel = new T3.Group();
  wheel.position.set(cog.x, cog.y, z);
  wheel.rotation.z = cog.from;
  Object.assign(wheel.userData, { spin: cog.speed, axis: 'z', from: cog.from });
  // (de schaduw van een wiel valt toch binnen in de kooi: die tekenen we niet apart)
  mk(shape, material, wheel, 0, 0, 0, 1, 1, 1).castShadow = false;
  g.add(wheel);
}
