// Legt een materiaal netjes over een vorm: rekent per hoekpunt uit welk plekje van het plaatje daar hoort.
import * as T3 from 'three';
import { TAU } from '../config';

/*
 * Een plaatje van dakpannen moet langs het dak omhoog lopen, houtnerf langs de balk en bakstenen recht om een toren heen.
 * We "vouwen" daarom elke vorm open en meten, in tegels, hoe ver een hoekpunt opzij en omhoog ligt. Omdat het
 * echte maten zijn, is een steen op een klein huis even groot als op een kasteel.
 */

const UP = new T3.Vector3(0, 1, 0);
const a = new T3.Vector3(),
  b = new T3.Vector3(),
  c = new T3.Vector3(),
  normal = new T3.Vector3(),
  along = new T3.Vector3(),
  across = new T3.Vector3(),
  edge = new T3.Vector3(),
  centre = new T3.Vector3(),
  size = new T3.Vector3();
const axes = [new T3.Vector3(), new T3.Vector3(), new T3.Vector3()];
const lengths = [0, 0, 0];

/**
 * Geeft per hoekpunt twee getallen: hoe ver opzij en hoe ver omhoog, in tegels.
 * `shape` is de vorm zoals gemaakt, `matrix` zet hem op zijn plek en `placed` is de kopie met losse driehoeken die daar al
 * staat. Bij `grain` (hout) loopt "opzij" altijd langs de langste kant van het vlak: zo loopt de nerf goed.
 */
export function unfold(
  shape: T3.BufferGeometry,
  matrix: T3.Matrix4,
  placed: T3.BufferGeometry,
  grain: boolean,
): Float32Array {
  const spots = placed.attributes.position as T3.BufferAttribute,
    out = new Float32Array(spots.count * 2);
  // De drie eigen richtingen van de vorm en hoe lang hij in elke richting is
  if (!shape.boundingBox) shape.computeBoundingBox();
  shape.boundingBox!.getSize(size); // (net uitgerekend)
  matrix.extractBasis(axes[0], axes[1], axes[2]);
  for (let k = 0; k < 3; k++) {
    const scale = axes[k].length() || 1;
    axes[k].divideScalar(scale);
    lengths[k] = scale * size.getComponent(k);
  }
  const round = roundPart(shape, matrix, placed, grain, out);
  for (let i = round; i < spots.count; i += 3) flatTriangle(spots, i, grain, out);
  return out;
}

/** Een los driehoekje: het plaatje ligt er recht op, met de onderkant naar beneden. */
function flatTriangle(spots: T3.BufferAttribute, i: number, grain: boolean, out: Float32Array): void {
  a.fromBufferAttribute(spots, i);
  b.fromBufferAttribute(spots, i + 1);
  c.fromBufferAttribute(spots, i + 2);
  normal.copy(b).sub(a).cross(edge.copy(c).sub(a)).normalize();
  let bySlope = false;
  if (grain) {
    // De langste eigen richting die in dit vlak ligt
    let best = -1;
    for (let k = 0; k < 3; k++)
      if (Math.abs(axes[k].dot(normal)) < 0.7 && (best < 0 || lengths[k] > lengths[best])) best = k;
    along.copy(axes[best < 0 ? 0 : best]);
  } else if (Math.abs(normal.y) > 0.98) along.copy(axes[0]);
  else {
    // Een muur of dakvlak: opzij is waterpas, omhoog is recht tegen de helling op
    along.crossVectors(UP, normal);
    bySlope = true;
  }
  along.addScaledVector(normal, -along.dot(normal)).normalize();
  across.crossVectors(normal, along);
  for (let j = 0; j < 3; j++) {
    const p = j === 0 ? a : j === 1 ? b : c;
    out[(i + j) * 2] = p.dot(along);
    // Langs de helling gemeten vanaf de grond: zo beginnen de rijen stenen en pannen rondom even hoog
    out[(i + j) * 2 + 1] = bySlope ? p.y / Math.max(0.05, across.y) : p.dot(across);
  }
}

type RoundSizes = { radiusTop: number; radiusBottom: number; thetaLength: number };
type RingSizes = { radius: number; tube: number };
/**
 * Ronde vormen: het plaatje gaat eromheen, als een etiket om een pot. Geeft terug hoeveel hoekpunten er klaar zijn; de
 * rest (de platte boven- en onderkant van een toren) gaat driehoek voor driehoek.
 */
function roundPart(
  shape: T3.BufferGeometry,
  matrix: T3.Matrix4,
  placed: T3.BufferGeometry,
  grain: boolean,
  out: Float32Array,
): number {
  const spots = placed.attributes.position as T3.BufferAttribute,
    uv = placed.attributes.uv as T3.BufferAttribute | undefined;
  const wide = matrix.getMaxScaleOnAxis();
  if (shape.type === 'CylinderGeometry' && uv) {
    const s = (shape as T3.CylinderGeometry).parameters as RoundSizes;
    const thick = (lengths[0] / Math.max(1e-6, size.x) + lengths[2] / Math.max(1e-6, size.z)) / 2;
    const around = Math.max(s.radiusTop, s.radiusBottom) * thick * s.thetaLength,
      up = Math.hypot(lengths[1], (s.radiusBottom - s.radiusTop) * thick);
    const count = shape.groups.length ? shape.groups[0].count : spots.count;
    for (let i = 0; i < count; i++) {
      const x = uv.getX(i) * around,
        y = uv.getY(i) * up;
      // Bij hout loopt de nerf langs de stam omhoog in plaats van eromheen
      out[i * 2] = grain ? y : x;
      out[i * 2 + 1] = grain ? x : y;
    }
    return count;
  }
  if (shape.type === 'LatheGeometry' && uv) {
    // Een gedraaide vorm (put, kruik, zuil): eromheen, en omhoog gemeten langs de bolling van de buitenkant
    const points = ((shape as T3.LatheGeometry).parameters as { points: T3.Vector2[] }).points,
      upTo = [0];
    let widest = 0;
    points.forEach((p, i) => {
      widest = Math.max(widest, p.x);
      if (i) upTo.push(upTo[i - 1] + p.distanceTo(points[i - 1]));
    });
    for (let i = 0; i < spots.count; i++) {
      out[i * 2] = uv.getX(i) * widest * wide * TAU;
      out[i * 2 + 1] = upTo[Math.round(uv.getY(i) * (points.length - 1))] * wide;
    }
    return spots.count;
  }
  if (shape.type === 'TorusGeometry' && uv) {
    const s = (shape as T3.TorusGeometry).parameters as RingSizes;
    for (let i = 0; i < spots.count; i++) {
      out[i * 2] = uv.getX(i) * s.radius * wide * TAU;
      out[i * 2 + 1] = uv.getY(i) * s.tube * wide * TAU;
    }
    return spots.count;
  }
  // Een gladde bol (koepel): als een wereldbol, met lengte- en breedtegraden
  const smooth = (shape as T3.IcosahedronGeometry).parameters;
  if (shape.type === 'IcosahedronGeometry' && smooth.detail > 0) {
    centre.setFromMatrixPosition(matrix);
    for (let i = 0; i < spots.count; i += 3) {
      let first = 0;
      for (let j = 0; j < 3; j++) {
        a.fromBufferAttribute(spots, i + j).sub(centre);
        const radius = a.length() || 1;
        let turn = Math.atan2(a.z, a.x);
        // Een driehoek over de naad heen: tel een heel rondje op, anders wordt het plaatje daar platgedrukt
        if (j === 0) first = turn;
        else if (turn - first > Math.PI) turn -= TAU;
        else if (first - turn > Math.PI) turn += TAU;
        out[(i + j) * 2] = turn * wide;
        out[(i + j) * 2 + 1] = Math.asin(Math.max(-1, Math.min(1, a.y / radius))) * wide;
      }
    }
    return spots.count;
  }
  return 0;
}
